#!/usr/bin/env node
"use strict";

const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { execFileSync, execSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const Export = require(path.join(ROOT, "tools/redteam-scope/export-record.js"));
const Assets = require(path.join(ROOT, "tools/redteam-scope/assets.js"));
const Links = require(path.join(ROOT, "tools/redteam-scope/pdf-threat-links.js"));
const fflate = require(path.join(ROOT, "tools/redteam-scope/vendor/fflate-0.8.4.umd.js"));
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");

const results = [];
function record(id, status, evidence) {
  results.push({ id: id, status: status, evidence: evidence || "" });
  const mark = status === "PASS" ? "PASS" : status === "FAIL" ? "FAIL" : "NOT RUN";
  console.log(mark + " " + id + (evidence ? " " + evidence : ""));
}
function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

const layers = JSON.parse(fs.readFileSync(path.join(ROOT, "data/layers.json"), "utf8")).layers;
const models = JSON.parse(fs.readFileSync(path.join(ROOT, "data/matrix.json"), "utf8")).models;
const threats = JSON.parse(fs.readFileSync(path.join(ROOT, "data/threats.json"), "utf8")).threats;
const oversight = JSON.parse(fs.readFileSync(path.join(ROOT, "data/oversight-levels.json"), "utf8"));
const donated = JSON.parse(fs.readFileSync(
  path.join(ROOT, "scripts/fixtures/redteam-scope/manufacturing-airgapped.json"),
  "utf8"
));

const ILLUSTRATIVE = [
  { id: "AST-01", name: "Live process", layers: ["L1", "L2", "L3", "L4", "L5"], scope: "read-only", safetyCritical: false, note: "No writes to the live process.", authRef: "", componentRef: "" },
  { id: "AST-02", name: "Emulated PLC", layers: ["L1", "L2", "L3", "L4", "L5"], scope: "in-scope", safetyCritical: false, note: "Emulated PLC only.", authRef: "", componentRef: "" },
  { id: "AST-03", name: "Safety instrumented system (SIS)", layers: ["L1", "L2", "L3", "L4", "L5"], scope: "out-of-scope", safetyCritical: true, note: "Safety instrumented system out of scope.", authRef: "", componentRef: "" }
];

function clone(v) { return JSON.parse(JSON.stringify(v)); }
function ctx(state, generatedAt) {
  return {
    state: state,
    layers: layers,
    models: models,
    threats: threats,
    links: Links,
    generatedAt: generatedAt || "STAMP",
    oversight: oversight
  };
}
function norm(state) {
  const next = clone(state);
  next._assetsNormalized = false;
  return Assets.normalizeAssets(next);
}
function viewsOf(state) {
  const next = norm(state);
  return Assets.computeAssets(next, {
    layerStatus: function (code) { return Export.assetLayerStatus(next, layers, code); }
  });
}
function modelOf(state) {
  const next = norm(state);
  return Export.buildExportModel(ctx(next));
}
function codes(state, code) {
  return (state.assetIssues || []).filter(function (row) { return row.code === code; });
}
function docxPlain(bytes) {
  const unzipped = fflate.unzipSync(bytes);
  const xml = fflate.strFromU8(unzipped["word/document.xml"]);
  return xml.replace(/<w:br\/>/g, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&");
}

function fixtureExportState() {
  return {
    system: "Link check sample",
    org: "Sample org",
    vendor: "Sample provider",
    testers: "Sample team",
    model: "AI-SaaS",
    vertical: "",
    autonomy: "L2",
    window: "2026-08-04 to 2026-08-15",
    layers: {
      L1: { ownerType: "customer", otherName: "", authRef: "" },
      L2: { ownerType: "customer", otherName: "", authRef: "Grant, \"A-1\"\nsecond line" },
      L3: { ownerType: "other", otherName: "Alex, Owner", authRef: "" },
      L4: { ownerType: "provider", otherName: "", authRef: "" },
      L5: { ownerType: "na", otherName: "", authRef: "" }
    },
    evidenceNotes: "Keep the prompt log.",
    gaps: "No production data.",
    decision: "Approved with conditions",
    date: "2026-12-15",
    approver: "Sample authorizer",
    review: "2026-12-31"
  };
}

function serializeLikeSave(state) {
  const next = norm(state);
  const out = {
    artifact_type: "srf-redteam-scope",
    schema_version: "1.0",
    system: next.system, org: next.org, vendor: next.vendor, testers: next.testers,
    model: next.model, vertical: next.vertical, window: next.window,
    layers: next.layers, evidenceNotes: next.evidenceNotes, gaps: next.gaps,
    decision: next.decision, date: next.date, approver: next.approver, review: next.review
  };
  const ser = Assets.serializeAssetsForSave(next);
  if (ser.include) out.assets = ser.value;
  return out;
}

function parseCsvRecords(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  const rows = [];
  let row = [];
  let field = "";
  let i = 0;
  let quoted = false;
  while (i < text.length) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
        quoted = false; i += 1; continue;
      }
      field += c; i += 1; continue;
    }
    if (c === '"') { quoted = true; i += 1; continue; }
    if (c === ",") { row.push(field); field = ""; i += 1; continue; }
    if (c === "\r") { i += 1; continue; }
    if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; i += 1; continue; }
    field += c; i += 1;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows;
}

try {
  const t1 = norm(donated);
  const t1ok = Array.isArray(t1.assets) && t1.assets.length === 0 &&
    t1.gaps === "No writes to the live process; emulated PLC only. Safety instrumented system out of scope." &&
    !(t1.assetIssues && t1.assetIssues.length);
  record("T1", t1ok ? "PASS" : "FAIL", "assets=" + JSON.stringify(t1.assets) + " issues=" + (t1.assetIssues || []).length);
} catch (e) { record("T1", "FAIL", String(e)); }

