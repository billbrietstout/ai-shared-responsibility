/**
 * AISharedResponsibility.com - GoatCounter pageview beacon
 *
 * Serves a reviewed local copy of GoatCounter count.js. Every count sends
 * only the bare page path, an origin-only referrer, and the remaining
 * aggregate fields. Query strings, fragments, and visitor selections are
 * never sent. If sanitizing fails, nothing is sent.
 *
 * Never load this file on /llm/test/ or /eval/opencre-crosswalk/.
 * Site code: aisharedresponsibility
 * Apache-2.0
 */
(function () {
  "use strict";

  if (window.__srfGoatCounterLoaded) return;
  window.__srfGoatCounterLoaded = true;

  var ENDPOINT = "https://aisharedresponsibility.goatcounter.com/count";
  var LOCAL_SCRIPT = "/shared/vendor/goatcounter-count.js";
  var REVIEWED_SHA256 =
    "792b7abd26c1fb6ae62906833e09a301251e2641816e69e4f95aba518f3fe3f0";

  var hooks = window.__srfAnalyticsHooks || {};
  window.__srfAnalyticsHooks = hooks;

  function hookFail(name) {
    return !!(hooks && hooks["fail_" + name]);
  }

  function originOnly(url) {
    if (!url) return "";
    try {
      var parsed = new URL(url, window.location.href);
      return parsed.protocol + "//" + parsed.host;
    } catch (err) {
      return "";
    }
  }

  function barePath() {
    var path = String(window.location.pathname || "/");
    if (!path) path = "/";
    if (path.indexOf("?") !== -1) path = path.split("?")[0];
    if (path.indexOf("#") !== -1) path = path.split("#")[0];
    return path || "/";
  }

  function isGoatUrl(url) {
    try {
      var parsed = new URL(String(url), window.location.href);
      var host = parsed.hostname || "";
      return (
        host === "goatcounter.com" ||
        host.slice(-15) === ".goatcounter.com" ||
        host === "gc.zgo.at" ||
        host.slice(-7) === ".zgo.at"
      );
    } catch (err) {
      return false;
    }
  }

  function sanitizedFields(vars) {
    vars = vars || {};
    if (hookFail("fields")) return null;
    var path = barePath();
    if (hookFail("path") || !path || path.indexOf("?") !== -1) return null;
    var referrer = "";
    try {
      referrer = originOnly(document.referrer || "");
    } catch (err) {
      referrer = "";
    }
    if (hookFail("referrer")) return null;
    if (referrer && referrer.indexOf("?") !== -1) return null;
    var title = "";
    try {
      title = String(document.title || "");
    } catch (err2) {
      title = "";
    }
    var screenW = 0;
    try {
      screenW = window.screen && window.screen.width ? window.screen.width : 0;
    } catch (err3) {
      screenW = 0;
    }
    return {
      p: path,
      r: referrer,
      t: title,
      e: !!(vars.event),
      s: screenW,
      b: navigator.webdriver ? 153 : 0
    };
  }

  function encodeFields(data) {
    var parts = [];
    var keys = ["p", "r", "t", "e", "s", "b", "rnd"];
    var i;
    for (i = 0; i < keys.length; i += 1) {
      var key = keys[i];
      if (!Object.prototype.hasOwnProperty.call(data, key)) continue;
      var val = data[key];
      if (val === "" || val === null || val === undefined || val === false) continue;
      parts.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(val)));
    }
    return parts.length ? "?" + parts.join("&") : "";
  }

  function isCleanCountUrl(url) {
    if (hookFail("url")) return false;
    var parsed;
    try {
      parsed = new URL(String(url), window.location.href);
    } catch (err) {
      return false;
    }
    if (!isGoatUrl(parsed.href)) return false;
    if (parsed.hash) return false;
    var q = parsed.searchParams;
    if (q.has("q")) return false;
    var pathField = q.get("p") || "";
    if (pathField.indexOf("?") !== -1 || pathField.indexOf("#") !== -1) return false;
    var refField = q.get("r") || "";
    if (refField && refField !== originOnly(refField)) return false;
    var i;
    var names = [];
    q.forEach(function (_value, key) {
      names.push(key);
    });
    for (i = 0; i < names.length; i += 1) {
      if ("p r t e s b rnd ns".split(" ").indexOf(names[i]) === -1) return false;
    }
    return true;
  }

  function wrapTransport() {
    var nav = navigator;
    if (nav && typeof nav.sendBeacon === "function") {
      var origBeacon = nav.sendBeacon.bind(nav);
      nav.sendBeacon = function (url, data) {
        if (isGoatUrl(url)) {
          if (!isCleanCountUrl(url) || hookFail("beacon")) return true;
        }
        try {
          return origBeacon(url, data);
        } catch (err) {
          return false;
        }
      };
    }
    var proto = window.HTMLImageElement && window.HTMLImageElement.prototype;
    if (proto) {
      var desc = Object.getOwnPropertyDescriptor(proto, "src");
      if (desc && desc.set) {
        Object.defineProperty(proto, "src", {
          configurable: true,
          enumerable: true,
          get: function () { return desc.get.call(this); },
          set: function (value) {
            var url = String(value || "");
            if (isGoatUrl(url) && (!isCleanCountUrl(url) || hookFail("image"))) return;
            desc.set.call(this, value);
          }
        });
      }
    }
  }

  function installCount() {
    var gc = window.goatcounter || {};
    window.goatcounter = gc;

    gc.get_data = function (vars) {
      var data = sanitizedFields(vars);
      if (!data) return { p: null };
      try {
        data.rnd = Math.random().toString(36).substr(2, 5);
      } catch (err) {
        return { p: null };
      }
      return data;
    };

    gc.url = function (vars) {
      if (hookFail("build")) return;
      var data = gc.get_data(vars || {});
      if (!data || data.p === null) return;
      var encoded = encodeFields(data);
      if (!encoded) return;
      var url = ENDPOINT + encoded;
      if (!isCleanCountUrl(url)) return;
      return url;
    };

    var origFilter = gc.filter;
    gc.count = function (vars) {
      if (hookFail("count")) return;
      try {
        if (typeof origFilter === "function") {
          var reason = origFilter.call(gc);
          if (reason) return;
        }
        var url = gc.url(vars);
        if (!url) return;
        if (!navigator || !navigator.sendBeacon || !navigator.sendBeacon(url)) {
          if (hookFail("image")) return;
          if (!isCleanCountUrl(url)) return;
          var img = document.createElement("img");
          img.src = url;
          img.alt = "";
          img.setAttribute("aria-hidden", "true");
          img.width = 1;
          img.height = 1;
          img.loading = "eager";
          if (document.body) document.body.appendChild(img);
        }
      } catch (err) {
        return;
      }
    };
  }

  wrapTransport();
  window.goatcounter = window.goatcounter || {};
  window.goatcounter.no_onload = true;
  window.goatcounter.endpoint = ENDPOINT;

  var script = document.createElement("script");
  script.async = true;
  script.dataset.goatcounter = ENDPOINT;
  script.src = LOCAL_SCRIPT;
  script.onload = function () {
    try {
      if (hookFail("script")) return;
      installCount();
      if (window.goatcounter && typeof window.goatcounter.count === "function") {
        window.goatcounter.count();
      }
    } catch (err) {
      return;
    }
  };
  script.onerror = function () {
    return;
  };
  document.head.appendChild(script);

  window.__srfGoatCounterReviewedSha256 = REVIEWED_SHA256;
})();
