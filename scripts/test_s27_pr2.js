#!/usr/bin/env node
"use strict";

const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");
const ARTIFACT_DIR = process.env.S27_SCREENSHOT_DIR
  ? path.resolve(process.env.S27_SCREENSHOT_DIR)
  : path.join(os.tmpdir(), "s27-pr2");
const DC = require("../shared/deployment-context.js");
global.SrfDeploymentContext = DC;
require("../tools/threat-model/context-export.js");
require("../tools/regulation-discovery/context-export.js");
require("../tools/threat-model/context-import.js");
require("../tools/regulation-discovery/context-import.js");
const TM = global.SrfThreatModelContext;
const RD = global.SrfRegulationDiscoveryContext;
const TM_IN = global.SrfThreatModelContextImport;
const RD_IN = global.SrfRegulationDiscoveryContextImport;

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
      model: "Agent-PaaS",
      vertical: "manufacturing",
      autonomy: "L2",
      override: "T3"
    },
    omitted_fields: ["org", "vendor"]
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

function collectLocalAssetRefs(html) {
  const refs = [];
  const scriptRe = /<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;
  const linkRe = /<link\b[^>]*>/gi;
  let m;
  while ((m = scriptRe.exec(html))) refs.push(m[1]);
  while ((m = linkRe.exec(html))) {
    const tag = m[0];
    if (!/\brel=["']stylesheet["']/i.test(tag)) continue;
    const href = tag.match(/\bhref=["']([^"']+)["']/i);
    if (href) refs.push(href[1]);
  }
  return refs.filter(function (url) {
    return url && !/^https?:/i.test(url) && !/^\/\//.test(url);
  });
}

function resolveLinkedAsset(htmlRel, url) {
  const clean = url.split("?")[0].split("#")[0];
  if (clean.charAt(0) === "/") return path.join(ROOT, clean.slice(1));
  return path.join(path.dirname(path.join(ROOT, htmlRel)), clean);
}

function checkVersionedAssetLinks(htmlRel) {
  const html = fs.readFileSync(path.join(ROOT, htmlRel), "utf8");
  const refs = collectLocalAssetRefs(html);
  refs.forEach(function (url) {
    if (url.indexOf("?v=") === -1) return;
    const match = url.match(/\?v=([0-9a-f]{8,12})$/);
    check(htmlRel + " versions " + url.split("?")[0], !!match, url);
    if (!match) return;
    const file = resolveLinkedAsset(htmlRel, url);
    if (!fs.existsSync(file)) {
      check(htmlRel + " asset exists: " + url.split("?")[0], false, file);
      return;
    }
    const digest = sha256(fs.readFileSync(file)).slice(0, match[1].length);
    check(htmlRel + " hash matches for " + url.split("?")[0], digest === match[1], digest + " vs " + match[1]);
  });
}

function loadMutatedParse(replaceFrom, replaceTo) {
  const src = fs.readFileSync(path.join(ROOT, "shared/deployment-context.js"), "utf8");
  const mutated = src.replace(replaceFrom, replaceTo);
  const sandbox = { module: { exports: {} }, exports: {}, console: console };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(mutated, sandbox, { filename: "deployment-context.mut.js" });
  return sandbox.module.exports || sandbox.SrfDeploymentContext;
}

function unitTests() {
  if (!process.env.S27_SCREENSHOT_DIR) {
    check("C3 ARTIFACT_DIR under tmp", ARTIFACT_DIR.indexOf(os.tmpdir()) === 0, ARTIFACT_DIR);
  }

  check("TRN-MODEL-01b TM writer refuses missing model", DC.cleanTmModel({ system: "Name" }, validEnvelope(), "d") == null);
  check("TRN-MODEL-01b RD writer refuses missing model", DC.cleanRdAnswers({ vertical: "healthcare" }) == null);
  check("TRN-MODEL-01b TM writer never fills AI-SaaS",
    !/\|\|\s*["']AI-SaaS["']/.test(Function.prototype.toString.call(DC.cleanTmModel)));
  check("TRN-MODEL-01b RD writer never fills AI-SaaS",
    !/\|\|\s*["']AI-SaaS["']/.test(Function.prototype.toString.call(DC.cleanRdAnswers)));

  const tmCaps = TM_IN.destCaps();
  const rdCaps = RD_IN.destCaps();
  const selfEnv = validEnvelope();
  selfEnv.confirmed_facts = { system: "Fictional", model: "Self-Managed", vertical: "healthcare", autonomy: "L3", override: "T2" };
  const tmRows = DC.buildPreviewRows(selfEnv, tmCaps);
  const rdRows = DC.buildPreviewRows(selfEnv, rdCaps);
  const tmModel = tmRows.filter(function (r) { return r.field === "model"; })[0];
  const rdModel = rdRows.filter(function (r) { return r.field === "model"; })[0];
  const tmVert = tmRows.filter(function (r) { return r.field === "vertical"; })[0];
  const rdSys = rdRows.filter(function (r) { return r.field === "system"; })[0];
  const rdAuto = rdRows.filter(function (r) { return r.field === "autonomy"; })[0];
  const rdOv = rdRows.filter(function (r) { return r.field === "override"; })[0];
  check("TRN-CAP-01 Self-Managed not supported in Threat Model", tmModel && tmModel.badge === "Not supported here" && !tmModel.selectable);
  check("TRN-CAP-01 Self-Managed not supported in Regulation Discovery", rdModel && rdModel.badge === "Not supported here" && !rdModel.selectable);
  check("TRN-CAP-01 vertical not supported in Threat Model", tmVert && tmVert.badge === "Not supported here" && !tmVert.selectable);
  check("TRN-CAP-01 system is reference only in Regulation Discovery", rdSys && rdSys.badge === "Reference only" && !rdSys.selectable);
  check("TRN-CAP-01 autonomy selectable in Regulation Discovery", rdAuto && rdAuto.selectable);
  check("TRN-CAP-01 override not supported in Regulation Discovery", rdOv && rdOv.badge === "Not supported here" && !rdOv.selectable);

  const noModel = DC.cleanTmModel({ system: "Fictional plant" }, validEnvelope(), "disclaimer");
  check("cleanTmModel without model is null", noModel == null);
  const withModel = DC.cleanTmModel({ system: "Fictional plant", model: "IaaS" }, validEnvelope(), "disclaimer");
  check("cleanTmModel writes IaaS", withModel && withModel.system.operating_model === "IaaS");
  check("cleanTmModel id is sys.transferred", withModel && withModel.system.id === "sys.transferred");
  check("cleanTmModel snapshot_id null", withModel && withModel.system.snapshot_id === null);

  const rdMixed = DC.cleanRdAnswers({ model: "MIXED" });
  check("cleanRdAnswers accepts MIXED as a user choice", rdMixed && rdMixed.inputs.operatingModel === "MIXED");
  const rdHealth = DC.cleanRdAnswers({ model: "AI-PaaS", vertical: "healthcare", autonomy: "L3" });
  check("cleanRdAnswers maps healthcare", rdHealth && rdHealth.inputs.verticals[0] === "HEALTHCARE");
  check("cleanRdAnswers maps L3", rdHealth && rdHealth.inputs.autonomyLevel === "L3");
  check("cleanRdAnswers does not copy description", rdHealth && rdHealth.inputs.description === "");

  const ctrl = validEnvelope();
  ctrl.identity.deployment_boundary = "Fictional\u0000boundary";
  check("TRN-ID-01b reader rejects NUL in deployment boundary", !parseText(ctrl).ok);
  const rtl = validEnvelope();
  rtl.identity.deployment_boundary = "Fictional \u202Eboundary";
  check("TRN-ID-01b reader rejects RTL override in deployment boundary", !parseText(rtl).ok);
  const builtBad = DC.buildEnvelope({
    facts: { system: "Ok name", model: "IaaS" },
    deploymentBoundary: "Bad \u202Aboundary",
    asOf: "2026-12-01",
    sourceArtifactType: "srf-decision-record",
    sourceLocalRef: "ADR-1"
  });
  check("TRN-ID-01b writer rejects RTL override in deployment boundary", !builtBad.ok);

  [
    ["200E", "\u200E"],
    ["200F", "\u200F"],
    ["061C", "\u061C"],
    ["0085", "\u0085"],
    ["009B", "\u009B"],
    ["200B", "\u200B"]
  ].forEach(function (pair) {
    const hex = pair[0];
    const ch = pair[1];
    const envB = validEnvelope();
    envB.identity.deployment_boundary = "Fictional" + ch + "boundary";
    check("TRN-ID-01b reader rejects U+" + hex + " in deployment boundary", !parseText(envB).ok);
    const envN = validEnvelope();
    envN.confirmed_facts.system = "Name" + ch + "here";
    check("TRN-ID-01b reader rejects U+" + hex + " in system name", !parseText(envN).ok);
    const builtB = DC.buildEnvelope({
      facts: { system: "Ok name", model: "IaaS" },
      deploymentBoundary: "Bad" + ch + "boundary",
      asOf: "2026-12-01",
      sourceArtifactType: "srf-decision-record",
      sourceLocalRef: "ADR-1"
    });
    check("TRN-ID-01b writer rejects U+" + hex + " in deployment boundary", !builtB.ok);
    const builtN = DC.buildEnvelope({
      facts: { system: "Name" + ch + "here", model: "IaaS" },
      deploymentBoundary: "Fictional plant boundary",
      asOf: "2026-12-01",
      sourceArtifactType: "srf-decision-record",
      sourceLocalRef: "ADR-1"
    });
    check("TRN-ID-01b writer rejects U+" + hex + " in system name", !builtN.ok);
  });

  const previewSrc = Function.prototype.toString.call(DC.renderPreviewPanel);
  const currency = "not checked for currency";
  const currencyFirst = previewSrc.indexOf(currency);
  const currencySecond = previewSrc.indexOf(currency, currencyFirst + 1);
  check("TM-EXP-01 snapshot not checked for currency label",
    currencyFirst !== -1 && previewSrc.indexOf("Snapshot:") !== -1);
  check("TM-EXP-01 overlay not checked for currency label",
    currencySecond !== -1 && previewSrc.indexOf("Overlay names:") !== -1);

  const loadSrc = Function.prototype.toString.call(DC.loadRecordStore);
  const serSrc = Function.prototype.toString.call(DC.serializeRecordStore);
  check("STORE-GROWTH-01 serializeRecordStore is exported", typeof DC.serializeRecordStore === "function");
  check("STORE-GROWTH-01 serialize omits a raw field", serSrc.indexOf("raw") === -1);
  check("STORE-GROWTH-01 load does not return a raw field", !/raw\s*:/.test(loadSrc));

  const prevStorage = global.localStorage;
  const mem = {};
  global.localStorage = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
    setItem: function (k, v) { mem[k] = String(v); },
    removeItem: function (k) { delete mem[k]; }
  };
  try {
    const adrKey = DC.ADR_RECORDS_KEY;
    const rtKey = DC.RT_RECORDS_KEY;
    [["ADR", adrKey], ["RT", rtKey]].forEach(function (pair) {
      const label = pair[0];
      const key = pair[1];
      mem[key] = DC.serializeRecordStore({ activeId: "", workingFromTransfer: false, items: {} });
      const sizes = [];
      let i;
      for (i = 1; i <= 15; i += 1) {
        const store = DC.loadRecordStore(key);
        const id = label + "-" + i;
        store.items[id] = { id: id, system: "Fictional " + label + " plant " + i, record: { system: "Fictional " + label + " plant " + i } };
        store.activeId = id;
        store.workingFromTransfer = true;
        localStorage.setItem(key, DC.serializeRecordStore(store));
        sizes.push(localStorage.getItem(key).length);
      }
      const parsed = JSON.parse(localStorage.getItem(key));
      const keys = Object.keys(parsed).sort().join(",");
      check("STORE-GROWTH-01 " + label + " stored keys", keys === "activeId,items,workingFromTransfer", keys);
      check("STORE-GROWTH-01 " + label + " size grows linearly",
        sizes[14] < sizes[0] * 20 && sizes[14] > sizes[0],
        JSON.stringify({ first: sizes[0], last: sizes[14] }));
    });

    const delName = "DEL-MARKER-ZX91-UNIT";
    mem[adrKey] = DC.serializeRecordStore({
      activeId: "ADR-1",
      workingFromTransfer: true,
      items: {
        "ADR-1": { id: "ADR-1", system: delName, record: { system: delName } },
        "ADR-2": { id: "ADR-2", system: "Keep", record: { system: "Keep" } }
      }
    });
    const nested = JSON.parse(mem[adrKey]);
    nested.raw = mem[adrKey];
    nested.corrupt = false;
    mem[adrKey] = JSON.stringify(nested);
    const afterLoad = DC.loadRecordStore(adrKey);
    const rewritten = localStorage.getItem(adrKey);
    check("STORE-GROWTH-01 nested list rewritten on load",
      rewritten.indexOf("\"raw\"") === -1 && afterLoad.items["ADR-1"] && afterLoad.items["ADR-1"].system === delName,
      rewritten.slice(0, 200));
    delete afterLoad.items["ADR-1"];
    localStorage.setItem(adrKey, DC.serializeRecordStore(afterLoad));
    const afterDel = localStorage.getItem(adrKey);
    check("STORE-DELETE-01 unit deleted name is gone", afterDel.indexOf(delName) === -1, afterDel.slice(0, 300));
  } finally {
    if (prevStorage === undefined) delete global.localStorage;
    else global.localStorage = prevStorage;
  }

  const snapBad = validEnvelope();
  snapBad.identity.snapshot_id = "not-a-snap";
  check("W3 TRN-ID-01 reader rejects free-text snapshot", !parseText(snapBad).ok);
  const ovBad = validEnvelope();
  ovBad.identity.active_overlays = ["Unknown Overlay"];
  check("W3 TRN-ID-01 reader rejects unknown overlay", !parseText(ovBad).ok);
  const nameCtrl = validEnvelope();
  nameCtrl.confirmed_facts.system = "Name\u0001here";
  check("W3 TRN-ID-01 reader rejects control character in system name", !parseText(nameCtrl).ok);

  const mutSnap = loadMutatedParse("!SNAP_ID_RE.test(idn.snapshot_id)", "false");
  const mutParsed = mutSnap.parseEnvelope(JSON.stringify(snapBad), { byteSize: JSON.stringify(snapBad).length });
  check("W3 mutation: removing snapshot id guard accepts free-text snapshot", mutParsed.ok === true);

  const example = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/threat-model/example-o2c.json"), "utf8"));
  example.system.snapshot_id = "snap.dec01";
  example.system.overlays_enabled = ["banking"];
  const snapMeta = TM.snapshotFromModel(example);
  check("TM-EXP-01 snapshot id present", snapMeta.snapshotId === "snap.dec01");
  check("C2 snapshot time is not midnight UTC invented from a date",
    snapMeta.snapshotTime == null || snapMeta.snapshotTime.indexOf("T00:00:00Z") === -1);
  check("TM-EXP-01 overlay id present", snapMeta.overlays.indexOf("banking") !== -1);

  const reportSrc = Function.prototype.toString.call(DC.renderReports);
  check("S42-N7-01 renderReports shows snapshot_id", reportSrc.indexOf("snapshot_id") !== -1);
  check("S42-N7-01 renderReports shows snapshot_time", reportSrc.indexOf("snapshot_time") !== -1);

  const persistSrc = fs.readFileSync(path.join(ROOT, "tools/regulation-discovery/wizard.js"), "utf8");
  const persistBlock = persistSrc.slice(persistSrc.indexOf("function persist()"), persistSrc.indexOf("function loadFromStorage"));
  check("N1 persist compares stored value to baseline before write",
    persistBlock.indexOf("storageBaseline") !== -1 &&
    persistBlock.indexOf("setItem") !== -1 &&
    persistBlock.indexOf("storageBaseline") < persistBlock.indexOf("setItem"));
  check("N1 persist marks the tab stale on mismatch", persistBlock.indexOf("storageStale = true") !== -1);

  const em = "\u2014";
  const en = "\u2013";
  [
    "shared/deployment-context.js",
    "tools/threat-model/context-export.js",
    "tools/threat-model/context-import.js",
    "tools/regulation-discovery/context-export.js",
    "tools/regulation-discovery/context-import.js",
    "scripts/test_s27_pr2.js"
  ].forEach(function (rel) {
    const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
    check(rel + " has no em dash or en dash", text.indexOf(em) === -1 && text.indexOf(en) === -1);
    check(rel + " has no restricted path strings",
      text.indexOf("/" + "opt/") === -1 && text.indexOf("/" + "cursor/") === -1 && text.indexOf("/" + "workspace/") === -1);
    check("XSS-01 " + rel + " has no inner HTML writes", text.indexOf("inner" + "HTML") === -1);
  });
  [
    "tools/decision-record/app.js",
    "tools/redteam-scope/app.js",
    "scripts/test_redteam_assets.js",
    "scripts/test_s27_pr1.js"
  ].forEach(function (rel) {
    const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
    check(rel + " has no em dash or en dash", text.indexOf(em) === -1 && text.indexOf(en) === -1);
    check(rel + " has no restricted path strings",
      text.indexOf("/" + "opt/") === -1 && text.indexOf("/" + "cursor/") === -1 && text.indexOf("/" + "workspace/") === -1);
  });

  [
    "tools/threat-model/index.html",
    "tools/regulation-discovery/index.html",
    "tools/decision-record/index.html",
    "tools/redteam-scope/index.html"
  ].forEach(checkVersionedAssetLinks);

  [
    "tools/decision-record/changelog/index.html",
    "tools/redteam-scope/changelog/index.html",
    "tools/threat-model/changelog/index.html",
    "changelog/index.html"
  ].forEach(function (rel) {
    const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
    check(rel + " has no em dash or en dash", text.indexOf(em) === -1 && text.indexOf(en) === -1);
    check(rel + " has no restricted path strings",
      text.indexOf("/" + "opt/") === -1 && text.indexOf("/" + "cursor/") === -1 && text.indexOf("/" + "workspace/") === -1);
  });

  check("TM import helper loaded", !!(TM_IN && TM_IN.destCaps));
  check("RD import helper loaded", !!(RD_IN && RD_IN.destCaps));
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

async function createFromContextFile(page, file, opts) {
  opts = opts || {};
  await previewFile(page, file);
  await page.waitForSelector("#dc-preview-create", { timeout: 20000 });
  if (await page.$("#dc-preview-fact-system")) await page.click("#dc-preview-fact-system");
  if (await page.$("#dc-preview-fact-model")) await page.click("#dc-preview-fact-model");
  await page.waitForFunction(function () {
    const b = document.getElementById("dc-preview-create");
    return b && !b.disabled;
  }, { timeout: 15000 });
  await page.click("#dc-preview-create");
  if (opts.replace) {
    await page.waitForSelector("#dc-confirm-ok", { timeout: 10000 }).catch(function () {});
    if (await page.$("#dc-confirm-ok")) {
      await new Promise(function (r) { setTimeout(r, 500); });
      await page.click("#dc-confirm-ok");
    }
  }
}

async function waitMs(ms) {
  await new Promise(function (r) { setTimeout(r, ms); });
}

function wantProbe(tag) {
  const raw = process.env.S27_PROBE || "";
  if (!raw) return true;
  return raw.split(",").some(function (part) {
    return tag.indexOf(part.trim()) !== -1;
  });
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

async function shot(page, name) {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  const file = path.join(ARTIFACT_DIR, name);
  await page.screenshot({ path: file, fullPage: true });
  console.log("SHOT " + file);
}

async function inspectStore(page, key) {
  return page.evaluate(function (storeKey) {
    const raw = localStorage.getItem(storeKey);
    let parsed = null;
    try { parsed = raw ? JSON.parse(raw) : null; } catch (e) { parsed = null; }
    return {
      raw: raw,
      length: raw ? raw.length : 0,
      keys: parsed ? Object.keys(parsed).sort() : [],
      itemCount: parsed && parsed.items ? Object.keys(parsed.items).length : 0,
      allText: Object.keys(localStorage).map(function (k) {
        return String(localStorage.getItem(k) || "");
      }).join("\n")
    };
  }, key);
}

async function transferNamedRecord(page, tmpDir, toolPath, prefix, index) {
  const name = "Fictional " + prefix + " plant " + index;
  const file = writeJson(tmpDir, prefix.toLowerCase() + "-xfer-" + index + ".json", buildFromFacts({
    system: name,
    model: "IaaS"
  }, {
    sourceArtifactType: "srf-decision-record",
    oversightVersion: "1.1",
    sourceLocalRef: prefix + "-src-" + index
  }).envelope);
  await createFromContextFile(page, file, {});
  const openKey = toolPath.indexOf("redteam") !== -1 ? "srf-redteam-scope-v1" : "srf-decision-record-v1";
  await page.waitForFunction(function (key, expected) {
    try {
      const rec = JSON.parse(localStorage.getItem(key) || "{}");
      return rec.system === expected;
    } catch (e) {
      return false;
    }
  }, { timeout: 15000 }, openKey, name);
  return name;
}

async function browserTests(tmpDir, browser, base) {
  if (wantProbe("STORE-GROWTH-01") || wantProbe("STORE-DELETE-01") || wantProbe("B1")) {
    const adrStoreKey = "srf-decision-record-records-v1";
    const rtStoreKey = "srf-redteam-scope-records-v1";
    const adrPage = await openTool(browser, base, "/tools/decision-record/", []);
    await adrPage.waitForSelector("#btn-preview-context", { timeout: 30000 });
    const adrSizes = [];
    let adrI;
    for (adrI = 1; adrI <= 15; adrI += 1) {
      await transferNamedRecord(adrPage, tmpDir, "/tools/decision-record/", "ADR", adrI);
      const snap = await inspectStore(adrPage, adrStoreKey);
      adrSizes.push(snap.length);
      check("STORE-GROWTH-01 ADR keys after transfer " + adrI,
        snap.keys.join(",") === "activeId,items,workingFromTransfer",
        JSON.stringify(snap.keys));
    }
    check("STORE-GROWTH-01 ADR size grows linearly",
      adrSizes[14] < adrSizes[0] * 20 && adrSizes[14] > adrSizes[0],
      JSON.stringify({ first: adrSizes[0], last: adrSizes[14], all: adrSizes }));
    await adrPage.close();

    const rtPage = await openTool(browser, base, "/tools/redteam-scope/", []);
    await rtPage.waitForSelector("#btn-preview-context", { timeout: 30000 });
    const rtSizes = [];
    let rtI;
    for (rtI = 1; rtI <= 15; rtI += 1) {
      await transferNamedRecord(rtPage, tmpDir, "/tools/redteam-scope/", "RT", rtI);
      const snap = await inspectStore(rtPage, rtStoreKey);
      rtSizes.push(snap.length);
      check("STORE-GROWTH-01 RT keys after transfer " + rtI,
        snap.keys.join(",") === "activeId,items,workingFromTransfer",
        JSON.stringify(snap.keys));
    }
    check("STORE-GROWTH-01 RT size grows linearly",
      rtSizes[14] < rtSizes[0] * 20 && rtSizes[14] > rtSizes[0],
      JSON.stringify({ first: rtSizes[0], last: rtSizes[14], all: rtSizes }));
    await rtPage.close();

    const delAdr = await openTool(browser, base, "/tools/decision-record/", []);
    await delAdr.waitForSelector("#btn-preview-context", { timeout: 30000 });
    const delAdrName = "DEL-MARKER-ZX91-ADR";
    const keepAdrName = "KEEP-MARKER-ZX91-ADR";
    await createFromContextFile(delAdr, writeJson(tmpDir, "del-adr.json", buildFromFacts({
      system: delAdrName, model: "IaaS"
    }, { sourceArtifactType: "srf-decision-record", oversightVersion: "1.1", sourceLocalRef: "ADR-del" }).envelope), {});
    await delAdr.waitForFunction(function (name) {
      try { return JSON.parse(localStorage.getItem("srf-decision-record-v1") || "{}").system === name; } catch (e) { return false; }
    }, { timeout: 15000 }, delAdrName);
    await createFromContextFile(delAdr, writeJson(tmpDir, "keep-adr.json", buildFromFacts({
      system: keepAdrName, model: "AI-PaaS"
    }, { sourceArtifactType: "srf-decision-record", oversightVersion: "1.1", sourceLocalRef: "ADR-keep" }).envelope), {});
    await delAdr.waitForFunction(function (name) {
      try { return JSON.parse(localStorage.getItem("srf-decision-record-v1") || "{}").system === name; } catch (e) { return false; }
    }, { timeout: 15000 }, keepAdrName);
    await delAdr.waitForFunction(function () {
      const sel = document.getElementById("local-record-select");
      return sel && Array.prototype.some.call(sel.options, function (o) {
        return (o.textContent || "").indexOf("DEL-MARKER-ZX91-ADR") !== -1;
      });
    }, { timeout: 10000 });
    await delAdr.evaluate(function () {
      const sel = document.getElementById("local-record-select");
      const opt = Array.prototype.find.call(sel.options, function (o) {
        return (o.textContent || "").indexOf("DEL-MARKER-ZX91-ADR") !== -1;
      });
      if (opt) sel.value = opt.value;
    });
    await delAdr.click("#btn-delete-local-record");
    await delAdr.waitForSelector("#dc-confirm-ok", { timeout: 10000 });
    await waitMs(500);
    await delAdr.click("#dc-confirm-ok");
    await waitMs(500);
    const adrAfterDel = await inspectStore(delAdr, adrStoreKey);
    check("STORE-DELETE-01 ADR deleted name is gone",
      adrAfterDel.allText.indexOf(delAdrName) === -1,
      adrAfterDel.allText.slice(0, 400));
    await delAdr.close();

    const delRt = await openTool(browser, base, "/tools/redteam-scope/", []);
    await delRt.waitForSelector("#btn-preview-context", { timeout: 30000 });
    const delRtName = "DEL-MARKER-ZX91-RT";
    const keepRtName = "KEEP-MARKER-ZX91-RT";
    await createFromContextFile(delRt, writeJson(tmpDir, "del-rt.json", buildFromFacts({
      system: delRtName, model: "IaaS"
    }, { sourceArtifactType: "srf-decision-record", oversightVersion: "1.1", sourceLocalRef: "RT-del" }).envelope), {});
    await delRt.waitForFunction(function (name) {
      try { return JSON.parse(localStorage.getItem("srf-redteam-scope-v1") || "{}").system === name; } catch (e) { return false; }
    }, { timeout: 15000 }, delRtName);
    await createFromContextFile(delRt, writeJson(tmpDir, "keep-rt.json", buildFromFacts({
      system: keepRtName, model: "AI-PaaS"
    }, { sourceArtifactType: "srf-decision-record", oversightVersion: "1.1", sourceLocalRef: "RT-keep" }).envelope), {});
    await delRt.waitForFunction(function (name) {
      try { return JSON.parse(localStorage.getItem("srf-redteam-scope-v1") || "{}").system === name; } catch (e) { return false; }
    }, { timeout: 15000 }, keepRtName);
    await delRt.waitForFunction(function () {
      const sel = document.getElementById("local-record-select");
      return sel && Array.prototype.some.call(sel.options, function (o) {
        return (o.textContent || "").indexOf("DEL-MARKER-ZX91-RT") !== -1;
      });
    }, { timeout: 10000 });
    await delRt.evaluate(function () {
      const sel = document.getElementById("local-record-select");
      const opt = Array.prototype.find.call(sel.options, function (o) {
        return (o.textContent || "").indexOf("DEL-MARKER-ZX91-RT") !== -1;
      });
      if (opt) sel.value = opt.value;
    });
    await delRt.click("#btn-delete-local-record");
    await delRt.waitForSelector("#dc-confirm-ok", { timeout: 10000 });
    await waitMs(500);
    await delRt.click("#dc-confirm-ok");
    await waitMs(500);
    const rtAfterDel = await inspectStore(delRt, rtStoreKey);
    check("STORE-DELETE-01 RT deleted name is gone",
      rtAfterDel.allText.indexOf(delRtName) === -1,
      rtAfterDel.allText.slice(0, 400));
    await delRt.close();
  }

  if (wantProbe("TM-UNDO-01") || wantProbe("TM-UNDO-02") || wantProbe("TM-PRES-UNDO-01") || wantProbe("B2") || wantProbe("B3")) {
    const tmXfer = writeJson(tmpDir, "tm-undo-xfer.json", buildFromFacts({
      system: "Fictional transferred plant",
      model: "IaaS"
    }, { sourceArtifactType: "srf-decision-record", oversightVersion: "1.1" }).envelope);
    const exampleJson = fs.readFileSync(path.join(ROOT, "tools/threat-model/example-o2c.json"), "utf8");

    if (wantProbe("TM-UNDO-01") || wantProbe("B2")) {
      const undoPage = await openTool(browser, base, "/tools/threat-model/", []);
      const undoErrors = [];
      undoPage.on("pageerror", function (err) {
        undoErrors.push(String(err && err.message ? err.message : err));
      });
      await undoPage.waitForSelector("#btn-preview-context", { timeout: 90000 });
      const beforeUndo = await undoPage.evaluate(function () {
        return {
          name: window.TM_STATE.model.system.name,
          source: (document.getElementById("model-source") || {}).textContent || "",
          example: (document.getElementById("example-pick") || {}).value || ""
        };
      });
      await createFromContextFile(undoPage, tmXfer, {});
      await undoPage.waitForFunction(function () {
        return window.TM_STATE && window.TM_STATE.model && window.TM_STATE.model.system &&
          window.TM_STATE.model.system.name === "Fictional transferred plant";
      }, { timeout: 15000 });
      await undoPage.waitForFunction(function () {
        const b = document.getElementById("btn-undo-transfer");
        return b && !b.hidden;
      }, { timeout: 5000 });
      await undoPage.click("#btn-undo-transfer");
      await undoPage.waitForFunction(function (expected) {
        return window.TM_STATE && window.TM_STATE.model.system.name === expected;
      }, { timeout: 15000 }, beforeUndo.name);
      const afterUndo = await undoPage.evaluate(function () {
        const b = document.getElementById("btn-undo-transfer");
        return {
          name: window.TM_STATE.model.system.name,
          source: (document.getElementById("model-source") || {}).textContent || "",
          example: (document.getElementById("example-pick") || {}).value || "",
          live: (document.getElementById("dc-tm-live") || {}).textContent || "",
          undoHidden: !b || b.hidden
        };
      });
      check("TM-UNDO-01 restores model name", afterUndo.name === beforeUndo.name, afterUndo.name);
      check("TM-UNDO-01 restores view source", afterUndo.source === beforeUndo.source, afterUndo.source);
      check("TM-UNDO-01 restores example picker", afterUndo.example === beforeUndo.example, afterUndo.example);
      check("TM-UNDO-01 announces restore", afterUndo.live.indexOf("previous model was restored") !== -1, afterUndo.live);
      check("TM-UNDO-01 no page errors", undoErrors.length === 0, undoErrors.join(" | "));
      check("TM-UNDO-01 hides Undo", afterUndo.undoHidden);
      await undoPage.close();
    }

    if (wantProbe("TM-UNDO-02") || wantProbe("B2")) {
      const editPage = await openTool(browser, base, "/tools/threat-model/", []);
      await editPage.waitForSelector("#btn-preview-context", { timeout: 90000 });
      await createFromContextFile(editPage, tmXfer, {});
      await editPage.waitForFunction(function () {
        return window.TM_STATE && window.TM_STATE.model.system.name === "Fictional transferred plant";
      }, { timeout: 15000 });
      await editPage.waitForFunction(function () {
        const b = document.getElementById("btn-undo-transfer");
        return b && !b.hidden;
      }, { timeout: 5000 });
      await editPage.select("#om", "AI-PaaS");
      await waitMs(200);
      const afterEdit = await editPage.evaluate(function () {
        const b = document.getElementById("btn-undo-transfer");
        return {
          model: window.TM_STATE.model.system.operating_model,
          undoHidden: !b || b.hidden,
          name: window.TM_STATE.model.system.name
        };
      });
      check("TM-UNDO-02 hides Undo after edit", afterEdit.undoHidden);
      check("TM-UNDO-02 keeps the edit", afterEdit.model === "AI-PaaS" && afterEdit.name === "Fictional transferred plant",
        JSON.stringify(afterEdit));
      await editPage.evaluate(function () {
        const b = document.getElementById("btn-undo-transfer");
        if (b && !b.hidden) b.click();
      });
      await waitMs(300);
      const stillEdited = await editPage.evaluate(function () {
        const b = document.getElementById("btn-undo-transfer");
        return {
          model: window.TM_STATE.model.system.operating_model,
          undoHidden: !b || b.hidden
        };
      });
      check("TM-UNDO-02 cannot discard the edit",
        stillEdited.model === "AI-PaaS" && stillEdited.undoHidden,
        JSON.stringify(stillEdited));
      await editPage.close();
    }

    if (wantProbe("TM-PRES-UNDO-01") || wantProbe("B3")) {
      const presPage = await openTool(browser, base, "/tools/threat-model/", []);
      await presPage.waitForSelector("#sys-name", { timeout: 90000 });
      await presPage.evaluate(function () {
        window.TM_STATE.model.system.name = "Edited unsaved model";
        document.getElementById("sys-name").textContent = "Edited unsaved model";
      });
      await createFromContextFile(presPage, tmXfer, { replace: true });
      await presPage.waitForFunction(function () {
        return window.TM_STATE && window.TM_STATE.model.system.name === "Fictional transferred plant";
      }, { timeout: 15000 });
      await presPage.waitForFunction(function () {
        const b = document.getElementById("btn-undo-transfer");
        return b && !b.hidden;
      }, { timeout: 5000 });
      await presPage.click("#btn-undo-transfer");
      await presPage.waitForFunction(function () {
        return window.TM_STATE && window.TM_STATE.model.system.name === "Edited unsaved model";
      }, { timeout: 15000 });
      const dirty = await presPage.evaluate(function () {
        return window.SrfThreatModelPreserve && window.SrfThreatModelPreserve.isDirty();
      });
      check("TM-PRES-UNDO-01 restored model is unsaved", dirty === true);

      await presPage.evaluate(function () {
        const tabs = document.querySelectorAll(".tab");
        tabs.forEach(function (t) { if (t.getAttribute("data-tab") === "edit") t.click(); });
      });
      await presPage.waitForSelector("#reset", { timeout: 10000 });
      await presPage.evaluate(function () { document.getElementById("reset").click(); });
      await presPage.waitForSelector("#dc-confirm-dialog", { timeout: 10000 });
      check("TM-PRES-UNDO-01 Reset opens the dialog", true);
      await waitMs(500);
      await presPage.click("#dc-confirm-cancel");
      await presPage.waitForFunction(function () { return !document.getElementById("dc-confirm-dialog"); }, { timeout: 5000 });

      await presPage.evaluate(function (text) {
        document.getElementById("import-text").value = text;
        document.getElementById("do-import").click();
      }, exampleJson);
      await presPage.waitForSelector("#dc-confirm-dialog", { timeout: 10000 });
      check("TM-PRES-UNDO-01 import opens the dialog", true);
      await waitMs(500);
      await presPage.click("#dc-confirm-cancel");
      await presPage.waitForFunction(function () { return !document.getElementById("dc-confirm-dialog"); }, { timeout: 5000 });

      await presPage.select("#example-pick", "p2p");
      await presPage.waitForSelector("#dc-confirm-dialog", { timeout: 10000 });
      check("TM-PRES-UNDO-01 example pick opens the dialog", true);
      await waitMs(500);
      await presPage.click("#dc-confirm-cancel");
      await presPage.waitForFunction(function () { return !document.getElementById("dc-confirm-dialog"); }, { timeout: 5000 });

      await previewFile(presPage, tmXfer);
      await presPage.waitForSelector("#dc-preview-create", { timeout: 20000 });
      if (await presPage.$("#dc-preview-fact-system")) await presPage.click("#dc-preview-fact-system");
      if (await presPage.$("#dc-preview-fact-model")) await presPage.click("#dc-preview-fact-model");
      await presPage.waitForFunction(function () {
        const b = document.getElementById("dc-preview-create");
        return b && !b.disabled;
      }, { timeout: 15000 });
      await presPage.click("#dc-preview-create");
      await presPage.waitForSelector("#dc-confirm-dialog", { timeout: 10000 });
      check("TM-PRES-UNDO-01 transfer create opens the dialog", true);
      await waitMs(500);
      await presPage.click("#dc-confirm-cancel");
      const stillUnsaved = await presPage.evaluate(function () {
        return window.TM_STATE.model.system.name;
      });
      check("TM-PRES-UNDO-01 Cancel leaves restored work", stillUnsaved === "Edited unsaved model", stillUnsaved);
      await presPage.close();
    }
  }

  if (process.env.S27_PROBE) return;

  const adrFile = writeJson(tmpDir, "adr-into-tm.json", buildFromFacts({
    system: "Fictional transferred plant",
    model: "IaaS"
  }, {
    sourceArtifactType: "srf-decision-record",
    oversightVersion: "1.1"
  }).envelope);

  const tmPage = await openTool(browser, base, "/tools/threat-model/", []);
  await tmPage.waitForSelector("#btn-preview-context", { timeout: 90000 });
  await previewFile(tmPage, adrFile);
  await tmPage.waitForSelector("#dc-preview-create", { timeout: 20000 });
  if (await tmPage.$("#dc-preview-fact-system")) await tmPage.click("#dc-preview-fact-system");
  if (await tmPage.$("#dc-preview-fact-model")) await tmPage.click("#dc-preview-fact-model");
  await tmPage.waitForFunction(() => document.getElementById("dc-preview-create") && !document.getElementById("dc-preview-create").disabled);
  await shot(tmPage, "s27-pr2-tm-destination-preview-1280.png");
  await tmPage.click("#dc-preview-create");
  await tmPage.waitForFunction(() => {
    return window.TM_STATE && window.TM_STATE.model && window.TM_STATE.model.system &&
      window.TM_STATE.model.system.name === "Fictional transferred plant";
  }, { timeout: 15000 });
  const tmModel = await tmPage.evaluate(() => window.TM_STATE.model.system);
  check("TM destination system name", tmModel.name === "Fictional transferred plant");
  check("TM destination model IaaS", tmModel.operating_model === "IaaS");
  check("TM destination id sys.transferred", tmModel.id === "sys.transferred");
  const lsKeys = await tmPage.evaluate(() => Object.keys(localStorage));
  check("TM transfer writes no extra localStorage keys",
    lsKeys.every(function (k) {
      return k === "srf.threat-model.drawer-width" || k === "srf.threat-model.assessment-open" || k === "srf-transfer-reports-v1";
    }), JSON.stringify(lsKeys));
  await tmPage.close();

  const selfFile = writeJson(tmpDir, "self-into-tm.json", buildFromFacts({
    system: "Fictional self managed",
    model: "Self-Managed"
  }, { sourceArtifactType: "srf-decision-record", oversightVersion: "1.1" }).envelope);
  const rdP2 = await openTool(browser, base, "/tools/threat-model/", []);
  await rdP2.waitForSelector("#btn-preview-context", { timeout: 90000 });
  await previewFile(rdP2, selfFile);
  await rdP2.waitForSelector("#dc-preview-create", { timeout: 20000 });
  const selfText = await rdP2.$eval("#context-preview-panel", function (n) { return n.textContent; });
  check("RD-P2 Self-Managed not supported in TM", selfText.indexOf("[Not supported here]") !== -1);
  if (await rdP2.$("#dc-preview-fact-system")) await rdP2.click("#dc-preview-fact-system");
  const selfDisabled = await rdP2.$eval("#dc-preview-create", function (b) { return b.disabled; });
  check("RD-P2 create stays disabled until a core model is chosen", selfDisabled);
  await rdP2.select("#dc-choose-model", "AI-PaaS");
  await rdP2.waitForFunction(() => document.getElementById("dc-preview-create") && !document.getElementById("dc-preview-create").disabled);
  await rdP2.click("#dc-preview-create");
  await rdP2.waitForFunction(() => window.TM_STATE && window.TM_STATE.model.system.operating_model === "AI-PaaS", { timeout: 15000 });
  check("RD-P2 chosen core model stored", true);
  await rdP2.close();

  const defFile = writeJson(tmpDir, "defense-into-rd.json", buildFromFacts({
    system: "Fictional defense system",
    model: "AI-SaaS",
    vertical: "defense"
  }, { sourceArtifactType: "srf-decision-record", oversightVersion: "1.1" }).envelope);
  const rdPage = await openTool(browser, base, "/tools/regulation-discovery/", []);
  await rdPage.waitForFunction(() => window.SrfRegulationDiscoveryTransfer && window.SrfRegulationDiscoveryContextImport, { timeout: 30000 });
  await previewFile(rdPage, defFile);
  await rdPage.waitForSelector("#dc-preview-create", { timeout: 20000 });
  const defText = await rdPage.$eval("#context-preview-panel", function (n) { return n.textContent; });
  check("RD-P3 defense not supported", defText.indexOf("[Not supported here]") !== -1);
  check("RD-P3 system is reference only", defText.indexOf("Reference only") !== -1);
  if (await rdPage.$("#dc-preview-fact-model")) await rdPage.click("#dc-preview-fact-model");
  await rdPage.waitForFunction(() => document.getElementById("dc-preview-create") && !document.getElementById("dc-preview-create").disabled);
  await shot(rdPage, "s27-pr2-rd-destination-preview-1280.png");
  await rdPage.click("#dc-preview-create");
  await rdPage.waitForFunction(() => {
    const t = window.SrfRegulationDiscoveryTransfer;
    return t && t.getInputs().operatingModel === "AI_SAAS" && t.getInputs().verticals[0] === "GENERAL";
  }, { timeout: 15000 });
  const rdInputs = await rdPage.evaluate(() => window.SrfRegulationDiscoveryTransfer.getInputs());
  check("RD-P3 verticals stay GENERAL", rdInputs.verticals[0] === "GENERAL");
  check("RD-P3 description not copied", rdInputs.description === "");
  const descVal = await rdPage.$eval("#description", function (n) { return n.value; });
  check("RD-P3 What does it do stays empty", descVal === "");
  await rdPage.close();

  const tmKeep = await openTool(browser, base, "/tools/threat-model/", []);
  await tmKeep.waitForSelector("#sys-name", { timeout: 90000 });
  const beforeName = await tmKeep.evaluate(() => window.TM_STATE.model.system.name);
  await tmKeep.evaluate(() => {
    window.TM_STATE.model.system.name = "Edited unsaved model";
    document.getElementById("sys-name").textContent = "Edited unsaved model";
  });
  await tmKeep.select("#example-pick", "p2p");
  await tmKeep.waitForSelector("#dc-confirm-dialog", { timeout: 10000 });
  const focused = await tmKeep.evaluate(() => document.activeElement && document.activeElement.id);
  check("M6 preservation dialog focuses Cancel", focused === "dc-confirm-cancel");
  await shot(tmKeep, "s27-pr2-tm-preservation-dialog-1280.png");
  await interceptJsonDownloads(tmKeep);
  await tmKeep.click("#dc-preserve-download");
  await new Promise(function (r) { setTimeout(r, 300); });
  const afterDownload = await tmKeep.evaluate(() => window.TM_STATE.model.system.name);
  check("DLG-02 download does not replace the model", afterDownload === "Edited unsaved model");
  await tmKeep.click("#dc-confirm-cancel");
  await tmKeep.waitForFunction(() => !document.getElementById("dc-confirm-dialog"), { timeout: 5000 });
  const afterCancel = await tmKeep.evaluate(() => window.TM_STATE.model.system.name);
  check("TM-KEEP-01 Cancel leaves the model identical", afterCancel === "Edited unsaved model", afterCancel);
  check("N-11 Cancel changes nothing", afterCancel === "Edited unsaved model");
  await tmKeep.close();

  const dlg = await openTool(browser, base, "/tools/decision-record/", []);
  await dlg.waitForSelector("#btn-reset", { timeout: 30000 });
  await dlg.click("#btn-reset");
  await dlg.waitForSelector("#dc-confirm-dialog", { timeout: 10000 });
  const dlgFocus = await dlg.evaluate(() => document.activeElement && document.activeElement.id);
  check("W1 DLG-01 Reset dialog focuses Cancel", dlgFocus === "dc-confirm-cancel");
  await dlg.keyboard.down("Enter");
  await new Promise(function (r) { setTimeout(r, 200); });
  await dlg.keyboard.up("Enter");
  const stillOpen = await dlg.evaluate(() => {
    const rec = JSON.parse(localStorage.getItem("srf-decision-record-v1") || "{}");
    return rec.system !== undefined;
  });
  const dialogGone = await dlg.evaluate(() => !document.getElementById("dc-confirm-dialog"));
  check("W1 DLG-01 held Enter does not confirm reset", !dialogGone || stillOpen);
  if (await dlg.$("#dc-confirm-cancel")) await dlg.click("#dc-confirm-cancel");
  await dlg.close();

  const n2page = await openTool(browser, base, "/tools/decision-record/", []);
  await n2page.waitForSelector("#btn-preview-context", { timeout: 30000 });
  await previewFile(n2page, adrFile);
  await n2page.waitForSelector("#dc-preview-fact-system", { timeout: 15000 });
  await n2page.click("#dc-preview-fact-system");
  await n2page.click("#dc-preview-fact-model");
  await n2page.waitForFunction(() => document.getElementById("dc-preview-create") && !document.getElementById("dc-preview-create").disabled);
  await n2page.click("#dc-preview-create");
  await n2page.waitForFunction(() => {
    const rec = JSON.parse(localStorage.getItem("srf-decision-record-v1") || "{}");
    return rec.system === "Fictional transferred plant";
  }, { timeout: 15000 });
  await interceptJsonDownloads(n2page);
  await n2page.click("#btn-export");
  await n2page.waitForFunction(() => window.__json, { timeout: 10000 });
  const exported = await n2page.evaluate(() => window.__json);
  fs.writeFileSync(path.join(tmpDir, "n2-roundtrip.json"), exported);
  const [chooser] = await Promise.all([
    n2page.waitForFileChooser(),
    n2page.click("#btn-import")
  ]);
  await chooser.accept([path.join(tmpDir, "n2-roundtrip.json")]);
  await n2page.waitForSelector("#dc-confirm-ok", { timeout: 10000 }).catch(() => {});
  if (await n2page.$("#dc-confirm-ok")) await n2page.click("#dc-confirm-ok");
  await new Promise(function (r) { setTimeout(r, 500); });
  const importLive = await n2page.evaluate(() => {
    const a = document.getElementById("action-status");
    return a ? a.textContent : "";
  });
  check("N2 blank owner type round trip import succeeds",
    importLive.indexOf("owner type this record does not have") === -1, importLive);
  await n2page.close();

  const keptRecord = {
    system: "Kept name", org: "", vendor: "", model: "IaaS", vertical: "", autonomy: "", override: "",
    layers: {}, gaps: "keep", decision: "Not decided", date: "", approver: "", review: ""
  };
  const otherRecord = {
    system: "Other record", org: "", vendor: "", model: "AI-PaaS", vertical: "", autonomy: "", override: "",
    layers: {}, gaps: "", decision: "Not decided", date: "", approver: "", review: ""
  };
  const n5 = await openTool(browser, base, "/tools/decision-record/", [
    { key: "srf-decision-record-v1", value: keptRecord },
    {
      key: "srf-decision-record-records-v1",
      value: {
        activeId: "ADR-1",
        workingFromTransfer: false,
        items: {
          "ADR-1": { id: "ADR-1", system: "Kept name", record: keptRecord },
          "ADR-2": { id: "ADR-2", system: "Other record", record: otherRecord }
        }
      }
    }
  ]);
  await n5.waitForSelector("#local-record-select", { timeout: 30000 });
  await n5.waitForFunction(() => {
    const sel = document.getElementById("local-record-select");
    return sel && Array.prototype.some.call(sel.options, function (o) { return o.value === "ADR-2"; });
  }, { timeout: 15000 });
  await n5.click("#btn-reset");
  await n5.waitForSelector("#dc-confirm-ok", { timeout: 10000 });
  await n5.click("#dc-confirm-ok");
  await new Promise(function (r) { setTimeout(r, 400); });
  await n5.select("#local-record-select", "ADR-2");
  await new Promise(function (r) { setTimeout(r, 400); });
  const afterSwitch = JSON.parse(await n5.evaluate(() => localStorage.getItem("srf-decision-record-records-v1")));
  check("S42-N5-01 reset then switch keeps old identifier name",
    afterSwitch.items["ADR-1"] && afterSwitch.items["ADR-1"].system === "Kept name",
    JSON.stringify(afterSwitch.items["ADR-1"] || {}));
  await n5.close();

  const n6raw = "{not-json";
  const n6 = await openTool(browser, base, "/tools/decision-record/", [{
    key: "srf-decision-record-records-v1",
    value: n6raw
  }]);
  await n6.waitForSelector("#f-system", { timeout: 30000 });
  await n6.evaluate(() => {
    const n = document.querySelector("#f-system");
    n.value = "typing";
    n.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const damaged = await n6.evaluate(() => localStorage.getItem("srf-decision-record-records-v1"));
  check("S42-N6-01 damaged ADR list unchanged after typing", damaged === n6raw);
  await n6.close();

  const rdKey = "cosai-wizard:regulation-discovery:v1";
  const rdA = await openTool(browser, base, "/tools/regulation-discovery/", []);
  await rdA.waitForFunction(() => window.SrfRegulationDiscoveryTransfer, { timeout: 30000 });
  await rdA.evaluate(() => {
    window.__srfRegulationDiscoveryTest.setInputs({
      operatingModel: "AI_PAAS",
      verticals: ["HEALTHCARE"],
      autonomyLevel: "L3",
      description: "Tab A first"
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
      description: "Tab B newer"
    });
  });
  await rdA.bringToFront();
  await rdA.waitForFunction(() => window.SrfRegulationDiscoveryTransfer.isStorageStale(), { timeout: 15000 });
  await interceptJsonDownloads(rdA);
  await rdA.click("#btn-preview-context");
  await new Promise(function (r) { setTimeout(r, 300); });
  const stalePreview = await rdA.evaluate(() => (document.getElementById("rd-transfer-live") || {}).textContent || "");
  check("RD-STALE-01 preview refused", stalePreview.indexOf("preview did not open") !== -1, stalePreview);
  await rdA.evaluate(() => {
    const t = window.SrfRegulationDiscoveryTransfer;
    t.downloadCurrentAnswers();
  });
  const staleDl = await rdA.evaluate(() => ({
    live: (document.getElementById("rd-transfer-live") || {}).textContent || "",
    downloads: window.__downloadCount || 0
  }));
  check("RD-STALE-01 N3 download refused", staleDl.live.indexOf("Nothing was downloaded") !== -1, staleDl.live);
  check("RD-STALE-01 N3 no file downloaded", staleDl.downloads === 0);
  const bStored = await rdB.evaluate((key) => localStorage.getItem(key), rdKey);
  await rdA.evaluate(() => {
    const desc = document.getElementById("description");
    desc.value = "Tab A typed after stale";
    desc.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const bAfterType = await rdB.evaluate((key) => localStorage.getItem(key), rdKey);
  check("H2 N1 stale typing does not overwrite Tab B", bAfterType === bStored);
  await interceptJsonDownloads(rdA);
  await rdA.click("#btn-export");
  await new Promise(function (r) { setTimeout(r, 300); });
  const staleExport = await rdA.evaluate(() => ({
    live: (document.getElementById("rd-transfer-live") || {}).textContent || "",
    downloads: window.__downloadCount || 0
  }));
  check("H2 stale Export JSON refused", staleExport.downloads === 0, JSON.stringify(staleExport));
  await rdA.click("#btn-reset");
  await new Promise(function (r) { setTimeout(r, 200); });
  const afterReset = await rdB.evaluate((key) => localStorage.getItem(key), rdKey);
  check("N3 stale Reset leaves Tab B answers", afterReset === bStored);
  const resetLive = await rdA.evaluate(() => (document.getElementById("rd-transfer-live") || {}).textContent || "");
  check("N3 stale Reset copy shown", resetLive.indexOf("Nothing was reset") !== -1, resetLive);
  await rdA.close();
  await rdB.close();

  const n1a = await openTool(browser, base, "/tools/regulation-discovery/", []);
  await n1a.waitForFunction(() => window.SrfRegulationDiscoveryTransfer, { timeout: 30000 });
  await n1a.evaluate(() => {
    window.__srfRegulationDiscoveryTest.setInputs({
      operatingModel: "AI_PAAS",
      verticals: ["HEALTHCARE"],
      description: "N1 tab A"
    });
  });
  await n1a.evaluate(() => window.SrfRegulationDiscoveryTransfer.disableStorageListener());
  const n1b = await browser.newPage();
  await n1b.setViewport({ width: 1280, height: 900 });
  await n1b.goto(base + "/tools/regulation-discovery/", { waitUntil: "networkidle0", timeout: 60000 });
  await n1b.waitForFunction(() => window.__srfRegulationDiscoveryTest, { timeout: 30000 });
  await n1b.evaluate(() => {
    window.__srfRegulationDiscoveryTest.setInputs({
      operatingModel: "AI_SAAS",
      verticals: ["INSURANCE"],
      description: "N1 tab B newer"
    });
  });
  const n1bStored = await n1b.evaluate((key) => localStorage.getItem(key), rdKey);
  await n1a.bringToFront();
  await interceptJsonDownloads(n1a);
  await n1a.evaluate(() => {
    const desc = document.getElementById("description");
    desc.value = "N1 tab A typed without storage event";
    desc.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const n1after = await n1b.evaluate((key) => localStorage.getItem(key), rdKey);
  check("N1 RD-STALE-EXPORT-03 typing without storage event does not overwrite Tab B", n1after === n1bStored);
  await n1a.click("#btn-export");
  await new Promise(function (r) { setTimeout(r, 300); });
  const n1export = await n1a.evaluate(() => window.__downloadCount || 0);
  check("N1 RD-STALE-EXPORT-03 export refused without storage event", n1export === 0);
  await n1a.close();
  await n1b.close();

  const rdA2 = await openTool(browser, base, "/tools/regulation-discovery/", []);
  await rdA2.waitForFunction(() => window.SrfRegulationDiscoveryTransfer, { timeout: 30000 });
  const xferFile = writeJson(tmpDir, "rd-stale-02.json", buildFromFacts({
    system: "Fictional xfer",
    model: "AI-PaaS"
  }, { sourceArtifactType: "srf-decision-record", oversightVersion: "1.1" }).envelope);
  await previewFile(rdA2, xferFile);
  await rdA2.waitForSelector("#dc-preview-fact-model", { timeout: 15000 });
  await rdA2.click("#dc-preview-fact-model");
  await rdA2.waitForFunction(() => document.getElementById("dc-preview-create") && !document.getElementById("dc-preview-create").disabled);
  await rdA2.click("#dc-preview-create");
  if (await rdA2.$("#dc-confirm-ok")) await rdA2.click("#dc-confirm-ok");
  await rdA2.waitForFunction(() => window.SrfRegulationDiscoveryTransfer.getInputs().operatingModel === "AI_PAAS", { timeout: 15000 });
  const transferredRaw = await rdA2.evaluate((key) => localStorage.getItem(key), rdKey);
  const rdB2 = await browser.newPage();
  await rdB2.setViewport({ width: 1280, height: 900 });
  await rdB2.goto(base + "/tools/regulation-discovery/", { waitUntil: "networkidle0", timeout: 60000 });
  await rdB2.waitForFunction(() => window.SrfRegulationDiscoveryTransfer, { timeout: 30000 });
  await rdB2.evaluate(() => {
    window.__srfRegulationDiscoveryTest.setInputs({
      operatingModel: "AI_SAAS",
      description: "Tab B newer after transfer"
    });
  });
  const b2raw = await rdB2.evaluate((key) => localStorage.getItem(key), rdKey);
  await rdA2.bringToFront();
  await rdA2.waitForFunction(() => window.SrfRegulationDiscoveryTransfer.isStorageStale(), { timeout: 15000 });
  await rdA2.evaluate(() => {
    const desc = document.getElementById("description");
    desc.value = "older tab types";
    desc.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const afterOldType = await rdA2.evaluate((key) => localStorage.getItem(key), rdKey);
  check("RD-STALE-02 older tab write refused", afterOldType === b2raw);
  await rdB2.close();

  await rdA2.evaluate((key, raw) => {
    localStorage.setItem(key, raw.replace("AI_PAAS", "AI_SAAS"));
  }, rdKey, transferredRaw);
  await rdA2.click("#btn-undo-transfer");
  const undoLive = await rdA2.evaluate(() => (document.getElementById("rd-transfer-live") || {}).textContent || "");
  check("RD-STALE-03 undo refused", undoLive.indexOf("Undo did not run") !== -1, undoLive);
  await rdA2.close();

  const rdA3 = await openTool(browser, base, "/tools/regulation-discovery/", []);
  await rdA3.waitForFunction(() => window.SrfRegulationDiscoveryTransfer, { timeout: 30000 });
  await rdA3.evaluate(() => {
    window.__srfRegulationDiscoveryTest.setInputs({
      operatingModel: "AI_PAAS",
      verticals: ["HEALTHCARE"],
      autonomyLevel: "L3",
      description: "Has answers"
    });
  });
  await previewFile(rdA3, xferFile);
  await rdA3.waitForSelector("#dc-preview-fact-model", { timeout: 15000 });
  await rdA3.click("#dc-preview-fact-model");
  await rdA3.waitForFunction(() => document.getElementById("dc-preview-create") && !document.getElementById("dc-preview-create").disabled);
  await rdA3.click("#dc-preview-create");
  await rdA3.waitForSelector("#dc-confirm-dialog", { timeout: 10000 });
  await rdA3.evaluate(() => window.SrfRegulationDiscoveryTransfer.disableStorageListener());
  const rdB3 = await browser.newPage();
  await rdB3.setViewport({ width: 1280, height: 900 });
  await rdB3.goto(base + "/tools/regulation-discovery/", { waitUntil: "networkidle0", timeout: 60000 });
  await rdB3.waitForFunction(() => window.__srfRegulationDiscoveryTest, { timeout: 30000 });
  await rdB3.evaluate(() => {
    window.__srfRegulationDiscoveryTest.setInputs({
      operatingModel: "IaaS",
      verticals: ["PUBLIC_SECTOR"],
      description: "Tab B edit while dialog open"
    });
  });
  const b3raw = await rdB3.evaluate((key) => localStorage.getItem(key), rdKey);
  await rdA3.bringToFront();
  await rdA3.click("#dc-confirm-ok");
  await new Promise(function (r) { setTimeout(r, 500); });
  const afterConfirm = await rdB3.evaluate((key) => localStorage.getItem(key), rdKey);
  check("RD-STALE-05 confirm re-check refuses write", afterConfirm === b3raw);
  const a3live = await rdA3.evaluate(() => (document.getElementById("rd-transfer-live") || {}).textContent || (document.getElementById("dc-preview-live") || {}).textContent || "");
  check("RD-STALE-05 stale replace copy shown",
    a3live.indexOf("Nothing was replaced") !== -1 || a3live.indexOf("out of date") !== -1, a3live);
  await rdA3.close();
  await rdB3.close();

  const ctxNative = await openTool(browser, base, "/tools/threat-model/", []);
  await ctxNative.waitForSelector("#sys-name", { timeout: 90000 });
  await ctxNative.evaluate(() => {
    const tabs = document.querySelectorAll(".tab");
    tabs.forEach(function (t) { if (t.getAttribute("data-tab") === "edit") t.click(); });
  });
  await ctxNative.waitForSelector("#import-text", { timeout: 10000 });
  const beforeImport = await ctxNative.evaluate(() => window.TM_STATE.model.system.name);
  await ctxNative.evaluate((env) => {
    document.getElementById("import-text").value = JSON.stringify(env);
    document.getElementById("do-import").click();
  }, Object.assign(validEnvelope(), {
    components: [{ id: "cmp.x" }],
    relationships: [],
    system: { name: "should not load" }
  }));
  const msg = await ctxNative.$eval("#import-msg", function (n) { return n.textContent; });
  const afterImport = await ctxNative.evaluate(() => window.TM_STATE.model.system.name);
  check("N-04b context file rejected by TM paste import", msg.indexOf("deployment context transfer file") !== -1, msg);
  check("N-04b model unchanged", afterImport === beforeImport);
  await ctxNative.close();

  const pages = [
    ["/tools/threat-model/changelog/", "s27-pr2-tm-changelog-1280.png"],
    ["/tools/regulation-discovery/changelog/", "s27-pr2-rd-changelog-1280.png"],
    ["/changelog/", "s27-pr2-site-changelog-1280.png"]
  ];
  for (let i = 0; i < pages.length; i += 1) {
    const p = await browser.newPage();
    await p.setViewport({ width: 1280, height: 900 });
    await p.goto(base + pages[i][0], { waitUntil: "networkidle0", timeout: 60000 });
    await shot(p, pages[i][1]);
    await p.close();
  }
}

async function run() {
  unitTests();
  const chrome = chromePath();
  if (!chrome) {
    check("Chrome is available for S27 PR 2 browser checks", false, "set CHROME_PATH");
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
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "s27-pr2-"));
  check("C3 test output directory is temporary", tmpDir.indexOf(os.tmpdir()) === 0, tmpDir);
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
    const leaked = path.join(ROOT, "s27-pr2-leaked.json");
    check("C3 no leaked output in the repository", !fs.existsSync(leaked));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run().then(() => {
  if (failed) {
    console.log(failed + " failed");
    process.exit(1);
  }
  console.log("All S27 PR 2 context transfer checks passed");
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
