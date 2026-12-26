#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");
const ARTIFACT_DIR = process.env.S27_SCREENSHOT_DIR
  ? path.resolve(process.env.S27_SCREENSHOT_DIR)
  : path.join(os.tmpdir(), "s27-pr1");
const DC = require("../shared/deployment-context.js");
global.SrfDeploymentContext = DC;
require("../tools/threat-model/context-export.js");
require("../tools/regulation-discovery/context-export.js");
const TM = global.SrfThreatModelContext;
const RD = global.SrfRegulationDiscoveryContext;

let failed = 0;
function check(name, cond, detail) {
  if (cond) console.log("PASS " + name);
  else {
    failed += 1;
    console.log("FAIL " + name + (detail ? " " + String(detail).slice(0, 500) : ""));
  }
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

function writeJson(dir, name, value) {
  const file = path.join(dir, name);
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
  return file;
}

function clone(v) { return JSON.parse(JSON.stringify(v)); }

function validEnvelope(extra) {
  const base = {
    artifact_type: "srf-deployment-context",
    schema_version: "1.1",
    identity: {
      local_namespace: "local:northwind-o2c",
      context_id: "ctx-northwind01",
      context_revision: 1,
      deployment_boundary: "Fictional Northwind Order to Cash tenant",
      created_at: "2026-12-21T18:52:00-08:00",
      as_of: "2026-12-21",
      snapshot_id: null,
      snapshot_time: null,
      active_overlays: []
    },
    source: {
      source_artifact_type: "srf-decision-record",
      source_schema_version: "1.1",
      source_local_ref: "ADR-1",
      exported_by_user_confirmed: true
    },
    vocabularies: { matrix_version: "1.1", oversight_levels_version: "1.1" },
    confirmed_facts: {
      system: "Northwind Order to Cash (O2C)",
      model: "AI-SaaS",
      vertical: "manufacturing",
      autonomy: "L2",
      override: "T3"
    },
    omitted_fields: ["org", "vendor", "decision", "approver", "layers", "gaps"]
  };
  return Object.assign(base, extra || {});
}

function parseText(obj, dest) {
  const text = typeof obj === "string" ? obj : JSON.stringify(obj);
  return DC.parseEnvelope(text, {
    byteSize: Buffer.byteLength(text),
    destinationTool: dest || "srf-decision-record"
  });
}

function silentFallback(fn) {
  return /\|\|\s*["']AI-SaaS["']/.test(Function.prototype.toString.call(fn));
}

function heldName() {
  return "working_" + "internal_gap_status";
}

function loadExample() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, "tools/threat-model/example-o2c.json"), "utf8"));
}

function buildFromFacts(facts, extra) {
  extra = extra || {};
  const opts = {
    facts: facts,
    deploymentBoundary: extra.deploymentBoundary || "Fictional plant boundary",
    asOf: extra.asOf || "2026-12-01",
    sourceArtifactType: extra.sourceArtifactType || "srf-decision-record",
    sourceLocalRef: extra.sourceLocalRef || "ADR-1",
    localNamespace: extra.localNamespace || "local:adr-tool",
    omittedFields: extra.omittedFields || []
  };
  if (Object.prototype.hasOwnProperty.call(extra, "snapshotId")) opts.snapshotId = extra.snapshotId;
  if (Object.prototype.hasOwnProperty.call(extra, "snapshotTime")) opts.snapshotTime = extra.snapshotTime;
  if (Object.prototype.hasOwnProperty.call(extra, "activeOverlays")) opts.activeOverlays = extra.activeOverlays;
  if (Object.prototype.hasOwnProperty.call(extra, "oversightVersion")) opts.oversightVersion = extra.oversightVersion;
  return DC.buildEnvelope(opts);
}