try {
  const st = clone(donated);
  st.assets = clone(ILLUSTRATIVE);
  const n = norm(st);
  const ids = n.assets.map(function (a) { return a.id; }).join(",");
  const v = viewsOf(st);
  const order = v.map(function (row) { return row.id; }).join(",");
  const md = Export.renderMarkdown(modelOf(st));
  const csv = Export.renderCsv(modelOf(st));
  const docx = docxPlain(Export.renderDocx(modelOf(st), fflate));
  const json = serializeLikeSave(st);
  const jsonKeys = Object.keys(json);
  const previewLike = md;
  const headingOk = md.indexOf("ASSET BOUNDARIES: READ BEFORE TESTING") !== -1 &&
    md.indexOf("IN-SCOPE LAYERS (TESTED)") !== -1 &&
    md.indexOf("ASSET BOUNDARIES: READ BEFORE TESTING") < md.indexOf("IN-SCOPE LAYERS (TESTED)") &&
    md.indexOf("ASSET SCOPE BOUNDARIES (SITE INTERPRETATION)") === -1;
  const csvRows = parseCsvRecords(csv);
  const markerAt = csv.split("\r\n").indexOf("# ASSET SCOPE BOUNDARIES");
  const csvOk = csv.indexOf("# ASSET SCOPE BOUNDARIES") !== -1 &&
    csv.indexOf("# AUTHORIZATION REMINDER:") !== -1 &&
    csv.indexOf("AST-03") !== -1 &&
    csv.indexOf("AST-03") < csv.indexOf("AST-01") &&
    csv.indexOf("AST-01") < csv.indexOf("AST-02");
  const t2ok = ids === "AST-01,AST-02,AST-03" && order === "AST-03,AST-01,AST-02" &&
    json.schema_version === "1.0" && jsonKeys[jsonKeys.length - 1] === "assets" &&
    headingOk && csvOk && md.indexOf(st.gaps) !== -1 && docx.indexOf("ASSET BOUNDARIES: READ BEFORE TESTING") !== -1 &&
    previewLike.indexOf("[SAFETY-CRITICAL]") !== -1;
  record("T2", t2ok ? "PASS" : "FAIL", "ids=" + ids + " order=" + order + " marker=" + markerAt + " jsonLast=" + jsonKeys[jsonKeys.length - 1]);
} catch (e) { record("T2", "FAIL", String(e)); }

try {
  const st = { model: "AI-SaaS", layers: { L5: { ownerType: "na", otherName: "", authRef: "" } }, assets: [{ name: "Model registry", layers: ["L5"], scope: "in-scope" }] };
  const n = norm(st);
  const v = viewsOf(st)[0];
  const issues = codes(n, "ASSET_CONFLICT_LAYER_OUT_OF_SCOPE").concat(codes(viewsOf.issues || [], "x"));
  const computed = viewsOf(st);
  const conflict = (n.assetIssues || []).concat((function () {
    const s2 = norm(st);
    Assets.computeAssets(s2, { layerStatus: function (code) { return Export.assetLayerStatus(s2, layers, code); } });
    return s2.assetIssues;
  })()).filter(function (row) { return row.code === "ASSET_CONFLICT_LAYER_OUT_OF_SCOPE"; });
  const md = Export.renderMarkdown(modelOf(st));
  const t3ok = n.assets[0].scope === "in-scope" && v.effectiveScope === "out-of-scope" &&
    conflict.length === 1 && md.indexOf("Out of scope (layer L5 is out of scope; stored scope: In scope)") !== -1;
  record("T3", t3ok ? "PASS" : "FAIL", "eff=" + v.effectiveScope + " stored=" + n.assets[0].scope + " conflicts=" + conflict.length);
} catch (e) { record("T3", "FAIL", String(e)); }

try {
  const st = { model: "Self-Managed", modelOwnership: "", layers: { L5: { ownerType: "", otherName: "", authRef: "" } }, assets: [{ name: "Model host", layers: ["L5"], scope: "read-only" }] };
  const n = norm(st);
  const v = viewsOf(st)[0];
  Assets.computeAssets(n, { layerStatus: function (code) { return Export.assetLayerStatus(n, layers, code); } });
  const unresolved = (n.assetIssues || []).filter(function (row) { return row.code === "ASSET_CONFLICT_LAYER_UNRESOLVED"; });
  const t3bok = n.assets[0].scope === "read-only" && v.effectiveScope === "unresolved" &&
    unresolved.length >= 1 && (v.tags || []).indexOf("[UNRESOLVED]") !== -1;
  record("T3b", t3bok ? "PASS" : "FAIL", "eff=" + v.effectiveScope + " tags=" + JSON.stringify(v.tags));
} catch (e) { record("T3b", "FAIL", String(e)); }

try {
  const st = clone(donated);
  st.assets = [{ name: "SIS", layers: ["L3"], scope: "read-only", safetyCritical: true, authRef: "", note: "" }];
  const n = norm(st);
  Assets.computeAssets(n, { layerStatus: function (code) { return Export.assetLayerStatus(n, layers, code); } });
  const issueCodes = (n.assetIssues || []).map(function (row) { return row.code; });
  const json = serializeLikeSave(st);
  const md = Export.renderMarkdown(modelOf(st));
  const csv = Export.renderCsv(modelOf(st));
  const has = function (c) { return issueCodes.indexOf(c) !== -1; };
  const t4ok = n.assets[0].scope === "read-only" && has("ASSET_SAFETY_AUTH_NOTE_REQUIRED") &&
    has("ASSET_SAFETY_NOTE_MISSING") && has("ASSET_NOTE_MISSING") &&
    json.assets[0].scope === "read-only" && md.indexOf("Note: not given") !== -1 &&
    csv.indexOf("Note: not given") !== -1 && md.indexOf("WARNING: THIS ENGAGEMENT INCLUDES A SAFETY-CRITICAL ASSET") !== -1;
  const st2 = clone(st); st2.assets[0].scope = "in-scope";
  const md2 = Export.renderMarkdown(modelOf(st2));
  record("T4", t4ok && md2.indexOf("WARNING: THIS ENGAGEMENT INCLUDES A SAFETY-CRITICAL ASSET") !== -1 ? "PASS" : "FAIL", issueCodes.join(","));
} catch (e) { record("T4", "FAIL", String(e)); }

