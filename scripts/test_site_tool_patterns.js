#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");
const ARTIFACT_DIR = process.env.S40_SCREENSHOT_DIR || path.join(os.tmpdir(), "s40-site-tool-patterns");
const CONTROLS_DATA = JSON.parse(
  fs.readFileSync(path.join(ROOT, "tools/controls-assessment/data.json"), "utf8")
);
const LAYER_IDS = ["l1", "l2", "l3", "l4", "l5"];

let failed = 0;
function check(name, cond, detail) {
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

function pdfText(file) {
  return execFileSync("python3", ["-c",
    "from pypdf import PdfReader\n" +
    "print('\\n'.join((p.extract_text() or '') for p in PdfReader(" + JSON.stringify(file) + ").pages))\n"
  ], { encoding: "utf8" });
}

function emptyControlsState() {
  return {
    aitype: null,
    deployment: null,
    stage: null,
    datasensitivity: [],
    l1: {}, l2: {}, l3: {}, l4: {}, l5: {},
    owasp: {},
    completedPhases: [1, 2, 3, 4, 5, 6, 7],
    migrated: {}
  };
}

function setAllRequiredLayer(state, val) {
  LAYER_IDS.forEach((layer) => {
    (CONTROLS_DATA.controls[layer] || []).forEach((ctrl) => {
      if (ctrl.optional) return;
      state[layer][ctrl.id] = val;
    });
  });
}

function setAllOwasp(state, val) {
  CONTROLS_DATA.owasp.forEach((item) => {
    state.owasp[item.id] = val;
  });
}

function score21Inputs() {
  return {
    verticals: ["GENERAL"],
    deployment: "EU_MARKET",
    euNotApplicable: false,
    euEstablished: false,
    euExclusion: "none",
    assetType: "APPLICATION",
    description: "",
    businessFunction: "OTHER",
    euEntity: "",
    operatingModel: "AI_SAAS",
    autonomyLevel: "L0",
    decisionsAffectingPeople: false,
    interactsWithEndUsers: false,
    dataTypes: [],
    euResidentsData: "Unknown",
    euTransparencyTypes: [],
    expectedRiskLevel: "LOW",
    vulnerablePopulations: false
  };
}

function score100Inputs() {
  return {
    verticals: ["HEALTHCARE"],
    deployment: "EU_MARKET",
    euNotApplicable: false,
    euEstablished: false,
    euExclusion: "none",
    assetType: "MODEL",
    description: "",
    businessFunction: "HEALTHCARE",
    euEntity: "PROVIDER",
    operatingModel: "AI_SAAS",
    autonomyLevel: "L4",
    decisionsAffectingPeople: true,
    interactsWithEndUsers: true,
    dataTypes: ["PII"],
    euResidentsData: "Yes",
    euTransparencyTypes: [],
    expectedRiskLevel: "CRITICAL",
    vulnerablePopulations: true
  };
}

function expectedMediumScore21Inputs() {
  const i = score21Inputs();
  i.deployment = "US_ONLY";
  i.expectedRiskLevel = "MEDIUM";
  return i;
}

async function waitReady(page, flag) {
  await page.waitForFunction((name) => typeof window[name] === "object", { timeout: 30000 }, flag);
}

async function capturePdf(page, hookOrSelector, outName) {
  page.removeAllListeners("dialog");
  page.on("dialog", async (dialog) => { await dialog.accept(); });
  await page.evaluate(() => {
    window.__pdfBase64 = "";
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (blob) {
      if (blob && blob.type === "application/pdf") {
        blob.arrayBuffer().then((buf) => {
          const bytes = new Uint8Array(buf);
          let binary = "";
          const chunk = 0x8000;
          for (let i = 0; i < bytes.length; i += chunk) {
            binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
          }
          window.__pdfBase64 = btoa(binary);
        });
      }
      return orig(blob);
    };
  });
  if (hookOrSelector.indexOf("#") === 0) {
    await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (el) el.click();
    }, hookOrSelector);
  } else {
    await page.evaluate((name) => {
      const hook = window[name];
      if (hook && typeof hook.generatePDF === "function") hook.generatePDF();
    }, hookOrSelector);
  }
  await page.waitForFunction(() => window.__pdfBase64, { timeout: 20000 });
  const b64 = await page.evaluate(() => window.__pdfBase64);
  const file = path.join(os.tmpdir(), outName);
  fs.writeFileSync(file, Buffer.from(b64, "base64"));
  return pdfText(file);
}

