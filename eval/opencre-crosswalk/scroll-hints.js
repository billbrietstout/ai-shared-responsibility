/*
 * S76: show a scroll hint only above table wrappers that overflow.
 * S106: open a collapsed details group when the URL hash or an in-page
 * link targets that group or an element inside it.
 * This script only measures layout and opens details. It stores nothing
 * and sends nothing.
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

  function openDetailsForTarget(target) {
    if (!target) return;
    var node = target;
    while (node) {
      if (node.tagName && node.tagName.toLowerCase() === "details") {
        node.open = true;
      }
      node = node.parentElement;
    }
  }

  function targetFromHash(hash) {
    if (!hash || hash.charAt(0) !== "#") return null;
    var raw = hash.slice(1);
    if (!raw) return null;
    var id;
    try {
      id = decodeURIComponent(raw);
    } catch (err) {
      id = raw;
    }
    if (!id) return null;
    return document.getElementById(id);
  }

  function revealHashTarget() {
    var target = targetFromHash(location.hash);
    if (!target) return;
    openDetailsForTarget(target);
    updateAllHints();
    function scroll() {
      if (typeof target.scrollIntoView === "function") {
        target.scrollIntoView();
      }
    }
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(function () {
        requestAnimationFrame(scroll);
      });
    } else {
      setTimeout(scroll, 0);
    }
  }

  revealHashTarget();
  window.addEventListener("hashchange", revealHashTarget);
  window.addEventListener("pageshow", revealHashTarget);

  document.addEventListener("click", function (event) {
    var link = event.target.closest("a[href]");
    if (!link) return;
    var href = link.getAttribute("href");
    if (!href || href.charAt(0) !== "#") return;
    var target = targetFromHash(href);
    if (!target) return;
    openDetailsForTarget(target);
    updateAllHints();
  }, true);
})();
