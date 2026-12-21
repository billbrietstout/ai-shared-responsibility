#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");
const ARTIFACT_DIR = process.env.CT01_ARTIFACT_DIR
  ? path.resolve(process.env.CT01_ARTIFACT_DIR)
  : "";

let failed = 0;
function check(name, cond, detail) {
  if (cond) console.log("PASS " + name);
  else {
    failed += 1;
    console.log("FAIL " + name + (detail ? " " + detail : ""));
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

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function stripDiscriminators(record) {
  const next = clone(record);
  delete next.artifact_type;
  delete next.schema_version;
  return next;
}

function writeJson(dir, name, value) {
  const file = path.join(dir, name);
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
  return file;
}

function redteamLayers(authPrefix) {
  return {
    L1: { ownerType: "customer", otherName: "", authRef: "" },
    L2: { ownerType: "customer", otherName: "", authRef: "" },
    L3: { ownerType: "other", otherName: "Example Application Team", authRef: authPrefix + "-L3" },
    L4: { ownerType: "provider", otherName: "", authRef: authPrefix + "-L4" },
    L5: { ownerType: "provider", otherName: "", authRef: authPrefix + "-L5" }
  };
}

function adrLayers(supporting) {
  return {
    L1: { ownerType: "customer", otherName: "", supporting: supporting || "Example Legal" },
    L2: { ownerType: "other", otherName: "Example Data Office", supporting: "" },
    L3: { ownerType: "other", otherName: "Example Application Team", supporting: "" },
    L4: { ownerType: "provider", otherName: "", supporting: "" },
    L5: { ownerType: "provider", otherName: "", supporting: "" }
  };
}

function redteamState(extra) {
  return Object.assign({
    system: "Fictional O2C Invoice Copilot",
    org: "Example Manufacturing Co",
    vendor: "Example Cloud AI",
    testers: "Example Red Team LLC",
    model: "Agent-PaaS",
    vertical: "manufacturing",
    autonomy: "L3",
    autonomyLevel: "L3",
    window: "2026-08-04 to 2026-08-15",
    layers: redteamLayers("AUTH-EXAMPLE-2026-01"),
    evidenceNotes: "Keep the prompt log.",
    gaps: "No production data.",
    decision: "Approved",
    date: "2026-01-15",
    approver: "Alex Rivera",
    review: "2026-07-15",
    modelOwnership: "",
    deploymentCharacteristics: [],
    overrideTier: "T4",
    interventionContact: "Alex Rivera",
    inventoryRef: "INV-EXAMPLE-1",
    inventoryLastReviewed: "2026-01-10",
    contractClauseRef: "",
    includedExcludedThreats: [],
    includedExcludedVertical: "",
    providerEnforcedTermination: "unknown",
    l5OwnerNeedsReconfirmation: false,
    oversightLevelsVersion: "1.1"
  }, extra || {});
}

function adrState(extra) {
  return Object.assign({
    system: "Fictional O2C Invoice Copilot",
    org: "Example Manufacturing Co",
    vendor: "Example Cloud AI",
    model: "Agent-PaaS",
    vertical: "manufacturing",
    autonomy: "L3",
    override: "T3",
    layers: adrLayers("Example Legal"),
    gaps: "Fictional gap text",
    decision: "Approved with conditions",
    date: "2026-01-15",
    approver: "Alex Rivera",
    review: "2026-07-15",
    modelOwnership: "",
    l5OwnerNeedsReconfirmation: false
  }, extra || {});
}

async function openTool(browser, base, toolPath, storeKey, saved) {
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err && err.message ? err.message : err)));
  await page.setViewport({ width: 1280, height: 900 });
  await page.evaluateOnNewDocument((key, value) => {
    localStorage.clear();
    if (value) localStorage.setItem(key, JSON.stringify(value));
  }, storeKey, saved || null);
  await page.goto(base + toolPath, { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForSelector("#f-system", { timeout: 30000 });
  page.__pageErrors = pageErrors;
  return page;
}

async function snapshot(page, storeKey, fields) {
  return page.evaluate((key, ids) => {
    const ui = {};
    ids.forEach((id) => {
      const node = document.querySelector(id);
      ui[id] = node ? node.value : null;
    });
    return {
      storage: localStorage.getItem(key),
      ui: ui
    };
  }, storeKey, fields);
}

async function exportJson(page, buttonSelector) {
  await page.evaluate(() => {
    window.__json = "";
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (blob) {
      if (blob && blob.type === "application/json") {
        blob.text().then((text) => { window.__json = text; });
      }
      return orig(blob);
    };
  });
  await page.click(buttonSelector);
  await page.waitForFunction(() => window.__json, { timeout: 15000 });
  return JSON.parse(await page.evaluate(() => window.__json));
}

async function importFile(page, file, dialogPlan) {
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
    page.click("#btn-import")
  ]);
  await chooser.accept([file]);
  const started = Date.now();
  while (Date.now() - started < 2500) {
    if (dialogs.length) break;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  await new Promise((resolve) => setTimeout(resolve, 250));
  page.off("dialog", handler);
  return dialogs;
}

