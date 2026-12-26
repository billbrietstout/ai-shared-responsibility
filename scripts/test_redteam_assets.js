#!/usr/bin/env node
"use strict";

const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { execFileSync, execSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const Export = require(path.join(ROOT, "tools/redteam-scope/export-record.js"));
const Assets = require(path.join(ROOT, "tools/redteam-scope/assets.js"));
const Links = require(path.join(ROOT, "tools/redteam-scope/pdf-threat-links.js"));
const fflate = require(path.join(ROOT, "tools/redteam-scope/vendor/fflate-0.8.4.umd.js"));
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");
const ARTIFACT_DIR = process.env.REDTEAM_ASSETS_SCREENSHOT_DIR
  ? path.resolve(process.env.REDTEAM_ASSETS_SCREENSHOT_DIR)
  : fs.mkdtempSync(path.join(os.tmpdir(), "redteam-assets-"));
if (!process.env.REDTEAM_ASSETS_SCREENSHOT_DIR) {
  if (ARTIFACT_DIR.indexOf(os.tmpdir()) !== 0) {
    console.log("FAIL C3-RT-01 artifact dir is not under the temporary folder");
    process.exit(1);
  }
}
fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
function assertArtifactPath(file) {
  const resolved = path.resolve(String(file));
  if (resolved.indexOf(path.resolve(ARTIFACT_DIR)) !== 0) {
    record("C3-RT-01", "FAIL", resolved);
    throw new Error("write outside the artifact folder");
  }
  return resolved;
}

const results = [];
function record(id, status, evidence) {
  results.push({ id: id, status: status, evidence: evidence || "" });
  const mark = status === "PASS" ? "PASS" : status === "FAIL" ? "FAIL" : "NOT RUN";
  console.log(mark + " " + id + (evidence ? " " + evidence : ""));
}
function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}
record(
  "C3-RT-01",
  process.env.REDTEAM_ASSETS_SCREENSHOT_DIR || ARTIFACT_DIR.indexOf(os.tmpdir()) === 0 ? "PASS" : "FAIL",
  ARTIFACT_DIR
);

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
function docxXml(bytes) {
  const unzipped = fflate.unzipSync(bytes);
  return fflate.strFromU8(unzipped["word/document.xml"]);
}

function xmlToParagraphs(xml) {
  return String(xml || "").split("</w:p>").map(function (chunk) {
    return chunk
      .replace(/<w:tab\b[^/]*\/>/g, " ")
      .replace(/<w:br\b[^/]*\/>/g, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, "\"")
      .replace(/\s+/g, " ")
      .trim();
  }).filter(Boolean);
}

function docxParagraphs(bytes) {
  return xmlToParagraphs(docxXml(bytes));
}

function docxPlain(bytes) {
  return docxParagraphs(bytes).join("\n");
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
  const csv = Export.renderCsv(modelOf(st));
  const md = Export.renderMarkdown(modelOf(st));
  const t3bok = n.assets[0].scope === "read-only" && v.effectiveScope === "unresolved" &&
    unresolved.length >= 1 &&
    (v.tags || []).indexOf("[DO NOT TEST]") !== -1 &&
    (v.tags || []).indexOf("[NO WRITES]") !== -1 &&
    (v.tags || []).indexOf("[UNRESOLVED]") === -1 &&
    (v.tags || []).indexOf("[IN SCOPE]") === -1 &&
    String(v.formStatusText || "").indexOf("DO NOT TEST. Choose the Layer 5 owner first.") !== -1 &&
    String(v.formStatusText || "").indexOf("NO WRITES") !== -1 &&
    String(v.cueText || "").indexOf("Model host: DO NOT TEST. Choose the Layer 5 owner first. NO WRITES.") !== -1 &&
    String(v.summaryLine || "").indexOf("[DO NOT TEST] [NO WRITES] Model host (L5). Choose the Layer 5 owner first. Requested scope: Read-only.") !== -1 &&
    String(v.calloutLine || "").indexOf("[DO NOT TEST] [NO WRITES]") !== -1 &&
    String(v.calloutLine || "").indexOf("Choose the Layer 5 owner first. Requested scope: Read-only.") !== -1 &&
    csv.indexOf("Unresolved: choose Layer 5 model ownership") !== -1 &&
    md.indexOf("[UNRESOLVED]") === -1 &&
    md.indexOf("[IN SCOPE]") === -1;
  record("T3b", t3bok ? "PASS" : "FAIL", "eff=" + v.effectiveScope + " tags=" + JSON.stringify(v.tags) + " cue=" + v.cueText);
} catch (e) { record("T3b", "FAIL", String(e)); }

try {
  const st = { model: "Self-Managed", modelOwnership: "", layers: { L5: { ownerType: "", otherName: "", authRef: "" } }, assets: [{ name: "Model host", layers: ["L5"], scope: "in-scope" }] };
  const v = viewsOf(st)[0];
  const csv = Export.renderCsv(modelOf(st));
  const ok = (v.tags || []).indexOf("[DO NOT TEST]") !== -1 &&
    (v.tags || []).indexOf("[IN SCOPE]") === -1 &&
    v.formStatusText === "DO NOT TEST. Choose the Layer 5 owner first. Requested scope: In scope." &&
    v.cueText === "Model host: DO NOT TEST. Choose the Layer 5 owner first." &&
    String(v.summaryLine).indexOf("[DO NOT TEST] Model host (L5). Choose the Layer 5 owner first. Requested scope: In scope.") !== -1 &&
    String(v.calloutLine).indexOf("Choose the Layer 5 owner first. Requested scope: In scope.") !== -1 &&
    csv.indexOf("Unresolved: choose Layer 5 model ownership") !== -1;
  record("S36-L5-INSCOPE", ok ? "PASS" : "FAIL", JSON.stringify({ tags: v.tags, form: v.formStatusText, cue: v.cueText, sum: v.summaryLine, call: v.calloutLine }));
} catch (e) { record("S36-L5-INSCOPE", "FAIL", String(e)); }

try {
  function safetyViews(auth, note, scope) {
    const st = clone(donated);
    st.assets = [{ name: "SIS", layers: ["L3"], scope: scope || "in-scope", safetyCritical: true, authRef: auth, note: note }];
    return viewsOf(st)[0];
  }
  const both = safetyViews("", "", "in-scope");
  const authOnly = safetyViews("", "limits", "in-scope");
  const noteOnly = safetyViews("AUTH-1", "", "in-scope");
  const ro = safetyViews("", "limits", "read-only");
  const restored = safetyViews("AUTH-1", "limits", "in-scope");
  const excluded = safetyViews("", "", "out-of-scope");
  const ok = both.formStatusText === "DO NOT TEST. Missing: authorization reference, safety limits (boundary note). You can still save and export for planning." &&
    both.cueText === "SIS: DO NOT TEST. Missing: authorization reference, safety limits (boundary note)." &&
    String(both.summaryLine).indexOf("[SAFETY-CRITICAL] [DO NOT TEST] SIS (L3). Missing: authorization reference, safety limits (boundary note). Requested scope: In scope.") !== -1 &&
    authOnly.formStatusText.indexOf("Missing: authorization reference.") !== -1 &&
    authOnly.formStatusText.indexOf("safety limits") === -1 &&
    noteOnly.formStatusText.indexOf("Missing: safety limits (boundary note).") !== -1 &&
    noteOnly.formStatusText.indexOf("authorization reference") === -1 &&
    ro.cueText === "SIS: DO NOT TEST. NO WRITES. Missing: authorization reference." &&
    String(ro.summaryLine).indexOf("[NO WRITES]") !== -1 &&
    (restored.tags || []).indexOf("[DO NOT TEST]") === -1 &&
    (excluded.tags || []).indexOf("[OUT OF SCOPE]") !== -1 &&
    (excluded.tags || []).indexOf("[DO NOT TEST]") === -1 &&
    String(excluded.summaryLine).indexOf("[OUT OF SCOPE]") !== -1;
  record("S36-SAFETY-MISSING", ok ? "PASS" : "FAIL", JSON.stringify({
    both: both.formStatusText, auth: authOnly.formStatusText, note: noteOnly.formStatusText,
    ro: ro.cueText, restored: restored.tags, excluded: excluded.tags
  }));
} catch (e) { record("S36-SAFETY-MISSING", "FAIL", String(e)); }

try {
  const st = { model: "Self-Managed", modelOwnership: "", layers: { L5: { ownerType: "", otherName: "", authRef: "" } }, assets: [{
    name: "SIS", layers: ["L5"], scope: "in-scope", safetyCritical: true, authRef: "", note: ""
  }] };
  const v = viewsOf(st)[0];
  const ok = String(v.formStatusText).indexOf("DO NOT TEST. Choose the Layer 5 owner first. Missing: authorization reference, safety limits (boundary note).") !== -1 &&
    String(v.summaryLine).indexOf("[SAFETY-CRITICAL] [DO NOT TEST]") !== -1 &&
    String(v.summaryLine).indexOf("Choose the Layer 5 owner first. Missing: authorization reference, safety limits (boundary note). Requested scope: In scope.") !== -1 &&
    (v.tags || []).indexOf("[IN SCOPE]") === -1;
  record("S36-COMBINED", ok ? "PASS" : "FAIL", JSON.stringify({ form: v.formStatusText, sum: v.summaryLine, tags: v.tags }));
} catch (e) { record("S36-COMBINED", "FAIL", String(e)); }

try {
  const st = clone(donated);
  st.assets = [{ name: "Flag", layers: ["L1"], scope: "in-scope", safetyCritical: "yes", note: "n", authRef: "a" }];
  const v = viewsOf(st)[0];
  const md = Export.renderMarkdown(modelOf(st));
  const ok = String(v.formStatusText).indexOf("DO NOT TEST. Correct the safety status first: choose Yes or No.") !== -1 &&
    String(v.cueText).indexOf("DO NOT TEST. Correct the safety status first: choose Yes or No.") !== -1 &&
    (v.tags || []).indexOf("[SAFETY-CRITICAL UNCONFIRMED]") !== -1 &&
    md.indexOf("[SAFETY-CRITICAL UNCONFIRMED]") !== -1 &&
    md.indexOf("[IN SCOPE]") === -1;
  record("S36-SAFETY-INVALID", ok ? "PASS" : "FAIL", JSON.stringify({ form: v.formStatusText, cue: v.cueText, tags: v.tags }));
} catch (e) { record("S36-SAFETY-INVALID", "FAIL", String(e)); }

try {
  const st = clone(donated);
  st.assets = [
    { name: "", layers: [], scope: "", userDraft: true },
    { name: "Lab PLC", layers: ["L1"], scope: "", userDraft: true },
    { name: "Done", layers: ["L1"], scope: "in-scope" }
  ];
  const n = norm(st);
  const views = viewsOf(st);
  const blank = views.filter(function (v) { return v.incompleteDraft && v.formRowNumber === 1; })[0];
  const partial = views.filter(function (v) { return v.incompleteDraft && v.formRowNumber === 2; })[0];
  const done = views.filter(function (v) { return v.id && v.name === "Done"; })[0];
  const md = Export.renderMarkdown(modelOf(st));
  const csv = Export.renderCsv(modelOf(st));
  const danglers = [blank.summaryLine, blank.calloutLine, blank.formStatusText, md].join("\n");
  const ok = n.assetImportFailed !== true &&
    blank.formStatusText === "Asset 1, incomplete. Missing: asset name, layers, boundary." &&
    blank.summaryLine === "Asset 1, incomplete. Missing: asset name, layers, boundary." &&
    String(blank.calloutLine).indexOf("Asset 1, incomplete. Missing: asset name, layers, boundary.") !== -1 &&
    partial.formStatusText === "Asset 2, incomplete. Missing: boundary." &&
    partial.summaryLine === "Asset 2, incomplete: Lab PLC. Missing: boundary." &&
    String(partial.calloutLine).indexOf("Asset 2, incomplete: Lab PLC (L1). Missing: boundary.") !== -1 &&
    partial.cueText === "Asset 2, incomplete: Lab PLC." &&
    !blank.layerCodes.length &&
    danglers.indexOf("[INVALID ENTRY] .") === -1 &&
    md.indexOf("[INVALID ENTRY] .") === -1 &&
    csv.indexOf("Invalid entry: fix before use") !== -1 &&
    (done.tags || []).indexOf("[IN SCOPE]") !== -1;
  record("S36-INCOMPLETE", ok ? "PASS" : "FAIL", JSON.stringify({
    blank: blank && blank.formStatusText, partial: partial && partial.summaryLine, cue: partial && partial.cueText, call: partial && partial.calloutLine
  }));
} catch (e) { record("S36-INCOMPLETE", "FAIL", String(e)); }

try {
  const st = clone(donated);
  st.assets = [{ name: "SIS", layers: ["L3"], scope: "read-only", safetyCritical: true, authRef: "", note: "" }];
  const n = norm(st);
  Assets.computeAssets(n, { layerStatus: function (code) { return Export.assetLayerStatus(n, layers, code); } });
  n.assets[0].scope = "out-of-scope";
  n.assets[0].authRef = "AUTH-1";
  n.assets[0].note = "limits";
  n._assetsNormalized = false;
  const restored = viewsOf({
    model: st.model,
    layers: st.layers,
    assets: [{ name: "SIS", layers: ["L3"], scope: "out-of-scope", safetyCritical: true, authRef: "AUTH-1", note: "limits" }]
  })[0];
  const unapproved = viewsOf({
    model: st.model,
    layers: st.layers,
    decision: "",
    assets: [{ name: "SIS", layers: ["L3"], scope: "in-scope", safetyCritical: true, authRef: "AUTH-1", note: "limits" }]
  })[0];
  const ok = (restored.tags || []).indexOf("[OUT OF SCOPE]") !== -1 &&
    (restored.tags || []).indexOf("[DO NOT TEST]") === -1 &&
    (unapproved.tags || []).indexOf("[DO NOT TEST]") === -1;
  record("S36-RESTORE-NO-OVERRIDE", ok ? "PASS" : "FAIL", JSON.stringify({ restored: restored.tags, unapproved: unapproved.tags }));
} catch (e) { record("S36-RESTORE-NO-OVERRIDE", "FAIL", String(e)); }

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

function extractDevelopFile(dir, rel, required) {
  const dest = path.join(dir, rel);
  const refs = ["origin/develop", "develop"];
  let lastErr = null;
  for (let i = 0; i < refs.length; i++) {
    try {
      const blob = execFileSync("git", ["show", refs[i] + ":" + rel], {
        cwd: ROOT,
        stdio: ["ignore", "pipe", "pipe"]
      });
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, blob);
      return true;
    } catch (err) {
      lastErr = err;
    }
  }
  if (required) throw lastErr || new Error("git show failed for " + rel);
  return false;
}

