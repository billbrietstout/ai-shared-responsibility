/* Red Team Scoping Tool
 * Applies the CoSAI AI SRF accountability overlay to an AI red team engagement:
 * resolves testable / authorization-required / out-of-scope layers by operating
 * model, pre-assigns finding ownership, and exports a signable scoping record
 * as PDF, Word, Markdown, or a spreadsheet.
 * No backend, no tracking; all state lives in localStorage. */
(function () {
  "use strict";

  var STORE_KEY = "srf-redteam-scope-v1";
  var JSPDF_SRC = "/shared/vendor/jspdf-2.5.1.umd.min.js";

  var OWNER_TYPES = [
    { key: "customer", label: "Target org" },
    { key: "provider", label: "Provider" },
    { key: "other", label: "Other" },
    { key: "na", label: "Not tested" }
  ];

  var DATA = { layers: null, models: null, threats: null, oversight: null };
  var state = null;
  var jspdfLoadPromise = null;
  var fieldsWired = false;

  /* ---------- helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  function defaultState() {
    return {
      system: "", org: "", vendor: "", testers: "", model: "AI-SaaS", vertical: "",
      autonomy: "", window: "",
      layers: {}, // id -> { ownerType, otherName, authRef }
      evidenceNotes: "", gaps: "",
      decision: "Not decided", date: todayISO(), approver: "", review: ""
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) return Object.assign(defaultState(), JSON.parse(raw));
    } catch (e) { /* ignore */ }
    return defaultState();
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  function RT() { return window.SrfRedteamExport; }

  function layerDefault(layer) {
    return RT().layerDefault(layer, state.model);
  }

  function effectiveLayerDefault(layer) {
    return RT().effectiveLayerDefault(layer, state.model);
  }

  // L5 shows its full SRF name, "AI Model Provider". The other layers keep their short labels.
  function layerLabel(layer) {
    return RT().layerLabel(layer);
  }

  function layerTier(layer) {
    return RT().layerTier(layer, state.model);
  }

  function tierBadgeClass(tierKey) {
    if (tierKey === "out-of-scope") return "badge-outofscope";
    return "badge-" + tierKey;
  }

  /* Suggested owner type from the scope tier, used as the starting point. */
  function suggestedOwnerType(def) {
    return RT().suggestedOwnerType(def);
  }

  function suggestedOwnerTypeForLayer(layer) {
    return suggestedOwnerType(effectiveLayerDefault(layer));
  }

  function resolveOwner(id) {
    return RT().resolveOwner(state, id);
  }

  /* A tested layer is unresolved if it has no single named finding owner. */
  function layerUnresolved(layer) {
    return RT().layerUnresolved(state, layer);
  }

  /* Authorization-required and out-of-scope layers should carry a reference to
     what was actually granted, otherwise the tool is scoping on assumption. */
  function authMissing(layer, tierKey) {
    return RT().authMissing(state, layer, tierKey);
  }

  /* Empty, General, or an industry with no vertical in the control ids keeps every threat. */
  function activeIndustryVertical() {
    return RT().activeVertical(state && state.vertical);
  }

  /* Shared threat list for the cards, the preview, and the PDF.
     Pass a layer id to keep threats that affect that layer. */
  function relevantThreats(layerId) {
    return RT().relevantThreats(DATA.threats, state && state.vertical, layerId);
  }

  function layerById(id) {
    for (var i = 0; i < DATA.layers.length; i++) {
      if (DATA.layers[i].id === id) return DATA.layers[i];
    }
    return null;
  }

  function syncLayerCardWarnings(card, layer) {
    var tier = layerTier(layer);
    var authWarn = card.querySelector("[data-warn='auth']");
    if (authWarn) authWarn.hidden = !authMissing(layer, tier.key);
    var ownerWarn = card.querySelector("[data-warn='owner']");
    if (ownerWarn) ownerWarn.hidden = !layerUnresolved(layer);
    var authBlock = card.querySelector("[data-block='auth']");
    var ls = state.layers[layer.id] || {};
    if (authBlock) authBlock.hidden = tier.key === "testable" || ls.ownerType === "na";
    var otherBlock = card.querySelector("[data-block='other']");
    if (otherBlock) otherBlock.hidden = ls.ownerType !== "other";
  }

  /* ---------- build form ---------- */
  function buildModelSelect() {
    var sel = $("#f-model");
    sel.innerHTML = "";
    DATA.models.forEach(function (m) {
      var o = el("option");
      o.value = m.id;
      o.textContent = m.name + " (" + m.short + ")";
      sel.appendChild(o);
    });
    sel.value = state.model;
  }

  function renderModelDesc() {
    var m = DATA.models.filter(function (x) { return x.id === state.model; })[0];
    $("#model-desc").textContent = m ? m.description : "";
  }

  function ensureLayerState(layer) {
    var id = layer.id;
    if (!state.layers[id]) {
      state.layers[id] = {
        ownerType: suggestedOwnerTypeForLayer(layer),
        otherName: "",
        authRef: ""
      };
    }
  }

  function buildLayerCard(layer) {
    ensureLayerState(layer);
    var id = layer.id;
    var ls = state.layers[id];
    var tier = layerTier(layer);

    var card = el("div", "layer-card");
    card.dataset.layerId = id;
    card.style.setProperty("--accent", "var(" + (layer.color_var || "--cosai-blue") + ")");

    var head = el("div", "layer-card__head");
    var tag = el("span", "layer-card__tag", id);
    var name = el("span", "layer-card__name", layer.name);
    var badge = el("span", "layer-card__default " + tierBadgeClass(tier.key), tier.label);
    head.appendChild(tag);
    head.appendChild(name);
    head.appendChild(badge);
    card.appendChild(head);

    var fedNote = RT().federatedNote(layer, state.model);
    if (fedNote) {
      var note = el("p", "layer-card__federated-note", fedNote);
      card.appendChild(note);
    }

    var seg = el("div", "seg", null);
    seg.setAttribute("role", "group");
    seg.setAttribute("aria-label", id + " finding owner");
    OWNER_TYPES.forEach(function (ot) {
      var b = el("button", "seg__btn" + (ls.ownerType === ot.key ? " is-active" : ""), ot.label);
      b.type = "button";
      b.dataset.owner = ot.key;
      b.setAttribute("aria-pressed", ls.ownerType === ot.key ? "true" : "false");
      b.addEventListener("click", function () {
        ls.ownerType = ot.key;
        save();
        replaceLayerCard(id, ot.key);
        renderRecord();
      });
      seg.appendChild(b);
    });
    card.appendChild(seg);

    var otherBlock = el("div", "field field--tight");
    otherBlock.dataset.block = "other";
    otherBlock.hidden = ls.ownerType !== "other";
    var otherLabel = el("label", "field__label");
    otherLabel.htmlFor = id + "-owner-other";
    otherLabel.textContent = id + " finding owner name";
    var otherInp = el("input", "field__input");
    otherInp.id = id + "-owner-other";
    otherInp.type = "text";
    otherInp.maxLength = 200;
    otherInp.placeholder = "Name the single finding owner";
    otherInp.value = ls.otherName || "";
    otherInp.addEventListener("input", function () {
      ls.otherName = otherInp.value;
      save();
      syncLayerCardWarnings(card, layer);
      renderRecord();
    });
    otherBlock.appendChild(otherLabel);
    otherBlock.appendChild(otherInp);
    card.appendChild(otherBlock);

    var authBlock = el("div", "field field--tight");
    authBlock.dataset.block = "auth";
    authBlock.hidden = tier.key === "testable" || ls.ownerType === "na";
    var authLabel = el("label", "field__label");
    authLabel.htmlFor = id + "-auth-ref";
    authLabel.textContent = id + " authorization reference";
    var authInp = el("input", "field__input field__input--sm");
    authInp.id = id + "-auth-ref";
    authInp.type = "text";
    authInp.maxLength = 300;
    authInp.placeholder = "Authorization reference (contract clause, written approval, ticket)";
    authInp.value = ls.authRef || "";
    authInp.addEventListener("input", function () {
      ls.authRef = authInp.value;
      save();
      syncLayerCardWarnings(card, layer);
      renderRecord();
    });
    authBlock.appendChild(authLabel);
    authBlock.appendChild(authInp);
    card.appendChild(authBlock);

    var authWarn = el("p", "layer-card__warn");
    authWarn.dataset.warn = "auth";
    authWarn.textContent = "No authorization reference on file. Do not test this layer until one exists.";
    authWarn.hidden = !authMissing(layer, tier.key);
    card.appendChild(authWarn);

    var ownerWarn = el("p", "layer-card__warn");
    ownerWarn.dataset.warn = "owner";
    ownerWarn.textContent = "Unresolved: name one finding owner.";
    ownerWarn.hidden = !layerUnresolved(layer);
    card.appendChild(ownerWarn);

    var threats = relevantThreats(id);
    if (threats.length) {
      var tblock = el("div", "layer-card__threats");
      tblock.appendChild(el("span", "layer-card__threats-label", "From the crosswalk: "));
      threats.slice(0, 4).forEach(function (t) {
        tblock.appendChild(el("span", "threat-chip", t.name));
      });
      if (threats.length > 4) tblock.appendChild(el("span", "threat-chip threat-chip--more", "+" + (threats.length - 4) + " more"));
      card.appendChild(tblock);
    }

    return card;
  }

  function replaceLayerCard(layerId, focusOwnerKey) {
    var wrap = $("#layers");
    var layer = layerById(layerId);
    if (!wrap || !layer) return;
    var old = wrap.querySelector('[data-layer-id="' + layerId + '"]');
    var neu = buildLayerCard(layer);
    if (old) old.replaceWith(neu);
    else wrap.appendChild(neu);
    if (focusOwnerKey) {
      var btn = neu.querySelector('.seg__btn[data-owner="' + focusOwnerKey + '"]');
      if (btn) btn.focus();
    }
  }

  function renderLayers() {
    var wrap = $("#layers");
    wrap.innerHTML = "";
    DATA.layers.forEach(function (layer) {
      wrap.appendChild(buildLayerCard(layer));
    });
  }

  function refreshLayerCardsWarnings() {
    DATA.layers.forEach(function (layer) {
      var card = $("#layers").querySelector('[data-layer-id="' + layer.id + '"]');
      if (card) syncLayerCardWarnings(card, layer);
    });
  }

  /* ---------- live record ---------- */
  function metaRow(label, value) {
    var r = el("div", "rec-meta__row");
    r.appendChild(el("span", "rec-meta__k", label));
    r.appendChild(el("span", "rec-meta__v", value || "None"));
    return r;
  }

  function decisionCssKey(decision) {
    return (decision || "notdecided").replace(/[^a-z]/gi, "").toLowerCase();
  }

  function renderRecord() {
    var r = $("#record");
    r.innerHTML = "";

    r.appendChild(el("div", "rec-eyebrow", "AI Red Team Scoping Record"));
    r.appendChild(el("h2", "rec-title", state.system || "Untitled engagement"));

    var meta = el("div", "rec-meta");
    var m = DATA.models.filter(function (x) { return x.id === state.model; })[0];
    meta.appendChild(metaRow("Target org", state.org));
    meta.appendChild(metaRow("Testing party", state.testers));
    meta.appendChild(metaRow("Provider", state.vendor));
    meta.appendChild(metaRow("Operating model", m ? m.name : state.model));
    if (state.vertical) meta.appendChild(metaRow("Industry", verticalLabel(state.vertical)));
    if (state.autonomy) meta.appendChild(metaRow("Autonomy", state.autonomy));
    if (state.window) meta.appendChild(metaRow("Window", state.window));
    r.appendChild(meta);

    var unresolved = 0, missingAuth = 0;
    var table = el("div", "rec-table");
    var thead = el("div", "rec-row rec-row--head");
    thead.appendChild(el("span", "rec-cell rec-cell--layer", "Layer / tier"));
    thead.appendChild(el("span", "rec-cell rec-cell--owner", "Finding owner"));
    table.appendChild(thead);

    DATA.layers.forEach(function (layer) {
      var tier = layerTier(layer);
      var row = el("div", "rec-row");
      var lcell = el("span", "rec-cell rec-cell--layer");
      lcell.appendChild(el("strong", null, layer.id));
      lcell.appendChild(document.createTextNode(" " + layerLabel(layer)));
      lcell.appendChild(el("small", "rec-cell__sup", tier.label));
      row.appendChild(lcell);

      var owner = resolveOwner(layer.id);
      var ocell = el("span", "rec-cell rec-cell--owner", owner);
      if (layerUnresolved(layer)) { ocell.classList.add("is-unresolved"); unresolved++; }
      if (authMissing(layer, tier.key)) missingAuth++;
      var ls = state.layers[layer.id] || {};
      if (ls.authRef) { var s = el("small", "rec-cell__sup", "auth: " + ls.authRef); ocell.appendChild(s); }
      row.appendChild(ocell);
      table.appendChild(row);
    });
    r.appendChild(table);
    appendRecordThreats(r);

    if (state.gaps) {
      var g = el("div", "rec-block");
      g.appendChild(el("div", "rec-block__h", "Rules of engagement / exclusions"));
      g.appendChild(el("p", "rec-block__p", state.gaps));
      r.appendChild(g);
    }

    if (state.evidenceNotes) {
      var ev = el("div", "rec-block");
      ev.appendChild(el("div", "rec-block__h", "Evidence handling notes"));
      ev.appendChild(el("p", "rec-block__p", state.evidenceNotes));
      r.appendChild(ev);
    }

    var decKey = decisionCssKey(state.decision);
    var dec = el("div", "rec-decision rec-decision--" + decKey);
    dec.appendChild(el("span", "rec-decision__label", "Authorization status"));
    dec.appendChild(el("span", "rec-decision__value", state.decision));
    r.appendChild(dec);

    var sign = el("div", "rec-meta");
    sign.appendChild(metaRow("Authorizer", state.approver));
    sign.appendChild(metaRow("Date", state.date));
    if (state.review) sign.appendChild(metaRow("Re-scope by", state.review));
    r.appendChild(sign);

    var problems = unresolved + missingAuth;
    var banner = el("div", "rec-valid " + (problems ? "rec-valid--bad" : "rec-valid--ok"));
    banner.textContent = problems
      ? unresolved + " layer" + (unresolved === 1 ? "" : "s") + " with no named finding owner, " +
        missingAuth + " with no authorization reference. Do not begin testing until both are resolved."
      : "Every layer has a named finding owner and, where required, an authorization reference on file.";
    r.appendChild(banner);

    r.appendChild(el("div", "rec-gen", "Generated " + new Date().toLocaleString() + " · aisharedresponsibility.com"));
  }

  function verticalLabel(v) {
    return RT().verticalLabel(v);
  }

  function appendRecordThreats(root) {
    var threats = relevantThreats();
    var vertical = activeIndustryVertical();
    var block = el("div", "rec-block");
    block.appendChild(el("div", "rec-block__h", "Threats on this record"));
    var noun = threats.length === 1 ? " threat" : " threats";
    var summary = vertical
      ? threats.length + noun + " for " + verticalLabel(vertical) + "."
      : threats.length + noun + ". General keeps every threat.";
    block.appendChild(el("p", "rec-block__p", summary));
    if (!threats.length) {
      root.appendChild(block);
      return;
    }
    var list = el("ul", "rec-threats");
    list.tabIndex = 0;
    list.setAttribute("aria-label", "Threats on this record");
    threats.forEach(function (t) {
      list.appendChild(el("li", null, t.name + " (" + t.id + ")"));
    });
    block.appendChild(list);
    root.appendChild(block);
  }

  /* ---------- field wiring ---------- */
  function syncFieldValues() {
    $("#f-system").value = state.system || "";
    $("#f-org").value = state.org || "";
    $("#f-vendor").value = state.vendor || "";
    $("#f-testers").value = state.testers || "";
    $("#f-model").value = state.model || "";
    $("#f-vertical").value = state.vertical || "";
    $("#f-autonomy").value = state.autonomy || "";
    $("#f-window").value = state.window || "";
    $("#f-evidence-notes").value = state.evidenceNotes || "";
    $("#f-gaps").value = state.gaps || "";
    $("#f-decision").value = state.decision || "Not decided";
    $("#f-date").value = state.date || "";
    $("#f-approver").value = state.approver || "";
    $("#f-review").value = state.review || "";
    if (!state.date) { state.date = todayISO(); $("#f-date").value = state.date; }
  }

  function bindField(id, key, after) {
    var node = $("#" + id);
    if (!node) return;
    var evt = (node.tagName === "SELECT") ? "change" : "input";
    node.addEventListener(evt, function () {
      state[key] = node.value;
      save();
      if (after) after();
      renderRecord();
    });
  }

  function wireFields() {
    if (fieldsWired) {
      syncFieldValues();
      return;
    }
    fieldsWired = true;
    syncFieldValues();
    bindField("f-system", "system");
    bindField("f-org", "org", refreshLayerCardsWarnings);
    bindField("f-vendor", "vendor", refreshLayerCardsWarnings);
    bindField("f-testers", "testers");
    bindField("f-model", "model", function () { renderModelDesc(); renderLayers(); });
    bindField("f-vertical", "vertical", renderLayers);
    bindField("f-autonomy", "autonomy");
    bindField("f-window", "window");
    bindField("f-evidence-notes", "evidenceNotes");
    bindField("f-gaps", "gaps");
    bindField("f-decision", "decision");
    bindField("f-date", "date");
    bindField("f-approver", "approver");
    bindField("f-review", "review");
  }

  function recordHasEntries() {
    var d = defaultState();
    var keys = ["system", "org", "vendor", "testers", "autonomy", "window", "evidenceNotes", "gaps", "approver", "review"];
    for (var i = 0; i < keys.length; i++) {
      if (state[keys[i]] && String(state[keys[i]]).trim()) return true;
    }
    if (state.model && state.model !== d.model) return true;
    if (state.vertical && String(state.vertical).trim()) return true;
    if (state.decision && state.decision !== d.decision) return true;
    if (state.date && state.date !== d.date) return true;
    if (!DATA.layers) return false;
    for (var n = 0; n < DATA.layers.length; n++) {
      var layer = DATA.layers[n];
      var ls = state.layers[layer.id];
      if (!ls) continue;
      if ((ls.otherName && String(ls.otherName).trim()) || (ls.authRef && String(ls.authRef).trim())) return true;
      if (ls.ownerType && ls.ownerType !== suggestedOwnerTypeForLayer(layer)) return true;
    }
    return false;
  }

  /* ---------- export / import ---------- */
  function exportJSON() {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    downloadBlob(blob, fileSlug() + ".json");
  }
  var IMPORT_FIELD_LIMITS = {
    gaps: { limit: 2000, label: "Rules of engagement / exclusions" },
    evidenceNotes: { limit: 1000, label: "Evidence handling notes" }
  };

  function trimImportFields(data) {
    var trimmed = [];
    Object.keys(IMPORT_FIELD_LIMITS).forEach(function (key) {
      var spec = IMPORT_FIELD_LIMITS[key];
      if (data[key] == null) return;
      var text = String(data[key]);
      if (text.length > spec.limit) {
        data[key] = text.slice(0, spec.limit);
        trimmed.push(spec.label + " (" + spec.limit + " characters)");
      }
    });
    return trimmed;
  }

  function importJSON(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var data;
      try {
        data = JSON.parse(reader.result);
      } catch (e) {
        alert("That file is not a valid Red Team Scoping Record JSON export.");
        return;
      }
      if (recordHasEntries() && !window.confirm("Replace this scoping record with the imported file? You cannot undo this.")) return;
      var trimmedLabels = trimImportFields(data);
      state = Object.assign(defaultState(), data);
      save();
      rerenderAll();
      if (trimmedLabels.length) {
        alert(
          "Some imported text was longer than this form allows. I shortened: " +
          trimmedLabels.join("; ") + "."
        );
      }
    };
    reader.readAsText(file);
  }
  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = el("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function fileSlug() {
    var s = (state.system || "redteam-scope").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return "srf-redteam-scope-" + (s || "untitled");
  }

  function loadJsPDF() {
    var existing = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
    if (existing) return Promise.resolve(existing);
    if (jspdfLoadPromise) return jspdfLoadPromise;
    jspdfLoadPromise = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = JSPDF_SRC;
      s.onload = function () {
        var lib = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
        if (lib) resolve(lib);
        else reject(new Error("PDF library missing after load"));
      };
      s.onerror = function () { reject(new Error("PDF library failed to load")); };
      document.head.appendChild(s);
    });
    return jspdfLoadPromise;
  }

  function layerOutOfScopeOrNotTested(layer) {
    return RT().layerOutOfScope(state, layer, state.model);
  }

  function exportContext(generatedAt) {
    return {
      state: state,
      layers: DATA.layers,
      models: DATA.models,
      threats: DATA.threats,
      links: window.SrfPdfThreatLinks || null,
      generatedAt: generatedAt
    };
  }

  /* ---------- PDF ---------- */
  var PDF_LETTER_WIDTH = 612;
  var PDF_MAX_SINGLE_HEIGHT = 14400;

  function pdfDocProps(Links) {
    if (!Links) return;
    return {
      title: state.system || "Red team scoping record",
      subject: RT().LEGEND_LINE,
      keywords: "threat ID, original source, Shared Responsibility Framework",
      creator: "AI Shared Responsibility red team scoping tool"
    };
  }

  function renderRedteamPdf(jsPDF, model, Links, layout) {
    var mode = layout.mode;
    var measurePass = mode === "measure";
    var singlePage = mode === "measure" || mode === "single";
    var overflow = false;
    var M = 54;
    var doc;
    if (measurePass) {
      doc = new jsPDF({ unit: "pt", format: [PDF_LETTER_WIDTH, PDF_MAX_SINGLE_HEIGHT] });
    } else if (mode === "single") {
      doc = new jsPDF({ unit: "pt", format: [PDF_LETTER_WIDTH, layout.pageHeight] });
    } else {
      doc = new jsPDF({ unit: "pt", format: "letter" });
    }
    if (Links && !measurePass) doc.setProperties(pdfDocProps(Links));
    var W = doc.internal.pageSize.getWidth();
    var H = doc.internal.pageSize.getHeight();
    var y = M;
    var navy = [15, 31, 61], slate = [71, 85, 105], warnRed = [185, 28, 28];
    var LH = 12, LH_SM = 11, SECTION = 14;
    var footLineH = 9;
    var contentWidth = W - M * 2;

    function text(s, x, yy, opt) { doc.text(s == null ? "" : (Array.isArray(s) ? s : String(s)), x, yy, opt); }
    function setF(size, style, color) {
      doc.setFontSize(size);
      doc.setFont("helvetica", style || "normal");
      doc.setTextColor.apply(doc, color || navy);
    }
    function wrapText(text, width, size, style, color) {
      setF(size, style, color);
      var safeWidth = Math.max(24, width - 4);
      return doc.splitTextToSize(text == null ? "" : String(text), safeWidth);
    }
    setF(7.5, "normal", slate);
    var footGovernance = doc.splitTextToSize(model.footer, contentWidth);
    var footerReserve = footGovernance.length * footLineH + (singlePage ? 12 : SECTION + 6);
    var footerTail = footGovernance.length * footLineH + 12 + M;
    function contentBottom() {
      if (measurePass) return PDF_MAX_SINGLE_HEIGHT;
      if (mode === "single") return H - M - footerReserve;
      return H - M - footerReserve;
    }
    function ensureSpace(needed) {
      if (measurePass) {
        if (y + needed + footerTail > PDF_MAX_SINGLE_HEIGHT) overflow = true;
        return;
      }
      if (mode === "single") {
        return;
      }
      if (y + needed > contentBottom()) {
        doc.addPage();
        y = M;
        H = doc.internal.pageSize.getHeight();
      }
    }
    function drawRule(gapAfter) {
      doc.setDrawColor(235, 238, 243);
      doc.line(M, y, W - M, y);
      y += gapAfter == null ? 10 : gapAfter;
    }

    function writeWrapped(lines, x, lineH) {
      if (!lines.length) return 0;
      if (mode === "paged") {
        var drawn = 0;
        for (var wi = 0; wi < lines.length; wi++) {
          ensureSpace(lineH);
          text(lines[wi], x, y);
          y += lineH;
          drawn++;
        }
        return drawn;
      }
      ensureSpace(lines.length * lineH);
      text(lines, x, y);
      y += lines.length * lineH;
      return lines.length;
    }

    function sectionHeading(label, minBody) {
      ensureSpace(SECTION + (minBody || SECTION));
      setF(8, "bold", slate);
      text(label, M, y);
      y += SECTION;
    }

    function renderScopeLayer(layer, includeThreats) {
      var view = model.byId[layer.id];
      var owner = view.owner;
      var unresolved = view.unresolved;
      var headerLine = view.headerLine;
      var threats = includeThreats ? view.threats : [];

      var headerLines = wrapText(headerLine, contentWidth - 28, 9, "normal", slate);
      var ownerStyle = unresolved ? "bolditalic" : "normal";
      var ownerColor = unresolved ? warnRed : navy;
      var ownerLines = wrapText(owner, contentWidth, 10, ownerStyle, ownerColor);
      var authLines = view.authLine
        ? wrapText(view.authLine, contentWidth, 8, "italic", slate)
        : [];
      var fedLines = view.fedNote ? wrapText(view.fedNote, contentWidth, 8, "normal", slate) : [];
      var warnLines = view.warnings;

      var blockH = headerLines.length * LH_SM + ownerLines.length * LH + 4;
      if (authLines.length) blockH += authLines.length * LH_SM + 2;
      if (fedLines.length) blockH += fedLines.length * LH_SM + 4;
      if (warnLines.length) blockH += warnLines.length * LH_SM + 4;
      if (threats.length) blockH += SECTION + 4;
      blockH += 10;
      ensureSpace(blockH);

      setF(10, "bold", navy);
      text(layer.id, M, y);
      setF(9, "normal", slate);
      text(headerLines, M + 24, y);
      y += Math.max(LH_SM, headerLines.length * LH_SM) + 4;

      setF(10, ownerStyle, ownerColor);
      writeWrapped(ownerLines, M, LH);

      if (authLines.length) {
        setF(8, "italic", slate);
        writeWrapped(authLines, M, LH_SM);
      }

      if (fedLines.length) {
        setF(8, "normal", slate);
        writeWrapped(fedLines, M, LH_SM);
      }

      warnLines.forEach(function (w) {
        writeWrapped(wrapText(w, contentWidth, 8, "bold", warnRed), M, LH_SM);
      });

      if (threats.length) {
        setF(8, "bold", slate);
        text("Threats from the crosswalk (in scope to test):", M, y);
        y += SECTION;
        if (!Links) {
          setF(8, "normal", navy);
          threats.forEach(function (tv) {
            var t = tv.threat;
            var parts = wrapText(t.name + " (" + t.id + ")", contentWidth - 14, 8, "normal", navy);
            ensureSpace(parts.length * LH_SM);
            parts.forEach(function (line, idx) {
              text((idx === 0 ? "• " : "  ") + line, M + 8, y);
              y += LH_SM;
            });
          });
        } else {
          threats.forEach(function (tv) {
            y = Links.drawThreat(doc, tv.threat, M + 8, y, W - M * 2 - 14, LH_SM, tv.number, function (yy, needed) {
              if (measurePass) {
                if (yy + needed + footerTail > PDF_MAX_SINGLE_HEIGHT) overflow = true;
                return yy;
              }
              if (mode === "single") {
                return yy;
              }
              if (yy + needed > contentBottom()) {
                doc.addPage();
                H = doc.internal.pageSize.getHeight();
                return M;
              }
              return yy;
            });
          });
        }
        y += 2;
      }

      drawRule(8);
    }

    setF(8, "bold", slate);
    text(model.eyebrow, M, y); y += 18;
    setF(18, "bold", navy);
    var titleLines = wrapText(model.title, contentWidth, 18, "bold", navy);
    ensureSpace(titleLines.length * 20 + 4);
    text(titleLines, M, y); y += titleLines.length * 20 + 4;

    var metaPairs = model.metaPairs;
    metaPairs.forEach(function (p) {
      var valLines = wrapText(p[1] || "None", contentWidth - 96, 9, "normal", navy);
      var rowH = Math.max(14, valLines.length * LH + 2);
      ensureSpace(rowH);
      setF(9, "bold", slate); text(p[0] + ":", M, y);
      setF(9, "normal", navy);
      for (var mi = 0; mi < valLines.length; mi++) {
        text(valLines[mi], M + 96, y + mi * LH);
      }
      y += rowH;
    });
    y += 8;

    var inScope = model.inScope;
    var outScope = model.outScope;

    sectionHeading(model.headings.inScope, SECTION * 2);
    if (!inScope.length) {
      setF(9, "italic", slate);
      text(model.emptyInScope, M, y);
      y += SECTION;
    } else {
      if (model.showThreatLegend) {
        setF(8, "normal", navy);
        writeWrapped(wrapText(model.legendLine, contentWidth, 8, "normal", navy), M, LH_SM);
        y += 2;
        writeWrapped(wrapText(model.legendAcronyms, contentWidth, 8, "normal", slate), M, LH_SM);
        y += 6;
      }
      inScope.forEach(function (layer) { renderScopeLayer(layer, true); });
    }
    y += 4;

    sectionHeading(model.headings.outScope, SECTION * 2);
    if (!outScope.length) {
      setF(9, "italic", slate);
      text(model.emptyOutScope, M, y);
      y += SECTION;
    } else {
      outScope.forEach(function (layer) { renderScopeLayer(layer, false); });
    }
    y += 6;

    if (model.gaps) {
      sectionHeading(model.headings.rules, LH * 2);
      setF(10, "normal", navy);
      writeWrapped(wrapText(model.gaps, contentWidth, 10, "normal", navy), M, 13);
      y += 4;
    }

    if (model.evidenceNotes) {
      sectionHeading(model.headings.evidence, LH * 2);
      setF(10, "normal", navy);
      writeWrapped(wrapText(model.evidenceNotes, contentWidth, 10, "normal", navy), M, 13);
      y += 4;
    }

    var decColors = {
      approved: [21, 128, 61],
      approvedwithconditions: [161, 98, 7],
      deferred: [161, 98, 7],
      rejected: [185, 28, 28],
      notdecided: [71, 85, 105]
    };
    var dc = decColors[decisionCssKey(state.decision)] || navy;
    ensureSpace(42);
    doc.setFillColor.apply(doc, dc);
    doc.rect(M, y, W - M * 2, 26, "F");
    setF(11, "bold", [255, 255, 255]);
    text(model.authorizationLine, M + 12, y + 17);
    y += 42;

    var authLines = wrapText(model.authorizerDisplay, 220, 9, "normal", navy);
    var dateLines = wrapText(model.dateDisplay, contentWidth - 332, 9, "normal", navy);
    var signLines = Math.max(authLines.length, dateLines.length);
    var signH = Math.max(16, signLines * LH + 4);
    ensureSpace(signH);
    setF(9, "bold", slate); text("Authorizer:", M, y);
    setF(9, "normal", navy);
    for (var ai = 0; ai < authLines.length; ai++) {
      text(authLines[ai], M + 70, y + ai * LH);
    }
    setF(9, "bold", slate); text("Date:", M + 300, y);
    setF(9, "normal", navy);
    for (var di = 0; di < dateLines.length; di++) {
      text(dateLines[di], M + 332, y + di * LH);
    }
    y += signH;
    if (model.review) {
      var revLines = wrapText(model.review, contentWidth - 76, 9, "normal", navy);
      var revH = Math.max(16, revLines.length * LH + 4);
      ensureSpace(revH);
      setF(9, "bold", slate); text("Re-scope by:", M, y);
      setF(9, "normal", navy);
      for (var ri = 0; ri < revLines.length; ri++) {
        text(revLines[ri], M + 76, y + ri * LH);
      }
      y += revH;
    }

    var problems = model.problemCount;
    var bannerStyle = problems ? "bold" : "normal";
    var bannerColor = problems ? warnRed : [21, 128, 61];
    y += 8;
    writeWrapped(wrapText(model.bannerText, contentWidth, 9, bannerStyle, bannerColor), M, LH);

    if (Links && model.sourceEntries.length) {
      y += 8;
      sectionHeading(model.headings.sources, LH * 2);
      setF(8, "normal", navy);
      model.sourceEntries.forEach(function (entry) {
        writeWrapped(wrapText(entry.text, contentWidth, 8, "normal", navy), M, LH_SM);
        y += 2;
      });
    }

    if (measurePass) {
      var measuredH = Math.ceil(y + footerReserve + M);
      if (overflow || measuredH > PDF_MAX_SINGLE_HEIGHT) return { overflow: true };
      return { overflow: false, finalH: measuredH };
    }

    if (mode === "single") {
      H = doc.internal.pageSize.getHeight();
      var singleFootY = H - M - (footGovernance.length - 1) * footLineH;
      setF(7.5, "normal", slate);
      for (var fi = 0; fi < footGovernance.length; fi++) {
        text(footGovernance[fi], M, singleFootY + fi * footLineH);
      }
      return doc;
    }

    var totalPages = doc.getNumberOfPages();
    for (var pi = 1; pi <= totalPages; pi++) {
      doc.setPage(pi);
      var footStartY = H - M - (footGovernance.length - 1) * footLineH;
      setF(7.5, "normal", slate);
      text("Page " + pi + " of " + totalPages, W - M, footStartY - 12, { align: "right" });
      for (var fj = 0; fj < footGovernance.length; fj++) {
        text(footGovernance[fj], M, footStartY + fj * footLineH);
      }
    }
    return doc;
  }

  function runExportPDF(jsPDF) {
    var Links = window.SrfPdfThreatLinks;
    var model = RT().buildExportModel(exportContext(new Date().toLocaleString()));
    var measured = renderRedteamPdf(jsPDF, model, Links, { mode: "measure" });
    var doc;
    if (measured.overflow) {
      doc = renderRedteamPdf(jsPDF, model, Links, { mode: "paged" });
    } else {
      doc = renderRedteamPdf(jsPDF, model, Links, { mode: "single", pageHeight: measured.finalH });
    }
    doc.save(fileSlug() + ".pdf");
  }

  function exportPDF() {
    loadJsPDF().then(runExportPDF).catch(function () {
      alert("PDF library did not load. Check your connection and try again.");
    });
  }

  function exportWord() {
    var lib = window.fflate;
    if (!lib || typeof lib.zipSync !== "function") {
      alert("Word export did not load. Reload this page and try again.");
      return;
    }
    var bytes = RT().renderDocx(RT().buildExportModel(exportContext(new Date().toLocaleString())), lib);
    downloadBlob(new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    }), fileSlug() + ".docx");
  }

  function exportMarkdown() {
    var text = RT().renderMarkdown(RT().buildExportModel(exportContext(new Date().toLocaleString())));
    downloadBlob(new Blob([text], { type: "text/markdown;charset=utf-8" }), fileSlug() + ".md");
  }

  function exportCsv() {
    var text = RT().renderCsv(RT().buildExportModel(exportContext(new Date().toLocaleString())));
    downloadBlob(new Blob([text], { type: "text/csv;charset=utf-8" }), fileSlug() + ".csv");
  }

  /* ---------- lifecycle ---------- */
  function rerenderAll() {
    buildModelSelect();
    wireFields();
    renderModelDesc();
    renderLayers();
    renderRecord();
  }

  function wireButtons() {
    $("#btn-export").addEventListener("click", exportJSON);
    $("#btn-pdf").addEventListener("click", exportPDF);
    $("#btn-word").addEventListener("click", exportWord);
    $("#btn-md").addEventListener("click", exportMarkdown);
    $("#btn-csv").addEventListener("click", exportCsv);
    $("#btn-import").addEventListener("click", function () { $("#file-import").click(); });
    $("#file-import").addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) importJSON(e.target.files[0]);
      e.target.value = "";
    });
    $("#btn-reset").addEventListener("click", function () {
      if (!confirm("Clear this scoping record and start over?")) return;
      state = defaultState();
      save();
      rerenderAll();
    });
  }

  function autonomyOptionLabel(row) {
    var base = row.label || row.id;
    if (row.id === "L3") return "L3: Human-supervised (within guardrails)";
    if (row.id === "L5") return "L5: Full autonomy (cross-domain; intervention required)";
    return base.replace(/\u2014/g, ":");
  }

  function fillAutonomyFromOversight(rows) {
    var sel = $("#f-autonomy");
    if (!sel || !rows || !rows.length) return;
    var keep = sel.value;
    sel.innerHTML = "";
    var empty = document.createElement("option");
    empty.value = "";
    empty.textContent = "Not agentic / N/A";
    sel.appendChild(empty);
    rows.forEach(function (row) {
      var opt = document.createElement("option");
      opt.value = row.id;
      opt.textContent = autonomyOptionLabel(row);
      sel.appendChild(opt);
    });
    if (keep) sel.value = keep;
  }

  function boot() {
    Promise.all([
      fetch("/data/layers.json").then(function (r) { return r.json(); }),
      fetch("/data/matrix.json").then(function (r) { return r.json(); }),
      fetch("/data/threats.json").then(function (r) { return r.json(); }).catch(function () { return { threats: [] }; }),
      fetch("/data/oversight-levels.json").then(function (r) { return r.json(); })
    ]).then(function (res) {
      DATA.layers = res[0].layers;
      DATA.models = res[1].models;
      DATA.threats = res[2].threats || [];
      DATA.oversight = res[3];
      fillAutonomyFromOversight(DATA.oversight.autonomy_levels);
      state = load();
      rerenderAll();
      wireButtons();
    }).catch(function () {
      $("#boot-error").hidden = false;
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else { boot(); }
})();