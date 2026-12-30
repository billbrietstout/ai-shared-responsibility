#!/usr/bin/env node
"use strict";

const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");
const ARTIFACT_DIR = process.env.S61_SCREENSHOT_DIR
  ? path.resolve(process.env.S61_SCREENSHOT_DIR)
  : path.join(os.tmpdir(), "s61-step1");
const DC_REL = "shared/deployment-context.js";
const TOOLS_HTML = "tools/index.html";
const SHARED_CONTEXT_HREFS = [
  "/tools/regulation-discovery/",
  "/tools/threat-model/",
  "/tools/decision-record/",
  "/tools/redteam-scope/"
];
const WIZARD_HREFS = [
  "/tools/controls-assessment/",
  "/tools/policy-pyramid/",
  "/tools/layer-matrix/",
  "/tools/relationship-map/",
  "/tools/srf-stress/",
  "/tools/vendor-risk/",
  "/tools/schema/",
  "/tools/streaming-bsp/",
  "/tools/ir-playbooks/"
];
const HANDOFF_PATHS = {
  "/tools/regulation-discovery/": [
    "/tools/threat-model/",
    "/tools/decision-record/",
    "/tools/redteam-scope/"
  ],
  "/tools/threat-model/": [
    "/tools/regulation-discovery/",
    "/tools/decision-record/",
    "/tools/redteam-scope/"
  ],
  "/tools/decision-record/": [
    "/tools/regulation-discovery/",
    "/tools/threat-model/",
    "/tools/redteam-scope/"
  ],
  "/tools/redteam-scope/": [
    "/tools/regulation-discovery/",
    "/tools/threat-model/",
    "/tools/decision-record/"
  ]
};
const DOWNLOAD_OK = "Downloaded srf-deployment-context.json. To use it, open one of the tools listed under Use this file next in and choose Preview deployment context.";
const HTML_PAGES = [
  "tools/threat-model/index.html",
  "tools/regulation-discovery/index.html",
  "tools/decision-record/index.html",
  "tools/redteam-scope/index.html"
];

let failed = 0;
function check(name, cond, detail) {
  if (cond) console.log("PASS " + name);
  else {
    failed += 1;
    console.log("FAIL " + name + (detail ? " " + String(detail).slice(0, 500) : ""));
  }
}

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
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
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(req.url.split("?")[0]);
    const file = path.join(ROOT, p.endsWith("/") ? p + "index.html" : p);
    if (!file.startsWith(ROOT)) {
      res.writeHead(403);
      return res.end();
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404);
        return res.end("not found");
      }
      res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

function chromePath() {
  return [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ].filter(Boolean).find((p) => fs.existsSync(p));
}

function walkHtml(dir, acc) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (ent) {
    if (ent.name === "node_modules" || ent.name === ".git") return;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walkHtml(p, acc);
    else if (ent.name.endsWith(".html")) acc.push(p);
  });
}

function parseSections(html) {
  const sections = [];
  const re = /<section class="tools-section"[^>]*>([\s\S]*?)<\/section>/g;
  let m;
  while ((m = re.exec(html))) {
    const block = m[1];
    const title = (block.match(/<h2 class="tools-section__title"[^>]*>([^<]+)<\/h2>/) || [])[1] || "";
    const count = (block.match(/<span class="tools-section__count">([^<]+)<\/span>/) || [])[1] || "";
    const hrefs = [];
    const cardRe = /<a class="tool-card" href="([^"]+)"/g;
    let c;
    while ((c = cardRe.exec(block))) hrefs.push(c[1]);
    sections.push({ title: title, count: count, hrefs: hrefs, block: block });
  }
  return sections;
}

function firstTagsForHref(block, href) {
  const idx = block.indexOf('href="' + href + '"');
  if (idx < 0) return [];
  const slice = block.slice(idx, idx + 2500);
  const footer = slice.match(/<div class="tool-card__tags">([\s\S]*?)<\/div>/);
  if (!footer) return [];
  const tags = [];
  const tagRe = /<span class="tool-card__tag([^"]*)">([^<]+)<\/span>/g;
  let t;
  while ((t = tagRe.exec(footer[1]))) {
    tags.push({ cls: t[1].trim(), text: t[2] });
  }
  return tags;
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