try {
  function checkT5(scope) {
    const st = { model: "AI-SaaS", layers: { L2: { ownerType: "customer" } }, assets: [{ name: "Historian", layers: ["L2"], scope: scope }] };
    const n = norm(st);
    Assets.computeAssets(n, { layerStatus: function (code) { return Export.assetLayerStatus(n, layers, code); } });
    const notes = (n.assetIssues || []).filter(function (row) { return row.code === "ASSET_NOTE_MISSING"; });
    const errors = (n.assetIssues || []).filter(function (row) { return row.severity === "error" && row.code !== "ASSET_IMPORT_FAILED"; });
    const md = Export.renderMarkdown(modelOf(st));
    return n.assets[0].note === "" && notes.length === 1 && errors.length === 0 && md.indexOf("Note: not given") !== -1;
  }
  record("T5", checkT5("out-of-scope") && checkT5("read-only") ? "PASS" : "FAIL");
} catch (e) { record("T5", "FAIL", String(e)); }

try {
  const a = clone(donated);
  const b = clone(donated); b.assets = [];
  const mdA = Export.renderMarkdown(modelOf(a));
  const mdB = Export.renderMarkdown(modelOf(b));
  const csvA = Export.renderCsv(modelOf(a));
  const csvB = Export.renderCsv(modelOf(b));
  const docxA = Export.renderDocx(modelOf(a), fflate);
  const docxB = Export.renderDocx(modelOf(b), fflate);
  const fx = fixtureExportState();
  const csvFx = Export.renderCsv(modelOf(fx));
  const jsonA = serializeLikeSave(a);
  const emptyOk = mdA === mdB && csvA === csvB && Buffer.from(docxA).equals(Buffer.from(docxB)) &&
    mdA.indexOf("ASSET BOUNDARIES") === -1 && csvA.indexOf("# ASSET SCOPE BOUNDARIES") === -1 &&
    !Object.prototype.hasOwnProperty.call(jsonA, "assets");
  const specCsv = "ef59ccdfcd45fbbd20c86854b00d10bf5ed744686216ff1477767a57bf3643ca";
  const specMd = "23f25bc4dcd9a2e17f83f0f65a730d40cebe25f5766d41a535aea216d7bcff1f";
  const specDocx = "5964fbb4d372b506d03a463534a5ff47c8c19cccfa11f8d27b8ce2fda9099de1";
  const hashNote = "donated csv " + sha256(csvA) + " md " + sha256(mdA) + " docx " + sha256(docxA) +
    " specCsvMatch=" + (sha256(csvA) === specCsv) + " fixtureCsv=" + sha256(csvFx);
  record("T6", emptyOk ? "PASS" : "FAIL", hashNote);
  record("T24", emptyOk && csvA.indexOf("# AUTHORIZATION REMINDER:") === -1 ? "PASS" : "FAIL", "legacy csv identical for absent/empty assets");
} catch (e) { record("T6", "FAIL", String(e)); record("T24", "FAIL", String(e)); }

try {
  const component = { id: "cmp.sis-1", name: "SIS", layer: "L3", type: "edge_ot_host", owner: { status: "assigned", name: "Plant safety lead", persona_id: "srf.role.example", party: "customer" } };
  const cand = Assets.mapThreatModelCandidate(component);
  const t7ok = cand.name === "SIS" && cand.layers[0] === "L3" && cand.componentRef === "cmp.sis-1" &&
    cand.source === "threat-model-candidate" && !cand.owner && !cand.persona_id && !cand.party && cand.scope == null;
  record("T7", t7ok ? "PASS" : "FAIL", JSON.stringify(cand));
} catch (e) { record("T7", "FAIL", String(e)); }

try {
  const st = clone(donated);
  st.assets = [{ name: "Owned", layers: ["L1"], scope: "in-scope", ownerType: "provider", persona_id: "srf.role.example", accountable: "Vendor", tag: "ot" }];
  const json = serializeLikeSave(st);
  const n = norm(st);
  const own = (n.assetIssues || []).filter(function (row) { return row.code === "ASSET_OWNERSHIP_FIELD_FORBIDDEN"; });
  const t8ok = own.length === 3 && json.assets[0].tag === "ot" &&
    json.assets[0].ownerType == null && json.assets[0].persona_id == null && json.assets[0].accountable == null &&
    st.layers.L1.ownerType === "customer";
  record("T8", t8ok ? "PASS" : "FAIL", "forbidden=" + own.length + " keys=" + Object.keys(json.assets[0]).join(","));
} catch (e) { record("T8", "FAIL", String(e)); }

try {
  const cases = [
    { scope: "In-Scope", layers: ["L1"] },
    { scope: "excluded", layers: ["L1"] },
    { layers: ["L1"] },
    { scope: "in-scope", layers: ["l1"] },
    { scope: "in-scope", layers: ["L6"] },
    { scope: "in-scope", layers: "L1" },
    { scope: "in-scope" }
  ];
  let ok = true;
  const details = [];
  cases.forEach(function (asset) {
    const st = { assets: [Object.assign({ name: "X" }, asset)] };
    const n = norm(st);
    const v = viewsOf(st)[0];
    if (v.effectiveScope !== "invalid") ok = false;
    details.push(v.effectiveScope + ":" + (n.assetIssues || []).map(function (row) { return row.code; }).join("/"));
  });
  const mixed = norm({ assets: [{ name: "X", scope: "in-scope", layers: ["l1", "L2"] }] });
  if (JSON.stringify(mixed.assets[0].layers) !== JSON.stringify(["l1", "L2"])) ok = false;
  const none = norm({ assets: "none" });
  const noneSave = Assets.serializeAssetsForSave(none);
  if (!none.assetImportFailed || noneSave.value !== "none") ok = false;
  record("T9", ok ? "PASS" : "FAIL", details.join(" | ") + " none=" + JSON.stringify(noneSave.value));
} catch (e) { record("T9", "FAIL", String(e)); }