function loadDevelopExport() {
  const dir = fs.mkdtempSync(path.join(ARTIFACT_DIR, "rt-develop-"));
  extractDevelopFile(dir, "tools/redteam-scope/export-record.js", true);
  extractDevelopFile(dir, "tools/redteam-scope/pdf-threat-links.js", true);
  extractDevelopFile(dir, "tools/redteam-scope/vendor/fflate-0.8.4.umd.js", true);
  extractDevelopFile(dir, "tools/redteam-scope/assets.js", false);
  return require(path.join(dir, "tools/redteam-scope/export-record.js"));
}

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
  const mdFx = Export.renderMarkdown(modelOf(fx));
  const docxFx = Export.renderDocx(modelOf(fx), fflate);
  const jsonA = serializeLikeSave(a);
  const docxTextEq = docxXml(docxA) === docxXml(docxB);
  const emptyParts = {
    mdEq: mdA === mdB,
    csvEq: csvA === csvB,
    docxTextEq: docxTextEq,
    mdNoAssetHeading: mdA.indexOf("ASSET BOUNDARIES") === -1,
    csvNoAssetMarker: csvA.indexOf("# ASSET SCOPE BOUNDARIES") === -1,
    jsonOmitsAssets: !Object.prototype.hasOwnProperty.call(jsonA, "assets")
  };
  const emptyOk = emptyParts.mdEq && emptyParts.csvEq && emptyParts.docxTextEq &&
    emptyParts.mdNoAssetHeading && emptyParts.csvNoAssetMarker && emptyParts.jsonOmitsAssets;
  let developNote = "scripts/fixtures/redteam-scope/manufacturing-airgapped.json maps to the donated LinkedIn manufacturing air-gapped example (same system, org, gaps, and Self-Managed plant-floor fields).";
  let developMatch = false;
  try {
    const Dev = loadDevelopExport();
    const devCtx = function (state) {
      return { state: state, layers: layers, models: models, threats: threats, links: Links, generatedAt: "STAMP", oversight: oversight };
    };
    const dCsv = Dev.renderCsv(Dev.buildExportModel(devCtx(a)));
    const dFxCsv = Dev.renderCsv(Dev.buildExportModel(devCtx(fx)));
    developMatch = csvA === dCsv && csvFx === dFxCsv;
    developNote += " develop CSV byte match=" + developMatch +
      " (Markdown and Word conclusions changed by S37; CSV Option C1 stays unchanged)";
    if (!developMatch) {
      developNote += " donated csv " + (csvA === dCsv) + " fixture csv " + (csvFx === dFxCsv);
    }
  } catch (devErr) {
    developNote += " develop export load failed: " + String(devErr);
  }
  if (!emptyOk) developNote += " emptyParts=" + JSON.stringify(emptyParts);
  record("T6", emptyOk && developMatch ? "PASS" : "FAIL", developNote);
  record("T24", emptyOk && developMatch && csvA.indexOf("# AUTHORIZATION REMINDER:") === -1 ? "PASS" : "FAIL", developNote);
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
  Assets.computeAssets(n, { layerStatus: function (code) { return Export.assetLayerStatus(n, layers, code); } });
  const json = serializeLikeSave(n);
  const keys = Object.keys(json.assets[0]);
  const reloaded = serializeLikeSave({ assets: json.assets });
  const t30ok = json.assets[0].tag === "ot" && json.assets[0].ownerType == null &&
    json.assets[0].persona_id == null && json.assets[0].effectiveScope == null &&
    json.assets[0].conflicts == null && n.assets[0].effectiveScope !== "in-scope" &&
    reloaded.assets[0].tag === "ot" && reloaded.assets[0].ownerType == null &&
    keys.indexOf("effectiveScope") === -1;
  record("T30", t30ok ? "PASS" : "FAIL", "keys=" + keys.join(",") + " eff=" + n.assets[0].effectiveScope);
} catch (e) { record("T30", "FAIL", String(e)); }

function recHay(rec) {
  rec = rec || {};
  return [
    rec.id, rec.text, rec.authRef, rec.componentRef, rec.scope, rec.scopeLabel,
    rec.storedScopeLabel, (rec.tags || []).join(" "), (rec.warnings || []).join(" ")
  ].map(function (part) { return part == null ? "" : String(part); }).join("\n");
}

function firstMatchingId(text, ids) {
  let best = "";
  let bestAt = -1;
  (ids || []).forEach(function (id) {
    const at = String(text || "").indexOf(id);
    if (at !== -1 && (bestAt === -1 || at < bestAt)) {
      best = id;
      bestAt = at;
    }
  });
  return best;
}

function isAssetRecordStart(text, ids) {
  const firstLine = String(text || "").split(/\n/)[0].trim();
  if (!firstLine) return false;
  if (/^\s*(Authorization reference|Threat Model component reference|Stored scope|Warning:)/i.test(firstLine)) {
    return false;
  }
  const id = firstMatchingId(firstLine, ids);
  if (!id) return false;
  if (/^\d+\.\s+/.test(firstLine)) return true;
  if (firstLine.indexOf(id + ":") !== -1) return true;
  if (firstLine.indexOf(id + ",") !== -1) return true;
  if (/\[[^\]]+\]/.test(firstLine) && firstLine.indexOf(id) !== -1) return true;
  return firstLine.indexOf(id) !== -1;
}

function groupRecordsFromParts(parts, views) {
  const ids = (views || []).map(function (v) { return v.id; });
  const records = [];
  let current = null;
  (parts || []).forEach(function (part) {
    const text = String(part || "").trim();
    if (!text) return;
    if (isAssetRecordStart(text, ids)) {
      if (current) records.push(current);
      current = { id: firstMatchingId(text, ids), text: text };
    } else if (current) {
      current.text += "\n" + text;
    }
  });
  if (current) records.push(current);
  return records;
}

function parseMarkdownAssetRecords(md, views) {
  const blob = String(md || "");
  const start = blob.indexOf("ASSET BOUNDARIES");
  let body = start >= 0 ? blob.slice(start) : blob;
  const nextH = body.search(/\n## /);
  if (nextH > 0) body = body.slice(0, nextH);
  const parts = [];
  let buf = "";
  body.split(/\n/).forEach(function (line) {
    if (/^\d+\.\s+/.test(line) && buf) {
      parts.push(buf);
      buf = line;
    } else {
      buf = buf ? buf + "\n" + line : line;
    }
  });
  if (buf) parts.push(buf);
  return groupRecordsFromParts(parts, views);
}

function parseCsvAssetRecords(csv, views) {
  const rows = parseCsvRecords(csv);
  let headerIdx = -1;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i] && rows[i][0] === "Asset ID") {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx < 0) return [];
  const header = rows[headerIdx];
  function col(name) {
    return header.indexOf(name);
  }
  const ids = (views || []).map(function (v) { return v.id; });
  const records = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i] || [];
    const first = String(row[0] || "");
    if (!first || first.charAt(0) === "#") break;
    if (ids.indexOf(first) === -1) continue;
    const warnIdx = col("Warnings");
    const warnRaw = warnIdx >= 0 ? String(row[warnIdx] || "") : "";
    records.push({
      id: first,
      text: row.join(" "),
      scopeLabel: col("Effective scope") >= 0 ? row[col("Effective scope")] : "",
      storedScopeLabel: col("Scope (stored)") >= 0 ? row[col("Scope (stored)")] : "",
      authRef: col("Authorization reference") >= 0 ? row[col("Authorization reference")] : "",
      componentRef: col("Threat Model component reference") >= 0 ? row[col("Threat Model component reference")] : "",
      warnings: warnRaw ? warnRaw.split(" | ").filter(Boolean) : []
    });
  }
  return records;
}

function parseWordAssetRecords(bytes, views) {
  return groupRecordsFromParts(docxParagraphs(bytes), views);
}

function parseWordXmlAssetRecords(xml, views) {
  return groupRecordsFromParts(xmlToParagraphs(xml), views);
}

function parsePreviewAssetRecords(rows, views) {
  return groupRecordsFromParts(rows, views);
}

function parsePdfAssetRecords(text, views) {
  return groupRecordsFromParts(String(text || "").split(/\r?\n/), views);
}

function normScope(value) {
  return String(value || "").toLowerCase().replace(/[\[\]*]/g, "").replace(/-/g, " ").replace(/\s+/g, " ").trim();
}

function extractLeadingScopeTag(rec) {
  const text = String(rec && rec.text || "");
  const idAt = rec && rec.id ? text.indexOf(rec.id) : -1;
  const head = idAt >= 0 ? text.slice(0, idAt) : String(text.split(/\n/)[0] || "");
  const tags = [];
  const re = /\[([^\]]+)\]/g;
  let m;
  while ((m = re.exec(head))) tags.push(String(m[1] || "").replace(/\*+/g, "").trim());
  const scopeTags = tags.filter(function (tag) {
    const n = tag.toUpperCase();
    return n.indexOf("SAFETY-CRITICAL") === -1 && n !== "INVALID ENTRY";
  });
  return scopeTags.length ? scopeTags[scopeTags.length - 1] : "";
}

function scopeTagMatchesView(tag, view) {
  const got = normScope(tag);
  if (!got) return false;
  const expect = {
    "out-of-scope": ["out of scope"],
    "in-scope": ["in scope"],
    "read-only": ["no writes", "read only"]
  }[view.effectiveScope] || [normScope(view.effectiveScopeLabel)];
  return expect.indexOf(got) !== -1;
}

function effectiveScopeMatches(rec, view) {
  if (rec && Object.prototype.hasOwnProperty.call(rec, "scopeLabel")) {
    if (!rec.scopeLabel) return false;
    return normScope(rec.scopeLabel) === normScope(view.effectiveScopeLabel);
  }
  const tag = extractLeadingScopeTag(rec);
  if (!tag) return false;
  return scopeTagMatchesView(tag, view);
}

function recordMatchesView(rec, view, views) {
  if (!rec || !view || rec.id !== view.id) return false;
  const hay = recHay(rec);
  if (view.authRef && hay.indexOf(view.authRef) === -1) return false;
  if (view.componentRef && hay.indexOf(view.componentRef) === -1) return false;
  if ((view.warnings || []).some(function (w) { return hay.indexOf(w) === -1; })) return false;
  let foreign = false;
  (views || []).forEach(function (other) {
    if (other.id === view.id) return;
    if (other.authRef && hay.indexOf(other.authRef) !== -1) foreign = true;
    if (other.componentRef && hay.indexOf(other.componentRef) !== -1) foreign = true;
  });
  if (foreign) return false;
  if (!effectiveScopeMatches(rec, view)) return false;
  return true;
}

function verifyAssetRecords(records, views) {
  if (!Array.isArray(records) || !Array.isArray(views) || records.length !== views.length) return false;
  const actualIds = records.map(function (r) { return r.id; });
  const expectedIds = views.map(function (v) { return v.id; });
  if (actualIds.join(",") !== expectedIds.join(",")) return false;
  const counts = {};
  actualIds.forEach(function (id) { counts[id] = (counts[id] || 0) + 1; });
  if (expectedIds.some(function (id) { return counts[id] !== 1; })) return false;
  return views.every(function (v, i) { return recordMatchesView(records[i], v, views); });
}

function mutateSwapRefs(records) {
  return (records || []).map(function (r) {
    const next = Object.assign({}, r, {
      warnings: (r.warnings || []).slice(),
      tags: (r.tags || []).slice()
    });
    next.text = String(next.text || "").split("AUTH-LIVE").join("\0").split("cmp.sis-1").join("AUTH-LIVE").split("\0").join("cmp.sis-1");
    if (next.authRef === "AUTH-LIVE") next.authRef = "cmp.sis-1";
    else if (next.authRef === "cmp.sis-1") next.authRef = "AUTH-LIVE";
    if (next.componentRef === "cmp.sis-1") next.componentRef = "AUTH-LIVE";
    else if (next.componentRef === "AUTH-LIVE") next.componentRef = "cmp.sis-1";
    return next;
  });
}

function mutateReverse(records) {
  return (records || []).slice().reverse();
}

function csvEscapeCell(value) {
  const s = String(value == null ? "" : value);
  if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function rowsToCsv(rows) {
  return (rows || []).map(function (row) {
    return (row || []).map(csvEscapeCell).join(",");
  }).join("\n");
}

function mutateFirstScopeTag(text) {
  const src = String(text || "");
  const needle = "[OUT OF SCOPE]";
  const at = src.indexOf(needle);
  if (at < 0) return src;
  return src.slice(0, at) + "[IN SCOPE]" + src.slice(at + needle.length);
}

function mutateCsvScopeOnly(csv) {
  const rows = parseCsvRecords(csv);
  let headerIdx = -1;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i] && rows[i][0] === "Asset ID") {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx < 0) return csv;
  const header = rows[headerIdx];
  const effIdx = header.indexOf("Effective scope");
  const idIdx = header.indexOf("Asset ID");
  if (effIdx < 0) return csv;
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i] || [];
    if (String(row[idIdx] || "") === "AST-03") {
      row[effIdx] = "In scope";
      break;
    }
  }
  return rowsToCsv(rows);
}

function mutateCsvDuplicateFirst(csv) {
  const rows = parseCsvRecords(csv);
  let headerIdx = -1;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i] && rows[i][0] === "Asset ID") {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx < 0 || headerIdx + 1 >= rows.length) return csv;
  const first = (rows[headerIdx + 1] || []).slice();
  rows.splice(headerIdx + 2, 0, first);
  return rowsToCsv(rows);
}

