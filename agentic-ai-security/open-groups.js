/**
 * Open collapsed groups when a fragment or #state section targets
 * content inside them. Also open Source Documents when scope or
 * evidence is not the default, so the all-papers list is visible.
 * Runs after url-state.js has converted the address. Classic script.
 */
(function () {
  "use strict";

  var DEFAULT_SCOPE = "cited";
  var DEFAULT_EVIDENCE = "all";
  var STATE_PREFIX = "#state=";

  function readState() {
    if (window.SrfUrlState && typeof window.SrfUrlState.read === "function") {
      return window.SrfUrlState.read();
    }
    return new Map();
  }

  function sectionFromStateHash(hash) {
    var raw = String(hash || "");
    if (raw.indexOf(STATE_PREFIX) !== 0) return "";
    var parts = raw.slice(STATE_PREFIX.length).split("&");
    var i;
    for (i = 0; i < parts.length; i += 1) {
      var part = parts[i];
      var eq = part.indexOf("=");
      var key = eq === -1 ? part : part.slice(0, eq);
      var val = eq === -1 ? "" : part.slice(eq + 1);
      try {
        key = decodeURIComponent(key);
        val = decodeURIComponent(val.replace(/\+/g, " "));
      } catch (err) {
        continue;
      }
      if (key === "section" && val) return val;
    }
    return "";
  }

  function targetId() {
    var state = readState();
    var section = state.get("section");
    if (section) return section;
    var hash = String(window.location.hash || "");
    if (!hash || hash === "#") return "";
    if (hash.indexOf(STATE_PREFIX) === 0) {
      return sectionFromStateHash(hash);
    }
    return hash.charAt(0) === "#" ? hash.slice(1) : hash;
  }

  function openAncestors(el) {
    var node = el;
    while (node && node !== document.documentElement) {
      if (node.tagName === "DETAILS" && !node.open) {
        node.open = true;
      }
      node = node.parentElement;
    }
  }

  function selectedValue(name, fallback) {
    var input = document.querySelector('input[name="' + name + '"]:checked');
    return input && input.value ? input.value : fallback;
  }

  function isNonDefault(name, stateKey, defaultValue, state) {
    var radio = selectedValue(name, "");
    var fromState = state.get(stateKey) || "";
    if (radio && radio !== defaultValue) return true;
    if (fromState && fromState !== defaultValue) return true;
    return false;
  }

  function openForAddress() {
    var id = targetId();
    if (id) {
      var el = document.getElementById(id);
      if (el) openAncestors(el);
    }
    var state = readState();
    if (
      isNonDefault("inventory-scope", "scope", DEFAULT_SCOPE, state) ||
      isNonDefault("inventory-evidence", "evidence", DEFAULT_EVIDENCE, state)
    ) {
      var sources = document.getElementById("sources");
      if (sources) openAncestors(sources);
    }
  }

  function onFragmentClick(event) {
    if (event.defaultPrevented) return;
    if (event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var target = event.target;
    var link = target && target.closest ? target.closest("a[href]") : null;
    if (!link) return;
    var href = link.getAttribute("href") || "";
    if (href.charAt(0) !== "#" || href === "#") return;
    if (href.indexOf(STATE_PREFIX) === 0) return;
    var el = document.getElementById(href.slice(1));
    if (el) openAncestors(el);
  }

  function onInventoryChange(event) {
    var t = event.target;
    if (!t || !t.name) return;
    if (t.name === "inventory-scope" || t.name === "inventory-evidence") {
      openForAddress();
    }
  }

  openForAddress();
  document.addEventListener("click", onFragmentClick, true);
  document.addEventListener("change", onInventoryChange);
  window.addEventListener("hashchange", openForAddress);
  window.addEventListener("popstate", openForAddress);
  window.addEventListener("srfurlstate", openForAddress);
})();
