#!/usr/bin/env node
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const puppeteer = require("puppeteer-core");

const ROOT = path.resolve(__dirname, "..", "..", "..");
const OUT = path.join(ROOT, "artifacts", "relmap-filter-shots");
const CHROME = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium"].filter(Boolean).find((p) => fs.existsSync(p));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function serve() {
  const types = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".css": "text/css", ".json": "application/json" };
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(req.url.split("?")[0]);
    const file = path.join(ROOT, p.endsWith("/") ? p + "index.html" : p);
    if (file.indexOf(ROOT) !== 0) {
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

async function injectAxe(page) {
  await page.addScriptTag({ url: "https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.10.2/axe.min.js" });
}

async function runAxe(page) {
  return page.evaluate(async () => {
    return window.axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2aa", "wcag21aa"] }
    });
  });
}

async function measureCls(page, seconds) {
  await page.evaluate(() => {
    window.__cls = 0;
    window.__clsObs = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) window.__cls += entry.value;
      }
    });
    window.__clsObs.observe({ type: "layout-shift", buffered: true });
  });
  await sleep(seconds * 1000);
  return page.evaluate(() => {
    if (window.__clsObs) window.__clsObs.disconnect();
    return window.__cls || 0;
  });
}

async function setMode(page, mode) {
  if (mode === "both") {
    await page.click('input[name="control-set"][value="both"]');
  } else if (mode === "common") {
    await page.click('input[name="control-set"][value="common"]');
  } else if (mode === "sector") {
    await page.click('input[name="control-set"][value="sector"]');
  } else if (mode === "component") {
    await page.click('input[name="control-set"][value="both"]');
    await sleep(200);
    const first = await page.$('input[name="control-component"]:not([value="all"])');
    if (first) await first.click();
  }
  await sleep(450);
}

async function captureSet(browser, base, width, height, theme, label) {
  const page = await browser.newPage();
  await page.setViewport({ width, height });
  if (theme === "dark") {
    await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "dark" }]);
  } else {
    await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
  }
  await page.goto(base + "/tools/relationship-map/index.html?type=risk&node=modelexfiltration", { waitUntil: "load" });
  await page.waitForSelector('#map-status[data-ready="true"]', { timeout: 60000 });
  const cls = await measureCls(page, 2);
  await injectAxe(page);
  const axe = await runAxe(page);
  const file = path.join(OUT, label + "-" + width + "-" + theme + ".png");
  await page.screenshot({ path: file, fullPage: false });
  await page.close();
  return { cls, violations: axe.violations.length, axe };
}

async function main() {
  if (!CHROME) {
    console.error("Chrome required");
    process.exit(1);
  }
  fs.mkdirSync(OUT, { recursive: true });
  const server = await serve();
  const base = "http://127.0.0.1:" + server.address().port;
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
  });
  const report = { branch: {}, shots: [] };
  try {
    for (const width of [1280, 390]) {
      const height = width === 390 ? 844 : 800;
      for (const theme of ["light", "dark"]) {
        for (const mode of ["both", "common", "sector", "component"]) {
          const page = await browser.newPage();
          await page.setViewport({ width, height });
          await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: theme }]);
          await page.goto(base + "/tools/relationship-map/index.html?type=risk&node=modelexfiltration", { waitUntil: "load" });
          await page.waitForSelector('#map-status[data-ready="true"]', { timeout: 60000 });
          await setMode(page, mode);
          await injectAxe(page);
          const axe = await runAxe(page);
          const cls = await measureCls(page, 1.5);
          const name = mode + "-" + width + "-" + theme;
          const file = path.join(OUT, name + ".png");
          await page.screenshot({ path: file, fullPage: false });
          report.shots.push(name);
          report.branch[width] = report.branch[width] || {};
          report.branch[width][theme] = report.branch[width][theme] || { violations: [], cls: [] };
          report.branch[width][theme].violations.push({ mode, count: axe.violations.length });
          report.branch[width][theme].cls.push({ mode, cls });
          if (axe.violations.length) {
            fs.writeFileSync(path.join(OUT, name + "-axe.json"), JSON.stringify(axe.violations, null, 2));
          }
          await page.close();
        }
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  fs.writeFileSync(path.join(OUT, "metrics-branch.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});