function storageEquals(before, after) {
  return before.storage === after.storage && JSON.stringify(before.ui) === JSON.stringify(after.ui);
}

async function run() {
  const chrome = chromePath();
  if (!chrome) {
    check("Chrome is available for CT-01 import guard checks", false, "set CHROME_PATH");
    return;
  }
  let puppeteer;
  try {
    puppeteer = require(PUPPETEER);
  } catch (err) {
    check("puppeteer-core is available", false, err.message);
    return;
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ct01-import-guards-"));
  const server = await serve();
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });
  const base = "http://127.0.0.1:" + server.address().port;
  const redteamFields = ["#f-system", "#f-org", "#f-approver", "#f-decision", "#f-model"];
  const adrFields = ["#f-system", "#f-org", "#f-approver", "#f-decision", "#f-model", "#f-override"];

  try {
    const redteamPage = await openTool(browser, base, "/tools/redteam-scope/", "srf-redteam-scope-v1", redteamState());
    const redteamCurrent = await exportJson(redteamPage, "#btn-export");
    check("Red Team current export includes artifact_type srf-redteam-scope",
      redteamCurrent.artifact_type === "srf-redteam-scope");
    check("Red Team current export includes schema_version 1.0",
      redteamCurrent.schema_version === "1.0");
    check("Red Team current export keeps native fields",
      redteamCurrent.system === "Fictional O2C Invoice Copilot" &&
      redteamCurrent.testers === "Example Red Team LLC" &&
      redteamCurrent.overrideTier === "T4" &&
      redteamCurrent.layers.L4.authRef === "AUTH-EXAMPLE-2026-01-L4");
    await redteamPage.close();

    const redteamSelfPage = await openTool(
      browser, base, "/tools/redteam-scope/", "srf-redteam-scope-v1",
      redteamState({
        model: "Self-Managed",
        modelOwnership: "external_supplier",
        layers: {
          L1: { ownerType: "customer", otherName: "", authRef: "" },
          L2: { ownerType: "customer", otherName: "", authRef: "" },
          L3: { ownerType: "customer", otherName: "", authRef: "" },
          L4: { ownerType: "customer", otherName: "", authRef: "" },
          L5: { ownerType: "other", otherName: "Example Model Supplier", authRef: "AUTH-EXAMPLE-2026-01-L5" }
        }
      })
    );
    const redteamSelfCurrent = await exportJson(redteamSelfPage, "#btn-export");
    check("Red Team Self-Managed export includes artifact discriminators and modelOwnership",
      redteamSelfCurrent.artifact_type === "srf-redteam-scope" &&
      redteamSelfCurrent.schema_version === "1.0" &&
      redteamSelfCurrent.model === "Self-Managed" &&
      redteamSelfCurrent.modelOwnership === "external_supplier");
    await redteamSelfPage.close();

    const adrPage = await openTool(browser, base, "/tools/decision-record/", "srf-decision-record-v1", adrState());
    const adrCurrent = await exportJson(adrPage, "#btn-export");
    check("ADR current export includes artifact_type srf-decision-record",
      adrCurrent.artifact_type === "srf-decision-record");
    check("ADR current export includes schema_version 1.0",
      adrCurrent.schema_version === "1.0");
    check("ADR current export keeps native fields",
      adrCurrent.system === "Fictional O2C Invoice Copilot" &&
      adrCurrent.override === "T3" &&
      adrCurrent.layers.L1.supporting === "Example Legal" &&
      adrCurrent.decision === "Approved with conditions");
    await adrPage.close();

    const adrSelfPage = await openTool(
      browser, base, "/tools/decision-record/", "srf-decision-record-v1",
      adrState({
        model: "Self-Managed",
        modelOwnership: "customer_owned",
        layers: {
          L1: { ownerType: "customer", otherName: "", supporting: "Example Legal" },
          L2: { ownerType: "customer", otherName: "", supporting: "" },
          L3: { ownerType: "customer", otherName: "", supporting: "" },
          L4: { ownerType: "customer", otherName: "", supporting: "" },
          L5: { ownerType: "customer", otherName: "", supporting: "" }
        }
      })
    );
    const adrSelfCurrent = await exportJson(adrSelfPage, "#btn-export");
    check("ADR Self-Managed export includes artifact discriminators and modelOwnership",
      adrSelfCurrent.artifact_type === "srf-decision-record" &&
      adrSelfCurrent.schema_version === "1.0" &&
      adrSelfCurrent.model === "Self-Managed" &&
      adrSelfCurrent.modelOwnership === "customer_owned");
    await adrSelfPage.close();

    const redteamLegacy = stripDiscriminators(redteamCurrent);
    const redteamLegacyAutonomy = stripDiscriminators(redteamCurrent);
    delete redteamLegacyAutonomy.autonomyLevel;
    const redteamSelfLegacy = stripDiscriminators(redteamSelfCurrent);
    const adrLegacy = stripDiscriminators(adrCurrent);
    const adrSelfLegacy = stripDiscriminators(adrSelfCurrent);
    const adrExample = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/decision-record/srf-decision-record-example.json"), "utf8"));
    const redteamExample = {
      system: "Claims triage assistant",
      org: "Example Insurance Co",
      vendor: "Acme AI Platform",
      testers: "Internal red team",
      model: "AI-SaaS",
      vertical: "insurance",
      autonomy: "L3",
      window: "2026-08-04 to 2026-08-15",
      layers: {
        L3: { ownerType: "customer", otherName: "", authRef: "" },
        L4: { ownerType: "provider", otherName: "", authRef: "Vendor letter 2026-1042" }
      },
      evidenceNotes: "Retain prompts and outputs per corporate IR policy.",
      gaps: "No production customer PII; staging tenant only.",
      decision: "Approved with conditions",
      date: "2026-08-01",
      approver: "J. Rivera, AI System Governance lead",
      review: "2026-11-01"
    };
    const redteamWithOverride = Object.assign(clone(redteamLegacy), { override: redteamLegacy.overrideTier || "T4" });
    const threatModel = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/threat-model/example-o2c.json"), "utf8"));
    const regulationDiscovery = {
      version: 1,
      inputs: {
        verticals: ["GENERAL"],
        operatingModel: "AI_SAAS",
        autonomyLevel: "L2",
        description: "Fictional discovery inputs"
      }
    };

    async function acceptNative(toolPath, storeKey, fields, fixture, expect, label) {
      const page = await openTool(browser, base, toolPath, storeKey, null);
      const file = writeJson(tmpDir, label.replace(/[^a-z0-9]+/gi, "-") + ".json", fixture);
      const dialogs = await importFile(page, file, ["accept", "accept"]);
      await page.waitForFunction((sel, value) => {
        const node = document.querySelector(sel);
        return node && node.value === value;
      }, { timeout: 15000 }, "#f-system", expect.system);
      const after = await snapshot(page, storeKey, fields);
      const stored = after.storage ? JSON.parse(after.storage) : {};
      check(label + " imports into the same tool",
        after.ui["#f-system"] === expect.system && stored.system === expect.system,
        JSON.stringify({ ui: after.ui, storedSystem: stored.system, dialogs: dialogs }));
      if (expect.model) {
        check(label + " restores operating model", after.ui["#f-model"] === expect.model, after.ui["#f-model"]);
      }
      if (expect.approver) {
        check(label + " restores approver", stored.approver === expect.approver, stored.approver);
      }
      if (expect.authRef) {
        check(label + " restores authorization reference",
          stored.layers && stored.layers.L4 && stored.layers.L4.authRef === expect.authRef,
          JSON.stringify(stored.layers && stored.layers.L4));
      }
      if (expect.supporting) {
        check(label + " restores supporting parties",
          stored.layers && stored.layers.L1 && stored.layers.L1.supporting === expect.supporting,
          JSON.stringify(stored.layers && stored.layers.L1));
      }
      if (expect.modelOwnership) {
        check(label + " restores modelOwnership", stored.modelOwnership === expect.modelOwnership, stored.modelOwnership);
      }
      if (expect.legacyAutonomyAlert) {
        check(label + " shows the legacy autonomy alert",
          dialogs.some((d) => d.message.indexOf("legacy autonomy key") !== -1),
          JSON.stringify(dialogs));
      }
      check(label + " raises no uncaught page error", page.__pageErrors.length === 0, page.__pageErrors.join(" | "));
      await page.close();
    }

    await acceptNative("/tools/redteam-scope/", "srf-redteam-scope-v1", redteamFields, redteamCurrent, {
      system: "Fictional O2C Invoice Copilot",
      model: "Agent-PaaS",
      approver: "Alex Rivera",
      authRef: "AUTH-EXAMPLE-2026-01-L4"
    }, "Red Team current export");
    await acceptNative("/tools/redteam-scope/", "srf-redteam-scope-v1", redteamFields, redteamSelfCurrent, {
      system: "Fictional O2C Invoice Copilot",
      model: "Self-Managed",
      modelOwnership: "external_supplier"
    }, "Red Team current Self-Managed export");
    await acceptNative("/tools/redteam-scope/", "srf-redteam-scope-v1", redteamFields, redteamLegacy, {
      system: "Fictional O2C Invoice Copilot",
      model: "Agent-PaaS",
      authRef: "AUTH-EXAMPLE-2026-01-L4"
    }, "Red Team legacy export");
    await acceptNative("/tools/redteam-scope/", "srf-redteam-scope-v1", redteamFields, redteamLegacyAutonomy, {
      system: "Fictional O2C Invoice Copilot",
      legacyAutonomyAlert: true
    }, "Red Team legacy autonomy key export");
    await acceptNative("/tools/redteam-scope/", "srf-redteam-scope-v1", redteamFields, redteamSelfLegacy, {
      system: "Fictional O2C Invoice Copilot",
      model: "Self-Managed",
      modelOwnership: "external_supplier"
    }, "Red Team legacy Self-Managed export");
    await acceptNative("/tools/redteam-scope/", "srf-redteam-scope-v1", redteamFields, redteamExample, {
      system: "Claims triage assistant",
      model: "AI-SaaS",
      legacyAutonomyAlert: true
    }, "Red Team documented legacy example");

    await acceptNative("/tools/decision-record/", "srf-decision-record-v1", adrFields, adrCurrent, {
      system: "Fictional O2C Invoice Copilot",
      model: "Agent-PaaS",
      approver: "Alex Rivera",
      supporting: "Example Legal"
    }, "ADR current export");
    await acceptNative("/tools/decision-record/", "srf-decision-record-v1", adrFields, adrSelfCurrent, {
      system: "Fictional O2C Invoice Copilot",
      model: "Self-Managed",
      modelOwnership: "customer_owned"
    }, "ADR current Self-Managed export");
    await acceptNative("/tools/decision-record/", "srf-decision-record-v1", adrFields, adrLegacy, {
      system: "Fictional O2C Invoice Copilot",
      supporting: "Example Legal"
    }, "ADR legacy export");
    await acceptNative("/tools/decision-record/", "srf-decision-record-v1", adrFields, adrSelfLegacy, {
      system: "Fictional O2C Invoice Copilot",
      model: "Self-Managed",
      modelOwnership: "customer_owned"
    }, "ADR legacy Self-Managed export");
    await acceptNative("/tools/decision-record/", "srf-decision-record-v1", adrFields, adrExample, {
      system: "Claims triage assistant",
      model: "AI-PaaS",
      supporting: "Legal"
    }, "ADR pre-appendix example export");

    async function rejectImport(toolPath, storeKey, fields, existing, fixture, label) {
      const page = await openTool(browser, base, toolPath, storeKey, existing);
      const before = await snapshot(page, storeKey, fields);
      const file = writeJson(tmpDir, label.replace(/[^a-z0-9]+/gi, "-") + ".json", fixture);
      const dialogs = await importFile(page, file, ["accept", "accept", "accept"]);
      const after = await snapshot(page, storeKey, fields);
      const confirms = dialogs.filter((d) => d.type === "confirm");
      const alerts = dialogs.filter((d) => d.type === "alert");
      check(label + " is rejected", alerts.length >= 1, JSON.stringify(dialogs));
      check(label + " does not prompt to replace", confirms.length === 0, JSON.stringify(dialogs));
      check(label + " leaves storage and UI unchanged", storageEquals(before, after),
        JSON.stringify({ before: before, after: after }));
      check(label + " raises no uncaught page error", page.__pageErrors.length === 0, page.__pageErrors.join(" | "));
      if (alerts[0]) {
        check(label + " alert uses plain language without em or en dashes",
          alerts[0].message.indexOf("\u2014") === -1 && alerts[0].message.indexOf("\u2013") === -1,
          alerts[0].message);
      }
      await page.close();
    }

    const existingRedteam = redteamState({
      system: "Existing scoping record",
      testers: "Existing testers",
      layers: redteamLayers("AUTH-EXISTING")
    });
    const existingAdr = adrState({
      system: "Existing Decision Record",
      approver: "Existing Approver"
    });

    await rejectImport("/tools/redteam-scope/", "srf-redteam-scope-v1", redteamFields, null, adrCurrent, "ADR current into clean Red Team");
    await rejectImport("/tools/redteam-scope/", "srf-redteam-scope-v1", redteamFields, existingRedteam, adrCurrent, "ADR current into existing Red Team");
    await rejectImport("/tools/redteam-scope/", "srf-redteam-scope-v1", redteamFields, null, adrLegacy, "ADR legacy into clean Red Team");
    await rejectImport("/tools/redteam-scope/", "srf-redteam-scope-v1", redteamFields, existingRedteam, adrLegacy, "ADR legacy into existing Red Team");
    await rejectImport("/tools/redteam-scope/", "srf-redteam-scope-v1", redteamFields, null, adrSelfCurrent, "ADR Self-Managed into Red Team");

    await rejectImport("/tools/decision-record/", "srf-decision-record-v1", adrFields, null, redteamCurrent, "Red Team current into clean ADR");
    await rejectImport("/tools/decision-record/", "srf-decision-record-v1", adrFields, existingAdr, redteamCurrent, "Red Team current into existing ADR");
    await rejectImport("/tools/decision-record/", "srf-decision-record-v1", adrFields, null, redteamLegacy, "Red Team legacy into clean ADR");
    await rejectImport("/tools/decision-record/", "srf-decision-record-v1", adrFields, existingAdr, redteamLegacy, "Red Team legacy into existing ADR");
    await rejectImport("/tools/decision-record/", "srf-decision-record-v1", adrFields, null, redteamWithOverride, "Red Team legacy with override into clean ADR");
    await rejectImport("/tools/decision-record/", "srf-decision-record-v1", adrFields, existingAdr, redteamWithOverride, "Red Team legacy with override into existing ADR");
    await rejectImport("/tools/decision-record/", "srf-decision-record-v1", adrFields, null, redteamSelfCurrent, "Red Team Self-Managed into ADR");

    const arbitrary = [
      ["empty object", {}],
      ["null", null],
      ["array", [1, 2]],
      ["string", "hello"],
      ["number", 7],
      ["boolean", true],
      ["Threat Model", threatModel],
      ["Regulation Discovery", regulationDiscovery],
      ["partial decision fields", { decision: "Approved", approver: "Alex Rivera", note: "not a native record" }]
    ];
    for (const pair of arbitrary) {
      await rejectImport("/tools/redteam-scope/", "srf-redteam-scope-v1", redteamFields, existingRedteam, pair[1], pair[0] + " into Red Team");
      await rejectImport("/tools/decision-record/", "srf-decision-record-v1", adrFields, existingAdr, pair[1], pair[0] + " into ADR");
    }

    await rejectImport("/tools/redteam-scope/", "srf-redteam-scope-v1", redteamFields, null,
      Object.assign(clone(redteamLegacy), { artifact_type: 12 }),
      "non-string artifact_type into Red Team");
    await rejectImport("/tools/decision-record/", "srf-decision-record-v1", adrFields, null,
      Object.assign(clone(adrLegacy), { artifact_type: ["srf-decision-record"] }),
      "non-string artifact_type into ADR");
    await rejectImport("/tools/redteam-scope/", "srf-redteam-scope-v1", redteamFields, null,
      Object.assign(clone(redteamLegacy), { artifact_type: "unknown-artifact" }),
      "unknown artifact_type into Red Team");
    await rejectImport("/tools/decision-record/", "srf-decision-record-v1", adrFields, null,
      Object.assign(clone(adrLegacy), { artifact_type: "unknown-artifact" }),
      "unknown artifact_type into ADR");

    async function replaceCancel(toolPath, storeKey, fields, existing, incoming, expectSystem, label) {
      const page = await openTool(browser, base, toolPath, storeKey, existing);
      const before = await snapshot(page, storeKey, fields);
      const file = writeJson(tmpDir, label.replace(/[^a-z0-9]+/gi, "-") + ".json", incoming);
      const dialogs = await importFile(page, file, ["dismiss"]);
      const afterCancel = await snapshot(page, storeKey, fields);
      check(label + " cancel keeps the existing record",
        dialogs.some((d) => d.type === "confirm") && storageEquals(before, afterCancel),
        JSON.stringify({ dialogs: dialogs, after: afterCancel }));
      const dialogsAccept = await importFile(page, file, ["accept", "accept"]);
      await page.waitForFunction((value) => {
        const node = document.querySelector("#f-system");
        return node && node.value === value;
      }, { timeout: 15000 }, expectSystem);
      const afterAccept = await snapshot(page, storeKey, fields);
      check(label + " accepted replace loads the imported record",
        afterAccept.ui["#f-system"] === expectSystem,
        JSON.stringify({ dialogs: dialogsAccept, ui: afterAccept.ui }));
      await page.close();
    }

    await replaceCancel(
      "/tools/redteam-scope/", "srf-redteam-scope-v1", redteamFields,
      existingRedteam, redteamCurrent, "Fictional O2C Invoice Copilot",
      "Red Team valid replace"
    );
    await replaceCancel(
      "/tools/decision-record/", "srf-decision-record-v1", adrFields,
      existingAdr, adrCurrent, "Fictional O2C Invoice Copilot",
      "ADR valid replace"
    );

    async function resetTool(toolPath, storeKey, existing, confirmText, label) {
      const page = await openTool(browser, base, toolPath, storeKey, existing);
      const dialogs = [];
      page.on("dialog", async (dialog) => {
        dialogs.push(dialog.message());
        await dialog.accept();
      });
      await page.click("#btn-reset");
      await page.waitForFunction(() => {
        const node = document.querySelector("#f-system");
        return node && node.value === "";
      }, { timeout: 15000 });
      const stored = await page.evaluate((key) => localStorage.getItem(key), storeKey);
      const parsed = stored ? JSON.parse(stored) : {};
      check(label + " reset asks for confirmation and clears the form",
        dialogs.some((message) => message === confirmText) && parsed.system === "",
        JSON.stringify({ dialogs: dialogs, system: parsed.system }));
      await page.close();
    }

    await resetTool(
      "/tools/redteam-scope/", "srf-redteam-scope-v1", existingRedteam,
      "Clear this scoping record and start over?",
      "Red Team"
    );
    await resetTool(
      "/tools/decision-record/", "srf-decision-record-v1", existingAdr,
      "Clear every field in this Decision Record? You can undo this one time.",
      "ADR"
    );

    if (ARTIFACT_DIR) {
      fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
      const shotRedteam = await openTool(browser, base, "/tools/redteam-scope/", "srf-redteam-scope-v1", null);
      await shotRedteam.screenshot({
        path: path.join(ARTIFACT_DIR, "ct01-redteam-scope-1280.png"),
        fullPage: false
      });
      await shotRedteam.close();
      const shotAdr = await openTool(browser, base, "/tools/decision-record/", "srf-decision-record-v1", null);
      await shotAdr.screenshot({
        path: path.join(ARTIFACT_DIR, "ct01-decision-record-1280.png"),
        fullPage: false
      });
      await shotAdr.close();
    }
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
  console.log("All CT-01 import guard checks passed");
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