function unitTests() {
  check("SCHEMA_VERSION is 1.1", DC.SCHEMA_VERSION === "1.1");
  check("TOOL_NAMES includes threat model", !!DC.TOOL_NAMES["srf-threat-model"]);
  check("TOOL_NAMES includes regulation discovery", !!DC.TOOL_NAMES["srf-regulation-discovery"]);
  const retiredId = "TRN-identifier" + "-01";
  check("TRN-ID-01 name is used, never the retired identifier label",
    fs.readFileSync(__filename, "utf8").indexOf(retiredId) === -1);

  const mixed = validEnvelope();
  mixed.confirmed_facts.model = "MIXED";
  check("N-01 MIXED rejected", !parseText(mixed).ok);
  const aiSaasCode = validEnvelope();
  aiSaasCode.confirmed_facts.model = "AI_SAAS";
  check("N-01 AI_SAAS code rejected", !parseText(aiSaasCode).ok);

  const v10 = validEnvelope({ schema_version: "1.0" });
  const p10 = parseText(v10);
  check("N-07 schema 1.0 rejected", !p10.ok);
  check("N-07 schema 1.0 re-export copy", p10.error === DC.MSG_SCHEMA_10, p10.error);
  check("N-07 schema 1.1 accepted", parseText(validEnvelope()).ok);
  const src10 = validEnvelope();
  src10.source.source_schema_version = "1.0";
  const pSrc10 = parseText(src10);
  check("N-07 source_schema_version 1.0 rejected", !pSrc10.ok);
  check("N-07 source_schema_version 1.0 re-export copy", pSrc10.error === DC.MSG_SOURCE_SCHEMA_10, pSrc10.error);
  const missing = validEnvelope();
  delete missing.schema_version;
  check("N-07 missing schema_version rejected", !parseText(missing).ok);
  check("N-07 schema 1.2 rejected", !parseText(validEnvelope({ schema_version: "1.2" })).ok);
  check("N-07 numeric 1 rejected", !parseText(validEnvelope({ schema_version: 1 })).ok);
  check("N-07 numeric 1.1 rejected", !parseText(validEnvelope({ schema_version: 1.1 })).ok);

  const tmSrc = validEnvelope();
  tmSrc.source.source_artifact_type = "srf-threat-model";
  check("N-08 updated reader accepts srf-threat-model", parseText(tmSrc).ok, parseText(tmSrc).error);
  const rdSrc = validEnvelope();
  rdSrc.source.source_artifact_type = "srf-regulation-discovery";
  check("N-08 updated reader accepts srf-regulation-discovery", parseText(rdSrc).ok, parseText(rdSrc).error);

  check("TRN-MODEL-01b cleanAdrRecord has no silent fallback", !silentFallback(DC.cleanAdrRecord));
  check("TRN-MODEL-01b cleanRtRecord has no silent fallback", !silentFallback(DC.cleanRtRecord));
  check("TRN-MODEL-01b chosenAdrRtModel has no silent fallback", !silentFallback(DC.chosenAdrRtModel));
  check("TRN-MODEL-01b cleanAdrRecord without model returns null", DC.cleanAdrRecord({ system: "Fictional" }) === null);
  check("TRN-MODEL-01b cleanRtRecord without model returns null", DC.cleanRtRecord({ system: "Fictional" }) === null);
  check("TRN-MODEL-01b empty model returns null", DC.cleanAdrRecord({ system: "Fictional", model: "" }) === null);
  check("TRN-MODEL-01b MIXED model returns null", DC.cleanAdrRecord({ system: "Fictional", model: "MIXED" }) === null);
  const adrOk = DC.cleanAdrRecord({ system: "Fictional", model: "IaaS" }, ["L1", "L2", "L3", "L4", "L5"]);
  check("TRN-MODEL-01b explicit IaaS is kept", adrOk && adrOk.model === "IaaS");
  const rtOk = DC.cleanRtRecord({ system: "Fictional", model: "AI-PaaS" }, ["L1", "L2", "L3", "L4", "L5"]);
  check("TRN-MODEL-01b explicit AI-PaaS is kept", rtOk && rtOk.model === "AI-PaaS");

  const example = loadExample();
  check("TM-P1 example is Agent-PaaS", example.system.operating_model === "Agent-PaaS");
  const tmFacts = TM.factsFromModel(example);
  check("TM-P1 exporter offers system", tmFacts.facts.system === example.system.name);
  check("TM-P1 exporter offers Agent-PaaS", tmFacts.facts.model === "Agent-PaaS");
  const tmBuilt = buildFromFacts(tmFacts.facts, {
    sourceArtifactType: "srf-threat-model",
    sourceLocalRef: "threat-model-open",
    localNamespace: "local:threat-model-tool",
    oversightVersion: null
  });
  check("TM-P1 envelope builds", tmBuilt.ok, tmBuilt.error);
  check("TM-P1 schema 1.1", tmBuilt.ok && tmBuilt.envelope.schema_version === "1.1");
  check("TM-P1 source_schema_version 1.1 not native draft",
    tmBuilt.ok && tmBuilt.envelope.source.source_schema_version === "1.1" &&
    tmBuilt.envelope.source.source_schema_version !== "0.2.0-draft");
  check("L1 ADR/RT-style snapshots stay empty on TM facts without snapshot",
    tmBuilt.ok && tmBuilt.envelope.identity.snapshot_id === null &&
    tmBuilt.envelope.identity.snapshot_time === null &&
    Array.isArray(tmBuilt.envelope.identity.active_overlays) &&
    tmBuilt.envelope.identity.active_overlays.length === 0);

  const rdPacked = RD.factsFromInputs({
    operatingModel: "AI_PAAS",
    verticals: ["HEALTHCARE"],
    autonomyLevel: "L3"
  });
  check("RD-P1 maps AI_PAAS", rdPacked.facts.model === "AI-PaaS");
  check("RD-P1 maps HEALTHCARE", rdPacked.facts.vertical === "healthcare");
  check("RD-P1 maps L3", rdPacked.facts.autonomy === "L3");
  const rdBuilt = buildFromFacts(Object.assign({ system: "Fictional claims desk" }, rdPacked.facts), {
    sourceArtifactType: "srf-regulation-discovery",
    sourceLocalRef: "regulation-discovery-open",
    localNamespace: "local:regulation-discovery-tool",
    oversightVersion: "1.1"
  });
  check("RD-P1 envelope builds", rdBuilt.ok, rdBuilt.error);
  check("RD-P1 source_schema_version 1.1 not numeric 1",
    rdBuilt.ok && rdBuilt.envelope.source.source_schema_version === "1.1" &&
    rdBuilt.envelope.source.source_schema_version !== 1);

  const mixedOmit = RD.factsFromInputs({ operatingModel: "MIXED", verticals: ["HEALTHCARE"], autonomyLevel: "L2" });
  check("S27-2 MIXED omitted from facts", mixedOmit.facts.model == null);
  check("S27-2 MIXED note present", mixedOmit.notes.some(function (n) { return n.indexOf("MIXED") !== -1; }));
  const mixedEnv = buildFromFacts(Object.assign({ system: "Fictional mixed" }, mixedOmit.facts), {
    sourceArtifactType: "srf-regulation-discovery",
    sourceLocalRef: "regulation-discovery-open",
    localNamespace: "local:regulation-discovery-tool",
    oversightVersion: mixedOmit.facts.autonomy ? "1.1" : null
  });
  check("S27-2 MIXED never emitted", mixedEnv.ok && mixedEnv.text.indexOf("MIXED") === -1, mixedEnv.error);

  const canaryModel = loadExample();
  canaryModel.system.description = "CANARY-RD-DESC-ZX91 stays in source";
  canaryModel.stakeholders = (canaryModel.stakeholders || []).concat([{
    id: "stk.canary",
    name: "CANARY-PERSONA-ZX91"
  }]);
  if (canaryModel.components && canaryModel.components[0] && canaryModel.components[0].owner) {
    canaryModel.components[0].owner.name = "CANARY-OWNER-ZX91";
  }
  canaryModel.threats = (canaryModel.threats || []).concat([{ id: "thr.canary", name: "CANARY-THREAT-ZX91" }]);
  canaryModel.controls = (canaryModel.controls || []).concat([{ id: "ctl.canary", name: "CANARY-CONTROL-ZX91" }]);
  const canaryFacts = TM.factsFromModel(canaryModel);
  const canaryBuilt = buildFromFacts(canaryFacts.facts, {
    sourceArtifactType: "srf-threat-model",
    sourceLocalRef: "threat-model-open",
    localNamespace: "local:threat-model-tool",
    oversightVersion: null
  });
  const canaryText = canaryBuilt.ok ? canaryBuilt.text : "";
  ["CANARY-PERSONA-ZX91", "CANARY-OWNER-ZX91", "CANARY-THREAT-ZX91", "CANARY-CONTROL-ZX91", "CANARY-RD-DESC-ZX91"].forEach(function (marker) {
    check("EXP-CANARY-01 TM omits " + marker, canaryText.indexOf(marker) === -1);
  });
  const rdCanary = RD.factsFromInputs({
    operatingModel: "AI_PAAS",
    verticals: ["HEALTHCARE"],
    autonomyLevel: "L3",
    description: "CANARY-RD-DESC-ZX91",
    dataTypes: ["CANARY-RD-DATA-ZX91"],
    euEstablished: true,
    lastScore: 99
  });
  check("S27-3a description never becomes a fact", rdCanary.facts.system == null);
  const rdCanaryBuilt = buildFromFacts(Object.assign({ system: "Typed system name" }, rdCanary.facts), {
    sourceArtifactType: "srf-regulation-discovery",
    sourceLocalRef: "regulation-discovery-open",
    localNamespace: "local:regulation-discovery-tool"
  });
  const rdCanaryText = rdCanaryBuilt.ok ? rdCanaryBuilt.text : "";
  check("EXP-CANARY-01 RD description omitted", rdCanaryText.indexOf("CANARY-RD-DESC-ZX91") === -1);
  check("EXP-CANARY-01 RD data type omitted", rdCanaryText.indexOf("CANARY-RD-DATA-ZX91") === -1);

  const held = heldName();
  check("L4 G10 needle absent from TM envelope", canaryText.indexOf(held) === -1);
  check("L4 G10 needle absent from RD envelope", rdCanaryText.indexOf(held) === -1);
  [
    "shared/deployment-context.js",
    "tools/threat-model/context-export.js",
    "tools/regulation-discovery/context-export.js",
    "tools/decision-record/app.js",
    "tools/redteam-scope/app.js",
    "tools/regulation-discovery/wizard.js",
    "scripts/test_s27_pr1.js"
  ].forEach(function (rel) {
    const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
    check("L4 G10 " + rel + " does not name the held field", text.indexOf(held) === -1);
  });

  const snapModel = loadExample();
  snapModel.system.snapshot_id = "snap.dec01";
  snapModel.system.overlays_enabled = ["banking"];
  const snapMeta = TM.snapshotFromModel(snapModel);
  check("TM-EXP-01 snapshot id", snapMeta.snapshotId === "snap.dec01");
  check("TM-EXP-01 snapshot time not invented", snapMeta.snapshotTime == null);
  check("TM-EXP-01 overlay id", snapMeta.overlays.indexOf("banking") !== -1);
  const snapBuilt = buildFromFacts(TM.factsFromModel(snapModel).facts, {
    sourceArtifactType: "srf-threat-model",
    sourceLocalRef: "threat-model-open",
    localNamespace: "local:threat-model-tool",
    snapshotId: snapMeta.snapshotId,
    snapshotTime: snapMeta.snapshotTime,
    activeOverlays: snapMeta.overlays,
    oversightVersion: null
  });
  check("TM-EXP-01 envelope ok", snapBuilt.ok, snapBuilt.error);
  check("TM-EXP-01 envelope snapshot id",
    snapBuilt.ok && snapBuilt.envelope.identity.snapshot_id === "snap.dec01");
  check("TM-EXP-01 envelope snapshot time not invented",
    snapBuilt.ok && snapBuilt.envelope.identity.snapshot_time == null);
  check("TM-EXP-01 envelope overlay",
    snapBuilt.ok && snapBuilt.envelope.identity.active_overlays.indexOf("banking") !== -1);
  check("TM-EXP-01 schema 1.1", snapBuilt.ok && snapBuilt.envelope.schema_version === "1.1");

  const adrExport = buildFromFacts({ system: "Fictional ADR", model: "AI-SaaS" }, {
    sourceArtifactType: "srf-decision-record",
    oversightVersion: "1.1"
  });
  check("X-P2 ADR 1.1 writer", adrExport.ok && adrExport.envelope.schema_version === "1.1");
  check("L1 ADR snapshots stay empty",
    adrExport.ok && adrExport.envelope.identity.snapshot_id === null &&
    adrExport.envelope.identity.active_overlays.length === 0);
  const rtExport = buildFromFacts({ system: "Fictional RT", model: "Self-Managed" }, {
    sourceArtifactType: "srf-redteam-scope",
    oversightVersion: "1.1"
  });
  check("X-P2 RT 1.1 writer", rtExport.ok && rtExport.envelope.schema_version === "1.1");
  check("X-P2 ADR reader accepts new 1.1 file", parseText(adrExport.envelope, "srf-decision-record").ok);
  check("X-P2 RT reader accepts new 1.1 file", parseText(rtExport.envelope, "srf-redteam-scope").ok);

  const em = "\u2014";
  const en = "\u2013";
  [
    "shared/deployment-context.js",
    "tools/threat-model/context-export.js",
    "tools/regulation-discovery/context-export.js",
    "tools/decision-record/changelog/index.html",
    "tools/redteam-scope/changelog/index.html",
    "tools/threat-model/changelog/index.html",
    "tools/regulation-discovery/changelog/index.html",
    "scripts/test_s27_pr1.js"
  ].forEach(function (rel) {
    const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
    check(rel + " has no em dash or en dash", text.indexOf(em) === -1 && text.indexOf(en) === -1);
    check(rel + " has no restricted path strings",
      text.indexOf("/" + "opt/") === -1 && text.indexOf("/" + "cursor/") === -1);
  });
}