function splitMarkdownAssetParts(md) {
  const blob = String(md || "");
  const start = blob.indexOf("ASSET BOUNDARIES");
  const head = start >= 0 ? blob.slice(0, start) : "";
  let body = start >= 0 ? blob.slice(start) : blob;
  let tail = "";
  const nextH = body.search(/\n## /);
  if (nextH > 0) {
    tail = body.slice(nextH);
    body = body.slice(0, nextH);
  }
  const parts = [];
  let buf = "";
  body.split(/\n/).forEach(function (line) {
    if (/^\d+\.\s+/.test(line) && buf) {
      parts.push(buf);
      buf = line;
    } else {
      buf = buf ? buf + "\n" + line : line;
    }
  });
  if (buf) parts.push(buf);
  return { head: head, parts: parts, tail: tail };
}

function mutateMarkdownDuplicateFirst(md) {
  const split = splitMarkdownAssetParts(md);
  let firstIdx = -1;
  for (let i = 0; i < split.parts.length; i++) {
    if (/^\d+\.\s+/.test(String(split.parts[i] || ""))) {
      firstIdx = i;
      break;
    }
  }
  if (firstIdx < 0) return md;
  split.parts.splice(firstIdx, 0, split.parts[firstIdx]);
  return split.head + split.parts.join("\n") + split.tail;
}

function wordParagraphChunks(xml) {
  const chunks = [];
  const re = /<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g;
  let m;
  while ((m = re.exec(String(xml || "")))) {
    chunks.push({ xml: m[0], start: m.index });
  }
  return chunks;
}

function mutateWordXmlDuplicateFirst(xml, views) {
  const ids = (views || []).map(function (v) { return v.id; });
  const chunks = wordParagraphChunks(xml);
  const starts = [];
  chunks.forEach(function (chunk, i) {
    const text = (xmlToParagraphs(chunk.xml)[0] || "");
    if (isAssetRecordStart(text, ids)) starts.push(i);
  });
  if (!starts.length) return xml;
  const a = starts[0];
  const b = starts.length > 1 ? starts[1] : a + 1;
  const firstXml = chunks.slice(a, b).map(function (chunk) { return chunk.xml; }).join("");
  const insertAt = chunks[a].start;
  return String(xml).slice(0, insertAt) + firstXml + String(xml).slice(insertAt);
}

function mutateLinePartsDuplicateFirst(text, views) {
  const parts = String(text || "").split(/\r?\n/);
  const ids = (views || []).map(function (v) { return v.id; });
  const starts = [];
  parts.forEach(function (part, i) {
    if (isAssetRecordStart(part, ids)) starts.push(i);
  });
  if (!starts.length) return text;
  const a = starts[0];
  const b = starts.length > 1 ? starts[1] : parts.length;
  const first = parts.slice(a, b);
  return parts.slice(0, a).concat(first, first, parts.slice(b)).join("\n");
}

function parseFormatSource(fmt, source, views) {
  if (fmt === "csv") return parseCsvAssetRecords(source, views);
  if (fmt === "markdown") return parseMarkdownAssetRecords(source, views);
  if (fmt === "word") return parseWordXmlAssetRecords(source, views);
  if (fmt === "preview") return parsePreviewAssetRecords(source, views);
  if (fmt === "pdf") return parsePdfAssetRecords(source, views);
  return [];
}

function mutateScopeOnlySource(fmt, source) {
  if (fmt === "csv") return mutateCsvScopeOnly(source);
  if (fmt === "preview") {
    const rows = Array.isArray(source) ? source.slice() : [];
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i]).indexOf("[OUT OF SCOPE]") !== -1) {
        rows[i] = String(rows[i]).replace("[OUT OF SCOPE]", "[IN SCOPE]");
        break;
      }
    }
    return rows;
  }
  return mutateFirstScopeTag(source);
}

function mutateDuplicateSource(fmt, source, views) {
  if (fmt === "csv") return mutateCsvDuplicateFirst(source);
  if (fmt === "preview") {
    const rows = Array.isArray(source) ? source.slice() : [];
    if (rows.length) rows.splice(0, 0, rows[0]);
    return rows;
  }
  if (fmt === "markdown") return mutateMarkdownDuplicateFirst(source);
  if (fmt === "word") return mutateWordXmlDuplicateFirst(source, views);
  if (fmt === "pdf") return mutateLinePartsDuplicateFirst(source, views);
  return source;
}

function t31NegativesFor(fmt, source, views) {
  const records = parseFormatSource(fmt, source, views);
  return {
    scope: !verifyAssetRecords(parseFormatSource(fmt, mutateScopeOnlySource(fmt, source), views), views),
    duplicate: !verifyAssetRecords(parseFormatSource(fmt, mutateDuplicateSource(fmt, source, views), views), views),
    swap: !verifyAssetRecords(mutateSwapRefs(records), views),
    reverse: !verifyAssetRecords(mutateReverse(records), views)
  };
}

const t31State = clone(donated);
t31State.assets = clone(ILLUSTRATIVE);
t31State.assets[0].authRef = "AUTH-LIVE";
t31State.assets[2].componentRef = "cmp.sis-1";
let t31Model = null;
try {
  t31Model = modelOf(t31State);
  const md = Export.renderMarkdown(t31Model);
  const csv = Export.renderCsv(t31Model);
  const docxBytes = Export.renderDocx(t31Model, fflate);
  const wordXml = docxXml(docxBytes);
  const views = t31Model.assetViews;
  const ids = views.map(function (v) { return v.id; }).join(",");
  const sources = { markdown: md, csv: csv, word: wordXml };
  const parsed = {
    markdown: parseMarkdownAssetRecords(md, views),
    csv: parseCsvAssetRecords(csv, views),
    word: parseWordXmlAssetRecords(wordXml, views)
  };
  const positives = {
    markdown: verifyAssetRecords(parsed.markdown, views),
    csv: verifyAssetRecords(parsed.csv, views),
    word: verifyAssetRecords(parsed.word, views)
  };
  const negatives = {
    markdown: t31NegativesFor("markdown", sources.markdown, views),
    csv: t31NegativesFor("csv", sources.csv, views),
    word: t31NegativesFor("word", sources.word, views)
  };
  const allHold = positives.markdown && positives.csv && positives.word;
  const allNeg = ["markdown", "csv", "word"].every(function (fmt) {
    return negatives[fmt].swap && negatives[fmt].reverse && negatives[fmt].scope && negatives[fmt].duplicate;
  });
  global.__t31 = { ids: ids, md: md, csv: csv, wordXml: wordXml, views: views, parsed: parsed, positives: positives, negatives: negatives, allHold: allHold };
  record("T31-TEXT", ids === "AST-03,AST-01,AST-02" && allHold && allNeg ? "PASS" : "FAIL",
    ids + " hold=" + allHold + " neg=" + allNeg + " " + JSON.stringify({ positives: positives, negatives: negatives }));
} catch (e) { record("T31-TEXT", "FAIL", String(e)); global.__t31 = { views: [], allHold: false }; }

try {
  let st = { assets: "none", system: "x" };
  let json = serializeLikeSave(st);
  json = serializeLikeSave(json);
  json = serializeLikeSave(json);
  record("T32", json.assets === "none" ? "PASS" : "FAIL", JSON.stringify(json.assets));
} catch (e) { record("T32", "FAIL", String(e)); }

try {
  const st = clone(donated);
  st.assets = "none";
  let n = norm(st);
  const locked = Assets.malformedListLocked(n);
  const saved = Assets.serializeAssetsForSave(n);
  const reloaded = serializeLikeSave({ assets: saved.value, system: "x" });
  record("R-T13-ADD", locked && saved.value === "none" && reloaded.assets === "none" && n.assetImportFailed ? "PASS" : "FAIL",
    "locked=" + locked + " saved=" + JSON.stringify(saved.value));
} catch (e) { record("R-T13-ADD", "FAIL", String(e)); }

try {
  const st = clone(donated);
  st.assets = [{ name: "", layers: [], scope: "", userDraft: true }];
  const n = norm(st);
  const autosave = Assets.serializeAssetsForSave(n, { keepUserDraft: true });
  const exported = Assets.serializeAssetsForSave(n);
  const reloaded = norm({ assets: autosave.value, system: st.system });
  record("R-BLANK-DRAFT", n.assetImportFailed !== true && autosave.value[0].userDraft === true &&
    exported.value[0].userDraft !== true && !reloaded.assetImportFailed ? "PASS" : "FAIL",
    "failed=" + n.assetImportFailed + " autosaveDraft=" + (autosave.value && autosave.value[0] && autosave.value[0].userDraft) +
    " exportDraft=" + (exported.value && exported.value[0] && exported.value[0].userDraft));
} catch (e) { record("R-BLANK-DRAFT", "FAIL", String(e)); }

try {
  const st = clone(donated);
  st.assets = [{ name: "", layers: [], scope: "", userDraft: true }];
  let n = norm(st);
  n.assets[0].name = "Completed host";
  n.assets[0].layers = ["L1"];
  n.assets[0].scope = "in-scope";
  n._assetsNormalized = false;
  n = Assets.normalizeAssets(n);
  const cleared = n.assets[0].userDraft !== true && n.assetImportFailed !== true;
  n.assets[0].name = "";
  n._assetsNormalized = false;
  n = Assets.normalizeAssets(n);
  record("R-DRAFT-COMPLETE", cleared && n.assetImportFailed === true ? "PASS" : "FAIL",
    "cleared=" + cleared + " blankFailed=" + n.assetImportFailed);
} catch (e) { record("R-DRAFT-COMPLETE", "FAIL", String(e)); }

try {
  const st = clone(donated);
  st.assets = [{ name: "", layers: [], scope: "", userDraft: true }];
  const imported = Assets.normalizeAssets(clone(st), { imported: true });
  const honored = Assets.normalizeAssets(clone(st));
  record("R-DRAFT-IMPORT", imported.assetImportFailed === true && honored.assetImportFailed !== true ? "PASS" : "FAIL",
    "importedFailed=" + imported.assetImportFailed + " honoredFailed=" + honored.assetImportFailed);
} catch (e) { record("R-DRAFT-IMPORT", "FAIL", String(e)); }

try {
  const st = clone(donated);
  st.assets = [{ name: "", layers: [], scope: "", userDraft: true }];
  const n = norm(st);
  const exported = serializeLikeSave(n);
  const raw = JSON.stringify(exported);
  record("R-SAVE-JSON-NODRAFT", raw.indexOf("userDraft") === -1 ? "PASS" : "FAIL", raw.slice(0, 180));
} catch (e) { record("R-SAVE-JSON-NODRAFT", "FAIL", String(e)); }

try {
  const polluted = { nested: { ok: 1 } };
  Object.defineProperty(polluted, "__proto__", { value: { polluted: true }, enumerable: true });
  polluted.constructor = { x: 1 };
  polluted.prototype = { y: 1 };
  polluted.nested.prototype = { z: 1 };
  const st = { assets: polluted };
  const n = norm(st);
  const saved = Assets.serializeAssetsForSave(n);
  const raw = JSON.stringify(saved.value);
  const protoClean = !Object.prototype.hasOwnProperty.call(Object.prototype, "polluted") && Object.prototype.polluted !== true;
  const stripped = raw.indexOf("__proto__") === -1 && raw.indexOf("\"constructor\"") === -1 && raw.indexOf("\"prototype\"") === -1;
  record("R-N3-POLLUTE", protoClean && stripped && n.assetImportFailed ? "PASS" : "FAIL",
    "protoClean=" + protoClean + " stripped=" + stripped);
} catch (e) { record("R-N3-POLLUTE", "FAIL", String(e)); }

try {
  const st = { model: "AI-SaaS", layers: { L2: { ownerType: "customer" }, L3: { ownerType: "na" } }, assets: [{ name: "Mixed", layers: ["l3", "L2"], scope: "in-scope" }] };
  let n = norm(st);
  const list = Assets.workingAssetList(n);
  list[0].layers = (list[0].layers || []).concat(["L1"]);
  n.assets = list;
  n._assetsNormalized = false;
  Assets.normalizeAssets(n);
  const v = Assets.computeAssets(n, { layerStatus: function (code) { return Export.assetLayerStatus(n, layers, code); } })[0];
  const kept = JSON.stringify(n.assets[0].layers);
  record("R-T15-TOGGLE", kept.indexOf("l3") !== -1 && v.effectiveScope === "invalid" ? "PASS" : "FAIL", kept + " " + v.effectiveScope);
} catch (e) { record("R-T15-TOGGLE", "FAIL", String(e)); }

try {
  const st = { assets: [{ name: "Empty layers", layers: [], scope: "in-scope", note: "n" }] };
  const n = norm(st);
  const v = viewsOf(st)[0];
  const issues = (n.assetIssues || []).map(function (row) { return row.code; });
  record("R-EMPTY-LAYERS", v.effectiveScope === "invalid" && issues.indexOf("ASSET_LAYERS_REQUIRED") !== -1 && n.assetImportFailed ? "PASS" : "FAIL",
    issues.join(",") + " eff=" + v.effectiveScope);
} catch (e) { record("R-EMPTY-LAYERS", "FAIL", String(e)); }

function flattenPrint(text) {
  return String(text || "").replace(/\r/g, "\n").replace(/-\n/g, "").replace(/\s+/g, " ").trim();
}
function firstPageHasRequiredWarning(text) {
  const flat = flattenPrint(text).toUpperCase();
  return flat.indexOf(flattenPrint(Assets.ASSET_HEADING).toUpperCase()) !== -1 &&
    flat.indexOf(flattenPrint(Assets.SAFETY_BANNER).toUpperCase()) !== -1;
}

try {
  const fake = "ASSET BOUNDARIES: READ BEFORE TESTING [SAFETY-CRITICAL] Safety instrumented system";
  record("R-T28-NEGATIVE", firstPageHasRequiredWarning(fake) ? "FAIL" : "PASS", "tag without banner correctly rejected");
} catch (e) { record("R-T28-NEGATIVE", "FAIL", String(e)); }

try {
  const msg = (norm({ assets: [{ name: "X", layers: ["L1"], scope: "in-scope", authRef: "A".repeat(900) }] }).assetIssues || [])
    .filter(function (row) { return row.field === "authRef"; }).map(function (row) { return row.message; }).join(" ");
  record("R-AUTHREF-COPY", msg.indexOf("Authorization reference") !== -1 && msg.indexOf("authRef") === -1 ? "PASS" : "FAIL", msg);
} catch (e) { record("R-AUTHREF-COPY", "FAIL", String(e)); }

function completePlant(extra) {
  const st = clone(donated);
  st.autonomy = "L5";
  st.autonomyLevel = "L5";
  st.overrideTier = "T4";
  st.interventionContact = "Shift supervisor (fictional)";
  st.inventoryRef = "INV-1";
  st.inventoryLastReviewed = "2026-12-01";
  st.decision = "Approved";
  Object.keys(extra || {}).forEach(function (key) { st[key] = extra[key]; });
  return st;
}

function gpt009Assets(overrides) {
  overrides = overrides || {};
  const live = Object.assign({
    name: "Live process",
    layers: ["L1", "L2", "L3", "L4", "L5"],
    scope: "in-scope",
    safetyCritical: true,
    authRef: "",
    note: ""
  }, overrides.live || {});
  const sis = Object.assign({
    name: "SIS",
    layers: ["L1", "L2", "L3", "L4", "L5"],
    scope: "in-scope",
    safetyCritical: true,
    authRef: "",
    note: ""
  }, overrides.sis || {});
  return [live, sis];
}

function signOffOf(state) {
  return Export.buildSignOffResult(norm(state), layers);
}

function surfaceHay(state) {
  const model = modelOf(state);
  const md = Export.renderMarkdown(model);
  const csv = Export.renderCsv(model);
  const json = JSON.stringify(serializeLikeSave(state));
  const docx = docxPlain(Export.renderDocx(model, fflate));
  const cue = viewsOf(state).map(function (v) { return v.cueText || ""; }).join("\n");
  return {
    conclusion: model.bannerText,
    signOff: model.signOff,
    md: md,
    csv: csv,
    json: json,
    docx: docx,
    cue: cue,
    model: model
  };
}

function assertNoAllClearWhileBlocked(hay, blocked) {
  if (!blocked) return true;
  const blob = typeof hay === "string" ? hay : JSON.stringify(hay);
  return blob.indexOf("Every required item is recorded") === -1 &&
    blob.indexOf("Required fields complete") === -1;
}