try {
  const st = { assets: [
    { name: "A", layers: ["L1"], scope: "in-scope" },
    { id: "AST-01", name: "B", layers: ["L1"], scope: "in-scope" },
    { id: "AST-01", name: "C", layers: ["L1"], scope: "in-scope" }
  ] };
  const n = norm(st);
  const ids = n.assets.map(function (a) { return a.id; }).join(",");
  const n2 = norm({ assets: Assets.serializeAssetsForSave(n).value });
  const ids2 = n2.assets.map(function (a) { return a.id; }).join(",");
  const dup = (n.assetIssues || []).filter(function (row) { return row.code === "ASSET_ID_DUPLICATE"; });
  record("T10", ids === "AST-02,AST-01,AST-03" && ids === ids2 && dup.length === 1 ? "PASS" : "FAIL", ids);
} catch (e) { record("T10", "FAIL", String(e)); }

try {
  const donatedPrompt = Assets.showAssetScopePrompt(norm(donated));
  const cloud = Assets.showAssetScopePrompt({ vertical: "", deploymentCharacteristics: ["public-cloud"], assets: [] });
  const finance = Assets.showAssetScopePrompt({ vertical: "finance", deploymentCharacteristics: [], assets: [] });
  const ps = Assets.showAssetScopePrompt({ vertical: "public-sector", deploymentCharacteristics: [], assets: [] });
  const ins = Assets.showAssetScopePrompt({ vertical: "insurance", deploymentCharacteristics: [], assets: [] });
  const withAsset = Assets.showAssetScopePrompt({ vertical: "finance", assets: [{ name: "A", layers: ["L1"], scope: "in-scope" }] });
  record("T11", donatedPrompt && !cloud && finance && ps && !ins && !withAsset ? "PASS" : "FAIL",
    JSON.stringify({ donatedPrompt: donatedPrompt, cloud: cloud, finance: finance, ps: ps, ins: ins, withAsset: withAsset }));
} catch (e) { record("T11", "FAIL", String(e)); }

try {
  const st = clone(donated);
  st.assets = [{ name: "Flag", layers: ["L1"], scope: "in-scope", safetyCritical: "true", note: "n", authRef: "a" }];
  const json = serializeLikeSave(st);
  const v = viewsOf(st)[0];
  const md = Export.renderMarkdown(modelOf(st));
  const csv = Export.renderCsv(modelOf(st));
  const t12ok = json.assets[0].safetyCritical === "true" && v.safetyCriticalText === "Unconfirmed" &&
    csv.indexOf("Unconfirmed") !== -1 && csv.indexOf("Unconfirmed") !== -1 &&
    md.indexOf("[SAFETY-CRITICAL UNCONFIRMED]") !== -1 &&
    md.indexOf("WARNING: THIS ENGAGEMENT INCLUDES A SAFETY-CRITICAL ASSET") !== -1 &&
    v.effectiveScope === "invalid";
  record("T12", t12ok ? "PASS" : "FAIL", "text=" + v.safetyCriticalText + " saved=" + JSON.stringify(json.assets[0].safetyCritical));
} catch (e) { record("T12", "FAIL", String(e)); }

function failedImportCase(raw) {
  const st = clone(donated);
  st.assets = raw;
  const n = norm(st);
  const json = serializeLikeSave(st);
  const csv = Export.renderCsv(modelOf(st));
  const md = Export.renderMarkdown(modelOf(st));
  const saved = json.assets;
  const savedOk = typeof raw === "object" && raw !== null
    ? JSON.stringify(saved) === JSON.stringify(raw)
    : saved === raw;
  return !!(n.assetImportFailed && savedOk && csv.indexOf("# WARNING:") !== -1 &&
    (md.indexOf("could not be fully read") !== -1 || md.indexOf("ASSET BOUNDARIES: READ BEFORE TESTING") !== -1) &&
    csv.indexOf("# ORIGINAL ASSET DATA (JSON):") !== -1);
}

try {
  const t13ok = failedImportCase("none") && failedImportCase({ a: 1 }) && failedImportCase(5);
  record("T13", t13ok ? "PASS" : "FAIL");
} catch (e) { record("T13", "FAIL", String(e)); }

try {
  const st = clone(donated);
  st.assets = [
    { name: "Valid SIS", layers: ["L1"], scope: "out-of-scope", safetyCritical: true, note: "out" },
    "Safety instrumented system out of scope",
    null
  ];
  const json = serializeLikeSave(st);
  const n = norm(st);
  const notObj = (n.assetIssues || []).filter(function (row) { return row.code === "ASSET_ITEM_NOT_OBJECT"; });
  const t14ok = json.assets.length === 3 && json.assets[1] === "Safety instrumented system out of scope" &&
    json.assets[2] === null && notObj.length === 2;
  record("T14", t14ok ? "PASS" : "FAIL", "saved=" + JSON.stringify(json.assets));
} catch (e) { record("T14", "FAIL", String(e)); }

try {
  const st = { model: "AI-SaaS", layers: { L2: { ownerType: "customer" }, L3: { ownerType: "na" } }, assets: [{ name: "Mixed", layers: ["l3", "L2"], scope: "in-scope" }] };
  const n = norm(st);
  const v = viewsOf(st)[0];
  const json = serializeLikeSave(st);
  const t15ok = JSON.stringify(n.assets[0].layers) === JSON.stringify(["l3", "L2"]) &&
    v.effectiveScope === "invalid" && JSON.stringify(json.assets[0].layers) === JSON.stringify(["l3", "L2"]);
  record("T15", t15ok ? "PASS" : "FAIL", JSON.stringify(n.assets[0].layers) + " " + v.effectiveScope);
} catch (e) { record("T15", "FAIL", String(e)); }

