#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const JS_REL = "shared/hti5-date-gates.js";
const MANIFEST_REL = "data/standards/manifest.json";
const SHOT_DIR = process.env.S86_SCREENSHOT_DIR
  ? path.resolve(process.env.S86_SCREENSHOT_DIR)
  : path.join(os.tmpdir(), "s86-hti5-labels");

let failed = 0;
function check(name, cond, detail) {
  if (cond) console.log("PASS " + name);
  else {
    failed += 1;
    console.log("FAIL " + name + (detail ? " " + String(detail).slice(0, 400) : ""));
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
  ].filter(Boolean).find((p) => fs.existsSync(p));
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
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(req.url.split("?")[0]);
    const file = path.normalize(path.join(ROOT, p.endsWith("/") ? p + "index.html" : p));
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

function loadGates(source) {
  const ctx = { module: { exports: {} }, exports: {} };
  ctx.module.exports = ctx.exports;
  ctx.globalThis = ctx;
  vm.runInNewContext(source, ctx, { filename: JS_REL });
  return ctx.module.exports;
}

async function labelOnPage(browser, base, iso, width) {
  const context = await browser.newContext({
    viewport: { width: width, height: 900 }
  });
  await context.addInitScript((clock) => {
    window.__SRF_NOW = new Date(clock);
  }, iso);
  const page = await context.newPage();
  await page.goto(base + "/regulations/", { waitUntil: "networkidle", timeout: 30000 });
  const card = page.locator("#reg-onc-hti-1");
  await card.waitFor({ timeout: 15000 });
  await card.scrollIntoViewIfNeeded();
  const text = await page.locator("#reg-onc-hti-1 [data-hti5-delayed-label]").innerText();
  return { page: page, context: context, card: card, text: text.trim() };
}

async function main() {
  const src = fs.readFileSync(path.join(ROOT, JS_REL), "utf8");
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, MANIFEST_REL), "utf8"));
  const gates = loadGates(src);
  const record = gates.delayedRecord(manifest.hti5_effective_dates);

  check("served delayed record exists", !!record);
  check("helper source does not hard-code 2027-01-01", src.indexOf("2027-01-01") === -1);
  check("helper compares visitor to effective_date", src.indexOf("visitor < effective") !== -1);

  const beforeIso = "2026-12-31T23:00:00-08:00";
  const afterIso = "2027-01-01T00:00:00-08:00";
  const utcStillBefore = "2027-01-01T07:00:00Z";

  check(
    "JS label before the Pacific date is scheduled",
    gates.labelForDelayed(record, beforeIso) === record.state_label,
    gates.labelForDelayed(record, beforeIso)
  );
  check(
    "JS label from the Pacific date is removed",
    gates.labelForDelayed(record, afterIso) === record.in_effect_label,
    gates.labelForDelayed(record, afterIso)
  );
  check(
    "JS label for UTC January 1 morning that is still December 31 Pacific is scheduled",
    gates.labelForDelayed(record, utcStillBefore) === record.state_label,
    gates.labelForDelayed(record, utcStillBefore)
  );

  const mutatedSrc = src.replace("if (visitor < effective)", "if (true)");
  check("JS mutation rewrites the comparison", mutatedSrc !== src);
  const mutated = loadGates(mutatedSrc);
  check(
    "JS mutation keeps the scheduled label after the date",
    mutated.labelForDelayed(record, afterIso) === record.state_label,
    mutated.labelForDelayed(record, afterIso)
  );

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
  const browser = await playwright.chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });
  const base = "http://127.0.0.1:" + server.address().port;
  fs.mkdirSync(SHOT_DIR, { recursive: true });

  try {
    const shots = [
      { iso: beforeIso, width: 1280, name: "hti5-delayed-before-1280.png", expect: record.state_label },
      { iso: beforeIso, width: 390, name: "hti5-delayed-before-390.png", expect: record.state_label },
      { iso: afterIso, width: 1280, name: "hti5-delayed-after-1280.png", expect: record.in_effect_label },
      { iso: afterIso, width: 390, name: "hti5-delayed-after-390.png", expect: record.in_effect_label }
    ];
    for (const shot of shots) {
      const view = await labelOnPage(browser, base, shot.iso, shot.width);
      check(
        "page " + shot.name + " shows the date-driven label",
        view.text === shot.expect,
        view.text
      );
      const dest = path.join(SHOT_DIR, shot.name);
      await view.card.screenshot({ path: dest });
      check("wrote " + shot.name, fs.existsSync(dest) && fs.statSync(dest).size > 0);
      await view.context.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (failed) {
    console.log("failed " + failed);
    process.exit(1);
  }
  console.log("ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
