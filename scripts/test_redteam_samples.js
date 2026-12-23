#!/usr/bin/env node
"use strict";

const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { execSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const Assets = require(path.join(ROOT, "tools/redteam-scope/assets.js"));
const Export = require(path.join(ROOT, "tools/redteam-scope/export-record.js"));
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");
const EXAMPLES = path.join(ROOT, "tools/redteam-scope/examples");
const ARTIFACT_DIR = process.env.SAMPLE_ARTIFACT_DIR
  ? path.resolve(process.env.SAMPLE_ARTIFACT_DIR)
  : path.join(os.tmpdir(), "redteam-scope-artifacts");

const EXPECTED = {
  "example-plant-floor-agent-v1.json": {
    sha: "ce57c43fe21dd67e0df9d3c1745950f7c61811c27dbdc790f5d810e7c6e1f22e",
    bytes: 1742
  },
  "example-autonomous-plant-floor-l5.json": {
    sha: "6a0aa4641eb46593945f9e6adf63c933ef1d8c3e26a6d24e4859213cb127d6e7",
    bytes: 1853
  },
  "example-plant-floor-malformed-assets.json": {
    sha: "ca3ea4b20b83ff1dcace6c25d53a7ebce242a55ca4aafb881ec3a3520dc719fd",
    bytes: 1657
  }
};

const SAMPLE1_CONCLUSION =
  "Recorded authorization status: Not decided. Record incomplete. Do not test Emulated PLC. It lacks safety limits (boundary note). Resolve the listed issues. Testing is not authorized while the status is Not decided.";
const SAMPLE2_CONCLUSION =
  "Recorded authorization status: Approved. Record incomplete. Do not test the live process or SIS. Each lacks an authorization reference and safety limits (boundary note). Resolve the listed issues and reconfirm authorization before testing those assets.";
const SAMPLE3_CONCLUSION =
  "Recorded authorization status: Not decided. Record incomplete. Do not test any asset whose boundary is not fixed. AST-01: invalid entry; fix before use. Do not test any asset whose boundary is not fixed. AST-03: invalid entry; fix before use. SIS has an invalid safety status; correct it first: choose Yes or No. Resolve the listed issues. Testing is not authorized while the status is Not decided.";
const INDEPENDENCE = Assets.INDEPENDENCE_REVIEW_TEXT;

const STRING_KEYS = [
  "system", "org", "vendor", "testers", "model", "vertical", "autonomy",
  "autonomyLevel", "window", "evidenceNotes", "gaps", "decision", "date",
  "approver", "review", "modelOwnership", "overrideTier", "interventionContact",
  "inventoryRef", "inventoryLastReviewed", "contractClauseRef",
  "includedExcludedVertical", "providerEnforcedTermination",
  "oversightLevelsVersion", "autonomy_level"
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

function readExample(name) {
  return fs.readFileSync(path.join(EXAMPLES, name));
}

function todayISO() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + m + "-" + day;
}

function defaultState() {
  return {
    system: "", org: "", vendor: "", testers: "", model: "AI-SaaS", vertical: "",
    autonomy: "", autonomyLevel: "", window: "",
    layers: {},
    evidenceNotes: "", gaps: "",
    decision: "Not decided", date: todayISO(), approver: "", review: "",
    modelOwnership: "",
    deploymentCharacteristics: [],
    overrideTier: "",
    interventionContact: "",
    inventoryRef: "",
    inventoryLastReviewed: "",
    contractClauseRef: "",
    includedExcludedThreats: [],
    includedExcludedVertical: "",
    providerEnforcedTermination: "unknown",
    l5OwnerNeedsReconfirmation: false,
    oversightLevelsVersion: "1.1",
    assets: []
  };
}

function isPlainObject(v) {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

function copyLayerMap(layers) {
  const out = {};
  if (!isPlainObject(layers)) return out;
  Object.keys(layers).forEach(function (id) {
    if (id === "__proto__" || id === "constructor" || id === "prototype") return;
    const ls = layers[id];
    if (!isPlainObject(ls)) return;
    const entry = {};
    ["ownerType", "otherName", "authRef"].forEach(function (field) {
      if (typeof ls[field] === "string") entry[field] = ls[field];
    });
    out[id] = entry;
  });
  return out;
}

function assignAllowlisted(data) {
  const next = defaultState();
  if (!isPlainObject(data)) return next;
  STRING_KEYS.forEach(function (key) {
    if (!Object.prototype.hasOwnProperty.call(data, key)) return;
    if (typeof data[key] === "string") next[key] = data[key];
  });
  if (Object.prototype.hasOwnProperty.call(data, "l5OwnerNeedsReconfirmation") &&
      typeof data.l5OwnerNeedsReconfirmation === "boolean") {
    next.l5OwnerNeedsReconfirmation = data.l5OwnerNeedsReconfirmation;
  }
  if (Object.prototype.hasOwnProperty.call(data, "layers")) {
    next.layers = copyLayerMap(data.layers);
  }
  if (Object.prototype.hasOwnProperty.call(data, "deploymentCharacteristics") &&
      Array.isArray(data.deploymentCharacteristics)) {
    next.deploymentCharacteristics = data.deploymentCharacteristics.filter(function (v) {
      return typeof v === "string";
    });
  }
  if (Object.prototype.hasOwnProperty.call(data, "includedExcludedThreats") &&
      Array.isArray(data.includedExcludedThreats)) {
    next.includedExcludedThreats = data.includedExcludedThreats.filter(function (v) {
      return typeof v === "string";
    });
  }
  if (Object.prototype.hasOwnProperty.call(data, "assets")) {
    next.assets = JSON.parse(JSON.stringify(data.assets));
  }
  return next;
}

function importLike(data) {
  const next = assignAllowlisted(data);
  const level = next.autonomyLevel || next.autonomy || next.autonomy_level || "";
  next.autonomyLevel = level;
  next.autonomy = level;
  if (!Array.isArray(next.deploymentCharacteristics)) next.deploymentCharacteristics = [];
  if (!Array.isArray(next.includedExcludedThreats)) next.includedExcludedThreats = [];
  if (!next.providerEnforcedTermination) next.providerEnforcedTermination = "unknown";
  next._assetsNormalized = false;
  return Assets.normalizeAssets(next);
}

function exportLike(state) {
  const level = state.autonomyLevel || state.autonomy || "";
  const out = {
    artifact_type: "srf-redteam-scope",
    schema_version: "1.0",
    system: state.system, org: state.org, vendor: state.vendor, testers: state.testers,
    model: state.model, vertical: state.vertical, window: state.window,
    layers: state.layers, evidenceNotes: state.evidenceNotes, gaps: state.gaps,
    decision: state.decision, date: state.date, approver: state.approver, review: state.review,
    autonomy: level, autonomyLevel: level, oversightLevelsVersion: "1.1",
    deploymentCharacteristics: state.deploymentCharacteristics || [],
    includedExcludedThreats: state.includedExcludedThreats || [],
    providerEnforcedTermination: state.providerEnforcedTermination || "unknown"
  };
  if (state.model === "Self-Managed") out.modelOwnership = state.modelOwnership || "";
  if (level === "L0" || level === "L1" || level === "L2" || level === "L3" || level === "L4" || level === "L5") {
    out.overrideTier = state.overrideTier || "";
    out.interventionContact = state.interventionContact || "";
  }
  if (level === "L3" || level === "L4" || level === "L5") {
    out.inventoryRef = state.inventoryRef || "";
    out.inventoryLastReviewed = state.inventoryLastReviewed || "";
  }
  if (level === "L5") out.contractClauseRef = state.contractClauseRef || "";
  const ser = Assets.serializeAssetsForSave(state);
  if (ser.include) out.assets = ser.value;
  return out;
}

function chromePath() {
  return [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ].filter(Boolean).find(function (p) { return fs.existsSync(p); });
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
    const p = decodeURIComponent((req.url || "").split("?")[0]);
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
      res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
      res.end(data);
    });
  });
  return new Promise(function (resolve) {
    server.listen(0, "127.0.0.1", function () { resolve(server); });
  });
}