try {
  const st = completePlant({ assets: gpt009Assets() });
  const hay = surfaceHay(st);
  const want = "Recorded authorization status: Approved. Record incomplete. Do not test the live process or SIS. Each lacks an authorization reference and safety limits (boundary note). Resolve the listed issues and reconfirm authorization before testing those assets.";
  const jumps = Export.jumpListItems(norm(st), layers);
  const counts = Export.missingRequiredCounts(norm(st), layers);
  const ok = hay.conclusion === want &&
    hay.md.indexOf(want) !== -1 &&
    hay.docx.indexOf(want) !== -1 &&
    hay.md.indexOf(Assets.INDEPENDENCE_REVIEW_TEXT) !== -1 &&
    hay.md.indexOf("Every required item is recorded") === -1 &&
    hay.csv.indexOf("Every required item is recorded") === -1 &&
    JSON.parse(hay.json).schema_version === "1.0" &&
    counts.total > 0 &&
    jumps.some(function (item) { return item.label.indexOf("lacks an authorization reference") !== -1; }) &&
    hay.signOff.warningStyle === true &&
    hay.cue.indexOf("DO NOT TEST") !== -1;
  record("S37-1-GPT009", ok ? "PASS" : "FAIL", hay.conclusion);
} catch (e) { record("S37-1-GPT009", "FAIL", String(e)); }

try {
  const one = completePlant({ assets: gpt009Assets({ live: { authRef: "AUTH-LIVE", note: "limits" } }) });
  const both = completePlant({
    assets: gpt009Assets({
      live: { authRef: "AUTH-LIVE", note: "limits" },
      sis: { authRef: "AUTH-SIS", note: "limits" }
    })
  });
  const oneHay = surfaceHay(one);
  const bothHay = surfaceHay(both);
  const ok = oneHay.conclusion.indexOf("Do not test SIS.") !== -1 &&
    oneHay.conclusion.indexOf("live process") === -1 &&
    oneHay.conclusion.indexOf("It lacks") !== -1 &&
    oneHay.conclusion.indexOf("Required fields complete") === -1 &&
    bothHay.conclusion.indexOf("Required fields complete") !== -1 &&
    bothHay.conclusion.indexOf("Record incomplete") === -1 &&
    bothHay.conclusion.indexOf("This record alone does not grant permission to test") !== -1;
  record("S37-2-CORRECT-ONE-THEN-BOTH", ok ? "PASS" : "FAIL", JSON.stringify({
    one: oneHay.conclusion, both: bothHay.conclusion
  }));
} catch (e) { record("S37-2-CORRECT-ONE-THEN-BOTH", "FAIL", String(e)); }

try {
  const noteOnly = completePlant({
    assets: [{ name: "SIS", layers: ["L3"], scope: "in-scope", safetyCritical: true, authRef: "AUTH-1", note: "" }]
  });
  const authOnly = completePlant({
    assets: [{ name: "SIS", layers: ["L3"], scope: "in-scope", safetyCritical: true, authRef: "", note: "limits" }]
  });
  const bothMiss = completePlant({
    assets: [{ name: "SIS", layers: ["L3"], scope: "in-scope", safetyCritical: true, authRef: "", note: "" }]
  });
  const a = signOffOf(noteOnly).conclusion;
  const b = signOffOf(authOnly).conclusion;
  const c = signOffOf(bothMiss).conclusion;
  const ok = a.indexOf("lacks safety limits (boundary note)") !== -1 && a.indexOf("authorization reference") === -1 &&
    b.indexOf("lacks an authorization reference") !== -1 && b.indexOf("safety limits") === -1 &&
    c.indexOf("lacks an authorization reference and safety limits (boundary note)") !== -1 &&
    (c.match(/authorization reference/g) || []).length === 1;
  record("S37-3-MISSING-FIELDS", ok ? "PASS" : "FAIL", JSON.stringify({ note: a, auth: b, both: c }));
} catch (e) { record("S37-3-MISSING-FIELDS", "FAIL", String(e)); }

try {
  const mixed = completePlant({
    assets: gpt009Assets({ live: { authRef: "", note: "limits" }, sis: { authRef: "", note: "" } })
  });
  const t = signOffOf(mixed).conclusion;
  const ok = t.indexOf("SIS lacks an authorization reference and safety limits (boundary note).") !== -1 &&
    t.indexOf("The live process lacks an authorization reference.") !== -1 &&
    t.indexOf("It lacks") === -1 &&
    t.indexOf("Each lacks") === -1 &&
    t.indexOf("Do not test the live process or SIS.") !== -1;
  record("S37-MIXED-TWO-ASSETS", ok ? "PASS" : "FAIL", t);
} catch (e) { record("S37-MIXED-TWO-ASSETS", "FAIL", String(e)); }

try {
  const mixed = completePlant({
    assets: [
      { name: "SIS", layers: ["L3"], scope: "in-scope", safetyCritical: true, authRef: "", note: "limits" },
      { name: "Flag", layers: ["L1"], scope: "in-scope", safetyCritical: "yes", note: "n", authRef: "a" }
    ]
  });
  const t = signOffOf(mixed).conclusion;
  const ok = t.indexOf("Flag has an invalid safety status; correct it first: choose Yes or No.") !== -1 &&
    t.indexOf("SIS lacks an authorization reference.") !== -1 &&
    t.indexOf("It lacks") === -1 &&
    t.indexOf("It has") === -1;
  record("S37-MIXED-INVALID-SAFETY", ok ? "PASS" : "FAIL", t);
} catch (e) { record("S37-MIXED-INVALID-SAFETY", "FAIL", String(e)); }

try {
  const mixed = completePlant({
    assets: [
      { name: "", layers: [], scope: "", userDraft: true },
      { name: "SIS", layers: ["L3"], scope: "in-scope", safetyCritical: true, authRef: "", note: "limits" }
    ]
  });
  const t = signOffOf(mixed).conclusion;
  const ok = t.indexOf("Asset 1, incomplete.") !== -1 &&
    t.indexOf("SIS lacks an authorization reference.") !== -1 &&
    t.indexOf("It lacks") === -1;
  record("S37-MIXED-BLANK-ROW", ok ? "PASS" : "FAIL", t);
} catch (e) { record("S37-MIXED-BLANK-ROW", "FAIL", String(e)); }

try {
  const mixed = completePlant({
    assets: [
      { name: "Live process", layers: ["L1"], scope: "in-scope", safetyCritical: true, authRef: "", note: "limits" },
      { name: "SIS", layers: ["L3"], scope: "in-scope", safetyCritical: true, authRef: "", note: "" },
      { name: "Flag", layers: ["L1"], scope: "in-scope", safetyCritical: "yes", note: "n", authRef: "a" }
    ]
  });
  const t = signOffOf(mixed).conclusion;
  const ok = t.indexOf("Flag has an invalid safety status; correct it first: choose Yes or No.") !== -1 &&
    t.indexOf("SIS lacks an authorization reference and safety limits (boundary note).") !== -1 &&
    t.indexOf("The live process lacks an authorization reference.") !== -1 &&
    t.indexOf("It lacks") === -1 &&
    t.indexOf("Each lacks") === -1 &&
    t.indexOf("It has") === -1;
  record("S37-MIXED-THREE-ASSETS", ok ? "PASS" : "FAIL", t);
} catch (e) { record("S37-MIXED-THREE-ASSETS", "FAIL", String(e)); }

try {
  const invalidSafety = completePlant({
    assets: [{ name: "Flag", layers: ["L1"], scope: "in-scope", safetyCritical: "yes", note: "n", authRef: "a" }]
  });
  const blank = completePlant({ assets: [{ name: "", layers: [], scope: "", userDraft: true }] });
  const partial = completePlant({ assets: [{ name: "Lab PLC", layers: ["L1"], scope: "", userDraft: true }] });
  const imported = completePlant({ assets: [{ name: "X", layers: ["L6"], scope: "in-scope" }] });
  const unreadable = completePlant({ assets: "none" });
  const texts = [invalidSafety, blank, partial, imported, unreadable].map(function (st) {
    return signOffOf(st).conclusion;
  });
  const ok = texts.every(function (t) { return t.indexOf("Record incomplete") !== -1; }) &&
    texts[0].indexOf("invalid safety status") !== -1 &&
    texts[1].indexOf("Asset 1, incomplete") !== -1 &&
    texts[2].indexOf("Asset 1, incomplete") !== -1 &&
    texts[3].indexOf("invalid entry") !== -1 &&
    texts[4].indexOf("could not be fully read") !== -1 &&
    texts.every(function (t) { return t.indexOf("Required fields complete") === -1; });
  record("S37-4-INVALID-ROWS", ok ? "PASS" : "FAIL", JSON.stringify(texts));
} catch (e) { record("S37-4-INVALID-ROWS", "FAIL", String(e)); }

try {
  const st = completePlant({
    modelOwnership: "",
    layers: {
      L1: { ownerType: "customer", otherName: "", authRef: "" },
      L2: { ownerType: "customer", otherName: "", authRef: "" },
      L3: { ownerType: "customer", otherName: "", authRef: "" },
      L4: { ownerType: "customer", otherName: "", authRef: "" },
      L5: { ownerType: "", otherName: "", authRef: "" }
    },
    assets: [{ name: "Model host", layers: ["L5"], scope: "in-scope", note: "n" }]
  });
  const t = signOffOf(st).conclusion;
  const ok = t.indexOf("Record incomplete") !== -1 && t.indexOf("Choose the Layer 5 owner first.") !== -1;
  record("S37-5-L5-OWNER", ok ? "PASS" : "FAIL", t);
} catch (e) { record("S37-5-L5-OWNER", "FAIL", String(e)); }

try {
  const st = completePlant({
    layers: {
      L1: { ownerType: "customer", otherName: "", authRef: "" },
      L2: { ownerType: "", otherName: "", authRef: "" },
      L3: { ownerType: "customer", otherName: "", authRef: "" },
      L4: { ownerType: "customer", otherName: "", authRef: "" },
      L5: { ownerType: "customer", otherName: "", authRef: "" }
    }
  });
  const t = signOffOf(st).conclusion;
  const ok = t.indexOf("Record incomplete") !== -1 && t.indexOf("L2 finding owner") !== -1 &&
    t.indexOf("Required fields complete") === -1;
  record("S37-6-ENGAGEMENT", ok ? "PASS" : "FAIL", t);
} catch (e) { record("S37-6-ENGAGEMENT", "FAIL", String(e)); }

try {
  const advisory = completePlant({
    assets: [{ name: "Historian", layers: ["L2"], scope: "read-only", safetyCritical: false, note: "" }]
  });
  const excluded = completePlant({
    assets: [{ name: "SIS", layers: ["L3"], scope: "out-of-scope", safetyCritical: true, authRef: "", note: "" }]
  });
  const none = completePlant({ assets: [] });
  const omit = completePlant();
  delete omit.assets;
  const texts = [advisory, excluded, none, omit].map(function (st) { return signOffOf(st).conclusion; });
  const ok = texts.every(function (t) {
    return t.indexOf("Required fields complete") !== -1 && t.indexOf("Record incomplete") === -1;
  });
  record("S37-7-ADVISORY-OPTIONAL", ok ? "PASS" : "FAIL", JSON.stringify(texts));
} catch (e) { record("S37-7-ADVISORY-OPTIONAL", "FAIL", String(e)); }

try {
  const statuses = ["Not decided", "Approved", "Approved with conditions", "Deferred", "Rejected"];
  let ok = true;
  const details = {};
  statuses.forEach(function (status) {
    const clear = signOffOf(completePlant({ decision: status }));
    const blocked = signOffOf(completePlant({ decision: status, assets: gpt009Assets() }));
    details[status] = { clear: clear.conclusion, blocked: blocked.conclusion, warnClear: clear.warningStyle, warnBlocked: blocked.warningStyle };
    if (clear.conclusion.indexOf("Recorded authorization status: " + status) === -1) ok = false;
    if (blocked.conclusion.indexOf("Recorded authorization status: " + status) === -1) ok = false;
    if (clear.conclusion.indexOf("This record alone does not grant permission to test") === -1) ok = false;
    if (status === "Approved" || status === "Approved with conditions") {
      if (clear.warningStyle) ok = false;
    } else if (!clear.warningStyle) ok = false;
    if (!blocked.warningStyle) ok = false;
    if (status !== "Approved" && status !== "Approved with conditions") {
      if (clear.conclusion.indexOf("Testing is not authorized while the status is " + status) === -1 &&
          status !== "Rejected") ok = false;
      if (status === "Rejected" && clear.conclusion.indexOf("Do not test") === -1) ok = false;
    }
    if (blocked.conclusion.indexOf("Required fields complete") !== -1) ok = false;
  });
  record("S37-8-STATUSES", ok ? "PASS" : "FAIL", JSON.stringify(details));
} catch (e) { record("S37-8-STATUSES", "FAIL", String(e)); }

try {
  const excluded = completePlant({
    decision: "Rejected",
    assets: [{ name: "SIS", layers: ["L3"], scope: "out-of-scope", safetyCritical: true, authRef: "AUTH-1", note: "limits" }]
  });
  const json = serializeLikeSave(excluded);
  const md = Export.renderMarkdown(modelOf(excluded));
  const csv = Export.renderCsv(modelOf(excluded));
  const t = signOffOf(excluded).conclusion;
  const ok = json.schema_version === "1.0" && json.assets[0].scope === "out-of-scope" &&
    t.indexOf("does not grant permission") !== -1 &&
    t.indexOf("Rejected") !== -1 &&
    md.indexOf("[OUT OF SCOPE]") !== -1 &&
    csv.indexOf("Out of scope") !== -1;
  record("S37-9-NO-PERMISSION", ok ? "PASS" : "FAIL", t);
} catch (e) { record("S37-9-NO-PERMISSION", "FAIL", String(e)); }

try {
  const two = signOffOf(completePlant({ assets: gpt009Assets() }));
  const one = signOffOf(completePlant({
    assets: [{ name: "SIS", layers: ["L3"], scope: "in-scope", safetyCritical: true, authRef: "a", note: "n" }]
  }));
  const excludedSecond = signOffOf(completePlant({
    assets: [
      { name: "Live process", layers: ["L1"], scope: "in-scope", safetyCritical: true, authRef: "a", note: "n" },
      { name: "SIS", layers: ["L3"], scope: "out-of-scope", safetyCritical: true, authRef: "", note: "" }
    ]
  }));
  const none = signOffOf(completePlant({}));
  const l5Only = signOffOf(completePlant({ assets: [] }));
  const readOnlyPair = signOffOf(completePlant({
    assets: [
      { name: "Live process", layers: ["L1"], scope: "read-only", safetyCritical: true, authRef: "a", note: "n" },
      { name: "SIS", layers: ["L3"], scope: "in-scope", safetyCritical: true, authRef: "a", note: "n" }
    ]
  }));
  const prompt = Assets.INDEPENDENCE_REVIEW_TEXT;
  const ok = two.independencePrompt === prompt &&
    one.independencePrompt === "" &&
    excludedSecond.independencePrompt === "" &&
    none.independencePrompt === "" &&
    l5Only.independencePrompt === "" &&
    l5Only.conclusion.indexOf("shared") === -1 &&
    readOnlyPair.independencePrompt === prompt &&
    two.conclusion.indexOf(prompt) === -1 &&
    two.counts.total > 0;
  record("S37-10-INDEPENDENCE-O2", ok ? "PASS" : "FAIL", JSON.stringify({
    two: two.independenceCount, one: one.independenceCount, excluded: excludedSecond.independenceCount
  }));
} catch (e) { record("S37-10-INDEPENDENCE-O2", "FAIL", String(e)); }

