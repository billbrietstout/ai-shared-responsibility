/**
 * Reusable slide deck. The talk page calls initDeck({ total: 11 }).
 * One-slide view, hash routing, keyboard, swipe, notes, view-all, and overview.
 * No autoplay. With motion allowed, a slide fades and rises in 240ms and the
 * selection frame draws in 260ms. Overview fades in 180ms. Reduced motion
 * cuts instantly.
 */

export function initDeck(config = {}) {
  const total = config.total || 11;
  const deck = config.root || document.getElementById("deck");
  if (!deck) return;

  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const counter = document.getElementById("counter");
  const viewToggle = document.getElementById("viewToggle");
  const notesToggle = document.getElementById("notesToggle");
  const overviewToggle = document.getElementById("overviewToggle");
  const overview = document.getElementById("deck-overview");
  const overviewGrid = document.getElementById("overviewGrid");
  const overviewClose = document.getElementById("overviewClose");
  const status = document.getElementById("deck-status");
  const keyHint = document.getElementById("keyHint");

  document.documentElement.classList.add("deck-js");
  deck.classList.add("is-single");

  let current = 0;
  let viewAll = false;
  let notesOn = false;
  let overviewOpen = false;
  let overviewGen = 0;
  let enterTimer = 0;

  function talkSlides() {
    return [...deck.querySelectorAll(":scope > .slide")].filter((section) => {
      return !section.classList.contains("slide--cfp") && /^slide-\d+$/.test(section.id);
    });
  }

  function sectionFor(n) {
    return document.getElementById("slide-" + n);
  }

  function revealImages(root) {
    if (!root) return;
    root.querySelectorAll("img[loading='lazy']").forEach((img) => {
      const held = img.getAttribute("data-deck-src");
      if (held && !img.getAttribute("src")) {
        img.src = held;
      }
    });
  }

  function announce(n) {
    if (!status) return;
    const section = sectionFor(n);
    const heading = section && section.querySelector("h1, h2");
    const title = heading ? heading.textContent.replace(/\s+/g, " ").trim() : "";
    const msg = "Slide " + n + " of " + total + ": " + title;
    status.textContent = "";
    window.setTimeout(() => {
      status.textContent = msg;
    }, 40);
  }

  function scrollTopInstant() {
    const root = document.documentElement;
    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    root.style.scrollBehavior = previous;
  }

  function motionOK() {
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function motionMs(name, fallback) {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(name);
    const n = parseFloat(raw);
    return Number.isFinite(n) ? n : fallback;
  }

  function watchControls() {
    const bar = document.querySelector(".deck-controls");
    if (!bar) return;
    const apply = () => {
      const next = Math.ceil(bar.getBoundingClientRect().height) + "px";
      if (document.documentElement.style.getPropertyValue("--deck-scroll-pad") !== next) {
        document.documentElement.style.setProperty("--deck-scroll-pad", next);
      }
    };
    apply();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(apply);
    observer.observe(bar);
  }

  function fillOverview() {
    if (!overviewGrid) return;
    overviewGrid.replaceChildren();
    talkSlides().forEach((section) => {
      const n = parseInt(section.id.slice("slide-".length), 10);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "overview__cell";
      btn.dataset.slide = String(n);

      const meta = document.createElement("span");
      meta.className = "overview__meta";
      const num = document.createElement("span");
      num.className = "overview__num";
      num.textContent = String(n);
      const state = document.createElement("span");
      state.className = "overview__state";
      state.textContent = "Current";
      state.hidden = true;
      meta.append(num, state);

      const name = document.createElement("span");
      name.className = "overview__name";
      const heading = section.querySelector("h1, h2");
      name.textContent = heading ? heading.textContent.replace(/\s+/g, " ").trim() : "";

      const bar = document.createElement("span");
      bar.className = "overview__bar";
      bar.setAttribute("aria-hidden", "true");

      btn.append(meta, name, bar);
      overviewGrid.append(btn);
    });
  }

  function markCurrent() {
    if (!overviewGrid) return;
    overviewGrid.querySelectorAll(".overview__cell").forEach((cell) => {
      const on = parseInt(cell.dataset.slide, 10) === current;
      const state = cell.querySelector(".overview__state");
      if (on) cell.setAttribute("aria-current", "true");
      else cell.removeAttribute("aria-current");
      if (state) state.hidden = !on;
    });
  }

  function currentCell() {
    if (!overviewGrid) return null;
    return overviewGrid.querySelector('.overview__cell[aria-current="true"]')
      || overviewGrid.querySelector(".overview__cell");
  }

  function overviewCells() {
    if (!overviewGrid) return [];
    return [...overviewGrid.querySelectorAll(".overview__cell")];
  }

  function columnCount(cells) {
    if (cells.length < 2) return 1;
    const top = cells[0].getBoundingClientRect().top;
    let count = 0;
    for (const cell of cells) {
      if (Math.abs(cell.getBoundingClientRect().top - top) > 4) break;
      count += 1;
    }
    return Math.max(1, count);
  }

  function moveCell(delta) {
    const cells = overviewCells();
    if (!cells.length) return;
    let index = cells.indexOf(document.activeElement);
    if (index < 0) {
      index = cells.findIndex((cell) => cell.getAttribute("aria-current") === "true");
    }
    if (index < 0) index = 0;
    const next = Math.max(0, Math.min(cells.length - 1, index + delta));
    cells[next].focus();
  }

  function focusablesInOverview() {
    if (!overview) return [];
    return [...overview.querySelectorAll("button")].filter((el) => !el.disabled && el.getClientRects().length > 0);
  }

  function setInert(on) {
    ["site-nav", ".deck-controls", "#deck", "#deck-status", "#keyHint", "#deck-start", "site-footer"].forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => {
        el.inert = on;
      });
    });
  }

  function restoreSlideFocus() {
    const section = sectionFor(current);
    if (!section) return;
    if (viewAll) section.scrollIntoView({ block: "start" });
    else scrollTopInstant();
    section.focus({ preventScroll: true });
    announce(current);
  }

  function openOverview() {
    if (!overview || !overviewGrid) return;
    overviewGen += 1;
    if (!overviewGrid.childElementCount) fillOverview();
    markCurrent();
    overviewOpen = true;
    document.documentElement.classList.add("deck-overview");
    overview.hidden = false;
    overview.removeAttribute("aria-hidden");
    if (overviewToggle) overviewToggle.setAttribute("aria-expanded", "true");
    setInert(true);
    const reveal = () => {
      if (!overviewOpen) return;
      overview.classList.add("is-open");
    };
    if (motionOK()) {
      window.requestAnimationFrame(() => window.requestAnimationFrame(reveal));
    } else {
      reveal();
    }
    const cell = currentCell();
    if (cell) cell.focus();
  }

  function dismissOverview(opts = {}) {
    if (!overview) return;
    const gen = ++overviewGen;
    const wasOpen = overviewOpen || !overview.hidden;
    overviewOpen = false;
    if (overviewToggle) overviewToggle.setAttribute("aria-expanded", "false");
    if (!opts.restore) setInert(false);
    if (!wasOpen) return;
    overview.classList.remove("is-open");
    const finish = () => {
      if (gen !== overviewGen) return;
      overview.hidden = true;
      overview.removeAttribute("aria-hidden");
      document.documentElement.classList.remove("deck-overview");
      if (opts.restore) {
        setInert(false);
        restoreSlideFocus();
      }
    };
    if (!motionOK()) {
      finish();
      return;
    }
    const onEnd = (event) => {
      if (event.target !== overview || event.propertyName !== "opacity") return;
      overview.removeEventListener("transitionend", onEnd);
      finish();
    };
    overview.addEventListener("transitionend", onEnd);
    window.setTimeout(() => {
      overview.removeEventListener("transitionend", onEnd);
      finish();
    }, motionMs("--deck-overview-ms", 180) + 60);
  }

  function goToSlide(n) {
    const wasAll = viewAll;
    dismissOverview({ restore: false });
    if (wasAll) setViewAll(false, { show: false });
    showSlide(n, { force: true, focus: true });
    if (overview) overview.setAttribute("aria-hidden", "true");
  }

  function onOverviewKey(event) {
    const key = event.key;
    if (key === "Escape") {
      event.preventDefault();
      dismissOverview({ restore: true });
      return;
    }
    if (key === "o" || key === "O") {
      event.preventDefault();
      dismissOverview({ restore: true });
      return;
    }
    if (key === "Tab") {
      const items = focusablesInOverview();
      if (items.length < 2) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
      return;
    }
    if (key === "Home") {
      event.preventDefault();
      const cells = overviewCells();
      if (cells[0]) cells[0].focus();
      return;
    }
    if (key === "End") {
      event.preventDefault();
      const cells = overviewCells();
      if (cells.length) cells[cells.length - 1].focus();
      return;
    }
    const cells = overviewCells();
    const cols = columnCount(cells);
    if (key === "ArrowRight") {
      event.preventDefault();
      moveCell(1);
    } else if (key === "ArrowLeft") {
      event.preventDefault();
      moveCell(-1);
    } else if (key === "ArrowDown") {
      event.preventDefault();
      moveCell(cols);
    } else if (key === "ArrowUp") {
      event.preventDefault();
      moveCell(-cols);
    }
  }

  function slideFromLocation() {
    const match = location.hash.match(/^#slide-(\d+)$/);
    if (!match) return 0;
    const n = parseInt(match[1], 10);
    if (n < 1 || n > total) return 0;
    return n;
  }

  function syncFromLocation() {
    const n = slideFromLocation();
    if (!n) return;
    if (overviewOpen) {
      showSlide(n, { force: true, focus: false });
      markCurrent();
      const cell = currentCell();
      if (cell) cell.focus();
      return;
    }
    if (viewAll) {
      current = n;
      if (counter) counter.textContent = n + " / " + total;
      const section = sectionFor(n);
      if (section) section.scrollIntoView({ block: "start" });
      return;
    }
    showSlide(n, { focus: true });
  }

  function showSlide(n, opts = {}) {
    if (viewAll && !opts.force) return;
    n = Math.max(1, Math.min(total, n | 0));
    const same = n === current;
    current = n;
    talkSlides().forEach((section) => {
      const idx = parseInt(section.id.slice("slide-".length), 10);
      section.classList.toggle("active", idx === n);
    });
    if (counter) counter.textContent = n + " / " + total;
    const hash = "#slide-" + n;
    if (location.hash !== hash) history.replaceState(null, "", hash);
    const section = sectionFor(n);
    const deckTitle = document.getElementById("deck-title");
    if (deckTitle) deckTitle.setAttribute("aria-hidden", n === 1 ? "true" : "false");
    revealImages(section);
    if (section && deck.classList.contains("is-ready") && !same && motionOK()) {
      deck.querySelectorAll(".slide.is-entering").forEach((el) => el.classList.remove("is-entering"));
      section.classList.add("is-entering");
      const wait = Math.max(motionMs("--deck-enter-ms", 240), motionMs("--deck-select-ms", 260)) + 40;
      window.clearTimeout(enterTimer);
      enterTimer = window.setTimeout(() => section.classList.remove("is-entering"), wait);
    }
    if (overviewOpen) markCurrent();
    if (!same || opts.force) announce(n);
    if (opts.focus && section) {
      scrollTopInstant();
      section.focus({ preventScroll: true });
    } else if (section && document.activeElement === section) {
      // Setting the hash can move focus onto the slide. Give it back unless
      // this change was a user action.
      section.blur();
    }
  }

  function setViewAll(on, opts = {}) {
    viewAll = on;
    deck.classList.toggle("is-all", on);
    document.body.classList.toggle("deck-present", !on);
    if (viewToggle) {
      viewToggle.textContent = on ? "Slide view" : "View all";
      viewToggle.setAttribute("aria-pressed", on ? "true" : "false");
    }
    if (keyHint) keyHint.hidden = on;
    if (prevBtn) prevBtn.disabled = on;
    if (nextBtn) nextBtn.disabled = on;
    if (on) {
      revealImages(deck);
      if (opts.focus !== false) scrollTopInstant();
    } else if (opts.show !== false) {
      showSlide(current || 1, { force: true, focus: opts.focus !== false });
    }
  }

  function setNotes(on) {
    notesOn = on;
    deck.classList.toggle("is-notes", on);
    if (notesToggle) {
      notesToggle.textContent = on ? "Hide notes" : "Notes";
      notesToggle.setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function typingInField(target) {
    if (!target || !target.closest) return false;
    return !!target.closest("input, textarea, select, [contenteditable='true'], [contenteditable='']");
  }

  if (prevBtn) prevBtn.addEventListener("click", () => {
    if (overviewOpen) return;
    showSlide(current - 1, { focus: true });
  });
  if (nextBtn) nextBtn.addEventListener("click", () => {
    if (overviewOpen) return;
    showSlide(current + 1, { focus: true });
  });
  if (viewToggle) {
    viewToggle.setAttribute("aria-pressed", "false");
    viewToggle.addEventListener("click", () => setViewAll(!viewAll));
  }
  if (notesToggle) {
    notesToggle.setAttribute("aria-pressed", "false");
    notesToggle.addEventListener("click", () => setNotes(!notesOn));
  }
  if (overviewToggle) {
    overviewToggle.setAttribute("aria-expanded", "false");
    overviewToggle.addEventListener("click", () => {
      if (overviewOpen) dismissOverview({ restore: true });
      else openOverview();
    });
  }
  if (overviewClose) {
    overviewClose.addEventListener("click", () => dismissOverview({ restore: true }));
  }
  if (overviewGrid) {
    overviewGrid.addEventListener("click", (event) => {
      const cell = event.target.closest(".overview__cell");
      if (!cell) return;
      goToSlide(parseInt(cell.dataset.slide, 10));
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
    if (typingInField(event.target)) return;
    if (overviewOpen) {
      onOverviewKey(event);
      return;
    }
    if ((event.key === "o" || event.key === "O") && !(event.target.closest && event.target.closest(".table-scroll"))) {
      event.preventDefault();
      openOverview();
      return;
    }
    if (viewAll) return;
    if (event.target.closest && event.target.closest(".table-scroll")) return;

    const key = event.key;
    const onActivable = event.target && event.target.closest && event.target.closest("button, a, [role='button']");
    if ((key === "Enter" || key === " ") && onActivable) return;

    if (key === "Home") {
      event.preventDefault();
      showSlide(1, { focus: true });
      return;
    }
    if (key === "End") {
      event.preventDefault();
      showSlide(total, { focus: true });
      return;
    }
    if (key === "n" || key === "N") {
      event.preventDefault();
      setNotes(!notesOn);
      return;
    }

    let dir = 0;
    if (key === "ArrowRight" || key === "ArrowDown" || key === "PageDown" || key === " " || key === "Enter") dir = 1;
    else if (key === "ArrowLeft" || key === "ArrowUp" || key === "PageUp" || key === "Backspace") dir = -1;
    else return;

    event.preventDefault();
    showSlide(current + dir, { focus: true });
  });

  let swipe = null;
  deck.addEventListener("touchstart", (event) => {
    if (overviewOpen || viewAll || event.touches.length !== 1) {
      swipe = null;
      return;
    }
    swipe = { x: event.touches[0].clientX, y: event.touches[0].clientY };
  }, { passive: true });

  deck.addEventListener("touchmove", (event) => {
    if (event.touches.length !== 1) swipe = null;
  }, { passive: true });

  deck.addEventListener("touchend", (event) => {
    if (!swipe || overviewOpen || viewAll || event.touches.length > 0) {
      swipe = null;
      return;
    }
    const point = event.changedTouches[0];
    const start = swipe;
    swipe = null;
    if (!point) return;
    const dx = point.clientX - start.x;
    const dy = point.clientY - start.y;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
    showSlide(dx < 0 ? current + 1 : current - 1, { focus: true });
  }, { passive: true });

  deck.addEventListener("touchcancel", () => {
    swipe = null;
  }, { passive: true });

  window.addEventListener("hashchange", syncFromLocation);
  window.addEventListener("popstate", syncFromLocation);

  fillOverview();
  watchControls();

  const fromHash = slideFromLocation();
  showSlide(fromHash || 1, { focus: fromHash > 0, force: true });
  if (!fromHash) {
    const start = document.getElementById("deck-start");
    const releaseFocus = () => {
      const section = sectionFor(current);
      if (section && document.activeElement === section && start) {
        start.focus({ preventScroll: true });
      }
    };
    releaseFocus();
    window.requestAnimationFrame(releaseFocus);
  }

  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      deck.classList.add("is-ready");
    });
  });
}
