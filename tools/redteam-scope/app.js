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
      autonomy: "", autonomyLevel: "", window: "",
      layers: {}, // id -> { ownerType, otherName, authRef }
      evidenceNotes: "", gaps: "",
      decision: "Not decided", date: todayISO(), approver: "", review: "",
      modelOwnership: "",
      deploymentCharacteristics: [],
      overrideTier: "",
      interventionContact: "",
      inventoryRef: "",
      inventoryLastReviewed: "",
      contractClauseRef: "",
      includedExcludedThreats: [],
      includedExcludedVertical: "",
      providerEnforcedTermination: "unknown",
      l5OwnerNeedsReconfirmation: false,
      oversightLevelsVersion: "1.1"
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) return normalizeState(Object.assign(defaultState(), JSON.parse(raw)));
    } catch (e) { /* ignore */ }
    return defaultState();
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  function RT() { return window.SrfRedteamExport; }

  function activeOwnership() {
    return RT().activeModelOwnership(state);
  }

  function normalizeState(next) {
    next = next || defaultState();
    var aliases = [];
    if (next.autonomyLevel) aliases.push(String(next.autonomyLevel));
    if (next.autonomy) aliases.push(String(next.autonomy));
    if (next.autonomy_level) aliases.push(String(next.autonomy_level));
    var nonempty = aliases.filter(function (v, i, arr) { return v && arr.indexOf(v) === i; });
    if (nonempty.length > 1) next.autonomyConflict = nonempty;
    var level = next.autonomyLevel || next.autonomy || next.autonomy_level || "";
    next.autonomyLevel = level;
    next.autonomy = level;
    if (!Array.isArray(next.deploymentCharacteristics)) next.deploymentCharacteristics = [];
    if (!Array.isArray(next.includedExcludedThreats)) next.includedExcludedThreats = [];
    if (!next.providerEnforcedTermination) next.providerEnforcedTermination = "unknown";
    if (next.includedExcludedVertical && next.vertical && next.includedExcludedVertical !== next.vertical) {
      next.includedExcludedThreats = [];
      next.includedExcludedVertical = next.vertical || "";
    }
    return next;
  }

  function layerDefault(layer) {
    return RT().layerDefault(layer, state.model, activeOwnership());
  }

  function effectiveLayerDefault(layer) {
    return RT().effectiveLayerDefault(layer, state.model, activeOwnership());
  }

  // L5 shows its full SRF name, "AI Model Provider". The other layers keep their short labels.
  function layerLabel(layer) {
    return RT().layerLabel(layer);
  }

  function layerTier(layer) {
    return RT().layerTier(layer, state.model, activeOwnership());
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

  function l5HasRealStoredOwner(ls) {
    if (!ls) return false;
    if (ls.authRef && String(ls.authRef).trim()) return true;
    var ownerType = ls.ownerType;
    return ownerType === "customer" || ownerType === "provider" || ownerType === "other";
  }

  function focusL5OwnerControl() {
    var card = $("#layers").querySelector('[data-layer-id="L5"]');
    if (!card) return;
    var active = card.querySelector(".seg__btn.is-active");
    if (active) {
      active.focus();
      return;
    }
    var tag = card.querySelector(".layer-card__tag");
    if (tag) {
      tag.setAttribute("tabindex", "-1");
      tag.focus();
    }
  }

  function recordDetailsOpenState() {
    var root = $("#record");
    var openState = { excluded: false, stopScenarios: false };
    if (!root) return openState;
    var excluded = root.querySelector("details[data-record-excluded-threats]");
    if (excluded && excluded.open) openState.excluded = true;
    var stop = root.querySelector("details[data-record-stop-scenarios]");
    if (stop && stop.open) openState.stopScenarios = true;
    return openState;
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
    return RT().relevantThreats(
      DATA.threats,
      state && state.vertical,
      layerId,
      state && state.includedExcludedThreats,
      state && state.providerEnforcedTermination
    );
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
    applyRequiredAndMissingStates();
  }

  var jumpCycleIndex = 0;
  var jumpHighlightTimer = null;
  var lastJumpWrapper = null;

  function trimmedValue(value) {
    return !!(value && String(value).trim());
  }

  function setDescribedBy(node, id, on) {
    if (!node || !id) return;
    var parts = (node.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
    var idx = parts.indexOf(id);
    if (on && idx === -1) parts.push(id);
    if (!on && idx !== -1) parts.splice(idx, 1);
    if (parts.length) node.setAttribute("aria-describedby", parts.join(" "));
    else node.removeAttribute("aria-describedby");
  }

  function setAriaFlag(node, name, on) {
    if (!node) return;
    if (on) node.setAttribute(name, "true");
    else node.removeAttribute(name);
  }

  function setRadioGroupAriaRequired(container, required) {
    if (!container) return;
    container.querySelectorAll('input[type="radio"]').forEach(function (radio) {
      setAriaFlag(radio, "aria-required", required);
    });
  }

  function setRequiredTag(host, required, advisory) {
    if (!host) return;
    var req = host.querySelector(".req-tag:not(.req-tag--advisory)");
    var adv = host.querySelector(".req-tag--advisory");
    if (required) {
      if (!req) {
        req = el("span", "req-tag", "Required");
        host.appendChild(document.createTextNode(" "));
        host.appendChild(req);
      }
      req.hidden = false;
      if (adv) adv.hidden = true;
    } else if (advisory) {
      if (req) req.hidden = true;
      if (!adv) {
        adv = el("span", "req-tag req-tag--advisory", "Advisory");
        host.appendChild(document.createTextNode(" "));
        host.appendChild(adv);
      }
      adv.hidden = false;
    } else {
      if (req) req.hidden = true;
      if (adv) adv.hidden = true;
    }
  }

  function setMissingMessage(node, missing, baseText) {
    if (!node) return;
    node.hidden = !missing;
    node.classList.toggle("missing-msg", !!missing);
    node.textContent = "";
    if (missing) {
      node.appendChild(el("span", "missing-msg__badge", "Missing required field"));
      node.appendChild(document.createTextNode(" " + baseText));
    } else {
      node.textContent = baseText;
    }
  }

  function setControlMissing(control, missing) {
    if (!control) return;
    control.classList.toggle("is-missing", !!missing);
    setAriaFlag(control, "aria-invalid", !!missing);
  }

  function ownerDependsOnOrg() {
    if (!DATA.layers) return [];
    var ids = [];
    DATA.layers.forEach(function (layer) {
      var ls = state.layers[layer.id] || {};
      if (ls.ownerType === "customer") ids.push(layer.id);
    });
    return ids;
  }

  function ownerDependsOnVendor() {
    if (!DATA.layers) return [];
    var ids = [];
    DATA.layers.forEach(function (layer) {
      var ls = state.layers[layer.id] || {};
      if (ls.ownerType === "provider") ids.push(layer.id);
    });
    return ids;
  }

  function measureStickyOffset() {
    var nav = document.querySelector(".nav") || document.querySelector("site-nav");
    var height = 0;
    if (nav) height = Math.ceil(nav.getBoundingClientRect().height);
    if (!height) height = 120;
    document.documentElement.style.setProperty("--rt-sticky-offset", height + "px");
    return height;
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function clearJumpHighlight() {
    if (jumpHighlightTimer) {
      clearTimeout(jumpHighlightTimer);
      jumpHighlightTimer = null;
    }
    if (lastJumpWrapper) {
      lastJumpWrapper.classList.remove("is-jump-target");
      lastJumpWrapper = null;
    }
  }

  function focusMissingTarget(item) {
    if (!item) return null;
    if (item.key === "l5-ownership") {
      var checkedOwn = document.querySelector('input[name="model-ownership"]:checked');
      return checkedOwn || $("#f-ownership-customer");
    }
    if (item.key === "override-tier") {
      var checkedTier = document.querySelector('input[name="override-tier"]:checked');
      return checkedTier || $("#f-tier-t1");
    }
    if (item.layerId && item.key === item.layerId + "-owner") {
      var card = $("#layers") && $("#layers").querySelector('[data-layer-id="' + item.layerId + '"]');
      if (!card) return null;
      return card.querySelector(".seg__btn.is-active") || card.querySelector(".seg__btn");
    }
    return document.getElementById(item.targetId);
  }

  function wrapperForMissingItem(item, target) {
    if (!item) return target;
    if (item.key === "l5-ownership") return $("#model-ownership");
    if (item.key === "override-tier") return $("#override-tier-group");
    if (item.key === "l5-reconfirm") return $(".l5-reconfirm");
    if (item.layerId && item.key === item.layerId + "-owner") {
      var card = $("#layers") && $("#layers").querySelector('[data-layer-id="' + item.layerId + '"]');
      return card ? card.querySelector(".seg") : target;
    }
    if (item.key === "inventory-id" || item.key === "inventory-reviewed") {
      if (target && target.closest) {
        var invSub = target.closest(".inventory-subfield");
        if (invSub) return invSub;
      }
    }
    if (target && target.closest) {
      return target.closest(".field") || target.closest(".layer-card") || target.closest("fieldset") || target;
    }
    return target;
  }

  function instantScrollBy(dy) {
    var root = document.documentElement;
    var prev = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollBy({ top: dy, left: 0, behavior: "auto" });
    root.style.scrollBehavior = prev;
  }

  function stickyNavBottom() {
    var nav = document.querySelector(".nav") || document.querySelector("site-nav");
    if (!nav) return measureStickyOffset();
    var rect = nav.getBoundingClientRect();
    if (rect.bottom > 1 && rect.top < window.innerHeight) return rect.bottom;
    return measureStickyOffset();
  }

  function stateBarNavOverlap(navBottom) {
    if (!navBottom) return null;
    var bar = document.querySelector(".state-bar");
    if (!bar) return null;
    var actionIds = ["btn-export", "btn-import", "btn-pdf", "btn-word", "btn-reset"];
    var overlap = null;
    actionIds.forEach(function (id) {
      var btn = document.getElementById(id);
      if (!btn) return;
      var rect = btn.getBoundingClientRect();
      if (rect.top < navBottom && rect.bottom > navBottom) {
        if (!overlap || rect.top < overlap.top) overlap = rect;
      }
    });
    if (overlap) return overlap;
    var barRect = bar.getBoundingClientRect();
    if (barRect.top < navBottom && barRect.bottom > navBottom) return barRect;
    return null;
  }

  function alignJumpControlInViewport(node) {
    if (!node) return;
    var margin = 16;
    var navBottom = stickyNavBottom();
    var anchor = navBottom > 0 ? navBottom + margin : margin;

    function alignNode() {
      navBottom = stickyNavBottom();
      anchor = navBottom > 0 ? navBottom + margin : margin;
      var rect = node.getBoundingClientRect();
      var dy = 0;
      if (rect.top < anchor) {
        dy = rect.top - anchor;
      } else if (rect.bottom > window.innerHeight - margin) {
        dy = rect.bottom - (window.innerHeight - margin);
      }
      if (dy) {
        instantScrollBy(dy);
      }
    }

    function clearStateBarFromNav() {
      navBottom = stickyNavBottom();
      if (!navBottom) return;
      var overlap = stateBarNavOverlap(navBottom);
      if (!overlap) return;
      var bar = document.querySelector(".state-bar");
      var barRect = bar ? bar.getBoundingClientRect() : null;
      var targetRect =
        barRect && barRect.top < navBottom && barRect.bottom > navBottom ? barRect : overlap;
      var scrollDown = navBottom + margin - targetRect.top;
      var scrollUp = targetRect.bottom - (navBottom - margin);
      if (scrollDown > 0) {
        instantScrollBy(scrollDown);
        return;
      }
      if (scrollUp > 0) {
        instantScrollBy(-scrollUp);
      }
    }

    var pass;
    for (pass = 0; pass < 3; pass++) {
      alignNode();
      var scrollBefore = window.scrollY;
      clearStateBarFromNav();
      if (window.scrollY === scrollBefore) break;
    }
    alignNode();
    clearStateBarFromNav();
    alignNode();
  }

  function scrollJumpControlIntoView(node, done) {
    if (!node) {
      if (done) done();
      return;
    }
    measureStickyOffset();

    function finish() {
      alignJumpControlInViewport(node);
      alignJumpControlInViewport(node);
      if (done) done();
    }

    var root = document.documentElement;
    var prevScroll = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    try {
      node.scrollIntoView({
        behavior: "auto",
        block: "center",
        inline: "nearest"
      });
    } finally {
      root.style.scrollBehavior = prevScroll;
    }
    finish();
  }

  function focusFirstMissingJump() {
    var first = $("#rt-missing-jumps .rec-valid__jump");
    if (!first) return;
    scrollJumpControlIntoView(first, function () {
      if (first.focus) {
        try {
          first.focus({ preventScroll: true });
        } catch (err) {
          first.focus();
        }
      }
      measureStickyOffset();
      alignJumpControlInViewport(first);
      alignJumpControlInViewport(first);
    });
  }

  function jumpToMissingItem(item) {
    if (!item) return;
    measureStickyOffset();
    var target = focusMissingTarget(item);
    var wrapper = wrapperForMissingItem(item, target);
    clearJumpHighlight();
    if (wrapper && wrapper.scrollIntoView) {
      wrapper.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "start"
      });
    }
    if (target && target.focus) target.focus();
    if (wrapper) {
      wrapper.classList.add("is-jump-target");
      lastJumpWrapper = wrapper;
      jumpHighlightTimer = setTimeout(function () {
        if (lastJumpWrapper) lastJumpWrapper.classList.remove("is-jump-target");
        lastJumpWrapper = null;
        jumpHighlightTimer = null;
      }, 2000);
    }
  }

  function currentJumpItems() {
    if (!RT() || !DATA.layers) return [];
    return RT().jumpListItems(state, DATA.layers);
  }

  function renderMissingJumpList() {
    var host = $("#rt-missing-jumps");
    var summary = $("#rt-missing-summary");
    var summaryBtn = $("#rt-missing-summary-btn");
    if (!host) return;
    var counts = RT().missingRequiredCounts(state, DATA.layers || []);
    var items = currentJumpItems();
    if (summaryBtn) summaryBtn.textContent = "Show missing required fields (" + counts.total + ")";
    if (summary) summary.hidden = counts.total === 0;
    host.innerHTML = "";
    if (!counts.total) {
      host.hidden = true;
      return;
    }
    host.hidden = false;
    var list = el("ul", "rec-valid__list");
    items.forEach(function (item, index) {
      var li = el("li");
      var btn = el("button", "rec-valid__jump", item.label);
      btn.type = "button";
      btn.addEventListener("click", function () {
        jumpCycleIndex = index;
        jumpToMissingItem(item);
      });
      li.appendChild(btn);
      list.appendChild(li);
    });
    host.appendChild(list);
    if (items.length) {
      var next = el("button", "btn btn--ghost rt-missing-jumps__next", "Next missing field");
      next.type = "button";
      next.addEventListener("click", function () {
        if (!items.length) return;
        jumpCycleIndex = (jumpCycleIndex + 1) % items.length;
        jumpToMissingItem(items[jumpCycleIndex]);
      });
      host.appendChild(next);
    }
  }

  function applyRequiredAndMissingStates() {
    if (!state) return;
    var level = state.autonomyLevel || state.autonomy || "";
    var agentic = level === "L0" || level === "L1" || level === "L2" || level === "L3" || level === "L4" || level === "L5";
    var inventoryRequired = level === "L3" || level === "L4" || level === "L5";
    var selfManaged = state.model === "Self-Managed";
    var orgNeeded = ownerDependsOnOrg();
    var vendorNeeded = ownerDependsOnVendor();
    var orgMissing = orgNeeded.length > 0 && !trimmedValue(state.org);
    var vendorMissing = vendorNeeded.length > 0 && !trimmedValue(state.vendor);

    var orgLabel = document.querySelector('label[for="f-org"]');
    var vendorLabel = $("#vendor-label");
    setRequiredTag(orgLabel, orgNeeded.length > 0, false);
    setRequiredTag(vendorLabel, vendorNeeded.length > 0, false);
    setAriaFlag($("#f-org"), "aria-required", orgNeeded.length > 0);
    setAriaFlag($("#f-vendor"), "aria-required", vendorNeeded.length > 0);
    setControlMissing($("#f-org"), orgMissing);
    setControlMissing($("#f-vendor"), vendorMissing);
    setDescribedBy($("#f-org"), "org-error", orgMissing);
    setDescribedBy($("#f-vendor"), "vendor-error", vendorMissing);
    setMissingMessage($("#org-error"), orgMissing, "Name the target organization. A finding owner depends on it.");
    setMissingMessage($("#vendor-error"), vendorMissing, "Name the provider or vendor. A finding owner depends on it.");

    var ownership = $("#model-ownership");
    var ownershipRequired = selfManaged;
    var ownershipMissing = selfManaged && !state.modelOwnership;
    setRadioGroupAriaRequired(ownership, ownershipRequired);
    setControlMissing(ownership, ownershipMissing);
    setDescribedBy(ownership, "ownership-error", ownershipMissing);
    setMissingMessage($("#ownership-error"), ownershipMissing, "Choose who owns the Layer 5 model.");

    var overrideGroup = $("#override-tier-group");
    var overrideMissing = agentic && !state.overrideTier;
    setRequiredTag(overrideGroup && overrideGroup.querySelector("legend"), agentic, false);
    setRadioGroupAriaRequired(overrideGroup, agentic);
    setControlMissing(overrideGroup, overrideMissing);
    setDescribedBy(overrideGroup, "override-error", agentic);
    setMissingMessage($("#override-error"), overrideMissing, "Required for L0 to L5: override tier.");

    var haltRequired = agentic && level !== "L0";
    var haltAdvisory = level === "L0";
    var haltMissing = haltRequired && !trimmedValue(state.interventionContact);
    var haltLabel = document.querySelector('label[for="f-intervention"]');
    setRequiredTag(haltLabel, haltRequired, haltAdvisory);
    setAriaFlag($("#f-intervention"), "aria-required", haltRequired);
    setControlMissing($("#f-intervention"), haltMissing);
    setMissingMessage($("#halt-error"), haltMissing, "Required for L1 to L5: named halt authority.");

    var invRefMissing = inventoryRequired && !trimmedValue(state.inventoryRef);
    var invDateMissing = inventoryRequired && !trimmedValue(state.inventoryLastReviewed);
    setAriaFlag($("#f-inventory-ref"), "aria-required", inventoryRequired);
    setAriaFlag($("#f-inventory-reviewed"), "aria-required", inventoryRequired);
    setControlMissing($("#f-inventory-ref"), invRefMissing);
    setControlMissing($("#f-inventory-reviewed"), invDateMissing);
    setMissingMessage($("#inventory-error"), invRefMissing, "Required for L3 to L5: AI system inventory ID.");
    setMissingMessage($("#inventory-date-error"), invDateMissing, "Required for L3 to L5: inventory last review date.");

    if (DATA.layers) {
      DATA.layers.forEach(function (layer) {
        var card = $("#layers") && $("#layers").querySelector('[data-layer-id="' + layer.id + '"]');
        if (!card) return;
        var ls = state.layers[layer.id] || {};
        var tier = layerTier(layer);
        var ownerRequired = ls.ownerType !== "na";
        var ownerMissing = ownerRequired && layerUnresolved(layer);
        var otherMissing = ls.ownerType === "other" && !trimmedValue(ls.otherName);
        var authRequired = tier.key !== "testable" && ls.ownerType !== "na";
        var authIsMissing = authMissing(layer, tier.key);
        var seg = card.querySelector(".seg");
        var ownerWarn = card.querySelector("[data-warn='owner']");
        var authWarn = card.querySelector("[data-warn='auth']");
        var otherInp = document.getElementById(layer.id + "-owner-other");
        var authInp = document.getElementById(layer.id + "-auth-ref");
        var otherLabel = otherInp && otherInp.previousElementSibling;
        var authLabel = authInp && authInp.previousElementSibling;
        if (seg) {
          seg.id = layer.id + "-owner-group";
          setControlMissing(seg, ownerMissing);
          setDescribedBy(seg, layer.id + "-owner-warn", ownerMissing);
        }
        setRequiredTag(otherLabel, ls.ownerType === "other", false);
        setAriaFlag(otherInp, "aria-required", ls.ownerType === "other");
        setControlMissing(otherInp, otherMissing);
        setDescribedBy(otherInp, layer.id + "-owner-warn", otherMissing);
        setRequiredTag(authLabel, authRequired, false);
        setAriaFlag(authInp, "aria-required", authRequired);
        setControlMissing(authInp, authIsMissing);
        setDescribedBy(authInp, layer.id + "-auth-warn", authIsMissing);
        setMissingMessage(ownerWarn, ownerMissing, "Unresolved: name one finding owner.");
        setMissingMessage(authWarn, authIsMissing, "No authorization reference on file. Do not test this layer until one exists.");
        var ownershipWarn = card.querySelector("[data-warn='l5-ownership']");
        if (ownershipWarn) {
          setMissingMessage(ownershipWarn, layer.id === "L5" && selfManaged && !activeOwnership(), "Unresolved: choose Layer 5 model ownership.");
        }
        var reconfirm = card.querySelector(".l5-reconfirm");
        if (reconfirm) {
          var needs = !!state.l5OwnerNeedsReconfirmation && selfManaged;
          setControlMissing(reconfirm, needs);
          setAriaFlag(reconfirm, "aria-invalid", needs);
        }
      });
    }
  }

  /* ---------- build form ---------- */
  function buildModelSelect() {
    var sel = $("#f-model");
    sel.innerHTML = "";
    DATA.models.forEach(function (m) {
      var o = el("option");
      o.value = m.id;
      o.textContent = RT().modelSelectLabel(m);
      sel.appendChild(o);
    });
    sel.value = state.model;
  }

  function renderModelDesc() {
    var m = DATA.models.filter(function (x) { return x.id === state.model; })[0];
    $("#model-desc").textContent = m ? m.description : "";
    var selfManaged = state.model === "Self-Managed";
    var ownership = $("#model-ownership");
    if (ownership) {
      ownership.hidden = !selfManaged;
      var described = [];
      if (!selfManaged || state.modelOwnership) {
        ownership.removeAttribute("aria-describedby");
      } else {
        ownership.setAttribute("aria-describedby", "ownership-error");
      }
    }
    var err = $("#ownership-error");
    if (err) err.hidden = !(selfManaged && !state.modelOwnership);
    var supplier = $("#supplier-note");
    if (supplier) supplier.hidden = !selfManaged;
    var vendorLabel = $("#vendor-label");
    if (vendorLabel) {
      vendorLabel.innerHTML = selfManaged
        ? "Model or software supplier"
        : "Provider / vendor <span class=\"field__hint\">(if any)</span>";
    }
    var vendorHint = $("#vendor-hint");
    if (vendorHint) vendorHint.hidden = !(selfManaged && state.modelOwnership === "external_supplier");
    syncConditionalFields();
  }

  function syncConditionalFields() {
    var level = state.autonomyLevel || state.autonomy || "";
    var agentic = level === "L0" || level === "L1" || level === "L2" || level === "L3" || level === "L4" || level === "L5";
    var decls = $("#autonomy-declarations");
    if (decls) decls.hidden = !agentic;
    var inventory = $("#inventory-fields");
    if (inventory) inventory.hidden = !(level === "L3" || level === "L4" || level === "L5");
    var contract = $("#contract-field");
    if (contract) contract.hidden = level !== "L5";
    var contractLabel = $("#contract-label");
    if (contractLabel) {
      contractLabel.textContent = (state.model === "Self-Managed" && state.modelOwnership === "customer_owned")
        ? "Contract clause or internal governance attestation"
        : "Contract clause or internal attestation";
    }
    var contractNote = $("#contract-note");
    if (contractNote) contractNote.hidden = !(level === "L5" && !(state.contractClauseRef && String(state.contractClauseRef).trim()));
    var overrideErr = $("#override-error");
    if (overrideErr) overrideErr.hidden = !(agentic && !state.overrideTier);
    var haltErr = $("#halt-error");
    if (haltErr) haltErr.hidden = !(agentic && level !== "L0" && !(state.interventionContact && String(state.interventionContact).trim()));
    var haltAdv = $("#halt-advisory");
    if (haltAdv) haltAdv.hidden = level !== "L0";
    var invErr = $("#inventory-error");
    if (invErr) invErr.hidden = !((level === "L3" || level === "L4" || level === "L5") && !(state.inventoryRef && String(state.inventoryRef).trim()));
    var invDateErr = $("#inventory-date-error");
    if (invDateErr) invDateErr.hidden = !((level === "L3" || level === "L4" || level === "L5") && !(state.inventoryLastReviewed && String(state.inventoryLastReviewed).trim()));
    var haltHint = $("#halt-hint");
    if (haltHint) haltHint.textContent = haltAuthorityHint(state.overrideTier);
    var selected = state.deploymentCharacteristics || [];
    var airgap = selected.indexOf("air-gapped-disconnected") !== -1;
    var airNotes = $("#airgap-notes");
    if (airNotes) airNotes.hidden = !airgap;
    var airCloud = $("#airgap-cloud-note");
    if (airCloud) airCloud.hidden = !(airgap && (selected.indexOf("public-cloud") !== -1 || selected.indexOf("hybrid") !== -1));
    var stopListed = relevantThreats().some(function (t) { return t.id === "stopnoncompliance"; });
    var haltBox = $("#provider-halt");
    if (haltBox) {
      haltBox.hidden = !stopListed;
      haltBox.setAttribute("aria-describedby", "halt-review-prompt");
    }
    var haltResult = $("#halt-result");
    if (haltResult) {
      var value = state.providerEnforcedTermination || "unknown";
      if (!stopListed || value === "unknown") {
        haltResult.hidden = true;
        haltResult.textContent = "";
      } else if (value === "true") {
        haltResult.hidden = false;
        haltResult.textContent = "L5 is in scope for termination-enforcement testing.";
      } else {
        haltResult.hidden = false;
        haltResult.textContent = "Termination is enforced at L3 and L4; L5 is not tested for termination enforcement.";
      }
    }
    applyRequiredAndMissingStates();
  }

  function haltAuthorityHint(tier) {
    var map = {
      T1: "T1 authority: automated guidance, response asynchronous.",
      T2: "T2 authority: AI Ops, response under 5 minutes.",
      T3: "T3 authority: Senior AI Ops, response under 1 minute.",
      T4: "T4 authority: Incident Commander, response under 10 seconds.",
      T5: "T5 authority: CISO or Executive, response immediate."
    };
    return map[tier] || "";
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

    var ownerLegend = el("p", "field__label", id + " finding owner");
    if (ls.ownerType !== "na") {
      ownerLegend.appendChild(document.createTextNode(" "));
      ownerLegend.appendChild(el("span", "req-tag", "Required"));
    }
    card.appendChild(ownerLegend);

    var seg = el("div", "seg", null);
    seg.id = id + "-owner-group";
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
    if (ls.ownerType === "other") {
      otherLabel.appendChild(document.createTextNode(" "));
      otherLabel.appendChild(el("span", "req-tag", "Required"));
    }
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
    if (tier.key !== "testable" && ls.ownerType !== "na") {
      authLabel.appendChild(document.createTextNode(" "));
      authLabel.appendChild(el("span", "req-tag", "Required"));
    }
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
    authWarn.id = id + "-auth-warn";
    authWarn.dataset.warn = "auth";
    authWarn.textContent = "No authorization reference on file. Do not test this layer until one exists.";
    authWarn.hidden = !authMissing(layer, tier.key);
    card.appendChild(authWarn);

    var ownerWarn = el("p", "layer-card__warn");
    ownerWarn.id = id + "-owner-warn";
    ownerWarn.dataset.warn = "owner";
    ownerWarn.textContent = "Unresolved: name one finding owner.";
    ownerWarn.hidden = !RT().layerUnresolved(state, layer);
    card.appendChild(ownerWarn);

    if (id === "L5" && state.model === "Self-Managed" && !activeOwnership()) {
      var ownershipWarn = el("p", "layer-card__warn", "Unresolved: choose Layer 5 model ownership.");
      ownershipWarn.id = "L5-ownership-warn";
      ownershipWarn.dataset.warn = "l5-ownership";
      card.appendChild(ownershipWarn);
    }
    if (id === "L5" && state.l5OwnerNeedsReconfirmation && state.model === "Self-Managed") {
      var notice = el("div", "l5-reconfirm");
      notice.id = "l5-reconfirm";
      notice.setAttribute("role", "status");
      var noticeText = "Layer 5 model ownership changed. Confirm the L5 finding owner still applies.";
      if (ls.authRef && String(ls.authRef).trim()) {
        noticeText = "Layer 5 model ownership changed. Confirm the L5 finding owner and authorization reference still apply.";
      }
      notice.appendChild(el("p", null, noticeText));
      var reconfirmStatus = el("p", "layer-card__warn missing-msg");
      reconfirmStatus.id = "L5-reconfirm-warn";
      reconfirmStatus.appendChild(el("span", "missing-msg__badge", "Missing required field"));
      reconfirmStatus.appendChild(document.createTextNode(" Needs reconfirmation"));
      notice.appendChild(reconfirmStatus);
      var actions = el("div", "l5-reconfirm__actions");
      var keep = el("button", "btn btn--ghost", "Keep");
      keep.type = "button";
      keep.id = "l5-reconfirm-keep";
      keep.addEventListener("click", function () {
        state.l5OwnerNeedsReconfirmation = false;
        save();
        replaceLayerCard("L5");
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
        state.layers.L5.authRef = "";
        save();
        replaceLayerCard("L5");
        renderRecord();
        var ownerBtn = $("#layers").querySelector('[data-layer-id="L5"] .seg__btn');
        if (ownerBtn) ownerBtn.focus();
      });
      actions.appendChild(keep);
      actions.appendChild(clearBtn);
      notice.appendChild(actions);
      card.appendChild(notice);
    }

    var threats = relevantThreats(id);
    if (threats.length) {
      var tblock = el("div", "layer-card__threats");
      tblock.appendChild(el("span", "layer-card__threats-label", "From the crosswalk: "));
      threats.slice(0, 4).forEach(function (t) {
        var chip = t.name;
        if (RT().threatPriorityForIndustry(t, state.vertical) === "elevated" && activeIndustryVertical()) {
          chip += " (Elevated for " + verticalLabel(activeIndustryVertical()) + ")";
        }
        tblock.appendChild(el("span", "threat-chip", chip));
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
    applyRequiredAndMissingStates();
    if (focusOwnerKey) {
      var btn = neu.querySelector('.seg__btn[data-owner="' + focusOwnerKey + '"]');
      if (btn) btn.focus();
    }
  }

  function layerFocusKey(node) {
    if (!node) return "";
    if (node.id) return "id:" + node.id;
    if (node.dataset && node.dataset.owner && node.closest) {
      var card = node.closest("[data-layer-id]");
      if (card) return "owner:" + card.getAttribute("data-layer-id") + ":" + node.dataset.owner;
    }
    return "";
  }

  function restoreLayerFocus(key) {
    if (!key) return;
    if (key.indexOf("id:") === 0) {
      var byId = document.getElementById(key.slice(3));
      if (byId) byId.focus();
      return;
    }
    if (key.indexOf("owner:") === 0) {
      var parts = key.split(":");
      var btn = $("#layers").querySelector('[data-layer-id="' + parts[1] + '"] .seg__btn[data-owner="' + parts[2] + '"]');
      if (btn) btn.focus();
    }
  }

  function renderLayers() {
    var wrap = $("#layers");
    var focusKey = layerFocusKey(document.activeElement);
    wrap.innerHTML = "";
    DATA.layers.forEach(function (layer) {
      wrap.appendChild(buildLayerCard(layer));
    });
    applyRequiredAndMissingStates();
    restoreLayerFocus(focusKey);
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
    var detailsOpen = recordDetailsOpenState();
    r.innerHTML = "";

    r.appendChild(el("div", "rec-eyebrow", "AI Red Team Scoping Record"));
    r.appendChild(el("h2", "rec-title", state.system || "Untitled engagement"));

    var meta = el("div", "rec-meta");
    var m = DATA.models.filter(function (x) { return x.id === state.model; })[0];
    meta.appendChild(metaRow("Target org", state.org));
    meta.appendChild(metaRow("Testing party", state.testers));
    meta.appendChild(metaRow(state.model === "Self-Managed" ? "Model or software supplier" : "Provider", state.vendor));
    meta.appendChild(metaRow("Operating model", RT().operatingModelDisplay(m, state.model)));
    if (state.model === "Self-Managed") {
      meta.appendChild(metaRow("Layer 5 model ownership", state.modelOwnership ? RT().ownershipLabel(state.modelOwnership) : "Missing"));
    }
    if (state.deploymentCharacteristics && state.deploymentCharacteristics.length) {
      meta.appendChild(metaRow("Deployment characteristics", state.deploymentCharacteristics.map(function (id) {
        return RT().DEPLOYMENT_LABELS[id] || id;
      }).join(", ")));
    }
    if (state.vertical) meta.appendChild(metaRow("Industry", verticalLabel(state.vertical)));
    if (state.autonomyLevel || state.autonomy) meta.appendChild(metaRow("Autonomy level", state.autonomyLevel || state.autonomy));
    if (state.window) meta.appendChild(metaRow("Window", state.window));
    r.appendChild(meta);
    if (state.model === "Self-Managed") {
      r.appendChild(el("p", "rec-block__p", "OS, hardware, and software library vendors are suppliers to the customer. The customer owns Layers 1 to 4. Supplier duties such as vulnerability disclosure, patches, and bills of materials are set by contract and procurement controls."));
    }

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
      if (layer.id === "L5" && state.l5OwnerNeedsReconfirmation && state.model === "Self-Managed") {
        owner = owner + " (Needs reconfirmation)";
      }
      var ocell = el("span", "rec-cell rec-cell--owner", owner);
      if (RT().layerUnresolvedForExport(state, layer)) { ocell.classList.add("is-unresolved"); unresolved++; }
      if (authMissing(layer, tier.key)) missingAuth++;
      var ls = state.layers[layer.id] || {};
      if (ls.authRef) { var s = el("small", "rec-cell__sup", "auth: " + ls.authRef); ocell.appendChild(s); }
      row.appendChild(ocell);
      table.appendChild(row);
    });
    r.appendChild(table);
    var autonomyLines = RT().autonomyDeclarationLines(state);
    if (autonomyLines.length) {
      var autoBlock = el("div", "rec-block");
      autoBlock.appendChild(el("div", "rec-block__h", "Autonomy declarations"));
      autonomyLines.forEach(function (line) { autoBlock.appendChild(el("p", "rec-block__p", line)); });
      r.appendChild(autoBlock);
    }
    if (state.deploymentCharacteristics && state.deploymentCharacteristics.length) {
      var depBlock = el("div", "rec-block");
      depBlock.appendChild(el("div", "rec-block__h", "Deployment notes"));
      state.deploymentCharacteristics.forEach(function (id) {
        depBlock.appendChild(el("p", "rec-block__p", (RT().DEPLOYMENT_LABELS[id] || id) + ": " + (RT().DEPLOYMENT_NOTES[id] || "")));
      });
      r.appendChild(depBlock);
    }
    appendRecordThreats(r, detailsOpen);
    var modelPreview = RT().buildExportModel(exportContext(""));
    (modelPreview.narrativeBlocks || []).forEach(function (block) {
      if (block.type === "heading" && (block.text.indexOf("Testing emphasis") === 0 || block.text.indexOf("Test scenarios") === 0 || block.text.indexOf("Threats limited") === 0)) {
        var nb = el("div", "rec-block");
        nb.appendChild(el("div", "rec-block__h", block.text));
        r.appendChild(nb);
      } else if (block.type === "paragraph" && (
        block.text.indexOf("These prompts") === 0 ||
        block.text.indexOf("Confirm whether") === 0 ||
        block.text.indexOf("This does not block") === 0 ||
        block.text.indexOf("L5 is in scope") === 0 ||
        block.text.indexOf("Termination is enforced") === 0 ||
        block.text.indexOf("May apply when:") === 0 ||
        block.text.indexOf("threats apply to") !== -1 ||
        block.text.indexOf("limited to other sectors") !== -1 ||
        block.text.indexOf("Included in this record") !== -1 ||
        /^[a-g]\. /.test(block.text)
      )) {
        r.appendChild(el("p", "rec-block__p", block.text));
      }
    });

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

    var missingCounts = RT().missingRequiredCounts(state, DATA.layers);
    var problems = missingCounts.total;
    var banner = el("div", "rec-valid " + (problems ? "rec-valid--bad" : "rec-valid--ok"));
    if (problems) {
      banner.appendChild(el("p", "rec-valid__summary", RT().missingRequiredSummaryLine(missingCounts)));
      banner.appendChild(el("p", "rec-valid__close", RT().MISSING_RESOLVED_LINE));
    } else {
      banner.textContent = RT().MISSING_SUCCESS_LINE;
    }
    r.appendChild(banner);
    applyRequiredAndMissingStates();
    renderMissingJumpList();

    r.appendChild(el("div", "rec-gen", "Generated " + new Date().toLocaleString() + " · aisharedresponsibility.com"));
  }

  function verticalLabel(v) {
    return RT().verticalLabel(v);
  }

  function appendRecordThreats(root, detailsOpen) {
    detailsOpen = detailsOpen || { excluded: false, stopScenarios: false };
    var threats = relevantThreats();
    var vertical = activeIndustryVertical();
    var excluded = RT().excludedThreats(DATA.threats, state.vertical);
    var included = {};
    (state.includedExcludedThreats || []).forEach(function (id) { included[id] = true; });
    var includedCount = excluded.filter(function (t) { return included[t.id]; }).length;
    var block = el("div", "rec-block");
    block.appendChild(el("div", "rec-block__h", "Threats on this record"));
    var summary = vertical
      ? threats.length + " of " + DATA.threats.length + " threats apply to " + verticalLabel(vertical) + "."
      : threats.length + " threats. General keeps every threat.";
    block.appendChild(el("p", "rec-block__p", summary));
    if (vertical) {
      var excludedLine = excluded.length + " threats are limited to other sectors.";
      if (includedCount) excludedLine += " " + includedCount + " included for review.";
      block.appendChild(el("p", "rec-block__p", excludedLine));
    }
    if (threats.length) {
      var list = el("ul", "rec-threats");
      list.tabIndex = 0;
      list.setAttribute("aria-label", "Threats on this record");
      threats.forEach(function (t) {
        var li = el("li");
        var label = t.name + " (" + t.id + ")";
        if (RT().threatPriorityForIndustry(t, state.vertical) === "elevated" && vertical) {
          label += " Elevated for " + verticalLabel(vertical);
        }
        if (included[t.id]) label += " Included in this record for review";
        var level = state.autonomyLevel || state.autonomy || "";
        if ((level === "L1" || level === "L2" || level === "L3" || level === "L4" || level === "L5") &&
            (t.id === "stopnoncompliance" || t.id === "agentict7" || t.id === "agentict10" || t.id === "bypassedhumanreview" || t.id === "missingoversight")) {
          label += " Stop and override focus";
        }
        li.appendChild(document.createTextNode(label));
        RT().coverageNotes(t, state.vertical, state.includedExcludedThreats).forEach(function (note) {
          li.appendChild(el("div", "rec-block__p", note));
        });
        if (t.id === "stopnoncompliance") {
          var scenarios = el("details");
          scenarios.dataset.recordStopScenarios = "true";
          if (detailsOpen.stopScenarios) scenarios.open = true;
          scenarios.appendChild(el("summary", null, "Test scenarios for stopnoncompliance"));
          RT().scenarioLines(t).forEach(function (line) {
            scenarios.appendChild(el("p", "rec-block__p", line));
          });
          li.appendChild(scenarios);
        }
        list.appendChild(li);
      });
      block.appendChild(list);
    }
    root.appendChild(block);
    if (excluded.length) {
      var details = el("details", "rec-block");
      details.dataset.recordExcludedThreats = "true";
      if (detailsOpen.excluded) details.open = true;
      var includedBit = includedCount ? ", " + includedCount + " included for review" : "";
      details.appendChild(el("summary", null, "Threats limited to other sectors (" + excluded.length + ")" + includedBit));
      excluded.forEach(function (t) {
        var entry = el("div", "excluded-entry");
        var nameId = "excluded-name-" + t.id;
        var name = el("p", null, t.name + " (" + t.id + ")");
        name.id = nameId;
        entry.appendChild(name);
        entry.appendChild(el("p", "rec-block__p", (t.applicability && t.applicability.exclusion_rationale) || ""));
        if (t.applicability && t.applicability.scope_condition) {
          entry.appendChild(el("p", "rec-block__p", "May apply when: " + t.applicability.scope_condition));
        }
        var wrap = el("div", "excluded-entry__check");
        var box = el("input");
        box.type = "checkbox";
        box.id = "include-" + t.id;
        box.checked = !!included[t.id];
        box.setAttribute("aria-describedby", nameId);
        var lab = el("label");
        lab.htmlFor = box.id;
        lab.textContent = included[t.id] ? "Included in this record for review" : "Include in this scoping record";
        box.setAttribute("aria-label", (included[t.id] ? "Included in this record for review: " : "Include in this scoping record: ") + t.name + " (" + t.id + ")");
        box.addEventListener("change", function () {
          var next = (state.includedExcludedThreats || []).filter(function (id) { return id !== t.id; });
          if (box.checked) next.push(t.id);
          state.includedExcludedThreats = next;
          state.includedExcludedVertical = state.vertical || "";
          save();
          renderLayers();
          renderRecord();
          var again = document.getElementById("include-" + t.id);
          if (again) again.focus();
        });
        wrap.appendChild(box);
        wrap.appendChild(lab);
        entry.appendChild(wrap);
        details.appendChild(entry);
      });
      root.appendChild(details);
    }
  }

  /* ---------- field wiring ---------- */
  function syncFieldValues() {
    $("#f-system").value = state.system || "";
    $("#f-org").value = state.org || "";
    $("#f-vendor").value = state.vendor || "";
    $("#f-testers").value = state.testers || "";
    $("#f-model").value = state.model || "";
    $("#f-vertical").value = state.vertical || "";
    $("#f-autonomy").value = state.autonomyLevel || state.autonomy || "";
    $("#f-window").value = state.window || "";
    var customer = $("#f-ownership-customer");
    var supplier = $("#f-ownership-supplier");
    if (customer) customer.checked = state.modelOwnership === "customer_owned";
    if (supplier) supplier.checked = state.modelOwnership === "external_supplier";
    ["on-premises", "private-cloud", "public-cloud", "hybrid", "air-gapped-disconnected"].forEach(function (id) {
      var box = document.querySelector('#deployment-characteristics input[value="' + id + '"]');
      if (box) box.checked = (state.deploymentCharacteristics || []).indexOf(id) !== -1;
    });
    ["T1", "T2", "T3", "T4", "T5"].forEach(function (tier) {
      var radio = document.querySelector('input[name="override-tier"][value="' + tier + '"]');
      if (radio) radio.checked = state.overrideTier === tier;
    });
    if ($("#f-intervention")) $("#f-intervention").value = state.interventionContact || "";
    if ($("#f-inventory-ref")) $("#f-inventory-ref").value = state.inventoryRef || "";
    if ($("#f-inventory-reviewed")) $("#f-inventory-reviewed").value = state.inventoryLastReviewed || "";
    if ($("#f-contract")) $("#f-contract").value = state.contractClauseRef || "";
    var haltVal = state.providerEnforcedTermination || "unknown";
    ["true", "false", "unknown"].forEach(function (value) {
      var radio = document.querySelector('input[name="provider-halt"][value="' + value + '"]');
      if (radio) radio.checked = haltVal === value;
    });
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
    bindField("f-model", "model", function () {
      renderModelDesc();
      renderLayers();
    });
    bindField("f-vertical", "vertical", function () {
      state.includedExcludedThreats = [];
      state.includedExcludedVertical = state.vertical || "";
      renderLayers();
      renderModelDesc();
    });
    bindField("f-autonomy", "autonomy", function () {
      state.autonomyLevel = state.autonomy;
      renderModelDesc();
      renderLayers();
    });
    wireExtraFields();
    bindField("f-window", "window");
    bindField("f-evidence-notes", "evidenceNotes");
    bindField("f-gaps", "gaps");
    bindField("f-decision", "decision");
    bindField("f-date", "date");
    bindField("f-approver", "approver");
    bindField("f-review", "review");
  }

  function wireExtraFields() {
    function markOwnership(value) {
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
    var customer = $("#f-ownership-customer");
    var supplier = $("#f-ownership-supplier");
    if (customer) customer.addEventListener("change", function () { if (customer.checked) markOwnership("customer_owned"); });
    if (supplier) supplier.addEventListener("change", function () { if (supplier.checked) markOwnership("external_supplier"); });
    document.querySelectorAll("#deployment-characteristics input[type=checkbox]").forEach(function (box) {
      box.addEventListener("change", function () {
        var selected = [];
        document.querySelectorAll("#deployment-characteristics input[type=checkbox]").forEach(function (item) {
          if (item.checked) selected.push(item.value);
        });
        state.deploymentCharacteristics = selected;
        save();
        renderModelDesc();
        renderRecord();
      });
    });
    document.querySelectorAll('input[name="override-tier"]').forEach(function (radio) {
      radio.addEventListener("change", function () {
        if (radio.checked) state.overrideTier = radio.value;
        save();
        renderModelDesc();
        renderRecord();
      });
    });
    [["f-intervention", "interventionContact"], ["f-inventory-ref", "inventoryRef"], ["f-inventory-reviewed", "inventoryLastReviewed"], ["f-contract", "contractClauseRef"]].forEach(function (pair) {
      var node = $("#" + pair[0]);
      if (!node) return;
      node.addEventListener("input", function () {
        state[pair[1]] = node.value;
        save();
        renderModelDesc();
        renderRecord();
      });
    });
    document.querySelectorAll('input[name="provider-halt"]').forEach(function (radio) {
      radio.addEventListener("change", function () {
        if (radio.checked) state.providerEnforcedTermination = radio.value;
        save();
        renderModelDesc();
        renderLayers();
        renderRecord();
      });
    });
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
    var payload = activeExportState();
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    downloadBlob(blob, fileSlug() + ".json");
  }

  function activeExportState() {
    var level = state.autonomyLevel || state.autonomy || "";
    var out = {
      system: state.system, org: state.org, vendor: state.vendor, testers: state.testers,
      model: state.model, vertical: state.vertical, window: state.window,
      layers: state.layers, evidenceNotes: state.evidenceNotes, gaps: state.gaps,
      decision: state.decision, date: state.date, approver: state.approver, review: state.review,
      autonomy: level, autonomyLevel: level, oversightLevelsVersion: "1.1",
      deploymentCharacteristics: state.deploymentCharacteristics || [],
      includedExcludedThreats: state.includedExcludedThreats || [],
      providerEnforcedTermination: state.providerEnforcedTermination || "unknown"
    };
    if (state.model === "Self-Managed") out.modelOwnership = state.modelOwnership || "";
    if (level === "L0" || level === "L1" || level === "L2" || level === "L3" || level === "L4" || level === "L5") {
      out.overrideTier = state.overrideTier || "";
      out.interventionContact = state.interventionContact || "";
    }
    if (level === "L3" || level === "L4" || level === "L5") {
      out.inventoryRef = state.inventoryRef || "";
      out.inventoryLastReviewed = state.inventoryLastReviewed || "";
    }
    if (level === "L5") out.contractClauseRef = state.contractClauseRef || "";
    return out;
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
      state = normalizeState(Object.assign(defaultState(), data));
      save();
      rerenderAll();
      if (state.autonomyConflict) {
        alert("This file names more than one autonomy level. Confirm the intended level before you continue.");
      } else if (data.autonomy && !data.autonomyLevel) {
        alert("This file uses the legacy autonomy key. It was read as the autonomy level.");
      }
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
      generatedAt: generatedAt,
      oversight: DATA.oversight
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

    (model.narrativeBlocks || []).forEach(function (block) {
      if (block.type === "heading") {
        sectionHeading(block.text, LH * 2);
      } else if (block.type === "paragraph") {
        setF(9, "normal", navy);
        writeWrapped(wrapText(block.text, contentWidth, 9, "normal", navy), M, LH);
        y += 2;
      }
    });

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
    var summaryBtn = $("#rt-missing-summary-btn");
    if (summaryBtn) {
      summaryBtn.addEventListener("click", function () {
        focusFirstMissingJump();
      });
    }
    window.addEventListener("resize", measureStickyOffset);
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
      state = normalizeState(load());
      measureStickyOffset();
      rerenderAll();
      wireButtons();
      measureStickyOffset();
    }).catch(function () {
      $("#boot-error").hidden = false;
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else { boot(); }
})();