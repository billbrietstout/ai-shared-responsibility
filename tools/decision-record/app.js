/* Accountability Decision Record
 * Records one accountable party per SRF layer as a layer summary for a single
 * deployment, then exports a signable one-page record. No backend, no tracking;
 * all state lives in localStorage. */
(function () {
  "use strict";

  var STORE_KEY = "srf-decision-record-v1";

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
      if (raw) return Object.assign(defaultState(), JSON.parse(raw));
    } catch (e) { /* ignore */ }
    return defaultState();
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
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

  function recordHasData() {
    var keys = ["system", "org", "vendor", "gaps", "approver", "review", "vertical", "autonomy", "override"];
    for (var i = 0; i < keys.length; i++) {
      if (state[keys[i]] && String(state[keys[i]]).trim()) return true;
    }
    if (state.decision && state.decision !== "Not decided") return true;
    if (!DATA.layers) return false;
    for (var n = 0; n < DATA.layers.length; n++) {
      var layer = DATA.layers[n];
      var ls = state.layers[layer.id];
      if (!ls) continue;
      if ((ls.otherName && String(ls.otherName).trim()) || (ls.supporting && String(ls.supporting).trim())) return true;
      if (ls.ownerType && ls.ownerType !== suggestedOwnerType(layerDefault(layer))) return true;
    }
    return false;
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
    thead.appendChild(el("span", "rec-cell rec-cell--owner", "Accountable party"));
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

  function isPlainObject(v) {
    return !!v && typeof v === "object" && !Array.isArray(v);
  }
  function englishList(items) {
    if (items.length < 2) return items[0] || "";
    if (items.length === 2) return items[0] + " and " + items[1];
    return items.slice(0, -1).join(", ") + ", and " + items[items.length - 1];
  }
  function ownerTypeOk(key) {
    for (var i = 0; i < OWNER_TYPES.length; i++) {
      if (OWNER_TYPES[i].key === key) return true;
    }
    return false;
  }
  function validateRecord(data) {
    if (!isPlainObject(data)) {
      return "This file is not a Decision Record. Export JSON saves one record as a .json file.";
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
    var next = defaultState();
    for (var i = 0; i < RECORD_FIELDS.length; i++) {
      var key = RECORD_FIELDS[i];
      if (key !== "layers") next[key] = data[key];
    }
    if (data.modelOwnership === "customer_owned" || data.modelOwnership === "external_supplier" || data.modelOwnership === "") {
      next.modelOwnership = data.modelOwnership;
    }
    next.layers = {};
    Object.keys(data.layers).forEach(function (id) {
      var ls = data.layers[id];
      next.layers[id] = {
        ownerType: ls.ownerType,
        otherName: typeof ls.otherName === "string" ? ls.otherName : "",
        supporting: typeof ls.supporting === "string" ? ls.supporting : ""
      };
    });
    return next;
  }
  function exportJSON() {
    var payload = {};
    RECORD_FIELDS.forEach(function (key) { payload[key] = state[key]; });
    if (state.model === "Self-Managed") payload.modelOwnership = state.modelOwnership || "";
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    downloadBlob(blob, fileSlug() + ".json");
  }
  function importJSON(file) {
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
      if (recordHasData() && !confirm("Replace this Decision Record with the file? You cannot undo this.")) return;
      state = recordFromImport(data);
      save();
      rerenderAll();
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
    var s = (state.system || "decision-record").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return "srf-decision-record-" + (s || "untitled");
  }

  /* ---------- PDF ---------- */
  function exportPDF() {
    var jsPDF = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
    if (!jsPDF) { alert("PDF library did not load. Reload the page and try again."); return; }
    var unresolvedN = countUnresolved();
    if (unresolvedN) {
      var noun = unresolvedN === 1 ? "layer has" : "layers have";
      var proceed = confirm(unresolvedN + " " + noun + " no named party. The PDF will be marked DRAFT. Download it anyway?");
      if (!proceed) return;
    }
    var doc = new jsPDF({ unit: "pt", format: "letter" });
    var M = 54, W = doc.internal.pageSize.getWidth(), y = M;
    var navy = [15, 31, 61], slate = [71, 85, 105], line = [203, 213, 225];

    function text(s, x, yy, opt) { doc.text(s == null ? "" : String(s), x, yy, opt); }
    function setF(size, style, color) {
      doc.setFontSize(size);
      doc.setFont("helvetica", style || "normal");
      doc.setTextColor.apply(doc, color || navy);
    }

    if (unresolvedN) {
      setF(12, "bold", [185, 28, 28]);
      text("DRAFT: unresolved layers", M, y);
      y += 20;
    }
    setF(8, "bold", slate);
    text("AI ACCOUNTABILITY DECISION RECORD", M, y); y += 18;
    setF(18, "bold", navy);
    var titleLines = doc.splitTextToSize(state.system || "Untitled deployment", W - M * 2);
    text(titleLines, M, y); y += titleLines.length * 20 + 4;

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
    setF(9, "normal", slate);
    metaPairs.forEach(function (p) {
      setF(9, "bold", slate); text(p[0] + ":", M, y);
      setF(9, "normal", navy); text(metaText(p[1]), M + 96, y);
      y += 14;
    });
    if (!isSelectableModel(state.model)) {
      setF(9, "bold", [185, 28, 28]);
      var modelNoteLines = doc.splitTextToSize(nonCoreNote(state.model), W - M * 2);
      modelNoteLines.forEach(function (line, i) {
        doc.text(line, M, y + i * 12);
      });
      y += modelNoteLines.length * 12 + 6;
    }
    y += 8;

    // layer table
    doc.setDrawColor.apply(doc, line);
    setF(8, "bold", slate);
    text("LAYER", M, y); text("ACCOUNTABLE PARTY", M + 150, y); y += 6;
    doc.line(M, y, W - M, y); y += 14;
    DATA.layers.forEach(function (layer) {
      setF(10, "bold", navy); text(layer.id, M, y);
      setF(9, "normal", slate); text(recordLayerLabel(layer), M + 24, y);
      var owner = resolveOwner(layer.id);
      setF(10, layerUnresolved(layer) ? "bolditalic" : "normal", layerUnresolved(layer) ? [185, 28, 28] : navy);
      var ol = doc.splitTextToSize(owner, W - M - (M + 150));
      text(ol, M + 150, y);
      var sup = (state.layers[layer.id] || {}).supporting;
      var rows = ol.length;
      if (sup) {
        setF(8, "italic", slate);
        var sl = doc.splitTextToSize("supporting: " + sup, W - M - (M + 150));
        text(sl, M + 150, y + rows * 12);
        rows += sl.length;
      }
      y += Math.max(16, rows * 12 + 4);
      doc.setDrawColor(235, 238, 243); doc.line(M, y - 8, W - M, y - 8);
    });
    y += 6;

    if (state.gaps) {
      setF(8, "bold", slate); text("OPEN GAPS / ACCEPTED RESIDUAL RISK", M, y); y += 14;
      setF(10, "normal", navy);
      var gl = doc.splitTextToSize(state.gaps, W - M * 2);
      text(gl, M, y); y += gl.length * 13 + 8;
    }

    // decision strip
    var decColors = { approved: [21, 128, 61], approvedwithconditions: [161, 98, 7], deferred: [161, 98, 7], rejected: [185, 28, 28], notdecided: [71, 85, 105] };
    var dc = decColors[state.decision.replace(/[^a-z]/gi, "").toLowerCase()] || navy;
    doc.setFillColor.apply(doc, dc);
    doc.rect(M, y, W - M * 2, 26, "F");
    setF(11, "bold", [255, 255, 255]);
    text("DECISION:  " + state.decision.toUpperCase(), M + 12, y + 17);
    y += 42;

    setF(9, "bold", slate); text("Approver:", M, y);
    setF(9, "normal", navy); text(state.approver || "________________________", M + 64, y);
    setF(9, "bold", slate); text("Date:", M + 300, y);
    setF(9, "normal", navy); text(state.date || "__________", M + 332, y);
    y += 16;
    if (state.review) {
      setF(9, "bold", slate); text("Next review:", M, y);
      setF(9, "normal", navy); text(state.review, M + 70, y); y += 16;
    }

    function drawSignLine(pdf, yPos) {
      var labels = ["Signature", "Name", "Date"];
      var gap = 12;
      var pad = 4;
      setF(9, "bold", slate);
      var widths = labels.map(function (label) { return pdf.getTextWidth(label); });
      var used = gap * (labels.length - 1);
      widths.forEach(function (w) { used += w + pad; });
      var lineW = Math.floor((contentW - used) / labels.length);
      var x = M;
      pdf.setDrawColor(71, 85, 105);
      pdf.setLineWidth(0.6);
      labels.forEach(function (label, i) {
        setF(9, "bold", slate);
        pdf.text(label, x, yPos);
        var x1 = x + widths[i] + pad;
        pdf.line(x1, yPos + 3, x1 + lineW, yPos + 3);
        x = x1 + lineW + gap;
      });
    }

    var unresolvedCount = 0;
    DATA.layers.forEach(function (layer) {
      if (layerUnresolved(layer)) unresolvedCount++;
    });

    var contentW = W - M * 2;
    var H = doc.internal.pageSize.getHeight();
    var footText = "Generated " + new Date().toLocaleString() + " via aisharedresponsibility.com. Applies the CoSAI AI Shared Responsibility Framework rule of one accountable party per activity. Governance artifact, not legal advice; does not by itself transfer liability.";
    var footLeading = 10;
    setF(7.5, "normal", slate);
    // Inset the wrap. The drawn glyph box runs a few points past splitTextToSize,
    // and text() would join these lines into one string that runs past the right margin.
    var foot = doc.splitTextToSize(footText, contentW - 12);
    // Keep the last line's ink inside the bottom margin.
    var lastFoot = H - M - 4;
    var firstFoot = lastFoot - (foot.length - 1) * footLeading;

    var warnLines = [];
    var warnLeading = 12;
    if (unresolvedCount) {
      var warn = unresolvedCount + " layer" + (unresolvedCount > 1 ? "s" : "") + " still unresolved. Shared is not a valid final answer.";
      setF(9, "bold", [185, 28, 28]);
      warnLines = doc.splitTextToSize(warn, contentW);
    }
    var closingH = (warnLines.length ? warnLines.length * warnLeading + 8 : 0) + 20;
    if (y + 8 + closingH > firstFoot - 12) {
      doc.addPage();
      y = M;
    }

    y += 8;
    if (warnLines.length) {
      setF(9, "bold", [185, 28, 28]);
      warnLines.forEach(function (line, i) {
        doc.text(line, M, y + i * warnLeading);
      });
      y += warnLines.length * warnLeading + 8;
    }

    drawSignLine(doc, y);

    setF(7.5, "normal", slate);
    foot.forEach(function (line, i) {
      doc.text(line, M, firstFoot + i * footLeading);
    });

    doc.save(fileSlug() + ".pdf");
  }

  /* ---------- lifecycle ---------- */
  function rerenderAll() {
    buildModelSelect();
    wireFields();
    renderModelDesc();
    renderLayers();
    renderRecord();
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

  function wireButtons() {
    $("#btn-export").addEventListener("click", exportJSON);
    $("#btn-pdf").addEventListener("click", exportPDF);
    $("#btn-import").addEventListener("click", function () { $("#file-import").click(); });
    $("#file-import").addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) importJSON(e.target.files[0]);
      e.target.value = "";
    });
    $("#btn-reset").addEventListener("click", function () {
      if (!confirm("Clear every field in this Decision Record? You can undo this one time.")) return;
      undoSnapshot = JSON.parse(JSON.stringify(state));
      state = defaultState();
      save();
      rerenderAll();
      showUndo(true);
      announce("Decision Record cleared. Undo reset is available.");
      window.setTimeout(function () { $("#btn-undo").focus(); }, 0);
    });
    $("#btn-undo").addEventListener("click", function () {
      if (!undoSnapshot) return;
      state = JSON.parse(JSON.stringify(undoSnapshot));
      undoSnapshot = null;
      save();
      rerenderAll();
      showUndo(false);
      announce("Decision Record restored.");
      window.setTimeout(function () { $("#btn-reset").focus(); }, 0);
    });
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
