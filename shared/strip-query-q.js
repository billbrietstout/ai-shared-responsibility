/**
 * S71: capture incoming ?q= then drop it from the address bar.
 * Runs as a blocking head script so GoatCounter sees location.search
 * after q is gone. Typed text is not stored. No cookies.
 * Apache-2.0
 */
(function (w) {
  "use strict";
  if (w.__srfQueryQStripped) return;
  w.__srfQueryQStripped = true;
  try {
    var params = new URLSearchParams(w.location.search);
    if (!params.has("q")) return;
    w.__srfIncomingQ = params.get("q") || "";
    params.delete("q");
    var qs = params.toString();
    var next = w.location.pathname + (qs ? "?" + qs : "") + w.location.hash;
    w.history.replaceState(null, "", next);
  } catch (err) {
    /* Keep the page usable if history is unavailable. */
  }
})(window);