async function exportJsonClick(page, selector) {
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
  await page.click(selector);
  await page.waitForFunction(() => window.__json, { timeout: 15000 });
  return JSON.parse(await page.evaluate(() => window.__json));
}

function runDrift(file) {
  try {
    const out = execFileSync("node", [path.join(ROOT, "scripts/check_lifecycle_routing_drift.js"), file], {
      encoding: "utf8"
    });
    return { ok: true, out };
  } catch (err) {
    return { ok: false, out: String(err.stdout || "") + String(err.stderr || "") };
  }
}

async function run() {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  const chrome = chromePath();
  if (!chrome) throw new Error("Chrome not found");
  const puppeteer = require(PUPPETEER);
  const server = await serve();
  const port = server.address().port;
  const origin = "http://127.0.0.1:" + port;
  const browser = await puppeteer.launch({
    executablePath: chrome,
    args: ["--no-sandbox", "--disable-gpu", "--font-render-hinting=none"]
  });

  try {
    const controlsPage = await browser.newPage();
    await controlsPage.setViewport({ width: 1280, height: 900 });
    await controlsPage.goto(origin + "/tools/controls-assessment/", { waitUntil: "networkidle0", timeout: 60000 });
    await waitReady(controlsPage, "__srfControlsAssessmentTest");

    const three = emptyControlsState();
    three.l1.l1c1 = "yes";
    three.l1.l1c2 = "yes";
    three.l1.l1c3 = "yes";
    await controlsPage.evaluate((snap) => window.__srfControlsAssessmentTest.hydrate(snap), three);
    const threeUi = await controlsPage.evaluate(() => ({
      interp: document.getElementById("score-interp").textContent,
      unanswered: document.getElementById("unanswered-note").textContent,
      hidden: document.getElementById("unanswered-note").hidden,
      search: location.search,
      hash: location.hash
    }));
    check("controls 3-of-47 unanswered note", threeUi.unanswered === "44 controls not answered." && !threeUi.hidden);
    check("controls 3-of-47 provisional label", threeUi.interp === "Action needed (provisional)");
    check("controls 3-of-47 no URL state", threeUi.search === "" && threeUi.hash === "");
    await controlsPage.screenshot({
      path: path.join(ARTIFACT_DIR, "s40-controls-assessment-1280.png"),
      fullPage: false
    });

    await controlsPage.waitForSelector("#results-unanswered");
    const threeResults = await controlsPage.evaluate(() => document.getElementById("results-unanswered").textContent);
    check("controls 3-of-47 results wording both cases",
      threeResults.indexOf("Unanswered required controls count as 0.") !== -1 &&
      threeResults.indexOf("Unanswered OWASP Large Language Model (LLM) items are left out of the score.") !== -1 &&
      threeResults.indexOf("44 controls not answered.") !== -1);

    const threeExport = await controlsPage.evaluate(() => window.__srfControlsAssessmentTest.exportPayload());
    check("controls 3-of-47 export counts",
      threeExport.results.required_item_count === 47 &&
      threeExport.results.answered_item_count === 3 &&
      threeExport.results.unanswered_item_count === 44 &&
      threeExport.results.provisional === true &&
      threeExport.results.overall_score === 8 &&
      threeExport.results.posture_label === "Action needed" &&
      threeExport.computed_in_browser === true &&
      threeExport.results.scoring_rule.layer_controls === "unanswered_count_as_0" &&
      threeExport.results.scoring_rule.owasp_items === "unanswered_left_out_of_score");
    check("controls 3-of-47 keeps wizard keys",
      threeExport.wizard === "controls-assessment" && threeExport.version === 3 && threeExport.state.l1.l1c1 === "yes");

    const threePdf = await capturePdf(controlsPage, "__srfControlsAssessmentTest", "controls-three.pdf");
    const threePdfFlat = threePdf.replace(/\s+/g, " ");
    check("controls 3-of-47 PDF provisional",
      threePdfFlat.indexOf("Provisional: 44 controls not answered.") !== -1 &&
      threePdfFlat.indexOf("Unanswered required controls count as 0.") !== -1 &&
      threePdfFlat.indexOf("Unanswered OWASP Large Language Model (LLM) items are left out of the score.") !== -1,
      threePdfFlat.slice(0, 800));

    const layerOnly = emptyControlsState();
    setAllOwasp(layerOnly, "yes");
    layerOnly.l1.l1c1 = "yes";
    await controlsPage.evaluate((snap) => window.__srfControlsAssessmentTest.hydrate(snap), layerOnly);
    const layerText = await controlsPage.evaluate(() => ({
      interp: document.getElementById("score-interp").textContent,
      results: (document.getElementById("results-unanswered") || {}).textContent || ""
    }));
    check("controls only required layer unanswered wording",
      layerText.interp.indexOf("(provisional)") !== -1 &&
      layerText.results.indexOf("Unanswered required controls count as 0.") !== -1 &&
      layerText.results.indexOf("OWASP Large Language Model") === -1);
    const layerPdf = await capturePdf(controlsPage, "__srfControlsAssessmentTest", "controls-layer.pdf");
    check("controls only required layer PDF wording",
      layerPdf.indexOf("Unanswered required controls count as 0.") !== -1 &&
      layerPdf.indexOf("OWASP Large Language Model") === -1);

    const owaspOnly = emptyControlsState();
    setAllRequiredLayer(owaspOnly, "yes");
    await controlsPage.evaluate((snap) => window.__srfControlsAssessmentTest.hydrate(snap), owaspOnly);
    const owaspText = await controlsPage.evaluate(() => ({
      interp: document.getElementById("score-interp").textContent,
      results: (document.getElementById("results-unanswered") || {}).textContent || ""
    }));
    check("controls only OWASP unanswered wording",
      owaspText.interp.indexOf("(provisional)") !== -1 &&
      owaspText.results.indexOf("Unanswered OWASP Large Language Model (LLM) items are left out of the score.") !== -1 &&
      owaspText.results.indexOf("Unanswered required controls count as 0.") === -1);
    const owaspPdf = await capturePdf(controlsPage, "__srfControlsAssessmentTest", "controls-owasp.pdf");
    check("controls only OWASP PDF wording",
      owaspPdf.indexOf("Unanswered OWASP Large Language Model (LLM) items are left out of the score.") !== -1 &&
      owaspPdf.indexOf("Unanswered required controls count as 0.") === -1);

    const both = emptyControlsState();
    both.l1.l1c1 = "yes";
    await controlsPage.evaluate((snap) => window.__srfControlsAssessmentTest.hydrate(snap), both);
    const bothText = await controlsPage.evaluate(() => (document.getElementById("results-unanswered") || {}).textContent || "");
    check("controls both unanswered wording",
      bothText.indexOf("Unanswered required controls count as 0.") !== -1 &&
      bothText.indexOf("Unanswered OWASP Large Language Model (LLM) items are left out of the score.") !== -1);

    const all = emptyControlsState();
    setAllRequiredLayer(all, "yes");
    setAllOwasp(all, "yes");
    await controlsPage.evaluate((snap) => window.__srfControlsAssessmentTest.hydrate(snap), all);
    const allUi = await controlsPage.evaluate(() => ({
      interp: document.getElementById("score-interp").textContent,
      unansweredHidden: document.getElementById("unanswered-note").hidden,
      results: document.getElementById("results-unanswered")
    }));
    check("controls all answered no provisional",
      allUi.interp === "Strong posture" &&
      allUi.unansweredHidden === true &&
      !allUi.results);
    const allExport = await controlsPage.evaluate(() => window.__srfControlsAssessmentTest.exportPayload());
    check("controls all answered export",
      allExport.results.unanswered_item_count === 0 &&
      allExport.results.provisional === false &&
      allExport.results.required_item_count === 47 &&
      allExport.results.answered_item_count === 47);

    const naState = emptyControlsState();
    setAllRequiredLayer(naState, "yes");
    setAllOwasp(naState, "yes");
    naState.l1.l1c7 = "na";
    await controlsPage.evaluate((snap) => window.__srfControlsAssessmentTest.hydrate(snap), naState);
    const naExport = await controlsPage.evaluate(() => window.__srfControlsAssessmentTest.exportPayload());
    check("controls l1c7 na counts as complete",
      naExport.results.unanswered_item_count === 0 &&
      naExport.results.required_item_count === 47 &&
      naExport.results.provisional === false);

    const near70 = emptyControlsState();
    setAllRequiredLayer(near70, "no");
    setAllOwasp(near70, "no");
    let yesLeft = 33;
    LAYER_IDS.forEach((layer) => {
      (CONTROLS_DATA.controls[layer] || []).forEach((ctrl) => {
        if (ctrl.optional) return;
        if (yesLeft > 0) {
          near70[layer][ctrl.id] = "yes";
          yesLeft -= 1;
        }
      });
    });
    CONTROLS_DATA.owasp.forEach((item) => {
      if (yesLeft > 0) {
        near70.owasp[item.id] = "yes";
        yesLeft -= 1;
      }
    });
    await controlsPage.evaluate((snap) => window.__srfControlsAssessmentTest.hydrate(snap), near70);
    await controlsPage.evaluate(() => document.getElementById("phase-header-7").click());
    const near70Ui = await controlsPage.evaluate(() => ({
      score: document.getElementById("ring-val").textContent,
      live: document.getElementById("boundary-note").textContent,
      results: (document.getElementById("results-boundary") || {}).textContent || "",
      export: window.__srfControlsAssessmentTest.exportPayload()
    }));
    check("controls near 70 note",
      near70Ui.score === "70%" &&
      near70Ui.live.indexOf("Gaps identified") !== -1 &&
      near70Ui.live.indexOf("Posture bands at 70 and 40 are site-defined.") !== -1 &&
      near70Ui.results.indexOf("Gaps identified") !== -1 &&
      near70Ui.export.results.near_boundary === true &&
      near70Ui.export.results.boundary_label === "Gaps identified");
    const near70Pdf = await capturePdf(controlsPage, "__srfControlsAssessmentTest", "controls-near70.pdf");
    check("controls near 70 PDF note",
      near70Pdf.indexOf("This result is close to the boundary with Gaps identified.") !== -1 &&
      near70Pdf.indexOf("Posture bands at 70 and 40 are site-defined.") !== -1);

    const near40 = emptyControlsState();
    setAllRequiredLayer(near40, "no");
    setAllOwasp(near40, "no");
    let yes40 = 19;
    LAYER_IDS.forEach((layer) => {
      (CONTROLS_DATA.controls[layer] || []).forEach((ctrl) => {
        if (ctrl.optional) return;
        if (yes40 > 0) {
          near40[layer][ctrl.id] = "yes";
          yes40 -= 1;
        }
      });
    });
    await controlsPage.evaluate((snap) => window.__srfControlsAssessmentTest.hydrate(snap), near40);
    await controlsPage.evaluate(() => document.getElementById("phase-header-7").click());
    const near40Ui = await controlsPage.evaluate(() => ({
      score: document.getElementById("ring-val").textContent,
      live: document.getElementById("boundary-note").textContent,
      export: window.__srfControlsAssessmentTest.exportPayload()
    }));
    check("controls near 40 note",
      near40Ui.score === "40%" &&
      near40Ui.live.indexOf("Action needed") !== -1 &&
      near40Ui.export.results.near_boundary === true);

    const far = emptyControlsState();
    setAllRequiredLayer(far, "yes");
    setAllOwasp(far, "yes");
    await controlsPage.evaluate((snap) => window.__srfControlsAssessmentTest.hydrate(snap), far);
    const farUi = await controlsPage.evaluate(() => ({
      hidden: document.getElementById("boundary-note").hidden,
      export: window.__srfControlsAssessmentTest.exportPayload()
    }));
    check("controls far from boundary has no note",
      farUi.hidden === true &&
      farUi.export.results.near_boundary === false &&
      farUi.export.results.boundary_label === null);

    const oldExport = {
      wizard: "controls-assessment",
      version: 3,
      exportedAt: "2026-01-01T00:00:00.000Z",
      state: three
    };
    await controlsPage.evaluate((snap) => window.__srfControlsAssessmentTest.hydrate(snap.state), oldExport);
    const imported = await controlsPage.evaluate(() => window.__srfControlsAssessmentTest.exportPayload());
    check("controls old export import restores answers", imported.state.l1.l1c1 === "yes" && imported.state.l1.l1c2 === "yes");

    await controlsPage.setViewport({ width: 390, height: 844 });
    const ov390 = await controlsPage.evaluate(() => ({
      body: document.documentElement.scrollWidth <= window.innerWidth + 1,
      note: document.getElementById("unanswered-note").getBoundingClientRect().width <= window.innerWidth
    }));
    check("controls 390px no overflow", ov390.body);
    await controlsPage.setViewport({ width: 320, height: 720 });
    const ov320 = await controlsPage.evaluate(() => {
      const notes = [document.getElementById("unanswered-note"), document.getElementById("boundary-note")];
      const notesOk = notes.every((el) => !el || el.hidden || el.scrollWidth <= el.clientWidth + 1);
      return {
        notesOk,
        width: document.documentElement.scrollWidth,
        inner: window.innerWidth
      };
    });
    check("controls 320px notes wrap", ov320.notesOk, JSON.stringify(ov320));
    await controlsPage.setViewport({ width: 1280, height: 900 });

    const regPage = await browser.newPage();
    await regPage.setViewport({ width: 1280, height: 900 });
    await regPage.goto(origin + "/tools/regulation-discovery/", { waitUntil: "networkidle0", timeout: 60000 });
    await waitReady(regPage, "__srfRegulationDiscoveryTest");
    await regPage.evaluate((inputs) => {
      window.__srfRegulationDiscoveryTest.setInputs(inputs);
      window.__srfRegulationDiscoveryTest.goToStep(4);
      window.__srfRegulationDiscoveryTest.run();
    }, score21Inputs());
    const score21Ui = await regPage.evaluate(() => ({
      html: document.getElementById("results").innerText,
      riskNote: document.getElementById("risk-boundary-note").textContent,
      matNote: document.getElementById("maturity-boundary-note").textContent,
      score: document.getElementById("risk-score").textContent,
      maturity: document.getElementById("maturity-level").textContent,
      search: location.search,
      hash: location.hash,
      payload: window.__srfRegulationDiscoveryTest.exportPayload()
    }));
    check("regulation site estimate labels",
      score21Ui.html.indexOf("Site estimate, not a regulatory classification.") !== -1 &&
      score21Ui.html.indexOf("Site estimate of governance maturity needed") !== -1 &&
      score21Ui.html.indexOf("CoSAI SRF maturity target") === -1);
    check("regulation disclaimer present",
      score21Ui.html.indexOf("Screening aid only.") !== -1);
    check("regulation score 21 notes",
      score21Ui.score === "21/100" &&
      score21Ui.maturity === "M1" &&
      score21Ui.riskNote.indexOf("Very low") !== -1 &&
      score21Ui.riskNote.indexOf("Medium") !== -1 &&
      score21Ui.matNote.indexOf("M2") !== -1);
    check("regulation score 21 export booleans",
      score21Ui.payload.results.risk_score === 21 &&
      score21Ui.payload.results.risk_near_boundary === true &&
      score21Ui.payload.results.risk_boundary_label === "Very low or Medium" &&
      score21Ui.payload.results.maturity_near_boundary === true &&
      score21Ui.payload.results.maturity_boundary_label === "M2" &&
      score21Ui.payload.computed_in_browser === true);
    check("regulation no URL state", score21Ui.search === "" && score21Ui.hash === "");
    const resultsEl = await regPage.$("#results");
    if (resultsEl) {
      await resultsEl.screenshot({
        path: path.join(ARTIFACT_DIR, "s40-regulation-discovery-1280.png")
      });
    } else {
      await regPage.screenshot({
        path: path.join(ARTIFACT_DIR, "s40-regulation-discovery-1280.png"),
        fullPage: true
      });
    }

    const score21Pdf = await capturePdf(regPage, "__srfRegulationDiscoveryTest", "regulation-21.pdf");
    check("regulation PDF site labels",
      score21Pdf.indexOf("Est. maturity (site estimate): M1") !== -1 &&
      score21Pdf.indexOf("Site estimate, not a regulatory classification.") !== -1 &&
      score21Pdf.indexOf("Screening aid only.") !== -1 &&
      score21Pdf.indexOf("Very low") !== -1 &&
      score21Pdf.indexOf("M2") !== -1);

    await regPage.evaluate((inputs) => {
      window.__srfRegulationDiscoveryTest.setInputs(inputs);
      window.__srfRegulationDiscoveryTest.run();
    }, expectedMediumScore21Inputs());
    const other21 = await regPage.evaluate(() => ({
      score: document.getElementById("risk-score").textContent,
      riskNote: document.getElementById("risk-boundary-note").textContent,
      payload: window.__srfRegulationDiscoveryTest.exportPayload()
    }));
    check("regulation other score 21 names only reached labels",
      other21.score === "21/100" &&
      other21.riskNote.indexOf("Very low") !== -1 &&
      other21.riskNote.indexOf("Medium") === -1 &&
      other21.payload.results.risk_boundary_label === "Very low");

    await regPage.evaluate((inputs) => {
      window.__srfRegulationDiscoveryTest.setInputs(inputs);
      window.__srfRegulationDiscoveryTest.run();
    }, score100Inputs());
    const score100Ui = await regPage.evaluate(() => ({
      score: document.getElementById("risk-score").textContent,
      riskHidden: document.getElementById("risk-boundary-note").hidden,
      matHidden: document.getElementById("maturity-boundary-note").hidden,
      payload: window.__srfRegulationDiscoveryTest.exportPayload()
    }));
    check("regulation score 100 no boundary notes",
      score100Ui.score === "100/100" &&
      score100Ui.riskHidden === true &&
      score100Ui.matHidden === true &&
      score100Ui.payload.results.risk_near_boundary === false &&
      score100Ui.payload.results.risk_boundary_label === null &&
      score100Ui.payload.results.maturity_near_boundary === false &&
      score100Ui.payload.results.maturity_boundary_label === null);

    const missingExport = await regPage.evaluate(() => {
      window.__srfRegulationDiscoveryTest.setInputs({ deployment: "" });
      return window.__srfRegulationDiscoveryTest.exportPayload();
    });
    check("regulation missing required results null", missingExport.results === null);

    await regPage.evaluate((inputs) => {
      window.__srfRegulationDiscoveryTest.setInputs(inputs);
      window.__srfRegulationDiscoveryTest.run();
    }, score21Inputs());
    await regPage.evaluate(() => {
      const next = window.__srfRegulationDiscoveryTest.getInputs();
      next.expectedRiskLevel = "CRITICAL";
      window.__srfRegulationDiscoveryTest.setInputs(next);
    });
    const stale = await regPage.evaluate(() => window.__srfRegulationDiscoveryTest.exportPayload());
    check("regulation export uses current inputs not lastResult",
      stale.results && stale.results.risk_score !== 21 && stale.results.risk_score >= 40);

    await regPage.evaluate(() => {
      try { localStorage.removeItem("cosai-wizard:regulation-discovery:v1"); } catch (e) {}
    });
    await regPage.goto(origin + "/tools/regulation-discovery/", { waitUntil: "networkidle0", timeout: 60000 });
    await waitReady(regPage, "__srfRegulationDiscoveryTest");
    await regPage.evaluate(() => window.__srfRegulationDiscoveryTest.goToStep(1));
    await regPage.click("#eu-not-applicable");
    const euToggle = await regPage.evaluate(() => ({
      na: document.getElementById("eu-not-applicable").checked,
      established: document.getElementById("eu-established").checked,
      entity: document.getElementById("eu-entity").value,
      establishedDisabled: document.getElementById("eu-established").disabled
    }));
    check("regulation EU not applicable sets entity and clears established",
      euToggle.na === true &&
      euToggle.established === false &&
      euToggle.entity === "NOT_APPLICABLE" &&
      euToggle.establishedDisabled === true);

    await regPage.setViewport({ width: 390, height: 844 });
    const reg390 = await regPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    check("regulation 390px no overflow", reg390);
    await regPage.setViewport({ width: 320, height: 720 });
    const reg320 = await regPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    check("regulation 320px no overflow", reg320);

    const recPage = await browser.newPage();
    await recPage.setViewport({ width: 1280, height: 900 });
    await recPage.goto(origin + "/tools/decision-record/", { waitUntil: "networkidle0", timeout: 60000 });
    await recPage.waitForSelector("#btn-export");
    const incomplete = await exportJsonClick(recPage, "#btn-export");
    check("decision record unresolved export incomplete",
      incomplete.record_status === "incomplete" &&
      incomplete.unresolved_layers > 0 &&
      incomplete.record_status !== "placeholder" &&
      incomplete.artifact_type === "srf-decision-record" &&
      incomplete.schema_version === "1.0" &&
      incomplete.computed_in_browser === true);
    const incompletePdf = await capturePdf(recPage, "#btn-pdf", "decision-incomplete.pdf");
    check("decision record incomplete matches PDF stamp",
      incomplete.record_status === "incomplete" &&
      incompletePdf.indexOf("DRAFT: unresolved layers") !== -1);

    await recPage.evaluate(() => {
      const cards = document.querySelectorAll("#layers .layer-card");
      cards.forEach((card) => {
        const na = Array.from(card.querySelectorAll(".seg__btn")).find((btn) => /out of scope/i.test(btn.textContent));
        if (na) na.click();
      });
    });
    const complete = await exportJsonClick(recPage, "#btn-export");
    check("decision record resolved export complete",
      complete.record_status === "complete" && complete.unresolved_layers === 0);
    const tamperedPath = path.join(os.tmpdir(), "decision-tampered.json");
    const tampered = JSON.parse(JSON.stringify(complete));
    tampered.record_status = "placeholder";
    tampered.unresolved_layers = 99;
    fs.writeFileSync(tamperedPath, JSON.stringify(tampered, null, 2));
    await recPage.evaluate(() => localStorage.removeItem("srf-decision-record-v1"));
    await recPage.reload({ waitUntil: "networkidle0", timeout: 60000 });
    const [chooser] = await Promise.all([
      recPage.waitForFileChooser(),
      recPage.click("#btn-import")
    ]);
    await chooser.accept([tamperedPath]);
    const started = Date.now();
    while (Date.now() - started < 2000) {
      const open = await recPage.evaluate(() => {
        const d = document.getElementById("dc-confirm-dialog");
        return !!(d && (d.open || d.hasAttribute("open")));
      });
      if (open) {
        await recPage.click("#dc-confirm-ok");
        break;
      }
      await new Promise((r) => setTimeout(r, 50));
    }
    await recPage.waitForSelector("#btn-export");
    const afterTamper = await exportJsonClick(recPage, "#btn-export");
    check("decision record ignores imported record_status",
      afterTamper.record_status !== "placeholder" &&
      afterTamper.unresolved_layers !== 99);
    const examplePath = path.join(ROOT, "tools/decision-record/srf-decision-record-example.json");
    await recPage.evaluate(() => localStorage.removeItem("srf-decision-record-v1"));
    await recPage.reload({ waitUntil: "networkidle0", timeout: 60000 });
    const [chooser2] = await Promise.all([
      recPage.waitForFileChooser(),
      recPage.click("#btn-import")
    ]);
    await chooser2.accept([examplePath]);
    const started2 = Date.now();
    while (Date.now() - started2 < 2000) {
      const open = await recPage.evaluate(() => {
        const d = document.getElementById("dc-confirm-dialog");
        return !!(d && (d.open || d.hasAttribute("open")));
      });
      if (open) {
        await recPage.click("#dc-confirm-ok");
        break;
      }
      await new Promise((r) => setTimeout(r, 50));
    }
    await recPage.waitForFunction(() => document.querySelector("#f-system") && document.querySelector("#f-system").value, { timeout: 15000 });
    check("decision record example still imports", true);

    const llmHits = [];
    const llmPage = await browser.newPage();
    await llmPage.setRequestInterception(true);
    llmPage.on("request", (req) => {
      const url = req.url();
      if (url.indexOf("analytics.js") !== -1 || url.indexOf("gc.zgo.at") !== -1) llmHits.push(url);
      req.continue();
    });
    await llmPage.goto(origin + "/llm/test/?q=guardrails", { waitUntil: "networkidle0", timeout: 60000 });
    await new Promise((r) => setTimeout(r, 1500));
    check("llm/test/ does not load GoatCounter", llmHits.length === 0, llmHits.join(" "));
    await llmPage.goto(origin + "/llm/test/index.html?q=guardrails", { waitUntil: "networkidle0", timeout: 60000 });
    await new Promise((r) => setTimeout(r, 1500));
    check("llm/test/index.html does not load GoatCounter", llmHits.length === 0, llmHits.join(" "));

    const toolHits = [];
    const toolPage = await browser.newPage();
    await toolPage.setRequestInterception(true);
    toolPage.on("request", (req) => {
      const url = req.url();
      if (url.indexOf("analytics.js") !== -1 || url.indexOf("gc.zgo.at") !== -1) toolHits.push(url);
      req.continue();
    });
    await toolPage.goto(origin + "/tools/controls-assessment/", { waitUntil: "networkidle0", timeout: 60000 });
    await new Promise((r) => setTimeout(r, 1500));
    check("controls-assessment still loads GoatCounter",
      toolHits.some((u) => u.indexOf("analytics.js") !== -1),
      toolHits.join(" "));

    const analyticsGuard = execFileSync("python3", [path.join(ROOT, "scripts/check_llm_test_no_analytics.py")], { encoding: "utf8" });
    check("analytics CI guard passes", analyticsGuard.indexOf("OK:") !== -1);

    const driftOk = runDrift(path.join(ROOT, "tools/prompts/lifecycle/app.js"));
    check("lifecycle routing drift passes on current copy", driftOk.ok, driftOk.out);
    check("lifecycle routing reports 20 of 20",
      driftOk.out.indexOf("(20 of 20)") !== -1, driftOk.out);

    const appSrc = fs.readFileSync(path.join(ROOT, "tools/prompts/lifecycle/app.js"), "utf8");
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "s40-routing-"));
    const noteMut = path.join(tmpDir, "note.js");
    fs.writeFileSync(noteMut, appSrc.replace(
      "Customer owns the entire data pipeline.",
      "Customer owns the entire data pipeline (mutated)."
    ));
    const noteFail = runDrift(noteMut);
    check("lifecycle drift fails on note mutation",
      !noteFail.ok &&
      noteFail.out.indexOf("L2 / IaaS field note differs") !== -1, noteFail.out);

    const selfMut = path.join(tmpDir, "self.js");
    fs.writeFileSync(selfMut, appSrc.replace(
      "\"IaaS\":       { p: \"ai-system-governance\", party: \"customer\", note: \"Layer is customer-owned under this operating model.\" }",
      "\"IaaS\":       { p: \"ai-system-governance\", party: \"customer\", note: \"Layer is customer-owned under this operating model.\" },\n      \"Self-Managed\": { p: \"ai-system-governance\", party: \"customer\", note: \"x\" }"
    ));
    const selfFail = runDrift(selfMut);
    check("lifecycle drift fails on Self-Managed extra entry",
      !selfFail.ok && selfFail.out.indexOf("Self-Managed") !== -1, selfFail.out);

    const dupLayer = path.join(tmpDir, "dup-layer.js");
    fs.writeFileSync(dupLayer, appSrc.replace(
      "    L3: {",
      "    L3: {\n      \"AI-SaaS\":    { p: \"application-developer\", party: \"provider\", note: \"dup\" },\n      \"AI-PaaS\":    { p: \"application-developer\", party: \"customer\", note: \"dup\" },\n      \"Agent-PaaS\": { p: \"agentic-platform-provider\", party: \"provider\", note: \"dup\" },\n      \"IaaS\":       { p: \"application-developer\", party: \"customer\", note: \"dup\" }\n    },\n    L3: {"
    ));
    const dupLayerFail = runDrift(dupLayer);
    check("lifecycle drift fails on duplicate L3 key",
      !dupLayerFail.ok && dupLayerFail.out.indexOf("duplicate layer key L3") !== -1, dupLayerFail.out);

    const dupModel = path.join(tmpDir, "dup-model.js");
    fs.writeFileSync(dupModel, appSrc.replace(
      "      \"IaaS\":       { p: \"data-provider\", party: \"customer\", note: \"Customer owns the entire data pipeline.\" }",
      "      \"IaaS\":       { p: \"data-provider\", party: \"customer\", note: \"Customer owns the entire data pipeline.\" },\n      \"IaaS\":       { p: \"data-provider\", party: \"customer\", note: \"Customer owns the entire data pipeline.\" }"
    ));
    const dupModelFail = runDrift(dupModel);
    check("lifecycle drift fails on duplicate IaaS key",
      !dupModelFail.ok && dupModelFail.out.indexOf("duplicate model key IaaS") !== -1, dupModelFail.out);
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

run().then(() => {
  if (failed) {
    console.log(failed + " failed");
    process.exit(1);
  }
  console.log("All S40 site tool pattern checks passed");
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
