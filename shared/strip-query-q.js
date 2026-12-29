/**
 * Deprecated S71 helper. S84 conversion lives in /shared/url-state.js.
 * Kept so a cached page that still loads this file still drops the query string
 * and captures typed search text in memory. No cookies.
 * Apache-2.0
 */
(function (w) {
  "use strict";
  if (w.__srfUrlStateConverted || w.__srfQueryQStripped) return;
  w.__srfQueryQStripped = true;
  try {
    var params = new URLSearchParams(w.location.search);
    if (params.has("q")) w.__srfIncomingQ = params.get("q") || "";
    w.history.replaceState(w.history.state, "", w.location.pathname + w.location.hash);
  } catch (err) {
    /* Keep the page usable if history is unavailable. */
  }
})(window);
