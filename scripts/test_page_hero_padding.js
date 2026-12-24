#!/usr/bin/env node
"use strict";
/** Computed .page-hero padding must be 12px top and 8px bottom on key pages (1280 and 320). */
const fs = require("fs");
const http = require("http");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");
const puppeteer = require(PUPPETEER);

const CHROME = [
  process.env.CHROME_PATH,
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/local/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean).find((p) => fs.existsSync(p));

if (!CHROME) {
  console.error("FAIL page-hero padding test needs Chrome (set CHROME_PATH).");
  process.exit(1);
}

// Homepage uses .hero, not .page-hero; UX checks / manually per spec.
const PAGES = [
  "/framework/",
  "/framework/attack-inventory/",
  "/tools/relationship-map/",
];

const VIEWPORTS = [
  [1280, 900],
  [320, 800],
];

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webp": "image/webp",
};

function serve() {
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
      res.writeHead(200, {
        "Content-Type": types[path.extname(file)] || "application/octet-stream",
      });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

function assertSharedCss() {
  const css = fs.readFileSync(path.join(ROOT, "shared/styles.css"), "utf8");
  const m = css.match(/\.page-hero\s*\{[^}]*padding:\s*([^;]+);/);
  if (!m || !/var\(--sp-3\)\s+0\s+var\(--sp-2\)/.test(m[1])) {
    console.error("FAIL shared .page-hero padding must be var(--sp-3) 0 var(--sp-2), got", m && m[1]);
    process.exit(1);
  }
  const printBlock = css.match(/@media print\s*\{[\s\S]*?\.page-hero\s*\{[^}]*padding:\s*([^;]+);/);
  if (!printBlock || !/0\s+0\s+var\(--sp-6\)/.test(printBlock[1])) {
    console.error("FAIL print .page-hero padding rule must stay 0 0 var(--sp-6)");
    process.exit(1);
  }
  console.log("ok   shared/styles.css .page-hero padding tokens");
}

let failed = 0;
function check(name, ok, detail) {
  if (ok) console.log("ok   " + name);
  else {
    failed += 1;
    console.log("FAIL " + name + (detail ? "  " + detail : ""));
  }
}

(async () => {
  assertSharedCss();
  const server = await serve();
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  const page = await browser.newPage();
  for (const [w, h] of VIEWPORTS) {
    await page.setViewport({ width: w, height: h });
    for (const route of PAGES) {
      await page.goto(base + route, { waitUntil: "networkidle0", timeout: 60000 });
      await page.waitForSelector("header.page-hero", { timeout: 15000 });
      const pad = await page.evaluate(() => {
        const el = document.querySelector("header.page-hero");
        const s = getComputedStyle(el);
        return {
          top: parseFloat(s.paddingTop),
          bottom: parseFloat(s.paddingBottom),
        };
      });
      const label = route + " at " + w + "px";
      check(label + " padding-top 12px", pad.top === 12, String(pad.top));
      check(label + " padding-bottom 8px", pad.bottom === 8, String(pad.bottom));
    }
  }
  await browser.close();
  server.close();
  if (failed) process.exit(1);
  console.log("page-hero padding checks passed");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});