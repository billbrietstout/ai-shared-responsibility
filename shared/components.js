/**
 * AISharedResponsibility.com - shared web components
 * <site-nav current="framework"> and <site-footer>
 *
 * No shadow DOM. All styles live in shared/styles.css.
 * No build step. Loads /shared/analytics.js for GoatCounter pageviews.
 * Apache-2.0
 */

// Header labels and hrefs follow the navigation table Bill confirmed on
// November 16, 2026 (docs/plans/2026-11-16-ai-security-accountability-phase1-plan.md,
// section 13.4). Labels changed; every href is an existing URL.
const NAV_LINKS = [
  { id: "framework",      label: "AI Security Framework",   href: "/framework/" },
  { id: "threats",        label: "Security Lifecycle",      href: "/framework/security-lifecycle/" },
  { id: "controls",       label: "Assess Controls",         href: "/controls/" },
  { id: "accountability", label: "Accountability Explorer", href: "/tools/relationship-map/" },
  { id: "architecture",   label: "Layer Matrix",            href: "/tools/layer-matrix/" },
  { id: "industries",     label: "Industries",              href: "/industries/" },
  { id: "regulations",    label: "Regulations",             href: "/regulations/" },
  { id: "about",          label: "About",                   href: "/about/" },
];

function isExternalLinkHref(href) {
  try {
    const url = new URL(String(href), window.location.href);
    return (url.protocol === "http:" || url.protocol === "https:") &&
      !["aisharedresponsibility.com", "www.aisharedresponsibility.com"]
        .includes(url.hostname.toLowerCase());
  } catch (error) {
    return false;
  }
}

// Links that left the header stay reachable here. Hrefs are unchanged.
const FOOTER_LINKS = [
  { label: "Start here",    href: "/start/" },
  { label: "Personas",      href: "/personas/" },
  { label: "Assess",        href: "/assess/" },
  { label: "Compare",       href: "/compare/" },
  { label: "Data & agents", href: "/developers/" },
  { label: "Regulations",   href: "/regulations/" },
  { label: "Sources",       href: "/sources/" },
  { label: "Presentation",  href: "/presentation/unprompted-oct2026/" },
  { label: "About",         href: "/about/" },
  { label: "Changelog",     href: "/changelog/" },
  { label: "llms.txt",      href: "/llms.txt" },
  { label: "Source",        href: "https://github.com/billbrietstout/ai-shared-responsibility", external: true },
];

// Pick the one header link for this page: the longest href that prefixes the
// current path (so /framework/security-lifecycle/ marks Security Lifecycle, not the
// framework overview), else the link whose id matches current="...".
function activeNavId(current) {
  const path = (typeof location !== "undefined" && location.pathname) || "";
  let best = null;
  for (const link of NAV_LINKS) {
    if (path.startsWith(link.href) && (!best || link.href.length > best.href.length)) {
      best = link;
    }
  }
  if (best) return best.id;
  const byId = NAV_LINKS.find((link) => link.id === current);
  return byId ? byId.id : "";
}

function onStartHerePath() {
  const path = (typeof location !== "undefined" && location.pathname) || "";
  return path === "/start/" || path.startsWith("/start/");
}

/* --------------------------------------------------------------------------
   <site-nav current="page-id">
   -------------------------------------------------------------------------- */

