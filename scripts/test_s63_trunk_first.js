#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const ARTIFACT_DIR = process.env.S63_SCREENSHOT_DIR
  ? path.resolve(process.env.S63_SCREENSHOT_DIR)
  : path.join(os.tmpdir(), "s63-trunk-first");
const HOME = "index.html";
const TOOLS = "tools/index.html";
const CHANGELOG = "changelog/index.html";
const SCRIPT = "scripts/test_s63_trunk_first.js";
const VERIFY = ".github/workflows/verify.yml";
const SHARED_CSS = "shared/styles.css";
const HOME_SECTION_ORDER = [
  "hero",
  "core-model",
  "start-band",
  "hero-illus",
  "audience-strip",
  "first-path",
  "autonomy-note",
  "feature-callout",
  "differentiators",
  "layers",
  "tools-strip",
  "tools-strip"
];
const MODELS = ["AI-SaaS", "AI-PaaS", "Agent-PaaS", "IaaS"];
const LAYERS = [
  "L1 AI Business & Usage",
  "L2 AI Information",
  "L3 AI Application",
  "L4 AI Platform",
  "L5 AI Model Provider"
];
const ACCOUNTABILITY =
  "Exactly one accountable party per component. A component is something someone owns; a layer is where it sits.";
const LAYERS_HEADING =
  '<h2 id="layers-heading">Five layers. One accountable party per activity.</h2>';
const HOME_HREFS = [
  "/operating-models/",
  "#layers-heading",
  "/start/what-you-know/",
  "/tools/"
];
const TOOLS_HREFS = ["/#core-model", "/start/what-you-know/"];
const VIEWPORTS = [1280, 390, 375, 320];

let failed = 0;
let passed = 0;

function check(name, cond, detail) {
  if (cond) {
    passed += 1;
    console.log("PASS " + name);
  } else {
    failed += 1;
    console.log("FAIL " + name + (detail ? " " + String(detail).slice(0, 500) : ""));
  }
}

function parseRgb(s) {
  const m = String(s || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function srgb(c) {
  const x = c / 255;
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

function lum(rgb) {
  return 0.2126 * srgb(rgb[0]) + 0.7152 * srgb(rgb[1]) + 0.0722 * srgb(rgb[2]);
}

function contrastRatio(fg, bg) {
  const a = lum(fg);
  const b = lum(bg);
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  return (hi + 0.05) / (lo + 0.05);
}

function chromePath() {
  return [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/local/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ].filter(Boolean).find(function (p) { return fs.existsSync(p); });
}

function loadPlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_CORE_PATH,
    path.join(ROOT, "node_modules/playwright-core")
  ].filter(Boolean);
  let lastErr = null;
  for (let i = 0; i < candidates.length; i += 1) {
    try {
      return require(candidates[i]);
    } catch (err) {
      lastErr = err;
    }
  }
  try {
    return require("playwright-core");
  } catch (err) {
    lastErr = err;
  }
  throw lastErr || new Error("playwright-core is not installed");
}

function serve() {
  const types = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".woff2": "font/woff2",
    ".ico": "image/x-icon"
  };
  const server = http.createServer(function (req, res) {
    const p = decodeURIComponent(req.url.split("?")[0]);
    const file = path.join(ROOT, p.endsWith("/") ? p + "index.html" : p);
    if (!file.startsWith(ROOT)) {
      res.writeHead(403);
      return res.end();
    }
    fs.readFile(file, function (err, data) {
      if (err) {
        res.writeHead(404);
        return res.end("not found");
      }
      res.writeHead(200, {
        "Content-Type": types[path.extname(file)] || "application/octet-stream"
      });
      res.end(data);
    });
  });
  return new Promise(function (resolve) {
    server.listen(0, "127.0.0.1", function () { resolve(server); });
  });
}