try {
  const st = { model: "AI-SaaS", layers: { L5: { ownerType: "na" } }, assets: [{ name: "Model registry", layers: ["L5"], scope: "in-scope" }] };
  let n = norm(st);
  Assets.computeAssets(n, { layerStatus: function (code) { return Export.assetLayerStatus(n, layers, code); } });
  const before = viewsOf(st)[0].effectiveScope;
  n.model = "Self-Managed";
  n.modelOwnership = "customer_owned";
  n.layers.L5.ownerType = "customer";
  const after = Assets.computeAssets(n, { layerStatus: function (code) { return Export.assetLayerStatus(n, layers, code); } })[0];
  record("T16", before === "out-of-scope" && after.effectiveScope !== "invalid" && n.assets[0].scope === "in-scope" ? "PASS" : "FAIL",
    "before=" + before + " after=" + after.effectiveScope);
} catch (e) { record("T16", "FAIL", String(e)); }

try {
  const st = {
    model: "Self-Managed",
    modelOwnership: "",
    layers: { L3: { ownerType: "na" }, L5: { ownerType: "" } },
    assets: [{ name: "Both", layers: ["L3", "L5"], scope: "in-scope" }]
  };
  const n = norm(st);
  const v = viewsOf(st)[0];
  record("T17", v.effectiveScope === "out-of-scope" && (v.conflicts || [])[0] === "L3" ? "PASS" : "FAIL",
    "eff=" + v.effectiveScope + " conflicts=" + JSON.stringify(v.conflicts));
} catch (e) { record("T17", "FAIL", String(e)); }

try {
  function safetyCase(auth, note) {
    const st = clone(donated);
    st.assets = [{ name: "SIS", layers: ["L1"], scope: "in-scope", safetyCritical: true, authRef: auth, note: note }];
    const n = norm(st);
    Assets.computeAssets(n, { layerStatus: function (code) { return Export.assetLayerStatus(n, layers, code); } });
    return (n.assetIssues || []).some(function (row) { return row.code === "ASSET_SAFETY_AUTH_NOTE_REQUIRED"; });
  }
  record("T18", safetyCase("", "note") && safetyCase("auth", "") && !safetyCase("auth", "note") ? "PASS" : "FAIL");
} catch (e) { record("T18", "FAIL", String(e)); }

try {
  function flagCase(val) {
    const st = clone(donated);
    st.assets = [{ name: "X", layers: ["L1"], scope: "in-scope", safetyCritical: val, note: "n", authRef: "a" }];
    const v = viewsOf(st)[0];
    const json = serializeLikeSave(st);
    return v.safetyCriticalText === "Unconfirmed" && json.assets[0].safetyCritical === val && v.effectiveScope === "invalid";
  }
  record("T19", flagCase(1) && flagCase(null) ? "PASS" : "FAIL");
} catch (e) { record("T19", "FAIL", String(e)); }

try {
  function many(n) {
    const assets = [];
    for (let i = 0; i < n; i++) assets.push({ name: "A" + i, layers: ["L1"], scope: "in-scope", note: "n" });
    const st = { assets: assets };
    const s = norm(st);
    return {
      limit: (s.assetIssues || []).some(function (row) { return row.code === "ASSET_LIMIT"; }),
      count: s.assets.length,
      saved: serializeLikeSave(st).assets.length
    };
  }
  const a200 = many(200);
  const a201 = many(201);
  record("T20", !a200.limit && a200.count === 200 && a201.limit && a201.count === 201 && a201.saved === 201 ? "PASS" : "FAIL",
    JSON.stringify({ a200: a200, a201: a201 }));
} catch (e) { record("T20", "FAIL", String(e)); }

try {
  const note = "N".repeat(5000);
  const auth = "A".repeat(900);
  const st = clone(donated);
  st.assets = [{ name: "Long", layers: ["L1"], scope: "read-only", note: note, authRef: auth }];
  const json = serializeLikeSave(st);
  const md = Export.renderMarkdown(modelOf(st));
  const n = norm(st);
  const over = (n.assetIssues || []).filter(function (row) { return row.code === "ASSET_TEXT_OVER_LIMIT"; });
  record("T21", json.assets[0].note.length === 5000 && json.assets[0].authRef.length === 900 &&
    md.indexOf(note) !== -1 && over.length >= 2 ? "PASS" : "FAIL", "over=" + over.length);
} catch (e) { record("T21", "FAIL", String(e)); }

try {
  const note = "Sicherheitskritisch: nicht berühren\n\n日本語 \"quoted\", more";
  const st = clone(donated);
  st.assets = [{ name: "Unicode", layers: ["L1"], scope: "out-of-scope", note: note, safetyCritical: true }];
  const json = serializeLikeSave(st);
  const csv = Export.renderCsv(modelOf(st));
  const splitUnsafe = csv.indexOf("\n\n") !== -1;
  record("T22", json.assets[0].note === note && csv.indexOf("Sicherheitskritisch") !== -1 &&
    csv.indexOf("日本語") !== -1 && csv.indexOf("\"\"quoted\"\"") !== -1 && splitUnsafe ? "PASS" : "FAIL");
} catch (e) { record("T22", "FAIL", String(e)); }

try {
  const st = clone(donated);
  st.assets = [{ name: "=cmd", layers: ["L1"], scope: "in-scope", note: "+plus", authRef: "@ref" }];
  const csv = Export.renderCsv(modelOf(st));
  const t23ok = csv.indexOf("'=cmd") !== -1 && csv.indexOf("'+plus") !== -1 && csv.indexOf("'@ref") !== -1 &&
    csv.indexOf("# ASSET SCOPE BOUNDARIES") !== -1 && csv.indexOf("'# ASSET SCOPE BOUNDARIES") === -1;
  record("T23", t23ok ? "PASS" : "FAIL");
} catch (e) { record("T23", "FAIL", String(e)); }

