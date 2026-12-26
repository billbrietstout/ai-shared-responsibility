/* Accountability Decision Record
 * Records one accountable party per SRF layer as a layer summary for a single
 * deployment, then exports a signable record with a Scope and Interpretation
 * appendix. No backend, no tracking; all state lives in localStorage. */
(function () {
  "use strict";

  var STORE_KEY = "srf-decision-record-v1";
  var SAMPLE_STORE_KEY = "srf-decision-record-sample-v1";
  var SAMPLE_CATALOG = {
    "starter-common": {
      id: "starter-common",
      file: "examples/example-common-knowledge-assistant-v1.json",
      name: "Example knowledge assistant",
      announce: "Fictional demo loaded: Example knowledge assistant.",
      banner: "Fictional demo loaded: Example knowledge assistant (starter example). This is not a live Decision Record. Replace or clear it before real use."
    },
    "starter-healthcare": {
      id: "starter-healthcare",
      file: "examples/example-healthcare-intake-assistant-v1.json",
      name: "Example healthcare intake assistant",
      announce: "Fictional demo loaded: Example healthcare intake assistant.",
      banner: "Fictional demo loaded: Example healthcare intake assistant (starter example). This is not a live Decision Record. Replace or clear it before real use."
    },
    "starter-finance": {
      id: "starter-finance",
      file: "examples/example-finance-payments-agent-v1.json",
      name: "Example finance payments agent",
      announce: "Fictional demo loaded: Example finance payments agent.",
      banner: "Fictional demo loaded: Example finance payments agent (starter example). This is not a live Decision Record. Replace or clear it before real use."
    },
    "starter-plant": {
      id: "starter-plant",
      file: "examples/example-plant-floor-agent-v1.json",
      name: "Plant-floor agent",
      announce: "Fictional demo loaded: Plant-floor agent.",
      banner: "Fictional demo loaded: Plant-floor agent (starter example). This is not a live Decision Record. Replace or clear it before real use."
    },
    "starter-insurance": {
      id: "starter-insurance",
      file: "srf-decision-record-example.json",
      name: "Claims triage assistant",
      announce: "Fictional demo loaded: Claims triage assistant.",
      banner: "Fictional demo loaded: Claims triage assistant (starter example). This is not a live Decision Record. Replace or clear it before real use."
    }
  };
  var SAVED_RECORD_STALE_MESSAGE =
    "This page is out of date because another tab changed the saved Decision Record. Reload this page to see the latest saved record before you make further edits. The form on this tab was not changed.";

  // Friendly labels for the framework's per-layer/operating-model default value.
  var DEFAULT_LABEL = {
    "customer-owned": "Customer-owned",
    "shared": "Shared: must be resolved",
    "model-evaluation": "Provider-built, customer-evaluated",
    "N/A": "Not in scope for this model",
    "unresolved": "Choose Layer 5 model ownership"
  };

  var OWNER_TYPES = [
    { key: "customer", label: "Customer" },
    { key: "provider", label: "Provider" },
    { key: "other", label: "Other" },
    { key: "na", label: "Out of scope" }
  ];

  var DATA = { layers: null, models: null, oversight: null };
  var state = null;
  var modelConfirmedThisSession = false;
  var dcWired = false;

  function appendixContent() {
    return window.SRF_DECISION_RECORD_APPENDIX || {};
  }

  /* ---------- helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function esc(s) { return (s == null ? "" : String(s)); }
  // Viewer's calendar date. toISOString() is UTC, so a US evening is already the next day.
  function todayISO() {
    var d = new Date();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
  }

  function defaultState() {
    return {
      system: "", org: "", vendor: "", model: "AI-SaaS", vertical: "",
      autonomy: "", override: "",
      layers: {}, // id -> { ownerType, otherName, supporting }
      gaps: "", decision: "Not decided", date: todayISO(), approver: "", review: "",
      modelOwnership: "",
      l5OwnerNeedsReconfirmation: false
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) return assignAllowlistedRecord(JSON.parse(raw));
    } catch (e) { /* ignore */ }
    return defaultState();
  }
  var skipPreserveAdr = false;
  function save(fromReset) {
    if (adrRecordsMoved()) return;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
    if (!fromReset) skipPreserveAdr = false;
    var guard = ensureAdrGuard();
    if (guard) guard.capture(loadAdrStore(), openAdrRaw());
    syncAdrExportFacts();
  }

  /* The framework default for a layer under the selected operating model. */
  function layerDefault(layer) {
    var v = (layer.operating_models || {})[state.model];
    if (state.model === "Self-Managed" && layer.id === "L5") {
      var options = layer.self_managed_l5_options || {};
      if (state.modelOwnership === "customer_owned") return options.customer_owned || "customer-owned";
      if (state.modelOwnership === "external_supplier") return options.external_supplier || "shared";
      return "unresolved";
    }
    if (v === "model-ownership-dependent") return "unresolved";
    return v || "N/A";
  }

  /* Suggested owner type from the framework default, used as the starting point. */
  function suggestedOwnerType(def) {
    if (def === "customer-owned") return "customer";
    if (def === "N/A") return "na";
    return "other"; // shared / model-evaluation force an explicit choice
  }

  /* Resolve a layer's accountable party to a display name. */
  function resolveOwner(id) {
    var ls = state.layers[id] || {};
    if (ls.ownerType === "customer") return state.org || "(customer not named)";
    if (ls.ownerType === "provider") return state.vendor || "(provider not named)";
    if (ls.ownerType === "na") return "Out of scope";
    if (ls.ownerType === "other") return ls.otherName || "(not named)";
    return "(not assigned)";
  }

  /* A layer is unresolved if it is in scope but has no single named owner. */
  function countUnresolved() {
    var n = 0;
    if (!DATA.layers) return 0;
    DATA.layers.forEach(function (layer) {
      if (layerUnresolved(layer)) n++;
    });
    return n;
  }

  function recordHasDataFrom(current) {
    var saved = state;
    state = current;
    var result = false;
    try {
      var keys = ["system", "org", "vendor", "gaps", "approver", "review", "vertical", "autonomy", "override"];
      for (var i = 0; i < keys.length; i++) {
        if (state[keys[i]] && String(state[keys[i]]).trim()) {
          result = true;
          break;
        }
      }
      if (!result && state.decision && state.decision !== "Not decided") result = true;
      if (!result && state.model && state.model !== "AI-SaaS") result = true;
      if (!result && state.modelOwnership && String(state.modelOwnership).trim()) result = true;
      if (!result && DATA.layers) {
        for (var n = 0; n < DATA.layers.length; n++) {
          var layer = DATA.layers[n];
          var ls = state.layers[layer.id];
          if (!ls) continue;
          if ((ls.otherName && String(ls.otherName).trim()) || (ls.supporting && String(ls.supporting).trim())) {
            result = true;
            break;
          }
          if (ls.ownerType && ls.ownerType !== suggestedOwnerType(layerDefault(layer))) {
            result = true;
            break;
          }
        }
      }
    } finally {
      state = saved;
    }
    return result;
  }
  function recordHasData() {
    return recordHasDataFrom(state);
  }
  function persistedRecordHasEntries() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return false;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return false;
      return recordHasDataFrom(assignAllowlistedRecord(parsed));
    } catch (e) {
      return false;
    }
  }
  function shouldConfirmReplace() {
    return recordHasData() || persistedRecordHasEntries();
  }

  function l5HasRealStoredOwner(ls) {
    if (!ls) return false;
    var ownerType = ls.ownerType;
    return ownerType === "customer" || ownerType === "provider" || ownerType === "other";
  }

  function focusL5OwnerControl() {
    var cards = $("#layers").querySelectorAll(".layer-card");
    var card = null;
    for (var i = 0; i < cards.length; i++) {
      var tag = cards[i].querySelector(".layer-card__tag");
      if (tag && tag.textContent === "L5") {
        card = cards[i];
        break;
      }
    }
    if (!card) return;
    var active = card.querySelector(".seg__btn.is-active");
    if (active) {
      active.focus();
      return;
    }
    var heading = card.querySelector(".layer-card__tag");
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus();
    }
  }

  function layerUnresolved(layer) {
    var id = layer.id;
    var ls = state.layers[id] || {};
    if (id === "L5" && state.model === "Self-Managed" && !state.modelOwnership) return true;
    if (id === "L5" && state.l5OwnerNeedsReconfirmation && state.model === "Self-Managed") return true;
    if (ls.ownerType === "na") return false;
    if (!ls.ownerType) return true;
    if (ls.ownerType === "customer") return !state.org;
    if (ls.ownerType === "provider") return !state.vendor;
    if (ls.ownerType === "other") return !(ls.otherName && ls.otherName.trim());
    return true;
  }

  /* ---------- operating models ---------- */
  function findModel(id) {
    if (!DATA.models) return null;
    for (var i = 0; i < DATA.models.length; i++) {
      if (DATA.models[i].id === id) return DATA.models[i];
    }
    return null;
  }
  function isCoreModel(id) {
    var m = findModel(id);
    return !!(m && m.provenance === "cosai-core");
  }
  function isSelectableModel(id) {
    var m = findModel(id);
    return !!(m && (m.provenance === "cosai-core" || (m.id === "Self-Managed" && m.provenance === "proposed-extension")));
  }
  function coreModels() {
    return DATA.models.filter(function (m) { return m && m.provenance === "cosai-core"; });
  }
  function selectableModels() {
    return DATA.models.filter(function (m) { return isSelectableModel(m.id); });
  }
  function ownershipLabel(value) {
    if (value === "customer_owned") return "Customer-owned model";
    if (value === "external_supplier") return "External model supplier";
    return "Missing";
  }
  function modelDisplayName(id) {
    var m = findModel(id);
    var raw = (m && m.name) ? m.name : (id == null ? "" : String(id));
    raw = raw.replace(/\s+/g, " ").trim();
    if (raw.length > 120) raw = raw.slice(0, 117) + "...";
    return raw;
  }
  /* Shown when a saved or imported record names a model outside SRF v1.0. */
  function nonCoreNote(id) {
    var name = modelDisplayName(id);
    if (!name) {
      return "This record has no operating model. Choose AI-SaaS, AI-PaaS, Agent-PaaS, or IaaS.";
    }
    return "The operating model on this record is " + name + ". That model is not in SRF v1.0. Choose AI-SaaS, AI-PaaS, Agent-PaaS, or IaaS.";
  }
  function operatingModelLabel() {
    var name = modelDisplayName(state.model);
    if (state.model === "Self-Managed") return "Self-Managed (site extension)";
    if (isCoreModel(state.model)) return name;
    if (!name) return "None (not in SRF v1.0)";
    return name + " (not in SRF v1.0)";
  }

  /* ---------- build form ---------- */
  function buildModelSelect() {
    var sel = $("#f-model");
    var current = state.model == null ? "" : String(state.model);
    sel.innerHTML = "";
    sel.setAttribute("aria-describedby", "model-desc");
    if (!isSelectableModel(state.model)) {
      var held = el("option");
      held.value = current;
      held.textContent = modelDisplayName(state.model)
        ? modelDisplayName(state.model) + " (not in SRF v1.0)"
        : "Choose an SRF v1.0 model";
      sel.appendChild(held);
    }
    selectableModels().forEach(function (m) {
      var o = el("option");
      o.value = m.id;
      o.textContent = m.id === "Self-Managed" ? "Self-Managed (site extension)" : (m.name + " (" + m.short + ")");
      sel.appendChild(o);
    });
    sel.value = current;
  }

  function renderModelDesc() {
    var note = $("#model-desc");
    var ownership = $("#model-ownership");
    if (state.model === "Self-Managed") {
      note.classList.remove("rec-valid", "rec-valid--bad");
      note.style.fontStyle = "";
      note.removeAttribute("role");
      note.textContent = "Site extension by aisharedresponsibility.com. The customer owns and runs Layers 1 to 4 on infrastructure it controls. Layer 5 depends on who owns the model.";
      if (ownership) {
        ownership.hidden = false;
        if (!state.modelOwnership) ownership.setAttribute("aria-describedby", "ownership-error");
        else ownership.removeAttribute("aria-describedby");
      }
      var err = $("#ownership-error");
      if (err) err.hidden = !!state.modelOwnership;
      var customer = $("#f-ownership-customer");
      var supplier = $("#f-ownership-supplier");
      if (customer) customer.checked = state.modelOwnership === "customer_owned";
      if (supplier) supplier.checked = state.modelOwnership === "external_supplier";
      return;
    }
    if (ownership) ownership.hidden = true;
    if (!isSelectableModel(state.model)) {
      note.classList.add("rec-valid", "rec-valid--bad");
      note.style.fontStyle = "normal";
      note.setAttribute("role", "status");
      note.textContent = nonCoreNote(state.model);
      return;
    }
    note.classList.remove("rec-valid", "rec-valid--bad");
    note.style.fontStyle = "";
    note.removeAttribute("role");
    var m = findModel(state.model);
    note.textContent = m ? m.description : "";
  }

  function ensureLayerState(layer) {
    var id = layer.id;
    if (!state.layers[id]) {
      state.layers[id] = { ownerType: suggestedOwnerType(layerDefault(layer)), otherName: "", supporting: "" };
    }
  }

  function renderLayers() {
    var wrap = $("#layers");
    var active = document.activeElement;
    var focusKey = active && active.dataset ? (active.dataset.layerOwner || active.id || "") : "";
    wrap.innerHTML = "";
    DATA.layers.forEach(function (layer) {
      ensureLayerState(layer);
      var id = layer.id;
      var ls = state.layers[id];
      var def = layerDefault(layer);

      var card = el("div", "layer-card");
      card.style.setProperty("--accent", "var(" + (layer.color_var || "--cosai-blue") + ")");

      var head = el("div", "layer-card__head");
      var tag = el("span", "layer-card__tag", id);
      var name = el("span", "layer-card__name", layer.name);
      var badge = el("span", "layer-card__default badge-" + def.replace(/[^a-z]/gi, "").toLowerCase(), DEFAULT_LABEL[def] || def);
      head.appendChild(tag);
      head.appendChild(name);
      head.appendChild(badge);
      card.appendChild(head);

      // owner-type segmented control
      var seg = el("div", "seg", null);
      seg.setAttribute("role", "group");
      seg.setAttribute("aria-label", id + " accountable party");
      OWNER_TYPES.forEach(function (ot) {
        var b = el("button", "seg__btn" + (ls.ownerType === ot.key ? " is-active" : ""), ot.label);
        b.type = "button";
        b.dataset.layerOwner = id + ":" + ot.key;
        b.addEventListener("click", function () {
          ls.ownerType = ot.key;
          if (id === "L5") state.l5OwnerNeedsReconfirmation = false;
          save();
          renderLayers();
          renderRecord();
        });
        seg.appendChild(b);
      });
      card.appendChild(seg);

      if (ls.ownerType === "other") {
        var f = el("div", "field field--tight");
        var inp = el("input", "field__input");
        inp.type = "text";
        inp.maxLength = 200;
        inp.placeholder = "Name the single accountable party";
        inp.value = ls.otherName || "";
        inp.addEventListener("input", function () { ls.otherName = inp.value; save(); renderRecord(); });
        f.appendChild(inp);
        card.appendChild(f);
      }

      var sup = el("div", "field field--tight");
      var supInp = el("input", "field__input field__input--sm");
      supInp.type = "text";
      supInp.maxLength = 300;
      supInp.placeholder = "Supporting / consulted parties (optional)";
      supInp.value = ls.supporting || "";
      supInp.addEventListener("input", function () { ls.supporting = supInp.value; save(); renderRecord(); });
      sup.appendChild(supInp);
      card.appendChild(sup);

      if (id === "L5" && state.model === "Self-Managed" && !state.modelOwnership) {
        card.appendChild(el("p", "layer-card__warn", "Choose Layer 5 model ownership."));
      }
      if (layerUnresolved(layer)) {
        card.appendChild(el("p", "layer-card__warn", "Unresolved: name one accountable party."));
      }
      if (id === "L5" && state.l5OwnerNeedsReconfirmation && state.model === "Self-Managed") {
        var notice = el("div", "l5-reconfirm");
        notice.setAttribute("role", "status");
        notice.appendChild(el("p", null, "Layer 5 model ownership changed. Confirm the L5 finding owner still applies."));
        notice.appendChild(el("p", null, "Needs reconfirmation"));
        var actions = el("div", "l5-reconfirm__actions");
        var keep = el("button", "btn btn--ghost", "Keep");
        keep.type = "button";
        keep.id = "l5-reconfirm-keep";
        keep.addEventListener("click", function () {
          state.l5OwnerNeedsReconfirmation = false;
          save();
          renderLayers();
          renderRecord();
          focusL5OwnerControl();
        });
        var clearBtn = el("button", "btn btn--ghost", "Clear and choose again");
        clearBtn.type = "button";
        clearBtn.id = "l5-reconfirm-clear";
        clearBtn.addEventListener("click", function () {
          state.l5OwnerNeedsReconfirmation = false;
          state.layers.L5 = state.layers.L5 || {};
          state.layers.L5.ownerType = "";
          state.layers.L5.otherName = "";
          save();
          renderLayers();
          renderRecord();
          var ownerBtn = $("#layers").querySelector('[data-layer-owner^="L5:"]');
          if (ownerBtn) ownerBtn.focus();
        });
        actions.appendChild(keep);
        actions.appendChild(clearBtn);
        notice.appendChild(actions);
        card.appendChild(notice);
      }

      wrap.appendChild(card);
    });
    if (focusKey) {
      var restore = wrap.querySelector('[data-layer-owner="' + focusKey + '"]') || document.getElementById(focusKey);
      if (restore) restore.focus();
    }
  }

  /* ---------- live record ---------- */
  function metaText(value) {
    if (value == null || String(value).trim() === "") return "Not stated";
    return String(value);
  }
  function metaRow(label, value) {
    var r = el("div", "rec-meta__row");
    r.appendChild(el("span", "rec-meta__k", label));
    r.appendChild(el("span", "rec-meta__v", metaText(value)));
    return r;
  }

  function renderRecord() {
    var r = $("#record");
    r.innerHTML = "";

    r.appendChild(el("div", "rec-eyebrow", "AI Accountability Decision Record"));
    r.appendChild(el("h2", "rec-title", state.system || "Untitled deployment"));

    var meta = el("div", "rec-meta");
    meta.appendChild(metaRow("Accountable org", state.org));
    meta.appendChild(metaRow("Provider", state.vendor));
    meta.appendChild(metaRow("Operating model", operatingModelLabel()));
    if (state.model === "Self-Managed") {
      meta.appendChild(metaRow("Layer 5 model ownership", ownershipLabel(state.modelOwnership)));
    }
    if (state.vertical) meta.appendChild(metaRow("Industry", verticalLabel(state.vertical)));
    if (state.autonomy) meta.appendChild(metaRow("Autonomy", state.autonomy));
    if (state.override) meta.appendChild(metaRow("Override tier", state.override));
    r.appendChild(meta);
    if (!isSelectableModel(state.model)) {
      r.appendChild(el("div", "rec-valid rec-valid--bad", nonCoreNote(state.model)));
    }

    // layer table
    var unresolved = 0;
    var table = el("div", "rec-table");
    var thead = el("div", "rec-row rec-row--head");
    thead.appendChild(el("span", "rec-cell rec-cell--layer", "Layer"));
    thead.appendChild(el("span", "rec-cell rec-cell--owner", appendixContent().layer_table_heading || "Accountable party (layer summary)"));
    table.appendChild(thead);

    DATA.layers.forEach(function (layer) {
      var row = el("div", "rec-row");
      var lcell = el("span", "rec-cell rec-cell--layer");
      lcell.appendChild(el("strong", null, layer.id));
      lcell.appendChild(document.createTextNode(" " + recordLayerLabel(layer)));
      row.appendChild(lcell);

      var owner = resolveOwner(layer.id);
      if (layer.id === "L5" && state.l5OwnerNeedsReconfirmation && state.model === "Self-Managed") {
        owner = owner + " (Needs reconfirmation)";
      }
      var ocell = el("span", "rec-cell rec-cell--owner", owner);
      if (layerUnresolved(layer)) { ocell.classList.add("is-unresolved"); unresolved++; }
      var sup = (state.layers[layer.id] || {}).supporting;
      if (sup) { var s = el("small", "rec-cell__sup", "supporting: " + sup); ocell.appendChild(s); }
      row.appendChild(ocell);
      table.appendChild(row);
    });
    r.appendChild(table);
    r.appendChild(el("p", "rec-scope-note", appendixContent().layer_summary_note_web ||
      "This table is a layer summary. It does not show that every activity in a layer has an owner. See the Scope and Interpretation guidance on this page."));

    if (state.gaps) {
      var g = el("div", "rec-block");
      g.appendChild(el("div", "rec-block__h", "Open gaps / accepted residual risk"));
      g.appendChild(el("p", "rec-block__p", state.gaps));
      r.appendChild(g);
    }

    var dec = el("div", "rec-decision rec-decision--" + state.decision.replace(/[^a-z]/gi, "").toLowerCase());
    dec.appendChild(el("span", "rec-decision__label", "Decision"));
    dec.appendChild(el("span", "rec-decision__value", state.decision));
    r.appendChild(dec);

    var sign = el("div", "rec-meta");
    sign.appendChild(metaRow("Approver", state.approver));
    sign.appendChild(metaRow("Date", state.date));
    if (state.review) sign.appendChild(metaRow("Next review", state.review));
    r.appendChild(sign);

    var banner = el("div", "rec-valid " + (unresolved ? "rec-valid--bad" : "rec-valid--ok"));
    banner.textContent = unresolved
      ? unresolved + " layer" + (unresolved > 1 ? "s" : "") + " still unresolved. Shared is not a valid final answer."
      : "Every in-scope layer has one named accountable party.";
    r.appendChild(banner);

    r.appendChild(el("div", "rec-gen", "Generated " + new Date().toLocaleString() + " · aisharedresponsibility.com"));
  }

  function verticalLabel(v) {
    var map = { finance: "Financial services", healthcare: "Healthcare", insurance: "Insurance",
      "public-sector": "Public sector", defense: "Defense / DoD", manufacturing: "Manufacturing" };
    return map[v] || v;
  }

  /* ---------- field wiring ---------- */
  function bindField(id, key, after) {
    var node = $("#" + id);
    if (!node) return;
    node.value = state[key] || "";
    var evt = (node.tagName === "SELECT") ? "change" : "input";
    node.addEventListener(evt, function () {
      state[key] = node.value;
      save();
      if (after) after();
      renderRecord();
    });
  }

  function wireFields() {
    bindField("f-system", "system");
    bindField("f-org", "org", renderLayers);
    bindField("f-vendor", "vendor", renderLayers);
    bindField("f-model", "model", function () {
      modelConfirmedThisSession = true;
      buildModelSelect();
      renderModelDesc();
      renderLayers();
    });
    var customerOwn = $("#f-ownership-customer");
    var supplierOwn = $("#f-ownership-supplier");
    function setOwnership(value) {
      var previous = state.modelOwnership;
      state.modelOwnership = value;
      if (previous && previous !== value && l5HasRealStoredOwner(state.layers.L5)) {
        state.l5OwnerNeedsReconfirmation = true;
      }
      save();
      renderModelDesc();
      renderLayers();
      renderRecord();
    }
    if (customerOwn) customerOwn.addEventListener("change", function () { if (customerOwn.checked) setOwnership("customer_owned"); });
    if (supplierOwn) supplierOwn.addEventListener("change", function () { if (supplierOwn.checked) setOwnership("external_supplier"); });
    bindField("f-vertical", "vertical");
    bindField("f-autonomy", "autonomy");
    bindField("f-override", "override");
    bindField("f-gaps", "gaps");
    bindField("f-decision", "decision");
    bindField("f-date", "date");
    bindField("f-approver", "approver");
    bindField("f-review", "review");
    if (!state.date) { state.date = todayISO(); $("#f-date").value = state.date; }
  }

  /* ---------- export / import ---------- */
  var RECORD_FIELDS = [
    "system", "org", "vendor", "model", "vertical", "autonomy", "override",
    "layers", "gaps", "decision", "date", "approver", "review"
  ];
  var FIELD_LABEL = {
    system: "system name",
    org: "accountable organization",
    vendor: "provider",
    model: "operating model",
    vertical: "industry",
    autonomy: "agent autonomy",
    override: "human override tier",
    layers: "layers",
    gaps: "open gaps",
    decision: "decision",
    date: "decision date",
    approver: "approver",
    review: "next review date"
  };

  var NATIVE_IMPORT_MAX_BYTES = 1048576;
  var DEPLOYMENT_CONTEXT_ARTIFACT_TYPE = "srf-deployment-context";

  function isPlainObject(v) {
    return !!v && typeof v === "object" && !Array.isArray(v);
  }
  function isForbiddenKey(key) {
    return key === "__proto__" || key === "constructor" || key === "prototype";
  }
  function copyLayerMap(layers, fields) {
    var out = {};
    if (!isPlainObject(layers)) return out;
    var ids = Object.getOwnPropertyNames(layers);
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      if (isForbiddenKey(id)) continue;
      if (!Object.prototype.hasOwnProperty.call(layers, id)) continue;
      var ls = layers[id];
      if (!isPlainObject(ls)) continue;
      var entry = {};
      for (var f = 0; f < fields.length; f++) {
        var field = fields[f];
        if (isForbiddenKey(field)) continue;
        if (!Object.prototype.hasOwnProperty.call(ls, field)) continue;
        if (typeof ls[field] === "string") entry[field] = ls[field];
      }
      out[id] = entry;
    }
    return out;
  }
  function assignAllowlistedRecord(data) {
    var next = defaultState();
    if (!isPlainObject(data)) return next;
    var keys = [
      "system", "org", "vendor", "model", "vertical", "autonomy", "override",
      "gaps", "decision", "date", "approver", "review", "modelOwnership"
    ];
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      if (isForbiddenKey(key)) continue;
      if (!Object.prototype.hasOwnProperty.call(data, key)) continue;
      if (typeof data[key] === "string") next[key] = data[key];
    }
    if (Object.prototype.hasOwnProperty.call(data, "l5OwnerNeedsReconfirmation") &&
        typeof data.l5OwnerNeedsReconfirmation === "boolean") {
      next.l5OwnerNeedsReconfirmation = data.l5OwnerNeedsReconfirmation;
    }
    if (Object.prototype.hasOwnProperty.call(data, "layers")) {
      next.layers = copyLayerMap(data.layers, ["ownerType", "otherName", "supporting"]);
    }
    return next;
  }
  function englishList(items) {
    if (items.length < 2) return items[0] || "";
    if (items.length === 2) return items[0] + " and " + items[1];
    return items.slice(0, -1).join(", ") + ", and " + items[items.length - 1];
  }
  function ownerTypeOk(key) {
    if (key == null || key === "") return true;
    for (var i = 0; i < OWNER_TYPES.length; i++) {
      if (OWNER_TYPES[i].key === key) return true;
    }
    return false;
  }
  var DECISION_RECORD_ARTIFACT_TYPE = "srf-decision-record";
  var REDTEAM_IMPORT_KEYS = [
    "overrideTier", "autonomyLevel", "autonomy_level", "testers", "window",
    "evidenceNotes", "interventionContact", "deploymentCharacteristics",
    "providerEnforcedTermination", "oversightLevelsVersion",
    "includedExcludedThreats", "inventoryRef", "inventoryLastReviewed",
    "contractClauseRef"
  ];

  function layerMapHasKey(layers, key) {
    if (!isPlainObject(layers)) return false;
    var ids = Object.keys(layers);
    for (var i = 0; i < ids.length; i++) {
      var ls = layers[ids[i]];
      if (isPlainObject(ls) && Object.prototype.hasOwnProperty.call(ls, key)) return true;
    }
    return false;
  }

  function looksLikeRedteamScope(data) {
    for (var i = 0; i < REDTEAM_IMPORT_KEYS.length; i++) {
      if (Object.prototype.hasOwnProperty.call(data, REDTEAM_IMPORT_KEYS[i])) return true;
    }
    return layerMapHasKey(data.layers, "authRef");
  }

  function validateRecord(data) {
    if (!isPlainObject(data)) {
      return "This file is not a Decision Record. Export JSON saves one record as a .json file.";
    }
    if (Object.prototype.hasOwnProperty.call(data, "artifact_type")) {
      if (data.artifact_type === DEPLOYMENT_CONTEXT_ARTIFACT_TYPE) {
        return "This file is a deployment context transfer file, not an Accountability Decision Record (ADR). Use Preview deployment context. This form was left unchanged.";
      }
      if (typeof data.artifact_type !== "string" || data.artifact_type !== DECISION_RECORD_ARTIFACT_TYPE) {
        return "This file is not an Accountability Decision Record (ADR). Its artifact type does not match this tool. Use a file saved with Export JSON. This form was left unchanged.";
      }
    }
    if (Object.prototype.hasOwnProperty.call(data, "schema_version") && data.schema_version !== "1.0") {
      return "This file uses a schema version this tool does not support. Import accepts a missing schema version or the exact text 1.0. This form was left unchanged.";
    }
    if (looksLikeRedteamScope(data)) {
      return "This file is a Red Team Scoping record, not an Accountability Decision Record (ADR). Open it in Red Team Scoping. This form was left unchanged.";
    }
    var missing = [];
    for (var i = 0; i < RECORD_FIELDS.length; i++) {
      if (!Object.prototype.hasOwnProperty.call(data, RECORD_FIELDS[i])) missing.push(RECORD_FIELDS[i]);
    }
    if (missing.length) {
      if (missing.length > 4) {
        return "This file is not a Decision Record. It does not include the fields Export JSON writes, such as the system name, the operating model, and the layers. Download the example to see a complete record.";
      }
      var labels = missing.map(function (k) { return "the " + (FIELD_LABEL[k] || k); });
      return "This file is not a Decision Record. It is missing " + englishList(labels) + ". Use a file saved with Export JSON.";
    }
    for (var s = 0; s < RECORD_FIELDS.length; s++) {
      var key = RECORD_FIELDS[s];
      if (key === "layers") continue;
      if (typeof data[key] !== "string") {
        return "This file is not a Decision Record. The " + (FIELD_LABEL[key] || key) + " must be text. Use a file saved with Export JSON.";
      }
    }
    if (!isPlainObject(data.layers)) {
      return "This file is not a Decision Record. The layers entry must be a set of layers. Use a file saved with Export JSON.";
    }
    if (!findModel(data.model)) {
      var modelName = data.model ? " (" + data.model + ")" : "";
      return "This file names an operating model this site does not have" + modelName + ". Use a file saved with Export JSON.";
    }
    var known = {};
    DATA.layers.forEach(function (layer) { known[layer.id] = true; });
    var ids = Object.keys(data.layers);
    for (var n = 0; n < ids.length; n++) {
      var id = ids[n];
      if (!known[id]) {
        return "This file names a layer this framework does not have (" + id + "). Use a file saved with Export JSON.";
      }
      var ls = data.layers[id];
      if (!isPlainObject(ls) || !ownerTypeOk(ls.ownerType)) {
        var got = (ls && typeof ls.ownerType === "string" && ls.ownerType) ? " (" + ls.ownerType + ")" : "";
        return "This file uses an owner type this record does not have" + got + " for " + id + ". Use Customer, Provider, Other, or Out of scope.";
      }
      if ((ls.otherName != null && typeof ls.otherName !== "string") ||
          (ls.supporting != null && typeof ls.supporting !== "string")) {
        return "This file is not a Decision Record. The owner name and supporting parties for " + id + " must be text. Use a file saved with Export JSON.";
      }
    }
    if (Object.prototype.hasOwnProperty.call(data, "modelOwnership")) {
      var ownership = data.modelOwnership;
      if (ownership !== "" && ownership !== "customer_owned" && ownership !== "external_supplier") {
        return "This file uses a Layer 5 model ownership value this record does not have. Use Customer-owned model, External model supplier, or leave it blank.";
      }
    }
    return "";
  }
  function recordFromImport(data) {
    var next = assignAllowlistedRecord(data);
    if (data.modelOwnership === "customer_owned" || data.modelOwnership === "external_supplier" || data.modelOwnership === "") {
      next.modelOwnership = data.modelOwnership;
    } else if (Object.prototype.hasOwnProperty.call(data, "modelOwnership")) {
      next.modelOwnership = "";
    }
    return next;
  }
  function exportJSON() {
    var unresolvedN = countUnresolved();
    var payload = {
      artifact_type: "srf-decision-record",
      schema_version: "1.0",
      record_status: unresolvedN > 0 ? "incomplete" : "complete",
      unresolved_layers: unresolvedN
    };
    RECORD_FIELDS.forEach(function (key) { payload[key] = state[key]; });
    if (state.model === "Self-Managed") payload.modelOwnership = state.modelOwnership || "";
    payload.computed_in_browser = true;
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    downloadBlob(blob, fileSlug() + ".json");
  }
  function importJSON(file) {
    if (!file || file.size > NATIVE_IMPORT_MAX_BYTES) {
      alert("This file is larger than 1,048,576 bytes (1 mebibyte). Import did not read the file. This form was left unchanged.");
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var data;
      try {
        data = JSON.parse(reader.result);
      } catch (e) {
        alert("This file is not JSON. Export JSON saves a Decision Record as a .json file.");
        return;
      }
      var message = validateRecord(data);
      if (message) {
        alert(message);
        return;
      }
      function applyImportedAdr() {
        applyImportedRecord(data, null);
      }
      if (recordHasData() || persistedRecordHasEntries()) {
        dc().confirmAction({
          title: "Replace this record",
          message: "Replace this Decision Record with the file? You cannot undo this.",
          confirmLabel: "Replace record",
          onConfirm: applyImportedAdr
        });
        return;
      }
      applyImportedAdr();
    };
    reader.readAsText(file);
  }

  function persistableState() {
    var out = {};
    RECORD_FIELDS.forEach(function (key) { out[key] = state[key]; });
    if (state.model === "Self-Managed") out.modelOwnership = state.modelOwnership || "";
    return out;
  }

  function exportCurrentOrPersistedJSON() {
    if (recordHasData() || !persistedRecordHasEntries()) {
      exportJSON();
      return;
    }
    var saved = state;
    try {
      var raw = localStorage.getItem(STORE_KEY);
      state = assignAllowlistedRecord(JSON.parse(raw));
      exportJSON();
    } catch (e) {
      state = saved;
      exportJSON();
    } finally {
      state = saved;
    }
  }

  function sampleById(id) {
    return SAMPLE_CATALOG[id] || null;
  }

  function sampleHref(sample) {
    return "/tools/decision-record/" + sample.file;
  }

  function readSampleOrigin() {
    try {
      var raw = sessionStorage.getItem(SAMPLE_STORE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.id || !SAMPLE_CATALOG[parsed.id]) return null;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function writeSampleOrigin(id, dismissed) {
    try {
      sessionStorage.setItem(SAMPLE_STORE_KEY, JSON.stringify({
        id: id,
        dismissed: !!dismissed
      }));
    } catch (e) { /* ignore */ }
  }

  function announceSample(msg) {
    var live = $("#sample-live");
    if (!live) return;
    live.textContent = msg || "";
  }

  function renderSampleBanner() {
    var box = $("#sample-banner");
    var text = $("#sample-banner-text");
    if (!box || !text) return;
    var origin = readSampleOrigin();
    if (!origin || origin.dismissed) {
      box.hidden = true;
      text.textContent = "";
      return;
    }
    var sample = sampleById(origin.id);
    if (!sample) {
      box.hidden = true;
      return;
    }
    text.textContent = sample.banner;
    box.hidden = false;
  }

  function measureStickyOffset() {
    var host = document.querySelector("site-nav");
    var nav = null;
    if (host && host.shadowRoot) nav = host.shadowRoot.querySelector(".nav");
    if (!nav) nav = document.querySelector(".nav") || host;
    var height = 0;
    if (nav) height = Math.ceil(nav.getBoundingClientRect().height);
    if (!height) height = 120;
    document.documentElement.style.setProperty("--adr-sticky-offset", height + "px");
    return height;
  }

  function stickyNavBottom() {
    var host = document.querySelector("site-nav");
    var nav = null;
    if (host && host.shadowRoot) nav = host.shadowRoot.querySelector(".nav");
    if (!nav) nav = document.querySelector(".nav") || host;
    if (!nav) return measureStickyOffset();
    var style = window.getComputedStyle(nav);
    var pinned = style.position === "sticky" || style.position === "fixed";
    if (!pinned) return 0;
    var rect = nav.getBoundingClientRect();
    if (rect.bottom > 1 && rect.top < window.innerHeight) return rect.bottom;
    return measureStickyOffset();
  }

  function instantScrollBy(dy) {
    var root = document.documentElement;
    var prev = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollBy({ top: dy, left: 0, behavior: "auto" });
    root.style.scrollBehavior = prev;
  }

  function scrollSampleBannerIntoView() {
    var box = $("#sample-banner");
    if (!box || box.hidden) return;
    measureStickyOffset();
    var margin = 16;
    var navBottom = stickyNavBottom();
    var topLimit = navBottom > 0 ? navBottom + margin : margin;
    var bottomLimit = window.innerHeight - 16;
    var rect = box.getBoundingClientRect();
    var dy = 0;
    if (rect.bottom > bottomLimit) dy = rect.bottom - bottomLimit;
    if ((rect.top - dy) < topLimit) dy = rect.top - topLimit;
    if (dy) instantScrollBy(dy);
  }

  function focusSampleBanner() {
    var title = $("#sample-banner-title");
    var box = $("#sample-banner");
    if (!title || !box || box.hidden) return;
    try {
      title.focus({ preventScroll: true });
    } catch (e) {
      try { title.focus(); } catch (e2) { /* ignore */ }
    }
    scrollSampleBannerIntoView();
  }

  function applyImportedRecord(data, sampleId) {
    if (adrRecordsMoved()) return false;
    state = recordFromImport(data);
    save();
    if (sampleId && SAMPLE_CATALOG[sampleId]) writeSampleOrigin(sampleId, false);
    else {
      try { sessionStorage.removeItem(SAMPLE_STORE_KEY); } catch (e) { /* ignore */ }
    }
    rerenderAll();
    renderSampleBanner();
    return true;
  }

  function confirmReplaceRecord(opts) {
    opts = opts || {};
    var existing = document.getElementById("dc-confirm-dialog");
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    var dialog = el("dialog", "dc-confirm");
    dialog.id = "dc-confirm-dialog";
    dialog.setAttribute("aria-labelledby", "dc-confirm-title");
    dialog.setAttribute("aria-describedby", "dc-confirm-message");
    var title = el("h2", "dc-confirm__title", opts.title || "Confirm");
    title.id = "dc-confirm-title";
    var message = el("p", "dc-confirm__message", opts.message || "");
    message.id = "dc-confirm-message";
    var actions = el("div", "dc-actions");
    var download = el("button", "btn btn--ghost", "Download current JSON first");
    download.type = "button";
    download.id = "adr-confirm-download";
    var cancel = el("button", "btn btn--ghost", opts.cancelLabel || "Cancel");
    cancel.type = "button";
    cancel.id = "dc-confirm-cancel";
    var ok = el("button", "btn btn--primary", opts.confirmLabel || "Replace with sample");
    ok.type = "button";
    ok.id = "dc-confirm-ok";
    actions.appendChild(download);
    actions.appendChild(cancel);
    actions.appendChild(ok);
    dialog.appendChild(title);
    dialog.appendChild(message);
    dialog.appendChild(actions);
    document.body.appendChild(dialog);

    var settled = false;
    function finish(accepted) {
      if (settled) return;
      settled = true;
      try {
        if (dialog.open && typeof dialog.close === "function") dialog.close();
      } catch (e) { /* ignore */ }
      if (dialog.parentNode) dialog.parentNode.removeChild(dialog);
      if (accepted) {
        if (opts.onConfirm) opts.onConfirm();
      } else {
        if (opts.onCancel) opts.onCancel();
        if (opts.returnFocus) {
          try { opts.returnFocus.focus(); } catch (e) { /* ignore */ }
        }
      }
    }
    download.addEventListener("click", function () {
      exportCurrentOrPersistedJSON();
      announceSample("Downloaded current JSON.");
      try { cancel.focus(); } catch (e) { /* ignore */ }
    });
    cancel.addEventListener("click", function () { finish(false); });
    ok.addEventListener("click", function () { finish(true); });
    dialog.addEventListener("cancel", function (ev) {
      ev.preventDefault();
      finish(false);
    });
    dialog.addEventListener("keydown", function (ev) {
      if (ev.key !== "Tab") return;
      var nodes = [download, cancel, ok];
      var idx = nodes.indexOf(document.activeElement);
      if (idx < 0) idx = 1;
      if (ev.shiftKey) {
        idx = idx <= 0 ? nodes.length - 1 : idx - 1;
      } else {
        idx = idx >= nodes.length - 1 ? 0 : idx + 1;
      }
      ev.preventDefault();
      nodes[idx].focus();
    });
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "open");
    try { cancel.focus(); } catch (e) { /* ignore */ }
  }

  function utf8ByteLength(text) {
    if (typeof TextEncoder === "function") return new TextEncoder().encode(text).length;
    return unescape(encodeURIComponent(text)).length;
  }

  function parseAndValidateImportText(text) {
    var bytes = utf8ByteLength(text);
    if (bytes > NATIVE_IMPORT_MAX_BYTES) {
      return { error: "This file is larger than 1,048,576 bytes (1 mebibyte). Import did not read the file. This form was left unchanged." };
    }
    var data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return { error: "This file is not JSON. Export JSON saves a Decision Record as a .json file." };
    }
    var message;
    try {
      message = validateRecord(data);
    } catch (e) {
      return { error: "This file is not a Decision Record. Export JSON saves one record as a .json file." };
    }
    if (message) return { error: message };
    return { data: data };
  }

  function offerReplaceThenApply(data, sampleId, replaceOpts) {
    function apply() {
      var ok = applyImportedRecord(data, sampleId);
      if (!ok) return;
      if (sampleId) {
        var sample = sampleById(sampleId);
        if (sample) announceSample(sample.announce);
        focusSampleBanner();
      }
    }
    if (shouldConfirmReplace()) {
      confirmReplaceRecord({
        title: replaceOpts.title,
        message: replaceOpts.message,
        confirmLabel: replaceOpts.confirmLabel,
        returnFocus: replaceOpts.returnFocus,
        onConfirm: apply,
        onCancel: replaceOpts.onCancel
      });
      return;
    }
    apply();
  }

  function loadSample(id, trigger) {
    var sample = sampleById(id);
    if (!sample) return;
    fetch(sampleHref(sample), { method: "GET", cache: "no-store" }).then(function (res) {
      if (!res.ok) {
        alert("This file is not JSON. Export JSON saves a Decision Record as a .json file.");
        return null;
      }
      return res.text();
    }).then(function (text) {
      if (text == null) return;
      var parsed = parseAndValidateImportText(text);
      if (parsed.error) {
        alert(parsed.error);
        return;
      }
      offerReplaceThenApply(parsed.data, id, {
        title: "Replace this record with a sample?",
        message: "Loading " + sample.name + " replaces every entry in this Decision Record. You cannot undo this. Download the current record first if you want to keep it.",
        confirmLabel: "Replace with sample",
        returnFocus: trigger,
        onCancel: function () { announceSample("Sample load canceled."); }
      });
    }).catch(function () {
      alert("This file is not JSON. Export JSON saves a Decision Record as a .json file.");
    });
  }

  function showSavedRecordStale() {
    var node = $("#dc-tab-status");
    if (!node) return;
    node.hidden = false;
    node.textContent = SAVED_RECORD_STALE_MESSAGE;
  }

  function wireSavedRecordStorage() {
    if (typeof window === "undefined" || typeof window.addEventListener !== "function") return;
    window.addEventListener("storage", function (ev) {
      if (ev.key === STORE_KEY || ev.key === null) showSavedRecordStale();
    });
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
    var s = (state.system || "decision-record").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return "srf-decision-record-" + (s || "untitled");
  }

  /* ---------- PDF ---------- */
  function exportPDF() {
    var jsPDF = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
    if (!jsPDF) { alert("PDF library did not load. Reload the page and try again."); return; }
    var appendix = appendixContent();
    if (!appendix.title || !appendix.sections) {
      alert("Scope and Interpretation text did not load. Reload the page and try again.");
      return;
    }
    var unresolvedN = countUnresolved();
    if (unresolvedN) {
      var noun = unresolvedN === 1 ? "layer has" : "layers have";
      var proceed = confirm(unresolvedN + " " + noun + " no named party. The PDF will be marked DRAFT. Download it anyway?");
      if (!proceed) return;
    }

    var doc = new jsPDF({ unit: "pt", format: "letter" });
    var M = 54;
    var W = doc.internal.pageSize.getWidth();
    var H = doc.internal.pageSize.getHeight();
    var RIGHT = W - M;
    var BOTTOM = H - M;
    var contentW = RIGHT - M;
    var inkPad = 2;
    var navy = [15, 31, 61], slate = [71, 85, 105], line = [203, 213, 225];
    var y = M;
    var pageKind = "record";

    function setF(size, style, color) {
      doc.setFontSize(size);
      doc.setFont("helvetica", style || "normal");
      doc.setTextColor.apply(doc, color || navy);
    }
    function ascent(size) { return size * 0.92; }
    function descent(size) { return size * 0.28; }
    function wrapText(value, maxWidth) {
      var raw = value == null ? "" : String(value);
      var paragraphs = raw.split(/\r\n|\n|\r/);
      var lines = [];
      paragraphs.forEach(function (para) {
        if (para === "") {
          lines.push("");
          return;
        }
        var tokens = para.split(/(\s+)/);
        var current = "";
        function pushCurrent() {
          if (current !== "") {
            lines.push(current.replace(/\s+$/, ""));
            current = "";
          }
        }
        tokens.forEach(function (tok) {
          if (!tok) return;
          var trial = current + tok;
          if (doc.getTextWidth(trial) <= maxWidth) {
            current = trial;
            return;
          }
          if (current.replace(/\s+/g, "") !== "") pushCurrent();
          var piece = tok.replace(/^\s+/, "");
          if (!piece) return;
          if (doc.getTextWidth(piece) <= maxWidth) {
            current = piece;
            return;
          }
          var chunk = "";
          for (var i = 0; i < piece.length; i++) {
            var next = chunk + piece.charAt(i);
            if (chunk && doc.getTextWidth(next) > maxWidth) {
              lines.push(chunk);
              chunk = piece.charAt(i);
            } else {
              chunk = next;
            }
          }
          current = chunk;
        });
        pushCurrent();
      });
      return lines.length ? lines : [""];
    }
    function wrapAt(value, maxWidth, size, style) {
      setF(size, style || "normal");
      return wrapText(value, maxWidth);
    }

    var footText = "Generated " + new Date().toLocaleString() + " via aisharedresponsibility.com. Applies the CoSAI AI Shared Responsibility Framework rule of one accountable party per activity. Governance artifact, not legal advice; does not by itself transfer liability.";
    var footSize = 7.5;
    var footLeading = 10;
    setF(footSize, "normal", slate);
    var wrapPad = 10;
    var footLines = wrapText(footText, contentW - wrapPad);
    var pageNumSize = 8;
    var footerBlock = footLines.length * footLeading + pageNumSize + 8;
    var contentLimit = BOTTOM - footerBlock - 6;

    function newPageTop(size) {
      return M + (size || 12) + 4;
    }
    function ensureSpace(needed, size) {
      if (y + needed <= contentLimit) return false;
      doc.addPage();
      y = newPageTop(size || 12);
      if (pageKind === "record") drawRecordContinuation();
      return true;
    }
    function drawLines(lines, x, size, leading, style, color) {
      setF(size, style, color);
      lines.forEach(function (ln) {
        ensureSpace(descent(size) + 1, size);
        if (y < M + size + 4) y = M + size + 4;
        doc.text(ln, x, y);
        y += leading;
      });
    }
    function drawRecordContinuation() {
      if (unresolvedN) {
        setF(12, "bold", [185, 28, 28]);
        y = Math.max(y, M + 16);
        doc.text(appendix.draft_label || "DRAFT: unresolved layers", M, y);
        y += 20;
      }
      setF(8, "bold", slate);
      y = Math.max(y, M + 12);
      doc.text("AI ACCOUNTABILITY DECISION RECORD (continued)", M, y);
      y += 18;
    }
    function drawTableHeader() {
      ensureSpace(22, 8);
      doc.setDrawColor.apply(doc, line);
      setF(8, "bold", slate);
      y = Math.max(y, M + 12);
      doc.text("LAYER", M, y);
      doc.text("ACCOUNTABLE PARTY (LAYER SUMMARY)", M + 150, y);
      y += 8;
      doc.line(M, y, RIGHT, y);
      y += 16;
    }

    y = newPageTop(12);
    if (unresolvedN) {
      setF(12, "bold", [185, 28, 28]);
      doc.text(appendix.draft_label || "DRAFT: unresolved layers", M, y);
      y += 22;
    }
    setF(8, "bold", slate);
    y = Math.max(y, M + 12);
    doc.text("AI ACCOUNTABILITY DECISION RECORD", M, y);
    y += 22;
    var title = state.system || (appendix.record_cue && appendix.record_cue.pdf_untitled) || "Untitled deployment";
    setF(18, "bold", navy);
    drawLines(wrapAt(title, contentW - wrapPad, 18, "bold"), M, 18, 26, "bold", navy);
    y += 6;

    var metaPairs = [
      ["Accountable org", state.org], ["Provider", state.vendor],
      ["Operating model", operatingModelLabel()],
      ["Industry", state.vertical ? verticalLabel(state.vertical) : "General"]
    ];
    if (state.model === "Self-Managed") {
      metaPairs.push(["Layer 5 model ownership", ownershipLabel(state.modelOwnership)]);
    }
    if (state.autonomy) metaPairs.push(["Autonomy", state.autonomy]);
    if (state.override) metaPairs.push(["Override tier", state.override]);
    metaPairs.forEach(function (p) {
      var label = p[0] + ":";
      setF(9, "bold", slate);
      var labelW = doc.getTextWidth(label);
      var valueX = M + Math.max(labelW + 10, 96);
      var valueW = RIGHT - valueX;
      setF(9, "normal", navy);
      var valueLines = wrapAt(metaText(p[1]), Math.max(80, valueW - wrapPad), 9, "normal");
      var stacked = labelW + 10 + doc.getTextWidth(metaText(p[1])) > contentW || valueX + 40 > RIGHT;
      if (stacked) {
        drawLines([label], M, 9, 14, "bold", slate);
        drawLines(wrapAt(metaText(p[1]), contentW - wrapPad, 9, "normal"), M, 9, 14, "normal", navy);
        y += 2;
      } else {
        var blockH = Math.max(1, valueLines.length) * 14;
        ensureSpace(blockH + 2, 9);
        setF(9, "bold", slate);
        doc.text(label, M, y);
        setF(9, "normal", navy);
        valueLines.forEach(function (ln, i) {
          doc.text(ln, valueX, y + i * 14);
        });
        y += blockH + 2;
      }
    });
    if (!isSelectableModel(state.model)) {
      setF(9, "bold", [185, 28, 28]);
      drawLines(wrapAt(nonCoreNote(state.model), contentW - wrapPad, 9, "bold"), M, 9, 14, "bold", [185, 28, 28]);
      y += 6;
    }
    y += 8;

    drawTableHeader();
    DATA.layers.forEach(function (layer) {
      var owner = resolveOwner(layer.id);
      if (layer.id === "L5" && state.l5OwnerNeedsReconfirmation && state.model === "Self-Managed") {
        owner = owner + " (Needs reconfirmation)";
      }
      var ownerW = RIGHT - (M + 150) - wrapPad;
      setF(10, layerUnresolved(layer) ? "bolditalic" : "normal", layerUnresolved(layer) ? [185, 28, 28] : navy);
      var ol = wrapAt(owner, ownerW, 10, layerUnresolved(layer) ? "bolditalic" : "normal");
      var sl = [];
      var sup = (state.layers[layer.id] || {}).supporting;
      if (sup) {
        setF(8, "italic", slate);
        sl = wrapAt("supporting: " + sup, ownerW, 8, "italic");
      }
      setF(9, "normal", slate);
      var layerLines = wrapAt(recordLayerLabel(layer), 118, 9, "normal");
      var rows = Math.max(ol.length + sl.length, layerLines.length, 1);
      var rowH = Math.max(20, rows * 15 + 8);
      if (y + rowH > contentLimit) {
        doc.addPage();
        y = newPageTop(12);
        drawRecordContinuation();
        drawTableHeader();
      }
      setF(10, "bold", navy);
      doc.text(layer.id, M, y);
      setF(9, "normal", slate);
      layerLines.forEach(function (ln, i) {
        doc.text(ln, M + 24, y + i * 15);
      });
      setF(10, layerUnresolved(layer) ? "bolditalic" : "normal", layerUnresolved(layer) ? [185, 28, 28] : navy);
      ol.forEach(function (ln, i) {
        doc.text(ln, M + 150, y + i * 15);
      });
      if (sl.length) {
        setF(8, "italic", slate);
        sl.forEach(function (ln, i) {
          doc.text(ln, M + 150, y + (ol.length + i) * 15);
        });
      }
      y += rowH;
      doc.setDrawColor(235, 238, 243);
      doc.line(M, y - 8, RIGHT, y - 8);
    });
    y += 6;

    drawLines(wrapAt(appendix.layer_summary_note_record, contentW - wrapPad, 9, "normal"), M, 9, 14, "normal", slate);
    y += 6;

    if (state.gaps) {
      ensureSpace(28, 8);
      drawLines(["OPEN GAPS / ACCEPTED RESIDUAL RISK"], M, 8, 14, "bold", slate);
      setF(10, "normal", navy);
      var gapLines = wrapAt(state.gaps, contentW - wrapPad, 10, "normal");
      gapLines.forEach(function (ln, idx) {
        if (idx > 0 && y + 14 > contentLimit) {
          doc.addPage();
          y = newPageTop(12);
          drawRecordContinuation();
          drawLines(["OPEN GAPS / ACCEPTED RESIDUAL RISK (continued)"], M, 8, 14, "bold", slate);
        }
        ensureSpace(14, 10);
        setF(10, "normal", navy);
        doc.text(ln, M, y);
        y += 14;
      });
      y += 8;
    }

    var decColors = { approved: [21, 128, 61], approvedwithconditions: [161, 98, 7], deferred: [161, 98, 7], rejected: [185, 28, 28], notdecided: [71, 85, 105] };
    var dc = decColors[state.decision.replace(/[^a-z]/gi, "").toLowerCase()] || navy;
    setF(11, "bold", [255, 255, 255]);
    var decLines = wrapAt("DECISION:  " + state.decision.toUpperCase(), contentW - 24 - wrapPad, 11, "bold");
    var stripH = Math.max(26, decLines.length * 14 + 12);
    ensureSpace(stripH + 8, 11);
    var stripTop = y - ascent(11);
    if (stripTop < M) {
      y = M + ascent(11);
      stripTop = M;
    }
    doc.setFillColor.apply(doc, dc);
    doc.rect(M, stripTop, contentW, stripH, "F");
    setF(11, "bold", [255, 255, 255]);
    decLines.forEach(function (ln, i) {
      doc.text(ln, M + 12, stripTop + 17 + i * 14);
    });
    y = stripTop + stripH + 16;

    var approver = state.approver || "________________________";
    var dateVal = state.date || "__________";
    setF(9, "bold", slate);
    var approverLabelW = doc.getTextWidth("Approver:");
    var dateLabelW = doc.getTextWidth("Date:");
    setF(9, "normal", navy);
    var approverW = doc.getTextWidth(approver);
    var dateW = doc.getTextWidth(dateVal);
    var sideBySide = (M + approverLabelW + 8 + approverW + 16 + dateLabelW + 8 + dateW) <= (RIGHT - inkPad);
    if (sideBySide) {
      ensureSpace(16, 9);
      setF(9, "bold", slate); doc.text("Approver:", M, y);
      setF(9, "normal", navy); doc.text(approver, M + approverLabelW + 8, y);
      var dateX = Math.max(M + 300, RIGHT - inkPad - dateLabelW - 8 - dateW);
      setF(9, "bold", slate); doc.text("Date:", dateX, y);
      setF(9, "normal", navy); doc.text(dateVal, dateX + dateLabelW + 8, y);
      y += 16;
    } else {
      drawLines(["Approver:"], M, 9, 14, "bold", slate);
      drawLines(wrapAt(approver, contentW - wrapPad, 9, "normal"), M, 9, 14, "normal", navy);
      drawLines(["Date:"], M, 9, 13, "bold", slate);
      drawLines(wrapAt(dateVal, contentW - wrapPad, 9, "normal"), M, 9, 14, "normal", navy);
    }
    if (state.review) {
      setF(9, "bold", slate);
      var reviewLabelW = doc.getTextWidth("Next review:");
      setF(9, "normal", navy);
      if (reviewLabelW + 8 + doc.getTextWidth(state.review) <= contentW) {
        ensureSpace(16, 9);
        setF(9, "bold", slate); doc.text("Next review:", M, y);
        setF(9, "normal", navy); doc.text(state.review, M + reviewLabelW + 8, y);
        y += 16;
      } else {
        drawLines(["Next review:"], M, 9, 12, "bold", slate);
        drawLines(wrapAt(state.review, contentW - wrapPad, 9, "normal"), M, 9, 14, "normal", navy);
      }
    }

    function drawSignLine(yPos) {
      var labels = ["Signature", "Name", "Date"];
      var gap = 12;
      var pad = 4;
      setF(9, "bold", slate);
      var widths = labels.map(function (label) { return doc.getTextWidth(label); });
      var used = gap * (labels.length - 1);
      widths.forEach(function (w) { used += w + pad; });
      var lineW = Math.floor((contentW - used) / labels.length);
      var x = M;
      doc.setDrawColor(71, 85, 105);
      doc.setLineWidth(0.6);
      labels.forEach(function (label, i) {
        setF(9, "bold", slate);
        doc.text(label, x, yPos);
        var x1 = x + widths[i] + pad;
        doc.line(x1, yPos + 3, x1 + lineW, yPos + 3);
        x = x1 + lineW + gap;
      });
    }

    var unresolvedCount = 0;
    DATA.layers.forEach(function (layer) {
      if (layerUnresolved(layer)) unresolvedCount++;
    });
    var warnLines = [];
    if (unresolvedCount) {
      var warn = unresolvedCount + " layer" + (unresolvedCount > 1 ? "s" : "") + " still unresolved. Shared is not a valid final answer.";
      setF(9, "bold", [185, 28, 28]);
      warnLines = wrapAt(warn, contentW - wrapPad, 9, "bold");
    }
    var closingH = (warnLines.length ? warnLines.length * 12 + 8 : 0) + 22;
    ensureSpace(closingH, 9);
    y += 8;
    if (warnLines.length) {
      drawLines(warnLines, M, 9, 12, "bold", [185, 28, 28]);
      y += 8;
    }
    ensureSpace(18, 9);
    drawSignLine(y);

    pageKind = "appendix";
    doc.addPage();
    y = newPageTop(12);
    if (unresolvedN) {
      setF(12, "bold", [185, 28, 28]);
      doc.text(appendix.draft_label || "DRAFT: unresolved layers", M, y);
      y += 20;
    }
    setF(8, "bold", slate);
    doc.text("AI ACCOUNTABILITY DECISION RECORD", M, y);
    y += 20;
    setF(16, "bold", navy);
    doc.text(appendix.title, M, y);
    y += 20;
    var cue = appendix.record_cue || {};
    var recordTitle = state.system || cue.pdf_untitled || "Untitled deployment";
    var formLimit = cue.form_title_limit || 200;
    var cueTitle = recordTitle;
    if (recordTitle.length > formLimit) {
      cueTitle = recordTitle.slice(0, formLimit) + (cue.pdf_long_import_suffix || " (full title is on the record pages)");
    }
    setF(10, "normal", navy);
    drawLines(wrapAt((cue.pdf_record_prefix || "Record: ") + cueTitle, contentW - wrapPad, 10, "normal"), M, 10, 14, "normal", navy);
    var dateText = (state.date && String(state.date).trim()) ? state.date : (cue.pdf_date_missing || "Not entered");
    drawLines([(cue.pdf_date_prefix || "Decision date: ") + dateText], M, 10, 15, "normal", navy);
    y += 4;
    drawLines(wrapAt(appendix.intro, contentW - wrapPad, 10, "normal"), M, 10, 14, "normal", navy);
    y += 4;
    appendix.sections.forEach(function (section) {
      drawLines([section.heading], M, 10, 15, "bold", navy);
      drawLines(wrapAt(section.body, contentW - wrapPad, 10, "normal"), M, 10, 14, "normal", navy);
      y += 3;
    });
    drawLines(wrapAt(appendix.footer, contentW - wrapPad, 9, "normal"), M, 9, 13, "normal", slate);

    var total = doc.getNumberOfPages();
    var lastFoot = BOTTOM - descent(footSize) - pageNumSize - 4;
    var firstFoot = lastFoot - (footLines.length - 1) * footLeading;
    for (var p = 1; p <= total; p++) {
      doc.setPage(p);
      setF(footSize, "normal", slate);
      footLines.forEach(function (ln, i) {
        doc.text(ln, M, firstFoot + i * footLeading);
      });
      setF(pageNumSize, "normal", slate);
      var pageLabel = "Page " + p + " of " + total;
      var pageW = doc.getTextWidth(pageLabel);
      doc.text(pageLabel, RIGHT - inkPad - pageW, BOTTOM - descent(pageNumSize) - inkPad);
    }

    doc.save(fileSlug() + ".pdf");
  }

  /* ---------- lifecycle ---------- */
  function rerenderAll() {
    buildModelSelect();
    wireFields();
    renderModelDesc();
    renderLayers();
    renderRecord();
    refreshDeploymentUi();
  }

  var undoSnapshot = null;

  function announce(text) {
    var node = $("#action-status");
    if (!node) return;
    node.textContent = "";
    window.setTimeout(function () { node.textContent = text; }, 30);
  }
  function showUndo(on) {
    var btn = $("#btn-undo");
    if (!btn) return;
    if (on) btn.hidden = false;
    else btn.hidden = true;
  }

  // The record and its PDF use the short layer labels from data/layers.json,
  // except L5. Its short label is "Model Provider", but the SRF persona and
  // layer name to print on a signed record is "AI Model Provider" (layer.name).
  // layers.json is unchanged because other tools read the short label.
  function recordLayerLabel(layer) {
    return layer.id === "L5" ? layer.name : layer.short;
  }

  function dc() { return window.SrfDeploymentContext; }

  function layerIds() {
    return (DATA.layers || []).map(function (layer) { return layer.id; });
  }

  function nativeStateCopy() {
    var next = assignAllowlistedRecord(state);
    next.l5OwnerNeedsReconfirmation = !!state.l5OwnerNeedsReconfirmation;
    return next;
  }

  function loadAdrStore() {
    return dc().loadRecordStore(dc().ADR_RECORDS_KEY);
  }

  function openAdrRaw() {
    try { return localStorage.getItem(STORE_KEY); } catch (e) { return null; }
  }

  var adrTabGuard = null;
  function ensureAdrGuard() {
    var DC = dc();
    if (!DC) return null;
    if (!adrTabGuard) {
      adrTabGuard = DC.createTabGuard(loadAdrStore(), openAdrRaw());
      DC.attachStorageGuard(DC.ADR_RECORDS_KEY, adrTabGuard, showAdrStale);
    }
    return adrTabGuard;
  }

  function adrRecordsMoved() {
    var DC = dc();
    if (!DC) return false;
    var guard = ensureAdrGuard();
    var store = loadAdrStore();
    if (guard && guard.moved(store, openAdrRaw())) {
      showAdrStale();
      return true;
    }
    return false;
  }

  function showAdrStale() {
    var node = $("#dc-tab-status");
    if (!node) return;
    node.hidden = false;
    node.textContent = dc().STALE_TAB_MESSAGE;
  }

  function showAdrStoreMessage(text) {
    var node = $("#dc-tab-status");
    if (!node) return;
    node.hidden = false;
    node.textContent = text || "";
  }

  function adrStoreWritable(store) {
    if (store && store.corrupt) {
      showAdrStoreMessage(dc().STORE_DAMAGED_MESSAGE);
      return false;
    }
    return true;
  }

  function hideAdrStale() {
    var node = $("#dc-tab-status");
    if (!node) return;
    node.hidden = true;
    node.textContent = "";
  }

  function itemLabel(id, item) {
    var sys = (item && (item.system || (item.record && item.record.system))) || "";
    return id + (sys ? " (" + sys + ")" : "");
  }

  function refreshDeploymentUi() {
    var DC = dc();
    if (!DC) return;
    var store = loadAdrStore();
    if (store.corrupt) {
      showAdrStoreMessage(DC.STORE_DAMAGED_MESSAGE);
      return;
    }
    var guard = ensureAdrGuard();
    if (guard && guard.moved(store, openAdrRaw())) showAdrStale();
    DC.setWorkingBanner($("#working-record-banner"), !!store.workingFromTransfer);
    var sel = $("#local-record-select");
    if (sel) {
      var keep = store.activeId;
      sel.innerHTML = "";
      var ids = Object.keys(store.items);
      if (!ids.length) {
        var empty = document.createElement("option");
        empty.value = "";
        empty.textContent = "No saved local records";
        sel.appendChild(empty);
      } else {
        ids.forEach(function (id) {
          var opt = document.createElement("option");
          opt.value = id;
          opt.textContent = itemLabel(id, store.items[id]);
          sel.appendChild(opt);
        });
        if (keep) sel.value = keep;
      }
    }
    DC.renderReports($("#transfer-report-panel"), DC.loadReports(), function (reportId) {
      var reports = DC.loadReports().filter(function (r) { return r.report_id !== reportId; });
      DC.atomicTransaction([{ key: DC.REPORTS_KEY, value: DC.reportsPayload(reports) }]);
      refreshDeploymentUi();
    });
  }

  function preserveActiveInto(store) {
    var DC = dc();
    if (store && store.corrupt) return "";
    if (skipPreserveAdr) {
      skipPreserveAdr = false;
      return store.activeId || "(none)";
    }
    var guard = ensureAdrGuard();
    var ids = Object.keys(store.items);
    var targetId = guard && guard.loadedActiveId();
    if (!targetId) targetId = DC.newId("ADR", ids);
    if (store.items[targetId] && store.items[targetId].id && store.items[targetId].id !== targetId) {
      return "";
    }
    var prev = store.items[targetId];
    store.items[targetId] = {
      id: targetId,
      system: state.system || "",
      context_id: (prev && prev.context_id) || "",
      local_namespace: (prev && prev.local_namespace) || "",
      workingFromTransfer: !!(prev && prev.workingFromTransfer),
      record: nativeStateCopy()
    };
    return targetId;
  }

  function applyAdrRecord(record) {
    state = assignAllowlistedRecord(record);
    save();
    rerenderAll();
  }

  function adrOmitted() {
    return ["org", "vendor", "decision", "approver", "date", "review", "layers", "gaps", "modelOwnership"];
  }

  var adrExportFacts = {
    system: "",
    model: "",
    vertical: "",
    autonomy: "",
    override: ""
  };

  function syncAdrExportFacts() {
    adrExportFacts.system = state.system;
    adrExportFacts.model = state.model;
    adrExportFacts.vertical = state.vertical;
    adrExportFacts.autonomy = state.autonomy;
    adrExportFacts.override = state.override;
    var panel = $("#context-export-panel");
    if (!panel || panel.hidden || !panel.querySelector(".dc-facts")) return;
    ["system", "model", "vertical", "autonomy", "override"].forEach(function (key) {
      var cb = panel.querySelector("#dc-fact-" + key);
      if (!cb) return;
      var val = adrExportFacts[key];
      var empty = val == null || String(val).trim() === "";
      var unconfirmed = key === "model" && state.model === "AI-SaaS" && !modelConfirmedThisSession;
      if (!unconfirmed) {
        cb.disabled = empty;
        if (empty) cb.checked = false;
      }
      var span = cb.parentNode.querySelector("span");
      if (!span) return;
      if (key === "model" && unconfirmed) {
        span.textContent = "model (" + String(val) + ")";
        return;
      }
      span.textContent = key + (val ? " (" + String(val) + ")" : "");
    });
    var download = panel.querySelector("#dc-export-download");
    var bound = panel.querySelector("#dc-export-boundary");
    var asOf = panel.querySelector("#dc-export-asof");
    if (download && bound && asOf) {
      var any = false;
      ["system", "model", "vertical", "autonomy", "override"].forEach(function (key) {
        var box = panel.querySelector("#dc-fact-" + key);
        if (box && box.checked && !box.disabled) any = true;
      });
      download.disabled = !any || !bound.value.trim() || !asOf.value;
    }
  }

  function openAdrExport() {
    var DC = dc();
    var store = loadAdrStore();
    syncAdrExportFacts();
    DC.renderExportPanel($("#context-export-panel"), {
      facts: adrExportFacts,
      defaultModelUnconfirmed: state.model === "AI-SaaS" && !modelConfirmedThisSession,
      autonomyConflict: false,
      omittedFields: adrOmitted(),
      sourceArtifactType: "srf-decision-record",
      sourceLocalRef: store.activeId || "adr-record",
      localNamespace: "local:adr-tool",
      oversightVersion: "1.1",
      onDownload: function (built) {
        var blob = new Blob([built.text], { type: "application/json" });
        downloadBlob(blob, "srf-deployment-context.json");
      },
      onCancel: function () {
        var btn = $("#btn-download-context");
        if (btn) btn.focus();
      }
    });
  }

  function commitAdrTransfer(selected, envelope, live, extra) {
    var DC = dc();
    var store = loadAdrStore();
    if (!adrStoreWritable(store)) {
      live.textContent = DC.STORE_DAMAGED_MESSAGE;
      return;
    }
    var guard = ensureAdrGuard();
    if (guard && guard.moved(store, openAdrRaw())) {
      live.textContent = DC.STALE_TAB_MESSAGE;
      showAdrStale();
      return;
    }
    var preservedId = preserveActiveInto(store);
    if (!preservedId) {
      live.textContent = "Could not preserve the open record. No records were changed.";
      return;
    }
    var newId = DC.newId("ADR", Object.keys(store.items));
    if (store.items[newId]) {
      live.textContent = "Could not assign a new record identifier. No records were changed.";
      return;
    }
    var next = DC.cleanAdrRecord(selected, layerIds());
    if (!next) {
      live.textContent = DC.CHOOSER_INVALID;
      return;
    }
    var suggestedSaved = false;
    Object.keys(next.layers).forEach(function (id) {
      if (next.layers[id].ownerType) suggestedSaved = true;
    });
    if (suggestedSaved) {
      live.textContent = "A suggested owner would have been saved. No records were changed.";
      return;
    }
    store.items[newId] = {
      id: newId,
      system: next.system || "",
      context_id: envelope.identity.context_id,
      local_namespace: envelope.identity.local_namespace,
      workingFromTransfer: true,
      record: next
    };
    store.activeId = newId;
    store.workingFromTransfer = true;
    var reports = DC.loadReports();
    reports.push({
      report_id: "tr-" + DC.randomToken(10),
      source_local_ref: envelope.source.source_local_ref,
      source_artifact_type: envelope.source.source_artifact_type,
      source_schema_version: envelope.source.source_schema_version,
      context_id: envelope.identity.context_id,
      context_revision: envelope.identity.context_revision,
      matrix_version: envelope.vocabularies.matrix_version,
      oversight_levels_version: envelope.vocabularies.oversight_levels_version,
      snapshot_id: envelope.identity.snapshot_id || null,
      snapshot_time: envelope.identity.snapshot_time || null,
      destination_tool: "srf-decision-record",
      new_record_id: newId,
      created_at: DC.nowRfc3339(),
      moved_facts: (extra && extra.movedFacts) || Object.keys(selected),
      omitted_fields: envelope.omitted_fields || [],
      result: "Created " + newId,
      remaining_actions: ["Name one accountable party per layer", "Complete sign-off on this device"]
    });
    var wrote = DC.atomicTransaction([
      { key: DC.ADR_RECORDS_KEY, value: dc().serializeRecordStore(store) },
      { key: STORE_KEY, value: JSON.stringify(next) },
      { key: DC.REPORTS_KEY, value: DC.reportsPayload(reports) }
    ]);
    if (!wrote.ok) {
      live.textContent = wrote.error;
      return;
    }
    if (guard) guard.capture(store, openAdrRaw());
    hideAdrStale();
    state = next;
    var panel = $("#context-preview-panel");
    panel.hidden = true;
    panel.textContent = "";
    rerenderAll();
  }

  function openAdrPreview(file) {
    var DC = dc();
    var liveHost = $("#context-preview-panel");
    if (!file || file.size > DC.MAX_BYTES) {
      liveHost.hidden = false;
      liveHost.textContent = "";
      var p = document.createElement("p");
      p.setAttribute("role", "status");
      p.setAttribute("aria-live", "polite");
      p.textContent = "This file is larger than 65,536 bytes (64 kibibytes). Preview did not read the file. This form was left unchanged.";
      liveHost.appendChild(p);
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = DC.parseEnvelope(String(reader.result || ""), {
        byteSize: file.size,
        destinationTool: "srf-decision-record"
      });
      if (!parsed.ok) {
        liveHost.hidden = false;
        liveHost.textContent = "";
        var err = document.createElement("p");
        err.id = "dc-preview-live";
        err.setAttribute("role", "status");
        err.setAttribute("aria-live", "polite");
        err.textContent = parsed.error;
        liveHost.appendChild(err);
        return;
      }
      var store = loadAdrStore();
      var collision = DC.identityCollision(store, parsed.envelope.confirmed_facts.system, parsed.envelope.identity.context_id);
      if (!collision.hit && state.system && state.system === parsed.envelope.confirmed_facts.system) {
        collision = { hit: true, hits: [{ id: store.activeId || "(active)", context_id: "", local_namespace: "" }] };
      }
      DC.renderPreviewPanel(liveHost, {
        envelope: parsed.envelope,
        rows: DC.buildPreviewRows(parsed.envelope),
        identityCollision: collision.hit,
        localRef: store.activeId || "(active record)",
        onCreate: commitAdrTransfer,
        onCancel: function () {
          var btn = $("#btn-preview-context");
          if (btn) btn.focus();
        }
      });
    };
    reader.readAsText(file);
  }

  function switchAdrRecord(nextId) {
    var DC = dc();
    var store = loadAdrStore();
    if (!adrStoreWritable(store)) return;
    var guard = ensureAdrGuard();
    if (guard && guard.moved(store, openAdrRaw())) {
      showAdrStale();
      var selNow = $("#local-record-select");
      if (selNow) selNow.value = guard.loadedActiveId() || "";
      return;
    }
    if (!nextId || nextId === store.activeId) return;
    if (!store.items[nextId]) return;
    preserveActiveInto(store);
    var incoming = store.items[nextId];
    store.activeId = nextId;
    store.workingFromTransfer = !!incoming.workingFromTransfer;
    var rec = incoming.record || incoming;
    var wrote = DC.atomicTransaction([
      { key: DC.ADR_RECORDS_KEY, value: dc().serializeRecordStore(store) },
      { key: STORE_KEY, value: JSON.stringify(rec) }
    ]);
    if (!wrote.ok) return;
    if (guard) guard.capture(store, openAdrRaw());
    hideAdrStale();
    applyAdrRecord(rec);
  }

  function deleteAdrRecord() {
    var DC = dc();
    var sel = $("#local-record-select");
    var id = sel && sel.value;
    var store = loadAdrStore();
    if (!adrStoreWritable(store)) return;
    var guard = ensureAdrGuard();
    if (guard && guard.moved(store, openAdrRaw())) {
      showAdrStale();
      return;
    }
    if (!id || !store.items[id]) return;
    DC.confirmAction({
      title: "Delete this local record",
      message: "Delete this local record from this device? The active form is kept if this is not the open record.",
      confirmLabel: "Delete record",
      onConfirm: function () {
        store = loadAdrStore();
        if (guard && guard.moved(store, openAdrRaw())) {
          showAdrStale();
          return;
        }
        if (!id || !store.items[id]) return;
        if (id === store.activeId) {
          delete store.items[id];
          var remain = Object.keys(store.items);
          if (remain.length) {
            store.activeId = remain[0];
            var rec = store.items[remain[0]].record;
            store.workingFromTransfer = !!store.items[remain[0]].workingFromTransfer;
            DC.atomicTransaction([
              { key: DC.ADR_RECORDS_KEY, value: dc().serializeRecordStore(store) },
              { key: STORE_KEY, value: JSON.stringify(rec) }
            ]);
            if (guard) guard.capture(store, openAdrRaw());
            hideAdrStale();
            applyAdrRecord(rec);
          } else {
            store.activeId = "";
            store.workingFromTransfer = false;
            var fresh = defaultState();
            DC.atomicTransaction([
              { key: DC.ADR_RECORDS_KEY, value: dc().serializeRecordStore(store) },
              { key: STORE_KEY, value: JSON.stringify(fresh) }
            ]);
            if (guard) guard.capture(store, openAdrRaw());
            hideAdrStale();
            applyAdrRecord(fresh);
          }
          return;
        }
        delete store.items[id];
        DC.atomicTransaction([{ key: DC.ADR_RECORDS_KEY, value: dc().serializeRecordStore(store) }]);
        if (guard) guard.capture(store, openAdrRaw());
        hideAdrStale();
        refreshDeploymentUi();
      }
    });
  }

  function wireDeploymentContext() {
    if (dcWired) return;
    dcWired = true;
    var down = $("#btn-download-context");
    var prev = $("#btn-preview-context");
    var file = $("#file-context-import");
    if (down) down.addEventListener("click", openAdrExport);
    if (prev) prev.addEventListener("click", function () { if (file) file.click(); });
    if (file) file.addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) openAdrPreview(e.target.files[0]);
      e.target.value = "";
    });
    var sel = $("#local-record-select");
    if (sel) sel.addEventListener("change", function () { switchAdrRecord(sel.value); });
    var del = $("#btn-delete-local-record");
    if (del) del.addEventListener("click", deleteAdrRecord);
    refreshDeploymentUi();
  }

  function wireButtons() {
    $("#btn-export").addEventListener("click", exportJSON);
    $("#btn-pdf").addEventListener("click", exportPDF);
    $("#btn-import").addEventListener("click", function () { $("#file-import").click(); });
    $("#file-import").addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) importJSON(e.target.files[0]);
      e.target.value = "";
    });
    window.addEventListener("resize", function () { measureStickyOffset(); });
    document.querySelectorAll("[data-sample-load]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        loadSample(btn.getAttribute("data-sample-load"), btn);
      });
    });
    document.querySelectorAll("[data-sample-download]").forEach(function (link) {
      link.addEventListener("click", function () {
        announceSample("Downloaded sample JSON.");
      });
    });
    var bannerClear = $("#sample-banner-clear");
    if (bannerClear) bannerClear.addEventListener("click", function () {
      $("#btn-reset").click();
    });
    var bannerDismiss = $("#sample-banner-dismiss");
    if (bannerDismiss) bannerDismiss.addEventListener("click", function () {
      var origin = readSampleOrigin();
      if (origin) writeSampleOrigin(origin.id, true);
      renderSampleBanner();
      announceSample("Fictional demo banner dismissed.");
    });
    $("#btn-reset").addEventListener("click", function () {
      if (adrRecordsMoved()) return;
      dc().confirmAction({
        title: "Reset this record",
        message: "Clear every field in this Decision Record? You can undo this one time.",
        confirmLabel: "Reset record",
        onConfirm: function () {
          if (adrRecordsMoved()) return;
          undoSnapshot = JSON.parse(JSON.stringify(state));
          state = defaultState();
          skipPreserveAdr = true;
          save(true);
          var store = loadAdrStore();
          if (adrStoreWritable(store)) {
            store.activeId = "";
            store.workingFromTransfer = false;
            dc().atomicTransaction([
              { key: dc().ADR_RECORDS_KEY, value: dc().serializeRecordStore(store) },
              { key: STORE_KEY, value: JSON.stringify(state) }
            ]);
            var guard = ensureAdrGuard();
            if (guard) guard.capture(store, openAdrRaw());
          }
          try { sessionStorage.removeItem(SAMPLE_STORE_KEY); } catch (e) { /* ignore */ }
          rerenderAll();
          renderSampleBanner();
          showUndo(true);
          announce("Decision Record cleared. Undo reset is available.");
          window.setTimeout(function () { $("#btn-undo").focus(); }, 0);
        }
      });
    });
    $("#btn-undo").addEventListener("click", function () {
      if (!undoSnapshot) return;
      if (adrRecordsMoved()) return;
      state = JSON.parse(JSON.stringify(undoSnapshot));
      undoSnapshot = null;
      save();
      rerenderAll();
      showUndo(false);
      announce("Decision Record restored.");
      window.setTimeout(function () { $("#btn-reset").focus(); }, 0);
    });
    wireDeploymentContext();
  }

  function fillSelectFromOversight(selId, rows, emptyLabel) {
    var sel = $(selId);
    if (!sel || !rows || !rows.length) return;
    var keep = sel.value;
    sel.innerHTML = "";
    var empty = el("option", null, emptyLabel);
    empty.value = "";
    sel.appendChild(empty);
    rows.forEach(function (row) {
      var opt = el("option", null, row.label || row.id);
      opt.value = row.id;
      sel.appendChild(opt);
    });
    if (keep) sel.value = keep;
  }

  function boot() {
    Promise.all([
      fetch("/data/layers.json").then(function (r) { return r.json(); }),
      fetch("/data/matrix.json").then(function (r) { return r.json(); }),
      fetch("/data/oversight-levels.json").then(function (r) { return r.json(); })
    ]).then(function (res) {
      DATA.layers = res[0].layers;
      DATA.models = res[1].models;
      DATA.oversight = res[2];
      fillSelectFromOversight("#f-autonomy", DATA.oversight.autonomy_levels, "Not agentic / N/A");
      fillSelectFromOversight("#f-override", DATA.oversight.override_tiers, "N/A");
      state = load();
      measureStickyOffset();
      rerenderAll();
      wireButtons();
      wireSavedRecordStorage();
      renderSampleBanner();
      measureStickyOffset();
    }).catch(function () {
      $("#boot-error").hidden = false;
    });
  }

  window.SrfDecisionRecordTest = {
    recordHasData: function () { return recordHasData(); },
    persistedRecordHasEntries: function () { return persistedRecordHasEntries(); },
    persistableState: function () { return persistableState(); },
    validateRecord: function (data) { return validateRecord(data); },
    ensureGuard: function () { return ensureAdrGuard(); },
    savedRecordStaleMessage: SAVED_RECORD_STALE_MESSAGE
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else { boot(); }
})();