async function openTool(browser, base, toolPath, stores) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  await page.evaluateOnNewDocument((pairs) => {
    localStorage.clear();
    (pairs || []).forEach((pair) => {
      if (pair && pair.value != null) {
        localStorage.setItem(pair.key, typeof pair.value === "string" ? pair.value : JSON.stringify(pair.value));
      }
    });
  }, stores || []);
  await page.goto(base + toolPath, { waitUntil: "networkidle0", timeout: 90000 });
  return page;
}

async function previewFile(page, file) {
  const [chooser] = await Promise.all([
    page.waitForFileChooser(),
    page.click("#btn-preview-context")
  ]);
  await chooser.accept([file]);
}

async function createFromContext(page, file) {
  await previewFile(page, file);
  await page.waitForSelector("#dc-preview-fact-system, #dc-preview-live", { timeout: 20000 });
  if (await page.$("#dc-preview-fact-system")) {
    await page.click("#dc-preview-fact-system");
  }
  if (await page.$("#dc-preview-fact-model")) {
    const disabled = await page.$eval("#dc-preview-fact-model", function (el) { return el.disabled; });
    if (!disabled) {
      await page.click("#dc-preview-fact-model");
      await page.waitForFunction(() => {
        const cb = document.getElementById("dc-preview-fact-model");
        return cb && cb.checked;
      }, { timeout: 5000 });
    }
  }
  if (await page.$("#dc-preview-fact-vertical")) {
    const vDisabled = await page.$eval("#dc-preview-fact-vertical", function (el) { return el.disabled; });
    if (!vDisabled) await page.click("#dc-preview-fact-vertical");
  }
  if (await page.$("#dc-preview-fact-autonomy")) {
    const aDisabled = await page.$eval("#dc-preview-fact-autonomy", function (el) { return el.disabled; });
    if (!aDisabled) await page.click("#dc-preview-fact-autonomy");
  }
  const stillDisabled = await page.$eval("#dc-preview-create", function (b) { return b.disabled; });
  if (stillDisabled && await page.$("#dc-choose-model")) {
    await page.select("#dc-choose-model", "AI-SaaS");
  }
  await page.waitForFunction(() => {
    const b = document.getElementById("dc-preview-create");
    return b && !b.disabled;
  }, { timeout: 15000 });
  await page.click("#dc-preview-create");
}