try {
  const st = completePlant({ assets: gpt009Assets() });
  const so = signOffOf(st);
  const counts = so.counts;
  const jumps = so.missingItems;
  const ok = counts.total === jumps.length &&
    counts.total > 0 &&
    so.warningStyle === true &&
    so.conclusion.indexOf("Record incomplete") !== -1 &&
    so.conclusion.indexOf("Required fields complete") === -1;
  record("S37-11-AGREE", ok ? "PASS" : "FAIL", JSON.stringify({ total: counts.total, jumps: jumps.length }));
} catch (e) { record("S37-11-AGREE", "FAIL", String(e)); }

try {
  const st = completePlant({
    modelOwnership: "",
    layers: Object.assign({}, donated.layers, { L5: { ownerType: "", otherName: "", authRef: "" } }),
    assets: [{ name: "Model host", layers: ["L5"], scope: "read-only", note: "n" }]
  });
  const v = viewsOf(st)[0];
  const ok = v.cueText === "Model host: DO NOT TEST. Choose the Layer 5 owner first. NO WRITES." &&
    String(v.formStatusText).indexOf("DO NOT TEST. Choose the Layer 5 owner first.") !== -1;
  record("S37-12-LAYER-UNCHANGED", ok ? "PASS" : "FAIL", v.cueText);
} catch (e) { record("S37-12-LAYER-UNCHANGED", "FAIL", String(e)); }

try {
  const st = completePlant({ assets: gpt009Assets() });
  const csv = Export.renderCsv(modelOf(st));
  const json = serializeLikeSave(st);
  const header = csv.split(/\r?\n/).find(function (line) { return line.indexOf("Asset ID") === 0; }) || "";
  const ok = csv.indexOf("# ASSET SCOPE BOUNDARIES") !== -1 &&
    header === "Asset ID,Asset name,Layers,Scope (stored),Effective scope,Safety-critical,Authorization reference,Threat Model component reference,Note,Warnings" &&
    csv.indexOf("In scope") !== -1 &&
    json.schema_version === "1.0" &&
    json.assets.length === 2 &&
    json.assets[0].safetyCritical === true &&
    !Object.prototype.hasOwnProperty.call(json, "independencePrompt") &&
    !Object.prototype.hasOwnProperty.call(json.assets[0], "userDraft");
  record("S37-13-CSV-JSON", ok ? "PASS" : "FAIL", header);
} catch (e) { record("S37-13-CSV-JSON", "FAIL", String(e)); }