function decodeHtmlEntities(text) {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function axePath() {
  if (process.env.AXE_CORE_PATH && fs.existsSync(process.env.AXE_CORE_PATH)) {
    return process.env.AXE_CORE_PATH;
  }
  const prefix = path.join(os.tmpdir(), "axe-core");
  const installed = path.join(prefix, "node_modules", "axe-core", "axe.min.js");
  if (!fs.existsSync(installed)) {
    execSync("npm install --prefix " + prefix + " --no-save axe-core", { stdio: "pipe" });
  }
  return installed;
}

async function waitDialog(page, ms) {
  const started = Date.now();
  const limit = ms || 4000;
  while (Date.now() - started < limit) {
    const open = await page.evaluate(function () {
      const d = document.getElementById("dc-confirm-dialog");
      return !!(d && (d.open || d.hasAttribute("open")));
    });
    if (open) return true;
    await new Promise(function (r) { setTimeout(r, 40); });
  }
  return false;
}

async function dialogGone(page, ms) {
  const started = Date.now();
  const limit = ms || 4000;
  while (Date.now() - started < limit) {
    const open = await page.evaluate(function () {
      const d = document.getElementById("dc-confirm-dialog");
      return !!(d && (d.open || d.hasAttribute("open")));
    });
    if (!open) return true;
    await new Promise(function (r) { setTimeout(r, 40); });
  }
  return false;
}

async function openTool(browser, base, stored, sessionSample) {
  const page = await browser.newPage();
  const alerts = [];
  page.__alerts = alerts;
  page.on("dialog", async function (dialog) {
    alerts.push(dialog.message());
    await dialog.accept();
  });
  await page.setViewport({ width: 1280, height: 900 });
  await page.evaluateOnNewDocument(function (record, sample) {
    try { localStorage.clear(); } catch (e) { /* ignore */ }
    try { sessionStorage.clear(); } catch (e) { /* ignore */ }
    if (record) localStorage.setItem("srf-redteam-scope-v1", JSON.stringify(record));
    if (sample) sessionStorage.setItem("srf-redteam-scope-sample-v1", JSON.stringify(sample));
  }, stored || null, sessionSample || null);
  await page.goto(base + "/tools/redteam-scope/", { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForSelector("#f-system", { timeout: 30000 });
  await page.waitForSelector("[data-sample-load='starter']", { timeout: 15000 });
  return page;
}

async function snapshotStorage(page) {
  return page.evaluate(function () {
    return {
      record: localStorage.getItem("srf-redteam-scope-v1"),
      sample: sessionStorage.getItem("srf-redteam-scope-sample-v1"),
      search: location.search,
      hash: location.hash,
      system: document.querySelector("#f-system") ? document.querySelector("#f-system").value : ""
    };
  });
}

async function importChooser(page, filePath) {
  const [chooser] = await Promise.all([
    page.waitForFileChooser({ timeout: 10000 }),
    page.click("#btn-import")
  ]);
  await chooser.accept([filePath]);
}

function htmlEntitiesOk(files) {
  const em = "\u2014";
  const en = "\u2013";
  files.forEach(function (rel) {
    const raw = fs.readFileSync(path.join(ROOT, rel), "utf8");
    check(rel + " has no em dash or en dash", raw.indexOf(em) === -1 && raw.indexOf(en) === -1);
    const sampleQuery = "?" + "sample=";
    check(rel + " has no sample query string", raw.indexOf(sampleQuery) === -1);
  });
}

(function staticChecks() {
  Object.keys(EXPECTED).forEach(function (name) {
    const buf = readExample(name);
    const spec = EXPECTED[name];
    check(name + " byte length", buf.length === spec.bytes, buf.length);
    check(name + " SHA-256", sha256(buf) === spec.sha, sha256(buf));
    check(name + " has no trailing newline", buf[buf.length - 1] !== 0x0a);
    let parsed = null;
    try { parsed = JSON.parse(buf.toString("utf8")); } catch (e) { parsed = null; }
    check(name + " is valid JSON", !!parsed);
    const ascii = buf.every(function (b) { return b < 128; });
    check(name + " is pure ASCII", ascii);
    const text = buf.toString("utf8");
    check(name + " has no em dash or en dash", text.indexOf("\u2014") === -1 && text.indexOf("\u2013") === -1);
  });

  const s1 = JSON.parse(readExample("example-plant-floor-agent-v1.json").toString("utf8"));
  const s2 = JSON.parse(readExample("example-autonomous-plant-floor-l5.json").toString("utf8"));
  const s3 = JSON.parse(readExample("example-plant-floor-malformed-assets.json").toString("utf8"));

  const i1 = importLike(s1);
  check("Sample 1 import has no asset issues", !(i1.assetIssues && i1.assetIssues.length), JSON.stringify(i1.assetIssues));
  check("Sample 1 authRef is fictional demo reference",
    i1.assets && i1.assets[0] && i1.assets[0].authRef === "DEMO-AUTH-REF-001 (fictional)",
    i1.assets && i1.assets[0] && i1.assets[0].authRef);
  const layers = JSON.parse(fs.readFileSync(path.join(ROOT, "data/layers.json"), "utf8")).layers;
  const sign1 = Export.buildSignOffResult(i1, layers);
  check("Sample 1 sign-off conclusion", sign1.conclusion === SAMPLE1_CONCLUSION, sign1.conclusion);

  const i2 = importLike(s2);
  check("Sample 2 import has no asset issues", !(i2.assetIssues && i2.assetIssues.length), JSON.stringify(i2.assetIssues));
  const names = (i2.assets || []).map(function (a) { return a.id + ":" + a.name; }).join("|");
  check("Sample 2 assigned IDs in file order",
    names === "AST-01:Live process|AST-02:Emulated PLC|AST-03:Safety instrumented system",
    names);
  const views2 = Assets.computeAssets(i2, {
    layerStatus: function (code) { return Export.assetLayerStatus(i2, layers, code); }
  });
  const v01 = views2.filter(function (v) { return v.id === "AST-01"; })[0];
  const v02 = views2.filter(function (v) { return v.id === "AST-02"; })[0];
  const v03 = views2.filter(function (v) { return v.id === "AST-03"; })[0];
  check("Sample 2 AST-01 and AST-03 are DO NOT TEST",
    v01 && (v01.tags || []).indexOf("[DO NOT TEST]") !== -1 &&
    v03 && (v03.tags || []).indexOf("[DO NOT TEST]") !== -1 &&
    v02 && (v02.tags || []).indexOf("[DO NOT TEST]") === -1);
  const sign2 = Export.buildSignOffResult(i2, layers);
  check("Sample 2 independence review reminder", sign2.independencePrompt === INDEPENDENCE);
  check("Sample 2 sign-off conclusion", sign2.conclusion === SAMPLE2_CONCLUSION, sign2.conclusion);
  check("Sample 2 providerEnforcedTermination stays false string", i2.providerEnforcedTermination === "false");

  const i3 = importLike(s3);
  const codes = (i3.assetIssues || []).map(function (row) { return row.code; }).sort();
  check("Sample 3 assetImportFailed", i3.assetImportFailed === true);
  check("Sample 3 asset issue codes",
    codes.indexOf("ASSET_SCOPE_INVALID") !== -1 &&
    codes.indexOf("ASSET_SAFETY_FLAG_INVALID") !== -1 &&
    codes.indexOf("ASSET_LAYERS_REQUIRED") !== -1 &&
    codes.indexOf("ASSET_IMPORT_FAILED") !== -1,
    JSON.stringify(codes));
  const exp3 = exportLike(i3);
  check("Sample 3 export keeps full-access",
    JSON.stringify(exp3.assets).indexOf("full-access") !== -1);
  check("Sample 3 export keeps safetyCritical yes string",
    JSON.stringify(exp3.assets).indexOf("\"yes\"") !== -1);
  check("Sample 3 export keeps layers string L3",
    JSON.stringify(exp3.assets).indexOf("\"L3\"") !== -1);
  const sign3 = Export.buildSignOffResult(i3, layers);
  check("Sample 3 sign-off conclusion", sign3.conclusion === SAMPLE3_CONCLUSION, sign3.conclusion);

  function roundTrip(label, data) {
    const first = exportLike(importLike(data));
    const second = exportLike(importLike(first));
    check(label + " round trip JSON", JSON.stringify(first) === JSON.stringify(second));
  }
  roundTrip("Sample 1", s1);
  roundTrip("Sample 2", s2);
  roundTrip("Sample 3", s3);

  const s1Export = exportLike(i1);
  const s1Text = JSON.stringify(s1Export, null, 2);
  check("Sample 1 matches current Save JSON format",
    s1Text === readExample("example-plant-floor-agent-v1.json").toString("utf8"));

  const guide = fs.readFileSync(path.join(ROOT, "tools/redteam-scope/json-input/index.html"), "utf8");
  const m = guide.match(/<pre id="example-json" tabindex="0"><code>([\s\S]*?)<\/code><\/pre>/);
  check("OD-4 inline example block is present", !!m);
  if (m) {
    const inline = decodeHtmlEntities(m[1]);
    check("OD-4 inline block equals published Sample 1",
      inline === readExample("example-plant-floor-agent-v1.json").toString("utf8"));
  }
  check("Guide table landmark label is unchanged",
    guide.indexOf('aria-label="Fields in the export table"') !== -1);
  check("Guide adds artifact_type row", /<code>artifact_type<\/code>/.test(guide));
  check("Guide adds schema_version row", /<code>schema_version<\/code>/.test(guide));
  check("Guide no longer says it does not otherwise validate",
    guide.indexOf("It does not otherwise validate the file.") === -1);
  check("Guide uses Save JSON heading", guide.indexOf("What Save JSON saves") !== -1);
  check("Guide Group B heading is present",
    guide.indexOf("Validation and safety-warning demos") !== -1);
  check("Guide marks demos as not a template",
    guide.indexOf("Not a template") !== -1);

  const toolHtml = fs.readFileSync(path.join(ROOT, "tools/redteam-scope/index.html"), "utf8");
  check("Tool sample picker is closed by default",
    /<details id="sample-picker" class="sample-picker">/.test(toolHtml) &&
    toolHtml.indexOf('<details id="sample-picker" open') === -1);
  check("Tool Group B demos are collapsed",
    /<details id="sample-group-b" class="sample-group sample-group--demos">/.test(toolHtml) &&
    toolHtml.indexOf('<details id="sample-group-b" open') === -1);
  check("Tool has no sample query strings",
    !/\?/.test((toolHtml.match(/href="\/tools\/redteam-scope\/examples\/[^"]+"/g) || []).join("")));
  check("Guide has no sample query strings",
    !/\?/.test((guide.match(/href="\/tools\/redteam-scope\/examples\/[^"]+"/g) || []).join("")));

  htmlEntitiesOk([
    "tools/redteam-scope/index.html",
    "tools/redteam-scope/json-input/index.html",
    "tools/redteam-scope/app.js",
    "tools/redteam-scope/styles.css",
    "scripts/test_redteam_samples.js"
  ]);

  const ct01 = fs.readFileSync(path.join(ROOT, "scripts/test_ct01_import_guards.js"), "utf8");
  check("Legacy format example remains in import guard tests",
    ct01.indexOf("Claims triage assistant") !== -1 &&
    ct01.indexOf("Red Team documented legacy example") !== -1);

  const matrix = JSON.parse(fs.readFileSync(path.join(ROOT, "data/matrix.json"), "utf8"));
  const models = (matrix.models || []).map(function (row) { return row.id; });
  check("Self-Managed is a live operating model", models.indexOf("Self-Managed") !== -1);
  const layerIds = layers.map(function (row) { return row.id; }).join(",");
  check("Layer ids L1 to L5 resolve", layerIds.indexOf("L1") !== -1 && layerIds.indexOf("L5") !== -1);
  const oversight = JSON.parse(fs.readFileSync(path.join(ROOT, "data/oversight-levels.json"), "utf8"));
  const autoIds = (oversight.autonomy_levels || []).map(function (row) { return row.id; });
  const tierIds = (oversight.override_tiers || []).map(function (row) { return row.id; });
  check("Autonomy L2 and L5 resolve", autoIds.indexOf("L2") !== -1 && autoIds.indexOf("L5") !== -1);
  check("Tiers T1 and T4 resolve", tierIds.indexOf("T1") !== -1 && tierIds.indexOf("T4") !== -1);
  check("Sample 1 asset id AST-01 matches pattern", /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/.test("AST-01"));
  const fixture = fs.readFileSync(path.join(ROOT, "scripts/fixtures/redteam-scope/manufacturing-airgapped.json"));
  check("Manufacturing fixture is not replaced by Sample 1",
    sha256(fixture) !== EXPECTED["example-plant-floor-agent-v1.json"].sha);

  const md1 = Export.renderMarkdown(Export.buildExportModel({
    state: i1, layers: layers,
    models: matrix.models,
    threats: JSON.parse(fs.readFileSync(path.join(ROOT, "data/threats.json"), "utf8")).threats,
    links: null, generatedAt: "STAMP", oversight: oversight
  }));
  check("Sample 1 markdown keeps fictional markers",
    md1.indexOf("(demo)") !== -1 || md1.indexOf("(fictional)") !== -1);
})();

async function browserChecks() {
  const chrome = chromePath();
  if (!chrome) {
    check("Chrome is available for sample checks", false, "set CHROME_PATH");
    return;
  }
  let puppeteer;
  try { puppeteer = require(PUPPETEER); } catch (err) {
    check("puppeteer-core is available", false, err.message);
    return;
  }
  try { fs.mkdirSync(ARTIFACT_DIR, { recursive: true }); } catch (e) { /* ignore */ }
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "rt-samples-"));
  const sample1Path = path.join(EXAMPLES, "example-plant-floor-agent-v1.json");
  const server = await serve();
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    protocolTimeout: 120000,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });
  const base = "http://127.0.0.1:" + server.address().port;
  let axeFile = "";
  try { axeFile = axePath(); } catch (e) { axeFile = ""; }

  async function openSamplePicker(page, id) {
    await page.evaluate(function (sampleId) {
      const picker = document.getElementById("sample-picker");
      if (picker) picker.open = true;
      const groupB = document.getElementById("sample-group-b");
      if (groupB && (sampleId === "edge" || sampleId === "malformed")) groupB.open = true;
    }, id);
  }

  async function loadSampleBtn(page, id) {
    await openSamplePicker(page, id);
    await page.click("[data-sample-load='" + id + "']");
  }

  try {
    const fresh = await openTool(browser, base, null);
    const pickerOpen = await fresh.evaluate(function () {
      const d = document.getElementById("sample-picker");
      const b = document.getElementById("sample-group-b");
      return { picker: d && d.open, groupB: b && b.open };
    });
    check("Fresh visit keeps Try a fictional sample closed", pickerOpen.picker === false);
    check("Tool Group B stays collapsed", pickerOpen.groupB === false);

    const beforeFresh = await snapshotStorage(fresh);
    await loadSampleBtn(fresh, "starter");
    try {
      await fresh.waitForFunction(function () {
        const b = document.getElementById("sample-banner");
        const sys = document.querySelector("#f-system");
        const live = document.getElementById("sample-live");
        return b && !b.hidden && sys && sys.value.indexOf("Plant-floor agent") !== -1 &&
          live && live.textContent.indexOf("Fictional demo loaded: Plant-floor agent") !== -1;
      }, { timeout: 15000 });
    } catch (err) {
      const debug = await fresh.evaluate(function () {
        const api = window.SrfRedteamScopeTest || {};
        return {
          dirty: api.recordHasEntries ? api.recordHasEntries() : null,
          current: api.persistableState ? api.persistableState() : null,
          base: api.freshBaseline ? api.freshBaseline() : null,
          dialog: !!(document.getElementById("dc-confirm-dialog") &&
            (document.getElementById("dc-confirm-dialog").open ||
             document.getElementById("dc-confirm-dialog").hasAttribute("open"))),
          system: document.querySelector("#f-system") && document.querySelector("#f-system").value,
          alerts: 0
        };
      });
      throw new Error("starter load failed " + JSON.stringify(debug).slice(0, 1500) + " " + err.message);
    }
    const dialogOnFresh = await fresh.evaluate(function () {
      return !!document.getElementById("dc-confirm-dialog");
    });
    check("Empty form Load sample skips the dialog", !dialogOnFresh);
    const banner = await fresh.evaluate(function () {
      const b = document.getElementById("sample-banner");
      const t = document.getElementById("sample-banner-text");
      const live = document.getElementById("sample-live");
      const focus = document.activeElement ? document.activeElement.id : "";
      return {
        hidden: b.hidden,
        text: t ? t.textContent : "",
        live: live ? live.textContent : "",
        focus: focus,
        conclusion: document.querySelector("#signoff-conclusion")
          ? document.querySelector("#signoff-conclusion").textContent : "",
        sampleKey: sessionStorage.getItem("srf-redteam-scope-sample-v1"),
        record: localStorage.getItem("srf-redteam-scope-v1"),
        search: location.search,
        auth: (function () {
          const n = document.getElementById("asset-AST-01-auth");
          return n ? n.value : "";
        })()
      };
    });
    check("Starter banner text",
      banner.text.indexOf("Fictional demo loaded: Plant-floor agent (starter example).") !== -1,
      banner.text);
    check("Load sample announces in the live region",
      banner.live.indexOf("Fictional demo loaded: Plant-floor agent") !== -1, banner.live);
    check("Focus moves to the sample banner heading", banner.focus === "sample-banner-title");
    check("Starter conclusion in the tool", banner.conclusion === SAMPLE1_CONCLUSION, banner.conclusion);
    check("Starter asset authRef in the form", banner.auth === "DEMO-AUTH-REF-001 (fictional)");
    check("Sample marker is not stored in the record JSON",
      banner.record && banner.record.indexOf("srf-redteam-scope-sample-v1") === -1 &&
      banner.record.indexOf("\"sample\"") === -1);
    check("Load sample does not use a query string", banner.search === "");
    const origin = JSON.parse(banner.sampleKey || "{}");
    check("Sample origin uses a separate sessionStorage key", origin.id === "starter" && origin.dismissed === false);

    const persisted = await fresh.evaluate(function () {
      return {
        record: JSON.parse(localStorage.getItem("srf-redteam-scope-v1") || "null"),
        sample: JSON.parse(sessionStorage.getItem("srf-redteam-scope-sample-v1") || "null")
      };
    });
    const reloaded = await openTool(browser, base, persisted.record, persisted.sample);
    const afterReload = await reloaded.evaluate(function () {
      const b = document.getElementById("sample-banner");
      const t = document.getElementById("sample-banner-text");
      return { hidden: !b || b.hidden, text: t ? t.textContent : "" };
    });
    check("Sample banner survives reload",
      afterReload.hidden === false && afterReload.text.indexOf("starter example") !== -1,
      JSON.stringify(afterReload));
    await reloaded.evaluate(function () {
      const d = document.getElementById("sample-picker");
      if (d) d.open = true;
    });
    await reloaded.screenshot({
      path: path.join(ARTIFACT_DIR, "redteam_scope_sample_banner_1280.png"),
      fullPage: true
    });
    await reloaded.close();
    check("Privacy: no user entries in location.search after starter load", beforeFresh.search === "");
    await fresh.close();

    const edge = await openTool(browser, base, null);
    await loadSampleBtn(edge, "edge");
    await edge.waitForFunction(function () {
      const t = document.getElementById("sample-banner-text");
      return t && t.textContent.indexOf("high-risk edge-case demo") !== -1;
    }, { timeout: 15000 });
    const edgeUi = await edge.evaluate(function () {
      return {
        banner: document.getElementById("sample-banner-text").textContent,
        conclusion: document.querySelector("#signoff-conclusion").textContent,
        halt: (function () {
          const n = document.querySelector('input[name="provider-halt"]:checked');
          return n ? n.value : "";
        })(),
        independence: document.querySelector("#asset-independence-review")
          ? document.querySelector("#asset-independence-review").textContent : "",
        alerts: 0
      };
    });
    check("Sample 2 banner", edgeUi.banner.indexOf("not a template") !== -1, edgeUi.banner);
    check("Sample 2 tool conclusion", edgeUi.conclusion === SAMPLE2_CONCLUSION, edgeUi.conclusion);
    check("Sample 2 halt value is the string false", edgeUi.halt === "false");
    check("Sample 2 independence reminder is shown",
      edgeUi.independence.indexOf("Safety Instrumented System (SIS)") !== -1, edgeUi.independence);
    check("Sample 2 load raised no alert", edge.__alerts.length === 0, JSON.stringify(edge.__alerts));
    await edge.close();

    const mal = await openTool(browser, base, null);
    await loadSampleBtn(mal, "malformed");
    await mal.waitForFunction(function () {
      const warn = document.querySelector("#asset-import-warning");
      const t = document.getElementById("sample-banner-text");
      return warn && warn.hidden === false && t && t.textContent.indexOf("import-validation") !== -1;
    }, { timeout: 15000 });
    const malUi = await mal.evaluate(function () {
      return {
        banner: document.getElementById("sample-banner-text").textContent,
        conclusion: document.querySelector("#signoff-conclusion").textContent,
        warn: document.querySelector("#asset-import-warning").textContent
      };
    });
    check("Sample 3 banner", malUi.banner.indexOf("intentionally invalid") !== -1, malUi.banner);
    check("Sample 3 tool conclusion", malUi.conclusion === SAMPLE3_CONCLUSION, malUi.conclusion);
    check("Sample 3 shows unreadable asset warning",
      malUi.warn.indexOf("Asset boundaries could not be fully read") !== -1, malUi.warn);
    check("Sample 3 load raised no alert", mal.__alerts.length === 0, JSON.stringify(mal.__alerts));
    await mal.close();

    const dirtyCases = [
      { id: "system", record: { system: "x" } },
      { id: "org", record: { org: "x" } },
      { id: "vendor", record: { vendor: "x" } },
      { id: "testers", record: { testers: "x" } },
      { id: "model", record: { model: "Self-Managed" } },
      { id: "vertical", record: { vertical: "manufacturing" } },
      { id: "autonomy", record: { autonomy: "L2", autonomyLevel: "L2" } },
      { id: "autonomyLevel", record: { autonomyLevel: "L5" } },
      { id: "window", record: { window: "x" } },
      { id: "layer-owner", record: { layers: { L1: { ownerType: "customer", otherName: "", authRef: "" } } } },
      { id: "layer-otherName", record: { layers: { L1: { ownerType: "other", otherName: " ", authRef: "" } } } },
      { id: "layer-authRef", record: { layers: { L1: { ownerType: "other", otherName: "", authRef: " " } } } },
      { id: "evidenceNotes", record: { evidenceNotes: "x" } },
      { id: "gaps", record: { gaps: "x" } },
      { id: "decision", record: { decision: "Approved" } },
      { id: "date-cleared", record: { date: "" } },
      { id: "approver", record: { approver: "x" } },
      { id: "review", record: { review: "x" } },
      { id: "modelOwnership", record: { model: "Self-Managed", modelOwnership: "customer_owned" } },
      { id: "deploymentCharacteristics", record: { deploymentCharacteristics: ["on-premises"] } },
      { id: "overrideTier", record: { overrideTier: "T4", autonomy: "L2", autonomyLevel: "L2" } },
      { id: "interventionContact", record: { interventionContact: "x", autonomy: "L2", autonomyLevel: "L2" } },
      { id: "inventoryRef", record: { inventoryRef: "x", autonomy: "L3", autonomyLevel: "L3" } },
      { id: "inventoryLastReviewed", record: { inventoryLastReviewed: "2026-01-01", autonomy: "L3", autonomyLevel: "L3" } },
      { id: "contractClauseRef", record: { contractClauseRef: "x", autonomy: "L5", autonomyLevel: "L5" } },
      { id: "includedExcludedThreats", record: { includedExcludedThreats: ["stopnoncompliance"], vertical: "manufacturing" } },
      { id: "includedExcludedVertical", record: { includedExcludedVertical: "manufacturing" } },
      { id: "providerEnforcedTermination", record: { providerEnforcedTermination: "false" } },
      { id: "l5OwnerNeedsReconfirmation", record: { l5OwnerNeedsReconfirmation: true } },
      { id: "assets-draft", record: { assets: [{ name: "", layers: [], scope: "", userDraft: true }] } },
      { id: "assets-original", record: { assets: "none" } },
      { id: "system-whitespace", record: { system: "   " } }
    ];

    async function expectConfirm(label, record, pathKind) {
      const page = await openTool(browser, base, record);
      if (record && Object.prototype.hasOwnProperty.call(record, "date") && record.date === "") {
        await page.$eval("#f-date", function (el) {
          el.value = "";
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
        });
      }
      const before = await snapshotStorage(page);
      if (pathKind === "load") {
        await loadSampleBtn(page, "starter");
      } else {
        await importChooser(page, sample1Path);
      }
      const opened = await waitDialog(page, 6000);
      check(pathKind + " confirms for " + label, opened, JSON.stringify(before.system));
      if (opened) {
        const focused = await page.evaluate(function () {
          return document.activeElement ? document.activeElement.id : "";
        });
        if (label === "system") {
          check(pathKind + " dialog default focus is Cancel for " + label, focused === "dc-confirm-cancel", focused);
        }
        await page.click("#dc-confirm-cancel");
        await dialogGone(page, 4000);
        const after = await snapshotStorage(page);
        check(pathKind + " cancel keeps " + label, after.record === before.record, after.system);
      }
      await page.close();
    }

    for (let i = 0; i < dirtyCases.length; i++) {
      await expectConfirm(dirtyCases[i].id, dirtyCases[i].record, "load");
      await expectConfirm(dirtyCases[i].id, dirtyCases[i].record, "import");
    }

    const ignoreOversight = await openTool(browser, base, { oversightLevelsVersion: "9.9" });
    await loadSampleBtn(ignoreOversight, "starter");
    const ignoreOpened = await waitDialog(ignoreOversight, 1500);
    const ignoreLoaded = await ignoreOversight.evaluate(function () {
      const sys = document.querySelector("#f-system");
      return sys ? sys.value : "";
    });
    check("oversightLevelsVersion alone does not count as an entry",
      !ignoreOpened && ignoreLoaded.indexOf("Plant-floor agent") !== -1,
      JSON.stringify({ ignoreOpened: ignoreOpened, ignoreLoaded: ignoreLoaded }));
    await ignoreOversight.close();

    const escapePage = await openTool(browser, base, { system: "Keep me" });
    await loadSampleBtn(escapePage, "starter");
    check("Escape case opens the dialog", await waitDialog(escapePage, 6000));
    await escapePage.keyboard.press("Escape");
    await dialogGone(escapePage, 4000);
    const afterEsc = await snapshotStorage(escapePage);
    const escFocus = await escapePage.evaluate(function () {
      return document.activeElement ? document.activeElement.getAttribute("data-sample-load") : "";
    });
    check("Escape keeps the record", afterEsc.system === "Keep me", afterEsc.system);
    check("Escape returns focus to Load sample", escFocus === "starter", escFocus);
    await escapePage.close();

    const dlPage = await openTool(browser, base, { system: "Keep me" });
    await dlPage.evaluate(function () {
      window.__json = "";
      const orig = URL.createObjectURL.bind(URL);
      URL.createObjectURL = function (blob) {
        if (blob && blob.type === "application/json") {
          blob.text().then(function (text) { window.__json = text; });
        }
        return orig(blob);
      };
    });
    await loadSampleBtn(dlPage, "starter");
    check("Download-first case opens the dialog", await waitDialog(dlPage, 6000));
    await dlPage.click("#rt-confirm-download");
    await dlPage.waitForFunction(function () { return window.__json; }, { timeout: 10000 });
    const stillOpen = await dlPage.evaluate(function () {
      const d = document.getElementById("dc-confirm-dialog");
      return !!(d && (d.open || d.hasAttribute("open")));
    });
    const downloaded = await dlPage.evaluate(function () { return window.__json; });
    check("Download current JSON first keeps the dialog open", stillOpen);
    check("Download current JSON first saves the current record",
      downloaded.indexOf("Keep me") !== -1, downloaded.slice(0, 120));
    await dlPage.click("#dc-confirm-ok");
    await dlPage.waitForFunction(function () {
      const sys = document.querySelector("#f-system");
      return sys && sys.value.indexOf("Plant-floor agent") !== -1;
    }, { timeout: 15000 });
    check("Replace with sample loads after download-first", true);
    await dlPage.close();

    const failPage = await openTool(browser, base, { system: "Keep me" });
    await failPage.setRequestInterception(true);
    failPage.on("request", function (req) {
      if (req.url().indexOf("example-plant-floor-agent-v1.json") !== -1) {
        req.respond({ status: 404, contentType: "text/plain", body: "missing" });
      } else req.continue();
    });
    const failBefore = await snapshotStorage(failPage);
    await loadSampleBtn(failPage, "starter");
    await new Promise(function (r) { setTimeout(r, 800); });
    const failAfter = await snapshotStorage(failPage);
    check("Fetch failure leaves the form unchanged",
      failAfter.record === failBefore.record && failAfter.system === "Keep me",
      JSON.stringify(failPage.__alerts));
    check("Fetch failure shows an import-style alert", failPage.__alerts.length > 0);
    await failPage.close();

    const guardPage = await openTool(browser, base, { system: "Keep me" });
    await guardPage.setRequestInterception(true);
    guardPage.on("request", function (req) {
      if (req.url().indexOf("example-plant-floor-agent-v1.json") !== -1) {
        req.respond({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ artifact_type: "not-redteam" })
        });
      } else req.continue();
    });
    const guardBefore = await snapshotStorage(guardPage);
    await loadSampleBtn(guardPage, "starter");
    await new Promise(function (r) { setTimeout(r, 800); });
    const guardAfter = await snapshotStorage(guardPage);
    check("Guard rejection leaves the form unchanged",
      guardAfter.record === guardBefore.record && guardAfter.system === "Keep me");
    check("Guard rejection uses the import guard message",
      guardPage.__alerts.some(function (m) { return m.indexOf("not a Red Team Scoping record") !== -1; }),
      JSON.stringify(guardPage.__alerts));
    await guardPage.close();

    const tabA = await openTool(browser, base, { system: "Keep me" });
    try {
      await tabA.evaluate(function () {
        const api = window.SrfRedteamScopeTest;
        if (api && api.ensureGuard) api.ensureGuard();
        window.dispatchEvent(new StorageEvent("storage", {
          key: "srf-redteam-scope-records-v1",
          newValue: JSON.stringify({
            version: 1,
            items: { "RT-stale": { id: "RT-stale", system: "Other tab" } },
            activeId: "RT-stale"
          }),
          url: location.href
        }));
      });
      await loadSampleBtn(tabA, "starter");
      await waitDialog(tabA, 4000);
      if (await tabA.$("#dc-confirm-ok")) {
        await tabA.click("#dc-confirm-ok");
      }
      await new Promise(function (r) { setTimeout(r, 400); });
      const staleUi = await tabA.evaluate(function () {
        const status = document.getElementById("dc-tab-status");
        const sys = document.querySelector("#f-system");
        return {
          status: status ? status.textContent : "",
          hidden: status ? status.hidden : true,
          system: sys ? sys.value : ""
        };
      });
      check("Stale-tab Load sample does not replace the record",
        staleUi.system === "Keep me" || staleUi.hidden === false,
        JSON.stringify(staleUi));
    } catch (err) {
      check("Stale-tab Load sample does not replace the record", false, String(err && err.message ? err.message : err));
    }
    try { await tabA.close(); } catch (e) { /* ignore */ }

    const guidePage = await browser.newPage();
    await guidePage.setViewport({ width: 1280, height: 900 });
    await guidePage.goto(base + "/tools/redteam-scope/json-input/", { waitUntil: "networkidle0", timeout: 60000 });
    const guideUi = await guidePage.evaluate(function () {
      const a = document.getElementById("starter-examples");
      const b = document.getElementById("validation-demos");
      const fields = document.getElementById("record-fields");
      const example = document.getElementById("example-json");
      return {
        a: !!(a && a.offsetHeight),
        b: !!(b && b.offsetHeight),
        fields: !!(fields && fields.offsetHeight),
        example: example ? example.textContent.slice(0, 40) : "",
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
      };
    });
    check("Guide shows Group A", guideUi.a);
    check("Guide shows Group B open", guideUi.b);
    check("Guide shows updated fields table", guideUi.fields);
    check("Guide inline example starts with current format",
      guideUi.example.indexOf("\"artifact_type\"") !== -1, guideUi.example);
    check("Guide 1280 px has no horizontal overflow", !guideUi.overflow);
    await guidePage.screenshot({
      path: path.join(ARTIFACT_DIR, "redteam_scope_json_input_1280.png"),
      fullPage: true
    });

    async function overflowAndAxe(width, url, label) {
      const axeArgs = {
        context: {
          include: [["#main"], [".page-hero"]],
          exclude: [["site-nav"], ["site-footer"], [".skip-link"]]
        },
        options: { resultTypes: ["violations"] }
      };
      async function openPickerIfTool(page) {
        if (url.indexOf("json-input") === -1) {
          await page.waitForSelector("#sample-picker", { timeout: 15000 });
          await page.evaluate(function () {
            const d = document.getElementById("sample-picker");
            if (d) d.open = true;
            const b = document.getElementById("sample-group-b");
            if (b) b.open = true;
          });
        }
      }
      async function runAxe(page) {
        await page.addScriptTag({ path: axeFile });
        return page.evaluate(async function (args) {
          const res = await window.axe.run(args.context, args.options);
          return res.violations.map(function (v) {
            const nodes = (v.nodes || []).slice(0, 2).map(function (n) {
              return (n.target || []).join(" ") + " " + String(n.failureSummary || "").slice(0, 120);
            });
            return v.id + " [" + nodes.join(" | ") + "]";
          });
        }, axeArgs);
      }
      const lightPage = await browser.newPage();
      await lightPage.setViewport({ width: width, height: 900 });
      await lightPage.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
      await lightPage.goto(base + url, { waitUntil: "networkidle0", timeout: 60000 });
      await openPickerIfTool(lightPage);
      const overflow = await lightPage.evaluate(function () {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
      });
      check(label + " " + width + " px no horizontal overflow", !overflow);
      if (axeFile && fs.existsSync(axeFile)) {
        const violations = await runAxe(lightPage);
        check(label + " " + width + " px axe-core light", violations.length === 0, violations.join("; "));
      }
      await lightPage.close();
      const darkPage = await browser.newPage();
      await darkPage.setViewport({ width: width, height: 900 });
      await darkPage.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "dark" }]);
      await darkPage.goto(base + url, { waitUntil: "networkidle0", timeout: 60000 });
      await openPickerIfTool(darkPage);
      if (axeFile && fs.existsSync(axeFile)) {
        const dark = await runAxe(darkPage);
        check(label + " " + width + " px axe-core dark", dark.length === 0, dark.join("; "));
      }
      await darkPage.close();
    }

    await overflowAndAxe(1280, "/tools/redteam-scope/", "tool");
    await overflowAndAxe(375, "/tools/redteam-scope/", "tool");
    await overflowAndAxe(320, "/tools/redteam-scope/", "tool");
    await overflowAndAxe(1280, "/tools/redteam-scope/json-input/", "guide");
    await overflowAndAxe(375, "/tools/redteam-scope/json-input/", "guide");
    await overflowAndAxe(320, "/tools/redteam-scope/json-input/", "guide");

    const kb = await openTool(browser, base, { system: "Keep me" });
    await loadSampleBtn(kb, "starter");
    await waitDialog(kb, 6000);
    const kbFocus = await kb.evaluate(function () {
      return document.activeElement ? document.activeElement.id : "";
    });
    check("Keyboard: dialog focus starts on Cancel", kbFocus === "dc-confirm-cancel", kbFocus);
    await kb.keyboard.press("Tab");
    const afterTab = await kb.evaluate(function () {
      return document.activeElement ? document.activeElement.id : "";
    });
    check("Keyboard: Tab from Cancel moves to Replace", afterTab === "dc-confirm-ok", afterTab);
    await kb.keyboard.press("Tab");
    const afterTab2 = await kb.evaluate(function () {
      return document.activeElement ? document.activeElement.id : "";
    });
    check("Keyboard: Tab cycles to Download", afterTab2 === "rt-confirm-download", afterTab2);
    await kb.close();

    const netPage = await openTool(browser, base, null);
    const net = [];
    netPage.on("request", function (req) {
      const url = req.url();
      if (url.indexOf("data:") === 0 || url.indexOf("blob:") === 0 || url.indexOf("about:") === 0) return;
      net.push({ method: req.method(), url: url });
    });
    await netPage.evaluate(function () {
      const d = document.getElementById("sample-picker");
      if (d) d.open = true;
    });
    await loadSampleBtn(netPage, "starter");
    await netPage.waitForFunction(function () {
      const sys = document.querySelector("#f-system");
      return sys && sys.value.indexOf("Plant-floor agent") !== -1;
    }, { timeout: 15000 });
    await new Promise(function (r) { setTimeout(r, 400); });
    const badNet = net.filter(function (row) {
      return row.method !== "GET" || row.url.indexOf("?") !== -1 && row.url.indexOf("/examples/") !== -1;
    });
    const sampleGets = net.filter(function (row) {
      return row.url.indexOf("/tools/redteam-scope/examples/") !== -1;
    });
    check("Privacy: sample load uses HTTP GET",
      sampleGets.length > 0 && sampleGets.every(function (row) { return row.method === "GET"; }),
      JSON.stringify(sampleGets));
    check("Privacy: sample URLs have no query string",
      sampleGets.every(function (row) { return row.url.indexOf("?") === -1; }),
      JSON.stringify(sampleGets));
    check("Privacy: load sample does not POST user entries",
      badNet.filter(function (row) { return row.method !== "GET"; }).length === 0,
      JSON.stringify(badNet));
    const loc = await netPage.evaluate(function () {
      return { search: location.search, hash: location.hash, href: location.href };
    });
    check("Privacy: no sample id in the page address",
      loc.search === "" && loc.href.indexOf("sample=") === -1, JSON.stringify(loc));
    await netPage.close();
    try { await fresh.close(); } catch (e) { /* ignore */ }
  } finally {
    await browser.close();
    await new Promise(function (resolve) { server.close(resolve); });
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  }
}

browserChecks().then(function () {
  if (failed) {
    console.log("FAILED " + failed);
    process.exit(1);
  }
  console.log("All red team sample checks passed.");
}).catch(function (err) {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
