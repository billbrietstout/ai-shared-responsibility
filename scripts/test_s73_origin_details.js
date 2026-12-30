#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const ARTIFACT_DIR = process.env.S73_SCREENSHOT_DIR
  ? path.resolve(process.env.S73_SCREENSHOT_DIR)
  : path.join(os.tmpdir(), "s73-origin-details");

const HEALTHCARE_LABEL = "Site-defined healthcare specialization of AI System Governance. Not a CoSAI Shared Responsibility Framework (SRF) persona.";
const EXTENSION_LABEL = "Site extension persona (proposed extension). Not part of the official CoSAI Shared Responsibility Framework (SRF) release.";
const CORE_FORBIDDEN = [
  "Site-defined healthcare specialization",
  "Site extension persona",
  "Not a CoSAI Shared Responsibility Framework (SRF) persona.",
  "Not part of the official CoSAI Shared Responsibility Framework (SRF) release."
];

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

async function detailsState(page) {
  return page.evaluate(function () {
    const body = document.getElementById("details-body");
    const chain = document.getElementById("details-chain");
    const panel = document.querySelector(".details");
    const labels = Array.from(document.querySelectorAll("[data-origin-label]")).map(function (el) {
      return el.textContent || "";
    });
    return {
      heading: (document.getElementById("details-heading") || {}).textContent || "",
      kind: (document.getElementById("details-kind") || {}).textContent || "",
      bodyHidden: !body || body.hidden,
      panelHidden: !panel || panel.hidden,
      chainOpen: !!(document.getElementById("copy-chain") && !document.getElementById("copy-chain").hidden),
      labels: labels,
      bodyText: body ? body.innerText : "",
      chainText: chain ? chain.innerText : ""
    };
  });
}

async function clickAccountableCard(page, title) {
  const clicked = await page.evaluate(function (want) {
    const titles = Array.from(document.querySelectorAll('#chain-board [data-column="accountable"] .chain-card__title'));
    const hit = titles.filter(function (el) { return (el.textContent || "").indexOf(want) !== -1; })[0];
    if (!hit) return false;
    const button = hit.closest("button");
    if (!button) return false;
    button.click();
    return true;
  }, title);
  check("clicked accountable card " + title, clicked);
  await page.waitForTimeout(400);
}

async function shootDetails(page, filename) {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  const marker = page.locator("[data-origin-label], #details-heading").first();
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

function expectLabel(name, state, expected) {
  const joined = state.labels.join("\n");
  check(name + " details panel is visible", !state.bodyHidden && !state.panelHidden, JSON.stringify({
    bodyHidden: state.bodyHidden,
    panelHidden: state.panelHidden,
    heading: state.heading
  }));
  check(name + " origin label is present", state.labels.length > 0 && joined.indexOf(expected) !== -1, JSON.stringify({
    heading: state.heading,
    labels: state.labels,
    body: state.bodyText.slice(0, 400)
  }));
}

function expectNoLabel(name, state) {
  const blob = (state.labels.join(" ") + " " + state.bodyText + " " + state.chainText);
  const hit = CORE_FORBIDDEN.filter(function (s) { return blob.indexOf(s) !== -1; });
  check(name + " has no origin label node", state.labels.length === 0, JSON.stringify(state.labels));
  check(name + " details text has no origin label wording", hit.length === 0, hit.join(" | ") + " " + blob.slice(0, 400));
}

async function main() {
  const src = fs.readFileSync(path.join(ROOT, "tools/relationship-map/app.js"), "utf8");
  check("app.js origin helper reads origin_class", src.indexOf('a.origin_class !== "site_defined"') !== -1);
  check("app.js origin helper is used on the chain details path", /function renderChainDetails[\s\S]*appendPersonaOriginLabel/.test(src));
  check("app.js origin helper is used on the non-chain details path", /attrs\.kind === "persona"[\s\S]{0,80}appendPersonaOriginLabel/.test(src));
  check("app.js does not assign origin label through innerHTML", !/innerHTML\s*=\s*[^\n]*origin/.test(src));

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
    const extChain = await openMap(browser, origin, "?type=persona&node=sovereign-participant-node");
    let state = await detailsState(extChain);
    check("extension with chain open: chain is open", state.chainOpen, JSON.stringify(state));
    check("extension with chain open: heading is Sovereign Participant Node", state.heading.indexOf("Sovereign Participant Node") !== -1, state.heading);
    expectLabel("extension with chain open", state, EXTENSION_LABEL);
    await shootDetails(extChain, "map-details-extension-chain-1280.png");
    await extChain.close();

    const extNoChain = await openMap(browser, origin, "?type=persona&node=sovereign-participant-node&view=context");
    state = await detailsState(extNoChain);
    check("extension without chain: chain is closed", !state.chainOpen, JSON.stringify(state));
    check("extension without chain: heading is Sovereign Participant Node", state.heading.indexOf("Sovereign Participant Node") !== -1, state.heading);
    expectLabel("extension without chain", state, EXTENSION_LABEL);
    await extNoChain.close();

    const healthChain = await openMap(browser, origin, "?type=control&node=healthcare:SRF-L1-DEV-001&view=list");
    await healthChain.waitForSelector('#chain-board [data-column="accountable"] .chain-card__title', { timeout: 30000 });
    await clickAccountableCard(healthChain, "Clinical AI Governance");
    state = await detailsState(healthChain);
    check("healthcare with chain open: chain is open", state.chainOpen, JSON.stringify(state));
    check("healthcare with chain open: heading is Clinical AI Governance", state.heading.indexOf("Clinical AI Governance") !== -1, state.heading);
    expectLabel("healthcare with chain open", state, HEALTHCARE_LABEL);
    await shootDetails(healthChain, "map-details-healthcare-chain-1280.png");
    await healthChain.close();

    const healthNoChain = await openMap(browser, origin, "?type=persona&node=clinical-ai-governance");
    state = await detailsState(healthNoChain);
    check("healthcare without chain: chain is closed", !state.chainOpen, JSON.stringify(state));
    check("healthcare without chain: heading is Clinical AI Governance", state.heading.indexOf("Clinical AI Governance") !== -1, state.heading);
    expectLabel("healthcare without chain", state, HEALTHCARE_LABEL);
    await healthNoChain.close();

    const coreChain = await openMap(browser, origin, "?type=persona&node=application-developer");
    state = await detailsState(coreChain);
    check("core with chain open: chain is open", state.chainOpen, JSON.stringify(state));
    check("core with chain open: heading is Application Developer", state.heading.indexOf("Application Developer") !== -1, state.heading);
    expectNoLabel("core with chain open", state);
    await shootDetails(coreChain, "map-details-core-chain-1280.png");
    await coreChain.close();

    const coreNoChain = await openMap(browser, origin, "?type=persona&node=application-developer&view=context");
    state = await detailsState(coreNoChain);
    check("core without chain: chain is closed", !state.chainOpen, JSON.stringify(state));
    check("core without chain: heading is Application Developer", state.heading.indexOf("Application Developer") !== -1, state.heading);
    expectNoLabel("core without chain", state);
    await coreNoChain.close();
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