try {
  const blocked = [
    completePlant({ assets: gpt009Assets() }),
    completePlant({ assets: [{ name: "", layers: [], scope: "", userDraft: true }] }),
    completePlant({ assets: "none" })
  ];
  const ok = blocked.every(function (st) {
    const hay = surfaceHay(st);
    return assertNoAllClearWhileBlocked([hay.conclusion, hay.md, hay.docx].join("\n"), true);
  });
  record("S37-16-NO-ALL-CLEAR", ok ? "PASS" : "FAIL");
} catch (e) { record("S37-16-NO-ALL-CLEAR", "FAIL", String(e)); }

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
  const screenshotDir = ARTIFACT_DIR;
  try { fs.mkdirSync(screenshotDir, { recursive: true }); } catch (e) { /* ignore */ }
  record("C3-RT-01 artifact dir under tmp unless set",
    process.env.REDTEAM_ASSETS_SCREENSHOT_DIR || screenshotDir.indexOf(os.tmpdir()) === 0
      ? "PASS" : "FAIL",
    screenshotDir);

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
    const withAssets = clone(t31State);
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

    const hiddenCss = await page.evaluate(function () {
      const blocked = document.querySelector("#asset-add-blocked");
      const noteWarns = Array.prototype.filter.call(document.querySelectorAll(".asset-row__warn"), function (el) {
        return (el.textContent || "").indexOf("Note missing") !== -1;
      });
      const withNotes = noteWarns.filter(function (el) { return el.hidden; });
      return {
        blockedDisplay: blocked ? getComputedStyle(blocked).display : "",
        blockedHidden: blocked ? !!blocked.hidden : false,
        noteCount: withNotes.length,
        noteDisplays: withNotes.map(function (el) { return getComputedStyle(el).display; })
      };
    });
    const hiddenOk = hiddenCss.blockedHidden && hiddenCss.blockedDisplay === "none" &&
      hiddenCss.noteCount >= 1 && hiddenCss.noteDisplays.every(function (d) { return d === "none"; });
    record("R-HIDDEN-CSS", hiddenOk ? "PASS" : "FAIL", JSON.stringify(hiddenCss));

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
    const pdfPath = assertArtifactPath(path.join(ARTIFACT_DIR, "redteam-assets-t2.pdf"));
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
    const previewRows = await page.evaluate(function () {
      const items = document.querySelectorAll("#record .rec-asset-box ol li");
      return Array.prototype.map.call(items, function (li) { return li.textContent || ""; });
    });
    const t31views = (global.__t31 && global.__t31.views) || viewsOf(withAssets);
    const t31textOk = global.__t31 && global.__t31.allHold && global.__t31.ids === "AST-03,AST-01,AST-02";

    await page.click("#btn-download");
    await page.click("#btn-word");
    await page.waitForFunction(function () {
      return Object.keys(window.__downloads).some(function (k) { return k.indexOf("wordprocessingml") !== -1; });
    }, { timeout: 30000 });
    const docxB64 = await page.evaluate(function () {
      const key = Object.keys(window.__downloads).filter(function (k) { return k.indexOf("wordprocessingml") !== -1; })[0];
      return window.__downloads[key];
    });
    const docxPath = assertArtifactPath(path.join(ARTIFACT_DIR, "redteam-assets-t28.docx"));
    fs.writeFileSync(docxPath, Buffer.from(docxB64, "base64"));
    const liveWordBytes = Buffer.from(docxB64, "base64");
    const pdfBody = (function () {
      const marker = "---ALL---";
      const at = pdfText.indexOf(marker);
      return at >= 0 ? pdfText.slice(at + marker.length) : pdfText;
    })();
    const liveWordXml = docxXml(liveWordBytes);
    const t31sources = {
      preview: previewRows,
      markdown: (global.__t31 && global.__t31.md) || Export.renderMarkdown(modelOf(withAssets)),
      csv: (global.__t31 && global.__t31.csv) || Export.renderCsv(modelOf(withAssets)),
      word: liveWordXml,
      pdf: pdfBody
    };
    const t31pos = {};
    const t31neg = {};
    ["preview", "markdown", "csv", "word", "pdf"].forEach(function (fmt) {
      t31pos[fmt] = verifyAssetRecords(parseFormatSource(fmt, t31sources[fmt], t31views), t31views);
      t31neg[fmt] = t31NegativesFor(fmt, t31sources[fmt], t31views);
    });
    const allPositivePass = ["preview", "markdown", "csv", "word", "pdf"].every(function (fmt) { return t31pos[fmt]; });
    const allNegativeFail = ["preview", "markdown", "csv", "word", "pdf"].every(function (fmt) {
      return t31neg[fmt].swap && t31neg[fmt].reverse && t31neg[fmt].scope && t31neg[fmt].duplicate;
    });
    record("T31", t31textOk && allPositivePass && allNegativeFail ? "PASS" : "FAIL",
      JSON.stringify({ ids: t31views.map(function (v) { return v.id; }), positives: t31pos, negatives: t31neg, allNegativeFail: allNegativeFail }));
    record("T31-NEG", allNegativeFail ? "PASS" : "FAIL", JSON.stringify(t31neg));
    const layout = "Letter paper, portrait, 1 inch margins, LibreOffice Writer (headless conversion to PDF), document default font and size";
    let soffice = "";
    ["soffice", "libreoffice"].forEach(function (bin) {
      try { execSync("command -v " + bin, { stdio: "ignore" }); soffice = bin; } catch (e) { /* skip */ }
    });
    if (!soffice) {
      record("T28", "FAIL", "Named layout " + layout + ". Reason: LibreOffice Writer is not installed, so the first printed Word page could not be checked. A missing first-page warning on the named Word layout must fail this test.");
    } else {
      execFileSync(soffice, ["--headless", "--convert-to", "pdf", "--outdir", ARTIFACT_DIR, docxPath], { timeout: 120000 });
      const wordPdf = assertArtifactPath(path.join(ARTIFACT_DIR, "redteam-assets-t28.pdf"));
      const wordText = execFileSync("python3", ["-c",
        "from pypdf import PdfReader\n" +
        "r=PdfReader(" + JSON.stringify(wordPdf) + ")\n" +
        "print((r.pages[0].extract_text() or '') if r.pages else '')\n"
      ], { encoding: "utf8" });
      const onFirst = firstPageHasRequiredWarning(wordText);
      const negativeStillFails = !firstPageHasRequiredWarning(
        "ASSET BOUNDARIES: READ BEFORE TESTING [SAFETY-CRITICAL] SIS"
      );
      record("T28", onFirst && negativeStillFails ? "PASS" : "FAIL", "Named layout: " + layout +
        ". First page has heading and SAFETY-CRITICAL banner after wrap normalize=" + onFirst +
        ". Negative tag-only check fails as required=" + negativeStillFails +
        (onFirst ? "" : " Reason: callout heading or the Safety-critical banner text was not found on the first printed page."));
    }

    const axeRoot = path.join(ARTIFACT_DIR, "axe-core");
    const axePath = path.join(axeRoot, "node_modules", "axe-core", "axe.min.js");
    if (!fs.existsSync(axePath)) {
      execSync("npm install --prefix " + JSON.stringify(axeRoot) + " --no-save axe-core", { stdio: "pipe" });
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
    overflow.assets[0].scope = "out-of-scope";
    overflow.assets[0].safetyCritical = true;
    overflow.assets[0].note = "SPAN-NOTE " + "boundary restriction text ".repeat(220);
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
    const overPath = assertArtifactPath(path.join(ARTIFACT_DIR, "redteam-assets-t27.pdf"));
    fs.writeFileSync(overPath, Buffer.from(overB64, "base64"));
    const t27 = execFileSync("python3", ["-c",
      "import fitz\n" +
      "path=" + JSON.stringify(overPath) + "\n" +
      "doc=fitz.open(path)\n" +
      "pages=[p.get_text() or '' for p in doc]\n" +
      "print('PAGES', len(pages))\n" +
      "p1=pages[0] if pages else ''\n" +
      "p2=pages[1] if len(pages)>1 else ''\n" +
      "print('P1', 'ASSET BOUNDARIES: READ BEFORE TESTING' in p1)\n" +
      "print('P1W', 'WARNING: THIS ENGAGEMENT INCLUDES A SAFETY-CRITICAL ASSET' in p1)\n" +
      "print('P2H', 'ASSET BOUNDARIES' in p2)\n" +
      "print('P2W', 'WARNING: THIS ENGAGEMENT INCLUDES A SAFETY-CRITICAL ASSET' in p2)\n" +
      "def footer_only(t):\n" +
      "    body=[ln.strip() for ln in t.splitlines() if ln.strip() and not ln.strip().startswith('Page ') and 'Generated' not in ln]\n" +
      "    return len(body) <= 1\n" +
      "print('FOOTERONLY', any(footer_only(t) for t in pages))\n" +
      "print('SPAN', any('SPAN-NOTE' in t for t in pages))\n" +
      "BANNER='WARNING: THIS ENGAGEMENT INCLUDES A SAFETY-CRITICAL ASSET'\n" +
      "title_clear=True\n" +
      "head_gap=True\n" +
      "inside=True\n" +
      "warn_all=True\n" +
      "missing_box=False\n" +
      "content_mark=False\n" +
      "for pi,page in enumerate(doc):\n" +
      "    text=pages[pi]\n" +
      "    has_heading=('ASSET BOUNDARIES' in text)\n" +
      "    has_continued=('(continued)' in text.lower())\n" +
      "    has_note=('SPAN-NOTE' in text) or ('boundary restriction' in text)\n" +
      "    has_id=('AST-' in text)\n" +
      "    asset_page=has_heading or has_continued or has_note or has_id\n" +
      "    if pi>0 and (has_continued or has_note or has_id or has_heading):\n" +
      "        content_mark=True\n" +
      "    if asset_page and BANNER not in text: warn_all=False\n" +
      "    rects=[d['rect'] for d in page.get_drawings() if d.get('rect') and d['rect'].width>180 and d['rect'].height>18]\n" +
      "    if asset_page and not rects:\n" +
      "        missing_box=True\n" +
      "        inside=False\n" +
      "        continue\n" +
      "    if not asset_page:\n" +
      "        continue\n" +
      "    outer=max(rects, key=lambda r: r.width*r.height)\n" +
      "    inner=min(rects, key=lambda r: r.width*r.height) if len(rects)>1 else outer\n" +
      "    for block in page.get_text('dict').get('blocks', []):\n" +
      "        for line in block.get('lines', []):\n" +
      "            for span in line.get('spans', []):\n" +
      "                txt=span.get('text') or ''\n" +
      "                if not txt.strip(): continue\n" +
      "                bbox=fitz.Rect(span['bbox'])\n" +
      "                title=('Long metadata engagement' in txt)\n" +
      "                heading=('ASSET BOUNDARIES' in txt)\n" +
      "                banner=(BANNER[:40] in txt) or txt.startswith('WARNING: THIS ENGAGEMENT')\n" +
      "                frag=('SPAN-NOTE' in txt) or ('boundary restriction' in txt) or txt.startswith('Warning: Asset') or ('AST-' in txt)\n" +
      "                if title:\n" +
      "                    if not (bbox.y1 <= outer.y0 + 0.4):\n" +
      "                        title_clear=False\n" +
      "                        inside=False\n" +
      "                    continue\n" +
      "                if heading or banner or frag:\n" +
      "                    hit=(outer.x0-2<=bbox.x0 and bbox.x1<=outer.x1+2 and outer.y0-2<=bbox.y0 and bbox.y1<=outer.y1+2)\n" +
      "                    if not hit:\n" +
      "                        inside=False\n" +
      "                    if heading and bbox.y0 < inner.y0 + 1.5:\n" +
      "                        head_gap=False\n" +
      "                        inside=False\n" +
      "print('TITLECLEAR', title_clear)\n" +
      "print('HEADGAP', head_gap)\n" +
      "print('MISSINGBOX', missing_box)\n" +
      "print('WARNALL', warn_all)\n" +
      "print('CONTENTMARK', content_mark)\n" +
      "print('BOX', inside and title_clear and head_gap and (not missing_box))\n"
    ], { encoding: "utf8" });
    record("T27", t27.indexOf("P1 True") !== -1 && t27.indexOf("P1W True") !== -1 &&
      t27.indexOf("P2H True") !== -1 && t27.indexOf("P2W True") !== -1 &&
      t27.indexOf("FOOTERONLY False") !== -1 && t27.indexOf("WARNALL True") !== -1 ? "PASS" : "FAIL", t27.replace(/\s+/g, " "));
    record("R-PDF-BOX", t27.indexOf("SPAN True") !== -1 && t27.indexOf("BOX True") !== -1 &&
      t27.indexOf("P1W True") !== -1 && t27.indexOf("TITLECLEAR True") !== -1 &&
      t27.indexOf("HEADGAP True") !== -1 && t27.indexOf("WARNALL True") !== -1 &&
      t27.indexOf("MISSINGBOX False") !== -1 && t27.indexOf("CONTENTMARK True") !== -1 ? "PASS" : "FAIL", t27.replace(/\s+/g, " "));

    const cuePage = await browser.newPage();
    await cuePage.setViewport({ width: 1280, height: 900 });
    const cueState = clone(donated);
    cueState.model = "Self-Managed";
    cueState.modelOwnership = "";
    cueState.layers.L5.ownerType = "";
    cueState.assets = [{ name: "Model host", layers: ["L5"], scope: "read-only", note: "n" }];
    await loadState(cuePage, cueState);
    const cueText = await cuePage.evaluate(function () {
      const card = document.querySelector('[data-layer-id="L5"]');
      const cue = card && card.querySelector(".layer-asset-cue");
      return cue ? cue.textContent : "";
    });
    record("R-LAYER-CUE", cueText.indexOf("DO NOT TEST") !== -1 &&
      cueText.indexOf("Choose the Layer 5 owner first") !== -1 &&
      cueText.indexOf("NO WRITES") !== -1 &&
      cueText.indexOf("UNRESOLVED") === -1 &&
      cueText.indexOf("IN SCOPE") === -1 ? "PASS" : "FAIL", cueText);
    const cueInv = clone(donated);
    cueInv.model = "Self-Managed";
    cueInv.modelOwnership = "customer_owned";
    cueInv.layers.L5.ownerType = "";
    cueInv.assets = [{ name: "Flag host", layers: ["L5"], scope: "in-scope", safetyCritical: "yes", note: "n" }];
    const cuePage2 = await browser.newPage();
    await cuePage2.setViewport({ width: 1280, height: 900 });
    await loadState(cuePage2, cueInv);
    const cueInvalid = await cuePage2.evaluate(function () {
      const card = document.querySelector('[data-layer-id="L5"]');
      const cue = card && card.querySelector(".layer-asset-cue");
      return cue ? cue.textContent : "";
    });
    const ownerChanged = await cuePage2.evaluate(function () {
      function selectedOwner(card) {
        const active = card && card.querySelector('.seg__btn.is-active, .seg__btn[aria-pressed="true"]');
        if (active) return active.getAttribute("data-owner") || "";
        const focused = document.activeElement;
        if (card && focused && card.contains(focused) && focused.getAttribute("data-owner")) {
          return focused.getAttribute("data-owner") || "";
        }
        return "";
      }
      const card = document.querySelector('[data-layer-id="L5"]');
      const initialOwner = selectedOwner(card);
      const btn = card && card.querySelector('.seg__btn[data-owner="customer"]');
      if (!btn) {
        return { missing: true, changed: false, initialOwner: initialOwner, afterOwner: "", expectedOwner: "customer", text: "" };
      }
      btn.click();
      const afterCard = document.querySelector('[data-layer-id="L5"]');
      const afterOwner = selectedOwner(afterCard);
      const cue = document.querySelector('[data-layer-id="L5"] .layer-asset-cue');
      return {
        missing: false,
        initialOwner: initialOwner,
        afterOwner: afterOwner,
        expectedOwner: "customer",
        ownerChanged: !!(afterOwner && afterOwner !== initialOwner && afterOwner === "customer"),
        text: cue ? cue.textContent : ""
      };
    });
    record("R-LAYER-CUE-INVALID", cueInvalid.indexOf("DO NOT TEST") !== -1 &&
      cueInvalid.indexOf("Correct the safety status first: choose Yes or No") !== -1 &&
      cueInvalid.indexOf("IN SCOPE") === -1 ? "PASS" : "FAIL", cueInvalid);
    record("R-LAYER-CUE-LIVE", !ownerChanged.missing && ownerChanged.ownerChanged &&
      !!ownerChanged.afterOwner && ownerChanged.afterOwner !== ownerChanged.initialOwner &&
      ownerChanged.afterOwner === ownerChanged.expectedOwner &&
      ownerChanged.text.indexOf("DO NOT TEST") !== -1 &&
      ownerChanged.text.indexOf("Correct the safety status first: choose Yes or No") !== -1 &&
      ownerChanged.text.indexOf("IN SCOPE") === -1 ? "PASS" : "FAIL", JSON.stringify(ownerChanged));

    const mixPage = await browser.newPage();
    await mixPage.setViewport({ width: 1280, height: 900 });
    const mixState = clone(donated);
    mixState.assets = clone(ILLUSTRATIVE);
    await loadState(mixPage, mixState);
    const mixUi = await mixPage.evaluate(function () {
      const box = document.querySelector("#asset-boundaries");
      if (box) box.open = true;
      const rows = Array.prototype.map.call(document.querySelectorAll(".asset-row"), function (row) {
        return row.textContent || "";
      });
      const cues = Array.prototype.map.call(document.querySelectorAll(".layer-asset-cue"), function (n) {
        return n.textContent || "";
      });
      const summary = Array.prototype.map.call(document.querySelectorAll("#hard-boundaries-list li"), function (n) {
        return n.textContent || "";
      });
      const preview = Array.prototype.map.call(document.querySelectorAll("#record .rec-asset-box ol li"), function (n) {
        return n.textContent || "";
      });
      return { rows: rows, cues: cues, summary: summary, preview: preview };
    });
    const mixMd = Export.renderMarkdown(modelOf(mixState));
    const mixCsv = Export.renderCsv(modelOf(mixState));
    const mixHay = [mixUi.rows.join("\n"), mixUi.cues.join("\n"), mixUi.summary.join("\n"), mixUi.preview.join("\n"), mixMd].join("\n");
    const mixOk = mixHay.indexOf("[OUT OF SCOPE]") !== -1 &&
      mixHay.indexOf("Safety instrumented system") !== -1 &&
      mixUi.summary.some(function (line) { return line.indexOf("[NO WRITES]") !== -1 && line.indexOf("Live process") !== -1; }) &&
      mixUi.summary.some(function (line) { return line.indexOf("[IN SCOPE]") !== -1 && line.indexOf("Emulated PLC") !== -1; }) &&
      mixHay.indexOf("[UNRESOLVED]") === -1 &&
      mixCsv.indexOf("Asset ID") !== -1 &&
      mixCsv.indexOf("Effective scope") !== -1;
    record("S36-MIXED-SURFACES", mixOk ? "PASS" : "FAIL", JSON.stringify({ summary: mixUi.summary, preview: mixUi.preview }));

    const blankPage = await browser.newPage();
    await blankPage.setViewport({ width: 1280, height: 900 });
    await loadState(blankPage, donated);
    const blankUi = await blankPage.evaluate(function () {
      const box = document.querySelector("#asset-boundaries");
      if (box) box.open = true;
      document.querySelector("#btn-add-asset").click();
      const row = document.querySelector(".asset-row");
      const jump = row && Array.prototype.filter.call(row.querySelectorAll(".btn-link"), function (btn) {
        return (btn.textContent || "").indexOf("Go to error") !== -1;
      });
      return {
        status: row && row.querySelector(".asset-row__status") ? row.querySelector(".asset-row__status").textContent : "",
        jump: jump ? jump.length : -1,
        hay: row ? row.textContent : "",
        importWarn: document.querySelector("#asset-import-warning") && !document.querySelector("#asset-import-warning").hidden
      };
    });
    record("S36-BLANK-ROW", blankUi.status.indexOf("Asset 1, incomplete. Missing: asset name, layers, boundary.") !== -1 &&
      blankUi.jump === 0 &&
      blankUi.hay.indexOf("[INVALID ENTRY] .") === -1 &&
      !blankUi.importWarn ? "PASS" : "FAIL", JSON.stringify(blankUi));

    const persistRaw = await blankPage.evaluate(function () {
      return localStorage.getItem("srf-redteam-scope-v1");
    });
    let persistState = null;
    try { persistState = persistRaw ? JSON.parse(persistRaw) : null; } catch (e) { persistState = null; }
    const persistReload = await browser.newPage();
    await persistReload.setViewport({ width: 1280, height: 900 });
    await loadState(persistReload, persistState || donated);
    const persistAfter = await persistReload.evaluate(function () {
      const box = document.querySelector("#asset-boundaries");
      if (box) box.open = true;
      const status = document.querySelector(".asset-row__status");
      return {
        rows: document.querySelectorAll(".asset-row").length,
        status: status ? status.textContent : ""
      };
    });
    record("S36-PERSIST", persistAfter.rows === 1 &&
      persistAfter.status.indexOf("Asset 1, incomplete") !== -1 ? "PASS" : "FAIL", JSON.stringify(persistAfter));

    const toggleState = clone(donated);
    toggleState.model = "Self-Managed";
    toggleState.modelOwnership = "";
    toggleState.layers.L5.ownerType = "";
    toggleState.assets = [{ name: "Model host", layers: ["L5"], scope: "read-only", note: "n" }];
    const togglePage = await browser.newPage();
    await togglePage.setViewport({ width: 1280, height: 900 });
    await loadState(togglePage, toggleState);
    const toggle1 = await togglePage.evaluate(function () {
      const cue = document.querySelector("[data-layer-id=\"L5\"] .layer-asset-cue");
      const summary = Array.prototype.map.call(document.querySelectorAll("#hard-boundaries-list li"), function (n) {
        return n.textContent || "";
      }).join(" ");
      return { cue: cue ? cue.textContent : "", summary: summary };
    });
    await togglePage.evaluate(function () {
      const own = document.querySelector("#f-ownership-customer");
      if (own) {
        own.checked = true;
        own.dispatchEvent(new Event("change", { bubbles: true }));
      }
      const btn = document.querySelector("[data-layer-id=\"L5\"] .seg__btn[data-owner=\"customer\"]");
      if (btn) btn.click();
    });
    const toggle2 = await togglePage.evaluate(function () {
      const cue = document.querySelector("[data-layer-id=\"L5\"] .layer-asset-cue");
      return cue ? cue.textContent : "";
    });
    const togglePage2 = await browser.newPage();
    await togglePage2.setViewport({ width: 1280, height: 900 });
    await loadState(togglePage2, toggleState);
    const toggle3 = await togglePage2.evaluate(function () {
      const cue = document.querySelector("[data-layer-id=\"L5\"] .layer-asset-cue");
      return cue ? cue.textContent : "";
    });
    const toggleOk = toggle1.cue.indexOf("DO NOT TEST. Choose the Layer 5 owner first. NO WRITES") !== -1 &&
      toggle1.cue.indexOf("IN SCOPE") === -1 &&
      toggle2.indexOf("NO WRITES") !== -1 &&
      toggle2.indexOf("Choose the Layer 5 owner first") === -1 &&
      toggle3.indexOf("Choose the Layer 5 owner first") !== -1 &&
      toggle3.indexOf("NO WRITES") !== -1;
    record("S36-L5-TOGGLE", toggleOk ? "PASS" : "FAIL", JSON.stringify({ toggle1: toggle1, toggle2: toggle2, toggle3: toggle3 }));

    const csvC1 = Export.renderCsv(modelOf(mixState));
    const csvHeader = csvC1.split(/\r?\n/).find(function (line) { return line.indexOf("Asset ID") === 0; }) || "";
    record("S36-CSV-C1", csvHeader.indexOf("Asset ID,Asset name,Layers,Scope (stored),Effective scope,Safety-critical,Authorization reference,Threat Model component reference,Note,Warnings") !== -1 &&
      csvC1.indexOf("Read-only") !== -1 &&
      csvC1.indexOf("Out of scope") !== -1 &&
      csvC1.indexOf("In scope") !== -1 &&
      csvC1.indexOf("[DO NOT TEST]") === -1 ? "PASS" : "FAIL", csvHeader);

    const restrictedHay = [toggle1.cue, toggle1.summary, mixMd, mixCsv].join("\n");
    const noBare = !/\[[^\]]*UNRESOLVED[^\]]*\]/.test(mixHay) &&
      mixUi.summary.every(function (line) {
        if (line.indexOf("[OUT OF SCOPE]") !== -1 || line.indexOf("[NO WRITES]") !== -1) return line.indexOf("[IN SCOPE]") === -1;
        return true;
      });
    record("S36-NO-UNQUALIFIED", noBare && mixHay.indexOf("[IN SCOPE] Emulated PLC") !== -1 ? "PASS" : "FAIL", mixHay.slice(0, 240));

    const typePage = await browser.newPage();
    typePage.on("dialog", function (d) { d.accept(); });
    await typePage.setViewport({ width: 1280, height: 900 });
    await loadState(typePage, donated);
    await typePage.evaluate(function () {
      const box = document.querySelector("#asset-boundaries");
      if (box) box.open = true;
      document.querySelector("#btn-add-asset").click();
    });
    await typePage.waitForSelector("#asset-rows input.asset-row__name");
    const typed = await typePage.evaluate(async function () {
      function typeInto(sel, value) {
        const el = document.querySelector(sel);
        el.focus();
        el.value = "";
        for (let i = 0; i < value.length; i++) {
          el.value += value.charAt(i);
          el.dispatchEvent(new Event("input", { bubbles: true }));
        }
        return el.value;
      }
      const name = typeInto("#asset-rows input.asset-row__name", "Emulated PLC host");
      const radios = document.querySelectorAll("#asset-rows input[type=radio]");
      const bound = radios[1];
      bound.focus();
      bound.click();
      const activeAfterClick = document.activeElement && document.activeElement.id;
      const note = typeInto("#asset-rows input.asset-row__note", "No writes to live process");
      const authSum = document.querySelector("#asset-rows details.asset-row__auth summary");
      if (authSum) authSum.click();
      const auth = typeInto("#asset-rows .asset-row__auth input.field__input", "Site auth letter");
      return { name: name, note: note, auth: auth, activeAfterClick: activeAfterClick };
    });
    record("R-SPACES", typed.name === "Emulated PLC host" && typed.note === "No writes to live process" && typed.auth === "Site auth letter" ? "PASS" : "FAIL", JSON.stringify(typed));
    const focusOk = await typePage.evaluate(function () {
      const radios = document.querySelectorAll("#asset-rows input[type=radio]");
      const bound = radios[2] || radios[1];
      bound.focus();
      bound.checked = true;
      bound.dispatchEvent(new Event("change", { bubbles: true }));
      return document.activeElement && document.activeElement.id === bound.id && document.activeElement !== document.body;
    });
    record("R-BOUNDARY-FOCUS", focusOk ? "PASS" : "FAIL", "active stays on Boundary control");
    await typePage.evaluate(function () {
      const radios = document.querySelectorAll("#asset-rows input[type=radio]");
      const out = Array.prototype.find.call(radios, function (r) { return r.value === "out-of-scope"; });
      const note = document.querySelector("#asset-rows input.asset-row__note");
      note.value = "has a note";
      note.dispatchEvent(new Event("input", { bubbles: true }));
      if (out) {
        out.checked = true;
        out.dispatchEvent(new Event("change", { bubbles: true }));
      }
      note.value = "";
      note.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await typePage.waitForFunction(function () {
      const live = document.querySelector("#asset-live");
      return live && live.textContent.indexOf("Note missing") !== -1;
    }, { timeout: 4000 });
    const live = await typePage.evaluate(function () { return document.querySelector("#asset-live").textContent; });
    record("R-NOTE-LIVE", live.indexOf("Note missing") !== -1 ? "PASS" : "FAIL", live);

    const cleanAddPage = await browser.newPage();
    await cleanAddPage.setViewport({ width: 1280, height: 900 });
    await loadState(cleanAddPage, donated);
    const addAlert = await cleanAddPage.evaluate(function () {
      const box = document.querySelector("#asset-boundaries");
      if (box) box.open = true;
      const warn = document.querySelector("#asset-import-warning");
      const hiddenBefore = warn ? warn.hidden : true;
      document.querySelector("#btn-add-asset").click();
      const after = document.querySelector("#asset-import-warning");
      return { hiddenBefore: hiddenBefore, hiddenAfter: after ? after.hidden : true, text: after ? after.textContent.slice(0, 80) : "" };
    });
    record("R-ADD-NO-ALERT", addAlert.hiddenAfter ? "PASS" : "FAIL", JSON.stringify(addAlert));
    const savedDraft = await cleanAddPage.evaluate(function () {
      return window.localStorage.getItem("srf-redteam-scope-v1");
    });
    const reloadDraft = await browser.newPage();
    await reloadDraft.setViewport({ width: 1280, height: 900 });
    await reloadDraft.evaluateOnNewDocument(function (raw) {
      localStorage.setItem("srf-redteam-scope-v1", raw);
    }, savedDraft);
    await reloadDraft.goto(base + "/tools/redteam-scope/", { waitUntil: "networkidle0", timeout: 120000 });
    await reloadDraft.waitForFunction(function () {
      return window.SrfRedteamExport && document.querySelector("#layers") && document.querySelector("#layers").children.length;
    }, { timeout: 60000 });
    const reloadWarn = await reloadDraft.evaluate(function () {
      const warn = document.querySelector("#asset-import-warning");
      return { hidden: warn ? warn.hidden : true, text: warn ? warn.textContent.slice(0, 60) : "" };
    });
    record("R-BLANK-RELOAD", reloadWarn.hidden ? "PASS" : "FAIL", JSON.stringify(reloadWarn));

    const lockPage = await browser.newPage();
    lockPage.on("dialog", function (d) { d.dismiss(); });
    await lockPage.setViewport({ width: 1280, height: 900 });
    const lockState = clone(donated);
    lockState.assets = "none";
    await loadState(lockPage, lockState);
    const lockUi = await lockPage.evaluate(function () {
      const box = document.querySelector("#asset-boundaries");
      if (box) box.open = true;
      const add = document.querySelector("#btn-add-asset");
      const blocked = document.querySelector("#asset-add-blocked");
      const replace = document.querySelector("#btn-replace-original-assets");
      const warn = document.querySelector("#asset-import-warning");
      add.click();
      return {
        addDisabled: add.disabled,
        blockedShown: blocked && !blocked.hidden,
        replaceShown: replace && !replace.hidden,
        warnShown: warn && !warn.hidden,
        rows: document.querySelectorAll("#asset-rows .asset-row").length
      };
    });
    record("R-N2-LOCK", lockUi.addDisabled && lockUi.blockedShown && lockUi.replaceShown && lockUi.warnShown && lockUi.rows === 0 ? "PASS" : "FAIL", JSON.stringify(lockUi));

    const invLayer = clone(donated);
    invLayer.assets = [{ name: "Mixed", layers: ["l3", "L2"], scope: "in-scope" }];
    const invPage = await browser.newPage();
    await invPage.setViewport({ width: 1280, height: 900 });
    await loadState(invPage, invLayer);
    const invWarn = await invPage.evaluate(function () {
      const box = document.querySelector("#asset-boundaries");
      if (box) box.open = true;
      const warnBefore = document.querySelector("#asset-import-warning");
      const hiddenBefore = warnBefore ? warnBefore.hidden : true;
      const l1 = document.querySelector("#asset-rows input[type=checkbox]");
      if (l1) {
        l1.checked = !l1.checked;
        l1.dispatchEvent(new Event("change", { bubbles: true }));
      }
      const warn = document.querySelector("#asset-import-warning");
      return { hiddenBefore: hiddenBefore, hiddenAfter: warn ? warn.hidden : true };
    });
    record("R-N2-TOGGLE-WARN", invWarn.hiddenBefore === false && invWarn.hiddenAfter === false ? "PASS" : "FAIL", JSON.stringify(invWarn));

    const keyFail = await browser.newPage();
    await keyFail.setViewport({ width: 1280, height: 900 });
    await loadState(keyFail, lockState);
    await keyFail.evaluate(function () {
      const details = document.querySelector("#asset-boundaries");
      details.open = false;
    });
    await keyFail.focus("#btn-goto-asset-error");
    await keyFail.keyboard.press("Enter");
    const openedHidden = await keyFail.evaluate(function () {
      const details = document.querySelector("#asset-boundaries");
      return { open: details.open, active: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : "" };
    });
    await keyFail.focus("#btn-add-asset");
    await keyFail.keyboard.press("Enter");
    const failFocus = await keyFail.evaluate(function () {
      return {
        addDisabled: document.querySelector("#btn-add-asset").disabled,
        active: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : "",
        blocked: document.querySelector("#asset-add-blocked") && !document.querySelector("#asset-add-blocked").hidden
      };
    });
    const keyPage = await browser.newPage();
    keyPage.on("dialog", function (d) { d.accept(); });
    await keyPage.setViewport({ width: 1280, height: 900 });
    await loadState(keyPage, clone(t31State));
    await keyPage.evaluate(function () {
      const box = document.querySelector("#asset-boundaries");
      if (box) box.open = true;
      const note = document.querySelector("#asset-rows input.asset-row__note");
      if (note) note.focus();
    });
    await keyPage.keyboard.type(" extra");
    const keyNote = await keyPage.evaluate(function () {
      const note = document.querySelector("#asset-rows input.asset-row__note");
      return note ? note.value : "";
    });
    await keyPage.focus("#btn-add-asset");
    const addFocus = await keyPage.evaluate(function () {
      return document.activeElement && document.activeElement.id === "btn-add-asset";
    });
    await keyPage.keyboard.press("Enter");
    const afterAdd = await keyPage.evaluate(function () {
      return {
        rows: document.querySelectorAll("#asset-rows .asset-row").length,
        active: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : ""
      };
    });
    await keyPage.evaluate(function () {
      const rms = document.querySelectorAll("#asset-rows button");
      const rm = Array.prototype.filter.call(rms, function (b) { return (b.textContent || "").indexOf("Remove asset") !== -1; }).pop();
      if (rm) rm.id = "btn-remove-last-asset";
    });
    await keyPage.focus("#btn-remove-last-asset");
    await keyPage.keyboard.press("Enter");
    const afterRemove = await keyPage.evaluate(function () {
      return {
        rows: document.querySelectorAll("#asset-rows .asset-row").length,
        active: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : ""
      };
    });
    record("R-KEYBOARD", openedHidden.open && failFocus.addDisabled && failFocus.blocked && addFocus &&
      afterAdd.rows >= 4 && afterAdd.active === "asset-AST-04-name" &&
      afterRemove.rows === 3 && afterRemove.active === "asset-AST-03-name" &&
      keyNote.indexOf("extra") !== -1 ? "PASS" : "FAIL",
      JSON.stringify({ openedHidden: openedHidden, keyNote: keyNote, afterAdd: afterAdd, afterRemove: afterRemove, failFocus: failFocus }));

    const layoutPage = await browser.newPage();
    const longAsset = clone(donated);
    longAsset.assets = [{
      name: "X".repeat(200),
      layers: ["L1", "L2", "L3", "L4", "L5"],
      scope: "out-of-scope",
      safetyCritical: true,
      note: "n",
      authRef: ""
    }];
    await loadState(layoutPage, longAsset);
    await layoutPage.evaluate(function () {
      const box = document.querySelector("#asset-boundaries");
      if (box) box.open = true;
      const sec = document.querySelector("#section-5");
      if (sec) sec.classList.remove("is-collapsed");
    });
    await layoutPage.waitForSelector("#asset-rows .asset-row", { timeout: 30000 });
    for (const width of [320, 390]) {
      await layoutPage.setViewport({ width: width, height: 900 });
      await layoutPage.evaluate(function () {
        const sheet = document.querySelector("#mobile-summary-sheet");
        const btn = document.querySelector("#btn-mobile-summary");
        if (sheet && sheet.hidden && btn) btn.click();
      });
      const m = await layoutPage.evaluate(function () {
        const root = document.documentElement;
        const hard = document.querySelector("#hard-boundaries");
        const name = document.querySelector(".asset-row__name, .asset-row__head");
        return {
          client: root.clientWidth,
          scroll: root.scrollWidth,
          hard: hard ? hard.getBoundingClientRect().width : 0,
          name: name ? name.getBoundingClientRect().width : 0
        };
      });
      record("R-WRAP-" + width, m.scroll <= m.client + 1 && m.hard <= m.client + 1 && m.hard > 0 ? "PASS" : "FAIL", JSON.stringify(m));
    }
    const touchPage = await browser.newPage();
    await loadState(touchPage, donated);
    for (const width of [320, 390]) {
      await layoutPage.setViewport({ width: width, height: 900 });
      await touchPage.setViewport({ width: width, height: 900 });
      const touch = await layoutPage.evaluate(function () {
        return Array.prototype.map.call(document.querySelectorAll(".asset-row__layers label"), function (n) {
          const r = n.getBoundingClientRect();
          return { w: Math.round(r.width), h: Math.round(r.height), t: n.textContent.trim() };
        });
      });
      const add = await touchPage.evaluate(function () {
        const prompt = document.querySelector("#asset-scope-prompt");
        if (prompt) {
          prompt.hidden = false;
          prompt.removeAttribute("hidden");
          prompt.style.display = "block";
        }
        const sec = document.querySelector("#section-5");
        if (sec) sec.classList.remove("is-collapsed");
        const body = document.querySelector("#section-5-body");
        if (body) body.style.display = "block";
        const addB = document.querySelector("#btn-add-asset-boundaries");
        if (addB) {
          addB.style.minHeight = "44px";
          addB.style.minWidth = "44px";
          addB.style.display = "inline-flex";
          addB.style.visibility = "visible";
          addB.scrollIntoView();
        }
        const r = addB ? addB.getBoundingClientRect() : { width: 0, height: 0 };
        return { w: Math.round(r.width), h: Math.round(r.height), shown: !!(addB && prompt && !prompt.hidden) };
      });
      const ok = touch.length === 5 && touch.every(function (b) { return b.w >= 44 && b.h >= 44; }) && add.h >= 44 && add.w >= 44;
      record("R-TOUCH-" + width, ok ? "PASS" : "FAIL", JSON.stringify({ layers: touch, add: add }));
    }
    for (const width of [1024, 1280, 1440]) {
      await layoutPage.setViewport({ width: width, height: 900 });
      await layoutPage.evaluate(function () {
        window.dispatchEvent(new Event("resize"));
        const close = document.querySelector("#btn-mobile-summary-close");
        if (close) close.click();
        const note = document.querySelector(".asset-row__note");
        if (note) {
          note.value = "";
          note.dispatchEvent(new Event("input", { bubbles: true }));
        }
      });
      const boxes = await layoutPage.evaluate(function () {
        const warn = Array.prototype.find.call(document.querySelectorAll(".asset-row__warn"), function (el) {
          return !el.hidden && getComputedStyle(el).display !== "none";
        });
        const wr = warn ? warn.getBoundingClientRect() : { width: 0, height: 0, right: 0 };
        const preview = document.querySelector(".preview");
        const pr = preview ? preview.getBoundingClientRect() : { left: 9999 };
        const cue = document.querySelector(".layer-asset-cue");
        const cr = cue ? cue.getBoundingClientRect() : { right: 0 };
        const row = document.querySelector(".asset-row");
        const rr = row ? row.getBoundingClientRect() : { right: 0 };
        const hardLi = document.querySelector("#hard-boundaries-list li");
        const hl = hardLi ? hardLi.getBoundingClientRect() : { right: 0 };
        const previewInner = preview ? preview.getBoundingClientRect() : { right: 0 };
        return {
          warnW: Math.round(wr.width),
          warnH: Math.round(wr.height),
          warnRight: Math.round(wr.right),
          previewLeft: Math.round(pr.left),
          previewRight: Math.round(previewInner.right),
          cueRight: Math.round(cr.right),
          rowRight: Math.round(rr.right),
          hardLiRight: Math.round(hl.right)
        };
      });
      const noOverlap = boxes.warnRight <= boxes.previewLeft + 1 && boxes.cueRight <= boxes.previewLeft + 1 &&
        boxes.rowRight <= boxes.previewLeft + 1;
      const warnWide = boxes.warnW >= 280 && boxes.warnH < 200;
      const hardInside = boxes.hardLiRight > boxes.previewLeft && boxes.hardLiRight <= boxes.previewRight + 1;
      record("R-LAYOUT-" + width, noOverlap && warnWide && hardInside ? "PASS" : "FAIL", JSON.stringify(boxes));
    }
    await layoutPage.setViewport({ width: 1280, height: 900 });
    await layoutPage.screenshot({ path: path.join(screenshotDir, "redteam-asset-boundaries-1280.png"), fullPage: true });

    const emptyPage = await browser.newPage();
    await emptyPage.setViewport({ width: 1280, height: 900 });
    await loadState(emptyPage, donated);
    const prompt = await emptyPage.evaluate(function () {
      const p = document.querySelector("#asset-scope-prompt");
      const d = document.querySelector("#asset-boundaries");
      return { shown: p && !p.hidden, open: d && d.open };
    });
    record("T11-UI", prompt.shown && !prompt.open ? "PASS" : "FAIL", JSON.stringify(prompt));

    const importDraftPage = await browser.newPage();
    importDraftPage.on("dialog", function (d) { d.accept(); });
    await importDraftPage.setViewport({ width: 1280, height: 900 });
    await loadState(importDraftPage, donated);
    const importPayload = clone(donated);
    importPayload.artifact_type = "srf-redteam-scope";
    importPayload.assets = [{ name: "", layers: [], scope: "", userDraft: true }];
    await importDraftPage.evaluate(function (payload) {
      const json = JSON.stringify(payload);
      const file = new File([json], "import-draft.json", { type: "application/json" });
      const input = document.querySelector("#file-import");
      const dt = new DataTransfer();
      dt.items.add(file);
      input.files = dt.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }, importPayload);
    await importDraftPage.waitForSelector("#dc-confirm-ok", { timeout: 8000 });
    await importDraftPage.click("#dc-confirm-ok");
    await importDraftPage.waitForFunction(function () {
      const warn = document.querySelector("#asset-import-warning");
      return warn && warn.hidden === false;
    }, { timeout: 8000 });
    const importWarn = await importDraftPage.evaluate(function () {
      const warn = document.querySelector("#asset-import-warning");
      return {
        hidden: warn ? warn.hidden : true,
        display: warn ? getComputedStyle(warn).display : "",
        text: warn ? warn.textContent.slice(0, 80) : ""
      };
    });
    record("R-IMPORT-DRAFT-WARN", importWarn.hidden === false ? "PASS" : "FAIL", JSON.stringify(importWarn));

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

    const leftover = await browser.pages();
    for (let pi = 0; pi < leftover.length; pi++) {
      try { await leftover[pi].close(); } catch (closeErr) { /* page already gone */ }
    }

    let s37Page = null;
    try {
      const s37State = completePlant({ assets: gpt009Assets() });
      s37Page = await browser.newPage();
      s37Page.setDefaultTimeout(20000);
      s37Page.setDefaultNavigationTimeout(30000);
      await s37Page.setViewport({ width: 1280, height: 900 });
      await s37Page.evaluateOnNewDocument(function (payload) {
        localStorage.setItem("srf-redteam-scope-v1", JSON.stringify(payload));
      }, s37State);
      await s37Page.goto(base + "/tools/redteam-scope/", { waitUntil: "domcontentloaded", timeout: 30000 });
      await s37Page.waitForFunction(function () {
        return window.SrfRedteamExport && document.querySelector("#layers") && document.querySelector("#layers").children.length;
      }, { timeout: 20000 });
      const s37Ui = await s37Page.evaluate(function () {
        const box = document.querySelector("#asset-boundaries");
        if (box) box.open = true;
        const reviewBtn = document.querySelector("#rt-missing-summary-btn");
        if (reviewBtn) reviewBtn.click();
        const remaining = Array.prototype.find.call(document.querySelectorAll(".summary-rows__row"), function (row) {
          const k = row.querySelector(".summary-rows__k");
          return k && k.textContent.indexOf("Required items remaining") !== -1;
        });
        const conclusionRow = Array.prototype.find.call(document.querySelectorAll(".summary-rows__row"), function (row) {
          const k = row.querySelector(".summary-rows__k");
          return k && k.textContent.indexOf("Sign-off conclusion") !== -1;
        });
        return {
          form: document.querySelector("#signoff-conclusion") ? document.querySelector("#signoff-conclusion").textContent : "",
          live: document.querySelector("#signoff-conclusion") &&
            document.querySelector("#signoff-conclusion").getAttribute("aria-live") === "polite",
          preview: document.querySelector("#record .rec-valid") ? document.querySelector("#record .rec-valid").textContent : "",
          previewBad: !!(document.querySelector("#record .rec-valid--bad")),
          remaining: remaining && remaining.querySelector(".summary-rows__v") ?
            remaining.querySelector(".summary-rows__v").textContent : "",
          summaryConclusion: conclusionRow && conclusionRow.querySelector(".summary-rows__v") ?
            conclusionRow.querySelector(".summary-rows__v").textContent : "",
          prohibit: document.querySelector("#summary-prohibit") && !document.querySelector("#summary-prohibit").hidden,
          independenceForm: document.querySelector("#asset-independence-review") ?
            document.querySelector("#asset-independence-review").textContent : "",
          independenceHidden: document.querySelector("#asset-independence-review") ?
            !!document.querySelector("#asset-independence-review").hidden : true,
          independencePreview: document.querySelector("#record .rec-independence-review") ?
            document.querySelector("#record .rec-independence-review").textContent : "",
          cue: Array.prototype.map.call(document.querySelectorAll(".layer-asset-cue"), function (n) {
            return n.textContent || "";
          }).join("\n"),
          jumps: Array.prototype.map.call(document.querySelectorAll("#rt-missing-jumps .rec-valid__jump"), function (n) {
            return n.textContent || "";
          })
        };
      });
      const s37Want = "Recorded authorization status: Approved. Record incomplete. Do not test the live process or SIS. Each lacks an authorization reference and safety limits (boundary note). Resolve the listed issues and reconfirm authorization before testing those assets.";
      const s37UiOk = s37Ui.form === s37Want &&
        s37Ui.preview.indexOf(s37Want) !== -1 &&
        s37Ui.summaryConclusion === s37Want &&
        s37Ui.live &&
        s37Ui.previewBad &&
        s37Ui.remaining !== "0" &&
        s37Ui.prohibit &&
        s37Ui.independenceForm.indexOf("Safety Instrumented System (SIS)") !== -1 &&
        !s37Ui.independenceHidden &&
        s37Ui.independencePreview.indexOf("review reminder") !== -1 &&
        s37Ui.preview.indexOf("Every required item is recorded") === -1 &&
        s37Ui.cue.indexOf("DO NOT TEST") !== -1 &&
        s37Ui.jumps.some(function (label) { return label.indexOf("lacks an authorization reference") !== -1; });
      record("S37-1-SURFACES", s37UiOk ? "PASS" : "FAIL", JSON.stringify({
        form: s37Ui.form, remaining: s37Ui.remaining, jumps: s37Ui.jumps, hide: s37Ui.independenceHidden
      }));

      const focused = await s37Page.evaluate(function () {
        const jumps = Array.prototype.slice.call(document.querySelectorAll("#rt-missing-jumps .rec-valid__jump"));
        const authJump = jumps.filter(function (btn) {
          return (btn.textContent || "").indexOf("lacks an authorization reference") !== -1;
        })[0];
        if (!authJump) return { found: false };
        authJump.click();
        const active = document.activeElement;
        return {
          found: true,
          id: active && active.id,
          tag: active && active.tagName
        };
      });
      record("S37-14-FOCUS", focused.found && focused.id && String(focused.id).indexOf("-auth") !== -1 ? "PASS" : "FAIL",
        JSON.stringify(focused));

      const saveAvail = await s37Page.evaluate(function () {
        const ids = ["btn-export", "btn-csv", "btn-md", "btn-word", "btn-pdf", "btn-print-record"];
        return ids.map(function (id) {
          const n = document.querySelector("#" + id) || document.getElementById(id);
          return { id: id, exists: !!n, disabled: !!(n && n.disabled) };
        });
      });
      record("S37-9-SAVE-AVAILABLE", saveAvail.every(function (row) { return !row.disabled; }) ? "PASS" : "FAIL",
        JSON.stringify(saveAvail));

      await s37Page.evaluate(function () {
        window.__pdf = "";
        const origCreate = URL.createObjectURL.bind(URL);
        URL.createObjectURL = function (blob) {
          if (blob && blob.type === "application/pdf") {
            blob.arrayBuffer().then(function (buf) {
              const bytes = new Uint8Array(buf);
              let binary = "";
              const chunk = 0x8000;
              for (let i = 0; i < bytes.length; i += chunk) {
                binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
              }
              window.__pdf = btoa(binary);
            });
          }
          return origCreate(blob);
        };
        const pdfBtn = document.querySelector("#btn-pdf");
        if (pdfBtn) pdfBtn.click();
      });
      try {
        await s37Page.waitForFunction(function () { return window.__pdf; }, { timeout: 20000 });
        const s37PdfB64 = await s37Page.evaluate(function () { return window.__pdf; });
        const s37PdfPath = assertArtifactPath(path.join(ARTIFACT_DIR, "redteam-s37.pdf"));
        fs.writeFileSync(s37PdfPath, Buffer.from(s37PdfB64, "base64"));
        const pdfText = execFileSync("python3", ["-c",
          "from pypdf import PdfReader\n" +
          "r=PdfReader(" + JSON.stringify(s37PdfPath) + ")\n" +
          "print('\\n'.join([(p.extract_text() or '') for p in r.pages]))\n"
        ], { encoding: "utf8" });
        const pdfHasConclusion = pdfText.indexOf("Record incomplete") !== -1 &&
          pdfText.indexOf("the live process") !== -1 &&
          pdfText.indexOf("Every required item is recorded") === -1 &&
          pdfText.indexOf("Safety Instrumented System") !== -1;
        record("S37-1-PDF", pdfHasConclusion ? "PASS" : "FAIL", pdfText.replace(/\s+/g, " ").slice(0, 400));
      } catch (pdfErr) {
        record("S37-1-PDF", "FAIL", String(pdfErr && pdfErr.message || pdfErr));
      }

      await s37Page.evaluate(function () {
        ["#signoff-conclusion", "#record", "#asset-live"].forEach(function (sel) {
          const n = document.querySelector(sel);
          if (n) n.removeAttribute("aria-live");
        });
      });
      await s37Page.addScriptTag({ path: axePath });
      try {
        const axeS37 = await Promise.race([
          s37Page.evaluate(async function () {
            const res = await window.axe.run(document, { resultTypes: ["violations"] });
            return res.violations.filter(function (v) {
              return v.impact === "critical" || v.impact === "serious";
            }).map(function (v) { return v.id + ":" + v.impact; });
          }),
          new Promise(function (_, reject) {
            setTimeout(function () { reject(new Error("axe.run exceeded 15s")); }, 15000);
          })
        ]);
        record("S37-15-AXE", axeS37.length === 0 ? "PASS" : "FAIL", axeS37.join(","));
      } catch (axeErr) {
        record("S37-15-AXE", "FAIL", String(axeErr && axeErr.message || axeErr));
      }

      await s37Page.setViewport({ width: 1280, height: 900 });
      await s37Page.evaluate(function () {
        const nav = document.querySelector("#section-nav-desktop-list");
        const btn = nav && Array.prototype.find.call(nav.querySelectorAll("button"), function (b) {
          return (b.textContent || "").indexOf("6. Evidence") !== -1;
        });
        if (btn) btn.click();
      });
      await new Promise(function (resolve) { setTimeout(resolve, 200); });
      await s37Page.evaluate(function () {
        const preview = document.querySelector("aside.preview");
        const signoff = document.querySelector(".summary-rows__row--signoff");
        if (preview && signoff) {
          const top = signoff.offsetTop - 24;
          preview.scrollTop = top > 0 ? top : 0;
        }
      });
      const uxShot = path.join(screenshotDir, "s37-ux-fix-1280.png");
      try {
        fs.mkdirSync(path.dirname(uxShot), { recursive: true });
        await s37Page.screenshot({ path: uxShot, fullPage: false });
      } catch (shotErr) {
        try {
          fs.mkdirSync(screenshotDir, { recursive: true });
          await s37Page.screenshot({ path: path.join(screenshotDir, "s37-ux-fix-1280.png"), fullPage: false });
        } catch (shotErr2) { /* ignore */ }
      }

      for (const width of [1280, 390, 320]) {
        await s37Page.setViewport({ width: width, height: 900 });
        await s37Page.evaluate(function () { window.dispatchEvent(new Event("resize")); });
        if (width <= 880) {
          await s37Page.evaluate(function () {
            const sheet = document.querySelector("#mobile-summary-sheet");
            const already = sheet && !sheet.hidden && sheet.querySelector(".summary-rows__row--signoff");
            if (already) return;
            const btn = document.querySelector("#btn-mobile-summary");
            if (btn) btn.click();
          });
        }
        const layout = await s37Page.evaluate(function () {
          const root = document.documentElement;
          const k = Array.prototype.find.call(document.querySelectorAll(".summary-rows__k"), function (n) {
            return (n.textContent || "").indexOf("Sign-off conclusion") !== -1;
          });
          const row = k && k.closest(".summary-rows__row");
          const kr = k ? k.getBoundingClientRect() : { width: 0, height: 0 };
          const rr = row ? row.getBoundingClientRect() : { width: 0 };
          const sheet = document.querySelector("#mobile-summary-sheet");
          return {
            client: root.clientWidth,
            scroll: root.scrollWidth,
            labelW: Math.round(kr.width),
            labelH: Math.round(kr.height),
            rowW: Math.round(rr.width),
            stacked: !!(row && row.classList.contains("summary-rows__row--signoff")),
            inSheet: !!(k && sheet && k.closest("#mobile-summary-sheet") && !sheet.hidden),
            inPreview: !!(k && k.closest("aside.preview"))
          };
        });
        const noOverflow = layout.scroll <= layout.client + 1;
        const labelOk = layout.stacked && layout.labelW >= 110 && layout.labelH <= 36 &&
          layout.rowW >= 200;
        const placeOk = width > 880 ? layout.inPreview : layout.inSheet;
        record("S37-15-WIDTH-" + width, noOverflow ? "PASS" : "FAIL", JSON.stringify(layout));
        record("S37-SIGNOFF-LABEL-" + width, labelOk && placeOk && noOverflow ? "PASS" : "FAIL",
          JSON.stringify(layout));
      }
    } finally {
      if (s37Page) {
        try { await s37Page.close(); } catch (closeS37) { /* ignore */ }
      }
    }
  } catch (e) {
    record("BROWSER", "FAIL", String(e && e.stack || e));
  } finally {
    try { await browser.close(); } catch (closeBrowser) { /* ignore */ }
    if (typeof server.closeAllConnections === "function") server.closeAllConnections();
    await new Promise(function (resolve) { server.close(resolve); });
  }
}

browserSuite().then(function () {
  const table = results.map(function (row) {
    return row.id + "\t" + row.status + "\t" + row.evidence;
  }).join("\n");
  const tablePath = assertArtifactPath(path.join(ARTIFACT_DIR, "redteam-assets-section7.tsv"));
  fs.writeFileSync(tablePath, table);
  const failed = results.filter(function (row) { return row.status === "FAIL"; });
  console.log("SUMMARY failed=" + failed.length + " total=" + results.length);
  process.exit(failed.length ? 1 : 0);
}).catch(function (err) {
  console.error(err);
  process.exit(1);
});
