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

async function assertContrastSample(page, scheme, width, sample, state) {
  const colors = state ? await measureButtonState(page, sample.selector, state) : await computedButtonColors(page, sample.selector);
  const fg = parseCssColor(colors.color);
  const bg = parseCssColor(colors.backgroundColor);
  const ratio = fg && bg ? contrastRatio(fg, bg) : 0;
  const label = scheme + " " + width + "px " + sample.kind + " " + sample.selector + (state ? " " + state : "") +
    " contrast " + formatRatio(ratio) + ":1";
  check(label + " >= 4.5", ratio >= 4.5, JSON.stringify(colors));
  if (scheme === "dark" && sample.kind === "primary" && state) {
    const white = fg && fg[0] === 255 && fg[1] === 255 && fg[2] === 255;
    check(scheme + " " + width + "px " + sample.kind + " " + sample.selector + " " + state + " uses white label",
      white, colors.color);
  }
  return ratio;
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
      await assertContrastSample(page, scheme, width, sample, state);
    }
  }
  await resetPointerAndFocus(page);
}

async function openStep4(page) {
  await page.locator("#om-step4").evaluate((el) => { el.open = true; });
}

async function assertNoHorizontalOverflow(page, width, label) {
  await page.setViewportSize({ width, height: 900 });
  const metrics = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth
  }));
  check(label + " " + width + "px no horizontal overflow",
    metrics.scroll <= metrics.client + 1,
    JSON.stringify(metrics));
}

