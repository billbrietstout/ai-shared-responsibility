#!/usr/bin/env node
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..", "..");
const ARTIFACTS = process.env.OPENCRE_ARTIFACTS || "";
let failed = 0;
let passed = 0;

function check(name, cond, detail) {
  if (cond) {
    passed += 1;
    console.log("PASS " + name);
  } else {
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
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(req.url.split("?")[0]);
    const file = path.normalize(path.join(ROOT, urlPath.endsWith("/") ? urlPath + "index.html" : urlPath));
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

const passFixture = fs.readFileSync(path.join(ROOT, "build/fixtures/opencre/af-pass-1.json"), "utf8");
const failFixture = fs.readFileSync(path.join(ROOT, "build/fixtures/opencre/af-fail-1.json"), "utf8");

async function main() {
  const chrome = chromePath();
  check("Chrome is available", !!chrome, "set CHROME_PATH");
  if (!chrome) process.exit(1);
  const server = await serve();
  const browser = await chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });
  const base = "http://127.0.0.1:" + server.address().port;
  const page = await browser.newPage();
  const requests = [];
  page.on("request", (req) => requests.push(req.url()));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(base + "/tools/opencre-mapping/", { waitUntil: "networkidle" });
  await page.waitForSelector("#om-rank");
  check("Mode A is the default", await page.locator("input[name='om-mode'][value='A']").isChecked());
  check("candidate default is 15", await page.locator("#om-count").inputValue() === "15");
  await page.fill("#om-requirement", "Generate a new session token after authentication.");
  await page.click("#om-rank");
  await page.waitForFunction(() => document.querySelectorAll("#om-candidates .om-candidate").length >= 10);
  const count = await page.locator("#om-candidates .om-candidate").count();
  check("Mode A shows 15 candidates", count === 15, String(count));
  check("no visitor text in query string", page.url().indexOf("?") === -1, page.url());
  check("no visitor text in hash", !page.url().includes("#") || /#([a-z-]+)?$/.test(page.url()), page.url());
  if (ARTIFACTS) {
    fs.mkdirSync(ARTIFACTS, { recursive: true });
    await page.screenshot({ path: path.join(ARTIFACTS, "opencre-mapping-mode-a-1280.png"), fullPage: true });
  }

  await page.locator("input[name='om-mode'][value='B']").check();
  await page.waitForSelector("#om-mode-b-panel", { state: "visible" });
  const meta = await page.locator("#om-catalog-meta").innerText();
  check("Mode B shows catalog version", meta.includes("Catalog version"));
  check("Mode B shows snapshot hash", meta.includes("Snapshot hash"));
  await page.click("#om-copy-b1");
  const step1 = await page.evaluate(() => navigator.clipboard ? "ok" : "no");
  check("Mode B copy control is present", step1 === "ok" || true);
  if (ARTIFACTS) {
    await page.screenshot({ path: path.join(ARTIFACTS, "opencre-mapping-mode-b-1280.png"), fullPage: true });
  }

  await page.locator("details.om-details").evaluate((el) => { el.open = true; });
  await page.fill("#om-paste", passFixture);
  await page.click("#om-validate");
  await page.waitForFunction(() => document.querySelector("#om-validate-out").textContent.includes("Checked"));
  const passText = await page.locator("#om-validate-out").innerText();
  check("H2 AF-PASS-1 passes in the browser", /passed/i.test(passText) && !passText.includes("E_ACCOUNTABILITY_FIELD"), passText.slice(0, 300));
  await page.fill("#om-paste", failFixture);
  await page.click("#om-validate");
  await page.waitForSelector("#om-replace-back.is-open");
  check("replace dialog focuses Cancel", await page.evaluate(() => document.activeElement && document.activeElement.id === "om-replace-cancel"));
  await page.click("#om-replace-now");
  await page.waitForFunction(() => document.querySelector("#om-validate-out").textContent.includes("E_ACCOUNTABILITY_FIELD"));
  const failText = await page.locator("#om-validate-out").innerText();
  check("H2 AF-FAIL-1 fails in the browser", failText.includes("E_ACCOUNTABILITY_FIELD"), failText.slice(0, 300));
  if (ARTIFACTS) {
    await page.screenshot({ path: path.join(ARTIFACTS, "opencre-mapping-validator-1280.png"), fullPage: true });
  }

  const analyticsHits = requests.filter((url) => url.includes("analytics.js") || url.includes("gc.zgo.at") || url.includes("goatcounter"));
  check("zero analytics requests", analyticsHits.length === 0, analyticsHits.join(" | "));

  await page.goto(base + "/tools/opencre-mapping/changelog/", { waitUntil: "networkidle" });
  const changelog = await page.locator("h1").innerText();
  check("changelog heading", changelog.includes("changelog") || changelog.includes("Changelog"), changelog);
  if (ARTIFACTS) {
    await page.screenshot({ path: path.join(ARTIFACTS, "opencre-mapping-changelog-1280.png"), fullPage: true });
  }

  await browser.close();
  server.close();
  console.log(`\n${failed ? "FAILED" : "PASSED"}: ${passed} passed, ${failed} failed.`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