function unitTests() {
  if (!process.env.S63_SCREENSHOT_DIR) {
    check("S63 ARTIFACT_DIR under tmp", ARTIFACT_DIR.indexOf(os.tmpdir()) === 0, ARTIFACT_DIR);
  }

  const em = "\u2014";
  const en = "\u2013";
  const restricted = ["/" + "opt/", "/" + "cursor/", "/" + "workspace/"];
  const files = [HOME, TOOLS, CHANGELOG, SCRIPT, VERIFY];
  files.forEach(function (rel) {
    const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
    restricted.forEach(function (needle) {
      check(rel + " has no " + needle.slice(1) + " path string", text.indexOf(needle) === -1);
    });
  });
  function sliceBetween(src, startToken, endToken) {
    const start = src.indexOf(startToken);
    const end = src.indexOf(endToken, start + 1);
    if (start < 0 || end < 0) return "";
    return src.slice(start, end);
  }
  const homeBlock = sliceBetween(
    fs.readFileSync(path.join(ROOT, HOME), "utf8"),
    'id="core-model"',
    "start-band"
  );
  const toolsBlock = sliceBetween(
    fs.readFileSync(path.join(ROOT, TOOLS), "utf8"),
    'id="tools-core-model"',
    "Tools that share a deployment context file"
  );
  const logBlock = sliceBetween(
    fs.readFileSync(path.join(ROOT, CHANGELOG), "utf8"),
    "Trunk-first entry orientation on Home and Tools",
    "Tools grouping and deployment context handoff"
  );
  const scriptText = fs.readFileSync(path.join(ROOT, SCRIPT), "utf8");
  [homeBlock, toolsBlock, logBlock, scriptText].forEach(function (text, i) {
    const label = ["homepage core-model", "tools orientation", "changelog S63 entry", SCRIPT][i];
    check(label + " has no em dash or en dash", text.indexOf(em) === -1 && text.indexOf(en) === -1);
  });

  const home = fs.readFileSync(path.join(ROOT, HOME), "utf8");
  const tools = fs.readFileSync(path.join(ROOT, TOOLS), "utf8");
  const changelog = fs.readFileSync(path.join(ROOT, CHANGELOG), "utf8");
  const sharedCss = fs.readFileSync(path.join(ROOT, SHARED_CSS), "utf8");
  const verify = fs.readFileSync(path.join(ROOT, VERIFY), "utf8");

  check("shared styles.css has no core-model class", sharedCss.indexOf("core-model") === -1);
  check("shared styles.css has no tools-orient class", sharedCss.indexOf("tools-orient") === -1);
  check("homepage scopes core-model CSS", home.indexOf(".core-model {") !== -1);
  check("tools page scopes tools-orient CSS", tools.indexOf(".tools-orient {") !== -1);
  check("homepage does not redefine --cosai-blue", !/--cosai-blue\s*:/.test(home));
  check("tools page does not redefine --cosai-blue", !/--cosai-blue\s*:/.test(tools));
  check("layers heading line is unchanged", home.indexOf(LAYERS_HEADING) !== -1);
  check("homepage has core-model id", /id="core-model"/.test(home));
  check("homepage heading is The core model in 30 seconds",
    home.indexOf(">The core model in 30 seconds<") !== -1);
  MODELS.forEach(function (label) {
    check("homepage names " + label, home.indexOf(label) !== -1);
  });
  LAYERS.forEach(function (label) {
    const htmlLabel = label.replace("&", "&amp;");
    check("homepage names " + label, home.indexOf(htmlLabel) !== -1);
  });
  check("homepage accountability sentence", home.indexOf(ACCOUNTABILITY) !== -1);
  check("homepage has ordered list in core-model",
    /id="core-model"[\s\S]*?<ol>[\s\S]*?<\/ol>/.test(home));
  check("homepage shortcut goes to /tools/",
    /Already know the model\?[\s\S]*href="\/tools\/"/.test(home));
  check("homepage layers link is a fragment",
    home.indexOf('href="#layers-heading"') !== -1);
  check("homepage has no TF-H2 signpost",
    home.indexOf("Uses the core model above") === -1);
  check("core-model sits after hero and before start-band",
    home.indexOf('class="hero"') < home.indexOf('id="core-model"') &&
    home.indexOf('id="core-model"') < home.indexOf('class="start-band"'));

  const classRe = /<section class="([^"]+)"/g;
  const classes = [];
  let m;
  while ((m = classRe.exec(home))) classes.push(m[1].split(/\s+/)[0]);
  check("homepage later section order is unchanged",
    JSON.stringify(classes) === JSON.stringify(HOME_SECTION_ORDER),
    JSON.stringify(classes));

  check("tools heading is How the tools fit the core model",
    tools.indexOf(">How the tools fit the core model<") !== -1);
  check("tools block names operating model, layers, and one accountable party",
    tools.indexOf("operating model") !== -1 &&
    tools.indexOf("layers") !== -1 &&
    tools.indexOf("one accountable party per component") !== -1);
  check("tools first bullet names the S61 section",
    tools.indexOf("Tools that share a deployment context file carry facts") !== -1);
  check("tools links to /#core-model", tools.indexOf('href="/#core-model"') !== -1);
  const firstSection = tools.indexOf("Tools that share a deployment context file");
  const orient = tools.indexOf("How the tools fit the core model");
  check("tools orientation sits above the first tool section",
    orient !== -1 && firstSection !== -1 && orient < firstSection);

  const entryStart = changelog.indexOf("Trunk-first entry orientation on Home and Tools");
  const entrySlice = changelog.slice(entryStart, entryStart + 900);
  check("changelog has December 25, 2026 trunk-first entry",
    changelog.indexOf("December 25, 2026") !== -1 && entryStart !== -1);
  check("changelog entry does not use split or shape",
    entrySlice.toLowerCase().indexOf("split") === -1 &&
    entrySlice.toLowerCase().indexOf("shape") === -1);
  check("changelog keeps S61 grouping entry",
    changelog.indexOf("Tools grouping and deployment context handoff") !== -1);
  check("verify.yml runs S63 tests",
    verify.indexOf("node scripts/test_s63_trunk_first.js") !== -1);
  const shardStart = verify.indexOf("\n  verify-browser-b:\n");
  const shardEnd = verify.indexOf("\n  verify:\n", shardStart);
  const shard = shardStart !== -1 && shardEnd > shardStart ? verify.slice(shardStart, shardEnd) : "";
  check("verify-browser-b runs S63 tests",
    shard.indexOf("node scripts/test_s63_trunk_first.js") !== -1);
  check("S63 stays in verify-browser-b",
    shard.indexOf("S63 trunk-first entry orientation") !== -1);
}

