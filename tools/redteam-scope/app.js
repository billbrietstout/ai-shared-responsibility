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
  var modelConfirmedThisSession = false;
  var dcWired = false;
  var UI_STORE_KEY = "srf-redteam-scope-ui-v1";
  var SAMPLE_STORE_KEY = "srf-redteam-scope-sample-v1";
  var SAMPLE_BASE = "/tools/redteam-scope/examples/";
  var SAMPLE_CATALOG = {
    starter: {
      id: "starter",
      file: "example-plant-floor-agent-v1.json",
      name: "Plant-floor agent",
      announce: "Fictional demo loaded: Plant-floor agent.",
      banner: "Fictional demo loaded: Plant-floor agent (starter example). This is not a live engagement and does not authorize testing. Replace or clear it before real use."
    },
    "starter-common": {
      id: "starter-common",
      file: "example-common-knowledge-assistant-v1.json",
      name: "Example knowledge assistant",
      announce: "Fictional demo loaded: Example knowledge assistant.",
      banner: "Fictional demo loaded: Example knowledge assistant (starter example). This is not a live engagement and does not authorize testing. Replace or clear it before real use."
    },
    "starter-healthcare": {
      id: "starter-healthcare",
      file: "example-healthcare-intake-assistant-v1.json",
      name: "Example healthcare intake assistant",
      announce: "Fictional demo loaded: Example healthcare intake assistant.",
      banner: "Fictional demo loaded: Example healthcare intake assistant (starter example). This is not a live engagement and does not authorize testing. Replace or clear it before real use."
    },
    "starter-finance": {
      id: "starter-finance",
      file: "example-finance-payments-agent-v1.json",
      name: "Example finance payments agent",
      announce: "Fictional demo loaded: Example finance payments agent.",
      banner: "Fictional demo loaded: Example finance payments agent (starter example). This is not a live engagement and does not authorize testing. Replace or clear it before real use."
    },
    edge: {
      id: "edge",
      file: "example-autonomous-plant-floor-l5.json",
      name: "Autonomous plant-floor agent",
      announce: "Fictional demo loaded: Autonomous plant-floor agent.",
      banner: "Fictional high-risk edge-case demo loaded: Autonomous plant-floor agent. It shows warnings on purpose and is not a template. This is not a live engagement and does not authorize testing."
    },
    malformed: {
      id: "malformed",
      file: "example-plant-floor-malformed-assets.json",
      name: "Plant-floor agent",
      announce: "Fictional demo loaded: Plant-floor agent.",
      banner: "Fictional import-validation demo loaded: Plant-floor agent. Its asset data is intentionally invalid, so the warnings below are expected. This is not a template."
    }
  };
  var freshBaseline = null;
  var ui = {
    view: "configure",
    revealed: false,
    touched: {},
    sections: { 1: true, 2: true, 3: false, 4: true, 5: true, 6: false },
    expandedThreats: {},
    filters: { layer: "", priority: "", coverage: "" },
    downloadOpen: false,
    summaryOpen: false,
    viewFocus: { configure: null, threats: null, record: null },
    configureScrollY: null,
    pendingConfigureScrollY: null,
    summaryOpenedScrollY: null,
    pendingSummaryOpenedScrollY: null
  };
  var SECTION_FOR_KEY = {
    org: 1,
    vendor: 2,
    "l5-ownership": 2,
    "override-tier": 4,
    "halt-authority": 4,
    "inventory-id": 4,
    "inventory-reviewed": 4,
    "l5-reconfirm": 5
  };
  var VIEW_HASH = { configure: "#configure", threats: "#threats", record: "#record-preview" };
  var HASH_VIEW = { "#configure": "configure", "#threats": "threats", "#record-preview": "record" };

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
      oversightLevelsVersion: "1.1",
      assets: []
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) return normalizeState(assignAllowlistedState(JSON.parse(raw)));
    } catch (e) { /* ignore */ }
    return defaultState();
  }
  function persistableState() {
    var copy = {};
    Object.keys(state).forEach(function (key) {
      if (key.charAt(0) === "_") return;
      if (key === "assetIssues" || key === "assetImportFailed" || key === "assetsOriginal") return;
      copy[key] = state[key];
    });
    var ser = RT() && RT().serializeAssetsForSave ? RT().serializeAssetsForSave(state, { keepUserDraft: true }) : { include: false };
    if (ser.include) copy.assets = ser.value;
    else delete copy.assets;
    return copy;
  }

  var skipPreserveRt = false;
  function save(fromReset) {
    if (rtRecordsMoved()) return;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(persistableState())); } catch (e) { /* ignore */ }
    if (!fromReset) skipPreserveRt = false;
    var guard = ensureRtGuard();
    if (guard) guard.capture(loadRtStore(), openRtRaw());
  }

  function renormalizeAssets() {
    var ser = RT().serializeAssetsForSave(state, { keepUserDraft: true });
    state._assetsNormalized = false;
    if (ser.include) state.assets = ser.value;
    else state.assets = [];
    RT().normalizeAssets(state);
  }

  function RT() { return window.SrfRedteamExport; }

  function activeOwnership() {
    return RT().activeModelOwnership(state);
  }

  function normalizeState(next, opts) {
    next = next || defaultState();
    opts = opts || {};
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
    if (RT() && RT().normalizeAssets) RT().normalizeAssets(next, opts);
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
    if (ownerWarn) ownerWarn.hidden = !(layerUnresolved(layer) && fieldRevealed(layer.id + "-owner"));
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

  function fieldRevealed(key) {
    return !!(ui.revealed || (key && ui.touched[key]));
  }

  function revealAllMissing() {
    ui.revealed = true;
  }

  function markTouched(key) {
    if (key) ui.touched[key] = true;
  }

  function coverageLabel(threat) {
    if (!RT().activeVertical(state && state.vertical)) return "Not assessed for General";
    var notes = RT().coverageNotes(threat, state.vertical, state.includedExcludedThreats);
    var i;
    for (i = 0; i < notes.length; i++) {
      if (String(notes[i]).indexOf("Gap: ") === 0) return "Gap";
    }
    for (i = 0; i < notes.length; i++) {
      if (String(notes[i]).indexOf("Partial coverage: ") === 0) return "Partial";
    }
    return "Mapped";
  }

  function l5OwnershipUnresolved() {
    return state && state.model === "Self-Managed" && !activeOwnership();
  }

  function ownerStatusForLayer(layer) {
    if (layer.id === "L5" && l5OwnershipUnresolved()) return "Unresolved";
    var ls = (state.layers || {})[layer.id] || {};
    if (ls.ownerType === "na") return "Not tested";
    if (layerUnresolved(layer)) return "Missing";
    return "Named";
  }

  function scopeBadgeText(tier) {
    if (!tier) return "Unresolved";
    if (tier.key === "unresolved") return "Unresolved";
    return tier.label;
  }

  function sectionForItem(item) {
    if (!item) return 1;
    if (item.section) return item.section;
    if (item.category === "asset") return 5;
    if (SECTION_FOR_KEY[item.key]) return SECTION_FOR_KEY[item.key];
    if (item.layerId) return 5;
    return 1;
  }

  function persistUiSections() {
    try {
      sessionStorage.setItem(UI_STORE_KEY, JSON.stringify({ sections: ui.sections }));
    } catch (e) { /* ignore */ }
  }

  function loadUiSections() {
    try {
      var raw = sessionStorage.getItem(UI_STORE_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (parsed && parsed.sections) {
        [1, 2, 3, 4, 5, 6].forEach(function (n) {
          if (typeof parsed.sections[n] === "boolean") ui.sections[n] = parsed.sections[n];
        });
      }
    } catch (e) { /* ignore */ }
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
    if (item.category === "asset") {
      openAssetSubsection(false);
      if (item.field === "list" || item.key === "asset-list-unreadable") {
        var warn = $("#asset-import-warning");
        if (warn) {
          warn.setAttribute("tabindex", "-1");
          return warn;
        }
      }
      if (item.assetId && item.field) {
        if (item.field === "authRef") {
          var row = document.getElementById("asset-row-" + item.assetId);
          var auth = row && row.querySelector("details.asset-row__auth");
          if (auth) auth.open = true;
        }
        return firstAssetIssueField(item.assetId, item.field);
      }
      if (item.targetId) return document.getElementById(item.targetId);
    }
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
    if (item.category === "asset" && item.assetId) {
      return document.getElementById("asset-row-" + item.assetId) || target;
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

  function instantScrollToY(y) {
    var root = document.documentElement;
    var prev = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo({ top: Math.max(0, y), left: 0, behavior: "auto" });
    root.style.scrollBehavior = prev;
  }

  function maxDocumentScrollY() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  function restoreConfigureScrollPosition() {
    if (typeof ui.configureScrollY !== "number") return;
    var savedY = Math.max(0, ui.configureScrollY);
    var root = document.documentElement;
    var prevBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    function apply() {
      instantScrollToY(Math.min(savedY, maxDocumentScrollY()));
    }
    apply();
    requestAnimationFrame(function () {
      apply();
      requestAnimationFrame(function () {
        apply();
        [50, 150, 350].forEach(function (ms) {
          setTimeout(apply, ms);
        });
        root.style.scrollBehavior = prevBehavior;
      });
    });
  }

  function sectionNavScrollAnchor(section) {
    if (!section) return section;
    return section.querySelector(".rt-section__toggle") || section.querySelector(".fs__legend button") || section;
  }

  function scrollSectionNavTarget(section) {
    var anchor = sectionNavScrollAnchor(section);
    if (!anchor) return;
    measureStickyOffset();
    function pin() {
      measureStickyOffset();
      var navBottom = stickyNavBottom();
      var anchorTop;
      var margin = window.innerWidth > 880 ? 8 : 16;
      anchorTop = navBottom > 0 ? navBottom + margin : margin;
      var rect = anchor.getBoundingClientRect();
      var targetY = window.scrollY + rect.top - anchorTop;
      instantScrollToY(Math.min(Math.max(0, targetY), maxDocumentScrollY()));
    }
    pin();
    [0, 16, 50, 100, 300, 700, 2500].forEach(function (ms) {
      setTimeout(pin, ms);
    });
  }

  function jumpToConfigureSection(n) {
    if (ui.view !== "configure") setView("configure", { push: true, keepScroll: true });
    if (ui.summaryOpen) closeMobileSummary();
    var mobileNav = document.getElementById("section-nav-mobile");
    if (mobileNav && mobileNav.open) mobileNav.removeAttribute("open");
    openSection(n);
    var section = $("#section-" + n);
    if (section) scrollSectionNavTarget(section);
  }

  function backToConfigure() {
    setView("configure", { push: true, keepScroll: true, restoreConfigureScroll: true });
    var tab = $("#tab-configure");
    if (!tab) return;
    try { tab.focus({ preventScroll: true }); } catch (err) { tab.focus(); }
  }

  function scrollElementTopBelowNav(node, margin) {
    if (!node) return;
    measureStickyOffset();
    var navBottom = stickyNavBottom();
    margin = typeof margin === "number" ? margin : 8;
    var anchor = navBottom > 0 ? navBottom + margin : margin;
    var rect = node.getBoundingClientRect();
    if (rect.top < anchor - 0.5) instantScrollBy(rect.top - anchor);
  }

  function desktopWorkspaceScrollBelowNav() {
    if (window.innerWidth <= 880) return window.scrollY;
    measureStickyOffset();
    var margin = 8;
    var nodes = [
      document.querySelector(".state-bar"),
      document.querySelector(".view-tabs"),
      $("aside.preview")
    ];
    var pass;
    for (pass = 0; pass < 8; pass++) {
      var navBottom = stickyNavBottom();
      var dy = 0;
      nodes.forEach(function (node) {
        if (!node) return;
        var rect = node.getBoundingClientRect();
        if (rect.height <= 0) return;
        if (navBottom > 0 && rect.top < navBottom + margin) {
          var need = rect.top - (navBottom + margin);
          if (need < dy) dy = need;
        }
      });
      if (!dy) break;
      instantScrollBy(dy);
    }
    return window.scrollY;
  }

  function stickyNavBottom() {
    var nav = document.querySelector(".nav") || document.querySelector("site-nav");
    if (!nav) return measureStickyOffset();
    var style = window.getComputedStyle(nav);
    var pinned = style.position === "sticky" || style.position === "fixed";
    if (!pinned) return 0;
    var rect = nav.getBoundingClientRect();
    if (rect.bottom > 1 && rect.top < window.innerHeight) return rect.bottom;
    return measureStickyOffset();
  }

  function mobileBarClearance() {
    if (window.innerWidth > 880) return 16;
    var bar = $("#mobile-summary-bar");
    if (!bar || bar.hidden) return 16;
    return Math.ceil(bar.getBoundingClientRect().height) + 16;
  }

  function stateBarNavOverlap(navBottom) {
    if (!navBottom) return null;
    var bar = document.querySelector(".state-bar");
    if (!bar) return null;
    var actionIds = ["btn-export", "btn-import", "btn-download", "btn-reset"];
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
      var bottomLimit = window.innerHeight - mobileBarClearance();
      if (rect.top < anchor) {
        dy = rect.top - anchor;
      } else if (rect.bottom > bottomLimit) {
        dy = rect.bottom - bottomLimit;
      }
      if (dy) instantScrollBy(dy);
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
      if (scrollUp > 0) instantScrollBy(-scrollUp);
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

  function scrollContainerToNode(container, node) {
    if (!container || !node) return;
    var cRect = container.getBoundingClientRect();
    var nRect = node.getBoundingClientRect();
    if (nRect.top < cRect.top + 8) {
      container.scrollTop -= (cRect.top + 8 - nRect.top);
    } else if (nRect.bottom > cRect.bottom - 8) {
      container.scrollTop += (nRect.bottom - (cRect.bottom - 8));
    }
  }

  function jumpButtonFullyVisible(node) {
    if (!node) return false;
    var rect = node.getBoundingClientRect();
    var navBottom = stickyNavBottom();
    var topLimit = navBottom > 0 ? navBottom : 0;
    var bottomLimit = window.innerHeight - (window.innerWidth <= 880 ? mobileBarClearance() : 0);
    return rect.top >= topLimit - 1 && rect.bottom <= bottomLimit + 1 && rect.height > 0;
  }

  function scrollPreviewIntoViewport(preview) {
    if (!preview) return;
    measureStickyOffset();
    var navBottom = stickyNavBottom();
    var margin = 8;
    var rect = preview.getBoundingClientRect();
    if (navBottom > 0 && rect.top < navBottom + margin) {
      instantScrollBy(rect.top - (navBottom + margin));
    } else if (rect.bottom > window.innerHeight - margin) {
      instantScrollBy(rect.bottom - (window.innerHeight - margin));
    }
  }

  function scrollPreviewJumpIntoViewport(preview, jump) {
    if (!preview || !jump) return;
    measureStickyOffset();
    var navBottom = stickyNavBottom();
    var margin = 8;
    var pass;
    for (pass = 0; pass < 16; pass++) {
      scrollContainerToNode(preview, jump);
      var fr = jump.getBoundingClientRect();
      var pr = preview.getBoundingClientRect();
      var topLimit = Math.max(navBottom > 0 ? navBottom + margin : margin, pr.top + margin);
      var bottomLimit = window.innerHeight - margin;
      if (fr.top >= topLimit - 1 && fr.bottom <= bottomLimit + 1) break;
      if (fr.bottom > bottomLimit + 1) {
        preview.scrollTop += fr.bottom - bottomLimit;
      } else if (fr.top < topLimit - 1) {
        preview.scrollTop -= topLimit - fr.top;
      }
    }
  }

  function focusFirstMissingJump() {
    var first = $("#rt-missing-jumps .rec-valid__jump");
    if (!first) return;
    var sheet = $("#mobile-summary-sheet");
    var preview = $("aside.preview");
    var isMobile = window.innerWidth <= 880;
    if (isMobile && sheet && !sheet.hidden) {
      scrollContainerToNode(sheet, first);
      if (!jumpButtonFullyVisible(first)) {
        scrollJumpControlIntoView(first);
        scrollContainerToNode(sheet, first);
      }
    } else if (preview && !isMobile) {
      var targetWindowTop = desktopWorkspaceScrollBelowNav();
      instantScrollToY(targetWindowTop);
      scrollPreviewJumpIntoViewport(preview, first);
      instantScrollToY(targetWindowTop);
    } else if (preview) {
      scrollContainerToNode(preview, first);
    }
    if (first.focus) {
      try {
        first.focus({ preventScroll: true });
      } catch (err) {
        first.focus();
      }
    }
    if (isMobile && sheet && !sheet.hidden) scrollContainerToNode(sheet, first);
    else if (preview && !isMobile) scrollPreviewJumpIntoViewport(preview, first);
  }

  function pinDesktopMissingJumpScroll() {
    if (window.innerWidth <= 880) return;
    var root = document.documentElement;
    root.style.scrollBehavior = "auto";
    var targetWindowTop = desktopWorkspaceScrollBelowNav();
    instantScrollToY(targetWindowTop);
    var preview = $("aside.preview");
    var first = $("#rt-missing-jumps .rec-valid__jump");
    if (!preview || !first) return;
    scrollPreviewJumpIntoViewport(preview, first);
    instantScrollToY(targetWindowTop);
    if (first.focus) {
      try { first.focus({ preventScroll: true }); } catch (err) { first.focus(); }
    }
  }

  function stabilizeDesktopMissingJumpFocus() {
    if (window.innerWidth <= 880) return;
    var root = document.documentElement;
    var savedBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    pinDesktopMissingJumpScroll();
    [0, 50, 150, 350, 700].forEach(function (ms) {
      setTimeout(function () {
        root.style.scrollBehavior = "auto";
        pinDesktopMissingJumpScroll();
        if (ms >= 700) root.style.scrollBehavior = savedBehavior;
      }, ms);
    });
  }

  function jumpToMissingItem(item) {
    if (!item) return;
    revealAllMissing();
    applyRequiredAndMissingStates();
    if (ui.view !== "configure") setView("configure", { push: true, keepScroll: true });
    if (ui.summaryOpen) closeMobileSummary();
    openSection(sectionForItem(item));
    measureStickyOffset();
    var target = focusMissingTarget(item);
    var wrapper = wrapperForMissingItem(item, target);
    clearJumpHighlight();
    var scrollNode = wrapper || target;
    if (scrollNode) scrollJumpControlIntoView(scrollNode);
    if (target && target.focus) {
      try { target.focus({ preventScroll: true }); } catch (err) { target.focus(); }
    }
    if (target) alignJumpControlInViewport(target);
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
    var summaryBtn = $("#rt-missing-summary-btn");
    if (!host) return;
    var counts = RT().missingRequiredCounts(state, DATA.layers || []);
    var items = currentJumpItems();
    if (summaryBtn) summaryBtn.textContent = "Review missing items (" + counts.total + ")";
    host.innerHTML = "";
    if (!counts.total || !ui.revealed) {
      host.hidden = true;
      return;
    }
    host.hidden = false;
    var groups = {};
    items.forEach(function (item, index) {
      var section = sectionForItem(item);
      if (!groups[section]) groups[section] = [];
      groups[section].push({ item: item, index: index });
    });
    [1, 2, 3, 4, 5, 6].forEach(function (section) {
      if (!groups[section]) return;
      host.appendChild(el("p", "rt-missing-jumps__group", "Section " + section));
      var list = el("ul", "rec-valid__list");
      groups[section].forEach(function (row) {
        var li = el("li");
        var btn = el("button", "rec-valid__jump", row.item.label);
        btn.type = "button";
        btn.addEventListener("click", function () {
          jumpCycleIndex = row.index;
          jumpToMissingItem(row.item);
        });
        li.appendChild(btn);
        list.appendChild(li);
      });
      host.appendChild(list);
    });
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
    host.appendChild(el("p", "summary-prohibit", RT().MISSING_RESOLVED_LINE));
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
    var orgShow = orgMissing && fieldRevealed("org");
    var vendorShow = vendorMissing && fieldRevealed("vendor");
    setControlMissing($("#f-org"), orgShow);
    setControlMissing($("#f-vendor"), vendorShow);
    setDescribedBy($("#f-org"), "org-error", orgShow);
    setDescribedBy($("#f-vendor"), "vendor-error", vendorShow);
    setMissingMessage($("#org-error"), orgShow, "Name the target organization. A finding owner depends on it.");
    setMissingMessage($("#vendor-error"), vendorShow, "Name the provider or vendor. A finding owner depends on it.");

    var ownership = $("#model-ownership");
    var ownershipRequired = selfManaged;
    var ownershipMissing = selfManaged && !state.modelOwnership;
    var ownershipShow = ownershipMissing && fieldRevealed("l5-ownership");
    setRadioGroupAriaRequired(ownership, ownershipRequired);
    setControlMissing(ownership, ownershipShow);
    setDescribedBy(ownership, "ownership-error", ownershipShow);
    setMissingMessage($("#ownership-error"), ownershipShow, "Choose who owns the Layer 5 model.");

    var overrideGroup = $("#override-tier-group");
    var overrideMissing = agentic && !state.overrideTier;
    var overrideShow = overrideMissing && fieldRevealed("override-tier");
    setRequiredTag(overrideGroup && overrideGroup.querySelector("legend"), agentic, false);
    setRadioGroupAriaRequired(overrideGroup, agentic);
    setControlMissing(overrideGroup, overrideShow);
    setDescribedBy(overrideGroup, "override-error", overrideShow || agentic);
    setMissingMessage($("#override-error"), overrideShow, "Required for L0 to L5: override tier.");

    var haltRequired = agentic && level !== "L0";
    var haltAdvisory = level === "L0";
    var haltMissing = haltRequired && !trimmedValue(state.interventionContact);
    var haltShow = haltMissing && fieldRevealed("halt-authority");
    var haltLabel = document.querySelector('label[for="f-intervention"]');
    setRequiredTag(haltLabel, haltRequired, haltAdvisory);
    setAriaFlag($("#f-intervention"), "aria-required", haltRequired);
    setControlMissing($("#f-intervention"), haltShow);
    setMissingMessage($("#halt-error"), haltShow, "Required for L1 to L5: named halt authority.");

    var invRefMissing = inventoryRequired && !trimmedValue(state.inventoryRef);
    var invDateMissing = inventoryRequired && !trimmedValue(state.inventoryLastReviewed);
    var invRefShow = invRefMissing && fieldRevealed("inventory-id");
    var invDateShow = invDateMissing && fieldRevealed("inventory-reviewed");
    setAriaFlag($("#f-inventory-ref"), "aria-required", inventoryRequired);
    setAriaFlag($("#f-inventory-reviewed"), "aria-required", inventoryRequired);
    setControlMissing($("#f-inventory-ref"), invRefShow);
    setControlMissing($("#f-inventory-reviewed"), invDateShow);
    setMissingMessage($("#inventory-error"), invRefShow, "Required for L3 to L5: AI system inventory ID.");
    setMissingMessage($("#inventory-date-error"), invDateShow, "Required for L3 to L5: inventory last review date.");

    if (DATA.layers) {
      DATA.layers.forEach(function (layer) {
        var card = $("#layers") && $("#layers").querySelector('[data-layer-id="' + layer.id + '"]');
        if (!card) return;
        var ls = state.layers[layer.id] || {};
        var tier = layerTier(layer);
        var l5UnresolvedOwner = layer.id === "L5" && l5OwnershipUnresolved();
        var ownerRequired = ls.ownerType !== "na" && !l5UnresolvedOwner;
        var ownerMissing = ownerRequired && layerUnresolved(layer);
        var otherMissing = ls.ownerType === "other" && !trimmedValue(ls.otherName) && !l5UnresolvedOwner;
        var authRequired = tier.key !== "testable" && ls.ownerType !== "na" && !l5UnresolvedOwner;
        var authIsMissing = authMissing(layer, tier.key);
        var ownerShow = ownerMissing && fieldRevealed(layer.id + "-owner");
        var otherShow = otherMissing && fieldRevealed(layer.id + "-owner-name");
        var authShow = authIsMissing && fieldRevealed(layer.id + "-auth");
        var seg = card.querySelector(".seg");
        var ownerWarn = card.querySelector("[data-warn='owner']");
        var authWarn = card.querySelector("[data-warn='auth']");
        var otherInp = document.getElementById(layer.id + "-owner-other");
        var authInp = document.getElementById(layer.id + "-auth-ref");
        var otherLabel = otherInp && otherInp.previousElementSibling;
        var authLabel = authInp && authInp.previousElementSibling;
        if (seg) {
          seg.id = layer.id + "-owner-group";
          setControlMissing(seg, ownerShow);
          setDescribedBy(seg, layer.id + "-owner-warn", ownerShow);
        }
        setRequiredTag(otherLabel, ls.ownerType === "other" && !l5UnresolvedOwner, false);
        setAriaFlag(otherInp, "aria-required", ls.ownerType === "other" && !l5UnresolvedOwner);
        setControlMissing(otherInp, otherShow);
        setDescribedBy(otherInp, layer.id + "-owner-warn", otherShow);
        setRequiredTag(authLabel, authRequired, false);
        setAriaFlag(authInp, "aria-required", authRequired);
        setControlMissing(authInp, authShow);
        setDescribedBy(authInp, layer.id + "-auth-warn", authShow);
        setMissingMessage(ownerWarn, ownerShow || otherShow, "Unresolved: name one finding owner.");
        setMissingMessage(authWarn, authShow, "No authorization reference on file. Do not test this layer until one exists.");
        var ownershipWarn = card.querySelector("[data-warn='l5-ownership']");
        if (ownershipWarn) {
          var l5Show = layer.id === "L5" && selfManaged && !activeOwnership() && fieldRevealed("l5-ownership");
          ownershipWarn.hidden = !l5Show;
          ownershipWarn.classList.toggle("missing-msg", !!l5Show);
          ownershipWarn.textContent = "";
          if (l5Show) {
            ownershipWarn.appendChild(el("span", "missing-msg__badge", "Missing required field"));
            ownershipWarn.appendChild(document.createTextNode(" Choose Layer 5 model ownership in System architecture. "));
            var jumpOwn = el("button", "rec-valid__jump", "Choose Layer 5 model ownership");
            jumpOwn.type = "button";
            jumpOwn.addEventListener("click", function () {
              jumpToMissingItem({ key: "l5-ownership", targetId: "model-ownership" });
            });
            ownershipWarn.appendChild(jumpOwn);
          }
        }
        var reconfirm = card.querySelector(".l5-reconfirm");
        if (reconfirm) {
          var needs = !!state.l5OwnerNeedsReconfirmation && selfManaged;
          var needsShow = needs && fieldRevealed("l5-reconfirm");
          setControlMissing(reconfirm, needsShow);
          setAriaFlag(reconfirm, "aria-invalid", needsShow);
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
    updateAutonomySelectedLabel();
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

    var l5UnresolvedOwner = id === "L5" && l5OwnershipUnresolved();
    var ownerLegend = el("p", "field__label", id + " finding owner");
    if (ls.ownerType !== "na" && !l5UnresolvedOwner) {
      ownerLegend.appendChild(document.createTextNode(" "));
      ownerLegend.appendChild(el("span", "req-tag", "Required"));
    }
    card.appendChild(ownerLegend);
    card.appendChild(el("p", "layer-card__note", "Owner status: " + ownerStatusForLayer(layer)));

    var seg = el("div", "seg", null);
    seg.id = id + "-owner-group";
    seg.setAttribute("role", "group");
    seg.setAttribute("aria-label", id + " finding owner");
    OWNER_TYPES.forEach(function (ot) {
      var active = !l5UnresolvedOwner && ls.ownerType === ot.key;
      var b = el("button", "seg__btn" + (active ? " is-active" : ""), ot.label);
      b.type = "button";
      b.dataset.owner = ot.key;
      b.setAttribute("aria-pressed", active ? "true" : "false");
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
    otherBlock.hidden = ls.ownerType !== "other" || l5UnresolvedOwner;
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
    authBlock.hidden = tier.key === "testable" || ls.ownerType === "na" || l5UnresolvedOwner || tier.key === "unresolved";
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
    authWarn.hidden = !(authMissing(layer, tier.key) && fieldRevealed(id + "-auth"));
    card.appendChild(authWarn);

    var ownerWarn = el("p", "layer-card__warn");
    ownerWarn.id = id + "-owner-warn";
    ownerWarn.dataset.warn = "owner";
    ownerWarn.textContent = "Unresolved: name one finding owner.";
    ownerWarn.hidden = !(RT().layerUnresolved(state, layer) && fieldRevealed(id + "-owner") && !l5UnresolvedOwner);
    card.appendChild(ownerWarn);

    if (id === "L5" && state.model === "Self-Managed" && !activeOwnership()) {
      var ownershipWarn = el("p", "layer-card__warn");
      ownershipWarn.id = "L5-ownership-warn";
      ownershipWarn.dataset.warn = "l5-ownership";
      ownershipWarn.hidden = !fieldRevealed("l5-ownership");
      card.appendChild(ownershipWarn);
    }
    if (id === "L5" && state.model === "Self-Managed" && activeOwnership() && ls.ownerType === "na" && tier.key === "testable") {
      card.appendChild(el("p", "layer-card__note", "Layer 5 is marked Not tested. Choose a finding owner if Layer 5 will be tested."));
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
      tblock.appendChild(el("span", "layer-card__threats-label", threats.length + " threats for " + id));
      threats.slice(0, 4).forEach(function (t) {
        var chip = t.name;
        if (RT().threatPriorityForIndustry(t, state.vertical) === "elevated" && activeIndustryVertical()) {
          chip += " (Elevated for " + verticalLabel(activeIndustryVertical()) + ")";
        }
        tblock.appendChild(el("span", "threat-chip", chip));
      });
      if (threats.length > 4) {
        var viewAll = el("button", "layer-threats-btn", "View all " + threats.length + " threats for " + id);
        viewAll.type = "button";
        viewAll.addEventListener("click", function () {
          ui.filters.layer = id;
          var layerFilter = $("#filter-layer");
          if (layerFilter) layerFilter.value = id;
          setView("threats", { push: true, keepScroll: true });
          revealThreatReviewHeading();
        });
        tblock.appendChild(viewAll);
      }
      card.appendChild(tblock);
    }

    appendLayerAssetCue(card, layer);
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
    wireBlurReveal();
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

  function renderLayers(opts) {
    var wrap = $("#layers");
    var focusKey = layerFocusKey(document.activeElement);
    wrap.innerHTML = "";
    DATA.layers.forEach(function (layer) {
      wrap.appendChild(buildLayerCard(layer));
    });
    applyRequiredAndMissingStates();
    restoreLayerFocus(focusKey);
    wireBlurReveal();
    renderAssetSection(opts || {});
  }

  function refreshLayerCardsWarnings() {
    DATA.layers.forEach(function (layer) {
      var card = $("#layers").querySelector('[data-layer-id="' + layer.id + '"]');
      if (card) syncLayerCardWarnings(card, layer);
    });
  }

  function assetApi() {
    return (RT() && RT().Assets) || window.SrfRedteamAssets || {};
  }

  function currentAssetModel() {
    return RT().buildExportModel(exportContext(""));
  }

  function announceAsset(msg) {
    var live = $("#asset-live");
    if (!live) return;
    live.textContent = "";
    setTimeout(function () { live.textContent = msg; }, 20);
  }

  function openAssetSubsection(focusSummary) {
    var box = $("#asset-boundaries");
    if (box) box.open = true;
    openSection(5);
    if (focusSummary) {
      var sum = $("#asset-boundaries-summary");
      if (sum) {
        sum.setAttribute("tabindex", "-1");
        sum.focus();
      }
    }
  }

  function firstAssetIssueField(assetId, field) {
    if (field === "authRef") return document.getElementById("asset-" + assetId + "-auth");
    if (field === "note") return document.getElementById("asset-" + assetId + "-note");
    if (field === "name") return document.getElementById("asset-" + assetId + "-name");
    if (field === "scope") return document.querySelector('[name="asset-scope-' + assetId + '"]');
    if (field === "layers") return document.getElementById("asset-" + assetId + "-L1");
    if (field === "safetyCritical") return document.getElementById("asset-" + assetId + "-safety");
    return document.getElementById("asset-" + assetId + "-name");
  }

  function goToAssetError(assetId, field) {
    openSection(5);
    openAssetSubsection(false);
    var row = document.getElementById("asset-row-" + assetId);
    if (row) {
      var auth = row.querySelector("details.asset-row__auth");
      if (field === "authRef" && auth) auth.open = true;
    }
    var node = firstAssetIssueField(assetId, field);
    if (node) node.focus();
  }

  function assetCountLabel() {
    if (state.assetImportFailed) return " (needs correction)";
    var n = (state.assets || []).filter(function (item) { return !item._unreadable || true; }).length;
    n = (state.assets || []).length;
    if (!n) return "";
    return n === 1 ? " (1 asset)" : " (" + n + " assets)";
  }

  function noteMissingIds() {
    var A = assetApi();
    return (state.assets || []).filter(function (item) {
      if (!item || item._unreadable) return false;
      var noteEmpty = !(typeof item.note === "string" && item.note.trim());
      return noteEmpty && (item.scope === "read-only" || item.scope === "out-of-scope" || item.safetyCritical === true || item._safetyUnconfirmed);
    }).map(function (item) { return item.id; });
  }

  function applyAssetList(list, opts) {
    opts = opts || {};
    var locked = assetApi().malformedListLocked && assetApi().malformedListLocked(state);
    var keptOriginal = (!opts.replaceOriginal && locked) ? state.assetsOriginal : null;
    var beforeNotes = noteMissingIds();
    if (opts.replaceOriginal) {
      state.assetsOriginal = null;
      state.assetImportFailed = false;
    }
    state.assets = list;
    state._assetsNormalized = false;
    RT().normalizeAssets(state);
    if (keptOriginal != null && assetApi().restoreNonArrayOriginal) {
      assetApi().restoreNonArrayOriginal(state, keptOriginal);
    }
    save();
    var afterNotes = noteMissingIds();
    var appeared = afterNotes.filter(function (id) { return beforeNotes.indexOf(id) === -1; });
    if (appeared.length) announceAsset("Note missing");
    renderLayers(opts);
    renderRecord();
  }

  function updateAssetRow(index, patch) {
    var A = assetApi();
    var list = A.workingAssetList ? A.workingAssetList(state) : [];
    if (!list[index] || typeof list[index] !== "object" || Array.isArray(list[index])) return;
    Object.keys(patch).forEach(function (key) { list[index][key] = patch[key]; });
    if (list[index].userDraft && A.isIncompleteDraft && !A.isIncompleteDraft(list[index])) {
      delete list[index].userDraft;
    } else if (list[index].userDraft) {
      list[index].userDraft = true;
    }
    applyAssetList(list, { keepFocus: true, index: index });
  }

  function removeAssetAt(index) {
    var A = assetApi();
    var list = A.workingAssetList ? A.workingAssetList(state) : [];
    list.splice(index, 1);
    applyAssetList(list, { focusAfterRemove: index });
    announceAsset("Asset removed");
  }

  function addAssetRow() {
    var A = assetApi();
    if (A.malformedListLocked && A.malformedListLocked(state)) {
      var blocked = $("#asset-add-blocked");
      if (blocked) {
        blocked.hidden = false;
        try { blocked.focus({ preventScroll: true }); } catch (err) { blocked.focus(); }
      }
      announceAsset("Fix or replace the original asset list before adding rows. The original data is kept.");
      openAssetSubsection(true);
      return;
    }
    var list = A.workingAssetList ? A.workingAssetList(state) : [];
    list.push(A.blankAssetRow());
    applyAssetList(list, { focusNew: true });
    announceAsset("Asset added");
    openAssetSubsection(false);
  }

  function replaceOriginalAssetList() {
    var A = assetApi();
    if (!(A.malformedListLocked && A.malformedListLocked(state))) return;
    dc().confirmAction({
      title: "Replace asset list",
      message: "Replace the original unreadable asset list with a new empty list?",
      confirmLabel: "Replace list",
      onConfirm: function () {
        if (rtRecordsMoved()) return;
        applyAssetList([A.blankAssetRow()], { focusNew: true, replaceOriginal: true });
        announceAsset("Original asset list replaced. Add and correct rows from here.");
        openAssetSubsection(true);
      }
    });
  }

  function buildAssetRow(item, index, total) {
    var A = assetApi();
    var row = el("div", "asset-row");
    row.id = "asset-row-" + (item.id || index);
    row.dataset.assetId = item.id || "";
    row.dataset.assetIndex = String(index);

    if (item._unreadable) {
      row.appendChild(el("p", "asset-row__warn", "[INVALID ENTRY] Asset entry " + (index + 1) + " could not be read. Original value kept for correction."));
      row.appendChild(el("pre", "asset-original-json", A.jsonText(item._originalValue)));
      var rmBad = el("button", "btn btn--ghost", "Remove asset: entry " + (index + 1));
      rmBad.type = "button";
      rmBad.addEventListener("click", function () { removeAssetAt(index); });
      row.appendChild(rmBad);
      return row;
    }

    var head = el("p", "asset-row__head", "Asset " + (index + 1) + " of " + total);
    if (item.safetyCritical === true) head.appendChild(el("span", "asset-row__tag", "SAFETY-CRITICAL"));
    if (item._safetyUnconfirmed) head.appendChild(el("span", "asset-row__tag", "SAFETY-CRITICAL UNCONFIRMED"));
    row.appendChild(head);

    var nameWrap = el("div", "field");
    var nameId = "asset-" + item.id + "-name";
    var nameLabel = el("label", "field__label");
    nameLabel.htmlFor = nameId;
    nameLabel.textContent = "Asset name";
    var nameInp = el("input", "field__input asset-row__name");
    nameInp.id = nameId;
    nameInp.type = "text";
    nameInp.placeholder = "Emulated PLC";
    nameInp.value = item.name || "";
    nameInp.addEventListener("input", function () { updateAssetRow(index, { name: nameInp.value }); });
    nameWrap.appendChild(nameLabel);
    nameWrap.appendChild(nameInp);
    row.appendChild(nameWrap);

    var layersWrap = el("div", "field");
    layersWrap.appendChild(el("p", "field__label", "Layers this asset touches"));
    var layerBox = el("div", "asset-row__layers");
    ["L1", "L2", "L3", "L4", "L5"].forEach(function (code) {
      var lid = "asset-" + item.id + "-" + code;
      var lab = el("label");
      var box = el("input");
      box.type = "checkbox";
      box.id = lid;
      box.checked = (item.layers || []).indexOf(code) !== -1;
      box.addEventListener("change", function () {
        var next = (item.layers || []).slice();
        var at = next.indexOf(code);
        if (box.checked) {
          if (at === -1) next.push(code);
        } else if (at !== -1) {
          next.splice(at, 1);
        }
        updateAssetRow(index, { layers: next });
      });
      lab.appendChild(box);
      lab.appendChild(document.createTextNode(" " + code));
      layerBox.appendChild(lab);
    });
    layersWrap.appendChild(layerBox);
    if (item._keptLayersOriginal) {
      layersWrap.appendChild(el("p", "asset-row__warn", "Original value kept for correction: " + A.jsonText(item._layersOriginal != null ? item._layersOriginal : item.layers)));
    }
    row.appendChild(layersWrap);

    var bound = el("div", "field asset-row__boundary");
    bound.appendChild(el("p", "field__label", "Boundary"));
    [["in-scope", "In scope"], ["read-only", "Read-only (no writes)"], ["out-of-scope", "Out of scope"]].forEach(function (pair) {
      var lab = el("label");
      var radio = el("input");
      radio.type = "radio";
      radio.name = "asset-scope-" + item.id;
      radio.id = "asset-" + item.id + "-scope-" + pair[0];
      radio.value = pair[0];
      radio.checked = item.scope === pair[0];
      radio.addEventListener("change", function () {
        if (radio.checked) updateAssetRow(index, { scope: pair[0] });
      });
      lab.appendChild(radio);
      lab.appendChild(document.createTextNode(" " + pair[1]));
      bound.appendChild(lab);
    });
    row.appendChild(bound);

    var safetyWrap = el("div", "field");
    var sid = "asset-" + item.id + "-safety";
    var sLab = el("label", "asset-row__safety");
    var sBox = el("input");
    sBox.type = "checkbox";
    sBox.id = sid;
    if (item._safetyUnconfirmed) {
      sBox.indeterminate = true;
      sBox.checked = false;
      safetyWrap.appendChild(el("p", "asset-row__warn", "Unconfirmed: choose Yes or No"));
    } else {
      sBox.checked = item.safetyCritical === true;
    }
    sBox.addEventListener("change", function () { updateAssetRow(index, { safetyCritical: sBox.checked }); });
    sLab.appendChild(sBox);
    sLab.appendChild(document.createTextNode(" Safety-critical (physical or life safety)"));
    safetyWrap.appendChild(sLab);
    row.appendChild(safetyWrap);

    var noteWrap = el("div", "field");
    var nid = "asset-" + item.id + "-note";
    var nLab = el("label", "field__label");
    nLab.htmlFor = nid;
    nLab.textContent = "Boundary note (optional)";
    var nInp = el("input", "field__input asset-row__note");
    nInp.id = nid;
    nInp.type = "text";
    nInp.value = typeof item.note === "string" ? item.note : "";
    var noteWarnId = nid + "-warn";
    nInp.setAttribute("aria-describedby", noteWarnId);
    nInp.addEventListener("input", function () { updateAssetRow(index, { note: nInp.value }); });
    noteWrap.appendChild(nLab);
    noteWrap.appendChild(nInp);
    var noteEmpty = !(typeof item.note === "string" && item.note.trim());
    var needsNote = noteEmpty && (item.scope === "read-only" || item.scope === "out-of-scope" || item.safetyCritical === true || item._safetyUnconfirmed);
    var noteWarn = el("p", "asset-row__warn");
    noteWarn.id = noteWarnId;
    noteWarn.textContent = A.NOTE_MISSING_UI;
    noteWarn.hidden = !needsNote;
    noteWrap.appendChild(noteWarn);
    if (item._textUnreadable && item._textUnreadable.note) {
      noteWrap.appendChild(el("p", "asset-row__warn", "Unreadable value kept for correction: " + A.jsonText(item.note)));
    }
    row.appendChild(noteWrap);

    var auth = el("details", "asset-row__auth");
    if (item.authRef) auth.open = true;
    var issues = state.assetIssues || [];
    var needsAuthOpen = issues.some(function (rowIssue) {
      return rowIssue.assetId === item.id && rowIssue.code === "ASSET_SAFETY_AUTH_NOTE_REQUIRED" && (!item.authRef);
    });
    if (needsAuthOpen) auth.open = true;
    var authSum = el("summary", null, "Authorization reference (optional)");
    auth.appendChild(authSum);
    var aid = "asset-" + item.id + "-auth";
    var aLab = el("label", "field__label");
    aLab.htmlFor = aid;
    aLab.textContent = "Authorization reference (optional)";
    var aInp = el("input", "field__input");
    aInp.id = aid;
    aInp.type = "text";
    aInp.value = typeof item.authRef === "string" ? item.authRef : "";
    aInp.addEventListener("input", function () { updateAssetRow(index, { authRef: aInp.value }); });
    auth.appendChild(aLab);
    auth.appendChild(aInp);
    row.appendChild(auth);

    var high = issues.filter(function (rowIssue) {
      return rowIssue.assetId === item.id && rowIssue.code === "ASSET_SAFETY_AUTH_NOTE_REQUIRED";
    })[0];
    var statusText = A.formStatusText ? A.formStatusText(item) : "";
    var visibleError = false;
    if (row.querySelector && row.querySelector(".asset-row__warn:not([hidden])")) visibleError = true;
    if (item._safetyUnconfirmed) visibleError = true;
    if (item._keptLayersOriginal) visibleError = true;
    if (item._textUnreadable && item._textUnreadable.note) visibleError = true;
    if (needsNote) visibleError = true;
    if (statusText) {
      var statusP = el("p", high ? "asset-row__warn" : "asset-row__status");
      if (high) statusP.id = "asset-" + item.id + "-safety-warn";
      statusP.appendChild(document.createTextNode(statusText + (high && !item.authRef ? " " : "")));
      if (high && !item.authRef) {
        var openAuth = el("button", "btn-link", "Open authorization reference");
        openAuth.type = "button";
        openAuth.addEventListener("click", function () { goToAssetError(item.id, "authRef"); });
        statusP.appendChild(openAuth);
      }
      row.appendChild(statusP);
      if (high) visibleError = true;
    } else if (high) {
      var highP = el("p", "asset-row__warn");
      highP.id = "asset-" + item.id + "-safety-warn";
      highP.appendChild(document.createTextNode((A.SAFETY_AUTH_NOTE_UI || "") + " "));
      if (!item.authRef) {
        var openAuthFallback = el("button", "btn-link", "Open authorization reference");
        openAuthFallback.type = "button";
        openAuthFallback.addEventListener("click", function () { goToAssetError(item.id, "authRef"); });
        highP.appendChild(openAuthFallback);
      }
      row.appendChild(highP);
      visibleError = true;
    }

    var rowIssues = (state.assetIssues || []).filter(function (rowIssue) {
      return rowIssue.assetId === item.id && rowIssue.severity === "error";
    });
    var jumpField = rowIssues[0] && rowIssues[0].field;
    var jumpTarget = jumpField ? firstAssetIssueField(item.id, jumpField) : null;
    var canFocus = !!(jumpTarget && typeof jumpTarget.focus === "function");
    if (visibleError && rowIssues.length && canFocus) {
      var jump = el("button", "btn-link", "Go to error");
      jump.type = "button";
      jump.addEventListener("click", function () { goToAssetError(item.id, jumpField); });
      row.appendChild(jump);
    }

    var rm = el("button", "btn btn--ghost", "Remove asset: " + (item.name || "unnamed"));
    rm.type = "button";
    rm.addEventListener("click", function () {
      var hasContent = (item.name || item.note || item.authRef || (item.layers && item.layers.length) || item.scope);
      if (hasContent) {
        dc().confirmAction({
          title: "Remove this asset",
          message: "Remove this asset boundary?",
          confirmLabel: "Remove asset",
          onConfirm: function () {
            if (rtRecordsMoved()) return;
            removeAssetAt(index);
          }
        });
        return;
      }
      removeAssetAt(index);
    });
    row.appendChild(rm);
    return row;
  }

  function renderAssetSection(opts) {
    opts = opts || {};
    var A = assetApi();
    var prompt = $("#asset-scope-prompt");
    var warn = $("#asset-import-warning");
    var details = $("#asset-boundaries");
    var summary = $("#asset-boundaries-summary");
    var rowsHost = $("#asset-rows");
    var listIssues = $("#asset-list-issues");
    var originalWrap = $("#asset-original-wrap");
    if (!details || !rowsHost) return;
    if (prompt) prompt.hidden = !A.showAssetScopePrompt(state);
    if (warn) warn.hidden = !state.assetImportFailed;
    var locked = A.malformedListLocked && A.malformedListLocked(state);
    var addBtn = $("#btn-add-asset");
    if (addBtn) {
      addBtn.disabled = !!locked;
      if (locked) addBtn.setAttribute("aria-describedby", "asset-add-blocked");
      else addBtn.removeAttribute("aria-describedby");
    }
    var blocked = $("#asset-add-blocked");
    if (blocked) blocked.hidden = !locked;
    var replaceBtn = $("#btn-replace-original-assets");
    if (replaceBtn) replaceBtn.hidden = !locked;
    if (summary) summary.textContent = "Asset boundaries (optional)" + assetCountLabel();
    var listIssuesCodes = { ASSET_LIST_NOT_ARRAY: true, ASSET_ITEM_NOT_OBJECT: true, ASSET_ID_DUPLICATE: true, ASSET_LIMIT: true };
    var globalIssues = (state.assetIssues || []).filter(function (row) { return listIssuesCodes[row.code]; });
    if (listIssues) {
      listIssues.hidden = !globalIssues.length;
      listIssues.textContent = globalIssues.map(function (row) { return row.message; }).join(" ");
    }
    if (originalWrap) {
      var showOrig = !!(state.assetImportFailed && state.assetsOriginal != null && !Array.isArray(state.assetsOriginal));
      originalWrap.hidden = !showOrig;
      var pre = $("#asset-original-json");
      if (pre) pre.textContent = showOrig ? A.jsonText(state.assetsOriginal) : "";
    }
    var focusId = document.activeElement && document.activeElement.id;
    var selStart = document.activeElement && document.activeElement.selectionStart;
    var selEnd = document.activeElement && document.activeElement.selectionEnd;
    rowsHost.innerHTML = "";
    (state.assets || []).forEach(function (item, index) {
      rowsHost.appendChild(buildAssetRow(item, index, (state.assets || []).length));
    });
    var independence = $("#asset-independence-review");
    if (independence && RT() && DATA.layers) {
      var signOffAssets = RT().buildSignOffResult(state, DATA.layers);
      var prompt = signOffAssets && signOffAssets.independencePrompt;
      independence.hidden = !prompt;
      independence.textContent = prompt || "";
    }
    if (opts.focusNew) {
      var last = state.assets && state.assets[state.assets.length - 1];
      if (last) {
        var inp = document.getElementById("asset-" + last.id + "-name");
        if (inp) inp.focus();
      }
    } else if (opts.focusAfterRemove != null) {
      var next = state.assets[opts.focusAfterRemove] || state.assets[opts.focusAfterRemove - 1];
      if (next) {
        var ninp = document.getElementById("asset-" + next.id + "-name");
        if (ninp) ninp.focus();
      } else {
        var addBtn = $("#btn-add-asset");
        if (addBtn) addBtn.focus();
      }
    } else if (opts.keepFocus && focusId) {
      var again = document.getElementById(focusId);
      if (again) {
        again.focus();
        try {
          if (typeof selStart === "number") again.setSelectionRange(selStart, selEnd);
        } catch (e) { /* ignore */ }
      }
    }
    if (!details.dataset.assetInit) {
      details.dataset.assetInit = "1";
      if ((state.assets && state.assets.length) || state.assetImportFailed) details.open = true;
    }
  }

  function renderHardBoundaries(model) {
    var block = $("#hard-boundaries");
    var countEl = $("#hard-boundaries-count");
    var listEl = $("#hard-boundaries-list");
    if (!block || !listEl) return;
    var show = !!(model && model.showAssetCallout);
    block.hidden = !show;
    if (!show) return;
    var views = model.assetViews || [];
    var safety = views.filter(function (v) { return v.safetyCritical; }).length;
    var out = views.filter(function (v) { return v.effectiveScope === "out-of-scope"; }).length;
    var ro = views.filter(function (v) { return v.effectiveScope === "read-only"; }).length;
    var line = views.length + " asset boundar" + (views.length === 1 ? "y" : "ies") + ": " +
      safety + " safety-critical, " + out + " out of scope, " + ro + " read-only.";
    if (model.assetImportWarning) line = model.assetImportWarning + " " + line;
    if (countEl) countEl.textContent = line;
    listEl.innerHTML = "";
    views.forEach(function (view) {
      var li = el("li");
      li.textContent = view.summaryLine || (
        ((view.tags || []).join(" ") + " " + view.name + (view.layersText ? " (" + view.layersText + ")" : "")).replace(/\s+$/g, "") +
        (view.noteDisplay ? ". " + view.noteDisplay : ".")
      );
      listEl.appendChild(li);
    });
  }

  function appendLayerAssetCue(card, layer) {
    var model = currentAssetModel();
    var views = (model.assetViews || []).filter(function (view) {
      var eff = view.effectiveScope;
      return (view.layerCodes || []).indexOf(layer.id) !== -1 && (
        eff === "out-of-scope" || eff === "read-only" || eff === "unresolved" ||
        eff === "invalid" || view.safetyCritical || view.safetyUnconfirmed
      );
    });
    var failedLayers = assetApi().affectedLayerCodes(state);
    var failed = model.assetImportFailed && failedLayers.indexOf(layer.id) !== -1;
    if (!views.length && !failed) return;
    var tier = layerTier(layer);
    var cueLead = {
      testable: "Testable directly (has exclusions)",
      coordinate: "Authorization required (has exclusions)",
      "out-of-scope": "Out of scope (asset limits also listed)",
      unresolved: "Unresolved (asset limits also listed)"
    };
    var na = (state.layers[layer.id] || {}).ownerType === "na";
    var lead = na ? "Not tested (asset limits also listed)" : (cueLead[tier.key] || (tier.label + " (has exclusions)"));
    var bits = views.map(function (view) {
      if (view.cueText) return view.cueText;
      var bound = assetApi().cueBoundLabel ? assetApi().cueBoundLabel(view) : String(view.effectiveScope || "INVALID").toUpperCase();
      var name = view.name || "";
      if (!name) return bound + ".";
      return name + ": " + bound + ".";
    });
    if (views.some(function (view) { return view.safetyCritical; })) bits.push("Includes a safety-critical asset.");
    var btn = el("button", "layer-asset-cue");
    btn.type = "button";
    btn.textContent = lead + (bits.length ? " " + bits.join(" ") : "");
    btn.addEventListener("click", function () {
      openAssetSubsection(true);
      if (views[0]) {
        var row = document.getElementById("asset-row-" + views[0].id);
        if (row) row.scrollIntoView({ block: "nearest" });
      }
    });
    card.appendChild(btn);
    if (failed) {
      var failBtn = el("button", "layer-asset-cue");
      failBtn.type = "button";
      failBtn.textContent = "Asset boundary data could not be read. Check the original asset data before testing.";
      failBtn.addEventListener("click", function () {
        openSection(5);
        var w = $("#asset-import-warning");
        if (w) {
          w.setAttribute("tabindex", "-1");
          w.focus();
        }
      });
      card.appendChild(failBtn);
    }
  }

  function appendPreviewAssetCallout(root, model) {
    if (!model || !model.showAssetCallout) return;
    var box = el("div", "rec-asset-box" + (model.assetSafetyBanner ? " rec-asset-box--safety" : ""));
    box.appendChild(el("div", "rec-block__h", model.assetHeading));
    if (model.assetImportWarning) box.appendChild(el("p", "rec-block__p", "WARNING: " + model.assetImportWarning));
    if (model.assetSafetyBanner) box.appendChild(el("p", "rec-block__p", model.assetSafetyBanner));
    if (model.assetStandardLine) box.appendChild(el("p", "rec-block__p", model.assetStandardLine));
    var ol = el("ol");
    (model.assetViews || []).forEach(function (view) {
      var li = el("li");
      li.textContent = view.calloutBody || (
        (view.tags || []).join(" ") + " " + view.id + ": " + view.name +
        (view.layersText ? " (" + view.layersText + ")" : "") +
        (view.noteDisplay ? ": " + view.noteDisplay : "")
      );
      (view.lines || []).forEach(function (line) {
        li.appendChild(el("div", "rec-block__p", line));
      });
      ol.appendChild(li);
    });
    box.appendChild(ol);
    root.appendChild(box);
    if (model.independencePrompt) {
      root.appendChild(el("p", "rec-block__p rec-independence-review", model.independencePrompt));
    }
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
      if (layer.id === "L5" && l5OwnershipUnresolved()) owner = "Unresolved";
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
    var exportModel = RT().buildExportModel(exportContext(""));
    appendPreviewAssetCallout(r, exportModel);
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
    var modelPreview = exportModel;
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

    if (exportModel.assetAuthorizationReminder) {
      r.appendChild(el("p", "rec-block__p", exportModel.assetAuthorizationReminder));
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

    var signOff = exportModel.signOff || RT().buildSignOffResult(state, DATA.layers);
    var banner = el("div", "rec-valid " + (signOff.warningStyle ? "rec-valid--bad" : "rec-valid--ok"));
    banner.appendChild(el("p", "rec-valid__summary", signOff.conclusion));
    r.appendChild(banner);
    var formConclusion = $("#signoff-conclusion");
    if (formConclusion) formConclusion.textContent = signOff.conclusion;
    applyRequiredAndMissingStates();
    renderMissingJumpList();
    renderEngagementSummary();
    renderIndustryThreats();
    renderThreatReview();
    updateSectionStatuses();
    updateTabThreatCount();
    updateAutonomySelectedLabel();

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
        var name = el("p", null, t.name + " (" + t.id + ")");
        entry.appendChild(name);
        entry.appendChild(el("p", "rec-block__p", (t.applicability && t.applicability.exclusion_rationale) || ""));
        if (t.applicability && t.applicability.scope_condition) {
          entry.appendChild(el("p", "rec-block__p", "May apply when: " + t.applicability.scope_condition));
        }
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
      modelConfirmedThisSession = true;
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
        renderAssetSection();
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

  function sortKeysDeep(value) {
    if (Array.isArray(value)) {
      var arr = [];
      for (var i = 0; i < value.length; i++) arr.push(sortKeysDeep(value[i]));
      return arr;
    }
    if (value && typeof value === "object") {
      var out = {};
      Object.keys(value).sort().forEach(function (key) {
        out[key] = sortKeysDeep(value[key]);
      });
      return out;
    }
    return value;
  }

  function normalizeComparableRecord(obj) {
    var copy = obj ? JSON.parse(JSON.stringify(obj)) : {};
    delete copy.oversightLevelsVersion;
    if (!Object.prototype.hasOwnProperty.call(copy, "assets") ||
        (Array.isArray(copy.assets) && copy.assets.length === 0)) {
      delete copy.assets;
    }
    return sortKeysDeep(copy);
  }

  function snapshotFreshPersistable() {
    var saved = state;
    state = normalizeState(defaultState());
    if (DATA.layers) {
      DATA.layers.forEach(function (layer) { ensureLayerState(layer); });
    }
    var snap = JSON.parse(JSON.stringify(persistableState()));
    state = saved;
    return snap;
  }

  function captureFreshBaseline() {
    freshBaseline = snapshotFreshPersistable();
  }

  function recordHasEntries() {
    if (!freshBaseline) return false;
    var current = normalizeComparableRecord(persistableState());
    var base = normalizeComparableRecord(freshBaseline);
    return JSON.stringify(current) !== JSON.stringify(base);
  }

  function hydratePersistedRecord(parsed) {
    state = normalizeState(assignAllowlistedState(parsed));
    if (DATA.layers) {
      DATA.layers.forEach(function (layer) { ensureLayerState(layer); });
    }
    return persistableState();
  }

  function persistedRecordHasEntries() {
    if (!freshBaseline) return false;
    var saved = state;
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return false;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return false;
      var current = normalizeComparableRecord(hydratePersistedRecord(parsed));
      var base = normalizeComparableRecord(freshBaseline);
      return JSON.stringify(current) !== JSON.stringify(base);
    } catch (e) {
      return false;
    } finally {
      state = saved;
    }
  }

  function shouldConfirmReplace() {
    return recordHasEntries() || persistedRecordHasEntries();
  }

  /* ---------- export / import ---------- */
  function exportJSON() {
    var payload = activeExportState();
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    downloadBlob(blob, fileSlug() + ".json");
  }

  function exportCurrentOrPersistedJSON() {
    if (recordHasEntries() || !persistedRecordHasEntries()) {
      exportJSON();
      return;
    }
    var saved = state;
    try {
      var raw = localStorage.getItem(STORE_KEY);
      hydratePersistedRecord(JSON.parse(raw));
      exportJSON();
    } catch (e) {
      state = saved;
      exportJSON();
    } finally {
      state = saved;
    }
  }

  function activeExportState() {
    var level = state.autonomyLevel || state.autonomy || "";
    var out = {
      artifact_type: "srf-redteam-scope",
      schema_version: "1.0",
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
    var ser = RT() && RT().serializeAssetsForSave ? RT().serializeAssetsForSave(state) : { include: false };
    if (ser.include) out.assets = ser.value;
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

  var REDTEAM_ARTIFACT_TYPE = "srf-redteam-scope";
  var DEPLOYMENT_CONTEXT_ARTIFACT_TYPE = "srf-deployment-context";
  var NATIVE_IMPORT_MAX_BYTES = 1048576;
  var REDTEAM_NATIVE_KEYS = [
    "testers", "window", "evidenceNotes", "autonomyLevel", "autonomy_level",
    "overrideTier", "interventionContact", "deploymentCharacteristics",
    "providerEnforcedTermination", "oversightLevelsVersion",
    "includedExcludedThreats", "inventoryRef", "inventoryLastReviewed",
    "contractClauseRef"
  ];
  var REDTEAM_LAYER_FIELDS = ["ownerType", "otherName", "authRef"];
  var REDTEAM_STRING_KEYS = [
    "system", "org", "vendor", "testers", "model", "vertical", "autonomy",
    "autonomyLevel", "window", "evidenceNotes", "gaps", "decision", "date",
    "approver", "review", "modelOwnership", "overrideTier", "interventionContact",
    "inventoryRef", "inventoryLastReviewed", "contractClauseRef",
    "includedExcludedVertical", "providerEnforcedTermination",
    "oversightLevelsVersion", "autonomy_level"
  ];

  function isPlainObject(v) {
    return !!v && typeof v === "object" && !Array.isArray(v);
  }

  function isForbiddenKey(key) {
    return key === "__proto__" || key === "constructor" || key === "prototype";
  }

  function copyJsonSansPrototype(value) {
    if (value == null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      return value;
    }
    if (Array.isArray(value)) {
      var arr = [];
      for (var a = 0; a < value.length; a++) arr.push(copyJsonSansPrototype(value[a]));
      return arr;
    }
    if (!isPlainObject(value)) return null;
    var copy = {};
    var names = Object.getOwnPropertyNames(value);
    for (var n = 0; n < names.length; n++) {
      var key = names[n];
      if (isForbiddenKey(key)) continue;
      if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
      copy[key] = copyJsonSansPrototype(value[key]);
    }
    return copy;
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

  function copyStringArray(value) {
    if (!Array.isArray(value)) return [];
    var out = [];
    for (var i = 0; i < value.length; i++) {
      if (typeof value[i] === "string") out.push(value[i]);
    }
    return out;
  }

  function assignAllowlistedState(data) {
    var next = defaultState();
    if (!isPlainObject(data)) return next;
    for (var i = 0; i < REDTEAM_STRING_KEYS.length; i++) {
      var key = REDTEAM_STRING_KEYS[i];
      if (isForbiddenKey(key)) continue;
      if (!Object.prototype.hasOwnProperty.call(data, key)) continue;
      if (typeof data[key] === "string") next[key] = data[key];
    }
    if (Object.prototype.hasOwnProperty.call(data, "l5OwnerNeedsReconfirmation") &&
        typeof data.l5OwnerNeedsReconfirmation === "boolean") {
      next.l5OwnerNeedsReconfirmation = data.l5OwnerNeedsReconfirmation;
    }
    if (Object.prototype.hasOwnProperty.call(data, "layers")) {
      next.layers = copyLayerMap(data.layers, REDTEAM_LAYER_FIELDS);
    }
    if (Object.prototype.hasOwnProperty.call(data, "deploymentCharacteristics")) {
      next.deploymentCharacteristics = copyStringArray(data.deploymentCharacteristics);
    }
    if (Object.prototype.hasOwnProperty.call(data, "includedExcludedThreats")) {
      next.includedExcludedThreats = copyStringArray(data.includedExcludedThreats);
    }
    if (Object.prototype.hasOwnProperty.call(data, "assets")) {
      next.assets = copyJsonSansPrototype(data.assets);
    }
    return next;
  }

  function layerMapHasKey(layers, key) {
    if (!isPlainObject(layers)) return false;
    var ids = Object.keys(layers);
    for (var i = 0; i < ids.length; i++) {
      var ls = layers[ids[i]];
      if (isPlainObject(ls) && Object.prototype.hasOwnProperty.call(ls, key)) return true;
    }
    return false;
  }

  function hasRedTeamNativeMarker(data) {
    for (var i = 0; i < REDTEAM_NATIVE_KEYS.length; i++) {
      if (Object.prototype.hasOwnProperty.call(data, REDTEAM_NATIVE_KEYS[i])) return true;
    }
    return layerMapHasKey(data.layers, "authRef");
  }

  function hasCoreSaveMarkers(data) {
    return Object.prototype.hasOwnProperty.call(data, "testers") &&
      Object.prototype.hasOwnProperty.call(data, "window") &&
      Object.prototype.hasOwnProperty.call(data, "evidenceNotes");
  }

  function looksLikeDecisionRecord(data) {
    if (Object.prototype.hasOwnProperty.call(data, "override")) return true;
    return layerMapHasKey(data.layers, "supporting");
  }

  function looksLikeThreatModel(data) {
    if (data.system != null && typeof data.system === "object") return true;
    if (Array.isArray(data.components) || Array.isArray(data.relationships)) return true;
    if (Object.prototype.hasOwnProperty.call(data, "tm_schema_version")) return true;
    return false;
  }

  function looksLikeRegulationDiscovery(data) {
    return Object.prototype.hasOwnProperty.call(data, "version") &&
      Object.prototype.hasOwnProperty.call(data, "inputs");
  }

  function validateRedteamImport(data) {
    if (!isPlainObject(data)) {
      return "This file is not a Red Team Scoping record. Import needs one JavaScript Object Notation (JSON) object saved from this tool. This form was left unchanged.";
    }
    if (Object.prototype.hasOwnProperty.call(data, "artifact_type")) {
      if (data.artifact_type === DEPLOYMENT_CONTEXT_ARTIFACT_TYPE) {
        return "This file is a deployment context transfer file, not a Red Team Scoping record. Use Preview deployment context. This form was left unchanged.";
      }
      if (typeof data.artifact_type !== "string" || data.artifact_type !== REDTEAM_ARTIFACT_TYPE) {
        return "This file is not a Red Team Scoping record. Its artifact type does not match this tool. Use a file saved with Save JSON in Red Team Scoping. This form was left unchanged.";
      }
    }
    if (Object.prototype.hasOwnProperty.call(data, "schema_version") && data.schema_version !== "1.0") {
      return "This file uses a schema version this tool does not support. Import accepts a missing schema version or the exact text 1.0. This form was left unchanged.";
    }
    if (looksLikeThreatModel(data) || looksLikeRegulationDiscovery(data)) {
      return "This file is not a Red Team Scoping record. It does not include the fields Save JSON writes, such as the testing party, the engagement window, and evidence notes. This form was left unchanged.";
    }
    if (data.system != null && typeof data.system !== "string") {
      return "This file is not a Red Team Scoping record. The system name must be text. Use a file saved with Save JSON. This form was left unchanged.";
    }
    if (data.layers != null && !isPlainObject(data.layers)) {
      return "This file is not a Red Team Scoping record. The layers entry must be a set of layers. Use a file saved with Save JSON. This form was left unchanged.";
    }
    if (looksLikeDecisionRecord(data) && !hasRedTeamNativeMarker(data)) {
      return "This file is an Accountability Decision Record (ADR), not a Red Team Scoping record. Open it in the Accountability Decision Record tool. This form was left unchanged.";
    }
    if (data.artifact_type === REDTEAM_ARTIFACT_TYPE) {
      if (!hasCoreSaveMarkers(data) && !hasRedTeamNativeMarker(data)) {
        return "This file is not a Red Team Scoping record. It does not include the fields Save JSON writes, such as the testing party, the engagement window, and evidence notes. This form was left unchanged.";
      }
      return "";
    }
    if (looksLikeDecisionRecord(data) || !hasRedTeamNativeMarker(data)) {
      return "This file is not a Red Team Scoping record. It does not include the fields Save JSON writes, such as the testing party, the engagement window, and evidence notes. This form was left unchanged.";
    }
    return "";
  }

  function sampleById(id) {
    return SAMPLE_CATALOG[id] || null;
  }

  function sampleHref(sample) {
    return SAMPLE_BASE + sample.file;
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

  function clearSampleOrigin() {
    try { sessionStorage.removeItem(SAMPLE_STORE_KEY); } catch (e) { /* ignore */ }
    renderSampleBanner();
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

  function scrollSampleBannerIntoView() {
    var box = $("#sample-banner");
    if (!box || box.hidden) return;
    measureStickyOffset();
    var margin = 16;
    var navBottom = stickyNavBottom();
    var topLimit = navBottom > 0 ? navBottom + margin : margin;
    var bottomLimit = window.innerHeight - mobileBarClearance();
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
    if (rtRecordsMoved()) return false;
    var trimmedLabels = trimImportFields(data);
    delete data._assetsNormalized;
    state = normalizeState(assignAllowlistedState(data), { imported: true });
    save();
    var details = $("#asset-boundaries");
    if (details) delete details.dataset.assetInit;
    if (sampleId && SAMPLE_CATALOG[sampleId]) writeSampleOrigin(sampleId, false);
    else {
      try { sessionStorage.removeItem(SAMPLE_STORE_KEY); } catch (e) { /* ignore */ }
    }
    rerenderAll();
    renderSampleBanner();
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
    download.id = "rt-confirm-download";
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
      return { error: "That file is not a valid Red Team Scoping Record JSON export." };
    }
    var message;
    try {
      message = validateRedteamImport(data);
    } catch (e) {
      return { error: "This file is not a Red Team Scoping record. Import needs one JavaScript Object Notation (JSON) object saved from this tool. This form was left unchanged." };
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
        alert("That file is not a valid Red Team Scoping Record JSON export.");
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
        message: "Loading " + sample.name + " replaces every entry in this scoping record. You cannot undo this. Download the current record first if you want to keep it.",
        confirmLabel: "Replace with sample",
        returnFocus: trigger,
        onCancel: function () { announceSample("Sample load canceled."); }
      });
    }).catch(function () {
      alert("That file is not a valid Red Team Scoping Record JSON export.");
    });
  }

  function importJSON(file) {
    if (!file || file.size > NATIVE_IMPORT_MAX_BYTES) {
      alert("This file is larger than 1,048,576 bytes (1 mebibyte). Import did not read the file. This form was left unchanged.");
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = parseAndValidateImportText(String(reader.result || ""));
      if (parsed.error) {
        alert(parsed.error);
        return;
      }
      offerReplaceThenApply(parsed.data, null, {
        title: "Replace this record",
        message: "Replace this scoping record with the imported file? You cannot undo this. Download the current record first if you want to keep it.",
        confirmLabel: "Replace with sample",
        returnFocus: $("#btn-import"),
        onCancel: function () { announceSample("Import canceled."); }
      });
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
    var TITLE_LINE_H = 22;
    var TITLE_BOX_GAP = 14;
    var BOX_PAD_TOP = 16;
    var BOX_PAD_BOTTOM = 10;
    var BOX_AFTER = 6;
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

    function pageIndex() {
      return doc.internal.getNumberOfPages();
    }

    var assetListActive = false;
    function writeWrapped(lines, x, lineH) {
      if (!lines.length) return 0;
      if (mode === "paged") {
        var drawn = 0;
        for (var wi = 0; wi < lines.length; wi++) {
          var pageBefore = pageIndex();
          var yBefore = y;
          ensureSpace(lineH);
          if (assetListActive && (pageIndex() > pageBefore || y < yBefore)) {
            drawAssetWarnings(true);
          }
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
    ensureSpace(titleLines.length * TITLE_LINE_H + TITLE_BOX_GAP);
    text(titleLines, M, y); y += titleLines.length * TITLE_LINE_H + TITLE_BOX_GAP;

    function assetWarnLines(continued) {
      var warnLines = [];
      if (model.assetImportWarning) warnLines.push("WARNING: " + model.assetImportWarning);
      if (model.assetSafetyBanner) warnLines.push(model.assetSafetyBanner);
      if (model.assetStandardLine && !continued) warnLines.push(model.assetStandardLine);
      return warnLines;
    }

    function assetCalloutHeaderRows(continued) {
      var boxInner = contentWidth - 16;
      var heading = model.assetHeading + (continued ? " (continued)" : "");
      var rows = [];
      wrapText(heading, boxInner, 9, "bold", navy).forEach(function (line) {
        rows.push({ text: line, size: 9, style: "bold", color: navy, indent: 8, lineH: LH_SM });
      });
      assetWarnLines(continued).forEach(function (line) {
        wrapText(line, boxInner, 8, "bold", warnRed).forEach(function (part) {
          rows.push({ text: part, size: 8, style: "bold", color: warnRed, indent: 8, lineH: LH_SM });
        });
      });
      return rows;
    }

    function assetCalloutItemRows() {
      var rows = [];
      (model.assetViews || []).forEach(function (view) {
        wrapText(view.calloutLine, contentWidth - 24, 9, "normal", navy).forEach(function (p) {
          rows.push({ text: p, size: 9, style: "normal", color: navy, indent: 8, lineH: LH_SM });
        });
        (view.lines || []).forEach(function (extra) {
          wrapText(extra, contentWidth - 32, 8, "normal", slate).forEach(function (p) {
            rows.push({ text: p, size: 8, style: "normal", color: slate, indent: 16, lineH: LH_SM });
          });
        });
        rows.push({ spacer: true, lineH: 4 });
      });
      return rows;
    }

    function rowsHeight(rows) {
      var h = 0;
      (rows || []).forEach(function (row) { h += row.lineH || LH_SM; });
      return h;
    }

    function drawAssetBox(rows) {
      var padTop = BOX_PAD_TOP;
      var padBottom = BOX_PAD_BOTTOM;
      var innerH = rowsHeight(rows);
      var boxH = padTop + innerH + padBottom;
      var boxX = M;
      var boxW = contentWidth;
      var boxTop = y;
      doc.setDrawColor(0, 0, 0);
      if (model.assetSafetyBanner) {
        doc.setLineWidth(1.2);
        doc.rect(boxX, boxTop, boxW, boxH, "S");
        doc.rect(boxX + 2.5, boxTop + 2, boxW - 5, boxH - 4, "S");
      } else {
        doc.setLineWidth(1.6);
        doc.rect(boxX, boxTop, boxW, boxH, "S");
      }
      var cursor = y + padTop;
      rows.forEach(function (row) {
        if (!row.spacer) {
          setF(row.size || 9, row.style || "normal", row.color || navy);
          text(row.text, boxX + (row.indent || 8), cursor);
        }
        cursor += row.lineH || LH_SM;
      });
      y = boxTop + boxH + BOX_AFTER;
    }

    function drawAssetWarnings(continued) {
      if (!model.showAssetCallout) return;
      var header = assetCalloutHeaderRows(continued);
      var need = BOX_PAD_TOP + rowsHeight(header) + BOX_PAD_BOTTOM + BOX_AFTER;
      var pageBefore = pageIndex();
      var yBefore = y;
      ensureSpace(need);
      if (mode === "paged" && (pageIndex() > pageBefore || y < yBefore) && continued) {
        header = assetCalloutHeaderRows(true);
      }
      drawAssetBox(header);
    }

    function drawAssetCallout() {
      if (!model.showAssetCallout) return;
      var remaining = assetCalloutItemRows();
      var continued = false;
      var guard = 0;
      while (guard < 40) {
        guard += 1;
        var header = assetCalloutHeaderRows(continued);
        var headerH = rowsHeight(header);
        var needMin = BOX_PAD_TOP + headerH + LH_SM + BOX_PAD_BOTTOM + BOX_AFTER;
        var pageBefore = pageIndex();
        var yBefore = y;
        ensureSpace(needMin);
        if (mode === "paged" && (pageIndex() > pageBefore || y < yBefore)) {
          continued = true;
          header = assetCalloutHeaderRows(true);
          headerH = rowsHeight(header);
        }
        var maxInner = contentBottom() - y - BOX_PAD_TOP - BOX_PAD_BOTTOM - BOX_AFTER;
        if (mode !== "paged" || measurePass) maxInner = headerH + rowsHeight(remaining) + 24;
        if (maxInner < headerH + LH_SM) maxInner = headerH + LH_SM;
        var chunk = header.slice();
        var used = headerH;
        var take = 0;
        while (take < remaining.length) {
          var nextH = remaining[take].lineH || LH_SM;
          if (used + nextH > maxInner && take > 0) break;
          chunk.push(remaining[take]);
          used += nextH;
          take += 1;
        }
        remaining = remaining.slice(take);
        drawAssetBox(chunk);
        if (!remaining.length) break;
        if (mode !== "paged" || measurePass) {
          overflow = true;
          break;
        }
        continued = true;
        doc.addPage();
        y = M;
        H = doc.internal.pageSize.getHeight();
      }
      if (model.independencePrompt) {
        setF(9, "normal", navy);
        writeWrapped(wrapText(model.independencePrompt, contentWidth, 9, "normal", navy), M, LH);
        y += 4;
      }
    }

    function drawAssetList() {
      drawAssetCallout();
    }

    function drawMetaTable() {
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
    }

    var metaH = 8;
    (model.metaPairs || []).forEach(function (p) {
      var valLines = wrapText(p[1] || "None", contentWidth - 96, 9, "normal", navy);
      metaH += Math.max(14, valLines.length * LH + 2);
    });
    var warningsFirst = !!(model.showAssetCallout && mode === "paged" && (y + metaH + 90 > contentBottom()));
    if (warningsFirst) drawAssetCallout();
    drawMetaTable();
    if (model.showAssetCallout && !warningsFirst) drawAssetCallout();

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
    if (model.assetAuthorizationReminder) {
      setF(9, "normal", navy);
      writeWrapped(wrapText(model.assetAuthorizationReminder, contentWidth, 9, "normal", navy), M, LH);
      y += 4;
    }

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

    var problems = model.signOffWarningStyle || model.problemCount;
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
    if (measured.overflow || model.showAssetCallout) {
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

  function updateAutonomySelectedLabel() {
    var sel = $("#f-autonomy");
    var label = $("#autonomy-selected-label");
    if (!sel || !label) return;
    var opt = sel.options[sel.selectedIndex];
    label.textContent = opt ? opt.textContent : "Not agentic / N/A";
  }

  function openSection(n) {
    ui.sections[n] = true;
    applySectionOpenState();
    persistUiSections();
  }

  function applySectionOpenState() {
    [1, 2, 3, 4, 5, 6].forEach(function (n) {
      var section = $("#section-" + n);
      var toggle = $("#section-" + n + "-toggle");
      var open = !!ui.sections[n];
      if (section) section.classList.toggle("is-collapsed", !open);
      if (toggle) toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  function sectionMissingCount(n) {
    return currentJumpItems().filter(function (item) { return sectionForItem(item) === n; }).length;
  }

  function section3StatusInfo() {
    var vertical = state.vertical || "";
    if (!vertical) return { text: "Optional", pill: false };
    var sel = $("#f-vertical");
    var industry = sel && sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].textContent : verticalLabel(vertical);
    var n = relevantThreats().length;
    var text = industry + " · " + n + " threats";
    var k = (state.includedExcludedThreats || []).length;
    if (k) text += " · " + k + " included";
    return { text: text, pill: true };
  }

  function section6StatusInfo() {
    var parts = [];
    if (state.decision && state.decision !== "Not decided") parts.push("Authorization: " + state.decision);
    if (String(state.approver || "").trim()) parts.push("Authorizer named");
    if (String(state.gaps || "").trim()) parts.push("Rules of engagement added");
    if (String(state.evidenceNotes || "").trim()) parts.push("Evidence notes added");
    if (state.review) parts.push("Re-scope date set");
    if (!parts.length) return { text: "Optional", pill: false };
    return { text: parts.join(" · "), pill: true };
  }

  function updateSectionStatuses() {
    [1, 2, 3, 4, 5, 6].forEach(function (n) {
      var status = $("#section-" + n + "-status");
      if (!status) return;
      if (n === 3) {
        var s3 = section3StatusInfo();
        status.classList.remove("is-left");
        status.classList.toggle("rt-section__pill", s3.pill);
        status.textContent = s3.text;
        return;
      }
      if (n === 6) {
        var s6 = section6StatusInfo();
        status.classList.remove("is-left");
        status.classList.toggle("rt-section__pill", s6.pill);
        status.textContent = s6.text;
        return;
      }
      status.classList.remove("rt-section__pill");
      var left = sectionMissingCount(n);
      status.classList.toggle("is-left", left > 0);
      if (left > 0) status.textContent = left + " required items left";
      else if (n === 1 && !ownerDependsOnOrg().length) {
        status.textContent = "Optional";
      } else if (n === 4 && !(state.autonomyLevel || state.autonomy)) {
        status.textContent = "Optional";
      } else status.textContent = "Complete";
      if (n === 1) status.textContent = ownerDependsOnOrg().length ? (left ? left + " required items left" : "Complete") : "Optional";
      if (n === 2) status.textContent = left ? left + " required items left" : (state.model === "Self-Managed" || ownerDependsOnVendor().length ? "Complete" : "Optional");
      if (n === 4) {
        var level = state.autonomyLevel || state.autonomy || "";
        status.textContent = left ? left + " required items left" : (level ? "Complete" : "Optional");
      }
      if (n === 5) status.textContent = left ? left + " required items left" : "Complete";
    });
    fillSectionNav();
  }

  function fillSectionNav() {
    var titles = [
      "1. Engagement details",
      "2. System architecture",
      "3. Industry and threat context",
      "4. Agent autonomy and intervention",
      "5. Scope and accountability",
      "6. Evidence and sign-off"
    ];
    ["section-nav-desktop-list", "section-nav-mobile-list"].forEach(function (id) {
      var list = document.getElementById(id);
      if (!list) return;
      list.innerHTML = "";
      titles.forEach(function (title, idx) {
        var li = el("li");
        var btn = el("button", null, title);
        btn.type = "button";
        btn.addEventListener("click", function () {
          jumpToConfigureSection(idx + 1);
        });
        li.appendChild(btn);
        list.appendChild(li);
      });
    });
  }

  function summaryRow(label, value) {
    var row = el("div", "summary-rows__row");
    row.appendChild(el("dt", "summary-rows__k", label));
    row.appendChild(el("dd", "summary-rows__v", value));
    return row;
  }

  function renderEngagementSummary() {
    var rows = $("#summary-rows");
    var body = $("#summary-layers-body");
    if (!rows || !body || !DATA.layers) return;
    rows.innerHTML = "";
    var modelRow = DATA.models.filter(function (x) { return x.id === state.model; })[0];
    rows.appendChild(summaryRow("Operating model", RT().operatingModelDisplay(modelRow, state.model)));
    rows.appendChild(summaryRow("Industry", state.vertical ? verticalLabel(state.vertical) : "General"));
    var autonomySel = $("#f-autonomy");
    var autonomyText = "Not agentic / N/A";
    if (autonomySel && autonomySel.options[autonomySel.selectedIndex]) {
      autonomyText = autonomySel.options[autonomySel.selectedIndex].textContent;
    }
    rows.appendChild(summaryRow("Autonomy", autonomyText));
    var deploy = (state.deploymentCharacteristics || []).map(function (id) {
      return RT().DEPLOYMENT_LABELS[id] || id;
    }).join(", ");
    rows.appendChild(summaryRow("Deployment", deploy || "None"));
    var applicable = relevantThreats();
    var excluded = RT().excludedThreats(DATA.threats, state.vertical);
    rows.appendChild(summaryRow("Applicable threats", String(applicable.length)));
    rows.appendChild(summaryRow("Excluded threats", String(excluded.length)));
    rows.appendChild(summaryRow("Authorization status", state.decision || "Not decided"));
    var signOffSummary = RT().buildSignOffResult(state, DATA.layers);
    var counts = signOffSummary.counts;
    rows.appendChild(summaryRow("Required items remaining", String(counts.total)));
    var signoffRow = el("div", "summary-rows__row summary-rows__row--signoff");
    signoffRow.appendChild(el("dt", "summary-rows__k", "Sign-off conclusion"));
    signoffRow.appendChild(el("dd", "summary-rows__v", signOffSummary.conclusion));
    rows.appendChild(signoffRow);
    body.innerHTML = "";
    DATA.layers.forEach(function (layer) {
      var tr = el("tr");
      var tier = layerTier(layer);
      tr.appendChild(el("td", null, layer.id));
      tr.appendChild(el("td", null, scopeBadgeText(tier)));
      tr.appendChild(el("td", null, ownerStatusForLayer(layer)));
      body.appendChild(tr);
    });
    var prohibit = $("#summary-prohibit");
    if (prohibit) prohibit.hidden = !signOffSummary.incomplete;
    var mobileCount = $("#mobile-summary-count");
    if (mobileCount) mobileCount.textContent = "Required items left: " + counts.total;
    var summaryBtn = $("#rt-missing-summary-btn");
    if (summaryBtn) summaryBtn.textContent = "Review missing items (" + counts.total + ")";
    renderHardBoundaries(RT().buildExportModel(exportContext("")));
  }

  function renderIndustryThreats() {
    var summary = $("#industry-threat-summary");
    var host = $("#industry-excluded");
    if (summary) summary.textContent = relevantThreats().length + " threats on this record";
    if (!host) return;
    var previous = host.querySelector("details[data-form-excluded-threats]");
    var keepOpen = previous ? previous.open : true;
    host.innerHTML = "";
    var excluded = RT().excludedThreats(DATA.threats, state.vertical);
    if (!excluded.length) return;
    var included = {};
    (state.includedExcludedThreats || []).forEach(function (id) { included[id] = true; });
    var details = el("details", "rec-block");
    details.dataset.formExcludedThreats = "true";
    details.open = keepOpen;
    details.appendChild(el("summary", null, "Threats limited to other sectors (" + excluded.length + ")"));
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
      var boxId = "include-" + t.id;
      var wrap = el("label", "choice excluded-entry__check");
      wrap.htmlFor = boxId;
      var box = el("input");
      box.type = "checkbox";
      box.id = boxId;
      box.checked = !!included[t.id];
      box.setAttribute("aria-describedby", nameId);
      var labelText = included[t.id] ? "Included in this record for review" : "Include in this scoping record";
      box.setAttribute("aria-label", (included[t.id] ? "Included in this record for review: " : "Include in this scoping record: ") + t.name + " (" + t.id + ")");
      box.addEventListener("change", function () {
        var next = (state.includedExcludedThreats || []).filter(function (id) { return id !== t.id; });
        if (box.checked) next.push(t.id);
        state.includedExcludedThreats = next;
        state.includedExcludedVertical = state.vertical || "";
        save();
        renderLayers();
        renderRecord();
          var hostDetails = document.querySelector("details[data-form-excluded-threats]");
          if (hostDetails) hostDetails.open = true;
          var again = document.getElementById("include-" + t.id);
          if (again) again.focus();
      });
      wrap.appendChild(box);
      wrap.appendChild(el("span", null, labelText));
      entry.appendChild(wrap);
      details.appendChild(entry);
    });
    host.appendChild(details);
  }

  function threatLayersLabel(threat) {
    var layers = (threat.affected_layers || []).slice();
    if (threat.id === "stopnoncompliance" && state.providerEnforcedTermination === "true" && layers.indexOf("L5") === -1) {
      layers.push("L5");
    }
    return layers.join(", ");
  }

  function appendThreatDetail(host, threat) {
    var detail = el("div", "threat-detail");
    detail.dataset.threatDetail = threat.id;
    detail.appendChild(el("h3", null, "Description and canonical ID"));
    detail.appendChild(el("p", "rec-block__p", (threat.layer_rationale || threat.impact || threat.name) + " Canonical ID: " + threat.id + "."));
    detail.appendChild(el("h3", null, "Applicability rationale"));
    var rationale = "This threat is on the record for the current industry and operating choices.";
    if (threat.applicability && threat.applicability.scope === "sector_restricted") {
      rationale = threat.applicability.exclusion_rationale || rationale;
    } else if (threat.applicability && threat.applicability.scope === "all_sectors") {
      rationale = "This threat applies to all sectors.";
    }
    if (RT().applicabilityUncertain(threat)) rationale = "Applicability unverified; retained for review.";
    detail.appendChild(el("p", "rec-block__p", rationale));
    RT().coverageNotes(threat, state.vertical, state.includedExcludedThreats).forEach(function (note) {
      detail.appendChild(el("p", "rec-block__p", note));
    });
    detail.appendChild(el("h3", null, "Related controls and obligations"));
    var controls = RT().controlsForIndustry(threat, state.vertical, state.includedExcludedThreats);
    detail.appendChild(el("p", "rec-block__p", controls.length ? controls.join(", ") : "None listed for this industry."));
    var obligations = (threat.obligations || []).map(function (row) { return row.requirement; }).filter(Boolean);
    detail.appendChild(el("p", "rec-block__p", obligations.length ? obligations.join(", ") : "None listed."));
    detail.appendChild(el("h3", null, "Testing scenarios"));
    var scenarios = RT().scenarioLines(threat);
    if (scenarios.length) scenarios.forEach(function (line) { detail.appendChild(el("p", "rec-block__p", line)); });
    else detail.appendChild(el("p", "rec-block__p", "No stored testing scenarios for this threat."));
    detail.appendChild(el("h3", null, "Evidence expectations"));
    var evidence = threat.evidence_expectations || [];
    if (evidence.length) evidence.forEach(function (line) { detail.appendChild(el("p", "rec-block__p", line)); });
    else detail.appendChild(el("p", "rec-block__p", "Capture prompts, outputs, and tool-call logs for findings related to this threat."));
    detail.appendChild(el("h3", null, "Sources and provenance"));
    var source = threat.source || {};
    var sourceLine = (source.authority || "Source") + (source.title ? ". " + source.title : "") + (source.url ? ". " + source.url : "");
    detail.appendChild(el("p", "rec-block__p", sourceLine));
    if (threat.site_entry && threat.site_entry.path) {
      detail.appendChild(el("p", "rec-block__p", "Site entry: https://aisharedresponsibility.com" + threat.site_entry.path));
    }
    host.appendChild(detail);
  }

  function filteredThreats() {
    var list = relevantThreats(ui.filters.layer || null);
    if (ui.filters.priority === "elevated") {
      list = list.filter(function (t) {
        return RT().threatPriorityForIndustry(t, state.vertical) === "elevated" && activeIndustryVertical();
      });
    }
    if (ui.filters.coverage && activeIndustryVertical()) {
      list = list.filter(function (t) { return coverageLabel(t) === ui.filters.coverage; });
    }
    return list;
  }

  function renderThreatReview() {
    var root = $("#threat-review-root");
    if (!root || !DATA.threats) return;
    var coverage = $("#filter-coverage");
    var general = !activeIndustryVertical();
    if (coverage) {
      coverage.disabled = general;
      if (general) coverage.value = "";
    }
    var threats = filteredThreats();
    root.innerHTML = "";
    var wrap = el("div", "threat-table-wrap");
    var table = el("table", "threat-table");
    table.appendChild(el("caption", null, "Applicable threats (" + threats.length + ")"));
    var thead = el("thead");
    var hr = el("tr");
    ["Threat", "Layer", "Priority", "Control coverage", "Details"].forEach(function (h) {
      hr.appendChild(el("th", null, h));
    });
    thead.appendChild(hr);
    table.appendChild(thead);
    var tbody = el("tbody");
    var cards = el("div", "threat-cards");
    threats.forEach(function (threat) {
      var expanded = !!ui.expandedThreats[threat.id];
      var priority = RT().threatPriorityForIndustry(threat, state.vertical) === "elevated" && activeIndustryVertical()
        ? "Elevated for " + verticalLabel(activeIndustryVertical())
        : "Standard";
      var coverageText = coverageLabel(threat);
      var tr = el("tr");
      tr.appendChild(el("td", null, threat.name + " (" + threat.id + ")"));
      tr.appendChild(el("td", null, threatLayersLabel(threat)));
      tr.appendChild(el("td", null, priority));
      tr.appendChild(el("td", null, coverageText));
      var td = el("td");
      var btn = el("button", "threat-expand", expanded ? "Hide details" : "Show details");
      btn.type = "button";
      btn.setAttribute("aria-expanded", expanded ? "true" : "false");
      btn.setAttribute("aria-controls", "threat-detail-table-" + threat.id);
      btn.addEventListener("click", function () {
        ui.expandedThreats[threat.id] = !ui.expandedThreats[threat.id];
        renderThreatReview();
        var again = document.querySelector('[aria-controls="threat-detail-table-' + threat.id + '"]');
        if (again) again.focus();
      });
      td.appendChild(btn);
      tr.appendChild(td);
      tbody.appendChild(tr);
      if (expanded) {
        var detailRow = el("tr");
        var detailCell = el("td");
        detailCell.colSpan = 5;
        appendThreatDetail(detailCell, threat);
        var tableDetail = detailCell.querySelector("[data-threat-detail]");
        if (tableDetail) tableDetail.id = "threat-detail-table-" + threat.id;
        detailRow.appendChild(detailCell);
        tbody.appendChild(detailRow);
      }

      var card = el("article", "threat-card");
      [["Threat", threat.name + " (" + threat.id + ")"], ["Layer", threatLayersLabel(threat)], ["Priority", priority], ["Control coverage", coverageText]].forEach(function (pair) {
        var row = el("div", "threat-card__row");
        row.appendChild(el("span", "threat-card__k", pair[0]));
        row.appendChild(el("span", null, pair[1]));
        card.appendChild(row);
      });
      var cbtn = el("button", "threat-expand", expanded ? "Hide details" : "Show details");
      cbtn.type = "button";
      cbtn.setAttribute("aria-expanded", expanded ? "true" : "false");
      cbtn.setAttribute("aria-controls", "threat-detail-card-" + threat.id);
      cbtn.addEventListener("click", function () {
        ui.expandedThreats[threat.id] = !ui.expandedThreats[threat.id];
        renderThreatReview();
      });
      card.appendChild(cbtn);
      if (expanded) {
        appendThreatDetail(card, threat);
        var cardDetail = card.querySelector("[data-threat-detail]");
        if (cardDetail) cardDetail.id = "threat-detail-card-" + threat.id;
      }
      cards.appendChild(card);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    root.appendChild(wrap);
    root.appendChild(cards);
  }

  function updateTabThreatCount() {
    var tab = $("#tab-threats");
    if (tab) tab.textContent = "Threat review (" + relevantThreats().length + ")";
  }

  function clearBackFromMobileSummaryBar(backBtn) {
    if (window.innerWidth > 880) return;
    var bar = $("#mobile-summary-bar");
    if (!backBtn || !bar || bar.hidden) return;
    var gap = 16;
    var pass;
    for (pass = 0; pass < 10; pass++) {
      var barTop = bar.getBoundingClientRect().top;
      var backRect = backBtn.getBoundingClientRect();
      var need = backRect.bottom - (barTop - gap);
      if (need <= 0.5) break;
      instantScrollBy(need);
    }
  }

  function pinRecordPreviewViewport() {
    if (window.innerWidth > 880) return;
    var backBtn = $("#btn-back-configure-record");
    if (!backBtn) return;
    measureStickyOffset();
    var margin = 8;
    var stateBar = document.querySelector(".state-bar");
    var tabs = document.querySelector(".view-tabs");
    if (stateBar) scrollElementTopBelowNav(stateBar, margin);
    if (tabs) scrollElementTopBelowNav(tabs, margin);
    alignJumpControlInViewport(backBtn);
    clearBackFromMobileSummaryBar(backBtn);
    alignJumpControlInViewport(backBtn);
    clearBackFromMobileSummaryBar(backBtn);
  }

  function revealRecordPreviewBack() {
    if (window.innerWidth > 880) return;
    var backBtn = $("#btn-back-configure-record");
    if (!backBtn) return;
    var root = document.documentElement;
    var savedBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    pinRecordPreviewViewport();
    [0, 16, 50, 100, 150, 300, 700, 900].forEach(function (ms) {
      setTimeout(function () {
        if (ui.view !== "record") return;
        root.style.scrollBehavior = "auto";
        pinRecordPreviewViewport();
        if (ms >= 900) root.style.scrollBehavior = savedBehavior;
      }, ms);
    });
  }

  function pinThreatReviewViewport() {
    var heading = $("#threat-review-heading");
    if (!heading) return;
    measureStickyOffset();
    var margin = 8;
    var stateBar = document.querySelector(".state-bar");
    var tabs = document.querySelector(".view-tabs");
    if (stateBar) scrollElementTopBelowNav(stateBar, margin);
    if (tabs) scrollElementTopBelowNav(tabs, margin);
    var backBtn = $("#btn-back-configure-threats");
    if (backBtn) scrollElementTopBelowNav(backBtn, margin);
    scrollElementTopBelowNav(heading, 4);
    var tableHead = document.querySelector(".threat-table thead");
    if (tableHead) scrollElementTopBelowNav(tableHead, margin);
    var navBottom = stickyNavBottom();
    if (tabs && navBottom > 0) {
      var tabNodes = [$("#tab-configure"), $("#tab-threats"), $("#tab-record")];
      tabNodes.forEach(function (tab) {
        if (!tab) return;
        var rect = tab.getBoundingClientRect();
        if (rect.top < navBottom + 4) scrollElementTopBelowNav(tabs, margin);
      });
    }
  }

  function revealThreatReviewHeading() {
    var heading = $("#threat-review-heading");
    if (!heading) return;
    var root = document.documentElement;
    var savedBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    pinThreatReviewViewport();
    try { heading.focus({ preventScroll: true }); } catch (err) { heading.focus(); }
    [0, 16, 50, 100, 150, 300, 350, 700, 900].forEach(function (ms) {
      setTimeout(function () {
        if (ui.view !== "threats") return;
        root.style.scrollBehavior = "auto";
        pinThreatReviewViewport();
        if (ms >= 900) root.style.scrollBehavior = savedBehavior;
      }, ms);
    });
  }

  function setView(view, opts) {
    opts = opts || {};
    if (view !== "configure" && view !== "threats" && view !== "record") view = "configure";
    var prevView = ui.view;
    var leavingConfigure = prevView === "configure" && view !== "configure";
    if (leavingConfigure) {
      if (ui.summaryOpen && typeof ui.summaryOpenedScrollY === "number") {
        ui.configureScrollY = ui.summaryOpenedScrollY;
        ui.pendingConfigureScrollY = null;
      } else if (typeof ui.pendingConfigureScrollY === "number") {
        ui.configureScrollY = ui.pendingConfigureScrollY;
        ui.pendingConfigureScrollY = null;
      } else {
        ui.configureScrollY = window.scrollY;
      }
    }
    if (ui.summaryOpen) {
      closeMobileSummary({ restoreFocus: false });
    }
    var active = document.activeElement;
    if (ui.view && active && active !== document.body) ui.viewFocus[ui.view] = active;
    ui.view = view;
    [["configure", "#panel-configure", "#tab-configure"], ["threats", "#panel-threats", "#tab-threats"], ["record", "#panel-record", "#tab-record"]].forEach(function (row) {
      var panel = $(row[1]);
      var tab = $(row[2]);
      var on = row[0] === view;
      if (panel) panel.hidden = !on;
      if (tab) {
        tab.setAttribute("aria-selected", on ? "true" : "false");
        tab.tabIndex = on ? 0 : -1;
      }
    });
    if (opts.push) {
      var hash = VIEW_HASH[view];
      if (location.hash !== hash) history.pushState({ view: view }, "", hash);
    }
    if (!opts.keepScroll) {
      var toolbar = $(".state-bar");
      if (toolbar) scrollJumpControlIntoView(toolbar);
    }
    if (view === "threats") renderThreatReview();
    if (view === "record") revealRecordPreviewBack();
    if (view === "configure" && opts.restoreConfigureScroll) {
      restoreConfigureScrollPosition();
    } else {
      var restore = ui.viewFocus[view];
      if (restore && restore.focus && document.contains(restore)) {
        try { restore.focus({ preventScroll: true }); } catch (err) { restore.focus(); }
      }
    }
  }

  function closeDownloadMenu(restoreFocus) {
    var btn = $("#btn-download");
    var menu = $("#download-menu-list");
    ui.downloadOpen = false;
    if (menu) menu.hidden = true;
    if (btn) btn.setAttribute("aria-expanded", "false");
    if (restoreFocus && btn) btn.focus();
  }

  function openDownloadMenu(focusFirst) {
    var btn = $("#btn-download");
    var menu = $("#download-menu-list");
    ui.downloadOpen = true;
    if (menu) menu.hidden = false;
    if (btn) btn.setAttribute("aria-expanded", "true");
    if (focusFirst) {
      var first = menu && menu.querySelector("[role='menuitem']");
      if (first) first.focus();
    }
  }

  function downloadMenuItems() {
    var menu = $("#download-menu-list");
    return menu ? Array.prototype.slice.call(menu.querySelectorAll("[role='menuitem']")) : [];
  }

  function closeMobileSummary(opts) {
    opts = opts || {};
    ui.summaryOpen = false;
    var sheet = $("#mobile-summary-sheet");
    var btn = $("#btn-mobile-summary");
    if (sheet) sheet.hidden = true;
    if (btn) btn.setAttribute("aria-expanded", "false");
    var aside = $("aside.preview");
    var summary = $("#engagement-summary");
    if (aside && summary && summary.parentNode !== aside) aside.appendChild(summary);
    if (opts.restoreFocus && btn) btn.focus();
  }

  function openMobileSummary() {
    if (ui.view === "configure") {
      if (typeof ui.pendingSummaryOpenedScrollY === "number") {
        ui.summaryOpenedScrollY = ui.pendingSummaryOpenedScrollY;
        ui.pendingSummaryOpenedScrollY = null;
      } else if (typeof ui.summaryOpenedScrollY !== "number") {
        ui.summaryOpenedScrollY = window.scrollY;
      }
    }
    ui.summaryOpen = true;
    var sheet = $("#mobile-summary-sheet");
    var body = $("#mobile-summary-body");
    var summary = $("#engagement-summary");
    var btn = $("#btn-mobile-summary");
    if (body && summary) body.appendChild(summary);
    if (sheet) sheet.hidden = false;
    if (btn) btn.setAttribute("aria-expanded", "true");
    var closeBtn = $("#btn-mobile-summary-close");
    if (closeBtn) {
      try { closeBtn.focus({ preventScroll: true }); } catch (err) { closeBtn.focus(); }
    }
  }

  function syncMobileSummaryPlacement() {
    var bar = $("#mobile-summary-bar");
    if (bar) bar.hidden = window.innerWidth > 880;
    if (window.innerWidth > 880) closeMobileSummary();
  }

  function wireBlurReveal() {
    var map = {
      "f-org": "org",
      "f-vendor": "vendor",
      "f-intervention": "halt-authority",
      "f-inventory-ref": "inventory-id",
      "f-inventory-reviewed": "inventory-reviewed"
    };
    Object.keys(map).forEach(function (id) {
      var node = document.getElementById(id);
      if (!node || node.dataset.blurWired) return;
      node.dataset.blurWired = "true";
      node.addEventListener("blur", function () {
        markTouched(map[id]);
        applyRequiredAndMissingStates();
      });
    });
    document.querySelectorAll('input[name="override-tier"]').forEach(function (node) {
      if (node.dataset.blurWired) return;
      node.dataset.blurWired = "true";
      node.addEventListener("blur", function () {
        markTouched("override-tier");
        applyRequiredAndMissingStates();
      });
    });
    ["f-ownership-customer", "f-ownership-supplier"].forEach(function (id) {
      var node = document.getElementById(id);
      if (!node || node.dataset.blurWired) return;
      node.dataset.blurWired = "true";
      node.addEventListener("blur", function () {
        markTouched("l5-ownership");
        applyRequiredAndMissingStates();
      });
    });
    document.querySelectorAll("#layers input, #layers button").forEach(function (node) {
      if (node.dataset.blurWired) return;
      node.dataset.blurWired = "true";
      node.addEventListener("blur", function () {
        var card = node.closest("[data-layer-id]");
        if (!card) return;
        var layerId = card.getAttribute("data-layer-id");
        if (node.id && node.id.indexOf("-auth-ref") !== -1) markTouched(layerId + "-auth");
        else if (node.id && node.id.indexOf("-owner-other") !== -1) markTouched(layerId + "-owner-name");
        else markTouched(layerId + "-owner");
        applyRequiredAndMissingStates();
      });
    });
  }

  function captureMobileSummaryOpenScroll() {
    function capture(event) {
      if (ui.view !== "configure" || ui.summaryOpen) return;
      var node = event.target;
      if (!node || !node.closest) return;
      if (!node.closest("#btn-mobile-summary, #mobile-summary-bar")) return;
      if (event.type === "keydown" && event.key !== "Enter" && event.key !== " ") return;
      ui.pendingSummaryOpenedScrollY = window.scrollY;
    }
    document.addEventListener("pointerdown", capture, true);
    document.addEventListener("keydown", capture, true);
  }

  function captureConfigureScrollBeforeLeave() {
    document.addEventListener(
      "pointerdown",
      function (event) {
        if (ui.view !== "configure") return;
        var node = event.target;
        if (!node || !node.closest) return;
        var sel =
          "#tab-threats, #tab-record, #btn-preview-summary, #btn-review-threats-form, #btn-review-threats-summary";
        if (!node.closest(sel)) return;
        if (ui.summaryOpen && typeof ui.summaryOpenedScrollY === "number") {
          ui.pendingConfigureScrollY = ui.summaryOpenedScrollY;
        } else {
          ui.pendingConfigureScrollY = window.scrollY;
        }
      },
      true
    );
  }

  function wireUiChrome() {
    captureMobileSummaryOpenScroll();
    captureConfigureScrollBeforeLeave();
    loadUiSections();
    if (window.innerWidth <= 880) {
      var stored = false;
      try { stored = !!sessionStorage.getItem(UI_STORE_KEY); } catch (e) { stored = false; }
      if (!stored) {
        ui.sections = { 1: true, 2: false, 3: false, 4: false, 5: false, 6: false };
      }
    }
    ui.sections[3] = false;
    ui.sections[6] = false;
    applySectionOpenState();
    [1, 2, 3, 4, 5, 6].forEach(function (n) {
      var toggle = $("#section-" + n + "-toggle");
      if (!toggle) return;
      toggle.addEventListener("click", function () {
        ui.sections[n] = !ui.sections[n];
        applySectionOpenState();
        persistUiSections();
      });
    });
    ["tab-configure", "tab-threats", "tab-record"].forEach(function (id, idx) {
      var tab = document.getElementById(id);
      if (!tab) return;
      tab.addEventListener("click", function () {
        setView(["configure", "threats", "record"][idx], { push: true });
      });
      tab.addEventListener("keydown", function (event) {
        var tabs = [$("#tab-configure"), $("#tab-threats"), $("#tab-record")];
        var i = tabs.indexOf(tab);
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          event.preventDefault();
          var next = event.key === "ArrowRight" ? (i + 1) % 3 : (i + 2) % 3;
          tabs[next].focus();
          setView(["configure", "threats", "record"][next], { push: true });
        }
      });
    });
    var downloadBtn = $("#btn-download");
    if (downloadBtn) {
      downloadBtn.addEventListener("click", function () {
        if (ui.downloadOpen) closeDownloadMenu(true);
        else openDownloadMenu(false);
      });
      downloadBtn.addEventListener("keydown", function (event) {
        if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openDownloadMenu(true);
        }
      });
    }
    var menu = $("#download-menu-list");
    if (menu) {
      menu.addEventListener("keydown", function (event) {
        var items = downloadMenuItems();
        var i = items.indexOf(document.activeElement);
        if (event.key === "ArrowDown") {
          event.preventDefault();
          items[(i + 1) % items.length].focus();
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          items[(i - 1 + items.length) % items.length].focus();
        } else if (event.key === "Home") {
          event.preventDefault();
          items[0].focus();
        } else if (event.key === "End") {
          event.preventDefault();
          items[items.length - 1].focus();
        } else if (event.key === "Escape") {
          event.preventDefault();
          closeDownloadMenu(true);
        } else if (event.key === "Tab") {
          closeDownloadMenu(false);
        }
      });
    }
    document.addEventListener("click", function (event) {
      if (!ui.downloadOpen) return;
      var wrap = $(".download-menu");
      if (wrap && !wrap.contains(event.target)) closeDownloadMenu(false);
    });
    var backRecord = $("#btn-back-configure-record");
    if (backRecord) backRecord.addEventListener("click", backToConfigure);
    var backThreats = $("#btn-back-configure-threats");
    if (backThreats) backThreats.addEventListener("click", backToConfigure);
    var previewSummary = $("#btn-preview-summary");
    if (previewSummary) previewSummary.addEventListener("click", function () { setView("record", { push: true }); });
    var previewDownload = $("#btn-download-preview");
    if (previewDownload) previewDownload.addEventListener("click", function () {
      setView("configure", { push: true, keepScroll: true });
      openDownloadMenu(true);
      var btn = $("#btn-download");
      if (btn) scrollJumpControlIntoView(btn);
    });
    var printBtn = $("#btn-print-record");
    if (printBtn) printBtn.addEventListener("click", function () { window.print(); });
    function openThreats() {
      setView("threats", { push: true, keepScroll: true });
      revealThreatReviewHeading();
    }
    var reviewForm = $("#btn-review-threats-form");
    if (reviewForm) reviewForm.addEventListener("click", openThreats);
    var reviewSummary = $("#btn-review-threats-summary");
    if (reviewSummary) reviewSummary.addEventListener("click", openThreats);
    ["filter-layer", "filter-priority", "filter-coverage"].forEach(function (id) {
      var node = document.getElementById(id);
      if (!node) return;
      node.addEventListener("change", function () {
        ui.filters.layer = ($("#filter-layer") && $("#filter-layer").value) || "";
        ui.filters.priority = ($("#filter-priority") && $("#filter-priority").value) || "";
        ui.filters.coverage = ($("#filter-coverage") && $("#filter-coverage").value) || "";
        renderThreatReview();
      });
    });
    var mobileBtn = $("#btn-mobile-summary");
    if (mobileBtn) mobileBtn.addEventListener("click", function () {
      if (ui.summaryOpen) {
        closeMobileSummary();
        mobileBtn.focus();
      } else openMobileSummary();
    });
    var closeSheet = $("#btn-mobile-summary-close");
    if (closeSheet) closeSheet.addEventListener("click", function () {
      closeMobileSummary();
      if (mobileBtn) mobileBtn.focus();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && ui.summaryOpen) {
        closeMobileSummary();
        if (mobileBtn) mobileBtn.focus();
      }
    });
    window.addEventListener("popstate", function () {
      var view = HASH_VIEW[location.hash] || "configure";
      setView(view, { push: false, restoreConfigureScroll: view === "configure" });
      if (view === "configure") {
        var tabCfg = $("#tab-configure");
        if (tabCfg) {
          try { tabCfg.focus({ preventScroll: true }); } catch (err) { tabCfg.focus(); }
        }
      }
    });
    var startView = HASH_VIEW[location.hash] || "configure";
    if (!HASH_VIEW[location.hash] && location.hash && location.hash !== "#main") {
      startView = "configure";
    } else if (!location.hash) {
      history.replaceState({ view: "configure" }, "", "#configure");
    }
    setView(startView, { push: false, keepScroll: true });
    syncMobileSummaryPlacement();
    wireBlurReveal();
    document.addEventListener("focusin", function (event) {
      if (window.innerWidth > 880) return;
      var node = event.target;
      if (!node || !node.getBoundingClientRect) return;
      if (node.id === "sample-banner-title" || (node.closest && node.closest("#sample-banner"))) return;
      var bar = $("#mobile-summary-bar");
      if (!bar || bar.hidden) return;
      var rect = node.getBoundingClientRect();
      var barTop = bar.getBoundingClientRect().top;
      if (rect.bottom > barTop - 8) {
        instantScrollBy(rect.bottom - (barTop - 8));
      }
    });
  }

  function dc() { return window.SrfDeploymentContext; }

  function layerIds() {
    return (DATA.layers || []).map(function (layer) { return layer.id; });
  }

  function autonomyConflict() {
    if (state.autonomyConflict && state.autonomyConflict.length > 1) return true;
    var vals = [];
    ["autonomyLevel", "autonomy", "autonomy_level"].forEach(function (key) {
      if (state[key] && String(state[key]).trim()) vals.push(String(state[key]).trim());
    });
    if (vals.length < 2) return false;
    for (var i = 1; i < vals.length; i += 1) {
      if (vals[i] !== vals[0]) return true;
    }
    return false;
  }

  function loadRtStore() {
    return dc().loadRecordStore(dc().RT_RECORDS_KEY);
  }

  function openRtRaw() {
    try { return localStorage.getItem(STORE_KEY); } catch (e) { return null; }
  }

  var rtTabGuard = null;
  function ensureRtGuard() {
    var DC = dc();
    if (!DC) return null;
    if (!rtTabGuard) {
      rtTabGuard = DC.createTabGuard(loadRtStore(), openRtRaw());
      DC.attachStorageGuard(DC.RT_RECORDS_KEY, rtTabGuard, showRtStale);
    }
    return rtTabGuard;
  }

  function rtRecordsMoved() {
    var DC = dc();
    if (!DC) return false;
    var guard = ensureRtGuard();
    var store = loadRtStore();
    if (guard && guard.moved(store, openRtRaw())) {
      showRtStale();
      return true;
    }
    return false;
  }

  var SAVED_RECORD_STALE_MESSAGE =
    "This page is out of date because another tab changed the saved scoping record. Reload this page to see the latest saved record before you make further edits. The form on this tab was not changed.";

  function showRtStale() {
    var node = $("#dc-tab-status");
    if (!node) return;
    node.hidden = false;
    node.textContent = dc().STALE_TAB_MESSAGE;
  }

  function showRtStoreMessage(text) {
    var node = $("#dc-tab-status");
    if (!node) return;
    node.hidden = false;
    node.textContent = text || "";
  }

  function rtStoreWritable(store) {
    if (store && store.corrupt) {
      showRtStoreMessage(dc().STORE_DAMAGED_MESSAGE);
      return false;
    }
    return true;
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

  function hideRtStale() {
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
    var store = loadRtStore();
    if (store.corrupt) {
      showRtStoreMessage(DC.STORE_DAMAGED_MESSAGE);
      return;
    }
    var guard = ensureRtGuard();
    if (guard && guard.moved(store, openRtRaw())) showRtStale();
    DC.setWorkingBanner($("#working-record-banner"), !!store.workingFromTransfer);
    var sel = $("#local-record-select");
    if (sel) {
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
        if (store.activeId) sel.value = store.activeId;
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
    if (skipPreserveRt) {
      skipPreserveRt = false;
      return store.activeId || "(none)";
    }
    var guard = ensureRtGuard();
    var ids = Object.keys(store.items);
    var targetId = guard && guard.loadedActiveId();
    if (!targetId) targetId = DC.newId("RT", ids);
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
      record: persistableState()
    };
    return targetId;
  }

  function applyRtRecord(record) {
    state = normalizeState(assignAllowlistedState(record));
    save();
    var details = $("#asset-boundaries");
    if (details) delete details.dataset.assetInit;
    var warn = $("#asset-import-warning");
    if (warn) warn.hidden = true;
    rerenderAll();
  }

  function rtOmitted() {
    return [
      "org", "vendor", "testers", "window", "evidenceNotes", "authRef", "decision",
      "approver", "date", "review", "layers", "gaps", "modelOwnership",
      "deploymentCharacteristics", "providerEnforcedTermination", "interventionContact",
      "inventoryRef", "inventoryLastReviewed", "contractClauseRef",
      "includedExcludedThreats", "assets"
    ];
  }

  function openRtExport() {
    var DC = dc();
    var store = loadRtStore();
    var facts = {
      system: state.system,
      model: state.model,
      vertical: state.vertical,
      autonomy: state.autonomyLevel || state.autonomy,
      override: state.overrideTier
    };
    DC.renderExportPanel($("#context-export-panel"), {
      facts: facts,
      defaultModelUnconfirmed: state.model === "AI-SaaS" && !modelConfirmedThisSession,
      autonomyConflict: autonomyConflict(),
      omittedFields: rtOmitted(),
      sourceArtifactType: "srf-redteam-scope",
      sourceLocalRef: store.activeId || "rt-record",
      localNamespace: "local:rt-tool",
      oversightVersion: state.oversightLevelsVersion || "1.1",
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

  function commitRtTransfer(selected, envelope, live, extra) {
    var DC = dc();
    var store = loadRtStore();
    if (!rtStoreWritable(store)) {
      live.textContent = DC.STORE_DAMAGED_MESSAGE;
      return;
    }
    var guard = ensureRtGuard();
    if (guard && guard.moved(store, openRtRaw())) {
      live.textContent = DC.STALE_TAB_MESSAGE;
      showRtStale();
      return;
    }
    var preservedId = preserveActiveInto(store);
    if (!preservedId) {
      live.textContent = "Could not preserve the open record. No records were changed.";
      return;
    }
    var newId = DC.newId("RT", Object.keys(store.items));
    if (store.items[newId]) {
      live.textContent = "Could not assign a new record identifier. No records were changed.";
      return;
    }
    var next = DC.cleanRtRecord(selected, layerIds());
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
    next.assets = [];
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
      destination_tool: "srf-redteam-scope",
      new_record_id: newId,
      created_at: DC.nowRfc3339(),
      moved_facts: (extra && extra.movedFacts) || Object.keys(selected),
      omitted_fields: envelope.omitted_fields || [],
      result: "Created " + newId,
      remaining_actions: ["Name finding owners per layer", "Set engagement window and testers"]
    });
    var wrote = DC.atomicTransaction([
      { key: DC.RT_RECORDS_KEY, value: dc().serializeRecordStore(store) },
      { key: STORE_KEY, value: JSON.stringify(next) },
      { key: DC.REPORTS_KEY, value: DC.reportsPayload(reports) }
    ]);
    if (!wrote.ok) {
      live.textContent = wrote.error;
      return;
    }
    if (guard) guard.capture(store, openRtRaw());
    hideRtStale();
    ui.view = "configure";
    state = next;
    var panel = $("#context-preview-panel");
    panel.hidden = true;
    panel.textContent = "";
    var warn = $("#asset-import-warning");
    if (warn) warn.hidden = true;
    var details = $("#asset-boundaries");
    if (details) delete details.dataset.assetInit;
    rerenderAll();
  }

  function openRtPreview(file) {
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
        destinationTool: "srf-redteam-scope"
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
      var store = loadRtStore();
      var collision = DC.identityCollision(store, parsed.envelope.confirmed_facts.system, parsed.envelope.identity.context_id);
      if (!collision.hit && state.system && state.system === parsed.envelope.confirmed_facts.system) {
        collision = { hit: true, hits: [{ id: store.activeId || "(active)", context_id: "", local_namespace: "" }] };
      }
      DC.renderPreviewPanel(liveHost, {
        envelope: parsed.envelope,
        rows: DC.buildPreviewRows(parsed.envelope),
        identityCollision: collision.hit,
        localRef: store.activeId || "(active record)",
        onCreate: commitRtTransfer,
        onCancel: function () {
          var btn = $("#btn-preview-context");
          if (btn) btn.focus();
        }
      });
    };
    reader.readAsText(file);
  }

  function switchRtRecord(nextId) {
    var DC = dc();
    var store = loadRtStore();
    if (!rtStoreWritable(store)) return;
    var guard = ensureRtGuard();
    if (guard && guard.moved(store, openRtRaw())) {
      showRtStale();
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
      { key: DC.RT_RECORDS_KEY, value: dc().serializeRecordStore(store) },
      { key: STORE_KEY, value: JSON.stringify(rec) }
    ]);
    if (!wrote.ok) return;
    if (guard) guard.capture(store, openRtRaw());
    hideRtStale();
    applyRtRecord(rec);
  }

  function deleteRtRecord() {
    var DC = dc();
    var sel = $("#local-record-select");
    var id = sel && sel.value;
    var store = loadRtStore();
    if (!rtStoreWritable(store)) return;
    var guard = ensureRtGuard();
    if (guard && guard.moved(store, openRtRaw())) {
      showRtStale();
      return;
    }
    if (!id || !store.items[id]) return;
    DC.confirmAction({
      title: "Delete this local record",
      message: "Delete this local record from this device? The active form is kept if this is not the open record.",
      confirmLabel: "Delete record",
      onConfirm: function () {
        store = loadRtStore();
        if (guard && guard.moved(store, openRtRaw())) {
          showRtStale();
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
              { key: DC.RT_RECORDS_KEY, value: dc().serializeRecordStore(store) },
              { key: STORE_KEY, value: JSON.stringify(rec) }
            ]);
            if (guard) guard.capture(store, openRtRaw());
            hideRtStale();
            applyRtRecord(rec);
          } else {
            store.activeId = "";
            store.workingFromTransfer = false;
            var fresh = defaultState();
            DC.atomicTransaction([
              { key: DC.RT_RECORDS_KEY, value: dc().serializeRecordStore(store) },
              { key: STORE_KEY, value: JSON.stringify(fresh) }
            ]);
            if (guard) guard.capture(store, openRtRaw());
            hideRtStale();
            applyRtRecord(fresh);
          }
          return;
        }
        delete store.items[id];
        DC.atomicTransaction([{ key: DC.RT_RECORDS_KEY, value: dc().serializeRecordStore(store) }]);
        if (guard) guard.capture(store, openRtRaw());
        hideRtStale();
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
    if (down) down.addEventListener("click", openRtExport);
    if (prev) prev.addEventListener("click", function () { if (file) file.click(); });
    if (file) file.addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) openRtPreview(e.target.files[0]);
      e.target.value = "";
    });
    var sel = $("#local-record-select");
    if (sel) sel.addEventListener("change", function () { switchRtRecord(sel.value); });
    var del = $("#btn-delete-local-record");
    if (del) del.addEventListener("click", deleteRtRecord);
    refreshDeploymentUi();
  }

  /* ---------- lifecycle ---------- */
  function rerenderAll() {
    buildModelSelect();
    wireFields();
    renderModelDesc();
    renderLayers();
    renderRecord();
    wireBlurReveal();
    refreshDeploymentUi();
  }

  function wireButtons() {
    var summaryBtn = $("#rt-missing-summary-btn");
    if (summaryBtn) {
      summaryBtn.addEventListener("click", function () {
        revealAllMissing();
        applyRequiredAndMissingStates();
        renderMissingJumpList();
        if (ui.view !== "configure") setView("configure", { push: true });
        if (window.innerWidth <= 880 && !ui.summaryOpen) openMobileSummary();
        renderMissingJumpList();
        focusFirstMissingJump();
        stabilizeDesktopMissingJumpFocus();
      });
    }
    window.addEventListener("resize", function () {
      measureStickyOffset();
      syncMobileSummaryPlacement();
    });
    $("#btn-export").addEventListener("click", exportJSON);
    var previewExport = $("#btn-export-preview");
    if (previewExport) previewExport.addEventListener("click", exportJSON);
    $("#btn-pdf").addEventListener("click", function () { revealAllMissing(); applyRequiredAndMissingStates(); closeDownloadMenu(false); exportPDF(); });
    $("#btn-word").addEventListener("click", function () { revealAllMissing(); applyRequiredAndMissingStates(); closeDownloadMenu(false); exportWord(); });
    $("#btn-md").addEventListener("click", function () { revealAllMissing(); applyRequiredAndMissingStates(); closeDownloadMenu(false); exportMarkdown(); });
    $("#btn-csv").addEventListener("click", function () { revealAllMissing(); applyRequiredAndMissingStates(); closeDownloadMenu(false); exportCsv(); });
    $("#btn-import").addEventListener("click", function () { $("#file-import").click(); });
    $("#file-import").addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) importJSON(e.target.files[0]);
      e.target.value = "";
    });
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
      if (rtRecordsMoved()) return;
      dc().confirmAction({
        title: "Reset this record",
        message: "Clear this scoping record and start over?",
        confirmLabel: "Reset record",
        onConfirm: function () {
          if (rtRecordsMoved()) return;
          state = defaultState();
          ui.revealed = false;
          ui.touched = {};
          skipPreserveRt = true;
          save(true);
          var store = loadRtStore();
          if (rtStoreWritable(store)) {
            store.activeId = "";
            store.workingFromTransfer = false;
            dc().atomicTransaction([
              { key: dc().RT_RECORDS_KEY, value: dc().serializeRecordStore(store) },
              { key: STORE_KEY, value: JSON.stringify(persistableState()) }
            ]);
            var guard = ensureRtGuard();
            if (guard) guard.capture(store, openRtRaw());
          }
          var details = $("#asset-boundaries");
          if (details) delete details.dataset.assetInit;
          try { sessionStorage.removeItem(SAMPLE_STORE_KEY); } catch (e) { /* ignore */ }
          rerenderAll();
          renderSampleBanner();
        }
      });
    });
    var addBounds = $("#btn-add-asset-boundaries");
    if (addBounds) addBounds.addEventListener("click", function () {
      openAssetSubsection(true);
    });
    var addAsset = $("#btn-add-asset");
    if (addAsset) addAsset.addEventListener("click", addAssetRow);
    var replaceOrig = $("#btn-replace-original-assets");
    if (replaceOrig) replaceOrig.addEventListener("click", replaceOriginalAssetList);
    var gapsTo = $("#btn-gaps-to-assets");
    if (gapsTo) gapsTo.addEventListener("click", function () {
      openAssetSubsection(true);
    });
    function bindActivate(node, handler) {
      if (!node) return;
      node.addEventListener("click", handler);
      node.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handler(e);
        }
      });
    }
    bindActivate($("#btn-goto-asset-error"), function () {
      openAssetSubsection(true);
      var first = (state.assetIssues || []).filter(function (row) { return row.severity === "error" && row.assetId; })[0];
      if (first) goToAssetError(first.assetId, first.field);
    });
    wireDeploymentContext();
    var showOrig = $("#btn-show-original-assets");
    if (showOrig) showOrig.addEventListener("click", function () {
      var pre = $("#asset-original-json");
      if (pre) pre.hidden = !pre.hidden;
    });
    var dlOrig = $("#btn-download-original-assets");
    if (dlOrig) dlOrig.addEventListener("click", function () {
      var blob = new Blob([assetApi().jsonText(state.assetsOriginal)], { type: "application/json" });
      downloadBlob(blob, "original-asset-data.json");
    });
    wireUiChrome();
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
      captureFreshBaseline();
      wireButtons();
      wireSavedRecordStorage();
      renderSampleBanner();
      measureStickyOffset();
      syncMobileSummaryPlacement();
    }).catch(function () {
      $("#boot-error").hidden = false;
    });
  }

  window.SrfRedteamScopeTest = {
    recordHasEntries: function () { return recordHasEntries(); },
    persistedRecordHasEntries: function () { return persistedRecordHasEntries(); },
    persistableState: function () { return persistableState(); },
    freshBaseline: function () { return freshBaseline; },
    ensureGuard: function () { return ensureRtGuard(); },
    savedRecordStaleMessage: SAVED_RECORD_STALE_MESSAGE
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else { boot(); }
})();