async function shot(page, name) {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  const file = path.join(ARTIFACT_DIR, name);
  await page.screenshot({ path: file, fullPage: true });
  console.log("SHOT " + file);
}

async function openPeerTab(browser, base, toolPath) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(base + toolPath, { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForSelector("#f-system", { timeout: 30000 });
  return page;
}

async function typeOpenRecord(page, marker) {
  await page.evaluate(function (text) {
    const n = document.querySelector("#f-system");
    n.focus();
    n.value = text;
    n.dispatchEvent(new Event("input", { bubbles: true }));
  }, marker);
  await page.waitForFunction(function (text) {
    const n = document.querySelector("#f-system");
    return n && n.value === text;
  }, { timeout: 15000 }, marker);
}

async function waitConfirmOk(page, ms) {
  const limit = ms || 15000;
  await page.waitForFunction(function () {
    const d = document.getElementById("dc-confirm-dialog");
    const ok = document.getElementById("dc-confirm-ok");
    return !!(d && (d.open || d.hasAttribute("open")) && ok);
  }, { timeout: limit });
}

async function confirmNativeReplace(page) {
  await waitConfirmOk(page, 15000);
  await page.click("#dc-confirm-ok");
  await new Promise(function (r) { setTimeout(r, 400); });
}

async function importNativeFile(page, absPath) {
  const [chooser] = await Promise.all([
    page.waitForFileChooser(),
    page.click("#btn-import")
  ]);
  await chooser.accept([absPath]);
  await confirmNativeReplace(page);
}

async function loadSampleAndConfirm(page, sampleId) {
  await page.evaluate(function (id) {
    const picker = document.getElementById("sample-picker");
    if (picker) picker.open = true;
    const groupB = document.getElementById("sample-group-b");
    if (groupB && (id === "edge" || id === "malformed")) groupB.open = true;
    const btn = document.querySelector("[data-sample-load='" + id + "']");
    if (btn) btn.click();
  }, sampleId);
  await confirmNativeReplace(page);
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

async function browserTests(tmpDir, browser, base) {
  const example = loadExample();
  const tmFacts = TM.factsFromModel(example);
  const tmFile = writeJson(tmpDir, "tm-p1.json", buildFromFacts(tmFacts.facts, {
    sourceArtifactType: "srf-threat-model",
    sourceLocalRef: "threat-model-open",
    localNamespace: "local:threat-model-tool",
    oversightVersion: null
  }).envelope);

  const adrExisting = {
    system: "Existing Decision Record",
    org: "Example Co",
    vendor: "",
    model: "IaaS",
    vertical: "",
    autonomy: "L1",
    override: "T2",
    layers: { L1: { ownerType: "customer", otherName: "", supporting: "" } },
    gaps: "open text",
    decision: "Not decided",
    date: "2026-12-01",
    approver: "",
    review: ""
  };
  const adrPage = await openTool(browser, base, "/tools/decision-record/", [{
    key: "srf-decision-record-v1", value: adrExisting
  }]);
  await adrPage.waitForSelector("#btn-preview-context", { timeout: 30000 });
  await createFromContext(adrPage, tmFile);
  await adrPage.waitForFunction(() => {
    const rec = JSON.parse(localStorage.getItem("srf-decision-record-v1") || "{}");
    return rec.system && rec.model === "Agent-PaaS";
  }, { timeout: 15000 });
  const adrAfter = JSON.parse(await adrPage.evaluate(() => localStorage.getItem("srf-decision-record-v1")));
  const adrStore = JSON.parse(await adrPage.evaluate(() => localStorage.getItem("srf-decision-record-records-v1") || "{}"));
  check("TM-P1 ADR system copied", adrAfter.system === example.system.name);
  check("TM-P1 ADR model is Agent-PaaS", adrAfter.model === "Agent-PaaS");
  check("TM-P1 open ADR record preserved", Object.keys(adrStore.items || {}).some(function (id) {
    const rec = adrStore.items[id].record || {};
    return rec.system === "Existing Decision Record" && rec.gaps === "open text";
  }));
  await shot(adrPage, "s27-pr1-adr-after-tm-import-1280.png");
  await adrPage.close();

  const rtPage = await openTool(browser, base, "/tools/redteam-scope/", []);
  await rtPage.waitForSelector("#btn-preview-context", { timeout: 30000 });
  await createFromContext(rtPage, tmFile);
  await rtPage.waitForFunction(() => {
    const rec = JSON.parse(localStorage.getItem("srf-redteam-scope-v1") || "{}");
    return rec.system && rec.model === "Agent-PaaS";
  }, { timeout: 15000 });
  const rtAfter = JSON.parse(await rtPage.evaluate(() => localStorage.getItem("srf-redteam-scope-v1")));
  check("TM-P2 RT system copied", rtAfter.system === example.system.name);
  check("TM-P2 RT assets empty", Array.isArray(rtAfter.assets) && rtAfter.assets.length === 0);
  await shot(rtPage, "s27-pr1-rt-after-tm-import-1280.png");
  await rtPage.close();

  const rdFacts = RD.factsFromInputs({
    operatingModel: "AI_PAAS",
    verticals: ["HEALTHCARE"],
    autonomyLevel: "L3"
  });
  const rdFile = writeJson(tmpDir, "rd-p1.json", buildFromFacts(Object.assign({
    system: "Fictional claims desk"
  }, rdFacts.facts), {
    sourceArtifactType: "srf-regulation-discovery",
    sourceLocalRef: "regulation-discovery-open",
    localNamespace: "local:regulation-discovery-tool",
    oversightVersion: "1.1"
  }).envelope);
  const rdAdr = await openTool(browser, base, "/tools/decision-record/", []);
  await rdAdr.waitForSelector("#btn-preview-context", { timeout: 30000 });
  await createFromContext(rdAdr, rdFile);
  try {
    await rdAdr.waitForFunction(() => {
      const rec = JSON.parse(localStorage.getItem("srf-decision-record-v1") || "{}");
      return rec.model === "AI-PaaS" && rec.vertical === "healthcare" && rec.autonomy === "L3";
    }, { timeout: 15000 });
  } catch (err) {
    const detail = await rdAdr.evaluate(() => ({
      rec: localStorage.getItem("srf-decision-record-v1"),
      panel: (document.getElementById("context-preview-panel") || {}).textContent,
      live: (document.getElementById("dc-preview-live") || {}).textContent
    }));
    throw new Error("RD-P1 create did not land " + JSON.stringify(detail) + " " + err.message);
  }
  const rdAdrRec = JSON.parse(await rdAdr.evaluate(() => localStorage.getItem("srf-decision-record-v1")));
  check("RD-P1 ADR AI-PaaS healthcare L3",
    rdAdrRec.model === "AI-PaaS" && rdAdrRec.vertical === "healthcare" && rdAdrRec.autonomy === "L3");
  await rdAdr.close();

  const n07 = await openTool(browser, base, "/tools/decision-record/", []);
  await n07.waitForSelector("#btn-preview-context", { timeout: 30000 });
  const oldFile = writeJson(tmpDir, "n07-old.json", Object.assign(validEnvelope(), { schema_version: "1.0" }));
  await previewFile(n07, oldFile);
  await n07.waitForFunction(() => {
    const n = document.getElementById("dc-preview-live");
    return n && n.textContent && n.textContent.indexOf("older format") !== -1;
  }, { timeout: 15000 });
  const n07Text = await n07.$eval("#dc-preview-live", function (n) { return n.textContent; });
  check("N-07 UI re-export message", n07Text === DC.MSG_SCHEMA_10, n07Text);
  await shot(n07, "s27-pr1-adr-reject-1.0-1280.png");
  await n07.close();

  const noModel = validEnvelope();
  noModel.confirmed_facts = { system: "Fictional no model" };
  const chooserPage = await openTool(browser, base, "/tools/decision-record/", []);
  await chooserPage.waitForSelector("#btn-preview-context", { timeout: 30000 });
  await previewFile(chooserPage, writeJson(tmpDir, "trn-model.json", noModel));
  await chooserPage.waitForSelector("#dc-preview-fact-system", { timeout: 15000 });
  await chooserPage.click("#dc-preview-fact-system");
  const createDisabled = await chooserPage.$eval("#dc-preview-create", function (b) { return b.disabled; });
  check("TRN-MODEL-01 create disabled until model chosen", createDisabled);
  const chooserShown = await chooserPage.$eval("#dc-model-chooser", function (n) { return !n.hidden; });
  check("TRN-MODEL-01 empty operating-model chooser shown", chooserShown);
  await chooserPage.select("#dc-choose-model", "IaaS");
  await chooserPage.waitForFunction(() => document.getElementById("dc-preview-create") && !document.getElementById("dc-preview-create").disabled);
  await chooserPage.click("#dc-preview-create");
  await chooserPage.waitForFunction(() => {
    const rec = JSON.parse(localStorage.getItem("srf-decision-record-v1") || "{}");
    return rec.model === "IaaS";
  }, { timeout: 15000 });
  const chosen = JSON.parse(await chooserPage.evaluate(() => localStorage.getItem("srf-decision-record-v1")));
  const reports = JSON.parse(await chooserPage.evaluate(() => localStorage.getItem("srf-transfer-reports-v1") || "{}"));
  const moved = ((reports.reports || reports)[0] || {}).moved_facts || [];
  check("TRN-MODEL-01 chosen model stored", chosen.model === "IaaS");
  check("L3 hand-picked model absent from moved facts", moved.indexOf("model") === -1, JSON.stringify(moved));
  await shot(chooserPage, "s27-pr1-adr-model-chooser-1280.png");
  await chooserPage.close();

  const fed = validEnvelope();
  fed.confirmed_facts.model = "Federated-Consortium";
  const fedPage = await openTool(browser, base, "/tools/redteam-scope/", []);
  await fedPage.waitForSelector("#btn-preview-context", { timeout: 30000 });
  await previewFile(fedPage, writeJson(tmpDir, "fed.json", fed));
  await fedPage.waitForSelector("#dc-preview-create", { timeout: 15000 });
  const fedText = await fedPage.$eval("#context-preview-panel", function (n) { return n.textContent; });
  check("TRN-MODEL-01 Federated-Consortium not supported", fedText.indexOf("[Not supported here]") !== -1);
  if (await fedPage.$("#dc-preview-fact-system")) await fedPage.click("#dc-preview-fact-system");
  const fedDisabled = await fedPage.$eval("#dc-preview-create", function (b) { return b.disabled; });
  check("TRN-MODEL-01 Federated-Consortium create stays disabled", fedDisabled);
  await fedPage.close();

  const snapEnv = buildFromFacts(TM.factsFromModel(example).facts, {
    sourceArtifactType: "srf-threat-model",
    sourceLocalRef: "threat-model-open",
    localNamespace: "local:threat-model-tool",
    snapshotId: "snap.dec01",
    snapshotTime: "2026-12-01T00:00:00Z",
    activeOverlays: ["banking"],
    oversightVersion: null
  }).envelope;
  const snapPage = await openTool(browser, base, "/tools/decision-record/", []);
  await snapPage.waitForSelector("#btn-preview-context", { timeout: 30000 });
  await previewFile(snapPage, writeJson(tmpDir, "tm-exp-01.json", snapEnv));
  await snapPage.waitForSelector("#dc-preview-create", { timeout: 15000 });
  const snapText = await snapPage.$eval("#context-preview-panel", function (n) { return n.textContent; });
  check("TM-EXP-01 preview shows snapshot id", snapText.indexOf("snap.dec01") !== -1);
  check("TM-EXP-01 preview shows snapshot time", snapText.indexOf("2026-12-01T00:00:00Z") !== -1);
  check("TM-EXP-01 preview shows overlay", snapText.indexOf("banking") !== -1);
  check("TM-EXP-01 snapshot not checked for currency",
    /Snapshot: snap\.dec01 at 2026-12-01T00:00:00Z \(not checked for currency\)/.test(snapText), snapText.slice(0, 400));
  check("TM-EXP-01 overlay not checked for currency",
    /Overlay names: banking \(not checked for currency\)/.test(snapText), snapText.slice(0, 400));
  await shot(snapPage, "s27-pr1-adr-snapshot-preview-1280.png");
  await snapPage.close();

  const tabA = await openTool(browser, base, "/tools/decision-record/", []);
  await tabA.waitForSelector("#f-system", { timeout: 30000 });
  await tabA.waitForSelector("#btn-preview-context", { timeout: 30000 });
  const tabB = await openPeerTab(browser, base, "/tools/decision-record/");
  await typeOpenRecord(tabB, "TabBOpenRecordEditZX91");
  await tabA.bringToFront();
  await previewFile(tabA, writeJson(tmpDir, "tab-01.json", validEnvelope()));
  try {
    await tabA.waitForFunction(function () {
      const panel = document.getElementById("context-preview-panel");
      const system = document.getElementById("dc-preview-fact-system");
      const model = document.getElementById("dc-preview-fact-model");
      const create = document.getElementById("dc-preview-create");
      const live = document.getElementById("dc-preview-live");
      return !!(panel && !panel.hidden && system && model && create && live);
    }, { timeout: 20000 });
  } catch (err) {
    check("TAB-01 preview rendered", false, String(err && err.message ? err.message : err));
  }
  const tab01Preview = await tabA.evaluate(function () {
    const panel = document.getElementById("context-preview-panel");
    const system = document.getElementById("dc-preview-fact-system");
    const model = document.getElementById("dc-preview-fact-model");
    const create = document.getElementById("dc-preview-create");
    const live = document.getElementById("dc-preview-live");
    return {
      panel: !!(panel && !panel.hidden),
      system: !!system,
      model: !!model,
      create: !!create,
      live: !!live
    };
  });
  check("TAB-01 preview panel shown", tab01Preview.panel);
  check("TAB-01 system fact present", tab01Preview.system);
  check("TAB-01 model fact present", tab01Preview.model);
  check("TAB-01 Create button present", tab01Preview.create);
  check("TAB-01 preview live region present", tab01Preview.live);
  if (!tab01Preview.panel || !tab01Preview.system || !tab01Preview.model || !tab01Preview.create || !tab01Preview.live) {
    check("TAB-01 Create clicked", false, "preview, facts, or Create missing");
  } else {
    await tabA.click("#dc-preview-fact-system");
    await tabA.click("#dc-preview-fact-model");
    try {
      await tabA.waitForFunction(function () {
        const system = document.getElementById("dc-preview-fact-system");
        const model = document.getElementById("dc-preview-fact-model");
        const create = document.getElementById("dc-preview-create");
        return system && system.checked && model && model.checked && create && !create.disabled;
      }, { timeout: 15000 });
    } catch (err) {
      check("TAB-01 facts checked and Create enabled", false,
        String(err && err.message ? err.message : err));
    }
    const tab01Ready = await tabA.evaluate(function () {
      const system = document.getElementById("dc-preview-fact-system");
      const model = document.getElementById("dc-preview-fact-model");
      const create = document.getElementById("dc-preview-create");
      return {
        systemChecked: !!(system && system.checked),
        modelChecked: !!(model && model.checked),
        createEnabled: !!(create && !create.disabled)
      };
    });
    check("TAB-01 system fact checked", tab01Ready.systemChecked);
    check("TAB-01 model fact checked", tab01Ready.modelChecked);
    check("TAB-01 Create enabled", tab01Ready.createEnabled);
    if (!tab01Ready.systemChecked || !tab01Ready.modelChecked || !tab01Ready.createEnabled) {
      check("TAB-01 Create clicked", false, "checked facts or enabled Create missing");
    } else {
      await tabA.click("#dc-preview-create");
      try {
        await tabA.waitForFunction(function () {
          const live = document.getElementById("dc-preview-live");
          return live && live.textContent && live.textContent.indexOf("out of date") !== -1;
        }, { timeout: 15000 });
      } catch (err) {
        check("TAB-01 Create produced a stale preview message", false,
          String(err && err.message ? err.message : err));
      }
    }
  }
  const tab01Live = await tabA.evaluate(function () {
    const live = document.getElementById("dc-preview-live");
    return live ? live.textContent : "";
  });
  check("TAB-01 stale message", tab01Live.indexOf("out of date") !== -1, tab01Live);
  const tab01Open = await tabA.evaluate(function () {
    return localStorage.getItem("srf-decision-record-v1") || "";
  });
  check("TAB-01 tab B open-record edit survives", tab01Open.indexOf("TabBOpenRecordEditZX91") !== -1);
  await tabA.close();
  await tabB.close();

  async function tab01bTool(label, toolPath, storeKey, sampleId, importRel, marker) {
    const pageA = await openTool(browser, base, toolPath, []);
    await pageA.waitForSelector("#f-system", { timeout: 30000 });
    await pageA.waitForSelector("[data-sample-load='" + sampleId + "']", { timeout: 15000 });
    const pageAEmpty = await pageA.evaluate(function () {
      const n = document.querySelector("#f-system");
      return n ? n.value : "missing";
    });
    check("TAB-01b " + label + " tab A starts empty", pageAEmpty === "", pageAEmpty);
    const pageB = await openPeerTab(browser, base, toolPath);
    await typeOpenRecord(pageB, marker);
    await pageA.bringToFront();
    await new Promise(function (r) { setTimeout(r, 400); });
    await importNativeFile(pageA, path.join(ROOT, importRel));
    const afterImport = await pageA.evaluate(function (key) {
      return localStorage.getItem(key) || "";
    }, storeKey);
    check("TAB-01b " + label + " import leaves tab B text",
      afterImport.indexOf(marker) !== -1, afterImport.slice(0, 200));
    await loadSampleAndConfirm(pageA, sampleId);
    const afterSample = await pageA.evaluate(function (key) {
      return localStorage.getItem(key) || "";
    }, storeKey);
    check("TAB-01b " + label + " sample load leaves tab B text",
      afterSample.indexOf(marker) !== -1, afterSample.slice(0, 200));
    await pageA.close();
    await pageB.close();
  }
  await tab01bTool(
    "ADR",
    "/tools/decision-record/",
    "srf-decision-record-v1",
    "starter-common",
    "tools/decision-record/examples/example-common-knowledge-assistant-v1.json",
    "TabBAdrOpenZX91"
  );
  await tab01bTool(
    "RT",
    "/tools/redteam-scope/",
    "srf-redteam-scope-v1",
    "starter",
    "tools/redteam-scope/examples/example-plant-floor-agent-v1.json",
    "TabBRtOpenZX91"
  );

  const rdA = await openTool(browser, base, "/tools/regulation-discovery/", []);
  await rdA.waitForFunction(() => window.__srfRegulationDiscoveryTest && window.SrfRegulationDiscoveryTransfer, { timeout: 30000 });
  await rdA.evaluate(() => {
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
  await rdB.waitForFunction(() => window.__srfRegulationDiscoveryTest, { timeout: 30000 });
  await rdB.evaluate(() => {
    window.__srfRegulationDiscoveryTest.setInputs({
      operatingModel: "AI_SAAS",
      verticals: ["INSURANCE"],
      autonomyLevel: "L1",
      description: "Tab B newer answers"
    });
  });
  await rdA.bringToFront();
  await rdA.click("#btn-download-context");
  await rdA.waitForSelector("#dc-export-download", { timeout: 15000 });
  await rdA.type("#dc-export-system", "Fictional typed name");
  await rdA.type("#dc-export-boundary", "Fictional plant boundary");
  await rdA.evaluate(() => {
    const asOf = document.getElementById("dc-export-asof");
    asOf.value = "2026-12-25";
    asOf.dispatchEvent(new Event("change", { bubbles: true }));
    asOf.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await rdA.waitForFunction(() => document.getElementById("dc-export-download") && !document.getElementById("dc-export-download").disabled);
  await rdA.click("#dc-export-download");
  const rdLive = await rdA.$eval("#dc-export-live", function (n) { return n.textContent; });
  check("M4 RD stale-tab export refused", rdLive.indexOf("out of date") !== -1, rdLive);
  await shot(rdA, "s27-pr1-rd-stale-export-1280.png");
  await rdA.close();
  await rdB.close();

  const rdA2 = await openTool(browser, base, "/tools/regulation-discovery/", []);
  await rdA2.waitForFunction(() => window.__srfRegulationDiscoveryTest && window.SrfRegulationDiscoveryTransfer, { timeout: 30000 });
  await rdA2.evaluate(() => {
    window.__srfRegulationDiscoveryTest.setInputs({
      operatingModel: "AI_PAAS",
      verticals: ["HEALTHCARE"],
      autonomyLevel: "L3",
      description: "Tab A first answers"
    });
  });
  const rdB2 = await browser.newPage();
  await rdB2.setViewport({ width: 1280, height: 900 });
  await rdB2.goto(base + "/tools/regulation-discovery/", { waitUntil: "networkidle0", timeout: 60000 });
  await rdB2.waitForFunction(() => window.__srfRegulationDiscoveryTest, { timeout: 30000 });
  await rdB2.evaluate(() => {
    window.__srfRegulationDiscoveryTest.setInputs({
      operatingModel: "AI_SAAS",
      verticals: ["INSURANCE"],
      autonomyLevel: "L1",
      description: "Tab B saved answers"
    });
  });
  await rdA2.bringToFront();
  await rdA2.waitForFunction(() => {
    return window.SrfRegulationDiscoveryTransfer &&
      typeof window.SrfRegulationDiscoveryTransfer.isStorageStale === "function" &&
      window.SrfRegulationDiscoveryTransfer.isStorageStale();
  }, { timeout: 15000 });
  await rdA2.waitForSelector("#description", { timeout: 15000 });
  await rdA2.evaluate(function () {
    const desc = document.getElementById("description");
    desc.value = "Tab A typed after stale";
    desc.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await interceptJsonDownloads(rdA2);
  await rdA2.click("#btn-download-context");
  await rdA2.waitForSelector("#dc-export-download", { timeout: 15000 });
  await rdA2.type("#dc-export-system", "Fictional typed name");
  await rdA2.type("#dc-export-boundary", "Fictional plant boundary");
  await rdA2.evaluate(() => {
    const asOf = document.getElementById("dc-export-asof");
    asOf.value = "2026-12-25";
    asOf.dispatchEvent(new Event("change", { bubbles: true }));
    asOf.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await rdA2.waitForFunction(() => document.getElementById("dc-export-download") && !document.getElementById("dc-export-download").disabled);
  await rdA2.click("#dc-export-download");
  await new Promise(function (r) { setTimeout(r, 400); });
  const rd02 = await rdA2.evaluate(function () {
    const live = document.getElementById("dc-export-live");
    return {
      live: live ? live.textContent : "",
      downloads: window.__downloadCount || 0,
      json: window.__json || ""
    };
  });
  check("RD-STALE-EXPORT-02 export refused after typing",
    rd02.live.indexOf("out of date") !== -1, rd02.live);
  check("RD-STALE-EXPORT-02 no file downloaded",
    rd02.downloads === 0 && rd02.json === "",
    "downloads=" + rd02.downloads + " json=" + String(rd02.json).slice(0, 80));
  await rdA2.close();
  await rdB2.close();

  const pages = [
    ["/tools/decision-record/changelog/", "s27-pr1-adr-changelog-1280.png"],
    ["/tools/redteam-scope/changelog/", "s27-pr1-rt-changelog-1280.png"],
    ["/tools/threat-model/changelog/", "s27-pr1-tm-changelog-1280.png"],
    ["/tools/regulation-discovery/changelog/", "s27-pr1-rd-changelog-1280.png"],
    ["/changelog/", "s27-pr1-site-changelog-1280.png"]
  ];
  for (let i = 0; i < pages.length; i += 1) {
    const p = await browser.newPage();
    await p.setViewport({ width: 1280, height: 900 });
    await p.goto(base + pages[i][0], { waitUntil: "networkidle0", timeout: 60000 });
    await shot(p, pages[i][1]);
    await p.close();
  }

  const tmUi = await openTool(browser, base, "/tools/threat-model/", []);
  await tmUi.waitForSelector("#btn-download-context", { timeout: 90000 });
  await tmUi.click("#btn-download-context");
  await tmUi.waitForSelector("#dc-export-download", { timeout: 15000 });
  await shot(tmUi, "s27-pr1-tm-export-panel-1280.png");
  await tmUi.close();

  const rdUi = await openTool(browser, base, "/tools/regulation-discovery/", []);
  await rdUi.waitForFunction(() => window.SrfRegulationDiscoveryContext, { timeout: 30000 });
  await rdUi.click("#btn-download-context");
  await rdUi.waitForSelector("#dc-export-system", { timeout: 15000 });
  check("S27-3a typed system name field present", !!(await rdUi.$("#dc-export-system")));
  await shot(rdUi, "s27-pr1-rd-export-panel-1280.png");
  await rdUi.close();
}

async function run() {
  unitTests();
  const chrome = chromePath();
  if (!chrome) {
    check("Chrome is available for S27 PR 1 browser checks", false, "set CHROME_PATH");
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
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "s27-pr1-"));
  const server = await serve();
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });
  const base = "http://127.0.0.1:" + server.address().port;
  try {
    await browserTests(tmpDir, browser, base);
  } finally {
    await browser.close();
    await new Promise(function (resolve) { server.close(resolve); });
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run().then(() => {
  if (failed) {
    console.log(failed + " failed");
    process.exit(1);
  }
  console.log("All S27 PR 1 context transfer checks passed");
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
