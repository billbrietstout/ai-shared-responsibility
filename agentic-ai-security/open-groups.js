/**
 * Open collapsed groups when a fragment or #state section targets
 * content inside them. Also open Source Documents when scope or
 * evidence is not the default, so the all-papers list is visible.
 * Citation links that would be hidden (for example in the all-papers
 * view) reveal only the cited row, then scroll it below the sticky
 * navigation and move focus to it. When the cited row is already in
 * the current list, the list stays as it was. Runs after url-state.js
 * has converted the address. Classic script.
 */
(function () {
  "use strict";

  var DEFAULT_SCOPE = "cited";
  var DEFAULT_EVIDENCE = "all";
  var STATE_PREFIX = "#state=";
  var NOTE_ID = "src-cite-note";
  var NOTE_TEXT =
    "Showing the cited source. Your selected list is unchanged below.";
  var fromPop = false;
  var initialCiteScroll = true;
  var originCiteLink = null;
  var originScrollY = 0;
  var didReveal = false;
  var scrollGen = 0;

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

  function isCiteRow(el) {
    return !!(
      el &&
      el.tagName === "TR" &&
      el.id &&
      el.id.indexOf("src-") === 0
    );
  }

  function prefersReducedMotion() {
    return !!(
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function stickyNavBottom() {
    var nav =
      document.querySelector("site-nav .nav") ||
      document.querySelector(".nav") ||
      document.querySelector("site-nav");
    if (!nav) return 0;
    var style = window.getComputedStyle(nav);
    if (style.position !== "sticky" && style.position !== "fixed") return 0;
    return nav.getBoundingClientRect().bottom;
  }

  function scrollAnchor(row) {
    var citedBox = document.getElementById("cited-sources");
    if (citedBox && citedBox.contains(row)) {
      var note = document.getElementById(NOTE_ID);
      if (note && !note.hidden && citedBox.contains(note)) return note;
    }
    return row;
  }

  function scrollBelowNav(el) {
    if (!el) return;
    var navBottom = stickyNavBottom();
    var gap = 8;
    var rect = el.getBoundingClientRect();
    var delta = rect.top - navBottom - gap;
    if (Math.abs(delta) < 1) return;
    try {
      window.scrollBy({
        top: delta,
        left: 0,
        behavior: prefersReducedMotion() ? "auto" : "smooth"
      });
    } catch (err) {
      window.scrollBy(0, delta);
    }
  }

  function scheduleScroll(el) {
    var gen = (scrollGen += 1);
    function run() {
      if (gen !== scrollGen) return;
      scrollBelowNav(scrollAnchor(el));
    }
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(run);
    });
  }

  function rowLabel(row) {
    var num = "";
    var idEl = row.querySelector(".ag-src__id");
    if (idEl) num = (idEl.textContent || "").replace(/\s+/g, " ").trim();
    var title = "";
    var link = row.querySelector("td a");
    if (link) title = (link.textContent || "").replace(/\s+/g, " ").trim();
    if (!title) {
      var cells = row.querySelectorAll("td");
      if (cells.length) {
        title = (cells[0].textContent || "").replace(/\s+/g, " ").trim();
      }
    }
    return (num + " " + title).replace(/\s+/g, " ").trim();
  }

  function rowNeedsReveal(row) {
    var citedBox = document.getElementById("cited-sources");
    if (!citedBox || !citedBox.contains(row)) return false;
    var scope = selectedValue("inventory-scope", DEFAULT_SCOPE);
    if (scope !== DEFAULT_SCOPE) return true;
    var find = document.getElementById("inventory-find");
    var query = find ? find.value.trim().toLowerCase() : "";
    if (query && row.textContent.toLowerCase().indexOf(query) === -1) {
      return true;
    }
    return false;
  }

  function clearHighlights() {
    document.querySelectorAll(".src-cite-highlight").forEach(function (el) {
      el.classList.remove("src-cite-highlight");
    });
  }

  function clearDescribedBy() {
    document.querySelectorAll('tr[aria-describedby="' + NOTE_ID + '"]').forEach(
      function (el) {
        el.removeAttribute("aria-describedby");
      }
    );
  }

  function ensureNote(box, row) {
    var note = box.querySelector(".src-cite-note") || document.getElementById(NOTE_ID);
    if (!note) {
      note = document.createElement("p");
      note.className = "src-cite-note";
      note.setAttribute("role", "note");
      note.textContent = NOTE_TEXT;
    }
    note.id = NOTE_ID;
    note.hidden = false;
    var wrap = row.closest ? row.closest(".table-scroll") : null;
    var host = wrap && wrap.parentNode ? wrap.parentNode : box;
    var before = wrap || box.firstChild;
    if (note.parentNode !== host || (before && note.nextElementSibling !== wrap)) {
      host.insertBefore(note, before);
    }
    return note;
  }

  function hideEmptyCiteGroups(box) {
    var child = box.firstElementChild;
    while (child) {
      var next = child.nextElementSibling;
      if (child.classList && child.classList.contains("src-cite-note")) {
        child = next;
        continue;
      }
      if (child.classList && child.classList.contains("table-scroll")) {
        var visible = child.querySelector("tbody tr:not([hidden])");
        if (visible) {
          child.hidden = false;
          child.removeAttribute("data-cite-reveal-hidden");
        } else {
          child.hidden = true;
          child.setAttribute("data-cite-reveal-hidden", "");
        }
      } else if (child.tagName === "P") {
        var tableWrap = child.nextElementSibling;
        var keep = false;
        if (
          tableWrap &&
          tableWrap.classList &&
          tableWrap.classList.contains("table-scroll")
        ) {
          keep = !!tableWrap.querySelector("tbody tr:not([hidden])");
        }
        if (keep) {
          child.hidden = false;
          child.removeAttribute("data-cite-reveal-hidden");
        } else {
          child.hidden = true;
          child.setAttribute("data-cite-reveal-hidden", "");
        }
      }
      child = next;
    }
  }

  function restoreCitedBox() {
    var citedBox = document.getElementById("cited-sources");
    if (!citedBox) return;
    clearDescribedBy();
    var note = citedBox.querySelector(".src-cite-note") || document.getElementById(NOTE_ID);
    if (note && note.parentNode) note.parentNode.removeChild(note);
    citedBox.querySelectorAll("[data-cite-reveal-hidden]").forEach(function (el) {
      el.removeAttribute("hidden");
      el.removeAttribute("data-cite-reveal-hidden");
    });
    var find = document.getElementById("inventory-find");
    var query = find ? find.value.trim().toLowerCase() : "";
    citedBox.querySelectorAll("tbody tr").forEach(function (row) {
      var hit = !query || row.textContent.toLowerCase().indexOf(query) !== -1;
      row.hidden = !hit;
    });
    var scope = selectedValue("inventory-scope", DEFAULT_SCOPE);
    if (scope !== DEFAULT_SCOPE) {
      citedBox.hidden = true;
      return;
    }
    citedBox.hidden = false;
  }

  function focusRow(row, describedBy) {
    if (!row.hasAttribute("tabindex")) {
      row.setAttribute("tabindex", "-1");
    }
    var name = rowLabel(row);
    if (name) row.setAttribute("aria-label", name);
    if (describedBy) row.setAttribute("aria-describedby", describedBy);
    else row.removeAttribute("aria-describedby");
    row.classList.add("src-cite-highlight");
    try {
      row.focus({ preventScroll: true });
    } catch (err) {
      try {
        row.focus();
      } catch (err2) {
        /* ignore */
      }
    }
  }

  function nameRow(row, describedBy) {
    if (!row.hasAttribute("tabindex")) {
      row.setAttribute("tabindex", "-1");
    }
    var name = rowLabel(row);
    if (name) row.setAttribute("aria-label", name);
    if (describedBy) row.setAttribute("aria-describedby", describedBy);
    else row.removeAttribute("aria-describedby");
  }

  function revealCitedRow(row, opts) {
    opts = opts || {};
    openAncestors(row);
    clearHighlights();
    clearDescribedBy();
    var citedBox = document.getElementById("cited-sources");
    var needsReveal = rowNeedsReveal(row);
    if (citedBox && citedBox.contains(row) && needsReveal) {
      citedBox.hidden = false;
      citedBox.querySelectorAll("tbody tr").forEach(function (tr) {
        tr.hidden = tr !== row;
      });
      hideEmptyCiteGroups(citedBox);
      ensureNote(citedBox, row);
      didReveal = true;
    } else {
      restoreCitedBox();
      didReveal = false;
    }
    row.hidden = false;
    row.classList.add("src-cite-highlight");
    if (opts.focus) focusRow(row, needsReveal ? NOTE_ID : "");
    else nameRow(row, needsReveal ? NOTE_ID : "");
    if (opts.scroll) scheduleScroll(row);
  }

  function applyCite(opts) {
    var id = targetId();
    var el = id ? document.getElementById(id) : null;
    if (el && isCiteRow(el)) {
      revealCitedRow(el, opts);
      return;
    }
    clearHighlights();
    restoreCitedBox();
    didReveal = false;
  }

  function rememberOrigin(link) {
    originCiteLink = link;
    originScrollY = window.scrollY || window.pageYOffset || 0;
  }

  function restoreOriginFocus() {
    var link = originCiteLink;
    var y = originScrollY;
    originCiteLink = null;
    if (!link || !document.contains(link)) return;
    scrollGen += 1;
    function place() {
      try {
        window.scrollTo(0, y);
      } catch (err) {
        /* ignore */
      }
      if (!document.contains(link)) return;
      try {
        link.focus({ preventScroll: true });
      } catch (err2) {
        try {
          link.focus();
        } catch (err3) {
          /* ignore */
        }
      }
    }
    place();
    window.requestAnimationFrame(function () {
      place();
      window.requestAnimationFrame(place);
    });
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
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    var target = event.target;
    var link = target && target.closest ? target.closest("a[href]") : null;
    if (!link) return;
    var href = link.getAttribute("href") || "";
    if (href.charAt(0) !== "#" || href === "#") return;
    if (href.indexOf(STATE_PREFIX) === 0) return;
    var el = document.getElementById(href.slice(1));
    if (!el) return;
    openAncestors(el);
    if (isCiteRow(el)) {
      rememberOrigin(link);
      revealCitedRow(el, { focus: true, scroll: true });
    }
  }

  function onInventoryChange(event) {
    var t = event.target;
    if (!t || !t.name) return;
    if (t.name === "inventory-scope" || t.name === "inventory-evidence") {
      openForAddress();
    }
  }

  function onInventoryRender() {
    openForAddress();
    applyCite({
      focus: false,
      scroll: initialCiteScroll && isCiteRow(document.getElementById(targetId()))
    });
    if (isCiteRow(document.getElementById(targetId()))) {
      initialCiteScroll = false;
    }
  }

  function onHashChange() {
    var popped = fromPop;
    openForAddress();
    applyCite({ focus: !popped, scroll: !popped });
    fromPop = false;
  }

  function onPopState() {
    fromPop = true;
    openForAddress();
    var id = targetId();
    var el = id ? document.getElementById(id) : null;
    var stillCite = el && isCiteRow(el);
    var scope = selectedValue("inventory-scope", DEFAULT_SCOPE);
    var shouldRestore =
      !stillCite &&
      originCiteLink &&
      document.contains(originCiteLink) &&
      (didReveal || scope !== DEFAULT_SCOPE);
    applyCite({ focus: false, scroll: false });
    if (shouldRestore) {
      restoreOriginFocus();
    } else if (!stillCite) {
      originCiteLink = null;
    }
  }

  function onUrlState() {
    var popped = fromPop;
    openForAddress();
    applyCite({ focus: !popped, scroll: !popped });
  }

  openForAddress();
  applyCite({ focus: false, scroll: false });
  document.addEventListener("click", onFragmentClick, true);
  document.addEventListener("change", onInventoryChange);
  document.addEventListener("srfinventoryrender", onInventoryRender);
  window.addEventListener("hashchange", onHashChange);
  window.addEventListener("popstate", onPopState, true);
  window.addEventListener("srfurlstate", onUrlState);
})();