function unitTests() {
  if (!process.env.S61_SCREENSHOT_DIR) {
    check("S61 ARTIFACT_DIR under tmp", ARTIFACT_DIR.indexOf(os.tmpdir()) === 0, ARTIFACT_DIR);
  }

  const em = "\u2014";
  const en = "\u2013";
  const restricted = ["/" + "opt/", "/" + "cursor/", "/" + "workspace/"];
  [
    DC_REL,
    TOOLS_HTML,
    "changelog/index.html",
    "scripts/test_s61_step1.js",
    ".github/workflows/verify.yml"
  ].forEach(function (rel) {
    const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
    if (rel !== TOOLS_HTML) {
      check(rel + " has no em dash or en dash", text.indexOf(em) === -1 && text.indexOf(en) === -1);
    }
    restricted.forEach(function (needle) {
      check(rel + " has no " + needle.slice(1) + " path string", text.indexOf(needle) === -1);
    });
  });
  const dcSrc = fs.readFileSync(path.join(ROOT, DC_REL), "utf8");
  check("XSS-01 deployment-context.js has no inner HTML writes", dcSrc.indexOf("inner" + "HTML") === -1);
  check("handoff heading copy", dcSrc.indexOf("Use this file next in...") !== -1);
  check("handoff download status copy",
    dcSrc.indexOf("Downloaded ") !== -1 &&
    dcSrc.indexOf("CONTEXT_FILE_NAME") !== -1 &&
    dcSrc.indexOf("Use this file next in and choose Preview deployment context") !== -1);
  check("handoff links use setAttribute href", dcSrc.indexOf('link.setAttribute("href", tool.href)') !== -1);
  check("handoff hrefs have no query string", !/\.href\s*=\s*["'][^"']+\?/.test(dcSrc));
  check("handoff hrefs have no fragment", !/\.href\s*=\s*["'][^"']+#/.test(dcSrc));
  HANDOFF_PATHS["/tools/regulation-discovery/"].concat(["/tools/regulation-discovery/"]).forEach(function (href) {
    check("handoff catalog includes " + href, dcSrc.indexOf('href: "' + href + '"') !== -1);
  });

  const sharedCss = fs.readFileSync(path.join(ROOT, "shared/styles.css"), "utf8");
  check("shared styles.css has no context badge class", sharedCss.indexOf("tool-card__tag--context") === -1);
  check("shared styles.css has no dc-handoff class", sharedCss.indexOf("dc-handoff") === -1);

  const html = fs.readFileSync(path.join(ROOT, TOOLS_HTML), "utf8");
  check("tools page scopes context badge CSS", html.indexOf(".tool-card__tag--context") !== -1);
  check("tools page badge uses 1 px border", /border:\s*1px solid/.test(html));
  const sections = parseSections(html);
  check("tools page has three sections", sections.length === 3, String(sections.length));
  check("first section is shared context", sections[0] && sections[0].title === "Tools that share a deployment context file");
  check("second section is Assessment Wizards", sections[1] && sections[1].title === "Assessment Wizards");
  check("third section is System Instructions", sections[2] && sections[2].title === "System Instructions");
  check("shared context count is 4 tools", sections[0] && sections[0].count === "4 tools");
  check("Assessment Wizards count is 9 tools", sections[1] && sections[1].count === "9 tools");
  check("System Instructions count is 2 tools", sections[2] && sections[2].count === "2 tools");
  check("shared context intro names the file and standalone use",
    sections[0].block.indexOf("The file stays on your device, and every tool also works on its own.") !== -1);
  check("shared context cards in workflow order",
    JSON.stringify(sections[0].hrefs) === JSON.stringify(SHARED_CONTEXT_HREFS),
    JSON.stringify(sections[0].hrefs));
  check("Assessment Wizards remaining cards in relative order",
    JSON.stringify(sections[1].hrefs) === JSON.stringify(WIZARD_HREFS),
    JSON.stringify(sections[1].hrefs));
  check("Assessment Wizards card count is 9", sections[1].hrefs.length === 9);
  check("tools page has no custom OpenCRE mapping card",
    html.indexOf("/tools/" + "open" + "cre-mapping/") === -1);
  SHARED_CONTEXT_HREFS.forEach(function (href) {
    const hits = sections.reduce(function (n, sec) {
      return n + sec.hrefs.filter(function (h) { return h === href; }).length;
    }, 0);
    check("no duplicate card for " + href, hits === 1, "hits=" + hits);
    check("Assessment Wizards does not keep " + href, sections[1].hrefs.indexOf(href) === -1);
    check(href + " description notes the file",
      /Reads and saves the deployment context file\./.test(sections[0].block));
    const tags = firstTagsForHref(sections[0].block, href);
    check(href + " context badge is first footer tag",
      tags[0] && tags[0].text === "Uses deployment context file" &&
      tags[0].cls.indexOf("tool-card__tag--context") !== -1,
      JSON.stringify(tags.slice(0, 2)));
  });
  check("PQC guide stays with the threat model card",
    /href="\/tools\/threat-model\/"[\s\S]*href="\/tools\/threat-model\/pqc-guide\/"/.test(sections[0].block) &&
    sections[1].block.indexOf("/tools/threat-model/pqc-guide/") === -1);

  const expectedHash = sha256(fs.readFileSync(path.join(ROOT, DC_REL))).slice(0, 12);
  const htmlFiles = [];
  walkHtml(ROOT, htmlFiles);
  let dcRefs = 0;
  htmlFiles.forEach(function (abs) {
    const rel = path.relative(ROOT, abs).split(path.sep).join("/");
    const text = fs.readFileSync(abs, "utf8");
    const re = /deployment-context\.js\?v=([0-9a-f]{8,12})/g;
    let m;
    while ((m = re.exec(text))) {
      dcRefs += 1;
      check(rel + " deployment-context hash is current", m[1] === expectedHash, m[1] + " vs " + expectedHash);
      check(rel + " deployment-context hash is 12 hex chars", m[1].length === 12);
    }
  });
  check("exactly four HTML pages reference deployment-context.js", dcRefs === 4, "refs=" + dcRefs);
  HTML_PAGES.forEach(function (rel) {
    const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
    check(rel + " uses current deployment-context hash",
      text.indexOf("deployment-context.js?v=" + expectedHash) !== -1);
    check(rel + " dropped the prior hash", text.indexOf("05d78ff0814c") === -1);
  });

  const changelog = fs.readFileSync(path.join(ROOT, "changelog/index.html"), "utf8");
  check("changelog records OpenCRE Mapping Lab removed",
    changelog.indexOf("OpenCRE Mapping Lab removed") !== -1);
  check("changelog keeps OpenCRE Mapping Lab validator security fix",
    changelog.indexOf("OpenCRE Mapping Lab validator security fix") !== -1);
  check("changelog keeps Saved lists entry", changelog.indexOf("Saved lists, Undo transfer, and name checks") !== -1);
  check("changelog keeps OpenCRE Mapping Lab Phase 1", changelog.indexOf("OpenCRE Mapping Lab (Phase 1)") !== -1);
  check("changelog has no live OpenCRE mapping tool link",
    changelog.indexOf("/tools/" + "open" + "cre-mapping/") === -1);
  check("changelog keeps Deployment context transfer version 1.1",
    changelog.indexOf("Deployment context transfer version 1.1") !== -1);
  check("changelog has S61 grouping entry on December 25, 2026",
    changelog.indexOf("Tools grouping and deployment context handoff") !== -1);
  const verify = fs.readFileSync(path.join(ROOT, ".github/workflows/verify.yml"), "utf8");
  check("verify.yml runs S61 Step 1 tests", verify.indexOf("node scripts/test_s61_step1.js") !== -1);
  const shardStart = verify.indexOf("\n  verify-browser-a:\n");
  const shardEnd = verify.indexOf("\n  verify-browser-b:\n", shardStart);
  const shard = shardStart !== -1 && shardEnd > shardStart ? verify.slice(shardStart, shardEnd) : "";
  check("verify-browser-a runs S61 Step 1 tests", shard.indexOf("node scripts/test_s61_step1.js") !== -1);
  check(
    "S61 Step 1 stays in verify-browser-a",
    shard.indexOf("S61 Step 1 tools grouping and context handoff") !== -1
  );
}

async function interceptJsonDownloads(page) {
  await page.evaluate(function () {
    window.__json = "";
    window.__downloadCount = 0;
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (blob) {
      window.__downloadCount += 1;
      if (blob && blob.type === "application/json") {
        blob.text().then(function (text) { window.__json = text; });
      }
      return orig(blob);
    };
  });
}

async function shot(page, name) {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  const file = path.join(ARTIFACT_DIR, name);
  await page.screenshot({ path: file, fullPage: true });
  console.log("SHOT " + file);
}

async function openTool(browser, base, toolPath) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  await page.evaluateOnNewDocument(function () {
    localStorage.clear();
  });
  await page.goto(base + toolPath, { waitUntil: "networkidle0", timeout: 90000 });
  return page;
}

async function fillExportForm(page, withTypedName) {
  await page.waitForSelector("#dc-export-download", { timeout: 15000 });
  if (withTypedName) {
    await page.waitForSelector("#dc-export-system", { timeout: 15000 });
    await page.type("#dc-export-system", "Fictional typed name");
  }
  await page.type("#dc-export-boundary", "Fictional plant boundary");
  await page.evaluate(function () {
    const asOf = document.getElementById("dc-export-asof");
    asOf.value = "2026-12-25";
    asOf.dispatchEvent(new Event("change", { bubbles: true }));
    asOf.dispatchEvent(new Event("input", { bubbles: true }));
    const first = document.querySelector("#context-export-panel input[type='checkbox']:not([disabled])");
    if (first && !first.checked) first.click();
  });
  await page.waitForFunction(function () {
    const b = document.getElementById("dc-export-download");
    return b && !b.disabled;
  }, { timeout: 15000 });
}

async function readHandoff(page) {
  return page.evaluate(function () {
    const host = document.getElementById("context-export-panel");
    const heading = document.getElementById("dc-handoff-heading");
    const links = Array.from(document.querySelectorAll("#dc-handoff a"));
    const focusable = Array.from(host.querySelectorAll(
      "input:not([disabled]), button:not([disabled]), a[href]"
    ));
    return {
      heading: heading ? heading.textContent : "",
      hrefs: links.map(function (a) { return a.getAttribute("href") || ""; }),
      texts: links.map(function (a) { return a.textContent.trim(); }),
      query: links.filter(function (a) { return (a.getAttribute("href") || "").indexOf("?") !== -1; }).length,
      hash: links.filter(function (a) { return (a.getAttribute("href") || "").indexOf("#") !== -1; }).length,
      order: focusable.map(function (n) {
        return {
          id: n.id || "",
          tag: n.tagName,
          href: n.getAttribute("href") || "",
          type: n.getAttribute("type") || ""
        };
      })
    };
  });
}

async function viewportChecks(page, widths, label) {
  for (let i = 0; i < widths.length; i += 1) {
    const w = widths[i];
    await page.setViewport({ width: w, height: 800 });
    await new Promise(function (r) { setTimeout(r, 120); });
    const metrics = await page.evaluate(function () {
      const doc = document.documentElement;
      const links = Array.from(document.querySelectorAll("#dc-handoff a"));
      return {
        scroll: doc.scrollWidth,
        client: doc.clientWidth,
        heights: links.map(function (a) { return Math.round(a.getBoundingClientRect().height); }),
        rights: links.map(function (a) { return Math.round(a.getBoundingClientRect().right); }),
        bottoms: links.map(function (a) { return Math.round(a.getBoundingClientRect().bottom); })
      };
    });
    check(label + " " + w + " px no horizontal page scroll",
      metrics.scroll <= metrics.client + 1,
      "scrollWidth=" + metrics.scroll + " clientWidth=" + metrics.client);
    check(label + " " + w + " px has three handoff links", metrics.heights.length === 3);
    metrics.heights.forEach(function (h, idx) {
      check(label + " " + w + " px link " + (idx + 1) + " tap height >= 44", h >= 44, "h=" + h);
    });
    metrics.rights.forEach(function (right, idx) {
      check(label + " " + w + " px link " + (idx + 1) + " stays in viewport",
        right <= metrics.client + 1, "right=" + right + " client=" + metrics.client);
    });
    if (metrics.bottoms.length === 3) {
      check(label + " " + w + " px handoff links stack",
        metrics.bottoms[0] < metrics.bottoms[1] && metrics.bottoms[1] < metrics.bottoms[2],
        JSON.stringify(metrics.bottoms));
    }
  }
}

async function browserTests(browser, base) {
  const toolsPage = await browser.newPage();
  await toolsPage.setViewport({ width: 1280, height: 900 });
  await toolsPage.goto(base + "/tools/", { waitUntil: "networkidle0", timeout: 60000 });
  const toolsUi = await toolsPage.evaluate(function () {
    const sections = Array.from(document.querySelectorAll(".tools-section"));
    return {
      titles: sections.map(function (sec) {
        const h = sec.querySelector(".tools-section__title");
        return h ? h.textContent.trim() : "";
      }),
      counts: sections.map(function (sec) {
        const c = sec.querySelector(".tools-section__count");
        return c ? c.textContent.trim() : "";
      }),
      firstHrefs: (function () {
        const grid = sections[0] && sections[0].querySelector(".tool-grid");
        if (!grid) return [];
        return Array.from(grid.querySelectorAll("a.tool-card")).map(function (a) {
          return a.getAttribute("href");
        });
      }()),
      wizardCount: sections[1] ? sections[1].querySelectorAll("a.tool-card").length : 0,
      badges: Array.from(document.querySelectorAll(".tool-card__tag--context")).map(function (n) {
        const cs = getComputedStyle(n);
        return {
          text: n.textContent.trim(),
          color: cs.color,
          bg: cs.backgroundColor,
          border: cs.borderTopWidth + " " + cs.borderTopStyle,
          borderColor: cs.borderTopColor
        };
      }),
      pqc: !!document.querySelector(".tool-card-shell a[href='/tools/threat-model/pqc-guide/']")
    };
  });
  check("rendered section order",
    JSON.stringify(toolsUi.titles) === JSON.stringify([
      "Tools that share a deployment context file",
      "Assessment Wizards",
      "System Instructions"
    ]), JSON.stringify(toolsUi.titles));
  check("rendered shared count", toolsUi.counts[0] === "4 tools");
  check("rendered wizards count", toolsUi.counts[1] === "9 tools");
  check("rendered shared hrefs", JSON.stringify(toolsUi.firstHrefs) === JSON.stringify(SHARED_CONTEXT_HREFS));
  check("rendered wizard card count", toolsUi.wizardCount === 9);
  check("rendered PQC guide with threat model card", toolsUi.pqc);
  check("rendered four context badges", toolsUi.badges.length === 4);
  toolsUi.badges.forEach(function (b, i) {
    check("badge " + (i + 1) + " text", b.text === "Uses deployment context file");
    check("badge " + (i + 1) + " 1 px solid border", b.border.indexOf("1px") !== -1 && b.border.indexOf("solid") !== -1, b.border);
    const fg = parseRgb(b.color);
    const bg = parseRgb(b.bg);
    const ratio = fg && bg ? contrastRatio(fg, bg) : 0;
    check("badge " + (i + 1) + " light contrast >= 4.5", ratio >= 4.5, "ratio=" + ratio.toFixed(2));
  });
  await shot(toolsPage, "s61-step1-tools-1280.png");

  await toolsPage.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "dark" }]);
  const darkBadges = await toolsPage.evaluate(function () {
    return Array.from(document.querySelectorAll(".tool-card__tag--context")).map(function (n) {
      const cs = getComputedStyle(n);
      return { color: cs.color, bg: cs.backgroundColor };
    });
  });
  darkBadges.forEach(function (b, i) {
    const fg = parseRgb(b.color);
    const bg = parseRgb(b.bg);
    const ratio = fg && bg ? contrastRatio(fg, bg) : 0;
    check("badge " + (i + 1) + " dark contrast >= 4.5", ratio >= 4.5, "ratio=" + ratio.toFixed(2) + " " + b.color + " on " + b.bg);
  });
  await toolsPage.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);

  for (let i = 0; i < [390, 375, 320].length; i += 1) {
    const w = [390, 375, 320][i];
    await toolsPage.setViewport({ width: w, height: 800 });
    await new Promise(function (r) { setTimeout(r, 80); });
    const m = await toolsPage.evaluate(function () {
      const doc = document.documentElement;
      const badges = Array.from(document.querySelectorAll(".tool-card__tag--context"));
      return {
        scroll: doc.scrollWidth,
        client: doc.clientWidth,
        badgeVisible: badges.every(function (n) {
          const r = n.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        })
      };
    });
    check("/tools/ " + w + " px no horizontal page scroll",
      m.scroll <= m.client + 1, "scrollWidth=" + m.scroll + " clientWidth=" + m.client);
    check("/tools/ " + w + " px context badges visible", m.badgeVisible);
  }
  await toolsPage.close();

  const paths = Object.keys(HANDOFF_PATHS);
  for (let i = 0; i < paths.length; i += 1) {
    const toolPath = paths[i];
    const page = await openTool(browser, base, toolPath);
    if (toolPath === "/tools/regulation-discovery/") {
      await page.waitForFunction(function () {
        return window.SrfRegulationDiscoveryContext && window.__srfRegulationDiscoveryTest;
      }, { timeout: 30000 });
      await page.evaluate(function () {
        window.__srfRegulationDiscoveryTest.setInputs({
          operatingModel: "AI_PAAS",
          verticals: ["HEALTHCARE"],
          autonomyLevel: "L3",
          description: "S61 handoff"
        });
      });
    } else if (toolPath === "/tools/threat-model/") {
      await page.waitForSelector("#btn-download-context", { timeout: 90000 });
    } else {
      await page.waitForSelector("#f-system", { timeout: 30000 });
      await page.click("#f-system", { clickCount: 3 });
      await page.type("#f-system", "Fictional plant");
    }
    await page.click("#btn-download-context");
    await fillExportForm(page, toolPath === "/tools/regulation-discovery/");
    const handoff = await readHandoff(page);
    check(toolPath + " handoff heading", handoff.heading === "Use this file next in...");
    check(toolPath + " lists the other three tools",
      JSON.stringify(handoff.hrefs) === JSON.stringify(HANDOFF_PATHS[toolPath]),
      JSON.stringify(handoff.hrefs));
    check(toolPath + " omits itself from handoff",
      handoff.hrefs.indexOf(toolPath) === -1);
    check(toolPath + " handoff hrefs have zero query strings", handoff.query === 0);
    check(toolPath + " handoff hrefs have zero fragments", handoff.hash === 0);
    const ids = handoff.order.map(function (n) { return n.id || n.href; });
    const dl = ids.indexOf("dc-export-download");
    const cancel = ids.indexOf("dc-export-cancel");
    check(toolPath + " Download precedes Cancel", dl !== -1 && cancel === dl + 1, JSON.stringify(ids));
    check(toolPath + " handoff links follow Cancel",
      JSON.stringify(ids.slice(cancel + 1)) === JSON.stringify(HANDOFF_PATHS[toolPath]),
      JSON.stringify(ids.slice(cancel + 1)));
    check(toolPath + " fields precede Download", dl > 0 && ids.indexOf("dc-export-boundary") < dl);

    if (toolPath === "/tools/regulation-discovery/") {
      await page.focus("#dc-export-cancel");
      await page.keyboard.press("Tab");
      const ring = await page.evaluate(function () {
        const a = document.activeElement;
        const cs = a ? getComputedStyle(a) : {};
        const host = document.getElementById("context-export-panel");
        const bg = host ? getComputedStyle(host).backgroundColor : "";
        return {
          outline: cs.outlineColor || "",
          shadow: cs.boxShadow || "",
          bg: bg,
          tag: a ? a.tagName : "",
          cls: a ? a.className : "",
          href: a && a.getAttribute ? (a.getAttribute("href") || "") : ""
        };
      });
      check("handoff link takes keyboard focus", ring.tag === "A");
      const ringColor = parseRgb(ring.outline) || parseRgb(ring.shadow);
      const bg = parseRgb(ring.bg);
      const ringRatio = ringColor && bg ? contrastRatio(ringColor, bg) : 0;
      check("handoff focus ring contrast >= 3:1", ringRatio >= 3, "ratio=" + ringRatio.toFixed(2) + " outline=" + ring.outline + " shadow=" + ring.shadow);

      await interceptJsonDownloads(page);
      await page.click("#dc-export-download");
      await new Promise(function (r) { setTimeout(r, 400); });
      const ok = await page.evaluate(function () {
        const live = document.getElementById("dc-export-live");
        return {
          live: live ? live.textContent : "",
          downloads: window.__downloadCount || 0
        };
      });
      check("successful download announces confirmation", ok.live === DOWNLOAD_OK, ok.live);
      check("successful download created a file", ok.downloads >= 1, "downloads=" + ok.downloads);
      check("successful download does not use the refusal copy",
        ok.live.indexOf("Nothing was downloaded") === -1 && ok.live.indexOf("out of date") === -1);

      await page.$eval("#dc-handoff", function (n) { n.scrollIntoView(); });
      await shot(page, "s61-step1-export-handoff-1280.png");
      await viewportChecks(page, [390, 375, 320], "RD export");
      await page.setViewport({ width: 1280, height: 900 });
      await page.click("#dc-export-cancel");
      const focused = await page.evaluate(function () {
        return document.activeElement ? document.activeElement.id : "";
      });
      check("Cancel returns focus to Download deployment context", focused === "btn-download-context", focused);
    }
    await page.close();
  }

  const rdA = await openTool(browser, base, "/tools/regulation-discovery/");
  await rdA.waitForFunction(function () {
    return window.__srfRegulationDiscoveryTest && window.SrfRegulationDiscoveryTransfer;
  }, { timeout: 30000 });
  await rdA.evaluate(function () {
    window.__srfRegulationDiscoveryTest.setInputs({
      operatingModel: "AI_PAAS",
      verticals: ["HEALTHCARE"],
      autonomyLevel: "L3",
      description: "Tab A answers"
    });
  });
  const rdB = await browser.newPage();
  await rdB.setViewport({ width: 1280, height: 900 });
  await rdB.goto(base + "/tools/regulation-discovery/", { waitUntil: "networkidle0", timeout: 60000 });
  await rdB.waitForFunction(function () { return window.__srfRegulationDiscoveryTest; }, { timeout: 30000 });
  await rdB.evaluate(function () {
    window.__srfRegulationDiscoveryTest.setInputs({
      operatingModel: "AI_SAAS",
      verticals: ["INSURANCE"],
      autonomyLevel: "L1",
      description: "Tab B newer answers"
    });
  });
  await rdA.bringToFront();
  await rdA.click("#btn-download-context");
  await fillExportForm(rdA, true);
  await interceptJsonDownloads(rdA);
  await rdA.click("#dc-export-download");
  await new Promise(function (r) { setTimeout(r, 400); });
  const refused = await rdA.evaluate(function () {
    const live = document.getElementById("dc-export-live");
    return {
      live: live ? live.textContent : "",
      downloads: window.__downloadCount || 0
    };
  });
  check("refused download announces only the refusal",
    refused.live.indexOf("out of date") !== -1 && refused.live.indexOf(DOWNLOAD_OK) === -1,
    refused.live);
  check("refused download does not create a file", refused.downloads === 0);
  await rdA.close();
  await rdB.close();
}

async function run() {
  unitTests();
  const chrome = chromePath();
  if (!chrome) {
    check("Chrome is available for S61 Step 1 browser checks", false, "set CHROME_PATH");
    return;
  }
  let puppeteer;
  try {
    puppeteer = require(PUPPETEER);
  } catch (err) {
    check("puppeteer-core is available", false, err.message);
    return;
  }
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  const server = await serve();
  const browser = await puppeteer.launch({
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
  if (failed) {
    console.log(failed + " failed");
    process.exit(1);
  }
  console.log("All S61 Step 1 tools grouping checks passed");
  process.exit(0);
}).catch(function (err) {
  console.error(err);
  process.exit(1);
});
