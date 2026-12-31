/*
 * S76: show a scroll hint only above table wrappers that overflow.
 * This script only measures layout. It stores nothing and sends nothing.
 */
(function () {
  "use strict";

  function hintFor(wrapper) {
    var hintId = wrapper.getAttribute("aria-describedby");
    if (hintId) {
      var byId = document.getElementById(hintId);
      if (byId) return byId;
    }
    var prev = wrapper.previousElementSibling;
    while (prev && !(prev.classList && prev.classList.contains("s70-scroll-hint"))) {
      prev = prev.previousElementSibling;
    }
    return prev;
  }

  function updateHint(wrapper) {
    if (!wrapper) return;
    var hint = hintFor(wrapper);
    if (!hint) return;
    hint.hidden = wrapper.scrollWidth <= wrapper.clientWidth + 1;
  }

  function updateAllHints() {
    var wrappers = document.querySelectorAll(".s70-scroll");
    for (var i = 0; i < wrappers.length; i += 1) {
      updateHint(wrappers[i]);
    }
  }

  updateAllHints();

  window.addEventListener("resize", updateAllHints);

  if (typeof ResizeObserver !== "undefined") {
    var resizeObserver = new ResizeObserver(function (entries) {
      entries.forEach(function (entry) {
        var target = entry.target;
        var wrapper = target.classList && target.classList.contains("s70-scroll")
          ? target
          : target.closest(".s70-scroll");
        updateHint(wrapper);
      });
    });
    var watched = document.querySelectorAll(".s70-scroll");
    for (var w = 0; w < watched.length; w += 1) {
      resizeObserver.observe(watched[w]);
      var table = watched[w].querySelector("table");
      if (table) resizeObserver.observe(table);
    }
  }

  document.addEventListener("toggle", updateAllHints, true);
})();
