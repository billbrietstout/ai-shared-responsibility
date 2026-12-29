/**
 * S84: convert old query-string tool state into #state= fragments and
 * strip every page query string before stylesheets or analytics run.
 * Typed search text stays in memory as window.__srfIncomingQ.
 * Apache-2.0
 */
(function (w) {
  "use strict";

  if (w.__srfUrlStateConverted) return;
  w.__srfUrlStateConverted = true;

  var MAX_FRAGMENT = 8192;
  var MAX_QUERY = 8192;
  var MAX_VALUE = 2048;
  var STATE_PREFIX = "#state=";

  var OPERATING_MODELS = [
    "AI-SaaS",
    "AI-PaaS",
    "Agent-PaaS",
    "IaaS",
    "Federated-Consortium",
    "Self-Managed"
  ];

  var FRAMEWORK_TABS = ["layers", "personas", "operating-models"];
  var FRAMEWORK_LAYERS = ["L1", "L2", "L3", "L4", "L5"];
  var PERSONA_FILTERS = ["vendor", "customer", "consultant", "user"];

  var ITEM_KEYS = [
    "type",
    "node",
    "risk",
    "control",
    "persona",
    "mode",
    "explore",
    "anchor"
  ];

  var NIST_DOC_KEYS = ["fn", "fam", "genai"];

  var MEMORY_Q_PAGES = {
    "/agentic-ai-security/": true,
    "/assess/whitepaper-assessment/": true,
    "/nist-ai-rmf/": true,
    "/framework/attack-inventory/": true,
    "/llm/test/": true
  };

  var PAGE_KEYS = {
    "/personas/": ["filter", "section"],
    "/operating-models/": ["model", "section"],
    "/agentic-ai-security/": ["scope", "evidence", "section"],
    "/assess/whitepaper-assessment/": ["scope", "evidence", "section"],
    "/nist-ai-rmf/": ["doc", "fn", "fam", "genai", "format", "section"],
    "/tools/relationship-map/": [
      "type",
      "node",
      "model",
      "layer",
      "controlset",
      "component",
      "stage",
      "tapestry",
      "view",
      "page",
      "risk",
      "control",
      "persona",
      "mode",
      "explore",
      "anchor",
      "section"
    ],
    "/framework/": ["model", "section"],
    "/llm/test/": ["format", "section"]
  };

  var lastHref = "";
  var convertFailed = false;

  function pageKey(pathname) {
    var p = String(pathname || "");
    if (p.length >= 11 && p.slice(-11) === "/index.html") {
      p = p.slice(0, -10);
    }
    if (p.length > 1 && p.slice(-1) !== "/") p += "/";
    if (!p) p = "/";
    return p;
  }

  function allowedKeysFor(pathname) {
    var key = pageKey(pathname || w.location.pathname);
    return PAGE_KEYS[key] || null;
  }

  function isMigrated(pathname) {
    return !!allowedKeysFor(pathname);
  }

  function isStateHash(hash) {
    return String(hash || "").indexOf(STATE_PREFIX) === 0;
  }

  function looksLikeStateId(hash) {
    var raw = String(hash || "");
    if (raw.charAt(0) === "#") raw = raw.slice(1);
    return raw.slice(0, 6).toLowerCase() === "state=";
  }

  function encodeValue(value) {
    return encodeURIComponent(String(value)).replace(/%3A/gi, ":").replace(/%2C/gi, ",");
  }

  function parsePairs(raw, allowed, present) {
    var out = new Map();
    if (!raw) return out;
    if (String(raw).length > MAX_FRAGMENT && present) return out;
    var parts = String(raw).split("&");
    var seen = Object.create(null);
    var i;
    for (i = 0; i < parts.length; i += 1) {
      var part = parts[i];
      if (!part) continue;
      var eq = part.indexOf("=");
      var kEnc = eq === -1 ? part : part.slice(0, eq);
      var vEnc = eq === -1 ? "" : part.slice(eq + 1);
      var key;
      var val;
      try {
        key = decodeURIComponent(kEnc);
        val = decodeURIComponent(vEnc.replace(/\+/g, " "));
      } catch (err) {
        continue;
      }
      if (Object.prototype.hasOwnProperty.call(seen, key)) continue;
      seen[key] = true;
      if (present) present[key] = true;
      if (!allowed || allowed.indexOf(key) === -1) continue;
      if (key === "q") continue;
      if (key === "graph") continue;
      if (!val) continue;
      if (val.length > MAX_VALUE) continue;
      out.set(key, val);
    }
    return out;
  }

  function mapToObject(map) {
    var obj = Object.create(null);
    if (!map) return obj;
    map.forEach(function (value, key) {
      obj[key] = value;
    });
    return obj;
  }

  function buildHash(values, allowed) {
    if (!allowed) allowed = allowedKeysFor();
    if (!allowed) return "";
    var pairs = [];
    var i;
    for (i = 0; i < allowed.length; i += 1) {
      var key = allowed[i];
      if (key === "q" || key === "graph") continue;
      if (!values || values[key] == null) continue;
      var val = String(values[key]);
      if (!val) continue;
      pairs.push(encodeValue(key) + "=" + encodeValue(val));
    }
    if (!pairs.length) return "";
    return STATE_PREFIX + pairs.join("&");
  }

  function mergeState(queryMap, stateMap, queryPresent, statePresent, pathname) {
    var allowed = allowedKeysFor(pathname) || [];
    var merged = new Map();
    var key;
    var i;

    queryMap.forEach(function (value, qKey) {
      merged.set(qKey, value);
    });

    if (pageKey(pathname) === "/tools/relationship-map/") {
      var stateHasItem = false;
      for (i = 0; i < ITEM_KEYS.length; i += 1) {
        if (statePresent && statePresent[ITEM_KEYS[i]]) {
          stateHasItem = true;
          break;
        }
      }
      if (stateHasItem) {
        for (i = 0; i < ITEM_KEYS.length; i += 1) {
          merged.delete(ITEM_KEYS[i]);
        }
      }
    }

    if (pageKey(pathname) === "/nist-ai-rmf/") {
      var stateDoc = stateMap.get("doc");
      var queryDoc = queryMap.get("doc");
      if (stateDoc && queryDoc && stateDoc !== queryDoc) {
        for (i = 0; i < NIST_DOC_KEYS.length; i += 1) {
          merged.delete(NIST_DOC_KEYS[i]);
        }
      }
    }

    stateMap.forEach(function (value, sKey) {
      merged.set(sKey, value);
    });

    if (statePresent) {
      for (key in statePresent) {
        if (!Object.prototype.hasOwnProperty.call(statePresent, key)) continue;
        if (allowed.indexOf(key) === -1) continue;
        if (!stateMap.has(key)) merged.delete(key);
      }
    }

    var page = pageKey(pathname);
    if ((page === "/operating-models/" || page === "/framework/") && merged.has("model")) {
      if (OPERATING_MODELS.indexOf(merged.get("model")) === -1) merged.delete("model");
    }
    if (page === "/personas/" && merged.has("filter")) {
      if (PERSONA_FILTERS.indexOf(merged.get("filter")) === -1) merged.delete("filter");
    }

    return merged;
  }

  function captureIncomingQ(searchParams) {
    if (!searchParams || !searchParams.has("q")) return;
    if (typeof w.__srfIncomingQ !== "string") {
      w.__srfIncomingQ = searchParams.get("q") || "";
    }
  }

  function convert() {
    var loc = w.location;
    var search = String(loc.search || "");
    var hash = String(loc.hash || "");
    var pathname = loc.pathname || "/";
    var allowed = allowedKeysFor(pathname);

    if (search.length > MAX_QUERY) search = "";
    var oversizedHash = hash.length > MAX_FRAGMENT;
    if (oversizedHash) hash = "";

    var params;
    try {
      params = new URLSearchParams(search);
    } catch (err) {
      params = new URLSearchParams();
    }
    captureIncomingQ(params);
    if (MEMORY_Q_PAGES[pageKey(pathname)] || params.has("q")) {
      if (typeof w.__srfIncomingQ !== "string" && params.has("q")) {
        w.__srfIncomingQ = params.get("q") || "";
      }
    }

    var nextHash = hash;
    if (allowed && !oversizedHash) {
      var queryRaw = search.charAt(0) === "?" ? search.slice(1) : search;
      var queryPresent = Object.create(null);
      var statePresent = Object.create(null);
      var queryMap = parsePairs(queryRaw, allowed, queryPresent);
      var stateMap = new Map();
      var plain = "";

      if (isStateHash(hash)) {
        stateMap = parsePairs(hash.slice(STATE_PREFIX.length), allowed, statePresent);
      } else if (hash && hash !== "#") {
        plain = hash.charAt(0) === "#" ? hash.slice(1) : hash;
      }

      if (pageKey(pathname) === "/operating-models/") {
        if (queryMap.has("model")) {
          plain = "";
        } else if (OPERATING_MODELS.indexOf(plain) !== -1 && !stateMap.has("model")) {
          queryMap.set("model", plain);
          plain = "";
        }
      }

      if (pageKey(pathname) === "/framework/") {
        if (queryMap.has("model") && !stateMap.has("section") && !plain) {
          stateMap.set("section", "operating-models");
          statePresent.section = true;
        }
        if (FRAMEWORK_TABS.indexOf(plain) !== -1 || FRAMEWORK_LAYERS.indexOf(plain) !== -1) {
          if (queryMap.size || stateMap.size) {
            if (!stateMap.has("section")) stateMap.set("section", plain);
            plain = "";
          }
        }
      }

      if (plain && !looksLikeStateId("#" + plain) && !stateMap.has("section")) {
        if (plain.length <= MAX_VALUE) stateMap.set("section", plain);
      }

      var merged = mergeState(queryMap, stateMap, queryPresent, statePresent, pathname);
      var values = mapToObject(merged);
      nextHash = buildHash(values, allowed);
    } else if (oversizedHash) {
      nextHash = "";
    }

    var next = pathname + (nextHash || "");
    var current = pathname + loc.search + loc.hash;
    if (next === current) {
      lastHref = loc.href;
      return;
    }
    try {
      w.history.replaceState(w.history.state, "", next);
    } catch (err) {
      convertFailed = true;
    }
    lastHref = loc.href;
  }

  function readState() {
    var hash = String(w.location.hash || "");
    var allowed = allowedKeysFor();
    if (!allowed || !isStateHash(hash)) return new Map();
    return parsePairs(hash.slice(STATE_PREFIX.length), allowed, null);
  }

  function paramsFromState() {
    var map = readState();
    var sp = new URLSearchParams();
    map.forEach(function (value, key) {
      sp.set(key, value);
    });
    return sp;
  }

  function writeState(values, opts) {
    opts = opts || {};
    var allowed = allowedKeysFor();
    if (!allowed) {
      try {
        w.history.replaceState(w.history.state, "", w.location.pathname + (w.location.hash || ""));
      } catch (err) {
        convertFailed = true;
      }
      return;
    }
    var current = mapToObject(readState());
    var key;
    if (opts.keepSection && current.section && (values == null || values.section == null)) {
      if (!values) values = {};
      values.section = current.section;
    }
    var nextHash = buildHash(values || {}, allowed);
    var next = w.location.pathname + nextHash;
    var now = w.location.pathname + w.location.search + w.location.hash;
    if (next === now) return;
    try {
      if (opts.history === "push") w.history.pushState(opts.state || w.history.state, "", next);
      else w.history.replaceState(opts.state || w.history.state, "", next);
    } catch (err) {
      convertFailed = true;
    }
    lastHref = w.location.href;
  }

  function scrollToSection(id, moveFocus) {
    if (!id) return;
    var el = document.getElementById(id);
    if (!el) return;
    if (moveFocus) {
      if (!el.hasAttribute("tabindex") && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
        el.setAttribute("tabindex", "-1");
      }
      try { el.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    }
    try {
      el.scrollIntoView({ block: "start" });
    } catch (err2) {
      /* ignore */
    }
  }

  function bindSectionLinks() {
    if (!isMigrated()) return;
    document.addEventListener("click", function (event) {
      if (event.defaultPrevented) return;
      if (event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      var target = event.target;
      var link = target && target.closest ? target.closest("a[href]") : null;
      if (!link) return;
      var href = link.getAttribute("href") || "";
      if (href.charAt(0) !== "#" || href === "#") return;
      if (isStateHash(href)) return;
      var hash = w.location.hash || "";
      var modelFrag = OPERATING_MODELS.indexOf(hash.replace(/^#/, "")) !== -1;
      if (!isStateHash(hash) && !modelFrag) return;
      event.preventDefault();
      var section = href.slice(1);
      var values = mapToObject(readState());
      if (modelFrag && !values.model) values.model = hash.replace(/^#/, "");
      values.section = section;
      writeState(values, { history: "push" });
      scrollToSection(section, true);
    }, true);
  }

  function onNav() {
    if (w.location.href === lastHref) return;
    lastHref = w.location.href;
    try {
      w.dispatchEvent(new Event("srfurlstate"));
    } catch (err) {
      /* ignore */
    }
  }

  convert();
  w.__srfQueryQStripped = true;
  w.__srfUrlConvertFailed = convertFailed;

  function waitForSection(id, attempts) {
    if (!id) return;
    var el = document.getElementById(id);
    if (el) {
      scrollToSection(id, false);
      return;
    }
    if (attempts <= 0) return;
    setTimeout(function () {
      waitForSection(id, attempts - 1);
    }, 50);
  }

  function scrollInitialSection() {
    var section = readState().get("section");
    if (section) waitForSection(section, 40);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      bindSectionLinks();
      scrollInitialSection();
    });
  } else {
    bindSectionLinks();
    scrollInitialSection();
  }
  w.addEventListener("popstate", onNav);
  w.addEventListener("hashchange", onNav);

  w.SrfUrlState = {
    MAX_FRAGMENT: MAX_FRAGMENT,
    MAX_QUERY: MAX_QUERY,
    MAX_VALUE: MAX_VALUE,
    pageKey: pageKey,
    allowedKeys: allowedKeysFor,
    isStateHash: isStateHash,
    read: readState,
    params: paramsFromState,
    write: writeState,
    buildHash: function (values) { return buildHash(values || {}, allowedKeysFor()); },
    convertFailed: function () { return convertFailed; },
    incomingQ: function () {
      return typeof w.__srfIncomingQ === "string" ? w.__srfIncomingQ : "";
    }
  };
})(window);
