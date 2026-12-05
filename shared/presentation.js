/**
 * Reusable slide deck. The talk page calls initDeck({ total: 11 }).
 * One-slide view, hash routing, keyboard, swipe, notes, and view-all.
 * No autoplay. Slide changes are an instant cut, or a CSS fade of 160ms.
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
  const status = document.getElementById("deck-status");
  const keyHint = document.getElementById("keyHint");

  document.documentElement.classList.add("deck-js");
  deck.classList.add("is-single");

  let current = 0;
  let viewAll = false;
  let notesOn = false;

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
    if (section && deck.classList.contains("is-ready") && !same) {
      section.classList.add("is-entering");
      window.setTimeout(() => section.classList.remove("is-entering"), 180);
    }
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

  function setViewAll(on) {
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
      scrollTopInstant();
    } else {
      showSlide(current || 1, { force: true, focus: true });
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

  if (prevBtn) prevBtn.addEventListener("click", () => showSlide(current - 1, { focus: true }));
  if (nextBtn) nextBtn.addEventListener("click", () => showSlide(current + 1, { focus: true }));
  if (viewToggle) {
    viewToggle.setAttribute("aria-pressed", "false");
    viewToggle.addEventListener("click", () => setViewAll(!viewAll));
  }
  if (notesToggle) {
    notesToggle.setAttribute("aria-pressed", "false");
    notesToggle.addEventListener("click", () => setNotes(!notesOn));
  }

  document.addEventListener("keydown", (event) => {
    if (viewAll) return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
    if (typingInField(event.target)) return;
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
    if (viewAll || event.touches.length !== 1) {
      swipe = null;
      return;
    }
    swipe = { x: event.touches[0].clientX, y: event.touches[0].clientY };
  }, { passive: true });

  deck.addEventListener("touchmove", (event) => {
    if (event.touches.length !== 1) swipe = null;
  }, { passive: true });

  deck.addEventListener("touchend", (event) => {
    if (!swipe || viewAll || event.touches.length > 0) {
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