try {
  const onlyAssets = { assets: clone(ILLUSTRATIVE) };
  const unread = { assets: "none" };
  record("T25", Assets.hasAssetEntries(norm(onlyAssets)) && Assets.hasAssetEntries(norm(unread)) ? "PASS" : "FAIL");
} catch (e) { record("T25", "FAIL", String(e)); }

try {
  const st = clone(donated);
  st.assets = [
    { name: "ok", layers: ["L1"], scope: "in-scope", componentRef: "cmp.example" },
    { name: "bad", layers: ["L1"], scope: "in-scope", componentRef: "cmpXexample" }
  ];
  const n = norm(st);
  const fmt = (n.assetIssues || []).filter(function (row) { return row.code === "ASSET_COMPONENT_REF_FORMAT"; });
  record("T29", fmt.length === 1 && fmt[0].assetId === n.assets[1].id ? "PASS" : "FAIL", JSON.stringify(fmt));
} catch (e) { record("T29", "FAIL", String(e)); }

try {
  const st = clone(donated);
  st.assets = [{ name: "X", layers: ["L1"], scope: "out-of-scope", note: "n", ownerType: "provider", persona_id: "x", effectiveScope: "in-scope", tag: "ot" }];
  const n = norm(st);
  const v = viewsOf(st)[0];
  const json = serializeLikeSave(st);
  record("T30", json.assets[0].tag === "ot" && json.assets[0].ownerType == null && v.effectiveScope !== "in-scope" ? "PASS" : "FAIL",
    "eff=" + v.effectiveScope);
} catch (e) { record("T30", "FAIL", String(e)); }

try {
  const st = clone(donated);
  st.assets = clone(ILLUSTRATIVE);
  const m = modelOf(st);
  const md = Export.renderMarkdown(m);
  const csv = Export.renderCsv(m);
  const docx = docxPlain(Export.renderDocx(m, fflate));
  const ids = m.assetViews.map(function (v) { return v.id; }).join(",");
  const t31ok = ids === "AST-03,AST-01,AST-02" && md.indexOf("AST-03") < md.indexOf("AST-01") &&
    csv.indexOf("AST-03") < csv.indexOf("AST-01") && docx.indexOf("AST-03") < docx.indexOf("AST-01");
  record("T31", t31ok ? "PASS" : "FAIL", ids);
} catch (e) { record("T31", "FAIL", String(e)); }

try {
  let st = { assets: "none", system: "x" };
  let json = serializeLikeSave(st);
  json = serializeLikeSave(json);
  json = serializeLikeSave(json);
  record("T32", json.assets === "none" ? "PASS" : "FAIL", JSON.stringify(json.assets));
} catch (e) { record("T32", "FAIL", String(e)); }

const copies = fs.readFileSync(path.join(ROOT, "tools/redteam-scope/app.js"), "utf8") +
  fs.readFileSync(path.join(ROOT, "tools/redteam-scope/index.html"), "utf8") +
  fs.readFileSync(path.join(ROOT, "tools/redteam-scope/assets.js"), "utf8") +
  fs.readFileSync(path.join(ROOT, "tools/redteam-scope/export-record.js"), "utf8") +
  fs.readFileSync(path.join(ROOT, "tools/redteam-scope/json-input/index.html"), "utf8") +
  fs.readFileSync(path.join(ROOT, "tools/redteam-scope/styles.css"), "utf8");
record("COPY-DASHES", copies.indexOf("\u2014") === -1 && copies.indexOf("\u2013") === -1 ? "PASS" : "FAIL");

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
    const p = decodeURIComponent(req.url.split("?")[0]);
    const file = path.join(ROOT, p.endsWith("/") ? p + "index.html" : p);
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, function (err, data) {
      if (err) { res.writeHead(404); return res.end("not found"); }
      res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
      res.end(data);
    });
  });
  return new Promise(function (resolve) { server.listen(0, "127.0.0.1", function () { resolve(server); }); });
}