async function shot(page, name, selector) {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  if (selector) {
    await page.evaluate(function (sel) {
      const active = document.activeElement;
      if (active && typeof active.blur === "function") active.blur();
      const el = document.querySelector(sel);
      const nav = document.querySelector(".nav");
      const navH = nav ? Math.ceil(nav.getBoundingClientRect().height) : 72;
      const y = el.getBoundingClientRect().top + window.scrollY - navH - 16;
      window.scrollTo(0, Math.max(0, y));
    }, selector);
    await new Promise(function (r) { setTimeout(r, 160); });
  }
  const file = path.join(ARTIFACT_DIR, name);
  await page.screenshot({ path: file });
  console.log("SHOT " + file);
  check("wrote " + name, fs.existsSync(file));
}

async function contrastSamples(page, rootSelector) {
  return page.evaluate(function (sel) {
    function parse(str) {
      const match = String(str || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
      if (!match) return null;
      return {
        r: Number(match[1]),
        g: Number(match[2]),
        b: Number(match[3]),
        a: match[4] === undefined ? 1 : Number(match[4])
      };
    }
    function opaqueBg(el) {
      let node = el;
      while (node && node !== document.documentElement) {
        const bg = parse(getComputedStyle(node).backgroundColor);
        if (bg && bg.a > 0.95) return "rgb(" + bg.r + ", " + bg.g + ", " + bg.b + ")";
        node = node.parentElement;
      }
      return getComputedStyle(document.body).backgroundColor;
    }
    const root = document.querySelector(sel);
    if (!root) return [];
    const nodes = [root].concat(Array.from(root.querySelectorAll("h2, p, li, a, strong")));
    return nodes.map(function (el) {
      const cs = getComputedStyle(el);
      return {
        tag: el.tagName,
        href: el.getAttribute && el.getAttribute("href") || "",
        color: cs.color,
        bg: opaqueBg(el),
        text: (el.textContent || "").trim().slice(0, 80)
      };
    });
  }, rootSelector);
}

async function overflowMetrics(page) {
  return page.evaluate(function () {
    const doc = document.documentElement;
    return { scroll: doc.scrollWidth, client: doc.clientWidth };
  });
}

async function columnCheck(page, selector) {
  return page.evaluate(function (sel) {
    const items = Array.from(document.querySelectorAll(sel + " ol > li"));
    if (!items.length) return { count: 0, stacked: false };
    const tops = items.map(function (el) { return Math.round(el.getBoundingClientRect().top); });
    const stacked = tops.every(function (t, i) {
      return i === 0 || t > tops[i - 1];
    });
    return { count: items.length, stacked: stacked, tops: tops };
  }, selector);
}

async function focusableLinks(page, selector) {
  return page.evaluate(function (sel) {
    const links = Array.from(document.querySelectorAll(sel + " a[href]"));
    return links.map(function (a) {
      const r = a.getBoundingClientRect();
      return {
        href: a.getAttribute("href") || "",
        text: (a.textContent || "").trim(),
        height: Math.round(r.height),
        tabIndex: a.tabIndex,
        disabled: a.hasAttribute("disabled")
      };
    });
  }, selector);
}

async function measureFocusRing(page) {
  return page.evaluate(function () {
    const el = document.activeElement;
    if (!el) return null;
    const cs = getComputedStyle(el);
    function parse(str) {
      const match = String(str || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (!match) return null;
      return [Number(match[1]), Number(match[2]), Number(match[3])];
    }
    function opaqueBg(node) {
      let cur = node;
      while (cur && cur !== document.documentElement) {
        const parsed = parse(getComputedStyle(cur).backgroundColor);
        if (parsed) {
          const aMatch = String(getComputedStyle(cur).backgroundColor).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
          const alpha = aMatch && aMatch[4] !== undefined ? Number(aMatch[4]) : 1;
          if (alpha > 0.95) return parsed;
        }
        cur = cur.parentElement;
      }
      return parse(getComputedStyle(document.body).backgroundColor);
    }
    const bg = opaqueBg(el);
    return {
      outline: cs.outlineColor,
      shadow: cs.boxShadow,
      bg: bg ? "rgb(" + bg[0] + ", " + bg[1] + ", " + bg[2] + ")" : "",
      tag: el.tagName,
      href: el.getAttribute("href") || ""
    };
  });
}

async function assertContrast(page, label, rootSelector) {
  const samples = await contrastSamples(page, rootSelector);
  check(label + " has contrast samples", samples.length > 0, String(samples.length));
  samples.forEach(function (s, i) {
    const fg = parseRgb(s.color);
    const bg = parseRgb(s.bg);
    const ratio = fg && bg ? contrastRatio(fg, bg) : 0;
    check(
      label + " sample " + (i + 1) + " " + s.tag + " contrast >= 4.5",
      ratio >= 4.5,
      "ratio=" + ratio.toFixed(2) + " " + s.color + " on " + s.bg + " " + s.text
    );
  });
}

async function assertOverflow(page, route, width) {
  await page.setViewportSize({ width: width, height: 900 });
  await new Promise(function (r) { setTimeout(r, 80); });
  const m = await overflowMetrics(page);
  check(route + " " + width + " px no horizontal overflow",
    m.scroll <= m.client + 1,
    "scrollWidth=" + m.scroll + " clientWidth=" + m.client);
}

async function browserTests(browser, base) {
  const page = await browser.newPage();
  await page.addInitScript(function () {
    const style = document.createElement("style");
    style.textContent = "html { scroll-behavior: auto !important; }";
    document.documentElement.appendChild(style);
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(base + "/", { waitUntil: "networkidle", timeout: 60000 });

  const homeUi = await page.evaluate(function () {
    const block = document.getElementById("core-model");
    const heading = document.getElementById("core-model-heading");
    const layers = document.getElementById("layers-heading");
    const links = Array.from(document.querySelectorAll("#core-model a")).map(function (a) {
      return a.getAttribute("href");
    });
    const text = block ? block.innerText : "";
    const start = document.getElementById("start-heading");
    return {
      hasBlock: !!block,
      heading: heading ? heading.textContent.trim() : "",
      layersText: layers ? layers.textContent.trim() : "",
      links: links,
      text: text,
      afterHero: !!(block && block.previousElementSibling && block.previousElementSibling.classList.contains("hero")),
      beforeStart: !!(block && block.nextElementSibling && block.nextElementSibling.classList.contains("start-band")),
      startText: start ? start.textContent.trim() : ""
    };
  });
  check("rendered core-model block", homeUi.hasBlock);
  check("rendered core-model heading", homeUi.heading === "The core model in 30 seconds");
  check("rendered layers heading unchanged",
    homeUi.layersText === "Five layers. One accountable party per activity.");
  check("rendered core-model after hero", homeUi.afterHero);
  check("rendered core-model before start band", homeUi.beforeStart);
  check("rendered homepage link order",
    JSON.stringify(homeUi.links) === JSON.stringify(HOME_HREFS),
    JSON.stringify(homeUi.links));
  MODELS.forEach(function (label) {
    check("rendered homepage has " + label, homeUi.text.indexOf(label) !== -1);
  });
  LAYERS.forEach(function (label) {
    check("rendered homepage has " + label, homeUi.text.indexOf(label) !== -1);
  });
  check("rendered homepage accountability sentence", homeUi.text.indexOf(ACCOUNTABILITY) !== -1);

  await assertContrast(page, "home light", "#core-model");
  await shot(page, "s63-home-1280-light.png", "#core-model");

  await page.click('#core-model a[href="#layers-heading"]');
  await page.waitForFunction(function () {
    if (location.hash !== "#layers-heading") return false;
    const el = document.getElementById("layers-heading");
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.top < window.innerHeight && r.bottom > 0;
  });
  const layersInView = await page.evaluate(function () {
    const el = document.getElementById("layers-heading");
    const r = el.getBoundingClientRect();
    return r.top < window.innerHeight && r.bottom > 0;
  });
  check("layers fragment scrolls #layers-heading into view", layersInView);
  check("layers fragment does not use a query string",
    (await page.url()).indexOf("?") === -1);

  const homeLinks = await focusableLinks(page, "#core-model");
  check("homepage core-model has four links", homeLinks.length === 4, JSON.stringify(homeLinks));
  await page.focus('.hero__release a:last-of-type');
  for (let i = 0; i < HOME_HREFS.length; i += 1) {
    await page.keyboard.press("Tab");
    const active = await page.evaluate(function () {
      const a = document.activeElement;
      return a ? (a.getAttribute("href") || "") : "";
    });
    check("homepage link " + (i + 1) + " is keyboard focusable", active === HOME_HREFS[i], active);
    const ring = await measureFocusRing(page);
    const ringColor = parseRgb(ring && ring.outline) || parseRgb(ring && ring.shadow);
    const bg = parseRgb(ring && ring.bg);
    const ringRatio = ringColor && bg ? contrastRatio(ringColor, bg) : 0;
    check("homepage link " + (i + 1) + " focus ring contrast >= 3:1",
      ringRatio >= 3,
      "ratio=" + ringRatio.toFixed(2) + " outline=" + (ring && ring.outline) + " shadow=" + (ring && ring.shadow) + " href=" + active);
  }

  const desktopCols = await columnCheck(page, "#core-model");
  check("homepage has three core-model steps", desktopCols.count === 3);

  for (let i = 0; i < VIEWPORTS.length; i += 1) {
    await assertOverflow(page, "/", VIEWPORTS[i]);
    if (VIEWPORTS[i] <= 390) {
      const cols = await columnCheck(page, "#core-model");
      check("/ " + VIEWPORTS[i] + " px core-model steps stack in one column", cols.stacked, JSON.stringify(cols.tops));
    }
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(base + "/", { waitUntil: "networkidle", timeout: 60000 });
  await assertContrast(page, "home dark", "#core-model");
  await page.locator('#core-model a[href="/operating-models/"]').evaluate(function (el) {
    el.focus();
  });
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const darkRing = await measureFocusRing(page);
  const darkRingColor = parseRgb(darkRing && darkRing.outline) || parseRgb(darkRing && darkRing.shadow);
  const darkBg = parseRgb(darkRing && darkRing.bg);
  const darkRingRatio = darkRingColor && darkBg ? contrastRatio(darkRingColor, darkBg) : 0;
  check("homepage dark focus ring contrast >= 3:1",
    darkRingRatio >= 3,
    "ratio=" + darkRingRatio.toFixed(2) + " outline=" + (darkRing && darkRing.outline) + " shadow=" + (darkRing && darkRing.shadow));
  await shot(page, "s63-home-1280-dark.png", "#core-model");

  await page.click('#core-model a[href="/tools/"]');
  await page.waitForURL(function (url) {
    return /\/tools\/?$/.test(url.pathname);
  });
  check("homepage tools shortcut reaches /tools/", /\/tools\/?$/.test(new URL(page.url()).pathname));

  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(base + "/tools/", { waitUntil: "networkidle", timeout: 60000 });
  const toolsUi = await page.evaluate(function () {
    const block = document.getElementById("tools-core-model");
    const heading = document.getElementById("tools-orient-heading");
    const firstSection = document.querySelector(".tools-section .tools-section__title");
    const firstCard = document.querySelector(".tool-grid a.tool-card");
    const links = Array.from(document.querySelectorAll("#tools-core-model a")).map(function (a) {
      return a.getAttribute("href");
    });
    return {
      hasBlock: !!block,
      heading: heading ? heading.textContent.trim() : "",
      firstSection: firstSection ? firstSection.textContent.trim() : "",
      firstCard: firstCard ? firstCard.getAttribute("href") : "",
      links: links,
      text: block ? block.innerText : "",
      beforeFirstSection: !!(block && block.nextElementSibling &&
        block.nextElementSibling.classList.contains("tools-section"))
    };
  });
  check("rendered tools orientation block", toolsUi.hasBlock);
  check("rendered tools orientation heading",
    toolsUi.heading === "How the tools fit the core model");
  check("rendered first tool section is shared context",
    toolsUi.firstSection === "Tools that share a deployment context file");
  check("rendered orientation sits above first tool section", toolsUi.beforeFirstSection);
  check("rendered tools link order",
    JSON.stringify(toolsUi.links) === JSON.stringify(TOOLS_HREFS),
    JSON.stringify(toolsUi.links));
  check("rendered tools names one accountable party per component",
    toolsUi.text.indexOf("one accountable party per component") !== -1);
  check("rendered tools names operating model", toolsUi.text.indexOf("operating model") !== -1);

  await assertContrast(page, "tools light", "#tools-core-model");
  await shot(page, "s63-tools-1280-light.png", "#tools-core-model");

  const toolsLinks = await focusableLinks(page, "#tools-core-model");
  check("tools orientation has two links", toolsLinks.length === 2, JSON.stringify(toolsLinks));
  await page.locator("#tools-orient-heading").evaluate(function (el) {
    el.setAttribute("tabindex", "-1");
    el.focus();
  });
  for (let i = 0; i < TOOLS_HREFS.length; i += 1) {
    await page.keyboard.press("Tab");
    const active = await page.evaluate(function () {
      const a = document.activeElement;
      return a ? (a.getAttribute("href") || "") : "";
    });
    check("tools link " + (i + 1) + " is keyboard focusable", active === TOOLS_HREFS[i], active);
    const ring = await measureFocusRing(page);
    const ringColor = parseRgb(ring && ring.outline) || parseRgb(ring && ring.shadow);
    const bg = parseRgb(ring && ring.bg);
    const ringRatio = ringColor && bg ? contrastRatio(ringColor, bg) : 0;
    check("tools link " + (i + 1) + " focus ring contrast >= 3:1",
      ringRatio >= 3,
      "ratio=" + ringRatio.toFixed(2) + " outline=" + (ring && ring.outline) + " shadow=" + (ring && ring.shadow) + " href=" + active);
  }

  await page.click('#tools-core-model a[href="/#core-model"]');
  await page.waitForURL(function (url) {
    return url.pathname === "/" && url.hash === "#core-model";
  });
  await page.waitForFunction(function () {
    const el = document.getElementById("core-model");
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.top < window.innerHeight && r.bottom > 0;
  });
  const coreInView = await page.evaluate(function () {
    const el = document.getElementById("core-model");
    const r = el.getBoundingClientRect();
    return r.top < window.innerHeight && r.bottom > 0;
  });
  check("tools core-model link returns to /#core-model", coreInView);

  await page.goto(base + "/tools/", { waitUntil: "networkidle", timeout: 60000 });
  for (let i = 0; i < VIEWPORTS.length; i += 1) {
    await assertOverflow(page, "/tools/", VIEWPORTS[i]);
    if (VIEWPORTS[i] <= 390) {
      const links = await focusableLinks(page, "#tools-core-model");
      links.forEach(function (link, idx) {
        check("/tools/ " + VIEWPORTS[i] + " px link " + (idx + 1) + " tap height >= 44",
          link.height >= 44, "h=" + link.height);
      });
    }
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(base + "/tools/", { waitUntil: "networkidle", timeout: 60000 });
  await assertContrast(page, "tools dark", "#tools-core-model");
  await shot(page, "s63-tools-1280-dark.png", "#tools-core-model");
  await page.close();
}

async function run() {
  unitTests();
  const chrome = chromePath();
  if (!chrome) {
    check("Chrome is available for S63 browser checks", false, "set CHROME_PATH");
    return;
  }
  let playwright;
  try {
    playwright = loadPlaywright();
  } catch (err) {
    check("playwright-core is available", false, err.message);
    return;
  }
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  const server = await serve();
  const browser = await playwright.chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });
  const base = "http://127.0.0.1:" + server.address().port;
  try {
    await browserTests(browser, base);
  } finally {
    await browser.close();
    await new Promise(function (resolve) { server.close(resolve); });
  }
}

run().then(function () {
  console.log(passed + " passed, " + failed + " failed");
  if (failed) {
    process.exit(1);
  }
  console.log("All S63 trunk-first entry checks passed");
  process.exit(0);
}).catch(function (err) {
  console.error(err);
  process.exit(1);
});
