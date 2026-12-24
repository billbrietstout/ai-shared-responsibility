#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");
const ARTIFACT_DIR = process.env.S43_SCREENSHOT_DIR || path.join(os.tmpdir(), "s43-ct06-stress");
const PAGE = "/tools/srf-stress/";
const PAGE_FILE = path.join(ROOT, "tools/srf-stress/index.html");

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

function isIgnoredNetwork(url) {
  if (!url) return true;
  if (url.indexOf("data:") === 0 || url.indexOf("blob:") === 0 || url.indexOf("about:") === 0) return true;
  if (/goatcounter|gc\.zgo\.at/i.test(url)) return true;
  return false;
}

function untaggedFiveRow() {
  return {
    verdict: "PARTIAL",
    verdictSummary: "Five layer rows with an illustrative owner on L1.",
    layers: [
      { layer: "L1: AI Business and Usage", finding: "Business context is named.", status: "WARN", owner: "Business owner" },
      { layer: "L2: AI Information", finding: "Data duties are named.", status: "WARN", owner: "Data governance lead" },
      { layer: "L3: AI Application", finding: "Application controls failed.", status: "GAP", owner: "Application security" },
      { layer: "L4: AI Platform", finding: "Platform baseline exists.", status: "OK", owner: "Cloud platform owner" },
      { layer: "L5: AI Model Provider", finding: "Model guidance is published.", status: "OK", owner: "Model vendor relations" }
    ],
    scores: {
      accountabilityClarity: 58,
      regulatoryAlignment: 72,
      incidentResponse: 48,
      agenticCoverage: 62,
      practicalEnforceability: 55
    },
    strengths: ["One."],
    gaps: ["One."],
    recommendations: ["One."]
  };
}

async function waitHook(page) {
  await page.waitForFunction(() => window.__srfStressTest && typeof window.__srfStressTest.getMode === "function", { timeout: 30000 });
}

async function snapshot(page) {
  return page.evaluate(() => {
    const results = document.getElementById("results");
    const err = document.getElementById("errorMsg");
    const prompt = document.getElementById("analysisPrompt");
    const banner = document.getElementById("suggestionBanner");
    const ill = document.getElementById("illustrativeNote");
    return {
      mode: window.__srfStressTest.getMode(),
      revision: window.__srfStressTest.getScenarioRevision(),
      bound: window.__srfStressTest.getBoundRevision(),
      stale: window.__srfStressTest.outputsStale(),
      last: window.__srfStressTest.getLastScenario(),
      human: window.__srfStressTest.getHumanDecisions(),
      resultsVisible: results.classList.contains("visible"),
      resultsText: results.innerText,
      errorVisible: err.classList.contains("visible"),
      errorText: err.textContent,
      prompt: prompt.value,
      promptVisible: document.getElementById("promptPanel").classList.contains("visible"),
      banner: banner.classList.contains("visible") ? banner.innerText : "",
      illustrative: ill.classList.contains("visible") ? ill.textContent : "",
      origin: document.getElementById("originLabel").textContent,
      title: document.getElementById("resultsTitle").textContent,
      search: location.search,
      hash: location.hash,
      body: document.body.innerText,
      fileInputs: document.querySelectorAll("input[type=file]").length,
      acceptBtns: Array.from(document.querySelectorAll("button")).filter((b) => /accept assignment/i.test(b.textContent)).length
    };
  });
}

async function overflowAt(page, width) {
  await page.setViewport({ width: width, height: 900, deviceScaleFactor: 1 });
  return page.evaluate((w) => {
    const root = document.documentElement;
    const buttons = Array.from(document.querySelectorAll("button, .copy-btn, .secondary-btn, .run-btn"));
    const clipped = buttons.filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && (r.right > w + 1 || r.left < -1);
    }).map((el) => el.id || el.className || el.textContent.slice(0, 40));
    return {
      scrollWidth: root.scrollWidth,
      clientWidth: root.clientWidth,
      innerWidth: window.innerWidth,
      overflow: root.scrollWidth > w + 1,
      clipped: clipped
    };
  }, width);
}

