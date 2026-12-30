#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const ARTIFACT_DIR = process.env.S92_SCREENSHOT_DIR
  ? path.resolve(process.env.S92_SCREENSHOT_DIR)
  : path.join(os.tmpdir(), "s92-glance-details");

let failed = 0;
let passed = 0;

function check(name, cond, detail) {
  if (cond) {
    passed += 1;
    console.log("PASS " + name);
  } else {
    failed += 1;
    console.log("FAIL " + name + (detail ? " " + String(detail).slice(0, 800) : ""));
  }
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
    ".mjs": "application/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".woff2": "font/woff2",
    ".ico": "image/x-icon"
  };
  const server = http.createServer(function (req, res) {
    let rel = decodeURIComponent((req.url || "/").split("?")[0]);
    if (rel.endsWith("/")) rel += "index.html";
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT)) {
      res.writeHead(403);
      return res.end();
    }
    fs.readFile(file, function (err, data) {
      if (err) {
        res.writeHead(404);
        return res.end("not found");
      }
      res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
      res.end(data);
    });
  });
  return new Promise(function (resolve) {
    server.listen(0, "127.0.0.1", function () { resolve(server); });
  });
}

async function openMap(browser, origin, query) {
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.route("**/*", async function (route) {
    const url = route.request().url();
    if (url.indexOf("127.0.0.1") !== -1 || url.indexOf("localhost") !== -1 || url.indexOf("data:") === 0) {
      return route.continue();
    }
    return route.abort();
  });
  await page.goto(origin + "/tools/relationship-map/" + (query || ""), {
    waitUntil: "domcontentloaded",
    timeout: 60000
  });
  await page.waitForSelector('#map-status[data-ready="true"]', { timeout: 60000 });
  await page.waitForFunction(function () {
    const el = document.getElementById("map-status");
    return el && (el.dataset.opencre === "ready" || el.dataset.opencre === "unavailable");
  }, { timeout: 60000 });
  return page;
}

function glanceFromDom() {
  const heads = Array.from(document.querySelectorAll("#details-glance"));
  const texts = heads.map(function (h) {
    return Array.from(h.parentNode.querySelectorAll("p")).map(function (p) {
      return p.textContent || "";
    }).join("\n");
  });
  const about = document.getElementById("details-about");
  const meta = document.getElementById("details-metadata");
  return {
    heading: (document.getElementById("details-heading") || {}).textContent || "",
    kind: (document.getElementById("details-kind") || {}).textContent || "",
    count: heads.length,
    text: texts.join("\n---\n"),
    about: about && about.parentNode ? about.parentNode.innerText : "",
    meta: meta && meta.parentNode ? meta.parentNode.innerText : "",
    live: (document.getElementById("copy-status") || {}).textContent || "",
    origin: Array.from(document.querySelectorAll("[data-origin-label]")).map(function (el) {
      return el.textContent || "";
    })
  };
}

async function clickCard(page, column, title) {
  const clicked = await page.evaluate(function (args) {
    const titles = Array.from(document.querySelectorAll('#chain-board [data-column="' + args.col + '"] .chain-card__title'));
    const hit = titles.filter(function (el) { return (el.textContent || "").indexOf(args.want) !== -1; })[0];
    if (!hit) return false;
    const button = hit.closest("button");
    if (!button) return false;
    button.click();
    return true;
  }, { col: column, want: title });
  check("clicked " + column + " card " + title, clicked);
  await page.waitForTimeout(400);
}

async function clickFirstCard(page, column) {
  const title = await page.evaluate(function (col) {
    const btn = document.querySelector('#chain-board [data-column="' + col + '"] button[data-chain-id]');
    if (!btn) return "";
    btn.click();
    const t = btn.querySelector(".chain-card__title");
    return (t && t.textContent) || btn.textContent || "";
  }, column);
  await page.waitForTimeout(400);
  return title;
}

async function shootDetails(page, filename) {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  const marker = page.locator("#details-heading, #details-glance").first();
  if (await marker.count()) {
    await marker.scrollIntoViewIfNeeded();
  }
  const box = await page.locator(".details").boundingBox();
  if (!box) return;
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, filename),
    clip: {
      x: Math.max(0, box.x),
      y: Math.max(0, box.y),
      width: Math.min(box.width, 1280),
      height: Math.min(box.height, 900)
    }
  });
}

function staleControlGlance(state) {
  return /This control covers/.test(state.text) ||
    /(^|\n)No accountable persona is recorded\.(?!\s+for this card)/.test(state.text);
}

