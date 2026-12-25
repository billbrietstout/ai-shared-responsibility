#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");
const ARTIFACT_DIR = process.env.S42_SCREENSHOT_DIR
  ? path.resolve(process.env.S42_SCREENSHOT_DIR)
  : path.join(os.tmpdir(), "s42-phase2");
const DC = require("../shared/deployment-context.js");

let failed = 0;
const seen = {};
function check(name, cond, detail) {
  seen[name] = true;
  if (cond) console.log("PASS " + name);
  else {
    failed += 1;
    console.log("FAIL " + name + (detail ? " " + String(detail).slice(0, 400) : ""));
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

function clone(v) { return JSON.parse(JSON.stringify(v)); }

function writeJson(dir, name, value) {
  const file = path.join(dir, name);
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
  return file;
}

function writeRaw(dir, name, text) {
  const file = path.join(dir, name);
  fs.writeFileSync(file, text);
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
  const bytes = Buffer.byteLength(text);
  return DC.parseEnvelope(text, { byteSize: bytes, destinationTool: dest || "srf-decision-record" });
}

function deepNest(levels) {
  let node = { leaf: true };
  for (let i = 0; i < levels; i += 1) node = { wrap: node };
  return node;
}

function memoryStorage() {
  const map = {};
  return {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null; },
    setItem: function (k, v) { map[k] = String(v); },
    removeItem: function (k) { delete map[k]; },
    _map: map
  };
}

function unitTests() {
  check("MAL-01 adapter rejects broken JSON", !parseText("{not json").ok);
  check("MAL-02 adapter rejects null root", !parseText("null").ok);
  ["[]", "\"text\"", "42", "true"].forEach(function (raw, i) {
    check("MAL-03 adapter rejects non-object root " + (i + 1), !parseText(raw).ok);
  });

  const deep = deepNest(2000);
  const deepStats = DC.measureTree(deep);
  check("MAL-05 adapter depth 2000 exceeds cap 8", deepStats.depth > DC.MAX_DEPTH);
  check("MAL-05 adapter rejects deep nest", !DC.parseEnvelope(JSON.stringify(deep), {
    byteSize: Buffer.byteLength(JSON.stringify(deep)),
    destinationTool: "srf-decision-record"
  }).ok);

  const oversize = parseText(validEnvelope(), "srf-decision-record");
  check("MAL-06 valid envelope parses under caps", oversize.ok, oversize.error);
  const big = DC.parseEnvelope("{\"a\":1}", { byteSize: 65537, destinationTool: "srf-decision-record" });
  check("MAL-06 rejects over 65536 bytes before parse", !big.ok && /65,536/.test(big.error));
  const longStr = validEnvelope();
  longStr.confirmed_facts.system = "x".repeat(513);
  check("MAL-06 rejects string over 512", !parseText(longStr).ok);
  const longArr = validEnvelope();
  longArr.identity.active_overlays = Array(33).fill("overlay");
  check("MAL-06 rejects array over 32", !parseText(longArr).ok);
  const dup = "{\"artifact_type\":\"srf-deployment-context\",\"artifact_type\":\"x\"}";
  check("MAL-06 rejects duplicate keys", !DC.parseEnvelope(dup, { byteSize: dup.length }).ok);

  const protoTop = "{\n  \"__proto__\": {\"polluted\": true},\n  \"artifact_type\": \"srf-deployment-context\"\n}";
  check("MAL-07 adapter rejects top-level proto key", !DC.parseEnvelope(protoTop, { byteSize: protoTop.length }).ok);
  const protoNest = JSON.stringify(validEnvelope()).replace(
    "\"confirmed_facts\":{",
    "\"confirmed_facts\":{\"constructor\":{\"p\":1},"
  );
  check("MAL-08 adapter rejects nested constructor key", !DC.parseEnvelope(protoNest, { byteSize: protoNest.length }).ok);

  check("TYP-08 adapter rejects native ADR", !parseText({
    artifact_type: "srf-decision-record",
    schema_version: "1.0",
    system: "Northwind Order to Cash (O2C)",
    decision: "Approved",
    approver: "Alex Rivera"
  }).ok);
  const mixed = validEnvelope();
  mixed.testers = "Example Red Team LLC";
  check("TYP-08 adapter rejects mixed native markers", !parseText(mixed).ok);
  const otherTarget = validEnvelope({ target_tool: "srf-redteam-scope" });
  check("TYP-09 adapter rejects other target_tool", !parseText(otherTarget, "srf-decision-record").ok);
  check("TYP-09 matching target_tool accepted", parseText(validEnvelope({ target_tool: "srf-decision-record" }), "srf-decision-record").ok);

  const protoNames = ["toString", "constructor", "valueOf", "__proto__"];
  protoNames.forEach(function (name) {
    const m = validEnvelope();
    m.confirmed_facts.model = name;
    check("B2 model " + name + " rejected", !parseText(m).ok);
    const v = validEnvelope();
    v.confirmed_facts.vertical = name;
    check("B2 vertical " + name + " rejected", !parseText(v).ok);
    const a = validEnvelope();
    a.confirmed_facts.autonomy = name;
    check("B2 autonomy " + name + " rejected", !parseText(a).ok);
    const o = validEnvelope();
    o.confirmed_facts.override = name;
    check("B2 override " + name + " rejected", !parseText(o).ok);
    const om = validEnvelope();
    om.omitted_fields = [name];
    check("B2 omitted_fields " + name + " rejected", !parseText(om).ok);
  });
  const arrModel = validEnvelope();
  arrModel.confirmed_facts.model = ["IaaS"];
  check("B2 model array IaaS rejected", !parseText(arrModel).ok);
  const arrVert = validEnvelope();
  arrVert.confirmed_facts.vertical = ["finance"];
  check("B2 vertical array rejected", !parseText(arrVert).ok);
  const arrAuto = validEnvelope();
  arrAuto.confirmed_facts.autonomy = ["L2"];
  check("B2 autonomy array rejected", !parseText(arrAuto).ok);
  const arrOver = validEnvelope();
  arrOver.confirmed_facts.override = ["T1"];
  check("B2 override array rejected", !parseText(arrOver).ok);
  const arrOmit = validEnvelope();
  arrOmit.omitted_fields = [["org"]];
  check("B2 omitted nested array rejected", !parseText(arrOmit).ok);
  const extraToString = "{\"toString\":\"nope\",\"artifact_type\":\"srf-deployment-context\",\"schema_version\":\"1.1\",\"identity\":{\"local_namespace\":\"local:x1\",\"context_id\":\"ctx-abcdefgh\",\"context_revision\":1,\"deployment_boundary\":\"B\",\"created_at\":\"2026-12-22T10:00:00Z\",\"as_of\":\"2026-12-22\"},\"source\":{\"source_artifact_type\":\"srf-decision-record\",\"source_schema_version\":\"1.1\",\"source_local_ref\":\"ADR-1\",\"exported_by_user_confirmed\":true},\"vocabularies\":{\"matrix_version\":\"1.1\",\"oversight_levels_version\":\"1.1\"},\"confirmed_facts\":{\"model\":\"AI-SaaS\"}}";
  check("B2 extra toString key rejected", !DC.parseEnvelope(extraToString, { byteSize: extraToString.length }).ok);
  check("B2 allowedValue rejects toString", !DC.allowedValue({ "AI-SaaS": true }, "toString"));
  check("B2 allowedValue accepts IaaS string", DC.allowedValue({ IaaS: true }, "IaaS"));

  check("VER-01 schema_version 9.9 rejected", !parseText(validEnvelope({ schema_version: "9.9" })).ok);
  const missingVer = validEnvelope();
  delete missingVer.schema_version;
  check("VER-02 missing schema_version rejected", !parseText(missingVer).ok);
  check("VER-01 numeric 1 rejected", !parseText(validEnvelope({ schema_version: 1 })).ok);

  const approved = validEnvelope();
  approved.decision = "Approved";
  approved.approver = "Alex Rivera";
  check("APR-01 forbidden decision key rejected", !parseText(approved).ok);
  const factory = DC.cleanAdrRecord({ system: "Fictional Invoice Copilot", model: "AI-SaaS" }, ["L1", "L2", "L3", "L4", "L5"]);
  check("APR-02 new ADR record is Not decided", factory.decision === "Not decided" && factory.approver === "");
  check("APR-03 layers unassigned", Object.keys(factory.layers).every(function (id) { return factory.layers[id].ownerType === ""; }));
  check("APR-04 org and vendor empty", factory.org === "" && factory.vendor === "");
  const rtFactory = DC.cleanRtRecord({ system: "Fictional Invoice Copilot", model: "Self-Managed" }, ["L1", "L2", "L3", "L4", "L5"]);
  check("APR-06 Self-Managed does not copy ownership", rtFactory.modelOwnership === "" && rtFactory.l5OwnerNeedsReconfirmation === true && Array.isArray(rtFactory.assets) && rtFactory.assets.length === 0);

  const noSource = validEnvelope();
  delete noSource.source;
  check("PRV-01 missing source rejected", !parseText(noSource).ok);

  const snp = validEnvelope();
  snp.identity.snapshot_id = "snap.fictional-1";
  snp.identity.snapshot_time = "2026-12-21T18:52:00-08:00";
  const snpParsed = parseText(snp);
  check("SNP-01 snapshot fields accepted for review", snpParsed.ok);
  check("SNP-01 snapshotPresent true", DC.snapshotPresent(snpParsed.envelope.identity));
  const snp2 = validEnvelope();
  snp2.vocabularies.oversight_levels_version = null;
  const rows2 = DC.buildPreviewRows(snp2);
  check("SNP-02 missing oversight version is Check this", rows2.some(function (r) { return r.field === "autonomy" && r.badge === "Check this"; }));
  const snp3 = validEnvelope();
  snp3.confirmed_facts.model = "Federated-Consortium";
  const rows3 = DC.buildPreviewRows(snp3);
  check("SNP-03 Federated-Consortium is Not supported here", rows3.some(function (r) { return r.field === "model" && r.badge === "Not supported here" && !r.selectable; }));
  const mixedModel = validEnvelope();
  mixedModel.confirmed_facts.model = "MIXED";
  check("SNP-03 MIXED rejected", !parseText(mixedModel).ok);

  const dtBad = ["yesterday", "nope", "2026-12-21", "2026-12-21T10:00:00", "2026-13-01T10:00:00Z", "2026-02-30T10:00:00Z"];
  dtBad.forEach(function (value, i) {
    const env = validEnvelope();
    env.identity.created_at = value;
    check("DT-01 invalid created_at " + (i + 1), !parseText(env).ok);
  });
  check("DT-01 valid offset created_at", parseText(validEnvelope()).ok);
  const leap = validEnvelope();
  leap.identity.created_at = "2028-02-29T00:00:00Z";
  check("DT-01 leap day created_at", parseText(leap).ok);

  ["yesterday", "nope", "2026-02-30T10:00:00Z"].forEach(function (value, i) {
    const env = validEnvelope();
    env.identity.snapshot_time = value;
    check("DT-02 invalid snapshot_time " + (i + 1), !parseText(env).ok);
  });
  const snapNull = validEnvelope();
  snapNull.identity.snapshot_time = null;
  check("DT-02 null snapshot_time accepted", parseText(snapNull).ok);
  ["yesterday", "2026-2-3", "2026-02-30"].forEach(function (value, i) {
    const env = validEnvelope();
    env.identity.as_of = value;
    check("DT-02 invalid as_of " + (i + 1), !parseText(env).ok);
  });

  ["   ", "\t", "\n"].forEach(function (ws, i) {
    const a = validEnvelope();
    a.identity.deployment_boundary = ws;
    check("WS-01 whitespace boundary " + (i + 1), !parseText(a).ok);
    const b = validEnvelope();
    b.confirmed_facts.system = ws;
    check("WS-01 whitespace system " + (i + 1), !parseText(b).ok);
    const c = validEnvelope();
    c.source.source_local_ref = ws;
    check("WS-01 whitespace source_local_ref " + (i + 1), !parseText(c).ok);
  });
  const trimmed = validEnvelope();
  trimmed.identity.deployment_boundary = "  Fictional Northwind plant  ";
  trimmed.confirmed_facts.system = "  Northwind Order to Cash (O2C)  ";
  trimmed.source.source_local_ref = "  ADR-1  ";
  const trimOk = parseText(trimmed);
  check("WS-01 trimmed control passes", trimOk.ok && trimOk.envelope.identity.deployment_boundary === "Fictional Northwind plant");

  const snp4a = validEnvelope();
  snp4a.identity.snapshot_id = 12;
  check("SNP-04 snapshot_id number rejected", !parseText(snp4a).ok);
  const snp4b = validEnvelope();
  snp4b.identity.active_overlays = Array(33).fill("x");
  check("SNP-04 33 overlays rejected", !parseText(snp4b).ok);
  const snp4c = validEnvelope();
  snp4c.identity.snapshot_time = "2026-13-01T10:00:00Z";
  check("SNP-04 invalid snapshot_time rejected", !parseText(snp4c).ok);

  const mem = memoryStorage();
  global.localStorage = mem;
  mem.setItem("keep", "old");
  mem.setItem("a", "1");
  const origSet = mem.setItem;
  let throws = true;
  mem.setItem = function (k, v) {
    if (throws && k === "b") {
      const err = new Error("quota");
      err.name = "QuotaExceededError";
      err.code = 22;
      throw err;
    }
    return origSet.call(mem, k, v);
  };
  const tx = DC.atomicTransaction([
    { key: "a", value: "new" },
    { key: "b", value: "x" }
  ]);
  check("STA-03 quota rolls back", !tx.ok && mem.getItem("a") === "1" && mem.getItem("keep") === "old");

  const od3 = validEnvelope();
  const od3Text = JSON.stringify(od3, null, 2);
  const od3Parsed = DC.parseEnvelope(od3Text, { byteSize: Buffer.byteLength(od3Text) });
  check("OD3 representative fixture parses", od3Parsed.ok, od3Parsed.error);
  if (od3Parsed.ok) {
    const s = od3Parsed.stats;
    console.log("OD3_FIXTURE bytes=" + Buffer.byteLength(od3Text) +
      " depth=" + s.depth + " keys=" + s.keys +
      " maxArray=" + s.maxArray + " maxString=" + s.maxString +
      " caps=" + DC.MAX_BYTES + "/" + DC.MAX_DEPTH + "/" + DC.MAX_KEYS + "/" + DC.MAX_ARRAY + "/" + DC.MAX_STRING);
    check("OD3 fixture under 64 KiB", Buffer.byteLength(od3Text) < DC.MAX_BYTES);
    check("OD3 fixture depth under 8", s.depth <= DC.MAX_DEPTH);
    check("OD3 fixture keys under 128", s.keys <= DC.MAX_KEYS);
    check("OD3 fixture arrays under 32", s.maxArray <= DC.MAX_ARRAY);
    check("OD3 fixture strings under 512", s.maxString <= DC.MAX_STRING);
  }

  const matrix = fs.readFileSync(path.join(ROOT, "tools/layer-matrix/index.html"), "utf8").replace(/<[^>]+>/g, "");
  const rel = fs.readFileSync(path.join(ROOT, "tools/relationship-map/index.html"), "utf8");
  check("CT07-01 layer-matrix Primary wording", matrix.indexOf("Primary = primary architectural layer where accountability for the component's controls sits") !== -1);
  check("CT07-01 layer-matrix Supporting wording", matrix.indexOf("Supporting = contributing layer that performs supporting work or supplies evidence") !== -1);
  check("CT07-01 relationship-map ROCA wording", rel.indexOf("ROCA (Risk, Obligation, Control, Accountable) is this site's method for tracing a recorded risk") !== -1);

  const adrHtml = fs.readFileSync(path.join(ROOT, "tools/decision-record/index.html"), "utf8");
  const rtHtml = fs.readFileSync(path.join(ROOT, "tools/redteam-scope/index.html"), "utf8");
  function inlineScripts(html) {
    return (html.match(/<script\b[^>]*>/g) || []).filter(function (tag) {
      return tag.indexOf("src=") === -1 && tag.indexOf("application/ld+json") === -1;
    });
  }
  check("SL2-N6 ADR has no new inline script tag", inlineScripts(adrHtml).length === 0, JSON.stringify(inlineScripts(adrHtml)));
  check("SL2-N6 RT has no new inline script tag", inlineScripts(rtHtml).length === 0, JSON.stringify(inlineScripts(rtHtml)));
  check("SL2-N6 ADR has no inline on handlers", !/\son[a-z]+\s*=/i.test(adrHtml));
  check("SL2-N6 RT has no inline on handlers", !/\son[a-z]+\s*=/i.test(rtHtml));
  check("Shared module loaded on ADR", adrHtml.indexOf("/shared/deployment-context.js") !== -1);
  check("Shared module loaded on RT", rtHtml.indexOf("/shared/deployment-context.js") !== -1);
  check("ADR transfer report panel starts hidden", /id="transfer-report-panel"[^>]*\bhidden\b/.test(adrHtml));
  check("RT transfer report panel starts hidden", /id="transfer-report-panel"[^>]*\bhidden\b/.test(rtHtml));

  const injRows = DC.buildPreviewRows(validEnvelope({
    confirmed_facts: {
      system: "<b>data-sec-probe=\"1\" secprobe:marker</b>",
      model: "AI-SaaS"
    }
  }));
  check("INJ-01 preview row keeps literal markup as text data", injRows[0].source.indexOf("<b>") !== -1);

  const emptyGuard = DC.createTabGuard();
  check("R3 empty guard is not stale", !emptyGuard.moved({ activeId: "", items: {} }));
  const seeded = { activeId: "ADR-1", items: { "ADR-1": { id: "ADR-1", system: "Rec one" } } };
  const seededGuard = DC.createTabGuard(seeded);
  check("R3 captured store is not stale", !seededGuard.moved(JSON.parse(JSON.stringify(seeded))));
  const later = JSON.parse(JSON.stringify(seeded));
  later.items["ADR-2"] = { id: "ADR-2", system: "Made in tab B" };
  later.activeId = "ADR-2";
  check("R3 later store is stale", seededGuard.moved(later));
}

async function openTool(browser, base, toolPath, stores) {
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err && err.message ? err.message : err)));
  await page.setViewport({ width: 1280, height: 900 });
  await page.evaluateOnNewDocument((pairs) => {
    localStorage.clear();
    (pairs || []).forEach((pair) => {
      if (pair && pair.value != null) localStorage.setItem(pair.key, typeof pair.value === "string" ? pair.value : JSON.stringify(pair.value));
    });
  }, stores || []);
  await page.goto(base + toolPath, { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForSelector("#f-system, #btn-import", { timeout: 30000 });
  page.__pageErrors = pageErrors;
  return page;
}

async function inPageConfirmState(page) {
  return page.evaluate(() => {
    const d = document.getElementById("dc-confirm-dialog");
    const msg = document.getElementById("dc-confirm-message");
    if (!d) return null;
    const open = d.open || d.hasAttribute("open");
    if (!open) return null;
    return msg ? msg.textContent : "";
  });
}

async function clickInPageConfirm(page, action) {
  if (action === "dismiss") await page.click("#dc-confirm-cancel");
  else await page.click("#dc-confirm-ok");
}

async function waitForInPageConfirm(page, timeoutMs) {
  const limit = Date.now() + (timeoutMs || 15000);
  while (Date.now() < limit) {
    const msg = await inPageConfirmState(page);
    if (msg != null) return msg;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error("in-page confirm did not open");
}

async function importChooser(page, button, file, dialogPlan) {
  const dialogs = [];
  const handler = async (dialog) => {
    dialogs.push({ type: dialog.type(), message: dialog.message() });
    const action = dialogPlan && dialogPlan.length ? dialogPlan.shift() : "accept";
    if (action === "dismiss") await dialog.dismiss();
    else await dialog.accept();
  };
  page.on("dialog", handler);
  const [chooser] = await Promise.all([
    page.waitForFileChooser(),
    page.click(button)
  ]);
  await chooser.accept([file]);
  const started = Date.now();
  while (Date.now() - started < 2500) {
    if (dialogs.length) break;
    const inPage = await inPageConfirmState(page);
    if (inPage != null) {
      dialogs.push({ type: "confirm", message: inPage });
      const action = dialogPlan && dialogPlan.length ? dialogPlan.shift() : "accept";
      await clickInPageConfirm(page, action);
      break;
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  await new Promise((r) => setTimeout(r, 400));
  page.off("dialog", handler);
  return dialogs;
}

async function storageKeys(page) {
  return page.evaluate(() => Object.keys(localStorage));
}

async function captureNet(page, fn) {
  const reqs = [];
  const onReq = (req) => {
    const url = req.url();
    if (url.indexOf("data:") === 0 || url.indexOf("blob:") === 0 || url.indexOf("about:") === 0) return;
    reqs.push(url);
  };
  page.on("request", onReq);
  await fn();
  await new Promise((r) => setTimeout(r, 400));
  page.off("request", onReq);
  return reqs;
}

async function browserTests(tmpDir, browser, base) {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

  const adrExisting = {
    system: "Existing Decision Record",
    org: "Example Co",
    vendor: "",
    model: "AI-SaaS",
    vertical: "",
    autonomy: "",
    override: "",
    layers: { L1: { ownerType: "customer", otherName: "", supporting: "" } },
    gaps: "open text",
    decision: "Not decided",
    date: "2026-12-01",
    approver: "",
    review: ""
  };
  const adrApproved = Object.assign(clone(adrExisting), {
    decision: "Approved",
    approver: "Alex Rivera",
    system: "Protected Decision Record"
  });
  const rtExisting = {
    system: "Existing scoping record",
    org: "Example Co",
    vendor: "",
    testers: "Example testers",
    model: "AI-SaaS",
    vertical: "",
    autonomy: "L1",
    autonomyLevel: "L1",
    window: "2026-08-01",
    layers: { L1: { ownerType: "customer", otherName: "", authRef: "" } },
    evidenceNotes: "notes",
    gaps: "",
    decision: "Not decided",
    date: "2026-12-01",
    approver: "",
    review: ""
  };

  const nativeAdr = Object.assign({
    artifact_type: "srf-decision-record",
    schema_version: "1.0",
    record_status: "complete",
    unresolved_layers: 0,
    computed_in_browser: true
  }, adrExisting, { system: "Fictional Invoice Copilot", approver: "Alex Rivera", review: "2026-07-15", decision: "Approved" });
  const nativeRt = Object.assign({
    artifact_type: "srf-redteam-scope",
    schema_version: "1.0"
  }, rtExisting, { system: "Fictional Invoice Copilot", testers: "Example Red Team LLC", window: "2026-08-04 to 2026-08-15", evidenceNotes: "Keep the prompt log." });

  async function rejectNative(tool, storeKey, existing, fixture, label, extraCheck) {
    const page = await openTool(browser, base, tool, [{ key: storeKey, value: existing }]);
    const before = await page.evaluate((k) => localStorage.getItem(k), storeKey);
    const file = typeof fixture === "string"
      ? writeRaw(tmpDir, label.replace(/[^a-z0-9]+/gi, "-") + ".json", fixture)
      : writeJson(tmpDir, label.replace(/[^a-z0-9]+/gi, "-") + ".json", fixture);
    const dialogs = await importChooser(page, "#btn-import", file, ["accept", "accept"]);
    const after = await page.evaluate((k) => localStorage.getItem(k), storeKey);
    check(label + " rejected", dialogs.some((d) => d.type === "alert"), JSON.stringify(dialogs));
    check(label + " storage unchanged", before === after);
    if (extraCheck) extraCheck(dialogs);
    await page.close();
  }

  await rejectNative("/tools/decision-record/", "srf-decision-record-v1", adrExisting, "{not json", "MAL-01 native ADR broken JSON");
  await rejectNative("/tools/redteam-scope/", "srf-redteam-scope-v1", rtExisting, "null", "MAL-02 native RT null");
  await rejectNative("/tools/decision-record/", "srf-decision-record-v1", adrExisting, [], "MAL-03 native ADR array");
  const missingFields = clone(nativeAdr);
  delete missingFields.approver;
  delete missingFields.review;
  await rejectNative("/tools/decision-record/", "srf-decision-record-v1", adrExisting, missingFields, "MAL-04 native ADR missing approver and review");

  await rejectNative("/tools/decision-record/", "srf-decision-record-v1", adrExisting, nativeRt, "TYP-01 RT into ADR");
  await rejectNative("/tools/redteam-scope/", "srf-redteam-scope-v1", rtExisting, nativeAdr, "TYP-02 ADR into RT");
  await rejectNative("/tools/decision-record/", "srf-decision-record-v1", adrExisting, {
    tm_schema_version: 1, components: []
  }, "TYP-03 Threat Model into ADR");
  await rejectNative("/tools/decision-record/", "srf-decision-record-v1", adrExisting, {
    artifact_type: 12, system: "x"
  }, "TYP-10 non-string artifact_type into ADR");

  const ctx = validEnvelope();
  await rejectNative("/tools/decision-record/", "srf-decision-record-v1", adrExisting, ctx, "TYP-04 context into ADR native", function (dialogs) {
    check("TYP-04 names Preview deployment context", dialogs.some((d) => d.message.indexOf("Preview deployment context") !== -1), JSON.stringify(dialogs));
  });
  const ctxRt = validEnvelope();
  ctxRt.source.source_artifact_type = "srf-redteam-scope";
  ctxRt.testers = "x";
  await rejectNative("/tools/redteam-scope/", "srf-redteam-scope-v1", rtExisting, ctxRt, "TYP-05 context into RT native", function (dialogs) {
    check("TYP-05 names Preview deployment context", dialogs.some((d) => d.message.indexOf("Preview deployment context") !== -1), JSON.stringify(dialogs));
  });
  await rejectNative("/tools/redteam-scope/", "srf-redteam-scope-v1", rtExisting, {
    artifact_type: "srf-redteam-scope", schema_version: "1.0", system: "x"
  }, "TYP-06 label-only RT");
  await rejectNative("/tools/redteam-scope/", "srf-redteam-scope-v1", rtExisting, Object.assign(clone(nativeAdr), {
    artifact_type: "srf-redteam-scope"
  }), "TYP-07 relabeled ADR");

  const ver99 = Object.assign(clone(nativeAdr), { schema_version: "9.9" });
  await rejectNative("/tools/decision-record/", "srf-decision-record-v1", adrExisting, ver99, "VER-03 native ADR 9.9");
  await rejectNative("/tools/redteam-scope/", "srf-redteam-scope-v1", rtExisting, Object.assign(clone(nativeRt), { schema_version: "9.9" }), "VER-03 native RT 9.9");

  async function acceptNative(tool, storeKey, fixture, expectSystem, label) {
    const page = await openTool(browser, base, tool, []);
    const file = writeJson(tmpDir, label.replace(/[^a-z0-9]+/gi, "-") + ".json", fixture);
    await importChooser(page, "#btn-import", file, ["accept", "accept"]);
    await page.waitForFunction((v) => {
      const n = document.querySelector("#f-system");
      return n && n.value === v;
    }, { timeout: 15000 }, expectSystem);
    const stored = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), storeKey) || "{}");
    check(label + " accepted", stored.system === expectSystem, stored.system);
    await page.close();
  }
  const adrLegacy = clone(nativeAdr);
  delete adrLegacy.artifact_type;
  delete adrLegacy.schema_version;
  await acceptNative("/tools/decision-record/", "srf-decision-record-v1", adrLegacy, "Fictional Invoice Copilot", "LEG-01");
  const rtLegacy = clone(nativeRt);
  delete rtLegacy.artifact_type;
  delete rtLegacy.schema_version;
  await acceptNative("/tools/redteam-scope/", "srf-redteam-scope-v1", rtLegacy, "Fictional Invoice Copilot", "LEG-02");
  await acceptNative("/tools/redteam-scope/", "srf-redteam-scope-v1", nativeRt, "Fictional Invoice Copilot", "LEG-03");
  const rtAuto = clone(rtLegacy);
  delete rtAuto.autonomyLevel;
  rtAuto.autonomy = "L3";
  await acceptNative("/tools/redteam-scope/", "srf-redteam-scope-v1", rtAuto, "Fictional Invoice Copilot", "LEG-04");

  const pageSTA4 = await openTool(browser, base, "/tools/decision-record/", [{ key: "srf-decision-record-v1", value: adrExisting }]);
  const beforeSTA4 = await pageSTA4.evaluate(() => localStorage.getItem("srf-decision-record-v1"));
  const dialogsSTA4 = await importChooser(pageSTA4, "#btn-import", writeJson(tmpDir, "sta04.json", nativeAdr), ["dismiss"]);
  const afterSTA4 = await pageSTA4.evaluate(() => localStorage.getItem("srf-decision-record-v1"));
  check("STA-04 cancel native replace", dialogsSTA4.some((d) => d.type === "confirm") && beforeSTA4 === afterSTA4);
  await pageSTA4.close();

  async function previewFile(page, file) {
    return importChooser(page, "#btn-preview-context", file, ["accept"]);
  }

  const adrPage = await openTool(browser, base, "/tools/decision-record/", [{
    key: "srf-decision-record-v1", value: adrExisting
  }]);
  const beforePreview = await adrPage.evaluate(() => ({
    rec: localStorage.getItem("srf-decision-record-v1"),
    url: location.href
  }));
  await previewFile(adrPage, writeJson(tmpDir, "preview-good.json", validEnvelope()));
  await adrPage.waitForSelector("#dc-preview-create", { timeout: 15000 });
  const privacy = await adrPage.$eval("#context-preview-panel", (n) => n.textContent);
  check("Preview privacy notice", privacy.indexOf(DC.PRIVACY_NOTICE) !== -1);
  check("Preview only create and cancel", await adrPage.evaluate(() => {
    const btns = Array.from(document.querySelectorAll("#context-preview-panel button")).map((b) => b.textContent);
    return btns.indexOf("Create a new record") !== -1 && btns.indexOf("Cancel") !== -1 && btns.length === 2;
  }));
  const createDisabled = await adrPage.$eval("#dc-preview-create", (b) => b.disabled);
  check("ZERO-01 create disabled with none checked", createDisabled);
  await adrPage.click("#dc-preview-cancel");
  const afterCancel = await adrPage.evaluate(() => localStorage.getItem("srf-decision-record-v1"));
  check("STA-01 cancel leaves storage", afterCancel === beforePreview.rec);
  check("CNF-01 URL unchanged after cancel", await adrPage.evaluate((u) => location.href === u, beforePreview.url));
  await adrPage.close();

  const injEnv = validEnvelope();
  injEnv.confirmed_facts.system = "<b id=\"x\">probe</b> data-sec-probe=\"1\" secprobe:marker";
  const injPage = await openTool(browser, base, "/tools/decision-record/", []);
  await previewFile(injPage, writeJson(tmpDir, "inj.json", injEnv));
  await injPage.waitForSelector("#context-preview-panel .dc-preview-source", { timeout: 15000 });
  const inj = await injPage.evaluate(() => {
    const panel = document.getElementById("context-preview-panel");
    return {
      html: panel.innerHTML,
      bold: panel.querySelector("b"),
      probe: panel.querySelector("[data-sec-probe]"),
      text: panel.textContent
    };
  });
  check("INJ-01 no injected bold", !inj.bold);
  check("INJ-02 no data-sec-probe node", !inj.probe);
  check("INJ-03 literal text rendered", inj.text.indexOf("<b id=\"x\">probe</b>") !== -1);
  await injPage.close();

  const newPage = await openTool(browser, base, "/tools/decision-record/", [{
    key: "srf-decision-record-v1", value: adrExisting
  }]);
  await previewFile(newPage, writeJson(tmpDir, "new01.json", validEnvelope()));
  await newPage.waitForSelector("#dc-preview-fact-system", { timeout: 15000 });
  await newPage.click("#dc-preview-fact-system");
  await newPage.click("#dc-preview-fact-model");
  await newPage.waitForFunction(() => {
    const b = document.getElementById("dc-preview-create");
    return b && !b.disabled;
  });
  await newPage.click("#dc-preview-create");
  await newPage.waitForFunction(() => {
    const n = document.getElementById("working-record-banner");
    return n && !n.hidden && n.textContent.indexOf("Working record. Not approved.") !== -1;
  }, { timeout: 15000 });
  const afterNew = await newPage.evaluate(() => ({
    active: JSON.parse(localStorage.getItem("srf-decision-record-v1") || "{}"),
    store: JSON.parse(localStorage.getItem("srf-decision-record-records-v1") || "{}"),
    reports: JSON.parse(localStorage.getItem("srf-transfer-reports-v1") || "{}"),
    url: location.href,
    keys: Object.keys(localStorage)
  }));
  check("NEW-01-ADR preserved undecided record", Object.keys(afterNew.store.items || {}).some(function (id) {
    const rec = afterNew.store.items[id].record || {};
    return rec.system === "Existing Decision Record" && rec.gaps === "open text";
  }));
  check("NEW-01-ADR fresh working record", afterNew.active.system === "Northwind Order to Cash (O2C)" && afterNew.active.decision === "Not decided");
  check("NEW-01-ADR unassigned layers", Object.keys(afterNew.active.layers || {}).every(function (id) {
    return afterNew.active.layers[id].ownerType === "";
  }));
  const allowedKeys = {
    "srf-decision-record-v1": true,
    "srf-decision-record-records-v1": true,
    "srf-transfer-reports-v1": true,
    "srf-deployment-duties-v1": true
  };
  check("CNF-01 only documented keys", afterNew.keys.every(function (k) { return allowedKeys[k]; }), afterNew.keys.join(","));
  check("CNF-01 no query or hash leak", afterNew.url.indexOf("?") === -1 && afterNew.url.indexOf("#") === -1);
  const rptId = (afterNew.reports.reports || afterNew.reports)[0] && (afterNew.reports.reports || afterNew.reports)[0].report_id;
  check("Transfer report created", !!rptId);
  const reportShown = await newPage.evaluate(() => {
    const el = document.getElementById("transfer-report-panel");
    const cs = getComputedStyle(el);
    return {
      hidden: el.hidden,
      display: cs.display,
      height: el.getBoundingClientRect().height,
      text: (el.textContent || "").slice(0, 80)
    };
  });
  check("S49 transfer report visible after create",
    reportShown.hidden === false && reportShown.display !== "none" && reportShown.height > 8,
    JSON.stringify(reportShown));
  if (await newPage.$("#transfer-report-panel button")) {
    await newPage.click("#transfer-report-panel button");
  }
  const afterDel = await newPage.evaluate(() => ({
    reports: JSON.parse(localStorage.getItem("srf-transfer-reports-v1") || "{}"),
    active: JSON.parse(localStorage.getItem("srf-decision-record-v1") || "{}")
  }));
  const left = afterDel.reports.reports || afterDel.reports || [];
  check("RPT-DEL-01 report removed", Array.isArray(left) ? left.length === 0 : !left.length);
  check("RPT-DEL-01 working record remains", afterDel.active.system === "Northwind Order to Cash (O2C)");

  const n1Ids = await newPage.evaluate(() => {
    const store = JSON.parse(localStorage.getItem("srf-decision-record-records-v1") || "{}");
    return { active: store.activeId, all: Object.keys(store.items || {}) };
  });
  const n1Other = n1Ids.all.find((id) => id !== n1Ids.active);
  check("N1 has a second local record to switch", !!n1Other, JSON.stringify(n1Ids));
  if (n1Other) {
    await newPage.select("#local-record-select", n1Other);
    await newPage.waitForFunction(() => {
      const n = document.getElementById("working-record-banner");
      return n && n.hidden;
    }, { timeout: 15000 });
    await newPage.select("#local-record-select", n1Ids.active);
    await newPage.waitForFunction(() => {
      const n = document.getElementById("working-record-banner");
      return n && !n.hidden && n.textContent.indexOf("Working record. Not approved.") !== -1;
    }, { timeout: 15000 });
  }
  check("N1 working banner returns after OD4 switch", await newPage.evaluate(() => {
    const n = document.getElementById("working-record-banner");
    return n && !n.hidden && n.textContent === "Working record. Not approved.";
  }));

  await newPage.screenshot({ path: path.join(ARTIFACT_DIR, "s42-decision-record-1280.png"), fullPage: true });
  const exported = await newPage.evaluate(() => {
    window.__json = "";
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (blob) {
      if (blob && blob.type === "application/json") blob.text().then((t) => { window.__json = t; });
      return orig(blob);
    };
    const btn = document.getElementById("btn-export");
    if (btn) btn.click();
  });
  await newPage.waitForFunction(() => window.__json, { timeout: 15000 });
  const adrJson = JSON.parse(await newPage.evaluate(() => window.__json));
  check("EXP-01-ADR no transfer_report", adrJson.transfer_report == null && adrJson.duty_id == null);
  check("EXP-01-ADR keeps S40 keys", adrJson.record_status != null && typeof adrJson.unresolved_layers === "number" && adrJson.computed_in_browser === true);
  check("SL2-N8 ADR native type", adrJson.artifact_type === "srf-decision-record");
  await newPage.close();

  const protPage = await openTool(browser, base, "/tools/decision-record/", [{
    key: "srf-decision-record-v1", value: adrApproved
  }]);
  await previewFile(protPage, writeJson(tmpDir, "apr05.json", validEnvelope()));
  await protPage.waitForSelector("#dc-preview-create", { timeout: 15000 });
  check("APR-05 only create new record", await protPage.evaluate(() => {
    const t = document.getElementById("context-preview-panel").textContent;
    return t.indexOf("Create a new record") !== -1 && t.indexOf("Replace") === -1;
  }));
  await protPage.click("#dc-preview-fact-system");
  await protPage.click("#dc-preview-fact-model");
  await protPage.waitForFunction(() => document.getElementById("dc-preview-create") && !document.getElementById("dc-preview-create").disabled);
  await protPage.click("#dc-preview-create");
  await protPage.waitForFunction(() => {
    const store = JSON.parse(localStorage.getItem("srf-decision-record-records-v1") || "{}");
    return Object.keys(store.items || {}).some((id) => (store.items[id].record || {}).decision === "Approved");
  }, { timeout: 15000 });
  check("APR-05 protected record preserved", true);
  await protPage.close();

  const selfEnv = validEnvelope();
  selfEnv.confirmed_facts.model = "Self-Managed";
  const selfPage = await openTool(browser, base, "/tools/decision-record/", []);
  await previewFile(selfPage, writeJson(tmpDir, "self.json", selfEnv));
  await selfPage.waitForSelector("#context-preview-panel", { timeout: 15000 });
  const selfText = await selfPage.$eval("#context-preview-panel", (n) => n.textContent);
  check("SELF-01 Check this badge", selfText.indexOf("[Check this]") !== -1);
  await selfPage.click("#dc-preview-fact-model");
  await selfPage.waitForFunction(() => document.getElementById("dc-preview-create") && !document.getElementById("dc-preview-create").disabled);
  await selfPage.click("#dc-preview-create");
  await selfPage.waitForFunction(() => {
    const rec = JSON.parse(localStorage.getItem("srf-decision-record-v1") || "{}");
    return rec.model === "Self-Managed";
  }, { timeout: 15000 });
  const selfRec = JSON.parse(await selfPage.evaluate(() => localStorage.getItem("srf-decision-record-v1")));
  check("SELF-01 ownership cleared", selfRec.modelOwnership === "" && selfRec.l5OwnerNeedsReconfirmation === true);
  await selfPage.close();

  const defPage = await openTool(browser, base, "/tools/decision-record/", []);
  await defPage.click("#btn-download-context");
  await defPage.waitForSelector("#dc-export-download", { timeout: 15000 });
  const defText = await defPage.$eval("#context-export-panel", (n) => n.textContent);
  check("DEF-01 AI-SaaS notice", defText.indexOf(DC.AI_SAAS_NOTICE) !== -1);
  const defDisabled = await defPage.$eval("#dc-export-download", (b) => b.disabled);
  check("ZERO-01 download disabled", defDisabled);
  await defPage.close();

  const rtPage = await openTool(browser, base, "/tools/redteam-scope/", [{
    key: "srf-redteam-scope-v1", value: Object.assign(clone(rtExisting), { autonomy: "L1", autonomyLevel: "L2" })
  }]);
  await rtPage.click("#btn-download-context");
  await rtPage.waitForSelector("#context-export-panel", { timeout: 15000 });
  const autText = await rtPage.$eval("#context-export-panel", (n) => n.textContent);
  check("AUT-CONF-01 Not settled", autText.indexOf("[Not settled]") !== -1);
  const autBox = await rtPage.$("#dc-fact-autonomy");
  const autDisabled = autBox ? await rtPage.$eval("#dc-fact-autonomy", (n) => n.disabled) : true;
  check("AUT-CONF-01 autonomy checkbox disabled", autDisabled);
  await rtPage.click("#dc-export-cancel");

  await previewFile(rtPage, writeJson(tmpDir, "rt-new.json", validEnvelope({
    source: {
      source_artifact_type: "srf-redteam-scope",
      source_schema_version: "1.1",
      source_local_ref: "RT-1",
      exported_by_user_confirmed: true
    }
  })));
  await rtPage.waitForSelector("#dc-preview-fact-system", { timeout: 15000 });
  await rtPage.click("#dc-preview-fact-system");
  await rtPage.click("#dc-preview-fact-model");
  await rtPage.waitForFunction(() => document.getElementById("dc-preview-create") && !document.getElementById("dc-preview-create").disabled);
  await rtPage.click("#dc-preview-create");
  await rtPage.waitForFunction(() => {
    const n = document.getElementById("working-record-banner");
    return n && !n.hidden;
  }, { timeout: 15000 });
  const rtAfter = await rtPage.evaluate(() => ({
    active: JSON.parse(localStorage.getItem("srf-redteam-scope-v1") || "{}"),
    store: JSON.parse(localStorage.getItem("srf-redteam-scope-records-v1") || "{}"),
    banner: document.getElementById("working-record-banner").textContent
  }));
  check("NEW-01-RT preserved prior record", Object.keys(rtAfter.store.items || {}).some(function (id) {
    return (rtAfter.store.items[id].record || {}).system === "Existing scoping record";
  }));
  check("NEW-01-RT working banner", rtAfter.banner === "Working record. Not approved.");
  check("NEW-01-RT assets empty", Array.isArray(rtAfter.active.assets) && rtAfter.active.assets.length === 0);
  check("NEW-01-RT unassigned layers", Object.keys(rtAfter.active.layers || {}).every(function (id) {
    return rtAfter.active.layers[id].ownerType === "";
  }));

  const five = await rtPage.evaluate(() => {
    const api = window.SrfRedteamExport;
    const ctx = {
      state: JSON.parse(localStorage.getItem("srf-redteam-scope-v1")),
      layers: window.__layers || null
    };
    return null;
  });
  const fiveOut = await rtPage.evaluate(() => {
    const api = window.SrfRedteamExport;
    const layers = ["L1", "L2", "L3", "L4", "L5"].map((id) => ({ id: id, short: id, name: id, operating_models: {} }));
    const state = JSON.parse(localStorage.getItem("srf-redteam-scope-v1"));
    const owners = layers.map((layer) => api.resolveOwner(state, layer.id));
    const model = api.buildExportModel({
      state: state,
      layers: layers,
      models: [{ id: state.model, name: state.model }],
      threats: [],
      generatedAt: "test"
    });
    const md = api.renderMarkdown(model);
    const csv = api.renderCsv(model);
    return { owners: owners, md: md, csv: csv, preview: document.getElementById("record") && document.getElementById("record").textContent };
  });
  check("RT-5OUT-01 unassigned in resolveOwner", fiveOut.owners.every((o) => o === "(not assigned)"));
  check("RT-5OUT-01 markdown has not assigned", fiveOut.md.indexOf("(not assigned)") !== -1);
  check("RT-5OUT-01 csv has not assigned", fiveOut.csv.indexOf("(not assigned)") !== -1);
  const injCsv = DC.cleanRtRecord({ system: "=SECFIXTURE(1)", model: "AI-SaaS" }, ["L1"]);
  check("INJ-04 formula prefix present on label", injCsv.system.charAt(0) === "=");
  const csvGuarded = await rtPage.evaluate((name) => window.SrfRedteamExport.csvField(name), "=SECFIXTURE(1)");
  check("INJ-04 csv neutralized", csvGuarded.charAt(0) === "'");
  const mdEsc = await rtPage.evaluate(() => window.SrfRedteamExport.renderMarkdown({
    title: "t",
    rows: [["system", "a <b> | `x` > y"]],
    layers: [],
    threats: [],
    missing: [],
    autonomyLines: [],
    scenarioLines: [],
    footer: ""
  }).catch ? "" : "");
  const mdCell = await rtPage.evaluate(() => {
    const api = window.SrfRedteamExport;
    try {
      const state = Object.assign(JSON.parse(localStorage.getItem("srf-redteam-scope-v1")), {
        system: "Fictional Invoice Copilot",
        org: "a <b> | `x` > y"
      });
      return api.renderMarkdown(api.buildExportModel({
        state: state,
        layers: [{ id: "L1", short: "L1", name: "L1", operating_models: {} }],
        models: [{ id: "AI-SaaS", name: "AI-SaaS" }],
        threats: [],
        generatedAt: "t"
      }));
    } catch (e) {
      return String(e);
    }
  });
  check("INJ-05 markdown escapes specials",
    mdCell.indexOf("\\|") !== -1 && mdCell.indexOf("\\<") !== -1 && mdCell.indexOf("\\`") !== -1,
    mdCell.slice(0, 400));
  const mdTitle = await rtPage.evaluate(() => {
    const api = window.SrfRedteamExport;
    const state = Object.assign(JSON.parse(localStorage.getItem("srf-redteam-scope-v1")), {
      system: "Line1\rLine2 <img src=x>"
    });
    return api.renderMarkdown(api.buildExportModel({
      state: state,
      layers: [{ id: "L1", short: "L1", name: "L1", operating_models: {} }],
      models: [{ id: "AI-SaaS", name: "AI-SaaS" }],
      threats: [],
      generatedAt: "t"
    }));
  });
  const titleLine = mdTitle.split("\n").find((line) => line.indexOf("# ") === 0) || "";
  check("N3 markdown title escapes system name", titleLine.indexOf("\\<") !== -1 && titleLine.indexOf("\r") === -1, titleLine.slice(0, 200));
  check("N3 markdown title is one heading", (mdTitle.match(/^# /gm) || []).length === 1, titleLine);
  const mdSlash = await rtPage.evaluate(() => window.SrfRedteamExport.mdCell("\\<img src=x>\ry"));
  check("N4 mdCell escapes leading backslash", mdSlash.indexOf("\\\\") !== -1 && mdSlash.indexOf("\\<") !== -1, mdSlash);
  check("N4 mdCell replaces lone carriage return", mdSlash.indexOf("\r") === -1 && mdSlash.indexOf("<br>") !== -1, mdSlash);
  await rtPage.screenshot({ path: path.join(ARTIFACT_DIR, "s42-redteam-scope-1280.png"), fullPage: true });
  const rtExport = await rtPage.evaluate(() => {
    window.__json = "";
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (blob) {
      if (blob && blob.type === "application/json") blob.text().then((t) => { window.__json = t; });
      return orig(blob);
    };
    const btn = document.getElementById("btn-export");
    if (btn) btn.click();
  });
  await rtPage.waitForFunction(() => window.__json, { timeout: 15000 });
  const rtJson = JSON.parse(await rtPage.evaluate(() => window.__json));
  check("EXP-01-RT no transfer_report", rtJson.transfer_report == null && rtJson.duty_id == null);
  check("SL2-N8 RT native type", rtJson.artifact_type === "srf-redteam-scope");
  await rtPage.close();

  const idnPage = await openTool(browser, base, "/tools/decision-record/", [{
    key: "srf-decision-record-v1",
    value: Object.assign(clone(adrExisting), { system: "Northwind Order to Cash (O2C)" })
  }, {
    key: "srf-decision-record-records-v1",
    value: {
      activeId: "ADR-1",
      items: {
        "ADR-1": {
          id: "ADR-1",
          system: "Northwind Order to Cash (O2C)",
          context_id: "ctx-other9999",
          record: Object.assign(clone(adrExisting), { system: "Northwind Order to Cash (O2C)" })
        }
      }
    }
  }]);
  await previewFile(idnPage, writeJson(tmpDir, "idn.json", validEnvelope()));
  await idnPage.waitForSelector("#dc-identity-ack", { timeout: 15000 });
  check("IDN-01 acknowledgement shown", true);
  await idnPage.close();

  const sta2 = await openTool(browser, base, "/tools/decision-record/", [{ key: "srf-decision-record-v1", value: adrExisting }]);
  const beforeSta2 = await sta2.evaluate(() => localStorage.getItem("srf-decision-record-v1"));
  await previewFile(sta2, writeRaw(tmpDir, "sta02.json", "{nope"));
  await sta2.waitForFunction(() => {
    const n = document.getElementById("dc-preview-live") || document.querySelector("#context-preview-panel p");
    return n && n.textContent;
  }, { timeout: 15000 });
  const afterSta2 = await sta2.evaluate(() => localStorage.getItem("srf-decision-record-v1"));
  check("STA-02 validation failure no write", beforeSta2 === afterSta2);
  await sta2.close();

  const ux = await openTool(browser, base, "/tools/decision-record/", []);
  await previewFile(ux, writeJson(tmpDir, "ux.json", validEnvelope()));
  await ux.waitForSelector(".dc-preview-row", { timeout: 15000 });
  async function layoutAt(width) {
    await ux.setViewport({ width: width, height: 900 });
    await new Promise((r) => setTimeout(r, 200));
    return ux.evaluate(() => {
      const rows = Array.from(document.querySelectorAll(".dc-preview-row:not(.dc-preview-row--head)"));
      const row = rows[0];
      if (!row) return { ok: false };
      const cells = Array.from(row.children);
      const source = cells[1] && cells[1].getBoundingClientRect();
      const dest = cells[2] && cells[2].getBoundingClientRect();
      const head = document.querySelector(".dc-preview-row--head");
      const headCs = head ? getComputedStyle(head) : null;
      const labels = cells.map((c) => {
        const before = getComputedStyle(c, "::before");
        return {
          data: c.getAttribute("data-label") || "",
          before: before && before.content ? before.content.replace(/^["']|["']$/g, "") : "",
          display: before ? before.display : ""
        };
      });
      return {
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        stacked: dest && source ? dest.top >= source.bottom - 1 : false,
        side: dest && source ? Math.abs(dest.top - source.top) < 8 && dest.left > source.left : false,
        headDisplay: headCs ? headCs.display : "",
        labels: labels
      };
    });
  }
  const l1280 = await layoutAt(1280);
  const l390 = await layoutAt(390);
  const l320 = await layoutAt(320);
  check("UX-RESP-01 1280 side by side", l1280.side, JSON.stringify(l1280));
  check("UX-RESP-01 390 stacked", l390.stacked, JSON.stringify(l390));
  check("UX-RESP-01 320 no horizontal overflow", !l320.overflow, JSON.stringify(l320));
  const expectedLabels = ["Field", "Source value", "Proposed destination value", "Text badge", "Include"];
  check("S49 preview 1280 header row visible", l1280.headDisplay !== "none", JSON.stringify(l1280));
  check("S49 preview 390 header row hidden", l390.headDisplay === "none", JSON.stringify(l390));
  check("S49 preview 390 cell data-labels", l390.labels && expectedLabels.every(function (lab, i) {
    return l390.labels[i] && l390.labels[i].data === lab;
  }), JSON.stringify(l390.labels));
  check("S49 preview 390 visible ::before labels", l390.labels && expectedLabels.every(function (lab, i) {
    const item = l390.labels[i];
    return item && item.display !== "none" && item.before.indexOf(lab) !== -1;
  }), JSON.stringify(l390.labels));
  check("S49 preview 1280 ::before not shown as block labels", !l1280.labels || l1280.labels.every(function (item) {
    return item.display === "none" || !item.before || item.before === "none";
  }), JSON.stringify(l1280.labels));
  const a11y = await ux.evaluate(() => {
    const cbs = Array.from(document.querySelectorAll("#context-preview-panel input[type=checkbox]"));
    const names = cbs.map((cb) => {
      if (cb.getAttribute("aria-label")) return cb.getAttribute("aria-label");
      if (cb.labels && cb.labels[0]) return cb.labels[0].textContent;
      return "";
    });
    const head = document.querySelector(".dc-preview-row--head");
    const row = document.querySelector(".dc-preview-row:not(.dc-preview-row--head)");
    return {
      unlabeled: names.filter((n) => !String(n).trim()).length,
      names: names,
      headRow: head ? head.getAttribute("role") : "",
      headRoles: head ? Array.from(head.children).map((c) => c.getAttribute("role")) : [],
      cellRoles: row ? Array.from(row.children).map((c) => c.getAttribute("role")) : []
    };
  });
  check("N2 preview checkboxes have accessible names", a11y.unlabeled === 0 && a11y.names.some((n) => /Include /i.test(n)), JSON.stringify(a11y.names));
  check("N2 preview header row role", a11y.headRow === "row");
  check("N2 preview columnheader roles", a11y.headRoles.every((r) => r === "columnheader") && a11y.headRoles.length === 5, JSON.stringify(a11y.headRoles));
  check("N2 preview cell roles", a11y.cellRoles.every((r) => r === "cell") && a11y.cellRoles.length === 5, JSON.stringify(a11y.cellRoles));
  await ux.close();

  const rtPhone = await openTool(browser, base, "/tools/redteam-scope/", []);
  async function rtButtonsAt(width) {
    await rtPhone.setViewport({ width: width, height: 844 });
    await new Promise((r) => setTimeout(r, 200));
    return rtPhone.evaluate(() => {
      const dl = document.getElementById("btn-download-context");
      const pv = document.getElementById("btn-preview-context");
      const group = document.querySelector(".state-actions__context");
      function box(el) {
        const r = el.getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) };
      }
      return {
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        group: box(group),
        download: box(dl),
        preview: box(pv),
        downloadLines: Math.round(dl.getBoundingClientRect().height / 20),
        previewLines: Math.round(pv.getBoundingClientRect().height / 20)
      };
    });
  }
  const rt390 = await rtButtonsAt(390);
  const rt360 = await rtButtonsAt(360);
  await rtPhone.setViewport({ width: 1280, height: 800 });
  const rt1280 = await rtButtonsAt(1280);
  check("S49 RT 390 context buttons are full width",
    rt390.download.w > 250 && rt390.preview.w > 250 && rt390.group.w > 300,
    JSON.stringify(rt390));
  check("S49 RT 360 context buttons are full width",
    rt360.download.w > 220 && rt360.preview.w > 220 && !rt360.overflow,
    JSON.stringify(rt360));
  check("S49 RT 390 no 3-line wrap in a narrow column",
    rt390.download.w > 94 && rt390.download.h < 80 && rt390.preview.h < 80,
    JSON.stringify(rt390));
  check("S49 RT 1280 context buttons stay in the desktop row",
    rt1280.download.w > 100 && rt1280.preview.x > rt1280.download.x && !rt1280.overflow,
    JSON.stringify(rt1280));
  await rtPhone.close();

  const netPage = await openTool(browser, base, "/tools/decision-record/", []);
  const netReqs = await captureNet(netPage, async () => {
    await previewFile(netPage, writeJson(tmpDir, "net.json", validEnvelope()));
    await netPage.waitForSelector("#dc-preview-cancel", { timeout: 15000 });
    await netPage.click("#dc-preview-cancel");
  });
  check("NET-01 preview cancel 0 requests", netReqs.length === 0, JSON.stringify(netReqs.slice(0, 6)));
  await netPage.close();
  const net2 = await openTool(browser, base, "/tools/redteam-scope/", []);
  const netReqs2 = await captureNet(net2, async () => {
    await previewFile(net2, writeJson(tmpDir, "net2.json", validEnvelope({
      source: {
        source_artifact_type: "srf-redteam-scope",
        source_schema_version: "1.1",
        source_local_ref: "RT-1",
        exported_by_user_confirmed: true
      }
    })));
    await net2.waitForSelector("#dc-preview-create", { timeout: 15000 });
    await net2.click("#dc-preview-fact-system");
    await net2.click("#dc-preview-fact-model");
    await net2.waitForFunction(() => document.getElementById("dc-preview-create") && !document.getElementById("dc-preview-create").disabled);
    await net2.click("#dc-preview-create");
    await net2.waitForSelector("#working-record-banner", { timeout: 15000 });
  });
  check("NET-02 accepted transfer 0 requests", netReqs2.length === 0, JSON.stringify(netReqs2.slice(0, 6)));
  await net2.close();

  async function openSecondTab(toolPath) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(base + toolPath, { waitUntil: "networkidle0", timeout: 60000 });
    await page.waitForSelector("#f-system, #btn-import", { timeout: 30000 });
    return page;
  }

  async function createFromContext(page, file) {
    await page.waitForSelector("#btn-preview-context", { timeout: 30000 });
    await previewFile(page, file);
    try {
      await page.waitForSelector("#dc-preview-fact-system", { timeout: 20000 });
    } catch (err) {
      const detail = await page.evaluate(() => {
        const panel = document.getElementById("context-preview-panel");
        const live = document.getElementById("dc-preview-live");
        const boot = document.getElementById("boot-error");
        return {
          panel: panel ? panel.textContent.slice(0, 300) : "(no panel)",
          live: live ? live.textContent : "",
          bootHidden: !boot || boot.hidden,
          href: location.href
        };
      });
      throw new Error("preview missing system checkbox " + JSON.stringify(detail) + " " + (err && err.message ? err.message : err));
    }
    await page.click("#dc-preview-fact-system");
    const hasModel = await page.$("#dc-preview-fact-model");
    if (hasModel) {
      const modelDisabled = await page.$eval("#dc-preview-fact-model", function (el) { return el.disabled; });
      if (!modelDisabled) await page.click("#dc-preview-fact-model");
    }
    const createStillDisabled = await page.$eval("#dc-preview-create", function (b) { return b.disabled; });
    if (createStillDisabled) {
      await page.select("#dc-choose-model", "AI-SaaS");
    }
    await page.waitForFunction(() => {
      const b = document.getElementById("dc-preview-create");
      return b && !b.disabled;
    });
    await page.click("#dc-preview-create");
  }

  async function twoTabOverwrite(toolPath, recordsKey, label, sourceType) {
    const tabA = await openTool(browser, base, toolPath, []);
    await tabA.waitForSelector("#f-system");
    await tabA.click("#f-system", { clickCount: 3 });
    await tabA.keyboard.press("Backspace");
    await tabA.type("#f-system", "Tab record X");
    await tabA.waitForFunction(() => {
      const n = document.querySelector("#f-system");
      return n && n.value === "Tab record X";
    });
    const tabB = await openSecondTab(toolPath);
    await tabB.bringToFront();
    const envB = validEnvelope();
    envB.identity.context_id = "ctx-tabb" + label.replace(/[^a-z0-9]/gi, "").slice(0, 8);
    envB.confirmed_facts = { system: "Made in tab B" };
    envB.source.source_artifact_type = sourceType;
    await createFromContext(tabB, writeJson(tmpDir, label + "-b.json", envB));
    await tabB.waitForFunction((k) => {
      const store = JSON.parse(localStorage.getItem(k) || "{}");
      return Object.keys(store.items || {}).some((id) => {
        const item = store.items[id];
        return item.system === "Made in tab B" || (item.record && item.record.system === "Made in tab B");
      });
    }, { timeout: 15000 }, recordsKey);
    const envA = validEnvelope();
    envA.identity.context_id = "ctx-taba" + label.replace(/[^a-z0-9]/gi, "").slice(0, 8);
    envA.confirmed_facts = { system: "Made in tab A" };
    envA.source.source_artifact_type = sourceType;
    await tabA.bringToFront();
    await createFromContext(tabA, writeJson(tmpDir, label + "-a.json", envA));
    await new Promise((r) => setTimeout(r, 400));
    const result = await tabA.evaluate((k, msg) => {
      const store = JSON.parse(localStorage.getItem(k) || "{}");
      const systems = Object.keys(store.items || {}).map((id) => {
        const item = store.items[id];
        return item.system || (item.record && item.record.system) || "";
      });
      const live = document.getElementById("dc-preview-live");
      const status = document.getElementById("dc-tab-status");
      const text = ((live && live.textContent) || "") + " " + ((status && status.textContent) || "");
      const boot = document.getElementById("boot-error");
      return {
        systems: systems,
        stale: text.indexOf("out of date") !== -1 || text.indexOf(msg) !== -1,
        text: text,
        bootHidden: !boot || boot.hidden
      };
    }, recordsKey, DC.STALE_TAB_MESSAGE);
    check(label + " Tab B record remains", result.systems.indexOf("Made in tab B") !== -1, JSON.stringify(result.systems));
    check(label + " Tab B record not overwritten", result.systems.filter((s) => s === "Made in tab B").length === 1, JSON.stringify(result.systems));
    check(label + " stale Tab A aborted", result.stale, result.text);
    check(label + " Made in tab A was not saved over Tab B", result.systems.indexOf("Made in tab A") === -1, JSON.stringify(result.systems));
    await tabA.close();
    await tabB.close();
  }
  await twoTabOverwrite("/tools/decision-record/", "srf-decision-record-records-v1", "B1-ADR", "srf-decision-record");
  await twoTabOverwrite("/tools/redteam-scope/", "srf-redteam-scope-records-v1", "B1-RT", "srf-redteam-scope");

  async function tabWarningHidden(page) {
    return page.evaluate(() => {
      const n = document.getElementById("dc-tab-status");
      return !n || n.hidden || !String(n.textContent || "").trim();
    });
  }

  async function readStores(page, recordsKey, storeKey) {
    return page.evaluate((rk, sk) => {
      const store = JSON.parse(localStorage.getItem(rk) || "{}");
      const systems = Object.keys(store.items || {}).map((id) => {
        const item = store.items[id];
        return item.system || (item.record && item.record.system) || "";
      });
      const active = JSON.parse(localStorage.getItem(sk) || "{}");
      const status = document.getElementById("dc-tab-status");
      return {
        systems: systems,
        count: Object.keys(store.items || {}).length,
        activeSystem: active.system || "",
        warning: !!(status && !status.hidden && status.textContent)
      };
    }, recordsKey, storeKey);
  }

  async function openPairAfterTabB(toolPath, recordsKey, sourceType, label) {
    const tabA = await openTool(browser, base, toolPath, []);
    const envA = validEnvelope();
    envA.identity.context_id = "ctx-r1a" + label.replace(/[^a-z0-9]/gi, "").slice(0, 8);
    envA.confirmed_facts = { system: "Rec one" };
    envA.source.source_artifact_type = sourceType;
    await createFromContext(tabA, writeJson(tmpDir, label + "-seed-a.json", envA));
    await tabA.waitForFunction((k) => {
      const store = JSON.parse(localStorage.getItem(k) || "{}");
      return Object.keys(store.items || {}).length >= 1;
    }, { timeout: 15000 }, recordsKey);
    const tabB = await openSecondTab(toolPath);
    await tabB.bringToFront();
    const envB = validEnvelope();
    envB.identity.context_id = "ctx-r1b" + label.replace(/[^a-z0-9]/gi, "").slice(0, 8);
    envB.confirmed_facts = { system: "Made in tab B" };
    envB.source.source_artifact_type = sourceType;
    await createFromContext(tabB, writeJson(tmpDir, label + "-seed-b.json", envB));
    await tabB.waitForFunction((k) => {
      const store = JSON.parse(localStorage.getItem(k) || "{}");
      return Object.keys(store.items || {}).some((id) => {
        const item = store.items[id];
        return item.system === "Made in tab B" || (item.record && item.record.system === "Made in tab B");
      });
    }, { timeout: 15000 }, recordsKey);
    return { tabA: tabA, tabB: tabB };
  }

  async function checkFirstVisitAndReload(toolPath, label) {
    const page = await openTool(browser, base, toolPath, []);
    await page.waitForSelector("#dc-tab-status, #f-system", { timeout: 30000 });
    const reportBox = await page.evaluate(() => {
      const el = document.getElementById("transfer-report-panel");
      if (!el) return { missing: true };
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        hiddenAttr: el.hidden === true || el.hasAttribute("hidden"),
        display: cs.display,
        height: r.height
      };
    });
    check(label + " empty transfer report hidden on load",
      !reportBox.missing && reportBox.hiddenAttr && reportBox.display === "none" && reportBox.height === 0,
      JSON.stringify(reportBox));
    check(label + " first visit has no stale warning", await tabWarningHidden(page));
    await page.reload({ waitUntil: "networkidle0", timeout: 60000 });
    await page.waitForSelector("#dc-tab-status, #f-system", { timeout: 30000 });
    check(label + " reload has no stale warning", await tabWarningHidden(page));
    await page.close();
  }
  await checkFirstVisitAndReload("/tools/decision-record/", "R3-ADR");
  await checkFirstVisitAndReload("/tools/redteam-scope/", "R3-RT");

  async function r1TypeResetImport(toolPath, recordsKey, storeKey, sourceType, nativeFixture, label, doUndo) {
    const pair = await openPairAfterTabB(toolPath, recordsKey, sourceType, label + "type");
    await pair.tabA.bringToFront();
    await pair.tabA.click("#f-system", { clickCount: 3 });
    await pair.tabA.type("#f-system", "Stale A typed");
    await new Promise((r) => setTimeout(r, 200));
    const afterType = await readStores(pair.tabA, recordsKey, storeKey);
    check(label + " stale type keeps Tab B system", afterType.activeSystem === "Made in tab B" && afterType.systems.indexOf("Made in tab B") !== -1, JSON.stringify(afterType));
    check(label + " stale type shows warning", afterType.warning);
    await pair.tabA.close();
    await pair.tabB.close();

    const pairR = await openPairAfterTabB(toolPath, recordsKey, sourceType, label + "rst");
    await pairR.tabA.bringToFront();
    await pairR.tabA.click("#btn-reset");
    await new Promise((r) => setTimeout(r, 300));
    const afterReset = await readStores(pairR.tabA, recordsKey, storeKey);
    check(label + " stale reset keeps Tab B system", afterReset.activeSystem === "Made in tab B" && afterReset.activeSystem !== "", JSON.stringify(afterReset));
    await pairR.tabA.close();
    await pairR.tabB.close();

    if (doUndo) {
      const tabA = await openTool(browser, base, toolPath, []);
      const envA = validEnvelope();
      envA.identity.context_id = "ctx-r1u" + label.replace(/[^a-z0-9]/gi, "").slice(0, 8);
      envA.confirmed_facts = { system: "Rec one" };
      envA.source.source_artifact_type = sourceType;
      await createFromContext(tabA, writeJson(tmpDir, label + "-undo-a.json", envA));
      await tabA.click("#btn-reset");
      await waitForInPageConfirm(tabA);
      await clickInPageConfirm(tabA, "accept");
      await tabA.waitForSelector("#btn-undo:not([hidden])", { timeout: 15000 });
      const tabB = await openSecondTab(toolPath);
      await tabB.bringToFront();
      const envB = validEnvelope();
      envB.identity.context_id = "ctx-r1ub" + label.replace(/[^a-z0-9]/gi, "").slice(0, 8);
      envB.confirmed_facts = { system: "Made in tab B" };
      envB.source.source_artifact_type = sourceType;
      await createFromContext(tabB, writeJson(tmpDir, label + "-undo-b.json", envB));
      await tabB.waitForFunction((k) => {
        const store = JSON.parse(localStorage.getItem(k) || "{}");
        return Object.keys(store.items || {}).some((id) => (store.items[id].system || "") === "Made in tab B");
      }, { timeout: 15000 }, recordsKey);
      await tabA.bringToFront();
      await tabA.click("#btn-undo");
      await new Promise((r) => setTimeout(r, 300));
      const afterUndo = await readStores(tabA, recordsKey, storeKey);
      check(label + " stale undo keeps Tab B system", afterUndo.activeSystem === "Made in tab B", JSON.stringify(afterUndo));
      await tabA.close();
      await tabB.close();
    }

    const pairI = await openPairAfterTabB(toolPath, recordsKey, sourceType, label + "imp");
    await pairI.tabA.bringToFront();
    const nativeFile = writeJson(tmpDir, label + "-native.json", nativeFixture);
    await importChooser(pairI.tabA, "#btn-import", nativeFile, ["accept", "accept"]);
    await new Promise((r) => setTimeout(r, 400));
    const afterImp = await readStores(pairI.tabA, recordsKey, storeKey);
    check(label + " stale native import keeps Tab B system", afterImp.activeSystem === "Made in tab B" && afterImp.systems.indexOf("Imported in stale A") === -1, JSON.stringify(afterImp));
    await pairI.tabA.close();
    await pairI.tabB.close();
  }

  const staleNativeAdr = Object.assign(clone(nativeAdr), { system: "Imported in stale A" });
  const staleNativeRt = Object.assign(clone(nativeRt), { system: "Imported in stale A" });
  await r1TypeResetImport("/tools/decision-record/", "srf-decision-record-records-v1", "srf-decision-record-v1", "srf-decision-record", staleNativeAdr, "R1-ADR", true);
  await r1TypeResetImport("/tools/redteam-scope/", "srf-redteam-scope-records-v1", "srf-redteam-scope-v1", "srf-redteam-scope", staleNativeRt, "R1-RT", false);

  async function seedTabARecord(tabA, recordsKey, sourceType, label) {
    const envA = validEnvelope();
    envA.identity.context_id = "ctx-" + (label.replace(/[^a-z0-9]/gi, "") + "r2seedid").slice(0, 12);
    envA.confirmed_facts = { system: "Rec one" };
    envA.source.source_artifact_type = sourceType;
    await createFromContext(tabA, writeJson(tmpDir, label + "-seed.json", envA));
    await tabA.waitForFunction((k) => {
      const store = JSON.parse(localStorage.getItem(k) || "{}");
      return Object.keys(store.items || {}).some((id) => {
        const item = store.items[id];
        return item.system === "Rec one" || (item.record && item.record.system === "Rec one");
      });
    }, { timeout: 15000 }, recordsKey);
  }

  async function createTabBWhileDialogOpen(tabA, toolPath, recordsKey, sourceType, label) {
    await waitForInPageConfirm(tabA);
    const tabB = await openSecondTab(toolPath);
    await tabB.bringToFront();
    const envB = validEnvelope();
    envB.identity.context_id = "ctx-" + (label.replace(/[^a-z0-9]/gi, "") + "r2btabid").slice(0, 12);
    envB.confirmed_facts = { system: "Made in tab B extra" };
    envB.source.source_artifact_type = sourceType;
    await createFromContext(tabB, writeJson(tmpDir, label + "-b.json", envB));
    await tabB.waitForFunction((k) => {
      const store = JSON.parse(localStorage.getItem(k) || "{}");
      return Object.keys(store.items || {}).some((id) => {
        const item = store.items[id];
        return item.system === "Made in tab B extra" || (item.record && item.record.system === "Made in tab B extra");
      });
    }, { timeout: 15000 }, recordsKey);
    return tabB;
  }

  async function assertDialogStaleRefuse(tabA, recordsKey, storeKey, label, extra) {
    await tabA.bringToFront();
    check(label + " in-page confirm still open", (await inPageConfirmState(tabA)) != null);
    await clickInPageConfirm(tabA, "accept");
    await new Promise((r) => setTimeout(r, 500));
    const after = await readStores(tabA, recordsKey, storeKey);
    check(label + " refuses mutation and shows stale warning", after.warning, JSON.stringify(after));
    check(label + " keeps Tab B extra record", after.systems.indexOf("Made in tab B extra") !== -1, JSON.stringify(after.systems));
    check(label + " keeps Rec one", after.systems.indexOf("Rec one") !== -1, JSON.stringify(after.systems));
    if (extra) extra(after);
    return after;
  }

  async function r2DeleteDuringConfirm(toolPath, recordsKey, storeKey, sourceType, label) {
    const tabA = await openTool(browser, base, toolPath, []);
    await seedTabARecord(tabA, recordsKey, sourceType, label + "del");
    await tabA.bringToFront();
    await tabA.click("#btn-delete-local-record");
    const tabB = await createTabBWhileDialogOpen(tabA, toolPath, recordsKey, sourceType, label + "del");
    await assertDialogStaleRefuse(tabA, recordsKey, storeKey, label + " delete");
    await tabA.close();
    await tabB.close();
  }

  async function r2ResetDuringConfirm(toolPath, recordsKey, storeKey, sourceType, label) {
    const tabA = await openTool(browser, base, toolPath, []);
    await seedTabARecord(tabA, recordsKey, sourceType, label + "rst");
    await tabA.bringToFront();
    await tabA.click("#btn-reset");
    const tabB = await createTabBWhileDialogOpen(tabA, toolPath, recordsKey, sourceType, label + "rst");
    await assertDialogStaleRefuse(tabA, recordsKey, storeKey, label + " reset", function (after) {
      check(label + " reset does not empty Tab B active record", after.activeSystem === "Made in tab B extra", JSON.stringify(after));
    });
    await tabA.close();
    await tabB.close();
  }

  async function r2ImportDuringConfirm(toolPath, recordsKey, storeKey, sourceType, nativeFixture, label) {
    const tabA = await openTool(browser, base, toolPath, []);
    await seedTabARecord(tabA, recordsKey, sourceType, label + "imp");
    await tabA.bringToFront();
    const nativeFile = writeJson(tmpDir, label + "-dialog-import.json", nativeFixture);
    const [chooser] = await Promise.all([
      tabA.waitForFileChooser(),
      tabA.click("#btn-import")
    ]);
    await chooser.accept([nativeFile]);
    const tabB = await createTabBWhileDialogOpen(tabA, toolPath, recordsKey, sourceType, label + "imp");
    await assertDialogStaleRefuse(tabA, recordsKey, storeKey, label + " import", function (after) {
      check(label + " import does not write stale file", after.systems.indexOf("Imported in stale A") === -1 && after.activeSystem !== "Imported in stale A", JSON.stringify(after));
    });
    await tabA.close();
    await tabB.close();
  }

  const dialogNativeAdr = Object.assign(clone(nativeAdr), { system: "Imported in stale A" });
  const dialogNativeRt = Object.assign(clone(nativeRt), { system: "Imported in stale A" });
  await r2DeleteDuringConfirm("/tools/decision-record/", "srf-decision-record-records-v1", "srf-decision-record-v1", "srf-decision-record", "R2-ADR");
  await r2DeleteDuringConfirm("/tools/redteam-scope/", "srf-redteam-scope-records-v1", "srf-redteam-scope-v1", "srf-redteam-scope", "R2-RT");
  await r2ResetDuringConfirm("/tools/decision-record/", "srf-decision-record-records-v1", "srf-decision-record-v1", "srf-decision-record", "R2-ADR");
  await r2ResetDuringConfirm("/tools/redteam-scope/", "srf-redteam-scope-records-v1", "srf-redteam-scope-v1", "srf-redteam-scope", "R2-RT");
  await r2ImportDuringConfirm("/tools/decision-record/", "srf-decision-record-records-v1", "srf-decision-record-v1", "srf-decision-record", dialogNativeAdr, "R2-ADR");
  await r2ImportDuringConfirm("/tools/redteam-scope/", "srf-redteam-scope-records-v1", "srf-redteam-scope-v1", "srf-redteam-scope", dialogNativeRt, "R2-RT");

  async function interceptJsonDownload(page) {
    await page.evaluate(() => {
      window.__json = "";
      const orig = URL.createObjectURL.bind(URL);
      URL.createObjectURL = function (blob) {
        if (blob && blob.type === "application/json") blob.text().then((t) => { window.__json = t; });
        return orig(blob);
      };
    });
  }

  const b3Page = await openTool(browser, base, "/tools/decision-record/", []);
  await b3Page.waitForSelector("#f-system");
  await b3Page.click("#f-system", { clickCount: 3 });
  await b3Page.keyboard.press("Backspace");
  await b3Page.type("#f-system", "Secret Fictional Codename");
  await interceptJsonDownload(b3Page);
  await b3Page.click("#btn-download-context");
  await b3Page.waitForSelector("#dc-export-download", { timeout: 15000 });
  await b3Page.type("#dc-export-boundary", "Fictional plant boundary");
  await b3Page.evaluate(() => {
    const asOf = document.getElementById("dc-export-asof");
    asOf.value = "2026-12-22";
    asOf.dispatchEvent(new Event("change", { bubbles: true }));
    asOf.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await b3Page.click("#dc-fact-model");
  await b3Page.waitForFunction(() => {
    const b = document.getElementById("dc-export-download");
    return b && !b.disabled;
  });
  await b3Page.click("#dc-export-download");
  await b3Page.waitForFunction(() => window.__json, { timeout: 15000 });
  const b3Text = await b3Page.evaluate(() => window.__json);
  check("B3 unchecked system name absent from file", b3Text.indexOf("Secret Fictional Codename") === -1, b3Text.slice(0, 400));
  const b3Obj = JSON.parse(b3Text);
  check("B3 source_local_ref is opaque", b3Obj.source.source_local_ref === "adr-record" || /^ADR-\d+$/.test(b3Obj.source.source_local_ref), b3Obj.source.source_local_ref);
  check("B3 confirmed_facts has only model", Object.keys(b3Obj.confirmed_facts).join(",") === "model", JSON.stringify(b3Obj.confirmed_facts));
  await b3Page.close();

  const b3Long = await openTool(browser, base, "/tools/decision-record/", []);
  const longName = "Fictional " + "N".repeat(140);
  await b3Long.waitForSelector("#f-system");
  await b3Long.click("#f-system", { clickCount: 3 });
  await b3Long.keyboard.press("Backspace");
  await b3Long.type("#f-system", longName);
  await interceptJsonDownload(b3Long);
  await b3Long.click("#btn-download-context");
  await b3Long.waitForSelector("#dc-export-download", { timeout: 15000 });
  await b3Long.type("#dc-export-boundary", "Fictional plant boundary");
  await b3Long.evaluate(() => {
    const asOf = document.getElementById("dc-export-asof");
    asOf.value = "2026-12-22";
    asOf.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await b3Long.click("#dc-fact-model");
  await b3Long.waitForFunction(() => document.getElementById("dc-export-download") && !document.getElementById("dc-export-download").disabled);
  await b3Long.click("#dc-export-download");
  await b3Long.waitForFunction(() => window.__json, { timeout: 15000 });
  const b3LongText = await b3Long.evaluate(() => window.__json);
  check("B3 long unchecked system does not break export", b3LongText.charAt(0) === "{", b3LongText.slice(0, 120));
  check("B3 long system name absent from file", b3LongText.indexOf(longName) === -1);
  await b3Long.close();

  const b2Page = await openTool(browser, base, "/tools/decision-record/", []);
  const toStringEnv = validEnvelope();
  toStringEnv.confirmed_facts.model = "toString";
  await previewFile(b2Page, writeJson(tmpDir, "b2-tostring.json", toStringEnv));
  await b2Page.waitForFunction(() => {
    const n = document.getElementById("dc-preview-live") || document.querySelector("#context-preview-panel p");
    return n && n.textContent;
  }, { timeout: 15000 });
  await b2Page.reload({ waitUntil: "networkidle0", timeout: 60000 });
  await b2Page.waitForSelector("#f-system, #boot-error", { timeout: 30000 });
  const b2Reload = await b2Page.evaluate(() => {
    const boot = document.getElementById("boot-error");
    return {
      bootHidden: !boot || boot.hidden,
      system: (document.getElementById("f-system") || {}).value || "",
      selCount: document.querySelectorAll("#local-record-select option").length
    };
  });
  check("B2 ADR reload stays clean after toString preview", b2Reload.bootHidden && b2Reload.system !== undefined, JSON.stringify(b2Reload));
  await b2Page.close();

  const NATIVE_MAX = 1048576;
  async function oversize(tool, storeKey, existing, ready, label) {
    const page = await openTool(browser, base, tool, existing ? [{ key: storeKey, value: existing }] : []);
    if (tool.indexOf("regulation-discovery") !== -1) {
      await page.waitForFunction(() => window.__srfRegulationDiscoveryTest, { timeout: 30000 });
    }
    await page.evaluate(() => {
      window.__reads = 0;
      const orig = FileReader.prototype.readAsText;
      FileReader.prototype.readAsText = function () {
        window.__reads += 1;
        return orig.apply(this, arguments);
      };
    });
    const overFile = path.join(tmpDir, label + "-over.bin");
    fs.writeFileSync(overFile, Buffer.alloc(NATIVE_MAX + 1, 0x78));
    const before = await page.evaluate((k) => localStorage.getItem(k), storeKey);
    const dialogs = await importChooser(page, "#btn-import", overFile, ["accept"]);
    const reads = await page.evaluate(() => window.__reads);
    const after = await page.evaluate((k) => localStorage.getItem(k), storeKey);
    check(label + " oversize rejected before read", reads === 0 && dialogs.some((d) => d.type === "alert"), JSON.stringify({ reads: reads, dialogs: dialogs }));
    check(label + " oversize storage unchanged", before === after);
    const underFile = path.join(tmpDir, label + "-under.bin");
    fs.writeFileSync(underFile, Buffer.alloc(NATIVE_MAX - 1, 0x7b));
    const beforeReads = await page.evaluate(() => window.__reads);
    await importChooser(page, "#btn-import", underFile, ["accept", "accept"]);
    const afterReads = await page.evaluate(() => window.__reads);
    check(label + " under-limit is read", afterReads > beforeReads);
    await page.close();
  }
  await oversize("/tools/decision-record/", "srf-decision-record-v1", adrExisting, "#f-system", "SL2-N4-ADR");
  await oversize("/tools/redteam-scope/", "srf-redteam-scope-v1", rtExisting, "#f-system", "SL2-N4-RT");

  const rdStore = "cosai-wizard:regulation-discovery:v1";
  const rdExisting = { step: 1, maxStep: 1, inputs: { verticals: ["GENERAL"], description: "Existing fictional description" } };
  const rdPage = await openTool(browser, base, "/tools/regulation-discovery/", [{ key: rdStore, value: rdExisting }]);
  await rdPage.waitForFunction(() => window.__srfRegulationDiscoveryTest, { timeout: 30000 });
  const rdBefore = await rdPage.evaluate((k) => localStorage.getItem(k), rdStore);
  await importChooser(rdPage, "#btn-import", writeJson(tmpDir, "rd01.json", Object.assign(validEnvelope(), { inputs: {} })), ["accept"]);
  const rdAfter = await rdPage.evaluate((k) => localStorage.getItem(k), rdStore);
  check("RD-01 context envelope rejected", rdBefore === rdAfter);
  await rdPage.close();
  const rdOk = await openTool(browser, base, "/tools/regulation-discovery/", []);
  await rdOk.waitForFunction(() => window.__srfRegulationDiscoveryTest, { timeout: 30000 });
  await importChooser(rdOk, "#btn-import", writeJson(tmpDir, "rd02.json", {
    version: 1,
    inputs: { verticals: ["GENERAL"], description: "Fictional discovery inputs", operatingModel: "AI_SAAS" }
  }), ["accept"]);
  const rdStored = JSON.parse(await rdOk.evaluate((k) => localStorage.getItem(k), rdStore) || "{}");
  check("RD-02 genuine RD accepted", rdStored.inputs && rdStored.inputs.description === "Fictional discovery inputs");
  await rdOk.close();
  await oversize("/tools/regulation-discovery/", rdStore, rdExisting, "#btn-import", "SL2-N4-RD");
  await oversize("/tools/policy-pyramid/", "cosai-wizards.policy-pyramid.v1", {
    version: "1.0.0", settingsVersion: 2, entries: [], collapsed: [], autoCascade: true
  }, "#btn-import", "SL2-N4-PP");

  const protoPage = await openTool(browser, base, "/tools/decision-record/", []);
  const protoRaw = "{\n  \"__proto__\": {\"polluted\": \"yes\"},\n  \"system\": \"Fictional Invoice Copilot\",\n  \"org\": \"x\",\n  \"vendor\": \"\",\n  \"model\": \"AI-SaaS\",\n  \"vertical\": \"\",\n  \"autonomy\": \"\",\n  \"override\": \"\",\n  \"layers\": {\"L1\": {\"ownerType\": \"other\", \"otherName\": \"A\", \"supporting\": \"\"}},\n  \"gaps\": \"\",\n  \"decision\": \"Not decided\",\n  \"date\": \"2026-12-01\",\n  \"approver\": \"\",\n  \"review\": \"\"\n}";
  await importChooser(protoPage, "#btn-import", writeRaw(tmpDir, "mal07.json", protoRaw), ["accept", "accept"]);
  const polluted = await protoPage.evaluate(() => Object.prototype.polluted);
  check("MAL-07 native ADR Object.prototype unchanged", polluted == null, String(polluted));
  await protoPage.close();

  const mal5rt = await openTool(browser, base, "/tools/redteam-scope/", []);
  const deepRt = Object.assign(clone(nativeRt), { extra_deep: deepNest(64) });
  await importChooser(mal5rt, "#btn-import", writeJson(tmpDir, "mal05rt.json", deepRt), ["accept", "accept"]);
  const storedRt = JSON.parse(await mal5rt.evaluate(() => localStorage.getItem("srf-redteam-scope-v1") || "{}"));
  check("MAL-05 native RT drops extra_deep", storedRt.extra_deep == null && mal5rt.__pageErrors.length === 0, JSON.stringify(storedRt.extra_deep));
  await mal5rt.close();
}

async function run() {
  unitTests();
  const chrome = chromePath();
  if (!chrome) {
    check("Chrome is available for Phase 2 browser checks", false, "set CHROME_PATH");
    return;
  }
  let puppeteer;
  try {
    puppeteer = require(PUPPETEER);
  } catch (err) {
    check("puppeteer-core is available", false, err.message);
    return;
  }
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "s42-phase2-"));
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
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run().then(() => {
  if (failed) {
    console.log(failed + " failed");
    process.exit(1);
  }
  console.log("All Phase 2 deployment context checks passed");
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