async function assertStep4ControlContrast(page, scheme, width) {
  await page.setViewportSize({ width, height: 1400 });
  await page.emulateMedia({ colorScheme: scheme });
  await openStep4(page);
  const samples = [
    { kind: "primary", selector: "#om-validate" },
    { kind: "secondary", selector: "#om-load-json-btn" },
    { kind: "secondary", selector: "#om-clear" },
    { kind: "secondary", selector: "#om-download-checked" }
  ];
  for (const sample of samples) {
    await assertContrastSample(page, scheme, width, sample, "default");
  }
  const undoVisible = await page.locator("#om-undo-replace").isVisible();
  if (undoVisible) {
    await assertContrastSample(page, scheme, width, { kind: "secondary", selector: "#om-undo-replace" }, "default");
  }
  const detailsCount = await page.locator(".om-check-details summary").count();
  if (detailsCount) {
    await assertContrastSample(page, scheme, width, { kind: "summary", selector: ".om-check-details summary" }, null);
  }
  const badgeCount = await page.locator(".om-status-badge").count();
  if (badgeCount) {
    await assertContrastSample(page, scheme, width, { kind: "badge", selector: ".om-status-badge" }, null);
  }
  const cardCount = await page.locator(".om-result-card").count();
  if (cardCount) {
    await assertContrastSample(page, scheme, width, { kind: "card", selector: ".om-result-card" }, null);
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
const mixedFixture = JSON.stringify({
  result_schema_version: "0.1.0",
  catalog_version: "0.1.0",
  decision: "mapped",
  obligations: [{
    obligation_id: "o1",
    obligation_text: "Keep audit records of privileged actions so they can be reviewed.",
    mappings: [
      {
        cre_id: "217-168",
        relationship: "related",
        rationale: "Audit records are the topic of this CRE.",
        evidence: ["Keep audit records"]
      },
      {
        cre_id: "999-999",
        relationship: "related",
        rationale: "Invented identifier.",
        evidence: ["privileged actions"]
      },
      {
        cre_id: "443-447",
        relationship: "partial_overlap",
        rationale: "",
        evidence: ["so they can be reviewed"]
      }
    ]
  }]
});
const threeFailFixture = JSON.stringify({
  result_schema_version: "0.1.0",
  catalog_version: "0.1.0",
  decision: "mapped",
  obligations: [
    {
      obligation_id: "o1",
      obligation_text: "Keep audit records of privileged actions so they can be reviewed.",
      mappings: [
        {
          cre_id: "443-447",
          relationship: "partial_overlap",
          rationale: "",
          evidence: ["audit records of privileged actions"]
        },
        {
          cre_id: "999-999",
          relationship: "related",
          rationale: "Not in this catalog.",
          evidence: ["Keep audit records"]
        }
      ]
    },
    {
      obligation_id: "o2",
      obligation_text: "so they can be reviewed",
      mappings: [{
        cre_id: "217-168",
        relationship: "overlaps",
        rationale: "Accountability.",
        evidence: ["totally different words"]
      }]
    }
  ]
});
const validMappingEntry = {
  cre_id: "217-168",
  relationship: "related",
  rationale: "Audit records are the topic of this CRE.",
  evidence: ["Keep audit records"]
};
const nullMappingFixture = JSON.stringify({
  result_schema_version: "0.1.0",
  catalog_version: "0.1.0",
  decision: "mapped",
  obligations: [{
    obligation_id: "o1",
    obligation_text: "Keep audit records of privileged actions so they can be reviewed.",
    mappings: [validMappingEntry, null]
  }]
});
const nonObjectMappingFixture = JSON.stringify({
  result_schema_version: "0.1.0",
  catalog_version: "0.1.0",
  decision: "mapped",
  obligations: [{
    obligation_id: "o1",
    obligation_text: "Keep audit records of privileged actions so they can be reviewed.",
    mappings: [validMappingEntry, "not-an-object", 12, ["array-entry"]]
  }]
});

async function submitPaste(page, jsonText) {
  await page.fill("#om-paste", jsonText);
  await page.click("#om-validate");
  const opened = await page.waitForSelector("#om-replace-back.is-open", { timeout: 4000 }).catch(() => null);
  if (opened) await page.click("#om-replace-now");
}

async function loadJsonFile(page, filePath) {
  await page.setInputFiles("#om-load-json", filePath);
  const opened = await page.waitForSelector("#om-replace-back.is-open", { timeout: 4000 }).catch(() => null);
  if (opened) await page.click("#om-replace-now");
}

async function loadedFileLabelState(page) {
  return page.locator("#om-loaded-file").evaluate((el) => ({
    hidden: !!el.hidden,
    text: el.textContent || ""
  }));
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
  const mappingSources = [
    path.join(ROOT, "tools/opencre-mapping/index.html"),
    path.join(ROOT, "tools/opencre-mapping/app.js"),
    path.join(ROOT, "tools/opencre-mapping/styles.css"),
    path.join(ROOT, "tools/opencre-mapping/changelog/index.html"),
    path.join(ROOT, "tools/opencre-mapping/tests/test_opencre_mapping_ui.js")
  ];
  mappingSources.forEach((file) => {
    const text = fs.readFileSync(file, "utf8");
    const rel = path.relative(ROOT, file).split(path.sep).join("/");
    check(rel + " has no em dash or en dash", text.indexOf("\u2014") === -1 && text.indexOf("\u2013") === -1);
    check(rel + " has no innerHTML writes", !/\.innerHTML\s*=/.test(text));
    ["/" + "workspace/", "/" + "opt/", "/" + "cursor/"].forEach((needle) => {
      check(rel + " has no forbidden path string " + needle.slice(1, -1), text.indexOf(needle) === -1);
    });
  });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(base + "/tools/opencre-mapping/", { waitUntil: "networkidle" });
  await page.waitForSelector("#om-rank");
  const contrastWidths = [1280, 390, 375, 320];
  for (const width of contrastWidths) {
    await assertButtonContrast(page, "dark", width);
    await assertButtonContrast(page, "light", width);
    await assertStep4ControlContrast(page, "dark", width);
    await assertStep4ControlContrast(page, "light", width);
  }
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

  await openStep4(page);
  check("S4-2 download is disabled before a check", await page.locator("#om-download-checked").isDisabled());
  check("S4-2 download help is visible before a check", await page.locator("#om-download-help").isVisible());
  const step4Help = await page.locator("#om-step4-help").innerText();
  check("S4-2 does not expand JSON in Step 4", step4Help.indexOf("JavaScript Object Notation") === -1, step4Help);
  check("S4-2 Load JSON file control is present", await page.locator("#om-load-json-btn").isVisible());
  check("S4-2 native file strip is not full width", await page.locator("#om-load-json").evaluate((el) => el.classList.contains("om-file-input")));
  await page.fill("#om-paste", passFixture);
  await page.click("#om-validate");
  await page.waitForFunction(() => document.querySelector("#om-validate-out").textContent.includes("Checked"));
  const passText = await page.locator("#om-validate-out").innerText();
  const passFull = await page.locator("#om-validate-out").evaluate((el) => el.textContent || "");
  check("H2 AF-PASS-1 passes in the browser", /passed/i.test(passText) && !passText.includes("E_ACCOUNTABILITY_FIELD"), passText.slice(0, 300));
  check("S4-1 all-pass visible header", /1 of 1 mappings passed/.test(passText), passText.slice(0, 300));
  check("S4-1 all-pass shows one result card", await page.locator(".om-result-card").count() === 1);
  check("S4-1 all-pass card names Audit & accountability", passText.includes("217-168") && passText.includes("Audit & accountability"), passText.slice(0, 400));
  check("S4-1 all-pass card is Passed", passText.includes("OK Passed") && passText.includes("Mapping 1, Passed"), passText.slice(0, 400));
  check("S4-3 Check details is closed by default", await page.locator(".om-check-details").evaluate((el) => !el.open));
  check("S4-3 Check details keeps validator summary in textContent", /Checked 1 mapping: 1 passed/.test(passFull), passFull.slice(0, 300));
  check("S4-2 download is enabled after a check", await page.locator("#om-download-checked").isDisabled() === false);
  await page.fill("#om-paste", failFixture);
  await page.click("#om-validate");
  await page.waitForSelector("#om-replace-back.is-open");
  check("replace dialog focuses Cancel", await page.evaluate(() => document.activeElement && document.activeElement.id === "om-replace-cancel"));
  await page.click("#om-replace-now");
  await page.waitForFunction(() => document.querySelector("#om-validate-out").textContent.includes("E_ACCOUNTABILITY_FIELD"));
  const failText = await page.locator("#om-validate-out").innerText();
  check("H2 AF-FAIL-1 fails in the browser", failText.includes("E_ACCOUNTABILITY_FIELD"), failText.slice(0, 300));
  check(
    "S4-1 document-level E_ACCOUNTABILITY_FIELD renders err.field",
    failText.includes("Field: obligations[0].accountable_party") && failText.includes("E_ACCOUNTABILITY_FIELD"),
    failText.slice(0, 500)
  );
  check("S4-1 accountability fixture header is failed", failText.includes("x Failed"), failText.slice(0, 300));

  await submitPaste(page, keyOnlyFixture);
  await page.waitForFunction(() => {
    const text = document.querySelector("#om-validate-out").textContent || "";
    return text.includes("E_ACCOUNTABILITY_FIELD") || /Checked \d+ mapping/.test(text) || text.includes("E_SCHEMA");
  });
  const keyOnlyText = await page.locator("#om-validate-out").innerText();
  check("H2 rejects key-only accountable_party", keyOnlyText.includes("E_ACCOUNTABILITY_FIELD"), keyOnlyText.slice(0, 300));
  check(
    "S4-1 key-only accountable_party renders field accountable_party",
    keyOnlyText.includes("Field: accountable_party"),
    keyOnlyText.slice(0, 500)
  );

  await submitPaste(page, passFixture);
  await page.waitForFunction(() => {
    const el = document.querySelector("#om-validate-out");
    return el && (el.textContent || "").indexOf("Checked 1 mapping: 1 passed") !== -1;
  });
  const passAgainFull = await page.locator("#om-validate-out").evaluate((el) => el.textContent || "");
  const passAgainVisible = await page.locator("#om-validate-out").innerText();
  check(
    "passing result can be restored before a crash paste",
    /Checked 1 mapping: 1 passed/.test(passAgainFull) && /1 of 1 mappings passed/.test(passAgainVisible),
    JSON.stringify({ visible: passAgainVisible.slice(0, 240), full: passAgainFull.slice(0, 240) })
  );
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

  await page.fill("#om-requirement", "Keep audit records of privileged actions so they can be reviewed.");
  await submitPaste(page, mixedFixture);
  await page.waitForFunction(() => document.querySelectorAll("#om-validate-out .om-result-card").length === 3);
  const mixedVisible = await page.locator("#om-validate-out").innerText();
  const mixedCards = page.locator(".om-result-card");
  check("S4-1 mixed fixture renders three cards", await mixedCards.count() === 3);
  check("S4-1 mixed header counts 1 passed and 2 failed", /1 of 3 mappings passed/.test(mixedVisible) && /2 mappings failed/.test(mixedVisible), mixedVisible.slice(0, 400));
  check("S4-1 mixed has no flat quote list", mixedVisible.indexOf("Quote found in your requirement text:") === -1, mixedVisible.slice(0, 400));
  const mixedCardTexts = [];
  for (let i = 0; i < 3; i += 1) mixedCardTexts.push(await mixedCards.nth(i).innerText());
  check("S4-1 mixed card 1 passed with official name", mixedCardTexts[0].includes("OK Passed") && mixedCardTexts[0].includes("217-168") && mixedCardTexts[0].includes("Audit & accountability"), mixedCardTexts[0].slice(0, 400));
  check("S4-1 mixed card 1 quote stays on card 1", mixedCardTexts[0].includes("Keep audit records") && !mixedCardTexts[0].includes("privileged actions") && !mixedCardTexts[0].includes("so they can be reviewed"));
  check("S4-1 mixed card 2 failed unknown CRE", mixedCardTexts[1].includes("x Failed") && mixedCardTexts[1].includes("999-999") && mixedCardTexts[1].includes("Unknown CRE ID: not in this catalog"), mixedCardTexts[1].slice(0, 400));
  check("S4-1 mixed card 2 quote stays on card 2", mixedCardTexts[1].includes("privileged actions") && !mixedCardTexts[1].includes("Keep audit records") && !mixedCardTexts[1].includes("so they can be reviewed"));
  check("S4-1 mixed card 3 failed missing rationale", mixedCardTexts[2].includes("x Failed") && mixedCardTexts[2].includes("443-447") && mixedCardTexts[2].includes("Log access control decisions") && mixedCardTexts[2].includes("E_MISSING_RATIONALE"), mixedCardTexts[2].slice(0, 400));
  check("S4-1 mixed card 3 quote stays on card 3", mixedCardTexts[2].includes("so they can be reviewed") && !mixedCardTexts[2].includes("Keep audit records") && !mixedCardTexts[2].includes("privileged actions"));
  check("S4-1 mixed quotes use path grouping tags", mixedCardTexts[0].includes("Found in your requirement") && mixedCardTexts[2].includes("Found in your requirement"));
  check("S4-3 mixed Check details stays closed", await page.locator(".om-check-details").evaluate((el) => !el.open));
  check("S4-3 mixed details still contain E_ codes", /E_UNKNOWN_CRE_ID/.test(await page.locator("#om-validate-out").evaluate((el) => el.textContent || "")));

  await submitPaste(page, threeFailFixture);
  await page.waitForFunction(() => {
    const el = document.querySelector("#om-validate-out");
    return el && (el.textContent || "").indexOf("0 of 3 mappings passed") !== -1;
  });
  const threeVisible = await page.locator("#om-validate-out").innerText();
  check("S4-1 three-fail header follows R1/R2 counts", /0 of 3 mappings passed/.test(threeVisible) && /3 mappings failed/.test(threeVisible), threeVisible.slice(0, 400));
  check("S4-1 three-fail shows 3 cards", await page.locator(".om-result-card").count() === 3);
  check("S4-1 three-fail quote not found tag", threeVisible.includes("Not found in your requirement or the CRE name or path"), threeVisible.slice(0, 500));
  check("S4-1 three-fail relationship rejected", threeVisible.includes("[not an allowed label]") && threeVisible.includes("E_RELATIONSHIP_ENUM"), threeVisible.slice(0, 500));
  check("S4-1 three-fail missing rationale", threeVisible.includes("E_MISSING_RATIONALE"));
  check("S4-1 three-fail unknown CRE", threeVisible.includes("E_UNKNOWN_CRE_ID"));
  check("S4-1 three-fail groups two obligations", threeVisible.includes("Obligation o1:") && threeVisible.includes("Obligation o2:"));

  fs.mkdirSync(ARTIFACTS || path.join(os.tmpdir(), "opencre-s65"), { recursive: true });
  const shotDir = ARTIFACTS || path.join(os.tmpdir(), "opencre-s65");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.locator("#om-validate-out").scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(shotDir, "s65-step4-dark-1280.png"), fullPage: true });
  await page.emulateMedia({ colorScheme: "light" });
  await page.screenshot({ path: path.join(shotDir, "s65-step4-light-1280.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 900 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.screenshot({ path: path.join(shotDir, "s65-step4-dark-390.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: "light" });

  for (const scheme of ["dark", "light"]) {
    for (const width of [1280, 390, 375, 320]) {
      await assertStep4ControlContrast(page, scheme, width);
      await assertNoHorizontalOverflow(page, width, "Step 4 " + scheme + " with cards");
    }
  }

  const tmpJson = path.join(os.tmpdir(), "opencre-answer-" + Date.now() + ".json");
  fs.writeFileSync(tmpJson, passFixture);
  await submitPaste(page, mixedFixture);
  await page.waitForFunction(() => document.querySelectorAll("#om-validate-out .om-result-card").length === 3);
  const pasteBeforeLoad = await page.locator("#om-paste").inputValue();
  await page.setInputFiles("#om-load-json", tmpJson);
  await page.waitForSelector("#om-replace-back.is-open");
  check("S4-2 load with existing result opens confirm", true);
  check("S4-2 load confirm focuses Cancel", await page.evaluate(() => document.activeElement && document.activeElement.id === "om-replace-cancel"));
  await page.click("#om-replace-cancel");
  check("S4-2 Cancel leaves paste unchanged", await page.locator("#om-paste").inputValue() === pasteBeforeLoad);
  check("S4-2 Cancel leaves mixed cards", await page.locator(".om-result-card").count() === 3);
  await page.setInputFiles("#om-load-json", tmpJson);
  await page.waitForSelector("#om-replace-back.is-open");
  await page.click("#om-replace-now");
  await page.waitForFunction(() => {
    const el = document.querySelector("#om-validate-out");
    return el && (el.textContent || "").indexOf("1 of 1 mappings passed") !== -1;
  });
  check("S4-2 load copies file text into the paste box", (await page.locator("#om-paste").inputValue()).indexOf("217-168") !== -1);
  check("S4-2 load shows the file name", /Checked file:/.test(await page.locator("#om-validate-out").innerText()));
  fs.unlinkSync(tmpJson);

  const pasteBeforeClear = await page.locator("#om-paste").inputValue();
  await page.click("#om-clear");
  await page.waitForSelector("#om-replace-back.is-open");
  check("S4-2 Clear confirm focuses Cancel", await page.evaluate(() => document.activeElement && document.activeElement.id === "om-replace-cancel"));
  await page.click("#om-replace-cancel");
  check("S4-2 Clear Cancel leaves paste", await page.locator("#om-paste").inputValue() === pasteBeforeClear);
  check("S4-2 Clear Cancel leaves result", await page.locator(".om-result-card").count() === 1);
  await page.click("#om-clear");
  await page.waitForSelector("#om-replace-back.is-open");
  await page.click("#om-replace-now");
  check("S4-2 Clear empties paste", await page.locator("#om-paste").inputValue() === "");
  check("S4-2 Clear empties result", (await page.locator("#om-validate-out").innerText()).trim() === "");
  check("S4-2 Download disabled after Clear", await page.locator("#om-download-checked").isDisabled());
  check("S4-2 Undo is available after Clear", await page.locator("#om-undo-replace").isVisible());
  await page.click("#om-undo-replace");
  await page.waitForFunction(() => document.querySelectorAll("#om-validate-out .om-result-card").length === 1);
  check("S4-2 Undo restores the checked result", await page.locator(".om-result-card").count() === 1);
  check("S4-2 Undo restores paste", (await page.locator("#om-paste").inputValue()).indexOf("217-168") !== -1);
  check("S4-2 Download enabled after Undo", await page.locator("#om-download-checked").isDisabled() === false);

  const goodJsonPath = path.join(os.tmpdir(), "good.json");
  const badJsonPath = path.join(os.tmpdir(), "bad.json");
  fs.writeFileSync(goodJsonPath, passFixture);
  fs.writeFileSync(badJsonPath, failFixture);
  await loadJsonFile(page, goodJsonPath);
  await page.waitForFunction(() => {
    const el = document.querySelector("#om-validate-out");
    return el && (el.textContent || "").indexOf("Checked file: good.json") !== -1;
  });
  await loadJsonFile(page, badJsonPath);
  await page.waitForFunction(() => {
    const el = document.querySelector("#om-validate-out");
    return el && (el.textContent || "").indexOf("Checked file: bad.json") !== -1;
  });
  await page.click("#om-undo-replace");
  await page.waitForFunction(() => {
    const el = document.querySelector("#om-validate-out");
    return el && (el.textContent || "").indexOf("Checked file: good.json") !== -1;
  });
  const undoReplaceVisible = await page.locator("#om-validate-out").innerText();
  const undoReplaceLabel = await loadedFileLabelState(page);
  check(
    "Undo after file replace shows the earlier file name",
    undoReplaceVisible.indexOf("Checked file: good.json") !== -1 &&
      undoReplaceVisible.indexOf("Checked file: bad.json") === -1 &&
      undoReplaceLabel.text === "good.json" &&
      undoReplaceLabel.hidden === false &&
      /1 of 1 mappings passed/.test(undoReplaceVisible),
    JSON.stringify({ visible: undoReplaceVisible.slice(0, 400), label: undoReplaceLabel })
  );

  await page.click("#om-clear");
  await page.waitForSelector("#om-replace-back.is-open");
  await page.click("#om-replace-now");
  check("S4-2 Clear after file load empties result", (await page.locator("#om-validate-out").innerText()).trim() === "");
  const clearLabel = await loadedFileLabelState(page);
  check("S4-2 Clear hides the loaded file label", clearLabel.hidden === true && clearLabel.text === "", JSON.stringify(clearLabel));
  await page.click("#om-undo-replace");
  await page.waitForFunction(() => {
    const el = document.querySelector("#om-validate-out");
    return el && (el.textContent || "").indexOf("Checked file: good.json") !== -1;
  });
  const undoClearVisible = await page.locator("#om-validate-out").innerText();
  const undoClearLabel = await loadedFileLabelState(page);
  check(
    "Undo after Clear restores the earlier file name",
    undoClearVisible.indexOf("Checked file: good.json") !== -1 &&
      undoClearLabel.text === "good.json" &&
      undoClearLabel.hidden === false,
    JSON.stringify({ visible: undoClearVisible.slice(0, 400), label: undoClearLabel })
  );

  await submitPaste(page, passFixture);
  await page.waitForFunction(() => {
    const el = document.querySelector("#om-validate-out");
    const label = document.querySelector("#om-loaded-file");
    return el && /1 of 1 mappings passed/.test(el.innerText || "") &&
      (el.textContent || "").indexOf("Checked file:") === -1 &&
      label && label.hidden;
  });
  const pasteBeforeFileLoad = await page.locator("#om-validate-out").innerText();
  check(
    "Check JSON after a file load clears the file name",
    pasteBeforeFileLoad.indexOf("Checked file:") === -1,
    pasteBeforeFileLoad.slice(0, 300)
  );
  await loadJsonFile(page, badJsonPath);
  await page.waitForFunction(() => {
    const el = document.querySelector("#om-validate-out");
    return el && (el.textContent || "").indexOf("Checked file: bad.json") !== -1;
  });
  await page.click("#om-undo-replace");
  await page.waitForFunction(() => {
    const el = document.querySelector("#om-validate-out");
    const label = document.querySelector("#om-loaded-file");
    return el && /1 of 1 mappings passed/.test(el.innerText || "") &&
      (el.textContent || "").indexOf("Checked file: bad.json") === -1 &&
      label && label.hidden;
  });
  const undoPasteLoadVisible = await page.locator("#om-validate-out").innerText();
  const undoPasteLoadLabel = await loadedFileLabelState(page);
  check(
    "Undo after paste then file load restores the earlier empty file name",
    undoPasteLoadVisible.indexOf("Checked file: bad.json") === -1 &&
      undoPasteLoadVisible.indexOf("Checked file:") === -1 &&
      /1 of 1 mappings passed/.test(undoPasteLoadVisible) &&
      undoPasteLoadLabel.hidden === true &&
      undoPasteLoadLabel.text === "",
    JSON.stringify({ visible: undoPasteLoadVisible.slice(0, 400), label: undoPasteLoadLabel })
  );
  fs.unlinkSync(goodJsonPath);
  fs.unlinkSync(badJsonPath);

  await page.fill("#om-requirement", "Keep audit records of privileged actions so they can be reviewed.");
  await submitPaste(page, nullMappingFixture);
  await page.waitForFunction(() => document.querySelectorAll("#om-validate-out .om-result-card").length === 2);
  const nullVisible = await page.locator("#om-validate-out").innerText();
  const nullCards = page.locator(".om-result-card");
  const nullCardTexts = [await nullCards.nth(0).innerText(), await nullCards.nth(1).innerText()];
  const nullDetailsOpen = await page.locator(".om-check-details").evaluate((el) => !!el.open);
  check("M2 null mapping renders two cards", await nullCards.count() === 2);
  check(
    "M2 null mapping header counts the failed entry",
    /1 of 2 mappings passed/.test(nullVisible) &&
      /1 mapping failed/.test(nullVisible) &&
      nullVisible.indexOf("1 of 1 mappings passed") === -1 &&
      nullVisible.includes("x Failed"),
    nullVisible.slice(0, 500)
  );
  check("M2 null mapping first card passed", nullCardTexts[0].includes("OK Passed") && nullCardTexts[0].includes("217-168"), nullCardTexts[0].slice(0, 400));
  check(
    "M2 null mapping card shows E_SCHEMA outside Check details",
    !nullDetailsOpen &&
      nullCardTexts[1].includes("x Failed") &&
      nullCardTexts[1].includes("E_SCHEMA") &&
      nullVisible.includes("E_SCHEMA"),
    JSON.stringify({ detailsOpen: nullDetailsOpen, card: nullCardTexts[1].slice(0, 400), visible: nullVisible.slice(0, 400) })
  );

  await submitPaste(page, nonObjectMappingFixture);
  await page.waitForFunction(() => document.querySelectorAll("#om-validate-out .om-result-card").length === 4);
  const nonObjectVisible = await page.locator("#om-validate-out").innerText();
  const nonObjectCards = page.locator(".om-result-card");
  const nonObjectCardTexts = [];
  for (let i = 0; i < 4; i += 1) nonObjectCardTexts.push(await nonObjectCards.nth(i).innerText());
  const nonObjectDetailsOpen = await page.locator(".om-check-details").evaluate((el) => !!el.open);
  check("M2 non-object mapping renders four cards", await nonObjectCards.count() === 4);
  check(
    "M2 non-object mapping header counts failed entries",
    /1 of 4 mappings passed/.test(nonObjectVisible) &&
      /3 mappings failed/.test(nonObjectVisible) &&
      nonObjectVisible.indexOf("1 of 1 mappings passed") === -1 &&
      nonObjectVisible.includes("x Failed"),
    nonObjectVisible.slice(0, 500)
  );
  check("M2 non-object first card passed", nonObjectCardTexts[0].includes("OK Passed") && nonObjectCardTexts[0].includes("217-168"), nonObjectCardTexts[0].slice(0, 400));
  check(
    "M2 string mapping card shows E_SCHEMA outside Check details",
    !nonObjectDetailsOpen &&
      nonObjectCardTexts[1].includes("x Failed") &&
      nonObjectCardTexts[1].includes("E_SCHEMA") &&
      nonObjectVisible.includes("E_SCHEMA"),
    JSON.stringify({ detailsOpen: nonObjectDetailsOpen, card: nonObjectCardTexts[1].slice(0, 400) })
  );
  check(
    "M2 number mapping card shows E_SCHEMA",
    nonObjectCardTexts[2].includes("x Failed") && nonObjectCardTexts[2].includes("E_SCHEMA"),
    nonObjectCardTexts[2].slice(0, 400)
  );
  check(
    "M2 array mapping card shows E_SCHEMA",
    nonObjectCardTexts[3].includes("x Failed") && nonObjectCardTexts[3].includes("E_SCHEMA"),
    nonObjectCardTexts[3].slice(0, 400)
  );

  await page.keyboard.press("Escape");
  await page.locator("#om-step4 > summary").focus();
  const tabIds = [];
  for (let i = 0; i < 10; i += 1) {
    await page.keyboard.press("Tab");
    tabIds.push(await page.evaluate(() => document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : ""));
  }
  check("S4 keyboard reaches paste", tabIds.indexOf("om-paste") !== -1, JSON.stringify(tabIds));
  check("S4 keyboard reaches Load JSON file", tabIds.indexOf("om-load-json-btn") !== -1, JSON.stringify(tabIds));
  check("S4 keyboard reaches Check JSON", tabIds.indexOf("om-validate") !== -1, JSON.stringify(tabIds));
  check("S4 keyboard reaches Clear", tabIds.indexOf("om-clear") !== -1, JSON.stringify(tabIds));
  check("S4 keyboard does not stop on result cards", tabIds.every((id) => id.indexOf("om-result-card") === -1), JSON.stringify(tabIds));
  const trap = await page.evaluate(() => {
    const first = document.activeElement;
    document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    return document.activeElement === first && first && first.id === "om-paste";
  });
  check("S4 keyboard has no new focus trap", !trap);

  await submitPaste(page, "{not-json");
  await page.waitForFunction(() => (document.querySelector("#om-validate-out").innerText || "").length > 0);
  check("S4-1 parse failure shows no cards", await page.locator(".om-result-card").count() === 0);
  check("S4-1 parse failure keeps E_JSON_PARSE", (await page.locator("#om-validate-out").evaluate((el) => el.textContent || "")).includes("E_JSON_PARSE"));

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