async function main() {
  const src = fs.readFileSync(path.join(ROOT, "tools/relationship-map/app.js"), "utf8");
  check("app.js glanceLines reads the selected card", src.indexOf("function glanceFocusKind") !== -1 && src.indexOf("function glancePersonaLines") !== -1);
  check("app.js replaces the At a glance block on each render", src.indexOf("function appendGlanceBlock") !== -1 && src.indexOf("removeGlanceBlocks") !== -1);
  check("app.js does not assign glance text through innerHTML", !/innerHTML\s*=\s*[^\n]*glance/.test(src));

  const chrome = chromePath();
  if (!chrome) {
    check("Chrome is available", false, "set CHROME_PATH");
    process.exit(1);
  }
  let playwright;
  try {
    playwright = loadPlaywright();
  } catch (err) {
    check("playwright-core is available", false, err.message);
    process.exit(1);
  }

  const server = await serve();
  const origin = "http://127.0.0.1:" + server.address().port;
  const browser = await playwright.chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });

  try {
    const page = await openMap(browser, origin, "?type=control&node=healthcare:SRF-L1-DEV-001&view=list");
    await page.waitForSelector('#chain-board [data-column="accountable"] .chain-card__title', { timeout: 30000 });
    let state = await page.evaluate(glanceFromDom);
    check("control start has one At a glance block", state.count === 1 && /This control covers/.test(state.text), JSON.stringify(state).slice(0, 500));
    await clickCard(page, "accountable", "Clinical AI Governance");
    state = await page.evaluate(glanceFromDom);
    const personaOk = state.count === 1 &&
      state.heading.indexOf("Clinical AI Governance") !== -1 &&
      /is named as accountable/.test(state.text) &&
      /persona assignment/.test(state.text) &&
      !staleControlGlance(state) &&
      state.about.indexOf("This control covers") === -1 &&
      !/Operates at /.test(state.meta);
    check("S92 details at a glance show only the current selection", personaOk, JSON.stringify({
      heading: state.heading,
      count: state.count,
      text: state.text.slice(0, 700),
      about: state.about.slice(0, 240),
      meta: state.meta.slice(0, 240)
    }));
    check("healthcare origin label remains after persona selection", state.origin.some(function (t) {
      return t.indexOf("Site-defined healthcare specialization") !== -1;
    }), JSON.stringify(state.origin));
    await shootDetails(page, "after-persona-from-control-1280.png");

    const riskTitle = await clickFirstCard(page, "risk");
    state = await page.evaluate(glanceFromDom);
    check("control-chain risk card glance names the risk", state.count === 1 && state.text.indexOf("Risk:") === 0 && !staleControlGlance(state) && (riskTitle ? state.heading.indexOf(riskTitle.trim().slice(0, 12)) !== -1 || state.text.indexOf("Risk:") !== -1 : true), JSON.stringify({ heading: state.heading, text: state.text.slice(0, 400), riskTitle: riskTitle.slice(0, 80) }));

    const dutyTitle = await clickFirstCard(page, "obligation");
    state = await page.evaluate(glanceFromDom);
    check("control-chain obligation card glance names the obligation", state.count === 1 && (/Obligation:/.test(state.text) || /Instrument:/.test(state.text)) && !staleControlGlance(state), JSON.stringify({ heading: state.heading, text: state.text.slice(0, 400), dutyTitle: dutyTitle.slice(0, 80) }));
    await page.close();

    const riskPage = await openMap(browser, origin, "?type=risk&node=directpromptinjection&view=list");
    await riskPage.waitForSelector('#chain-board [data-column="accountable"] button[data-chain-id]', { timeout: 30000 });
    await clickFirstCard(riskPage, "accountable");
    state = await riskPage.evaluate(glanceFromDom);
    check("risk-to-persona glance is persona-only", state.count === 1 && !/control applies|controls apply/.test(state.text) && /persona assignment|No control names |is named as accountable/.test(state.text), JSON.stringify(state).slice(0, 500));
    await riskPage.close();

    const dutyPage = await openMap(browser, origin, "?type=obligation&node=obligation:nist-ai-rmf.map-1-1&view=list");
    state = await dutyPage.evaluate(glanceFromDom);
    check("obligation start glance describes the obligation", state.count === 1 && /Obligation:/.test(state.text) && /This obligation is linked to/.test(state.text), JSON.stringify(state).slice(0, 500));
    await clickFirstCard(dutyPage, "control");
    state = await dutyPage.evaluate(glanceFromDom);
    check("obligation-to-control glance describes the control", state.count === 1 && /Control:/.test(state.text) && /This control is linked to/.test(state.text) && !/This obligation is linked to/.test(state.text), JSON.stringify(state).slice(0, 500));
    await dutyPage.close();

    const personaPage = await openMap(browser, origin, "?type=persona&node=application-developer");
    state = await personaPage.evaluate(glanceFromDom);
    check("persona start glance counts Application Developer assignments", state.count === 1 && state.heading.indexOf("Application Developer") !== -1 && /164 persona assignments across 59 controls in this chain/.test(state.text), JSON.stringify(state).slice(0, 700));
    await personaPage.close();
  } finally {
    await browser.close();
    server.close();
  }

  if (failed) {
    console.log("\nFAILED: " + failed + " check(s), " + passed + " passed");
    process.exit(1);
  }
  console.log("\nPASSED: " + passed + " checks");
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