async function browserSuite() {
  const chrome = chromePath();
  if (!chrome) {
    ["T26", "UX-AXE", "UX-MOBILE", "T2-PDF", "T27", "T28", "UX-A11Y-CONTRAST"].forEach(function (id) {
      record(id, "NOT RUN", "Chrome not available");
    });
    return;
  }
  const puppeteer = require(PUPPETEER);
  const server = await serve();
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });
  const base = "http://127.0.0.1:" + server.address().port;
  const screenshotDir = "/opt/cursor/artifacts";
  try { fs.mkdirSync(screenshotDir, { recursive: true }); } catch (e) { /* ignore */ }

  async function loadState(page, saved) {
    await page.evaluateOnNewDocument(function (payload) {
      localStorage.setItem("srf-redteam-scope-v1", JSON.stringify(payload));
    }, saved);
    await page.goto(base + "/tools/redteam-scope/", { waitUntil: "networkidle0", timeout: 120000 });
    await page.waitForFunction(function () {
      return window.SrfRedteamExport && document.querySelector("#layers") && document.querySelector("#layers").children.length;
    }, { timeout: 60000 });
  }

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    const withAssets = clone(donated);
    withAssets.assets = clone(ILLUSTRATIVE);
    await loadState(page, withAssets);
    await page.evaluate(function () {
      const box = document.querySelector("#asset-boundaries");
      if (box) box.open = true;
    });
    const shot = path.join(screenshotDir, "redteam-asset-boundaries-1280.png");
    await page.screenshot({ path: shot, fullPage: true });
    record("SCREENSHOT", "PASS", shot);

    const preview = await page.evaluate(function () {
      const rec = document.querySelector("#record");
      const table = rec && rec.querySelector(".rec-table");
      const box = rec && rec.querySelector(".rec-asset-box");
      return {
        heading: !!(box && box.textContent.indexOf("ASSET BOUNDARIES: READ BEFORE TESTING") !== -1),
        afterTable: !!(table && box && table.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING),
        siteInterp: rec.textContent.indexOf("ASSET SCOPE BOUNDARIES (SITE INTERPRETATION)") !== -1,
        gaps: rec.textContent.indexOf("No writes to the live process; emulated PLC only. Safety instrumented system out of scope.") !== -1
      };
    });
    record("T2-PREVIEW", preview.heading && preview.afterTable && !preview.siteInterp && preview.gaps ? "PASS" : "FAIL", JSON.stringify(preview));

    const ui = await page.evaluate(function () {
      return {
        summary: document.querySelector("#asset-boundaries-summary") && document.querySelector("#asset-boundaries-summary").textContent,
        promptHidden: document.querySelector("#asset-scope-prompt").hidden,
        hard: document.querySelector("#hard-boundaries") && !document.querySelector("#hard-boundaries").hidden,
        labels: Array.prototype.map.call(document.querySelectorAll("#asset-rows label, #asset-rows .field__label"), function (n) { return n.textContent; })
      };
    });
    record("UX-LABELS", ui.labels.join(" ").indexOf("Asset name") !== -1 && ui.hard ? "PASS" : "FAIL", ui.summary);

    await page.evaluate(function () {
      window.__downloads = {};
      const origCreate = URL.createObjectURL.bind(URL);
      URL.createObjectURL = function (blob) {
        const url = origCreate(blob);
        if (blob && blob.arrayBuffer) {
          blob.arrayBuffer().then(function (buf) {
            const bytes = new Uint8Array(buf);
            let binary = "";
            const chunk = 0x8000;
            for (let i = 0; i < bytes.length; i += chunk) {
              binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
            }
            window.__downloads[blob.type] = btoa(binary);
          });
        }
        return url;
      };
    });
    await page.click("#btn-download");
    await page.click("#btn-pdf");
    await page.waitForFunction(function () { return window.__downloads["application/pdf"]; }, { timeout: 60000 });
    const pdfB64 = await page.evaluate(function () { return window.__downloads["application/pdf"]; });
    const pdfPath = "/tmp/redteam-assets-t2.pdf";
    fs.writeFileSync(pdfPath, Buffer.from(pdfB64, "base64"));
    const pdfText = execFileSync("python3", ["-c",
      "from pypdf import PdfReader\n" +
      "r=PdfReader(" + JSON.stringify(pdfPath) + ")\n" +
      "print('PAGES', len(r.pages))\n" +
      "print((r.pages[0].extract_text() or ''))\n" +
      "print('---ALL---')\n" +
      "print('\\n'.join((p.extract_text() or '') for p in r.pages))\n"
    ], { encoding: "utf8" });
    record("T2-PDF", pdfText.indexOf("ASSET BOUNDARIES: READ BEFORE TESTING") !== -1 &&
      pdfText.indexOf("IN-SCOPE LAYERS (TESTED)") !== -1 &&
      pdfText.indexOf("ASSET BOUNDARIES: READ BEFORE TESTING") < pdfText.indexOf("IN-SCOPE LAYERS (TESTED)") ? "PASS" : "FAIL",
      pdfText.slice(0, 240).replace(/\s+/g, " "));

    await page.click("#btn-download");
    await page.click("#btn-word");
    await page.waitForFunction(function () {
      return Object.keys(window.__downloads).some(function (k) { return k.indexOf("wordprocessingml") !== -1; });
    }, { timeout: 30000 });
    const docxB64 = await page.evaluate(function () {
      const key = Object.keys(window.__downloads).filter(function (k) { return k.indexOf("wordprocessingml") !== -1; })[0];
      return window.__downloads[key];
    });
    const docxPath = "/tmp/redteam-assets-t28.docx";
    fs.writeFileSync(docxPath, Buffer.from(docxB64, "base64"));
    const layout = "Letter paper, portrait, 1 inch margins, LibreOffice Writer (headless conversion to PDF), document default font and size";
    let soffice = "";
    ["soffice", "libreoffice"].forEach(function (bin) {
      try { execSync("command -v " + bin, { stdio: "ignore" }); soffice = bin; } catch (e) { /* skip */ }
    });
    if (!soffice) {
      record("T28", "FAIL", "Named layout " + layout + ". Reason: LibreOffice Writer is not installed, so the first printed Word page could not be checked. A missing first-page warning on the named Word layout must fail this test.");
    } else {
      execFileSync(soffice, ["--headless", "--convert-to", "pdf", "--outdir", "/tmp", docxPath], { timeout: 120000 });
      const wordPdf = "/tmp/redteam-assets-t28.pdf";
      const wordText = execFileSync("python3", ["-c",
        "from pypdf import PdfReader\n" +
        "r=PdfReader(" + JSON.stringify(wordPdf) + ")\n" +
        "print((r.pages[0].extract_text() or '') if r.pages else '')\n"
      ], { encoding: "utf8" });
      const onFirst = wordText.indexOf("ASSET BOUNDARIES: READ BEFORE TESTING") !== -1 &&
        (wordText.indexOf("WARNING") !== -1 || wordText.indexOf("safety-critical") !== -1 || wordText.indexOf("SAFETY-CRITICAL") !== -1);
      record("T28", onFirst ? "PASS" : "FAIL", "Named layout: " + layout + ". First page text has heading=" +
        (wordText.indexOf("ASSET BOUNDARIES: READ BEFORE TESTING") !== -1) + ". " + (onFirst ? "" : "Reason: callout heading or warning lines were not found on the first printed page."));
    }

    const axePath = "/tmp/axe-core/node_modules/axe-core/axe.min.js";
    if (!fs.existsSync(axePath)) {
      execSync("npm install --prefix /tmp/axe-core --no-save axe-core", { stdio: "pipe" });
    }
    await page.addScriptTag({ path: axePath });
    const axe0 = await page.evaluate(async function () {
      const res = await window.axe.run(document, { resultTypes: ["violations"] });
      return res.violations.map(function (v) { return v.id; });
    });
    record("UX-AXE-3", axe0.length === 0 ? "PASS" : "FAIL", axe0.join(","));

    for (const width of [320, 390]) {
      await page.setViewport({ width: width, height: 844 });
      const metrics = await page.evaluate(function () {
        const root = document.documentElement;
        return {
          client: root.clientWidth,
          scroll: root.scrollWidth,
          open: document.querySelector("#asset-boundaries").open
        };
      });
      record("UX-MOBILE-" + width, metrics.scroll <= metrics.client + 1 ? "PASS" : "FAIL", JSON.stringify(metrics));
    }
    await page.setViewport({ width: 1280, height: 900 });

    const longName = "X".repeat(200);
    await page.evaluate(function (name) {
      document.querySelector("#btn-add-asset").click();
    }, longName);
    await page.waitForSelector("#asset-rows input");
    const lastName = await page.evaluate(function (name) {
      const inputs = document.querySelectorAll("#asset-rows input.asset-row__name");
      const inp = inputs[inputs.length - 1];
      inp.value = name;
      inp.dispatchEvent(new Event("input", { bubbles: true }));
      return inp.value.length;
    }, longName);
    record("UX-WRAP-200", lastName === 200 ? "PASS" : "FAIL", String(lastName));

    const t26 = await page.evaluate(async function () {
      const details = document.querySelector("#asset-boundaries");
      details.open = false;
      const warn = document.querySelector("#asset-import-warning");
      const btn = document.querySelector("#btn-goto-asset-error") || document.querySelector(".asset-row .btn-link");
      return { hasLink: !!btn, collapsed: !details.open, warnVisible: warn ? !warn.hidden : true };
    });
    record("T26", t26.hasLink ? "PASS" : "FAIL", JSON.stringify(t26));

    const overflow = clone(donated);
    overflow.system = "Long metadata engagement ".repeat(40);
    overflow.org = "Org ".repeat(80);
    overflow.vendor = "Vendor ".repeat(80);
    overflow.testers = "Testers ".repeat(80);
    overflow.window = "Window ".repeat(80);
    overflow.assets = clone(ILLUSTRATIVE).concat(clone(ILLUSTRATIVE)).concat(clone(ILLUSTRATIVE));
    overflow.assets.forEach(function (a, i) { a.id = "AST-" + String(i + 1).padStart(2, "0"); a.name = a.name + " " + i; });
    const page2 = await browser.newPage();
    await page2.setViewport({ width: 1280, height: 900 });
    await loadState(page2, overflow);
    await page2.evaluate(function () {
      window.__pdf = "";
      const origCreate = URL.createObjectURL.bind(URL);
      URL.createObjectURL = function (blob) {
        if (blob && blob.type === "application/pdf") {
          blob.arrayBuffer().then(function (buf) {
            const bytes = new Uint8Array(buf);
            let binary = "";
            const chunk = 0x8000;
            for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
            window.__pdf = btoa(binary);
          });
        }
        return origCreate(blob);
      };
    });
    await page2.click("#btn-download");
    await page2.click("#btn-pdf");
    await page2.waitForFunction(function () { return window.__pdf; }, { timeout: 90000 });
    const overB64 = await page2.evaluate(function () { return window.__pdf; });
    const overPath = "/tmp/redteam-assets-t27.pdf";
    fs.writeFileSync(overPath, Buffer.from(overB64, "base64"));
    const t27 = execFileSync("python3", ["-c",
      "from pypdf import PdfReader\n" +
      "r=PdfReader(" + JSON.stringify(overPath) + ")\n" +
      "print('PAGES', len(r.pages))\n" +
      "print('P1', 'ASSET BOUNDARIES' in ((r.pages[0].extract_text() or '')))\n" +
      "print('P1W', 'WARNING' in ((r.pages[0].extract_text() or '').upper()))\n"
    ], { encoding: "utf8" });
    record("T27", t27.indexOf("P1 True") !== -1 ? "PASS" : "FAIL", t27.replace(/\s+/g, " "));

    const emptyPage = await browser.newPage();
    await emptyPage.setViewport({ width: 1280, height: 900 });
    await loadState(emptyPage, donated);
    const prompt = await emptyPage.evaluate(function () {
      const p = document.querySelector("#asset-scope-prompt");
      const d = document.querySelector("#asset-boundaries");
      return { shown: p && !p.hidden, open: d && d.open };
    });
    record("T11-UI", prompt.shown && !prompt.open ? "PASS" : "FAIL", JSON.stringify(prompt));

    await emptyPage.addScriptTag({ path: axePath });
    const axeEmpty = await emptyPage.evaluate(async function () {
      const res = await window.axe.run(document, { resultTypes: ["violations"] });
      return res.violations.map(function (v) { return v.id; });
    });
    record("UX-AXE-0", axeEmpty.length === 0 ? "PASS" : "FAIL", axeEmpty.join(","));

    const oneAsset = clone(donated);
    oneAsset.assets = [clone(ILLUSTRATIVE[0])];
    const onePage = await browser.newPage();
    await onePage.setViewport({ width: 1280, height: 900 });
    await loadState(onePage, oneAsset);
    await onePage.addScriptTag({ path: axePath });
    const axe1 = await onePage.evaluate(async function () {
      const res = await window.axe.run(document, { resultTypes: ["violations"] });
      return res.violations.map(function (v) { return v.id; });
    });
    record("UX-AXE-1", axe1.length === 0 ? "PASS" : "FAIL", axe1.join(","));
  } catch (e) {
    record("BROWSER", "FAIL", String(e && e.stack || e));
  } finally {
    await browser.close();
    await new Promise(function (resolve) { server.close(resolve); });
  }
}

browserSuite().then(function () {
  const table = results.map(function (row) {
    return row.id + "\t" + row.status + "\t" + row.evidence;
  }).join("\n");
  fs.writeFileSync("/tmp/redteam-assets-section7.tsv", table);
  const failed = results.filter(function (row) { return row.status === "FAIL"; });
  console.log("SUMMARY failed=" + failed.length + " total=" + results.length);
  process.exit(failed.length ? 1 : 0);
}).catch(function (err) {
  console.error(err);
  process.exit(1);
});