async function run() {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  const html = fs.readFileSync(PAGE_FILE, "utf8");
  check("origin label color uses text token", /\.origin-label\s*\{[^}]*color:\s*var\(--text\)/.test(html));
  check("page has original format default radio", /id="formatModeOriginal"[^>]*checked/.test(html));
  check("page has optional evaluation radio", /id="formatModeEvaluation"/.test(html) && /Optional evaluation format/.test(html));
  check("user-facing copy does not say legacy", !/\blegacy\b/i.test(html));
  check("no Accept assignment control", !/Accept assignment/i.test(html));
  check("no new file reader input", !/<input[^>]*type=["']file["']/.test(html));
  check("no paste-back box", !/paste-back|paste back|file import/i.test(html));
  check("keeps copy prompt and local sketch", /Copy prompt/.test(html) && /Show local layer sketch/.test(html));
  check("model suggestion labels present", /Model suggestion/.test(html) && /No assignment made/.test(html) && /Local sketch/.test(html));
  check("Rule 5 wording in evaluation prompt", html.indexOf("Separate compound duties into individual rows when the responsible parties or boundaries differ") !== -1);
  check("evaluation prompt does not use Split compound", html.indexOf("Split compound duties") === -1);
  check("embedded core and extension personas", html.indexOf("srf.role.application-developer") !== -1 && html.indexOf("srf.role.sovereign-participant-node") !== -1);
  check("sector specializations deferred", html.indexOf("Sector specialization is deferred") !== -1);
  check("no new inline on-handlers for format radios", !/id="formatModeOriginal"[^>]*onclick/.test(html));

  const chrome = chromePath();
  if (!chrome) {
    check("Chrome is available", false, "set CHROME_PATH");
    process.exit(1);
  }
  const puppeteer = require(PUPPETEER);
  const server = await serve();
  const origin = "http://127.0.0.1:" + server.address().port;
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-gpu", "--font-render-hinting=none"]
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(origin + PAGE, { waitUntil: "networkidle0", timeout: 60000 });
    await waitHook(page);

    let ui = await snapshot(page);
    check("default mode is original", ui.mode === "original");
    check("default UI is not labeled legacy", ui.body.indexOf("legacy") === -1 && ui.body.indexOf("Legacy") === -1);
    check("no file inputs at runtime", ui.fileInputs === 0);
    check("no Accept assignment button", ui.acceptBtns === 0);
    check("no user data in URL on load", ui.search === "" && ui.hash === "");

    await page.click("#buildBtn");
    ui = await snapshot(page);
    check("default prompt is original format", ui.prompt.indexOf("Respond ONLY with a JSON object") !== -1 && ui.prompt.indexOf("artifact_type") === -1);
    check("default prompt still names one activity per layer", /Treat each layer row as one selected activity/.test(ui.prompt));

    await page.click("#sketchBtn");
    ui = await snapshot(page);
    check("default local sketch visible", ui.resultsVisible);
    check("default local sketch keeps Local sketch label", ui.origin === "Local sketch" && /Local sketch/.test(ui.title));
    check("default sketch keeps Business owner on L1", /Business owner/.test(ui.resultsText));
    check("default sketch is not a proposal banner", ui.banner === "");
    check("default chatbot sketch still PARTIAL", /PARTIAL/.test(ui.resultsText));
    const defaultScores = await page.evaluate(() => Array.from(document.querySelectorAll("#scoreSection .score-val")).map((el) => el.textContent));
    check("default scores render as n/100", defaultScores.some((t) => t === "58/100"), JSON.stringify(defaultScores));

    const seeded = await page.evaluate(() => {
      window.__srfStressTest.replaceHumanDecisions([]);
      window.__srfStressTest.seedHumanDecision({
        duty: "Human confirmed duty stays separate",
        state: "Confirmed",
        party: "Example Legal"
      });
      return window.__srfStressTest.getHumanDecisions();
    });
    check("human decision can be held in memory", seeded.length === 1 && seeded[0].state === "Confirmed");

    await page.click('[data-id="agentic_financial"]');
    ui = await snapshot(page);
    check("scenario change hides prior result", !ui.resultsVisible);
    check("scenario change clears cached prompt", ui.prompt.trim() === "" && !ui.promptVisible);
    check("human decisions survive scenario change", ui.human.length === 1 && ui.human[0].duty === "Human confirmed duty stays separate");

    await page.evaluate(() => window.copyPrompt());
    ui = await snapshot(page);
    check("copy regenerates from current scenario", ui.prompt.indexOf("autonomously commits") !== -1 && ui.prompt.indexOf("prompt injection attack bypasses") === -1);
    check("copy does not restore the prior sketch", !ui.resultsVisible);

    await page.evaluate(() => window.showLocalSketch());
    ui = await snapshot(page);
    check("sketch after scenario change uses new preset", /Autonomous spend|LangChain|purchase/i.test(ui.resultsText));
    check("human decisions still unchanged after sketch", ui.human.length === 1 && ui.human[0].state === "Confirmed");

    await page.evaluate(() => window.__srfStressTest.setMode("evaluation"));
    ui = await snapshot(page);
    check("switching to evaluation hides prior original sketch", !ui.resultsVisible && ui.mode === "evaluation");
    check("switch copy does not say legacy", ui.body.indexOf("legacy") === -1);

    await page.evaluate(() => window.buildPrompt());
    ui = await snapshot(page);
    check("evaluation prompt uses proposed instruction", ui.prompt.indexOf("Return five layer summaries") !== -1 && ui.prompt.indexOf("srf-stress-proposal") !== -1);
    check("evaluation prompt is not the original JSON contract", ui.prompt.indexOf("Respond ONLY with a JSON object") === -1);

    await page.click('[data-id="chatbot_pii"]');
    await page.evaluate(() => window.showLocalSketch());
    ui = await snapshot(page);
    check("evaluation sketch shows Model suggestion and No assignment made", /model suggestion/i.test(ui.banner) && /no assignment made/i.test(ui.banner), JSON.stringify(ui.banner));
    check("evaluation sketch keeps Local sketch origin", ui.origin === "Local sketch");
    check("evaluation L3 has two duties", /D-03/.test(ui.resultsText) && /D-04/.test(ui.resultsText) && /Retain the tool-call/.test(ui.resultsText));
    check("evaluation L5 has zero duties", /No duty was selected for this layer/.test(ui.resultsText));
    check("evaluation party is unknown", /Suggested party: Unknown/.test(ui.resultsText));
    check("evaluation persona is Application Developer", /Application Developer/.test(ui.resultsText));
    check("evaluation verdict GAPS_FOUND for selected duties", /GAPS FOUND/.test(ui.resultsText) && /For the selected duties only/.test(ui.resultsText));
    check("evaluation keeps a real zero score", await page.evaluate(() => Array.from(document.querySelectorAll("#scoreSection .score-val")).some((el) => el.textContent === "0/100")));
    check("no Accept assignment after evaluation sketch", ui.acceptBtns === 0);
    check("no URL capture of scenario text", ui.search === "" && ui.hash === "" && ui.last.indexOf("http") !== 0);

    const evalScores = await page.evaluate(() => window.__srfStressTest.localEvaluationAnalysis("x", "agentic_financial"));
    check("null score kept with reason in evaluation analysis", evalScores.scores.incidentResponse === null && /evidence/.test(evalScores.score_reasons.incidentResponse));
    check("zero remains a numeric score", evalScores.scores.agenticCoverage === 0);
    const nullOk = await page.evaluate((rec) => window.__srfStressTest.validateProposal(rec).ok, evalScores);
    check("agentic evaluation analysis validates", nullOk);

    const validProposal = await page.evaluate(() => window.__srfStressTest.localEvaluationAnalysis(window.__srfStressTest.currentScenario().scenario, "chatbot_pii"));
    const twoDuties = await page.evaluate((rec) => {
      const l3 = rec.layer_summaries.find((s) => s.layer_id === "L3");
      return l3.row_ids.length === 2 && rec.duties.filter((d) => d.layer_id === "L3").length === 2;
    }, validProposal);
    check("decision 4: multiple duties on L3 and none on unknown L5", twoDuties && validProposal.layer_summaries.find((s) => s.layer_id === "L5").row_ids.length === 0);

    const cloned = JSON.parse(JSON.stringify(validProposal));
    const four = JSON.parse(JSON.stringify(cloned));
    four.layer_summaries = four.layer_summaries.slice(0, 4);
    const six = JSON.parse(JSON.stringify(cloned));
    six.layer_summaries.push({ layer_id: "L3", scope: "selected", reason: "extra", row_ids: ["D-03"] });
    const dup = JSON.parse(JSON.stringify(cloned));
    dup.layer_summaries[4] = { layer_id: "L3", scope: "unknown", reason: "dup", row_ids: [] };
    const omit = JSON.parse(JSON.stringify(cloned));
    omit.layer_summaries[1] = { layer_id: "L6", scope: "unknown", reason: "bad", row_ids: [] };
    const absent = JSON.parse(JSON.stringify(cloned));
    absent.layer_summaries[2].row_ids.push("D-99");
    const caseB = await page.evaluate((variants) => {
      return variants.map((rec) => {
        const v = window.__srfStressTest.validateForMode(rec, "evaluation");
        return { ok: v.ok, error: v.error };
      });
    }, [four, six, dup, omit, absent]);
    check("case B four summaries fail", !caseB[0].ok && /five layer summaries/i.test(caseB[0].error), caseB[0].error);
    check("case B six summaries fail", !caseB[1].ok, caseB[1].error);
    check("case B repeated L3 fails", !caseB[2].ok && /Duplicate layer_id L3/.test(caseB[2].error), caseB[2].error);
    check("case B omit L2 fails", !caseB[3].ok, caseB[3].error);
    check("case B absent duty fails", !caseB[4].ok, caseB[4].error);
    const twoOk = await page.evaluate((rec) => window.__srfStressTest.validateForMode(rec, "evaluation").ok, cloned);
    check("case B two L3 duties remain valid", twoOk);

    const untagged = untaggedFiveRow();
    const caseA = await page.evaluate(async (rec) => {
      const orig = window.__srfStressTest.validateForMode(rec, "original");
      const evalMode = window.__srfStressTest.validateForMode(rec, "evaluation");
      let rendered = null;
      if (orig.ok) {
        window.__srfStressTest.tryRenderInMode(rec, "original", { origin: "untagged" });
        rendered = {
          text: document.getElementById("results").innerText,
          illustrative: document.getElementById("illustrativeNote").classList.contains("visible"),
          banner: document.getElementById("suggestionBanner").classList.contains("visible")
        };
      }
      return { orig: orig, evalMode: evalMode, rendered: rendered };
    }, untagged);
    check("case A untagged accepted in original mode", caseA.orig.ok);
    check("case A preserves Business owner", caseA.rendered && /Business owner/.test(caseA.rendered.text));
    check("case A labels owner illustrative", caseA.rendered && caseA.rendered.illustrative);
    check("case A untagged rejected in evaluation mode", !caseA.evalMode.ok && /Untagged/.test(caseA.evalMode.error), caseA.evalMode.error);
    check("case A untagged is not a proposal banner", caseA.rendered && caseA.rendered.banner === false);

    await page.evaluate(() => {
      document.getElementById("results").classList.remove("visible");
      document.getElementById("errorMsg").classList.remove("visible");
    });
    const localAfterA = await page.evaluate(() => {
      window.__srfStressTest.setMode("original");
      window.__srfStressTest.showLocalSketch();
      return {
        origin: document.getElementById("originLabel").textContent,
        illustrative: document.getElementById("illustrativeNote").classList.contains("visible"),
        owner: document.getElementById("layersGrid").innerText
      };
    });
    check("case A local sketch keeps its own label", localAfterA.origin === "Local sketch");
    check("case D default local sketch still shows owners as before", /Business owner/.test(localAfterA.owner));

    const marked = JSON.parse(JSON.stringify(cloned));
    const onlyType = { artifact_type: "srf-stress-proposal", layers: untagged.layers, verdictSummary: "x", scores: {}, strengths: [], gaps: [], recommendations: [] };
    const onlyVer = { schema_version: "1.0", layers: untagged.layers, verdictSummary: "x", scores: {}, strengths: [], gaps: [], recommendations: [] };
    const foreign = JSON.parse(JSON.stringify(cloned));
    foreign.artifact_type = "other-artifact";
    const unknownVer = JSON.parse(JSON.stringify(cloned));
    unknownVer.schema_version = "9.9";
    const approved = JSON.parse(JSON.stringify(cloned));
    approved.verdict = "APPROVED";
    const passStatus = JSON.parse(JSON.stringify(cloned));
    passStatus.duties[0].status = "PASS";
    const better = JSON.parse(JSON.stringify(cloned));
    better.alternativeFrameworks = [{ name: "X", origin: "x", description: "x", vsCoSAI: "x", verdict: "BETTER" }];

    const caseC = await page.evaluate((rows) => {
      const out = {};
      Object.keys(rows).forEach((key) => {
        out[key] = {
          original: window.__srfStressTest.validateForMode(rows[key], "original"),
          evaluation: window.__srfStressTest.validateForMode(rows[key], "evaluation")
        };
      });
      const switchTest = window.__srfStressTest.validateForMode(rows.valid, "original");
      document.getElementById("results").classList.remove("visible");
      const rendered = window.__srfStressTest.tryRenderInMode(rows.valid, "original", { origin: "untagged" });
      return {
        out: out,
        switchTest: switchTest,
        renderedOk: rendered.ok,
        resultsVisible: document.getElementById("results").classList.contains("visible"),
        error: rendered.error
      };
    }, {
      onlyType: onlyType,
      onlyVer: onlyVer,
      foreign: foreign,
      unknownVer: unknownVer,
      approved: approved,
      passStatus: passStatus,
      better: better,
      valid: marked
    });
    ["onlyType", "onlyVer", "foreign", "unknownVer"].forEach((key) => {
      check("case C " + key + " rejected in both modes", !caseC.out[key].original.ok && !caseC.out[key].evaluation.ok && caseC.out[key].original.retryAsOriginal !== true, JSON.stringify(caseC.out[key]));
    });
    check("case C APPROVED rejected in evaluation", !caseC.out.approved.evaluation.ok, caseC.out.approved.evaluation.error);
    check("case C PASS status rejected", !caseC.out.passStatus.evaluation.ok, caseC.out.passStatus.evaluation.error);
    check("case C BETTER comparison rejected", !caseC.out.better.evaluation.ok, caseC.out.better.evaluation.error);
    check("case C valid proposal in original asks to switch", caseC.switchTest.askSwitch === true && /optional evaluation format/.test(caseC.switchTest.error) && /legacy/i.test(caseC.switchTest.error) === false, caseC.switchTest.error);
    check("case C failed validation does not open original display", caseC.renderedOk === false && caseC.resultsVisible === false);

    const scoreVariants = await page.evaluate((base) => {
      function mut(fn) {
        const rec = JSON.parse(JSON.stringify(base));
        fn(rec);
        return window.__srfStressTest.validateProposal(rec);
      }
      return {
        zero: mut((r) => { r.scores.practicalEnforceability = 0; }),
        hundred: mut((r) => { r.scores.practicalEnforceability = 100; }),
        nulled: mut((r) => { r.scores.practicalEnforceability = null; r.score_reasons = { practicalEnforceability: "No evidence." }; }),
        text: mut((r) => { r.scores.practicalEnforceability = "80"; }),
        minus: mut((r) => { r.scores.practicalEnforceability = -1; }),
        extra: mut((r) => { r.scores.extraKey = 10; }),
        missingReason: mut((r) => { r.scores.practicalEnforceability = null; r.score_reasons = {}; })
      };
    }, cloned);
    check("case D real zero is valid", scoreVariants.zero.ok);
    check("case D 100 is valid", scoreVariants.hundred.ok);
    check("case D null with reason is valid", scoreVariants.nulled.ok);
    check("case D text 80 rejected", !scoreVariants.text.ok);
    check("case D minus one rejected", !scoreVariants.minus.ok);
    check("case D sixth score key rejected", !scoreVariants.extra.ok);
    check("decision 2 missing evidence is not converted to zero", !scoreVariants.missingReason.ok && /null and needs an explicit reason/.test(scoreVariants.missingReason.error), scoreVariants.missingReason.error);

    const personaCases = await page.evaluate((base) => {
      function mut(fn) {
        const rec = JSON.parse(JSON.stringify(base));
        fn(rec);
        const v = window.__srfStressTest.validateProposal(rec);
        const d = rec.duties[0];
        return { ok: v.ok, error: v.error, persona: d._persona, party: d._party };
      }
      return {
        unknown: mut((r) => { r.duties[0].suggested_persona_id = "srf.role.not-a-persona"; }),
        sector: mut((r) => { r.duties[0].suggested_persona_id = "srf.role.clinical-ai-governance"; }),
        extension: mut((r) => { r.duties[0].suggested_persona_id = "srf.role.sovereign-participant-node"; }),
        roleAsParty: mut((r) => { r.duties[0].suggested_party_ref = "srf.role.application-developer"; }),
        signature: mut((r) => { r.signature = "signed"; }),
        assignment: mut((r) => { r.assignment = true; })
      };
    }, cloned);
    check("unknown persona remains unresolved", personaCases.unknown.ok && personaCases.unknown.persona.unresolved, JSON.stringify(personaCases.unknown));
    check("sector specialization unresolved and deferred", personaCases.sector.ok && personaCases.sector.persona.unresolved && /deferred/.test(personaCases.sector.persona.reason));
    check("approved extension persona accepted with provenance", personaCases.extension.ok && personaCases.extension.persona.provenance === "proposed-extension" && !personaCases.extension.persona.unresolved);
    check("role name in party field unresolved", personaCases.roleAsParty.ok && personaCases.roleAsParty.party.unresolved);
    check("signature field rejected", !personaCases.signature.ok);
    check("assignment field rejected", !personaCases.assignment.ok);

    const ownerConfirmed = await page.evaluate(() => {
      const rec = {
        verdict: "PARTIAL",
        verdictSummary: "Owner text says Confirmed.",
        layers: [
          { layer: "L1: AI Business and Usage", finding: "x", status: "OK", owner: "Confirmed" },
          { layer: "L2: AI Information", finding: "x", status: "OK", owner: "Confirmed" },
          { layer: "L3: AI Application", finding: "x", status: "OK", owner: "Confirmed" },
          { layer: "L4: AI Platform", finding: "x", status: "OK", owner: "Confirmed" },
          { layer: "L5: AI Model Provider", finding: "x", status: "OK", owner: "Confirmed" }
        ],
        scores: { accountabilityClarity: 1, regulatoryAlignment: 1, incidentResponse: 1, agenticCoverage: 1, practicalEnforceability: 1 },
        strengths: ["x"],
        gaps: ["x"],
        recommendations: ["x"]
      };
      window.__srfStressTest.tryRenderInMode(rec, "original", { origin: "untagged" });
      return {
        text: document.getElementById("layersGrid").innerText,
        banner: document.getElementById("suggestionBanner").classList.contains("visible"),
        illustrative: document.getElementById("illustrativeNote").textContent
      };
    });
    check("Confirmed in owner text has no authority", /Confirmed/.test(ownerConfirmed.text) && ownerConfirmed.banner === false && /illustrative suggestion/i.test(ownerConfirmed.illustrative));

    const nonNumeric = await page.evaluate(() => {
      const rec = window.__srfStressTest.localFrameworkAnalysis("custom text only", null);
      rec.scores.accountabilityClarity = "nope";
      window.__srfStressTest.tryRenderInMode(rec, "original", { origin: "local-sketch" });
      return Array.from(document.querySelectorAll("#scoreSection .score-val")).map((el) => el.textContent);
    });
    check("original local path still displays nonnumeric score as zero", nonNumeric[0] === "0/100", JSON.stringify(nonNumeric));

    await page.evaluate(() => window.__srfStressTest.setMode("original"));
    await page.evaluate(() => window.showLocalSketch());
    const ov1280 = await overflowAt(page, 1280);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "s43-original-1280.png"), fullPage: true });
    check("original mode 1280px no horizontal overflow", !ov1280.overflow && ov1280.clipped.length === 0, JSON.stringify(ov1280));

    await page.evaluate(() => window.__srfStressTest.setMode("evaluation"));
    await page.evaluate(() => window.showLocalSketch());
    const ov1280e = await overflowAt(page, 1280);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "s43-evaluation-1280.png"), fullPage: true });
    check("evaluation mode 1280px no horizontal overflow", !ov1280e.overflow && ov1280e.clipped.length === 0, JSON.stringify(ov1280e));

    const ov390 = await overflowAt(page, 390);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "s43-evaluation-390.png"), fullPage: true });
    check("evaluation mode 390px no horizontal overflow or clipped buttons", !ov390.overflow && ov390.clipped.length === 0, JSON.stringify(ov390));
    const ov320 = await overflowAt(page, 320);
    check("evaluation mode 320px no horizontal overflow or clipped buttons", !ov320.overflow && ov320.clipped.length === 0, JSON.stringify(ov320));

    async function originContrast(scheme) {
      await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: scheme }]);
      return page.evaluate(() => {
        const el = document.getElementById("originLabel");
        const cs = getComputedStyle(el);
        function lum(color) {
          const m = String(color).match(/[\d.]+/g);
          if (!m || m.length < 3) return 0;
          const rgb = m.slice(0, 3).map(function (n) {
            var c = Number(n) / 255;
            return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
          });
          return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
        }
        const hi = Math.max(lum(cs.color), lum(cs.backgroundColor));
        const lo = Math.min(lum(cs.color), lum(cs.backgroundColor));
        return {
          color: cs.color,
          bg: cs.backgroundColor,
          ratio: (hi + 0.05) / (lo + 0.05),
          text: el.textContent
        };
      });
    }
    await page.setViewport({ width: 1280, height: 900 });
    const evalDark = await originContrast("dark");
    const evalLight = await originContrast("light");
    check("S49 evaluation origin label dark contrast AA", evalDark.ratio >= 4.5, JSON.stringify(evalDark));
    check("S49 evaluation origin label light contrast AA", evalLight.ratio >= 4.5, JSON.stringify(evalLight));
    await page.evaluate(() => window.__srfStressTest.setMode("original"));
    await page.evaluate(() => window.showLocalSketch());
    const origDark = await originContrast("dark");
    const origLight = await originContrast("light");
    check("S49 original origin label dark contrast AA", origDark.ratio >= 4.5, JSON.stringify(origDark));
    check("S49 original origin label light contrast AA", origLight.ratio >= 4.5, JSON.stringify(origLight));
    await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);

    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(origin + PAGE, { waitUntil: "networkidle0", timeout: 60000 });
    await waitHook(page);
    const net = [];
    page.on("request", (req) => {
      const url = req.url();
      if (isIgnoredNetwork(url)) return;
      net.push(req.method() + " " + url);
    });
    await page.evaluate(() => window.__srfStressTest.setMode("evaluation"));
    await page.evaluate(() => window.showLocalSketch());
    await page.click('[data-id="shadow_ai"]');
    await page.evaluate(() => window.showLocalSketch());
    await page.evaluate(() => window.__srfStressTest.setMode("original"));
    await page.evaluate(() => window.copyPrompt());
    check("zero network after idle for mode toggle, sketch, and scenario change", net.length === 0, JSON.stringify(net));

    const customNetStart = net.length;
    await page.evaluate(() => {
      const ta = document.getElementById("customScenario");
      ta.value = "A fictional hospital refund tool reviews failed refund approvals in the test environment.";
      ta.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.evaluate(() => window.showLocalSketch());
    const customUi = await snapshot(page);
    check("custom evaluation sketch regenerates from current text", /failed refund/.test(customUi.resultsText) || /hospital refund/.test(customUi.prompt));
    check("custom scenario still sends no site network", net.length === customNetStart, JSON.stringify(net.slice(customNetStart)));
    check("custom scenario not written into the URL", customUi.search === "" && customUi.hash === "");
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
  console.log("All S43 CT-06 Stress Test evaluation mode checks passed");
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