class SiteNav extends HTMLElement {
  connectedCallback() {
    const current = this.getAttribute("current") || "";
    const activeId = activeNavId(current);
    const startHereActive = onStartHerePath();

    const links = NAV_LINKS.map((link) => {
      const isActive = link.id === activeId;
      return `<li>
        <a
          class="nav__link${isActive ? " nav__link--active" : ""}"
          href="${link.href}"
          ${isActive ? 'aria-current="page"' : ""}
        >${link.label}</a>
      </li>`;
    }).join("");

    this.innerHTML = `
      <nav class="nav" aria-label="Site navigation">
        <div class="nav__inner">
          <a class="nav__wordmark" href="/">
            <span class="nav__wordmark-dot" aria-hidden="true"></span>
            AI Shared Responsibility
          </a>
          <button
            class="nav__toggle"
            aria-expanded="false"
            aria-controls="nav-links"
            aria-label="Toggle navigation"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <rect y="3"  width="20" height="2" rx="1"/>
              <rect y="9"  width="20" height="2" rx="1"/>
              <rect y="15" width="20" height="2" rx="1"/>
            </svg>
          </button>
          <ul class="nav__links" id="nav-links" role="list">${links}</ul>
          <div class="nav__cta">
            <a
              class="btn btn--ghost nav__start${startHereActive ? " nav__start--active" : ""}"
              href="/start/"
              ${startHereActive ? 'aria-current="page"' : ""}
            >New to AI systems security? Start here</a>
            <a class="btn btn--ghost" href="/tools/">
              Tools &amp; Explorers
            </a>
          </div>
        </div>
      </nav>
    `;

    // Mobile toggle
    const toggle = this.querySelector(".nav__toggle");
    const linksEl = this.querySelector(".nav__links");

    const closeMenu = () => {
      toggle.setAttribute("aria-expanded", "false");
      linksEl?.classList.remove("nav__links--open");
      toggle.focus();
    };

    toggle?.addEventListener("click", () => {
      const expanded = toggle.getAttribute("aria-expanded") === "true";
      if (expanded) {
        closeMenu();
      } else {
        toggle.setAttribute("aria-expanded", "true");
        linksEl?.classList.add("nav__links--open");
      }
    });

    this.addEventListener("keydown", (event) => {
      if (
        event.key === "Escape" &&
        toggle?.getAttribute("aria-expanded") === "true"
      ) {
        event.preventDefault();
        closeMenu();
      }
    });
  }
}

/* --------------------------------------------------------------------------
   <site-footer>
   -------------------------------------------------------------------------- */

class SiteFooter extends HTMLElement {
  connectedCallback() {
    const year = new Date().getFullYear();

    const links = FOOTER_LINKS.map((link) => {
      const external = isExternalLinkHref(link.href);
      const attributes = link.external
        ? ' target="_blank" rel="noopener noreferrer"'
        : external
          ? ' rel="noopener noreferrer"'
          : "";
      return `<a href="${link.href}"${attributes}>${link.label}</a>`;
    }).join("");

    this.innerHTML = `
      <footer class="footer">
        <div class="footer__inner">
          <span>
            &copy; ${year} <a href="https://www.linkedin.com/in/billstout/" rel="noopener noreferrer">Bill Stout</a>. Site built with AI assistance.
            Content licensed
            <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener noreferrer">CC BY 4.0</a>;
            code
            <a href="/about/">Apache-2.0</a>.
          </span>
          <nav class="footer__links" aria-label="Footer navigation">
            ${links}
          </nav>
        </div>
      </footer>
    `;
  }
}

/* --------------------------------------------------------------------------
   Register
   -------------------------------------------------------------------------- */

customElements.define("site-nav", SiteNav);
customElements.define("site-footer", SiteFooter);

/* --------------------------------------------------------------------------
   Analytics (GoatCounter) - pages without this file load analytics.js directly
   /llm/test/ must not load analytics.
   -------------------------------------------------------------------------- */

(function loadAnalytics() {
  var path = String(location.pathname || "");
  try { path = decodeURIComponent(path); } catch (e) { /* keep raw path */ }
  path = path.replace(/\\/g, "/");
  path = path.split(";")[0];
  path = path.replace(/\/{2,}/g, "/");
  path = path.toLowerCase();
  var trimmed = path.replace(/\/+$/, "") || "/";
  var isLlmTest = trimmed === "/llm/test" ||
    path === "/llm/test/index.html" ||
    trimmed.slice(-"/llm/test/index.html".length) === "/llm/test/index.html";
  if (isLlmTest) return;
  var crosswalkPaths = [
    "/eval/opencre-crosswalk/",
    "/eval/opencre-crosswalk",
    "/eval/opencre-crosswalk/index.html"
  ];
  if (crosswalkPaths.indexOf(path) !== -1) return;
  if (document.querySelector('script[data-srf-analytics]')) return;
  const s = document.createElement("script");
  s.src = "/shared/analytics.js";
  s.dataset.srfAnalytics = "1";
  document.head.appendChild(s);
})();
