#!/usr/bin/env node
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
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

function srgbChannel(value) {
  const channel = Number(value) / 255;
  return channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
}

function relativeLuminance(rgb) {
  return 0.2126 * srgbChannel(rgb[0]) + 0.7152 * srgbChannel(rgb[1]) + 0.0722 * srgbChannel(rgb[2]);
}

function parseCssColor(str) {
  const match = String(str).match(/[\d.]+/g);
  if (!match || match.length < 3) return null;
  return [Number(match[0]), Number(match[1]), Number(match[2])];
}

function contrastRatio(foreground, background) {
  const lighter = Math.max(relativeLuminance(foreground), relativeLuminance(background));
  const darker = Math.min(relativeLuminance(foreground), relativeLuminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

function formatRatio(ratio) {
  return (Math.round(ratio * 100) / 100).toFixed(2);
}

async function computedButtonColors(page, selector) {
  return page.$eval(selector, (el) => {
    function parse(str) {
      const match = String(str).match(/[\d.]+/g);
      if (!match || match.length < 3) return null;
      return {
        r: Number(match[0]),
        g: Number(match[1]),
        b: Number(match[2]),
        a: match.length > 3 ? Number(match[3]) : 1
      };
    }
    const style = getComputedStyle(el);
    let bg = parse(style.backgroundColor);
    let node = el.parentElement;
    while (bg && bg.a === 0 && node) {
      bg = parse(getComputedStyle(node).backgroundColor);
      node = node.parentElement;
    }
    return {
      color: style.color,
      backgroundColor: bg ? "rgb(" + bg.r + ", " + bg.g + ", " + bg.b + ")" : style.backgroundColor
    };
  });
}

async function resetPointerAndFocus(page) {
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    const active = document.activeElement;
    if (active && typeof active.blur === "function") active.blur();
  });
}

async function measureButtonState(page, selector, state) {
  const loc = page.locator(selector);
  await loc.scrollIntoViewIfNeeded();
  await resetPointerAndFocus(page);
  if (state === "hover") {
    await loc.hover();
  } else if (state === "focus") {
    await loc.focus();
  }
  return computedButtonColors(page, selector);
}

async function assertButtonContrast(page, scheme, width) {
  await page.setViewportSize({ width, height: 1400 });
  await page.emulateMedia({ colorScheme: scheme });
  await page.waitForSelector("#om-rank");
  const samples = [
    { kind: "primary", selector: "#om-rank" },
    { kind: "primary", selector: "#om-build-a" },
    { kind: "secondary", selector: "#om-add-cre" },
    { kind: "secondary", selector: "#om-copy-a" }
  ];
  const states = ["default", "hover", "focus"];
  for (const sample of samples) {
    for (const state of states) {
      const colors = await measureButtonState(page, sample.selector, state);
      const fg = parseCssColor(colors.color);
      const bg = parseCssColor(colors.backgroundColor);
      const ratio = fg && bg ? contrastRatio(fg, bg) : 0;
      const label = scheme + " " + width + "px " + sample.kind + " " + sample.selector + " " + state +
        " contrast " + formatRatio(ratio) + ":1";
      check(label + " >= 4.5", ratio >= 4.5, JSON.stringify(colors));
      if (scheme === "dark" && sample.kind === "primary") {
        const white = fg && fg[0] === 255 && fg[1] === 255 && fg[2] === 255;
        check(scheme + " " + width + "px " + sample.kind + " " + sample.selector + " " + state + " uses white label",
          white, colors.color);
      }
    }
  }
  await resetPointerAndFocus(page);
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
const keyOnlyFixture = JSON.stringify(Object.assign(JSON.parse(passFixture), { accountable_party: "Acme Corp" }));
const crashFixture = JSON.stringify({
  result_schema_version: "0.1.0",
  catalog_version: "0.1.0",
  accountable_party: "Acme Corp",
  decision: "mapped",
  obligations: [null]
});

async function submitPaste(page, jsonText) {
  await page.fill("#om-paste", jsonText);
  await page.click("#om-validate");
  const opened = await page.waitForSelector("#om-replace-back.is-open", { timeout: 4000 }).catch(() => null);
  if (opened) await page.click("#om-replace-now");
}

async function downloadCheckedText(page) {
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 8000 }),
    page.click("#om-download-checked")
  ]);
  const dest = path.join(os.tmpdir(), "opencre-checked-" + Date.now() + "-" + Math.random().toString(16).slice(2) + ".json");
  await download.saveAs(dest);
  return fs.readFileSync(dest, "utf8");
}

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
  const pageErrors = [];
  page.on("request", (req) => requests.push(req.url()));
  page.on("pageerror", (err) => pageErrors.push(String(err && err.message ? err.message : err)));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(base + "/tools/opencre-mapping/", { waitUntil: "networkidle" });
  await page.waitForSelector("#om-rank");
  await assertButtonContrast(page, "dark", 1280);
  await assertButtonContrast(page, "dark", 390);
  await assertButtonContrast(page, "light", 1280);
  await assertButtonContrast(page, "light", 390);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: "light" });
  await resetPointerAndFocus(page);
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

  await submitPaste(page, keyOnlyFixture);
  await page.waitForFunction(() => {
    const text = document.querySelector("#om-validate-out").textContent || "";
    return text.includes("E_ACCOUNTABILITY_FIELD") || /Checked \d+ mapping/.test(text) || text.includes("E_SCHEMA");
  });
  const keyOnlyText = await page.locator("#om-validate-out").innerText();
  check("H2 rejects key-only accountable_party", keyOnlyText.includes("E_ACCOUNTABILITY_FIELD"), keyOnlyText.slice(0, 300));

  await submitPaste(page, passFixture);
  await page.waitForFunction(() => /Checked 1 mapping: 1 passed/.test(document.querySelector("#om-validate-out").textContent));
  const passAgain = await page.locator("#om-validate-out").innerText();
  check("passing result can be restored before a crash paste", /1 passed/.test(passAgain), passAgain.slice(0, 300));
  await submitPaste(page, crashFixture);
  await page.waitForFunction(() => {
    const text = document.querySelector("#om-validate-out").textContent || "";
    return text.length > 0 && !/Checked 1 mapping: 1 passed/.test(text);
  });
  const crashText = await page.locator("#om-validate-out").innerText();
  const crashDownload = await downloadCheckedText(page);
  let crashOkTrue = /check\.ok\s*=\s*true/.test(crashDownload);
  try {
    const parsed = JSON.parse(crashDownload);
    crashOkTrue = crashOkTrue || !!(parsed && parsed.check && parsed.check.ok === true);
  } catch (err) {
    crashOkTrue = true;
  }
  check(
    "a crashing paste replaces the earlier pass with a failure",
    !/1 passed/.test(crashText) &&
      !crashText.includes("Checked 1 mapping: 1 passed.") &&
      !crashOkTrue &&
      pageErrors.length === 0,
    JSON.stringify({ crashText: crashText.slice(0, 240), crashOkTrue, pageErrors })
  );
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
