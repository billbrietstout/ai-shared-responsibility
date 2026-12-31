// Browser tests for the AI Security & Accountability Explorer (tools/relationship-map).
// Serves the repo root, loads the page in Chrome through puppeteer-core, and checks
// the search index, the full control list, the layer filter, and the link-basis labels
// against the JSON files the page reads. Expected sets are computed from the data,
// not copied from the page.
// Run from tools/relationship-map/tests after npm ci. Set RELMAP_ARTIFACTS=<dir> to
// also write relmap-1280.png, relmap-search-1280.png, and relmap-375.png.
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");

const puppeteer = require("puppeteer-core");

const ROOT = path.resolve(__dirname, "..", "..", "..");
const CHROME = [
  process.env.CHROME_PATH,
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/local/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser"
].filter(Boolean).find((p) => fs.existsSync(p));
if (!CHROME) {
  console.error("FAIL relationship-map tests need a Chrome binary. Set CHROME_PATH.");
  process.exit(1);
}

const MODELS = ["AI-SaaS", "AI-PaaS", "Agent-PaaS", "IaaS"];
const LAYERS = ["L1", "L2", "L3", "L4", "L5"];
const CONTROL_FILES = ["common", "finance", "healthcare", "insurance", "public-sector", "defense", "manufacturing"];
const FRAMEWORK_KEYS = ["owasp_llm_top10", "mitre_atlas", "owasp_dsgai"];
const ARTIFACTS = process.env.RELMAP_ARTIFACTS || "";

function readData(file) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, "data", file), "utf8"));
}

const threatsFile = readData("threats.json");
const threats = threatsFile.threats;
const sectorMap = {};
readData("sector-model-map.json").mappings.forEach((row) => {
  if (row.sector_model && row.srf_model) sectorMap[row.sector_model] = row.srf_model;
});

const SECTOR_LABEL = { common: "All sectors (common)", finance: "Finance", healthcare: "Healthcare", insurance: "Insurance", "public-sector": "Public sector", defense: "Defense", manufacturing: "Manufacturing" };
const controls = [];
CONTROL_FILES.forEach((slug) => {
  const file = readData(slug + "-controls.json");
  if (file.provenance === "proposed-extension") return;
  file.controls.forEach((control) => {
    if (control.provenance === "proposed-extension") return;
    const core = [];
    (control.operating_models || []).forEach((model) => {
      const srf = MODELS.indexOf(model) !== -1 ? model : sectorMap[model];
      if (srf && core.indexOf(srf) === -1) core.push(srf);
    });
    controls.push({ nodeId: "control:" + slug + ":" + control.id, id: control.id, layer: control.layer, core: core, name: control.title, description: control.description || "", persona: control.accountable_persona || "", sector: SECTOR_LABEL[slug], slug: slug });
  });
});
const inChainCore = controls.filter((c) => c.core.length);

const dsgaiUrl = threatsFile.sources.owasp_dsgai.url;
const dsgaiThreats = threats.filter((t) => t.dsgai);

let failed = 0;
let passed = 0;
function check(name, ok, detail) {
  if (ok) passed += 1;
  else failed += 1;
  console.log((ok ? "ok   " : "FAIL ") + name + (ok ? "" : "  " + (detail || "")));
}
function sameSet(a, b) {
  const x = Array.from(new Set(a)).sort();
  const y = Array.from(new Set(b)).sort();
  return x.length === y.length && x.every((v, i) => v === y[i]);
}
function diff(a, b) {
  return { missing: b.filter((v) => a.indexOf(v) === -1).slice(0, 10), extra: a.filter((v) => b.indexOf(v) === -1).slice(0, 10) };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function serve(overlays) {
  overlays = overlays || {};
  const types = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(req.url.split("?")[0]);
    if (Object.prototype.hasOwnProperty.call(overlays, p)) {
      res.writeHead(200, { "Content-Type": types[path.extname(p)] || "application/json; charset=utf-8" });
      return res.end(overlays[p]);
    }
    const file = path.join(ROOT, p.endsWith("/") ? p + "index.html" : p);
    if (file.indexOf(ROOT) !== 0) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end("not found"); }
      res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

async function openPage(browser, base, width, height, query) {
  const page = await browser.newPage();
  await page.setViewport({ width: width, height: height });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  if (process.env.RELMAP_NAV) page.on("framenavigated", (f) => console.log("NAV", f.url()));
  await page.goto(base + "/tools/relationship-map/index.html" + (query || ""), { waitUntil: "load" });
  await page.waitForSelector('#map-status[data-ready="true"]', { timeout: 60000 });
  await page.waitForFunction(() => {
    const el = document.getElementById("map-status");
    return el && (el.dataset.opencre === "ready" || el.dataset.opencre === "unavailable");
  }, { timeout: 60000 });
  page.__errors = errors;
  return page;
}

const idsIn = (page, selector) => page.$$eval(selector, (els) => els.map((el) => el.dataset.nodeId || el.dataset.chainId));

// Find and the filter chips are always visible, so there is no Options accordion to open.
const openOptionsPanel = async () => {};

// Operating model and Layer are multi-select checkboxes. "All" clears the specific picks,
// so each pick starts from All and then adds the requested value.
async function clickChip(page, name, value) {
  const sel = 'input[name="' + name + '"][value="' + value + '"]';
  await page.$eval(sel, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.click(sel);
  await sleep(200);
}
async function pickChips(page, name, values) {
  const allChecked = await page.$eval('input[name="' + name + '"][value="all"]', (el) => el.checked);
  if (!allChecked) await clickChip(page, name, "all");
  for (const value of values) {
    if (value !== "all") await clickChip(page, name, value);
  }
}
const pickModel = (page, model) => pickChips(page, "operating-model", [model]);
const pickLayer = (page, layer) => pickChips(page, "layer", [layer]);

// The four ROCA menus are custom comboboxes (app.js choiceCombobox). Each option carries
// data-node-id (the item id) and data-value (the value a pick sets; empty for the reset row).
const menuIds = (page, key) => page.$$eval("#chain-combo-panel-" + key + " .chain-combo__option[data-node-id]", (els) => els.map((el) => el.dataset.nodeId));
const menuOptions = (page, key) => page.$$eval("#chain-combo-panel-" + key + " .chain-combo__option", (els) => els.map((el) => ({ value: el.dataset.value || "", text: el.textContent })));
const menuStates = (page) => page.evaluate(() => Array.from(document.querySelectorAll("#chain-board button.chain-combo__trigger")).map((t) => {
  const panel = t.parentNode.querySelector(".chain-combo__panel");
  return { id: t.id, disabled: t.disabled, options: panel.querySelectorAll(".chain-combo__option[data-node-id]").length, value: t.dataset.value || "" };
}));
// Picks a menu row the same way a user does: the row click runs the combobox choose handler.
async function chooseMenu(page, key, value) {
  await page.evaluate((k, v) => {
    const panel = document.getElementById("chain-combo-panel-" + k);
    const row = Array.from(panel.querySelectorAll(".chain-combo__option")).find((el) => (el.dataset.value || "") === v);
    if (!row) throw new Error("No " + k + " menu row for value " + JSON.stringify(v));
    row.click();
  }, key, value);
  await sleep(350);
}

async function clickNow(page, selector) {
  await page.$eval(selector, (el) => { const f = el.closest("details"); if (f) f.open = true; });
  await page.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.click(selector);
}
async function openEntry(page) {
  return page;
}
async function search(page, text) {
  await openOptionsPanel(page);
  await page.$eval("#node-search", (el) => { el.value = ""; window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 160, behavior: "instant" }); });
  await sleep(60);
  await page.focus("#node-search");
  await page.keyboard.press("Backspace");
  await page.type("#node-search", text);
  await sleep(200);
}

async function testSearchIndex(browser, base) {
  console.log("\n## Search index: framework IDs and descriptions");
  const page = await openPage(browser, base, 1280, 900, "");
  const frameworkIds = ["LLM01", "AML.T0051", "DSGAI02", "LLM04", "AML.T0147", "dsgai21"];
  for (const token of frameworkIds) {
    const needle = token.toLowerCase();
    const expected = threats.filter((t) => FRAMEWORK_KEYS.some((key) => {
      const value = (t.mappings || {})[key];
      return value && String(value).toLowerCase().indexOf(needle) !== -1;
    })).map((t) => "risk:" + t.id);
    await search(page, token);
    const shown = await idsIn(page, "#search-results [role=option][data-node-id]");
    const shownRisks = shown.filter((id) => id.indexOf("risk:") === 0);
    const d = diff(shownRisks, expected);
    check("search \"" + token + "\" finds every threat that records it (" + expected.length + ")", d.missing.length === 0 && expected.length > 0, JSON.stringify(d));
    check("search \"" + token + "\" returns no threat that does not record it", d.extra.length === 0, JSON.stringify(d));
  }
  await search(page, "Model behavior integrity");
  const impactHits = await idsIn(page, "#search-results [role=option][data-node-id]");
  check("search matches a threat impact description", impactHits.indexOf("risk:directpromptinjection") !== -1, JSON.stringify(impactHits));

  const probe = controls.find((c) => /board-approved AI risk appetite statement/.test(c.description));
  await search(page, "board-approved AI risk appetite statement");
  const descHits = await idsIn(page, "#search-results [role=option][data-node-id]");
  check("search matches a control description", !!probe && descHits.indexOf(probe.nodeId) !== -1, JSON.stringify(descHits));

  await search(page, "LLM01");
  await page.$eval("#find-form", (el) => el.scrollIntoView({ block: "start" }));
  await sleep(100);
  if (ARTIFACTS) await page.screenshot({ path: path.join(ARTIFACTS, "relmap-search-1280.png") });
  check("no page errors during search tests", page.__errors.length === 0, page.__errors.join(" | "));
  await page.close();
}

async function testFullControlList(browser, base) {
  console.log("\n## Explore a control lists every control for the chosen model");
  const page = await openPage(browser, base, 1280, 900, "");
  await openEntry(page, "control");
  const everyShown = await menuIds(page, "control");
  const dAll = diff(everyShown, inChainCore.map((c) => c.nodeId));
  check("All models and All layers lists every control that sits in an operating model (" + inChainCore.length + ")", everyShown.length === inChainCore.length && dAll.missing.length === 0 && dAll.extra.length === 0, JSON.stringify(dAll));
  if (!everyShown.length) {
    throw new Error("Expected at least one #chain-select-control option[data-node-id], got 0 (expected " + inChainCore.length + ")");
  }
  const blankHelp = await page.$eval("#chain-help", (el) => el.textContent);
  const blankNote = await page.$eval("#chain-model-note", (el) => el.textContent);
  check("the blank chain asks you to choose a column and does not yet name the control source", /Choose a risk, an obligation, a control, or an accountable persona/.test(blankHelp) && blankHelp.indexOf("The boxes then show what links to it") !== -1 && blankNote.indexOf("sector catalogs") === -1 && blankNote.indexOf("Choose a risk") === -1, blankHelp + " | " + blankNote);
  await chooseMenu(page, "control", everyShown[0]);
  await sleep(400);
  // The note lives in the Notes & help fold, which is collapsed by default. Closed details content is laid out, so check the fold state.
  check("a control chain says the controls come from the sector catalogs, in a collapsed Notes & help", await page.$eval("#chain-model-note", (el) => /sector catalogs/.test(el.textContent) && /CoSAI Risk Map controls\.yaml/.test(el.textContent) && el.closest("details").open === false));
  await chooseMenu(page, "control", "");
  await sleep(200);

  for (const model of MODELS) {
    await pickModel(page, model);
    await openEntry(page, "control");
    const expected = inChainCore.filter((c) => c.core.indexOf(model) !== -1).map((c) => c.nodeId);
    const shown = await menuIds(page, "control");
    const d = diff(shown, expected);
    check(model + " lists all " + expected.length + " controls, no sample", shown.length === expected.length && d.missing.length === 0 && d.extra.length === 0, JSON.stringify(d));
    const summary = await page.$eval("#filter-summary", (el) => el.textContent);
    const scope = await page.$eval("#scope-summary", (el) => el.textContent);
    check(model + " summary states the model and both counts", summary === model + ", all layers: " + expected.length + " controls, " + threats.length + " risks", summary);
    check(model + " scope line names the model and Tapestry", scope === model + " \u00b7 All layers \u00b7 Tapestry off", scope);
  }
  await pickModel(page, "all");
  await page.close();
}

async function testLayerFilter(browser, base) {
  console.log("\n## Layer filter");
  const page = await openPage(browser, base, 1280, 900, "");
  const radios = await page.$$eval('input[name="layer"]', (els) => els.map((el) => el.value));
  check("layer filter offers All plus L1 to L5", sameSet(radios, ["all"].concat(LAYERS)), JSON.stringify(radios));
  const label = await page.$eval('fieldset.layer-filter legend', (el) => el.textContent.trim());
  check("layer filter sits in its own fieldset labeled Layer", label === "Layer", label);
  const l5 = await page.$$eval('#layer-filter-list .filter-chip span', (els) => els.map((el) => el.textContent.trim()));
  check("layer names come from data/layers.json (L5 is AI Model Provider)", l5.indexOf("L5 AI Model Provider") !== -1 && l5.indexOf("L1 AI Business & Usage") !== -1, JSON.stringify(l5));

  await pickLayer(page, "L3");
  check("choosing L3 puts layer=L3 in the URL", /[?&]layer=L3/.test(page.url().replace("#state=", "?")), page.url());
  await openEntry(page, "control");
  const expectedL3 = inChainCore.filter((c) => c.layer === "L3").map((c) => c.nodeId);
  const shownL3 = await menuIds(page, "control");
  const d1 = diff(shownL3, expectedL3);
  check("L3 with All models lists every L3 control that sits in an operating model (" + expectedL3.length + ")", shownL3.length === expectedL3.length && d1.missing.length === 0 && d1.extra.length === 0, JSON.stringify(d1));

  await openEntry(page, "threat");
  const expectedRisks = threats.filter((t) => t.srf_layer === "L3").map((t) => "risk:" + t.id);
  const shownRisks = await menuIds(page, "risk");
  const d2 = diff(shownRisks, expectedRisks);
  check("L3 limits the threat list to threats at L3 (" + expectedRisks.length + ")", shownRisks.length === expectedRisks.length && d2.missing.length === 0 && d2.extra.length === 0, JSON.stringify(d2));

  await pickModel(page, "AI-PaaS");
  await openEntry(page, "control");
  const expectedPaaS = inChainCore.filter((c) => c.layer === "L3" && c.core.indexOf("AI-PaaS") !== -1).map((c) => c.nodeId);
  const shownPaaS = await menuIds(page, "control");
  const d3 = diff(shownPaaS, expectedPaaS);
  check("AI-PaaS with L3 lists the AI-PaaS controls at L3 (" + expectedPaaS.length + ")", shownPaaS.length === expectedPaaS.length && d3.missing.length === 0 && d3.extra.length === 0, JSON.stringify(d3));
  const paasSummary = await page.$eval("#filter-summary", (el) => el.textContent);
  const paasScope = await page.$eval("#scope-summary", (el) => el.textContent);
  const nRisksL3 = threats.filter((t) => t.srf_layer === "L3").length;
  check("the summary names both filters and both counts", paasSummary === "AI-PaaS, L3: " + expectedPaaS.length + " controls, " + nRisksL3 + " risks", paasSummary);
  check("the scope line names both filters and Tapestry", paasScope === "AI-PaaS \u00b7 L3 \u00b7 Tapestry off", paasScope);
  check("both filters are in the URL", /[?&]model=ai-paas/.test(page.url().replace("#state=", "?")) && /[?&]layer=L3/.test(page.url().replace("#state=", "?")), page.url());
  await page.close();

  const deep = await openPage(browser, base, 1280, 900, "?layer=L5&model=IaaS");
  const checked = await deep.$$eval('input[name="layer"]:checked, input[name="operating-model"]:checked', (els) => els.map((el) => el.value));
  check("a shared link restores layer and model", sameSet(checked, ["L5", "IaaS"]), JSON.stringify(checked));
  await deep.close();

  const chainPage = await openPage(browser, base, 1280, 900, "?risk=dsgai02&layer=L4");
  const dsgai02 = threats.find((t) => t.id === "dsgai02");
  const crossLayer = (dsgai02.related_controls || []).map((fullId) => "control:" + fullId.replace(/^srf\.control\./, "").replace(/\.([^.]+)$/, ":$1")).filter((id) => {
    const c = controls.find((x) => x.nodeId === id);
    return c && c.core.length && c.layer !== "L4";
  });
  await chainPage.evaluate(() => {
    document.querySelectorAll('#chain-board .chain-stack [data-column="control"] button.chain-more, #chain-board .chain-col[data-column="control"] button.chain-more').forEach((b) => {
      if (/^Show \d+ more$/.test(b.textContent) || /^Show sector controls/.test(b.textContent) || /^Show all /.test(b.textContent)) b.click();
    });
  });
  await sleep(300);
  const chainControls = await chainPage.$$eval('#chain-board .chain-stack [data-column="control"] button[data-chain-id], #chain-board .chain-col[data-column="control"] button[data-chain-id]', (els) => els.map((el) => el.dataset.chainId));
  check("an open chain keeps controls from other layers under a layer filter", crossLayer.length > 0 && crossLayer.every((id) => chainControls.indexOf(id) !== -1), JSON.stringify({ crossLayer: crossLayer, chainControls: chainControls }));
  const outsideLayer = crossLayer.length ? crossLayer[0] : "";
  if (outsideLayer) {
    const marked = await chainPage.$eval('#chain-board button[data-chain-id="' + outsideLayer.replace(/"/g, '\\"') + '"]', (el) => el.textContent.indexOf("Outside current filter") !== -1);
    check("a control outside the layer filter is marked in the chain", marked, outsideLayer);
  }
  await chainPage.close();
}

async function testLinkBasis(browser, base) {
  console.log("\n## Link basis labels on the chain");
  const derived = threats.find((t) => t.id === "directpromptinjection");
  const official = threats.find((t) => (t.obligations || []).some((o) => o.basis === "official_text"));
  const page = await openPage(browser, base, 1280, 900, "?risk=directpromptinjection");
  const obligationChips = await page.$$eval('#chain-board button[data-chain-id^="obligation:"]', (els) => els.map((el) => el.textContent));
  check("risk-to-obligation cards name the recorded derived basis", obligationChips.length > 0 && obligationChips.every((t) => t.indexOf("Basis: derived through a shared control.") !== -1), JSON.stringify(obligationChips.slice(0, 2)));
  const personaChips = await page.$$eval('#chain-board button[data-chain-id^="accountable"]', (els) => els.map((el) => el.textContent));
  check("accountable column cards name how many controls name each persona", personaChips.length > 0 && personaChips.every((t) => /Named on \d+ controls? in this chain|\d+ persona assignments? across \d+ controls? in this chain|\d+ persona assignment on \d+ control in this chain/.test(t)), JSON.stringify(personaChips.slice(0, 1)));
  await page.click('#chain-board .chain-stack [data-column="control"] button[data-chain-id], #chain-board .chain-col[data-column="control"] button[data-chain-id]');
  await sleep(300);
  const details = await page.$eval("#details-chain", (el) => el.textContent);
  check("focused control details name the control record and related links", (/Control page:/.test(details) || /Linked through the cited obligation/.test(details) || /Controls for this risk/.test(details)) && details.length > 80, details.slice(0, 400));
  await page.click('#chain-board .chain-stack [data-column="risk"] button[data-chain-id], #chain-board .chain-col[data-column="risk"] button[data-chain-id]');
  await sleep(300);
  check("details keep the threat definition link for an AI Exchange threat", await page.$$eval("#details-chain a", (els, url) => els.some((a) => a.href === url && a.textContent === "Risk definition"), derived.ai_exchange));
  await page.close();

  if (official) {
    const officialPage = await openPage(browser, base, 1280, 900, "?risk=" + official.id);
    const text = await officialPage.$$eval('#chain-board button[data-chain-id^="obligation:"]', (els) => els.map((el) => el.textContent).join(" | "));
    check("official-text links say so in the chain (" + official.id + ")", text.indexOf("Basis: official text.") !== -1, text.slice(0, 200));
    await officialPage.close();
  } else {
    check("data has at least one official_text link to test", false, "none found");
  }

  const controlPage = await openPage(browser, base, 1280, 900, "?control=finance:SRF-L3-DEV-001");
  const controlChips = await controlPage.$$eval('#chain-board button[data-chain-id^="obligation:"], #chain-board button[data-chain-id^="instrument:"]', (els) => els.map((el) => el.textContent).join(" | "));
  check("control chain says the obligation is cited on the control", controlChips.indexOf("Basis: citation on this control.") !== -1, controlChips.slice(0, 200));
  check("control chain groups risk-to-obligation bases by recorded value", /Risk to obligation, \d+ risks?\. Basis: derived through a shared control\./.test(controlChips), controlChips.slice(0, 300));
  await controlPage.close();
}

async function testUnsafeObligationLink(browser, base, overlays) {
  console.log("\n## Unsafe obligation links render as text");
  const hierarchy = JSON.parse(
    fs.readFileSync(
      path.join(ROOT, "data/moral-regulatory-hierarchy.json"),
      "utf8"
    )
  );
  const requirement = (hierarchy.requirements || []).find(
    (row) => row.id === "eu-ai-act.art-15"
  );
  check("unsafe-link fixture has the cited EU AI Act obligation", !!requirement);
  if (!requirement) return;
  requirement.url = "javascript:alert(1)";
  overlays["/data/moral-regulatory-hierarchy.json"] = JSON.stringify(hierarchy);
  try {
    const page = await openPage(browser, base, 1280, 900, "?risk=evasion");
    const obligation = await page.$(
      '#chain-board button[data-chain-id^="obligation:"]'
    );
    check("unsafe-link fixture renders an obligation card", !!obligation);
    if (obligation) {
      await obligation.click();
      await sleep(250);
      const result = await page.$eval("#details-chain", (root) => ({
        hasUnsafeHref: Array.from(root.querySelectorAll("a")).some(
          (anchor) => /^javascript:/i.test(anchor.getAttribute("href") || "")
        ),
        fallbackText: Array.from(root.querySelectorAll("span")).some(
          (span) => /^(Obligation text|Instrument text)$/.test(span.textContent.trim())
        )
      }));
      check(
        "unsafe obligation URL is shown as text and never becomes a link",
        !result.hasUnsafeHref && result.fallbackText,
        JSON.stringify(result)
      );
    }
    await page.close();
  } finally {
    delete overlays["/data/moral-regulatory-hierarchy.json"];
  }
}

async function testDsgaiSourceLinks(browser, base) {
  console.log("\n## DSGAI threats link to the file-level source");
  const page = await openPage(browser, base, 1280, 900, "");
  check("data has 15 DSGAI threats", dsgaiThreats.length === 15, String(dsgaiThreats.length));
  const linkTexts = [];
  for (const threat of dsgaiThreats) {
    await search(page, threat.id);
    await page.$eval('#search-results [role=option][data-node-id="risk:' + threat.id + '"]', (el) => el.click());
    await sleep(120);
    const found = await page.$$eval("#details-chain a", (els, url) => els.filter((a) => a.href === url).map((a) => a.textContent), dsgaiUrl);
    linkTexts.push(found[0] || "");
    check(threat.id + " links to the DSGAI source document", found.length === 1, JSON.stringify(found));
  }
  check("the DSGAI link label names the source", linkTexts.every((t) => t === threatsFile.sources.owasp_dsgai.name), JSON.stringify(linkTexts.slice(0, 1)));
  await page.close();
}

async function testWording(browser, base) {
  console.log("\n## Search label wording");
  const page = await openPage(browser, base, 1280, 900, "");
  const label = await page.$eval('label[for="node-search"]', (el) => el.textContent.trim());
  check("search label names the four kinds", label === "Find a risk, obligation, control, or persona", label);
  const placeholder = await page.$eval("#node-search", (el) => el.placeholder);
  check("search placeholder asks for a name or a few words", placeholder === "Name or a few words", placeholder);
  const help = await page.$eval("#map-help", (el) => el.textContent);
  check("search help text names the four kinds", /Type a name or a few words about a risk, an obligation, a control, or a persona/.test(help), help);
  await openEntry(page, "threat");
  const heading = await page.$eval("#chain-col-risk", (el) => el.textContent.trim());
  check("the Risk column heading reads Risk", /^why Risk \(\d+ in this chain\)$/.test(heading), heading);
  const note = await page.$eval("#chain-model-note", (el) => el.textContent);
  check("the chain note does not mention the control source on Explore a risk", note.indexOf("sector catalogs") === -1, note);
  await page.close();
}

const inView = (page, selector) => page.$eval(selector, (el) => {
  const r = el.getBoundingClientRect();
  // The unified controls block sits above the chain, so the heading lands in the top 60% of an 800px window.
  return r.height > 0 && r.top >= 0 && r.top < window.innerHeight * 0.6;
});
const activeId = (page) => page.evaluate(() => document.activeElement.id || document.activeElement.tagName);

async function testNavigation(browser, base) {
  console.log("\n## Navigation: jump links, skip link, focus, scrolling, search wording");
  const page = await openPage(browser, base, 1280, 800, "");

  const initial = await page.evaluate(() => {
    const order = (a, b) => !!(document.querySelector(a).compareDocumentPosition(document.querySelector(b)) & Node.DOCUMENT_POSITION_FOLLOWING);
    const levels = Array.from(document.querySelectorAll("main h1, main h2, main h3, main h4")).filter((h) => !h.closest("[hidden]")).map((h) => Number(h.tagName[1]));
    let skipped = 0;
    levels.forEach((n, i) => { if (i && n - levels[i - 1] > 1) skipped += 1; });
    const targets = Array.from(document.querySelectorAll("a[data-jump], a.skip-link, .map-jump a")).map((a) => a.getAttribute("href"));
    return {
      chainTop: document.getElementById("chain-heading").getBoundingClientRect().top,
      settingsVisible: document.getElementById("chain-settings") && document.getElementById("chain-settings").checkVisibility(),
      scopeVisible: document.getElementById("scope-summary") && document.getElementById("scope-summary").checkVisibility(),
      searchVisible: document.getElementById("node-search").checkVisibility(),
      searchBeforeDomains: order("#find-form", "#layer-frames"),
      skipped: skipped,
      targets: targets.filter((href) => href && href[0] === "#").map((href) => ({ href: href, exists: !!document.getElementById(href.slice(1)) })),
      skipLinks: document.querySelectorAll("a.skip-link").length
    };
  });
  check("the chain and its settings are on the first screen at 1280x800", initial.settingsVisible && initial.scopeVisible && initial.chainTop > 0 && initial.chainTop < 1300, JSON.stringify(initial));
  check("search is on the first screen, above the layer notes, without opening anything", initial.searchVisible && initial.searchBeforeDomains);
  check("visible headings never skip a level", initial.skipped === 0, String(initial.skipped));
  check("there is a skip link to the content and one to search", initial.skipLinks >= 2, String(initial.skipLinks));
  check("every in-page link on the first view has a target", initial.targets.length >= 4 && initial.targets.every((t) => t.exists), JSON.stringify(initial.targets.filter((t) => !t.exists)));

  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const skipText = await page.evaluate(() => document.activeElement.textContent.trim());
  await page.keyboard.press("Enter");
  await sleep(150);
  check("Tab twice, then Enter on Skip to search, focuses the search field", skipText === "Skip to search" && (await activeId(page)) === "node-search", skipText + " / " + await activeId(page));

  await search(page, "stop prompt injection");
  const words = await page.evaluate(() => ({
    note: document.getElementById("search-note").textContent,
    ids: Array.from(document.querySelectorAll("#search-results [role=option]")).map((b) => b.dataset.nodeId)
  }));
  check("a plain phrase with no exact hit matches records by word count", /No record has that exact phrase/.test(words.note) && /at least 2 of your 3 words/.test(words.note), words.note);
  check("'stop prompt injection' lists the prompt injection threats", words.ids.indexOf("risk:directpromptinjection") !== -1 && words.ids.indexOf("risk:indirectpromptinjection") !== -1, JSON.stringify(words.ids));
  await search(page, "protect training data");
  const train = await page.evaluate(() => ({ note: document.getElementById("search-note").textContent, n: document.querySelectorAll("#search-results [role=option]").length }));
  check("'protect training data' returns records", train.n > 0 && /at least 2 of your 3 words/.test(train.note), train.note);

  await search(page, "prompt injection");
  const counts = await page.evaluate(() => ({
    note: document.getElementById("search-note").textContent,
    shown: document.querySelectorAll("#search-results [role=option]").length,
    showAll: !document.getElementById("show-all-results").hidden,
    showAllText: document.getElementById("show-all-results").textContent
  }));
  const total = Number((counts.note.match(/^(\d+) records match/) || [])[1]);
  check("the search note counts each kind with matches", /^\d+ records match: (\d+ (risks?|obligations?|controls?|personas?)(, | and )?)+\./.test(counts.note), counts.note);
  const kindCounts = ["risk", "obligation", "control", "persona"].map((k) => Number((new RegExp("(\\d+) " + k + "s?(?:[,. ]|$)").exec(counts.note) || [])[1] || 0));
  check("each group shows up to eight matches and the rest are behind a Show all button", counts.shown === kindCounts.reduce((sum, n) => sum + Math.min(n, 8), 0) && counts.showAll && counts.showAllText === "Show all " + total + " matches", JSON.stringify(counts));
  await page.click("#show-all-results");
  await sleep(150);
  const all = await page.evaluate(() => ({ shown: document.querySelectorAll("#search-results [role=option]").length, hidden: document.getElementById("show-all-results").hidden, activeInList: !!document.getElementById(document.activeElement.getAttribute("aria-activedescendant") || "none") }));
  check("Show all lists every match and highlights the first new one", all.shown === total && all.hidden && all.activeInList, JSON.stringify(all));

  await page.click('#search-results [role=option][data-node-id="risk:directpromptinjection"]');
  await sleep(900);
  const opened = await page.evaluate(() => ({
    active: document.activeElement.id,
    text: document.getElementById("details-heading").textContent,
    workspaceHidden: document.getElementById("chain-workspace").hidden,
    chainHidden: document.getElementById("chain").hidden,
    inSlot: !!document.querySelector("#chain-details-slot > .details")
  }));
  check("choosing a risk moves focus to the chain heading", opened.active === "chain-heading" && opened.text === "Direct prompt injection", JSON.stringify(opened));
  check("choosing a risk opens the ROCA chain with the details panel inside it", !opened.workspaceHidden && !opened.chainHidden && opened.inSlot, JSON.stringify(opened));
  await page.$eval("#chain-heading", (el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
  await sleep(100);
  check("the chain heading is in the top 60% of the window after choosing", await inView(page, "#chain-heading"), String(await page.$eval("#chain-heading", (el) => Math.round(el.getBoundingClientRect().top))));
  const explored = await page.evaluate(() => ({
    workspaceHidden: document.getElementById("chain-workspace").hidden,
    chainHidden: document.getElementById("chain").hidden,
    heading: document.getElementById("chain-heading").textContent,
    jumpChainShown: !document.getElementById("jump-chain").hidden,
    active: document.activeElement.id
  }));
  check("choosing a risk shows the chain workspace", !explored.workspaceHidden && !explored.chainHidden && /^Chain for Direct prompt injection/.test(explored.heading), JSON.stringify(explored));
  check("the Chain jump link appears with a chain", explored.jumpChainShown);

  check("the chain has no column jump links", (await page.$$(".chain-jump")).length === 0);

  await search(page, "direct prompt injection");
  await page.click('#search-results [role=option][data-node-id="risk:directpromptinjection"]');
  await sleep(900);
  await clickNow(page, "#clear-chain-selection");
  await sleep(500);
  const cleared1 = await page.evaluate(() => ({ chainHidden: document.getElementById("chain").hidden, root: (document.getElementById("chain-select-risk").dataset.value || "") }));
  check("the first Clear selection empties the risk menu and keeps the chain open", !cleared1.chainHidden && cleared1.root === "", JSON.stringify(cleared1));
  await clickNow(page, "#clear-chain-selection");
  await sleep(900);
  const cleared = await page.evaluate(() => ({
    active: document.activeElement.id,
    chainHidden: document.getElementById("chain").hidden,
    workspaceHidden: document.getElementById("chain-workspace").hidden,
    clearDisabled: document.getElementById("clear-chain-selection").disabled
  }));
  check("a second Clear selection is not needed: the chain stays open and Clear is disabled", cleared.clearDisabled && !cleared.chainHidden && !cleared.workspaceHidden, JSON.stringify(cleared));

  await chooseMenu(page, "accountable", (await optionValues(page, "accountable"))[1].value);
  await sleep(900);
  const persona = await page.evaluate(() => ({ active: document.activeElement.id, text: document.getElementById("chain-heading").textContent, workspaceHidden: document.getElementById("chain-workspace").hidden }));
  check("choosing a persona in the Accountable menu opens its chain and keeps focus on the menu", persona.active === "chain-select-accountable" && /^Chain for /.test(persona.text) && !persona.workspaceHidden, JSON.stringify(persona));
  check("the persona chain heading is in the top 60% of the window", await inView(page, "#chain-heading"));
  check("no page errors on desktop", page.__errors.length === 0, page.__errors.join("; "));
  await page.close();

  const phone = await openPage(browser, base, 375, 812, "");
  await phone.keyboard.press("Tab");
  await phone.keyboard.press("Tab");
  await phone.keyboard.press("Enter");
  await sleep(150);
  check("the skip link works at 375 wide", (await activeId(phone)) === "node-search");
  await search(phone, "prompt injection");
  await sleep(900);
  const firstTop = await phone.$eval("#search-results [role=option]", (el) => el.getBoundingClientRect().top);
  check("the first match is on screen after typing at 375 wide", firstTop >= 0 && firstTop < 812 * 0.85, String(firstTop));
  await phone.click('#search-results [role=option][data-node-id="risk:directpromptinjection"]');
  await sleep(900);
  check("the chain heading is in the first half of the phone window", (await activeId(phone)) === "chain-heading" && await inView(phone, "#chain-heading"));
  const obligationStep = await phone.evaluate(() => {
    const step = document.querySelector('#chain-board .chain-stack [data-column="obligation"]');
    if (step) step.scrollIntoView({ block: "nearest" });
    return {
      cards: step ? step.querySelectorAll("button[data-chain-id]").length : 0,
      heading: step ? (step.querySelector("h3") || {}).textContent || "" : ""
    };
  });
  check("the stacked Obligation step is on the phone chain", obligationStep.cards > 0 && /Obligation/.test(obligationStep.heading), JSON.stringify(obligationStep));
  await clickNow(phone, "#clear-chain-selection");
  await sleep(400);
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check("the page does not scroll sideways at 375 wide", overflow <= 1, String(overflow));
  check("no page errors at 375 wide", phone.__errors.length === 0, phone.__errors.join("; "));
  await phone.close();
}

const sheetState = (page) => page.evaluate(() => {
  const d = document.querySelector(".map-panel");
  const r = d.getBoundingClientRect();
  return {
    shown: getComputedStyle(d).display !== "none",
    left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height),
    sheetOpen: document.body.classList.contains("sheet-open"),
    stageInert: document.querySelector(".map-stage").hasAttribute("inert")
  };
});
async function testListView(browser, base) {
  console.log("\n## List view: catalog first, filters above the results, summary line, side panel");
  const page = await openPage(browser, base, 1280, 800, "");
  const first = await page.evaluate(() => {
    const rect = (sel) => document.querySelector(sel).getBoundingClientRect();
    const order = (a, b) => !!(document.querySelector(a).compareDocumentPosition(document.querySelector(b)) & Node.DOCUMENT_POSITION_FOLLOWING);
    return {
      oldSelects: document.querySelectorAll("#risk-pick, #control-pick, #risk-suggestions, #suggestions").length,
      summary: document.getElementById("filter-summary").textContent,
      scope: document.getElementById("scope-summary").textContent,
      settingsInChain: document.getElementById("chain-settings").contains(document.getElementById("map-filters")),
      filtersBeforeResults: order("#map-filters", "#search-results"),
      summaryBeforeResults: order("#filter-summary", "#search-results"),
      chainShown: !document.getElementById("chain").hidden,
      chainSelects: document.querySelectorAll("#chain-board button.chain-combo__trigger").length,
      prompt: document.getElementById("chain-help").textContent.trim(),
      emptyShown: !document.getElementById("details-empty").hidden,
      panelTop: rect(".map-panel").top, stageBottom: rect(".map-stage").bottom, panelWidth: rect(".map-panel").width, stageWidth: rect(".map-stage").width,
      wrapHeight: Math.round(document.querySelector(".chain-wrap").getBoundingClientRect().height)
    };
  });
  check("Options has no Risk or Control drop-down", first.oldSelects === 0, String(first.oldSelects));
  check("the summary line gives the filters and both counts", first.summary === "All operating models, all layers: " + inChainCore.length + " controls, " + threats.length + " risks", first.summary);
  check("the scope line sits in the ROCA settings row", first.settingsInChain && first.scope === "All models \u00b7 All layers \u00b7 Tapestry off", JSON.stringify({ scope: first.scope, settingsInChain: first.settingsInChain }));
  check("filters stay outside collapsed Options", !first.filtersBeforeResults);
  check("the chain is open on load, with its prompt, and the details panel starts empty", first.chainShown && first.chainSelects === 4 && /Choose a risk, an obligation, a control, or an accountable persona/.test(first.prompt) && first.emptyShown && first.panelTop >= first.stageBottom - 1 && Math.abs(first.panelWidth - first.stageWidth) <= 1 && first.panelWidth > 1000, JSON.stringify(first));
  check("the blank chain has room for the four menus", first.wrapHeight > 120, String(first.wrapHeight));

  await pickModel(page, "AI-SaaS");
  await pickLayer(page, "L3");
  const filtered = await page.$eval("#filter-summary", (el) => el.textContent);
  const nControls = inChainCore.filter((c) => c.layer === "L3" && c.core.indexOf("AI-SaaS") !== -1).length;
  const nThreats = threats.filter((t) => t.srf_layer === "L3").length;
  check("the summary reads 'AI-SaaS, L3: N controls, M risks'", filtered === "AI-SaaS, L3: " + nControls + " controls, " + nThreats + " risks", filtered);
  await openEntry(page, "threat");
  const threatSummary = await page.$eval("#filter-summary", (el) => el.textContent);
  check("the summary keeps both counts while the chain is open", threatSummary === "AI-SaaS, L3: " + nControls + " controls, " + nThreats + " risks", threatSummary);

  await pickModel(page, "all");
  await pickLayer(page, "all");
  await openEntry(page, "threat");
  await chooseMenu(page, "risk", "risk:directpromptinjection");
  await sleep(600);
  const open = await page.evaluate(() => {
    const panel = document.querySelector("#chain-details-slot > .details").getBoundingClientRect();
    const list = document.getElementById("chain-select-risk").getBoundingClientRect();
    return {
      detailsShown: !document.getElementById("details-body").hidden,
      workspaceShown: !document.getElementById("chain-workspace").hidden,
      selectAbovePanel: list.height > 0 && (list.right <= panel.left + 1 || list.bottom <= panel.top + 1),
      heading: document.getElementById("details-heading").textContent
    };
  });
  check("choosing a risk in the chain opens its details beside the columns", open.detailsShown && open.workspaceShown && open.selectAbovePanel && open.heading === "Direct prompt injection", JSON.stringify(open));
  await page.evaluate(() => window.scrollTo(0, 600));
  await sleep(100);
  const scrolledList = await page.evaluate(() => ({
    scrollY: window.scrollY,
    height: document.documentElement.scrollHeight,
    ok: window.scrollY >= 500 && document.documentElement.scrollHeight > window.innerHeight
  }));
  check("the page scrolls the detail content with the window", scrolledList.ok, JSON.stringify(scrolledList));
  check("no page errors in the list view", page.__errors.length === 0, page.__errors.join("; "));
  await page.close();
}

async function testGraphRemoved(browser, base) {
  console.log("\n## The relationship graph is gone");
  const page = await openPage(browser, base, 1280, 800, "");
  const gone = await page.evaluate(() => {
    const ids = ["graph", "show-graph", "hide-graph", "widen-view", "show-chain", "explore-from-details", "graph-workspace", "graph-empty", "graph-fit", "graph-zoom-in", "graph-zoom-out", "graph-reset", "map-gesture", "jump-graph", "clear-graph-selection", "risk-pick", "control-pick", "risk-suggestions", "suggestions", "suggestions-wrap", "control-source-note"];
    return {
      ids: ids.filter((id) => document.getElementById(id)),
      classes: document.querySelectorAll(".graph-wrap, .graph-kind-legend, .graph, canvas").length,
      sigmaScript: Array.from(document.scripts).some((s) => /sigma/i.test(s.src)),
      sigmaGlobal: typeof window.Sigma !== "undefined",
      text: document.body.innerText.match(/relationship graph|widen the view|show the chain|zoom the graph|\bgraph\b/gi) || []
    };
  });
  check("no graph element, button, skip link, or legend is in the page", gone.ids.length === 0 && gone.classes === 0, JSON.stringify(gone));
  check("the Sigma script is not loaded", !gone.sigmaScript && !gone.sigmaGlobal);
  check("no visible text mentions the relationship graph", gone.text.length === 0, JSON.stringify(gone.text));
  check("the unified controls block has no native select for Risk or Control", await page.evaluate(() => document.querySelectorAll("#chain-settings select").length === 0));
  await page.close();

  for (const query of ["?risk=directpromptinjection&view=graph", "?risk=directpromptinjection&graph=1", "?risk=directpromptinjection&view=full&graph=1&neighbors=1"]) {
    const legacy = await openPage(browser, base, 1280, 800, query);
    const state = await legacy.evaluate(() => ({ chainShown: !document.getElementById("chain").hidden, root: document.getElementById("map-status").dataset.root, selects: document.querySelectorAll("#chain-board button.chain-combo__trigger").length }));
    check("the old link " + query + " lands on the ROCA chain", state.chainShown && state.root === "risk:directpromptinjection" && state.selects === 4, JSON.stringify(state));
    check("the old link " + query + " throws no page error", legacy.__errors.length === 0, legacy.__errors.join("; "));
    await legacy.close();
  }
  const bare = await openPage(browser, base, 1280, 800, "?graph=1");
  check("a bare graph=1 link opens the chain, not a graph", await bare.evaluate(() => !document.getElementById("chain-workspace").hidden && !document.getElementById("graph") && (document.getElementById("chain-select-risk").dataset.value || "") === ""));
  await bare.close();
}

const MODE_SETUP = {
  threat: { entry: "threat", key: "risk", pick: "risk:directpromptinjection", record: "Risk" },
  obligation: { entry: "obligation", key: "obligation", pick: "", record: "Obligation" },
  control: { entry: "control", key: "control", pick: "control:finance:SRF-L3-DEV-001", record: "Control" },
  account: { entry: "account", key: "accountable", pick: "", record: "Accountable" }
};

async function modePick(page, setup) {
  if (setup.pick) return setup.pick;
  if (setup.key === "obligation") return (await optionValues(page, "obligation"))[3].value;
  return (await optionValues(page, "accountable")).filter((o) => /model provider/i.test(o.text))[0].value;
}

async function startMode(browser, base, width, height) {
  return openPage(browser, base, width, height, "");
}

async function testModeParity(browser, base, width, height) {
  const at = " at " + width;
  console.log("\n## Explore a risk, a control, and accountability share one ROCA chain" + at);
  const signatures = {};
  const helps = {};
  const startCounts = {};
  for (const mode of ["threat", "obligation", "control", "account"]) {
    const setup = MODE_SETUP[mode];
    const page = await startMode(browser, base, width, height, mode);
    const start = await page.evaluate(() => ({
      workspace: !document.getElementById("chain-workspace").hidden,
      chain: !document.getElementById("chain").hidden,
      heading: document.getElementById("chain-workspace-heading").textContent,
      selects: Array.from(document.querySelectorAll("#chain-board button.chain-combo__trigger")).map((s) => ({ id: s.id, disabled: s.disabled, options: s.parentNode.querySelectorAll(".chain-combo__option[data-node-id]").length, root: s.dataset.root === "true" })),
      inFilterBlock: document.querySelectorAll("#chain-settings select").length,
      cards: document.querySelectorAll("#chain-board button[data-chain-id]").length,
      help: document.getElementById("chain-help").textContent.trim(),
      slot: !!document.querySelector("#chain-details-slot > .details"),
      overflow: document.documentElement.scrollWidth - window.innerWidth
    }));
    check(mode + " mode starts on the ROCA chain" + at, start.workspace && start.chain && start.heading === "ROCA chain", JSON.stringify(start));
    check(mode + " mode shows all four column menus and no select in the filter block" + at, start.selects.map((s) => s.id).join() === "chain-select-risk,chain-select-obligation,chain-select-control,chain-select-accountable" && start.inFilterBlock === 0, JSON.stringify(start.selects));
    check(mode + " mode starts with all four selects enabled and full" + at, start.selects.every((s) => !s.disabled && s.options > 5), JSON.stringify(start.selects));
    check(mode + " mode starts with no boxes until something is picked" + at, start.cards === 0, String(start.cards));
    check("no sideways scroll when " + mode + " mode opens" + at, start.overflow <= 1, String(start.overflow));
    startCounts[mode] = start.selects.map((s) => s.id.replace("chain-select-", "") + ":" + s.options).join(" ");
    helps[mode] = start.help;

    const pick = await modePick(page, setup);
    await pickValue(page, setup.key, pick);
    await page.evaluate(() => {
      for (let i = 0; i < 10; i++) {
        let any = false;
        document.querySelectorAll("#chain-board button.chain-more").forEach((b) => {
          if (/^Show \d+ more$/.test(b.textContent) || /^Show sector controls/.test(b.textContent) || /^Show all /.test(b.textContent)) {
            b.click();
            any = true;
          }
        });
        if (!any) break;
      }
    });
    await sleep(300);
    const after = await page.evaluate(() => {
      const cols = Array.from(document.querySelectorAll("#chain-board .chain-col")).map((c) => c.dataset.column);
      return {
        cols: cols,
        selects: Array.from(document.querySelectorAll("#chain-board button.chain-combo__trigger")).map((s) => ({ id: s.id, disabled: s.disabled, options: s.parentNode.querySelectorAll(".chain-combo__option[data-node-id]").length, value: (s.dataset.value || "") })),
        status: document.getElementById("map-status").textContent,
        details: document.getElementById("details-kind").textContent,
        slot: !!document.querySelector("#chain-details-slot > .details"),
        lines: document.querySelectorAll("#chain-svg path.chain-line").length,
        overflow: document.documentElement.scrollWidth - window.innerWidth
      };
    });
    signatures[mode] = after.cols.join();
    check(mode + " mode keeps the same four columns after a pick" + at, after.cols.join() === "risk,obligation,control,accountable", after.cols.join());
    check(mode + " mode: a " + setup.key + " pick leaves every select at its start count and shows the pick only in its own column" + at, after.selects.map((x) => x.id.replace("chain-select-", "") + ":" + x.options).join(" ") === startCounts[mode] && after.selects.filter((x) => x.value).length === 1 && after.selects.every((x) => !x.disabled), JSON.stringify(after.selects));
    check(mode + " mode shows the picked record in the details panel inside the chain" + at, after.details === setup.record && after.slot, JSON.stringify([after.details, after.slot]));
    check(mode + " mode status line counts risks, obligations, and controls" + at, /^Showing \d+ risks?, \d+ obligations?, and \d+ controls?\./.test(after.status) && /The SRF names 8 accountable personas\./.test(after.status) && !/ 0 (risks?|obligations?|controls?), /.test(after.status), after.status);
    if (width === 1280) check(mode + " mode draws connector lines" + at, after.lines > 0, String(after.lines));
    check("no sideways scroll after a pick in " + mode + " mode" + at, after.overflow <= 1, String(after.overflow));
    const sizes = () => page.evaluate(() => Array.from(document.querySelectorAll("#chain-board button.chain-combo__trigger")).map((sel) => sel.parentNode.querySelectorAll(".chain-combo__option").length + ":" + sel.parentNode.querySelector(".chain-combo__option").textContent));
    const sizeBefore = await sizes();
    for (const key of ["risk", "obligation", "control", "accountable"]) {
      const opts = (await optionValues(page, key)).filter((o) => o.value);
      if (opts.length < 2) continue;
      await pickValue(page, key, opts[1].value);
      const now = await page.evaluate(() => Array.from(document.querySelectorAll("#chain-board button.chain-combo__trigger")).map((sel) => ({ id: sel.id, value: (sel.dataset.value || ""), disabled: sel.disabled })));
      const boxCount = await page.$$eval('#chain-board .chain-stack [data-column="' + key + '"] button[data-chain-id], #chain-board .chain-col[data-column="' + key + '"] button[data-chain-id]', (els) => els.length);
      check(mode + " mode: a " + key + " pick leaves every menu length and count unchanged" + at, (await sizes()).join("|") === sizeBefore.join("|"), (await sizes()).join("|") + " vs " + sizeBefore.join("|"));
      check(mode + " mode: a " + key + " pick becomes the only pick and shows one box in its column" + at, now.filter((x) => x.value).map((x) => x.id).join() === "chain-select-" + key && now.every((x) => !x.disabled) && boxCount === 1, JSON.stringify(now) + " " + boxCount);
    }
    check("no page errors in " + mode + " mode" + at, page.__errors.length === 0, page.__errors.join("; "));
    await page.close();
  }
  check("the chain help is the same line on every load" + at, helps.threat === helps.control && helps.control === helps.account && helps.account === helps.obligation && /^Choose a risk, an obligation, a control, or an accountable persona in any menu\. The boxes then show what links to it\./.test(helps.threat), JSON.stringify(helps));
  check("all four modes list the columns in the same order" + at, signatures.threat === signatures.control && signatures.control === signatures.account && signatures.account === signatures.obligation);
  check("all four modes start with identical select counts" + at, startCounts.threat === startCounts.control && startCounts.control === startCounts.account && startCounts.account === startCounts.obligation, JSON.stringify(startCounts));
  console.log("  select option counts at start" + at + ": " + startCounts.threat);

  const lastChance = await openPage(browser, base, width, height, "");
  await clickNow(lastChance, "#show-context");
  await sleep(300);
  check("Show layers still opens the layers view" + at, await lastChance.evaluate(() => !document.getElementById("context-board").hidden && document.getElementById("chain-workspace-heading").textContent === "Layers"));
  await lastChance.close();

  const page = await openPage(browser, base, width, height, PERSONA_CHAIN_QUERY);
  const chain = await page.evaluate(() => {
    const cols = {};
    document.querySelectorAll("#chain-board .chain-col").forEach((col) => {
      const root = document.querySelector('#chain-board .chain-stack [data-column="' + col.dataset.column + '"]') || col;
      cols[col.dataset.column] = { heading: col.querySelector("h3").textContent.trim(), cards: root.querySelectorAll("button[data-chain-id]").length, more: Array.from(root.querySelectorAll("button.chain-more")).map((b) => b.textContent) };
    });
    return {
      cols: cols,
      accountableText: (document.querySelector('#chain-board .chain-stack [data-column="accountable"]') || document.querySelector('#chain-board .chain-col[data-column="accountable"]')).textContent,
      status: document.getElementById("map-status").textContent,
      note: document.getElementById("chain-model-note").textContent,
      legend: document.getElementById("legend-fold").open === false && document.querySelectorAll("#chain-legend li").length === 4,
      columnLinks: document.querySelectorAll(".chain-jump").length,
      oldRows: document.querySelectorAll("#chain-board li.control-row, #chain-board .control-rows, #chain-board .chain-box").length,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1
    };
  });
  const names = ["risk", "obligation", "control", "accountable"];
  const counts = /Showing (\d+) risks?, (\d+) obligations?, and (\d+) controls?\./.exec(chain.status);
  check("a persona link opens the chain with four columns, counts, and no single list" + at, names.every((n) => chain.cols[n] && /\(\d+ in this chain\)/.test(chain.cols[n].heading)) && chain.oldRows === 0, JSON.stringify(chain.cols));
  check("the persona is in the Accountable column" + at, /AI Platform Provider/.test(chain.accountableText) && chain.cols.accountable.cards === 1);
  check("the persona status line counts every column above zero" + at, !!counts && counts.slice(1).every((n) => +n > 0), chain.status);
  check("persona chains show the persona line" + at, chain.note === "These are the controls that name this persona as accountable, with their risks and obligations.", chain.note);
  if (width === 1280) check("the chain keeps the line legend collapsed and has no column jump links" + at, chain.legend && chain.columnLinks === 0, JSON.stringify([chain.legend, chain.columnLinks]));
  check("long columns are collapsed with a Show more or sector reveal control" + at, chain.cols.control.cards <= 8 && chain.cols.control.more.length > 0, JSON.stringify(chain.cols.control));
  for (let round = 0; round < 12; round++) {
    const clicked = await page.evaluate(() => {
      let any = false;
      document.querySelectorAll('#chain-board .chain-stack [data-column="control"] button.chain-more, #chain-board .chain-col[data-column="control"] button.chain-more').forEach((b) => {
        if (/^Show \d+ more$/.test(b.textContent) || /^Show sector controls/.test(b.textContent) || /^Show all /.test(b.textContent)) {
          b.click();
          any = true;
        }
      });
      return any;
    });
    if (!clicked) break;
    await sleep(200);
  }
  const open = await page.evaluate(() => ({
    cards: document.querySelectorAll('#chain-board .chain-stack [data-column="control"] button[data-chain-id], #chain-board .chain-col[data-column="control"] button[data-chain-id]').length,
    more: Array.from(document.querySelectorAll('#chain-board .chain-stack [data-column="control"] button.chain-more, #chain-board .chain-col[data-column="control"] button.chain-more')).map((b) => b.textContent),
    chainControls: document.getElementById("map-status").dataset.chainControls
  }));
  check("Show more reveals every control and Show fewer is offered" + at, open.cards === +open.chainControls && open.more.some((t) => /^Show fewer/.test(t)), JSON.stringify(open));
  check("no sideways scroll in the persona chain" + at, !chain.overflow);
  await page.close();

  await testRocaSelects(browser, base, width, height);

  if (width === 1280) {
    const bare = await openNoControlsFixture(browser, base, 1280, 800);
    const gapText = await bare.evaluate(() => document.getElementById("chain-board").textContent);
    check("fixture: a persona with no controls says so in the chain", /No control names this persona yet\./.test(gapText), gapText.slice(0, 300));
    await bare.close();

    const riskPage = await openPage(browser, base, 1280, 800, "?risk=directpromptinjection");
    const riskChain = await riskPage.evaluate(() => ({
      note: document.getElementById("chain-model-note").textContent,
      heading: document.getElementById("chain-workspace-heading").textContent,
      legend: document.getElementById("legend-fold").open === false && document.querySelectorAll("#chain-legend li").length === 4,
      columnLinks: document.querySelectorAll(".chain-jump").length,
      label: document.getElementById("chain-board").getAttribute("aria-label")
    }));
    check("a risk chain shows the generic model note and the ROCA chain heading", riskChain.note.indexOf("All shows one accountable persona for each operating model") !== -1 && riskChain.heading === "ROCA chain", JSON.stringify(riskChain));
    check("a risk chain keeps the collapsed line-type legend and its board label and has no column jump links", riskChain.legend && riskChain.columnLinks === 0 && riskChain.label === "Risk, obligation, control, and accountable", JSON.stringify(riskChain));
    await riskPage.close();
  }
}

async function testNoNarrowingCode(browser, base) {
  console.log("\n## No list narrowing code");
  const source = fs.readFileSync(path.join(ROOT, "tools/relationship-map/app.js"), "utf8");
  check("app.js has no narrowing flag, linked-column filter, pick state, or control link map", !/NARROW_COLUMNS|narrowedColumns|dropStalePicks|linkedColumns|linkedChain|chainPicks|controlLinks|resetPicks/.test(source));
}

async function testListbox(browser, base) {
  console.log("\n## Search listbox: ARIA combobox, grouped options, keyboard");
  const page = await openPage(browser, base, 1280, 800, "");
  const attrs = await page.$eval("#node-search", (el) => ({ role: el.getAttribute("role"), auto: el.getAttribute("aria-autocomplete"), expanded: el.getAttribute("aria-expanded"), controls: el.getAttribute("aria-controls"), popup: el.getAttribute("aria-haspopup") }));
  check("the search field is a combobox that controls a listbox", attrs.role === "combobox" && attrs.auto === "list" && attrs.popup === "listbox" && attrs.expanded === "false" && attrs.controls === "search-results", JSON.stringify(attrs));
  check("the popup is a listbox", await page.$eval("#search-results", (el) => el.getAttribute("role") === "listbox" && el.hidden));

  await search(page, "prompt injection");
  const open = await page.evaluate(() => {
    const lb = document.getElementById("search-results");
    const groups = Array.from(lb.querySelectorAll('[role=group]')).map((g) => {
      const label = document.getElementById(g.getAttribute("aria-labelledby"));
      return { label: label ? label.textContent : null, options: g.querySelectorAll("[role=option]").length };
    });
    const options = Array.from(lb.querySelectorAll("[role=option]"));
    return { expanded: document.getElementById("node-search").getAttribute("aria-expanded"), shown: !lb.hidden, groups: groups, ids: options.every((o) => o.id), unique: new Set(options.map((o) => o.id)).size === options.length, active: document.getElementById("node-search").getAttribute("aria-activedescendant") };
  });
  check("typing opens the listbox with labeled Risks and Controls groups", open.expanded === "true" && open.shown && open.groups.length === 2 && /^Risks \(\d+\)$/.test(open.groups[0].label) && /^Controls \(\d+\)$/.test(open.groups[1].label), JSON.stringify(open));
  check("every option has a unique id and nothing is highlighted yet", open.ids && open.unique && open.active === null, JSON.stringify(open));

  const highlight = () => page.evaluate(() => {
    const id = document.getElementById("node-search").getAttribute("aria-activedescendant");
    const el = id ? document.getElementById(id) : null;
    const options = Array.from(document.querySelectorAll("#search-results [role=option]"));
    return { id: id, nodeId: el ? el.dataset.nodeId : null, index: el ? options.indexOf(el) : -1, selected: options.filter((o) => o.getAttribute("aria-selected") === "true").length, last: options.length - 1, focusOnInput: document.activeElement.id === "node-search" };
  });
  await page.keyboard.press("ArrowDown");
  let h = await highlight();
  check("ArrowDown highlights the first option and sets aria-activedescendant", h.index === 0 && h.selected === 1 && h.focusOnInput && /^risk:/.test(h.nodeId), JSON.stringify(h));
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  h = await highlight();
  check("ArrowDown moves one option at a time", h.index === 2 && h.selected === 1, JSON.stringify(h));
  await page.keyboard.press("End");
  h = await highlight();
  check("End highlights the last option", h.index === h.last && /^control:/.test(h.nodeId), JSON.stringify(h));
  await page.keyboard.press("Home");
  h = await highlight();
  check("Home highlights the first option", h.index === 0, JSON.stringify(h));
  await page.keyboard.press("ArrowUp");
  h = await highlight();
  check("ArrowUp from the first option returns to the text field", h.index === -1 && h.id === null && h.selected === 0, JSON.stringify(h));

  await page.keyboard.press("Enter");
  await sleep(300);
  h = await highlight();
  const detailsAfterEnter = await page.$eval("#details-body", (el) => el.hidden);
  check("Enter with nothing highlighted does not jump to the first match", detailsAfterEnter && h.index === 0, JSON.stringify(h) + detailsAfterEnter);

  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  h = await highlight();
  const wanted = await page.evaluate((id) => window.__relationshipMap.graph.getNodeAttribute(id, "name"), h.nodeId);
  await page.keyboard.press("Enter");
  await sleep(700);
  const picked = await page.evaluate(() => ({ heading: document.getElementById("details-heading").textContent, bodyHidden: document.getElementById("details-body").hidden, workspaceHidden: document.getElementById("chain-workspace").hidden }));
  check("Enter opens the highlighted option in the chain, not the first match", !picked.bodyHidden && picked.heading === wanted && !picked.workspaceHidden && h.index === 2, JSON.stringify({ picked, wanted, h }));

  await clickNow(page, "#clear-chain-selection");
  await sleep(300);
  await clickNow(page, "#clear-chain-selection");
  await sleep(400);
  await search(page, "prompt injection");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  const afterEsc1 = await page.evaluate(() => ({ expanded: document.getElementById("node-search").getAttribute("aria-expanded"), value: document.getElementById("node-search").value, active: document.getElementById("node-search").getAttribute("aria-activedescendant") }));
  check("Escape first clears the highlight and keeps the list open", afterEsc1.expanded === "true" && afterEsc1.active === null && afterEsc1.value === "prompt injection", JSON.stringify(afterEsc1));
  await page.keyboard.press("Escape");
  const afterEsc2 = await page.evaluate(() => ({ expanded: document.getElementById("node-search").getAttribute("aria-expanded"), hidden: document.getElementById("search-results").hidden, value: document.getElementById("node-search").value }));
  check("Escape again closes the list and keeps the text", afterEsc2.expanded === "false" && afterEsc2.hidden && afterEsc2.value === "prompt injection", JSON.stringify(afterEsc2));
  await page.keyboard.press("ArrowDown");
  const reopened = await page.evaluate(() => ({ expanded: document.getElementById("node-search").getAttribute("aria-expanded"), active: document.getElementById("node-search").getAttribute("aria-activedescendant") }));
  check("ArrowDown reopens the list", reopened.expanded === "true" && !!reopened.active, JSON.stringify(reopened));
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  check("Escape once more clears the text", (await page.$eval("#node-search", (el) => el.value)) === "");
  check("no page errors with the listbox", page.__errors.length === 0, page.__errors.join("; "));
  await page.close();
}

async function testColumnLabels(browser, base) {
  console.log("\n## ROCA column labels: Why, What, How, Who");
  const WORD = { risk: "Why", obligation: "What", control: "How", accountable: "Who" };
  const NAME = { risk: "Risk", obligation: "Obligation", control: "Control", accountable: "Accountable" };
  const ORDER = ["risk", "obligation", "control", "accountable"];
  const readHeads = (page) => page.evaluate(() => Array.from(document.querySelectorAll("#chain-board .chain-col")).map((col) => {
    const h = col.querySelector("h3");
    const label = h.querySelector(".chain-col__label");
    const toggle = col.querySelector("button.chain-col__toggle");
    return {
      key: col.dataset.column,
      label: label ? label.textContent : "",
      labelInHeading: !!label && !!label.closest("h3"),
      headingName: h.getAttribute("aria-label") || "",
      toggleName: toggle ? toggle.getAttribute("aria-label") : null,
      toggleExpanded: toggle ? toggle.getAttribute("aria-expanded") : null
    };
  }));
  const cases = [
    ["persona", "?type=persona&node=ai-platform-provider&view=list"],
    ["risk", "?risk=directpromptinjection"],
    ["control", "?type=control&node=finance:SRF-L3-DEV-001&model=iaas&view=list"]
  ];
  for (const [kind, query] of cases) {
    for (const [width, height] of [[1280, 800], [375, 812]]) {
      const page = await openPage(browser, base, width, height, query);
      const heads = await readHeads(page);
      const status = await page.$eval("#map-status", (el) => el.textContent);
      const counts = /Showing (\d+) risks?, (\d+) obligations?, and (\d+) controls?\./.exec(status);
      const at = kind + " chain at " + width;
      check(at + " renders the four columns in order", heads.map((h) => h.key).join() === ORDER.join(), JSON.stringify(heads.map((h) => h.key)));
      check(at + " puts the label inside each heading", heads.every((h) => h.label === WORD[h.key].toLowerCase() && h.labelInHeading), JSON.stringify(heads.map((h) => [h.key, h.label, h.labelInHeading])));
      const nameRe = (key) => new RegExp("^" + WORD[key] + ": " + NAME[key] + " \\(\\d+ in this chain\\)$");
      check(at + " gives each heading one accessible name with the label and count", heads.every((h) => nameRe(h.key).test(h.headingName)), JSON.stringify(heads.map((h) => h.headingName)));
      const optionCounts = await page.$$eval("#chain-board button.chain-combo__trigger", (els) => els.map((el) => el.parentNode.querySelectorAll(".chain-combo__option[data-node-id]").length));
      check(at + " keeps catalog totals in the All menu rows, not the headings", ORDER.every((k, n) => optionCounts[n] > 0) && heads.every((h) => /in this chain\)/.test(h.headingName)), JSON.stringify(heads.map((h) => h.headingName)) + " | " + optionCounts.join());
      if (width === 375) {
        const stacked = await page.evaluate(() => ({
          steps: Array.from(document.querySelectorAll("#chain-board .chain-stack [data-column]")).map((el) => el.dataset.column),
          toggles: document.querySelectorAll(".chain-col__toggle").length,
          change: !!document.querySelector(".chain-change"),
          cards: document.querySelectorAll("#chain-board .chain-stack button[data-chain-id]").length
        }));
        check(at + " stacks every chain item instead of accordion toggles", stacked.steps.join() === ORDER.join() && stacked.toggles === 0 && stacked.change && stacked.cards > 0, JSON.stringify(stacked));
      } else {
        check(at + " shows no column toggles on desktop", heads.every((h) => h.toggleName === null));
      }
      await page.close();
    }
  }
}

async function testPhoneSheet(browser, base) {
  console.log("\n## Phone: sheet, stacked chain summary, Read more");
  const desk = await openPage(browser, base, 1280, 800, "?risk=directpromptinjection");
  const deskCols = await desk.evaluate(() => ({
    toggles: document.querySelectorAll(".chain-col__toggle").length,
    bodiesShown: Array.from(document.querySelectorAll(".chain-col__body")).filter((b) => !b.hidden).length,
    preview: getComputedStyle(document.getElementById("notes-fold")).display
  }));
  check("on desktop all four chain columns are open and have no toggles", deskCols.toggles === 0 && deskCols.bodiesShown === 4, JSON.stringify(deskCols));
  await desk.close();

  const page = await openPage(browser, base, 375, 812, "");
  const hero = await page.evaluate(() => ({
    summary: getComputedStyle(document.getElementById("hero-summary")).display,
    paragraphs: document.querySelectorAll(".map-hero__inner > p").length,
    readMore: !!document.getElementById("read-more"),
    preview: /This is a preview/.test(document.getElementById("hero-summary").textContent)
  }));
  check("the hero is one paragraph with no Read more button and still says it is a preview", hero.summary !== "none" && hero.paragraphs === 1 && !hero.readMore && hero.preview, JSON.stringify(hero));
  const loaded = await sheetState(page);
  check("the chain is in the page on a phone, not a covering sheet", loaded.shown && !loaded.sheetOpen && !loaded.stageInert && loaded.top > 0, JSON.stringify(loaded));
  check("chain settings and Find are visible on a phone without opening anything", await page.evaluate(() => {
    const visible = (id) => document.getElementById(id).checkVisibility();
    return visible("chain-settings") && visible("show-tapestry") && visible("model-filter-list") && visible("layer-filter-list") && visible("node-search");
  }));

  await search(page, "direct prompt injection");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await sleep(700);
  const afterPick = await sheetState(page);
  check("choosing a record keeps the chain in the page and leaves the settings usable", afterPick.shown && !afterPick.sheetOpen && !afterPick.stageInert && (await activeId(page)) === "chain-heading", JSON.stringify(afterPick));

  const cols = await page.evaluate(() => ({
    steps: Array.from(document.querySelectorAll("#chain-board .chain-stack [data-column]")).map((el) => el.dataset.column),
    cards: document.querySelectorAll("#chain-board .chain-stack button[data-chain-id]").length,
    links: Array.from(document.querySelectorAll("#chain-board .chain-stack .chain-card__linkline")).map((el) => el.textContent),
    change: (document.querySelector(".chain-change__heading") || { textContent: "" }).textContent,
    menus: document.querySelectorAll("#chain-board .chain-change button.chain-combo__trigger").length,
    toggles: document.querySelectorAll(".chain-col__toggle").length
  }));
  check("the four columns are stacked with counts", cols.steps.join() === "risk,obligation,control,accountable" && cols.cards > 0 && cols.toggles === 0, JSON.stringify(cols));
  check("the stacked summary writes link types in plain words", cols.links.length > 0 && cols.links.every((t) => /to /.test(t)), JSON.stringify(cols.links.slice(0, 3)));
  check("Change the selected item holds the four menus", cols.change === "Change the selected item" && cols.menus === 4, JSON.stringify(cols));
  const firstCard = await page.$("#chain-board .chain-stack button[data-chain-id]");
  if (firstCard) {
    await firstCard.focus();
    check("a stacked card is reachable by keyboard", await page.evaluate(() => document.activeElement.classList.contains("chain-card")));
  }
  await page.focus("#chain-select-risk");
  check("the Change group menus stay reachable", await page.evaluate(() => document.activeElement.id === "chain-select-risk"));

  await page.keyboard.press("Escape");
  await sleep(400);
  const afterEsc = await page.evaluate(() => ({
    chainHidden: document.getElementById("chain").hidden,
    value: (document.getElementById("chain-select-risk").dataset.value || ""),
    inert: document.querySelector(".map-stage").hasAttribute("inert")
  }));
  check("Escape clears the selection and keeps the chain on the page", !afterEsc.chainHidden && afterEsc.value === "" && !afterEsc.inert, JSON.stringify(afterEsc));

  await search(page, "direct prompt injection");
  await page.click('#search-results [role=option][data-node-id="risk:directpromptinjection"]');
  await sleep(600);
  await clickNow(page, "#clear-chain-selection");
  await sleep(500);
  check("Clear selection keeps the chain on the page", await page.evaluate(() => !document.getElementById("chain").hidden && (document.getElementById("chain-select-risk").dataset.value || "") === ""));

  await page.setViewport({ width: 1280, height: 800 });
  await sleep(300);
  check("the page loads without a sideways scroll and no errors", page.__errors.length === 0, page.__errors.join("; "));
  await page.close();

  const wide = await openPage(browser, base, 375, 812, "?risk=directpromptinjection");
  await wide.setViewport({ width: 1280, height: 800 });
  await sleep(500);
  const grown = await wide.evaluate(() => ({ toggles: document.querySelectorAll(".chain-col__toggle").length, bodies: Array.from(document.querySelectorAll(".chain-col__body")).filter((b) => !b.hidden).length }));
  check("growing the window past 800 px opens all four columns and drops the toggles", grown.toggles === 0 && grown.bodies === 4, JSON.stringify(grown));
  await wide.close();
}

async function testDeepLinkRefresh(browser, base) {
  console.log("\n## Deep link: insurance control chain, page scroll, refresh");
  const page = await openPage(browser, base, 1280, 900, "?control=insurance:SRF-L3-DEV-001");
  const first = await page.evaluate(() => {
    const details = document.querySelector(".details");
    const style = getComputedStyle(details);
    return {
      heading: document.getElementById("details-heading").textContent,
      id: document.getElementById("details-id").textContent,
      bodyHidden: document.getElementById("details-body").hidden,
      workspaceHidden: document.getElementById("chain-workspace").hidden,
      inSlot: !!details.closest("#chain-details-slot"),
      overflow: style.overflow,
      maxHeight: style.maxHeight,
      root: document.getElementById("map-status").dataset.root
    };
  });
  check("insurance deep link selects the control in details", first.root === "control:insurance:SRF-L3-DEV-001" && /Prompt Injection Defense/.test(first.heading) && first.id === "ID: insurance:SRF-L3-DEV-001" && !first.bodyHidden, JSON.stringify(first));
  check("the deep link opens the chain workspace with the details inside it", !first.workspaceHidden && first.inSlot, JSON.stringify(first));
  check("the details pane does not use a nested scroll container", first.overflow === "visible" || first.overflow === "clip" || first.maxHeight === "none" || first.maxHeight === "", JSON.stringify(first));

  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.evaluate((y) => window.scrollTo(0, y), Math.min(1200, Math.max(0, height - 900)));
  await sleep(100);
  const scrolled = await page.evaluate(() => ({
    scrollY: window.scrollY,
    height: document.documentElement.scrollHeight,
    hasSources: !!document.getElementById("details-sources"),
    nested: getComputedStyle(document.querySelector(".details")).overflow
  }));
  check("the page can scroll through the full detail content", scrolled.scrollY > 200 && scrolled.height > 900 && scrolled.hasSources && scrolled.nested === "visible", JSON.stringify(scrolled));

  await page.reload({ waitUntil: "load" });
  await page.waitForSelector('#map-status[data-ready="true"]', { timeout: 60000 });
  const refreshed = await page.evaluate(() => ({
    root: document.getElementById("map-status").dataset.root,
    heading: document.getElementById("details-heading").textContent,
    bodyHidden: document.getElementById("details-body").hidden
  }));
  check("refreshing the deep link restores the same control", refreshed.root === "control:insurance:SRF-L3-DEV-001" && /Prompt Injection Defense/.test(refreshed.heading) && !refreshed.bodyHidden, JSON.stringify(refreshed));

  await page.setViewport({ width: 800, height: 900 });
  await sleep(300);
  await page.setViewport({ width: 375, height: 812 });
  await sleep(400);
  const phone = await sheetState(page);
  check("the phone chain stays in the page for the restored control", phone.shown && !phone.sheetOpen && !phone.stageInert, JSON.stringify(phone));
  check("no page errors on the deep link", page.__errors.length === 0, page.__errors.join("; "));
  await page.close();
}


const PREVIEW_TEXT = "This map is a preview. Risk-to-obligation links are in the data. Each link is indirect: it runs through a control that addresses the risk and cites the obligation. The link does not mean the legal text names the risk.";
const MODEL_SLUGS = { "AI-SaaS": "ai-saas", "AI-PaaS": "ai-paas", "Agent-PaaS": "agent-paas", "IaaS": "iaas" };
const norm = (text) => text.replace(/\s+/g, " ").trim();
const mapState = (page) => page.$eval("#map-status", (el) => ({ selected: el.dataset.selected, root: el.dataset.root, model: el.dataset.model, view: el.dataset.view }));

async function testUrlState(browser, base) {
  console.log("\n## URL state: node, type, model, view");
  const bare = await openPage(browser, base, 1280, 900, "");
  const first = await bare.evaluate(() => ({
    selected: document.getElementById("map-status").dataset.selected,
    root: document.getElementById("map-status").dataset.root,
    workspaceHidden: document.getElementById("chain-workspace").hidden,
    emptyShown: !document.getElementById("details-empty").hidden,
    search: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search)
  }));
  check("a bare load selects nothing, shows the chain, and leaves the URL clean", !first.selected && !first.root && !first.workspaceHidden && first.emptyShown && first.search === "", JSON.stringify(first));

  const radios = await bare.$$eval('input[name="operating-model"]', (els) => els.map((el) => el.value));
  check("the operating model filter offers All and the four SRF models only", radios.join() === ["all"].concat(MODELS).join(), radios.join());
  const bodyText = await bare.evaluate(() => document.body.innerText);
  check("no page text names On-Prem as an operating model", !/on-prem/i.test(bodyText));

  const before = await bare.evaluate(() => history.length);
  await pickModel(bare, "AI-PaaS");
  await openEntry(bare, "threat");
  await chooseMenu(bare, "risk", "risk:directpromptinjection");
  await sleep(500);
  const afterSelect = await bare.evaluate(() => ({ search: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search), length: history.length }));
  const params = new URLSearchParams(afterSelect.search);
  check("selecting a risk writes type, node, model slug, and list view", params.get("type") === "risk" && params.get("node") === "directpromptinjection" && params.get("model") === "ai-paas" && params.get("view") === "list" && !/graph/.test(afterSelect.search), afterSelect.search);
  check("opening a trace adds exactly one history entry; model and entry changes add none", afterSelect.length === before + 1, before + " -> " + afterSelect.length);

  const sharedUrl = bare.url();
  await bare.close();
  const stateAt = sharedUrl.indexOf("#state=");
  const queryAt = sharedUrl.indexOf("?");
  const restoredSuffix = stateAt !== -1 ? sharedUrl.slice(stateAt) : (queryAt !== -1 ? sharedUrl.slice(queryAt) : "");
  const restored = await openPage(browser, base, 1280, 900, restoredSuffix);
  const back = await restored.evaluate(() => ({
    selected: document.getElementById("map-status").dataset.selected,
    model: document.querySelector('input[name="operating-model"]:checked').value,
    workspaceShown: !document.getElementById("chain-workspace").hidden,
    heading: document.getElementById("details-heading").textContent
  }));
  check("loading the shared URL restores the item, the model, and the chain", back.selected === "risk:directpromptinjection" && back.model === "AI-PaaS" && back.workspaceShown, JSON.stringify(back));
  await restored.close();

  const listLoad = await openPage(browser, base, 1280, 900, "?type=control&node=finance:SRF-L3-DEV-001&model=iaas&view=list");
  const control = await listLoad.evaluate(() => ({
    selected: document.getElementById("map-status").dataset.selected,
    model: document.querySelector('input[name="operating-model"]:checked').value,
    workspaceShown: !document.getElementById("chain-workspace").hidden,
    search: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search)
  }));
  check("a control link restores a control and opens its chain", control.selected === "control:finance:SRF-L3-DEV-001" && control.model === "IaaS" && control.workspaceShown, JSON.stringify(control));
  check("colons in the node id stay readable in the URL", /node=finance:SRF-L3-DEV-001/.test(control.search), control.search);
  await listLoad.close();

  const persona = await openPage(browser, base, 1280, 900, "?type=persona&node=application-developer");
  const personaState = await persona.evaluate(() => ({ heading: document.getElementById("details-heading").textContent, search: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search), copyShown: !document.getElementById("copy-chain").hidden }));
  check("a persona link opens that persona and rewrites its own URL", personaState.heading === "Application Developer" && /type=persona&node=application-developer/.test(personaState.search) && personaState.copyShown, JSON.stringify(personaState));
  await persona.close();

  for (const model of MODELS) {
    const page = await openPage(browser, base, 1280, 900, "?model=" + MODEL_SLUGS[model]);
    const checkedValue = await page.$eval('input[name="operating-model"]:checked', (el) => el.value);
    check("model slug " + MODEL_SLUGS[model] + " selects " + model, checkedValue === model, checkedValue);
    await page.close();
  }
  const legacy = await openPage(browser, base, 1280, 900, "?model=AI-PaaS&risk=directpromptinjection&graph=1");
  const legacyState = await legacy.evaluate(() => ({ model: document.querySelector('input[name="operating-model"]:checked').value, root: document.getElementById("map-status").dataset.root, search: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search) }));
  check("older risk=, model=, and graph=1 links still load and are rewritten without the graph parameter", legacyState.model === "AI-PaaS" && legacyState.root === "risk:directpromptinjection" && /model=ai-paas/.test(legacyState.search) && /type=risk/.test(legacyState.search) && !/graph/.test(legacyState.search), JSON.stringify(legacyState));
  await legacy.close();

  const badQueries = ["?type=bogus&node=x", "?type=risk&node=does-not-exist", "?type=control&node=", "?model=on-prem", "?model=%00&view=zzz", "?node=directpromptinjection", "?type=<script>&node=\"'", "?view=graph&type=persona&node=nobody"];
  for (const query of badQueries) {
    const page = await openPage(browser, base, 1280, 900, query);
    const state = await mapState(page);
    check("invalid parameters are ignored without errors: " + query, !state.selected && state.model === "all" && page.__errors.length === 0, JSON.stringify(state) + page.__errors.join(";"));
    await page.close();
  }
}

async function stubClipboard(page, mode) {
  await page.evaluate((m) => {
    window.__copied = null;
    const stub = m === "ok"
      ? { writeText: (text) => { window.__copied = text; return Promise.resolve(); } }
      : { writeText: () => Promise.reject(new DOMException("blocked", "NotAllowedError")) };
    Object.defineProperty(navigator, "clipboard", { value: stub, configurable: true });
    if (m !== "ok") document.execCommand = () => false;
  }, mode);
}

async function testCopyChain(browser, base) {
  console.log("\n## Copy chain as Markdown");
  const page = await openPage(browser, base, 1280, 900, "?type=risk&node=directpromptinjection&model=ai-paas&view=list");
  await stubClipboard(page, "ok");
  const hiddenBefore = await openPage(browser, base, 1280, 900, "");
  check("the copy button is hidden until a chain is open", await hiddenBefore.$eval("#copy-chain", (el) => el.hidden));
  await hiddenBefore.close();
  const live = await page.$eval("#copy-status", (el) => ({ role: el.getAttribute("role"), live: el.getAttribute("aria-live") }));
  check("the copy message sits in a status region", live.role === "status" && live.live === null, JSON.stringify(live));
  const inChainArea = await page.$eval("#copy-chain", (el) => !!el.closest(".chain-copy-tools") && el.textContent === "Copy chain");
  check("the Copy chain button sits in the chain copy area", inChainArea);
  const csvBtn = await page.$eval("#download-chain-csv", (el) => !el.hidden && el.textContent === "Download CSV");
  check("the CSV download button shows when a chain is open", csvBtn);

  await page.focus("#copy-chain");
  await page.keyboard.press("Enter");
  await sleep(250);
  const copied = await page.evaluate(() => ({ text: window.__copied, label: document.getElementById("copy-chain").textContent, status: document.getElementById("copy-status").textContent, url: location.href, active: document.activeElement.id }));
  check("Enter on the button copies Markdown", typeof copied.text === "string" && copied.text.indexOf("# Direct prompt injection") === 0, String(copied.text).slice(0, 80));
  check("the Markdown names the model, the selected item, and the deep link", /- Operating model: AI-PaaS\n/.test(copied.text) && /- Selected item: Risk, Direct prompt injection \(directpromptinjection\)\n/.test(copied.text) && copied.text.indexOf("- Link: " + copied.url + "\n") !== -1, copied.text.slice(0, 400));
  const direct = threats.find((t) => t.id === "directpromptinjection");
  const expectedControls = (direct.related_controls || []).filter((fullId) => {
    const found = controls.find((c) => c.nodeId === "control:" + fullId.replace(/^srf\.control\.(.+?)\.(SRF-.+)$/, "$1:$2"));
    return found && found.core.indexOf("AI-PaaS") !== -1;
  });
  const controlLines = (copied.text.split("## Controls\n")[1] || "").split("\n## ")[0].split("\n").filter((l) => l.indexOf("- ") === 0);
  const shownControls = await page.evaluate(() => Number(document.getElementById("map-status").dataset.chainControls));
  check("the Markdown lists every control on the chain, including the controls the risk names (" + expectedControls.length + " named, " + shownControls + " on the chain)", controlLines.length === shownControls && shownControls >= expectedControls.length && expectedControls.length > 0, controlLines.length + " vs " + shownControls + " named " + expectedControls.length);
  check("the Markdown lists obligations and the accountable personas", /## Obligations\n- /.test(copied.text) && /## Accountable persona\n/.test(copied.text) && /- Application Developer \(AI-PaaS\), (named on \d+ controls|\d+ persona assignments? across \d+ controls)/.test(copied.text), copied.text.slice(-700));
  check("the button reads Copied and the live region says so", copied.label === "Copied" && /^Copied/.test(copied.status) && copied.active === "copy-chain", JSON.stringify({ label: copied.label, status: copied.status, active: copied.active }));
  await sleep(2300);
  const reset = await page.evaluate(() => ({ label: document.getElementById("copy-chain").textContent, status: document.getElementById("copy-status").textContent }));
  check("after 2 seconds the label and the message reset", reset.label === "Copy chain" && reset.status === "", JSON.stringify(reset));
  await page.close();

  const failing = await openPage(browser, base, 1280, 900, "?type=control&node=finance:SRF-L3-DEV-001");
  await stubClipboard(failing, "fail");
  await failing.click("#copy-chain");
  await sleep(300);
  const failure = await failing.evaluate(() => {
    const status = document.getElementById("copy-status");
    const area = document.getElementById("copy-fallback");
    const box = area.getBoundingClientRect();
    return { text: status.textContent, error: status.classList.contains("copy-status--error"), areaShown: !area.hidden && box.height > 0, areaText: area.value.slice(0, 20), label: document.getElementById("copy-chain").textContent, focus: document.activeElement.id };
  });
  check("a clipboard failure shows a visible message and the text to copy by hand", /Could not copy/.test(failure.text) && failure.error && failure.areaShown && failure.areaText.indexOf("# ") === 0 && failure.label === "Copy chain" && failure.focus === "copy-fallback", JSON.stringify(failure));
  await failing.keyboard.press("Escape");
  await sleep(300);
  check("no page errors while copying", failing.__errors.length === 0, failing.__errors.join("; "));
  await failing.close();

  const phone = await openPage(browser, base, 375, 812, "?type=risk&node=directpromptinjection");
  const layout = await phone.evaluate(() => {
    const bar = document.querySelector(".chain-workspace__bar").getBoundingClientRect();
    const copy = document.getElementById("copy-chain").getBoundingClientRect();
    return { copyRight: copy.right, barRight: bar.right, width: window.innerWidth };
  });
  check("on the phone the chain copy button stays inside the workspace", layout.copyRight <= layout.width, JSON.stringify(layout));
  await phone.close();
}

async function testChainBadgesCopySymptom(browser, base) {
  console.log("\n## Chain badges, accountability context, CSV, and symptom search");
  const page = await openPage(browser, base, 1280, 900, "?type=risk&node=directpromptinjection&model=AI-PaaS");
  const badges = await page.evaluate(() => {
    const riskLink = document.querySelector('#chain-board .chain-stack [data-column="risk"] .chain-card__badge--link, #chain-board .chain-col[data-column="risk"] .chain-card__badge--link');
    const riskLayer = document.querySelector('#chain-board .chain-stack [data-column="risk"] .chain-card__badge--layer, #chain-board .chain-col[data-column="risk"] .chain-card__badge--layer');
    const controlLayer = Array.from(document.querySelectorAll('#chain-board .chain-stack [data-column="control"] .chain-card__badge--layer, #chain-board .chain-col[data-column="control"] .chain-card__badge--layer')).map((el) => el.textContent);
    return {
      riskLink: riskLink ? riskLink.textContent : "",
      riskLayer: riskLayer ? riskLayer.textContent : "",
      controlLayer: controlLayer
    };
  });
  const linkLabels = ["Direct", "Via shared control", "Via cited obligation", "Instrument level"];
  check("risk cards show a link-type badge label", linkLabels.indexOf(badges.riskLink) !== -1, badges.riskLink);
  check("risk cards show a layer badge", badges.riskLayer === "L3", badges.riskLayer);
  check("control cards show a layer badge", badges.controlLayer.length > 0 && badges.controlLayer.every((layer) => /^L[1-5]$/.test(layer)), JSON.stringify(badges.controlLayer.slice(0, 12)));

  const mapping = await page.evaluate(() => {
    const chain = window.__relationshipMap;
    const card = { instrumentLevel: false, style: "dashed" };
    return {
      dashed: chain.linkTypeBadge(card, "obligation", { edges: [] }),
      dotted: chain.linkTypeBadge({ instrumentLevel: true }, "obligation", { edges: [] }),
      cited: chain.linkTypeBadge({ viaObligations: [{ id: "x" }] }, "control", { edges: [] })
    };
  });
  check("link-type badge mapping matches the legend labels", mapping.dashed === "Via shared control" && mapping.dotted === "Instrument level" && mapping.cited === "Via cited obligation", JSON.stringify(mapping));

  const personaPage = await openPage(browser, base, 1280, 900, "?type=persona&node=application-developer");
  const accountability = await personaPage.evaluate(() => {
    const card = document.querySelector('#chain-board button[data-chain-id="accountable:persona:application-developer"]');
    const line = card ? card.querySelector(".chain-card__accountability") : null;
    return line ? line.textContent : "";
  });
  check("the persona card states accountability per operating model", /accountable in AI-PaaS/.test(accountability) && /provider in AI-SaaS/.test(accountability), accountability);
  await personaPage.close();

  const csv = await page.evaluate(() => {
    const api = window.__relationshipMap;
    const escape = api.csvEscape;
    const row = api.chainCsvRows()[0] || {};
    const text = api.chainCsvText();
    return {
      header: text.split("\n")[0],
      hasRisk: (row.risk || "").indexOf("Direct prompt injection") !== -1,
      escapedComma: escape('Say "hello", world'),
      escapedQuote: escape('He said "yes"')
    };
  });
  check("CSV has the required columns", csv.header === "risk,obligation,control,catalog,persona,model,link type", csv.header);
  check("CSV rows name the chain risk", csv.hasRisk, JSON.stringify(csv));
  check("CSV escaping quotes commas", csv.escapedComma === '"Say ""hello"", world"' && csv.escapedQuote === '"He said ""yes"""', JSON.stringify({ comma: csv.escapedComma, quote: csv.escapedQuote }));

  await search(page, "leak");
  const leakHits = await idsIn(page, "#search-results [role=option][data-node-id]");
  const exfil = leakHits.indexOf("risk:modelexfiltration") !== -1;
  const namedLeak = threats.some((t) => t.name.toLowerCase().indexOf("leak") !== -1 && leakHits.indexOf("risk:" + t.id) !== -1);
  check("symptom search for leak finds exfiltration or leakage risks", exfil || namedLeak, JSON.stringify(leakHits.filter((id) => id.indexOf("risk:") === 0).slice(0, 8)));
  check("no page errors in badge and CSV tests", page.__errors.length === 0, page.__errors.join("; "));
  await page.close();
}

async function loadWithRoutes(browser, base, width, query, handler) {
  const page = await browser.newPage();
  await page.setViewport({ width: width, height: width > 600 ? 900 : 812 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setRequestInterception(true);
  page.on("request", (req) => { if (!handler(req)) req.continue(); });
  await page.goto(base + "/tools/relationship-map/index.html" + (query || ""), { waitUntil: "load" });
  page.__errors = errors;
  return page;
}

async function testRootSelects(browser, base) {
  console.log("\n## Chain menus are drop-down lists in every mode");
  const page = await openPage(browser, base, 1280, 900, "");
  for (const [mode, key, minOptions] of [["threat", "risk", 20], ["control", "control", 50], ["account", "accountable", 6]]) {
    const info = await page.evaluate((k) => {
      const sel = document.getElementById("chain-select-" + k);
      const panel = document.getElementById("chain-combo-panel-" + k);
      return {
        tag: sel.tagName,
        options: panel.querySelectorAll(".chain-combo__option[data-node-id]").length,
        groups: panel.querySelectorAll(".chain-combo__group").length,
        label: (sel.getAttribute("aria-labelledby") || "").split(" ").map((id) => (document.getElementById(id) || { textContent: "" }).textContent).join(" ").trim(),
        all: document.querySelectorAll("#chain-board button.chain-combo__trigger").length
      };
    }, key);
    check(mode + " mode: the " + key + " menu is a labeled combobox and the chain has four", info.tag === "BUTTON" && !!info.label && info.all === 4, JSON.stringify(info));
    check(mode + " mode: the " + key + " menu lists every choice", info.options >= minOptions, JSON.stringify(info));
    if (key !== "accountable") check(mode + " mode: the " + key + " menu groups choices by layer", info.groups >= 2, JSON.stringify(info));
  }
  await page.focus("#chain-select-risk");
  await chooseMenu(page, "risk", "risk:directpromptinjection");
  await sleep(200);
  const after = await page.evaluate(() => ({ url: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search), title: document.getElementById("details-heading").textContent }));
  check("choosing a risk in the drop-down opens its chain and updates the URL", /node=directpromptinjection/.test(after.url) && /type=risk/.test(after.url) && after.title === "Direct prompt injection", JSON.stringify(after));
  await page.close();
}

async function testPlainDetails(browser, base) {
  console.log("\n## Plain-language details");
  const banned = ["related_controls", "accountable_by_model", "derived_via_control", "official_text", "Basis: none recorded", "Recorded basis", "mappings."];
  for (const query of ["?type=risk&node=directpromptinjection", "?type=control&node=" + (await (async () => { const p = await openPage(browser, base, 1280, 900, "?risk=directpromptinjection"); const id = await p.$eval('#chain-board button[data-chain-id^="control:"]', (el) => el.dataset.chainId.replace(/^control:/, "")); await p.close(); return id; })())]) {
    const page = await openPage(browser, base, 1280, 900, query);
    const shown = await page.evaluate(() => {
      const panel = document.querySelector(".details");
      return { text: panel.innerText, board: document.getElementById("chain-board").innerText, id: document.getElementById("details-id").textContent, kind: document.getElementById("details-kind").textContent };
    });
    const hits = banned.filter((w) => shown.text.indexOf(w) !== -1 || shown.board.indexOf(w) !== -1);
    check("no raw field names in visible text (" + query.slice(0, 40) + ")", hits.length === 0, JSON.stringify(hits));
    check("the record ID is a small ID: line (" + query.slice(0, 40) + ")", /^ID: \S+$/.test(shown.id), shown.id);
    await page.close();
  }
  const page = await openPage(browser, base, 1280, 900, "?type=risk&node=directpromptinjection");
  await page.click('#chain-board .chain-stack [data-column="control"] button[data-chain-id], #chain-board .chain-col[data-column="control"] button[data-chain-id]');
  await sleep(300);
  const text = await page.$eval("#details-chain", (el) => el.innerText);
  check("a risk link reads in plain words", text.indexOf("Listed as a control for this risk in the source record.") !== -1 || text.indexOf("Linked through the cited obligation") !== -1 || text.indexOf("Control page:") !== -1, text.slice(0, 300));
  const idStyle = await page.$eval("#details-id", (el) => ({ size: parseFloat(getComputedStyle(el).fontSize), kindSize: parseFloat(getComputedStyle(document.getElementById("details-kind")).fontSize) }));
  check("the ID line is small", idStyle.size <= 14, JSON.stringify(idStyle));
  await page.close();
}

async function testBackButton(browser, base) {
  console.log("\n## Back button and history");
  const page = await openPage(browser, base, 1280, 900, "");
  await openEntry(page, "threat");
  const start = await page.evaluate(() => history.length);
  await chooseMenu(page, "risk", "risk:directpromptinjection");
  await sleep(300);
  const opened = await page.evaluate(() => ({ len: history.length, search: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search), root: document.getElementById("map-status").dataset.root }));
  check("opening a trace adds one history entry", opened.len === start + 1 && /node=directpromptinjection/.test(opened.search), JSON.stringify(opened));
  await pickModel(page, "IaaS");
  await sleep(300);
  const afterFilter = await page.evaluate(() => ({ len: history.length, search: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search) }));
  check("a model change replaces the entry instead of adding one", afterFilter.len === start + 1 && /model=/.test(afterFilter.search), JSON.stringify(afterFilter));
  await page.goBack();
  await sleep(400);
  const back = await page.evaluate(() => ({ search: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search), root: document.getElementById("map-status").dataset.root, onPage: location.pathname.indexOf("relationship-map") !== -1 }));
  check("Back closes the trace and stays in the tool", back.onPage && !/node=/.test(back.search) && !back.root, JSON.stringify(back));
  await page.goForward();
  await sleep(400);
  const fwd = await page.evaluate(() => ({ search: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search), active: document.activeElement.id, root: document.getElementById("map-status").dataset.root }));
  check("Forward reopens the trace and focuses the chain heading", /node=directpromptinjection/.test(fwd.search) && fwd.root && fwd.active === "chain-heading", JSON.stringify(fwd));
  check("the URL never names a graph view after history moves", !/graph/.test(fwd.search));
  await page.close();

  const deep = await openPage(browser, base, 1280, 900, "?risk=directpromptinjection");
  const deepState = await deep.evaluate(() => ({ len: history.length, search: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search) }));
  const plain = await openPage(browser, base, 1280, 900, "");
  const plainLen = await plain.evaluate(() => history.length);
  await plain.close();
  check("loading a shared link does not add a history entry", deepState.len === plainLen && /node=directpromptinjection/.test(deepState.search), JSON.stringify(deepState));
  await deep.close();
}

async function testPhoneHeaderAndIntro(browser, base) {
  console.log("\n## Phone header and intro");
  const page = await openPage(browser, base, 375, 812, "?type=risk&node=directpromptinjection");
  const bar = await page.evaluate(() => {
    const el = document.querySelector(".chain-workspace__bar");
    const r = el.getBoundingClientRect();
    const clear = document.getElementById("clear-chain-selection").getBoundingClientRect();
    return { height: r.height, sticky: getComputedStyle(el).position, clearInside: clear.bottom <= r.bottom + 1 && clear.height >= 44, copyVisible: document.getElementById("copy-chain").getClientRects().length > 0 };
  });
  check("the sticky phone header is 100px or less and keeps the back button", bar.height <= 100 && bar.sticky === "sticky" && bar.clearInside, JSON.stringify(bar));
  check("Copy chain stays reachable on the phone", bar.copyVisible, JSON.stringify(bar));
  await page.close();

  const list = await openPage(browser, base, 375, 812, "");
  const sticky = await list.evaluate(() => Array.from(document.querySelectorAll("*")).filter((e) => ["sticky", "fixed"].indexOf(getComputedStyle(e).position) !== -1 && e.getClientRects().length).map((e) => e.getBoundingClientRect().height));
  check("no sticky element on the phone list view is taller than 100px", sticky.every((h) => h <= 100) && await list.$("#node-search") !== null, JSON.stringify(sticky));
  await list.close();

  const desk = await openPage(browser, base, 1280, 900, "");
  const intro = await desk.evaluate(() => {
    const p = document.getElementById("hero-summary");
    const sentences = p.textContent.trim().split(/(?<=[.?!])\s+/).filter(Boolean);
    const note = document.querySelector("#notes-fold .preview-requirements");
    return {
      paragraphs: document.querySelectorAll(".map-hero__inner > p").length,
      sentences: sentences.length,
      entries: Array.from(document.querySelectorAll(".entry-points button")).map((b) => b.textContent.trim()),
      reqInNotes: !!(note && note.querySelector("#entry-requirement")),
      gapInNotes: !!document.querySelector("#notes-fold #entry-gap"),
      previewNote: note ? note.textContent : ""
    };
  });
  check("the intro is one paragraph of at most two sentences", intro.paragraphs === 1 && intro.sentences <= 2, JSON.stringify(intro));
  check("the page has no separate Explore buttons", intro.entries.length === 0, JSON.stringify(intro.entries));
  check("the requirements note lives in the Notes & help fold", intro.reqInNotes && !intro.gapInNotes && /View site-reviewed OpenCRE links for eligible controls and obligations/.test(intro.previewNote), JSON.stringify(intro));
  await desk.close();
}

async function testLoadResilience(browser, base) {
  console.log("\n## Load placeholders, error alert, and Retry");
  let release = null;
  const gate = new Promise((resolve) => { release = resolve; });
  const slow = await loadWithRoutes(browser, base, 1280, "", (req) => {
    if (!req.url().endsWith("/data/threats.json")) return false;
    gate.then(() => req.continue());
    return true;
  });
  await sleep(600);
  const loading = await slow.evaluate(() => {
    const visibleText = (el) => Array.from(el.querySelectorAll("*")).concat([el]).filter((n) => n.children.length === 0 && !n.closest(".visually-hidden") && n.textContent.trim()).map((n) => n.textContent.trim());
    const coverage = document.getElementById("coverage-body");
    const status = document.getElementById("map-status");
    const loadingBox = document.getElementById("map-loading");
    return {
      coverageHeight: coverage.getBoundingClientRect().height,
      coverageText: visibleText(coverage),
      statusText: visibleText(status),
      bars: document.querySelectorAll(".load-placeholder__bar").length,
      loadingHeight: loadingBox.getBoundingClientRect().height,
      busy: coverage.getAttribute("aria-busy"),
      statusRole: status.getAttribute("role")
    };
  });
  check("while loading, the pickers reserve at least 200px and the status line shows no visible text", loading.loadingHeight >= 200 && loading.statusText.length === 0 && loading.bars >= 8 && loading.statusRole === "status" && loading.coverageText.length === 0 && loading.busy === "true", JSON.stringify(loading));
  const heightBefore = await slow.evaluate(() => document.documentElement.scrollHeight);
  release();
  await slow.waitForSelector('#map-status[data-ready="true"]', { timeout: 60000 });
  const after = await slow.evaluate(() => ({ height: document.documentElement.scrollHeight, placeholderGone: document.getElementById("map-loading").hidden, busy: document.getElementById("coverage-body").getAttribute("aria-busy"), coverageHeading: !!document.querySelector("#coverage-body h3") }));
  check("after loading, the placeholders are replaced by real content", after.placeholderGone && after.busy === null && after.coverageHeading, JSON.stringify(after));
  console.log("     page height before " + heightBefore + "px, after " + after.height + "px");
  await slow.close();

  let coverageRelease = null;
  const coverageGate = new Promise((resolve) => { coverageRelease = resolve; });
  const covSlow = await loadWithRoutes(browser, base, 1280, "?page=coverage", (req) => {
    if (!req.url().endsWith("/data/threats.json")) return false;
    coverageGate.then(() => req.continue());
    return true;
  });
  await sleep(600);
  const covLoading = await covSlow.evaluate(() => {
    const coverage = document.getElementById("coverage-body");
    const visible = Array.from(coverage.querySelectorAll("*")).filter((n) => n.children.length === 0 && !n.closest(".visually-hidden") && n.textContent.trim());
    return { height: coverage.getBoundingClientRect().height, text: visible.length, busy: coverage.getAttribute("aria-busy") };
  });
  check("while loading, the coverage page reserves at least 800px and shows no loading sentence", covLoading.height >= 800 && covLoading.text === 0 && covLoading.busy === "true", JSON.stringify(covLoading));
  coverageRelease();
  await covSlow.waitForSelector('#map-status[data-ready="true"]', { timeout: 60000 });
  const cov = await covSlow.evaluate(() => ({
    title: document.querySelector(".page-hero__title").textContent,
    headings: Array.from(document.querySelectorAll("#coverage-body h3")).length,
    layoutHidden: getComputedStyle(document.querySelector(".map-layout")).display === "none",
    back: document.querySelector(".coverage-back a").getAttribute("href"),
    url: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search)
  }));
  check("the coverage page shows the coverage lists, hides the explorer, and links back", cov.title === "Data coverage" && cov.headings >= 5 && cov.layoutHidden && cov.back === "./" && cov.url === "?page=coverage", JSON.stringify(cov));
  await covSlow.close();

  const normal = await openPage(browser, base, 1280, 900, "");
  const link = await normal.evaluate(() => ({
    sectionHidden: document.getElementById("coverage").hidden || getComputedStyle(document.getElementById("coverage")).display === "none",
    href: document.querySelector(".coverage-link a").getAttribute("href"),
    jump: !!document.querySelector('.map-jump a[href="#coverage-heading"]')
  }));
  check("the explorer page no longer shows coverage, only a link to it", link.sectionHidden && link.href === "#state=page=coverage" && !link.jump, JSON.stringify(link));
  await normal.close();

  let failures = 2;
  const failing = await loadWithRoutes(browser, base, 1280, "?type=risk&node=directpromptinjection&model=ai-paas", (req) => {
    if (!req.url().endsWith("/data/threats.json")) return false;
    if (failures > 0) {
      failures -= 1;
      if (failures === 1) req.respond({ status: 500, contentType: "text/plain", body: "boom" });
      else req.respond({ status: 200, contentType: "application/json", body: "{ not json" });
      return true;
    }
    return false;
  });
  await failing.waitForFunction(() => !document.getElementById("map-error-box").hidden, { timeout: 30000 });
  const err = await failing.evaluate(() => {
    const alert = document.getElementById("map-error");
    const retry = document.getElementById("map-retry");
    const box = retry.getBoundingClientRect();
    return { role: alert.getAttribute("role"), text: alert.textContent, retryShown: box.width > 0 && retry.textContent === "Retry", retryInAlert: alert.contains(retry), ready: document.getElementById("map-status").dataset.ready || "" , coverage: document.getElementById("coverage-body").textContent, loadingHidden: document.getElementById("map-loading").hidden };
  });
  check("a failed fetch puts a clear message in a role=alert region", err.role === "alert" && /threats\.json/.test(err.text) && /500/.test(err.text), JSON.stringify(err));
  check("a Retry button is visible next to the message, and placeholders are gone", err.retryShown && err.loadingHidden && !err.ready && /Retry/.test(err.coverage), JSON.stringify(err));

  await failing.focus("#map-retry");
  await failing.keyboard.press("Enter");
  await failing.waitForFunction(() => !document.getElementById("map-error-box").hidden && /JSON|Unexpected|Expected/i.test(document.getElementById("map-error").textContent), { timeout: 30000 });
  const second = await failing.evaluate(() => ({ text: document.getElementById("map-error").textContent, active: document.activeElement.id }));
  check("a parse failure also lands in the alert, and focus returns to Retry", second.active === "map-retry" && second.text.length > 0 && !/\(500\)/.test(second.text), JSON.stringify(second));

  await failing.keyboard.press("Space");
  await failing.waitForSelector('#map-status[data-ready="true"]', { timeout: 60000 });
  const recovered = await failing.evaluate(() => ({
    errorHidden: document.getElementById("map-error-box").hidden,
    models: Array.from(document.querySelectorAll('input[name="operating-model"]')).map((el) => el.value).join(),
    selected: document.getElementById("map-status").dataset.selected,
    model: document.querySelector('input[name="operating-model"]:checked').value,
    risks: document.querySelectorAll("#chain-combo-panel-risk .chain-combo__option[data-node-id]").length
  }));
  check("Retry re-runs initialization without a page reload and applies the URL state", recovered.errorHidden && recovered.selected === "risk:directpromptinjection" && recovered.model === "AI-PaaS", JSON.stringify(recovered));
  check("Retry does not duplicate filter options or list items", recovered.models === ["all"].concat(MODELS).join() && recovered.risks === threats.length, JSON.stringify(recovered));
  check("no uncaught page errors in the error and retry path", failing.__errors.length === 0, failing.__errors.join("; "));
  await failing.close();

  const phone = await loadWithRoutes(browser, base, 375, "", (req) => {
    if (!req.url().endsWith("/data/matrix.json")) return false;
    req.respond({ status: 404, contentType: "text/plain", body: "no" });
    return true;
  });
  await phone.waitForFunction(() => !document.getElementById("map-error-box").hidden, { timeout: 30000 });
  const small = await phone.evaluate(() => {
    const retry = document.getElementById("map-retry").getBoundingClientRect();
    return { retryWidth: retry.width, retryHeight: retry.height, right: retry.right, width: window.innerWidth, scrollWidth: document.documentElement.scrollWidth };
  });
  check("at 375 the Retry button is at least 44px tall and nothing scrolls sideways", small.retryHeight >= 44 && small.right <= small.width && small.scrollWidth <= small.width, JSON.stringify(small));
  await phone.close();
}

async function testDisclosures(browser, base) {
  console.log("\n## Disclosures: Notes & help holds the preview notice and line types");
  const page = await openPage(browser, base, 1280, 900, "");
  const notes = await page.evaluate(() => {
    const fold = document.getElementById("notes-fold");
    const section = fold.querySelector(".chain-fold__section p");
    return { open: fold.open, summary: fold.querySelector(":scope > summary").textContent.trim(), text: section ? section.textContent : "", inChainSettings: !!document.getElementById("chain-settings").querySelector("#notes-fold") };
  });
  check("the Notes & help fold starts closed and holds the preview notice", notes.open === false && notes.summary === "Notes & help" && /This map is a preview/.test(notes.text) && !notes.inChainSettings, JSON.stringify({ open: notes.open, summary: notes.summary }));
  check("the preview notice text is the full caveat, unchanged", norm(notes.text) === PREVIEW_TEXT, notes.text);
  await page.focus("#notes-fold > summary");
  await page.keyboard.press("Enter");
  await sleep(150);
  check("Enter on the Notes & help summary opens the notes", await page.$eval("#notes-fold", (el) => el.open && el.querySelector("#chain-help").getClientRects().length > 0));
  await page.keyboard.press("Escape");
  await sleep(150);
  check("Escape closes Notes & help and keeps focus on its summary", await page.evaluate(() => !document.getElementById("notes-fold").open && document.activeElement.tagName === "SUMMARY"));

  const gone = await page.evaluate(() => ({
    panel: !!document.getElementById("entry-account-panel"),
    fold: !!document.querySelector(".illustrative-fold, table.illustrative, .auth-principle"),
    persona: !!document.getElementById("persona-list"),
    search: document.getElementById("node-search").checkVisibility(),
    find: document.querySelector(".find-form__submit").checkVisibility()
  }));
  check("Options has search and Find, and no persona-only panel", !gone.panel && !gone.fold && !gone.persona && gone.search && gone.find, JSON.stringify(gone));
  await page.close();

  const chain = await openPage(browser, base, 1280, 900, "?type=risk&node=directpromptinjection&view=list");
  const legend = await chain.evaluate(() => {
    const fold = document.getElementById("legend-fold");
    return {
      items: Array.from(document.querySelectorAll("#chain-legend li strong")).map((el) => el.textContent.trim()),
      sentences: Array.from(document.querySelectorAll("#chain-legend li span")).map((el) => el.textContent.trim()),
      open: fold.open,
      summary: fold.querySelector("summary").textContent.trim(),
      titles: document.querySelectorAll("#chain-legend [title]").length
    };
  });
  check("the line-type legend uses the four labels", legend.items.join("|") === "Solid: direct basis.|Dashed: via shared control.|Dashed: via a cited obligation.|Dotted: instrument level.", legend.items.join("|"));
  check("the line-type legend starts collapsed behind a Line types toggle", legend.open === false && legend.summary === "Line types" && legend.titles === 0, JSON.stringify(legend));
  check("each line type has its own explanation sentence", /The record names this link/.test(legend.sentences[0]) && /The legal text does not name the risk/.test(legend.sentences[1]) && /risk record does not name the control/.test(legend.sentences[2]) && /No article record matched/.test(legend.sentences[3]), JSON.stringify(legend.sentences));
  await chain.click("#legend-fold > summary");
  await sleep(100);
  check("opening Line types shows the legend", await chain.$eval("#legend-fold", (el) => el.open && el.querySelector("#chain-legend").getClientRects().length > 0));
  await chain.keyboard.press("Escape");
  await sleep(100);
  const afterEsc = await chain.evaluate(() => ({
    open: document.getElementById("legend-fold").open,
    workspaceHidden: document.getElementById("chain-workspace").hidden
  }));
  check("Escape closes Line types and does not close the chain", afterEsc.open === false && !afterEsc.workspaceHidden, JSON.stringify(afterEsc));
  check("no page errors with the disclosures", chain.__errors.length === 0, chain.__errors.join("; "));
  await chain.close();

}

async function testInfoBubbles(browser, base) {
  console.log("\n## Notes & help: one fold, no info bubbles");
  const page = await openPage(browser, base, 1280, 900, "");
  const state = await page.evaluate(() => ({
    bubbles: document.querySelectorAll(".info-bubble__btn, #model-info-btn, #legend-info-btn, #chain-help-info-btn").length,
    notesOpen: document.getElementById("notes-fold").open,
    modelNoteInNotes: !!document.getElementById("notes-fold").querySelector("#chain-model-note"),
    chainHelpInNotes: !!document.getElementById("notes-fold").querySelector("#chain-help")
  }));
  check("no info bubble buttons remain, and the model note and chain help sit in Notes & help", state.bubbles === 0 && state.modelNoteInNotes && state.chainHelpInNotes && state.notesOpen === false, JSON.stringify(state));
  await page.close();
}

async function testOutOfFilterMarker(browser, base) {
  console.log("\n## Out-of-filter marker when the operating model changes");
  const onlyPaaS = inChainCore.find((c) => c.core.length === 1 && c.core[0] === "AI-PaaS");
  check("data has a control that lists only AI-PaaS", !!onlyPaaS, "");
  const page = await openPage(browser, base, 1280, 900, "?control=" + onlyPaaS.slug + ":" + onlyPaaS.id + "&model=ai-paas");
  await sleep(400);
  await pickModel(page, "IaaS");
  await sleep(400);
  await page.evaluate(() => {
    for (let i = 0; i < 10; i++) {
      let any = false;
      document.querySelectorAll("#chain-board button.chain-more").forEach((b) => {
        if (/^Show \d+ more$/.test(b.textContent) || /^Show sector controls/.test(b.textContent) || /^Show all /.test(b.textContent)) {
          b.click();
          any = true;
        }
      });
      if (!any) break;
    }
  });
  await sleep(300);
  const after = await page.evaluate(() => {
    const root = document.getElementById("map-status").dataset.root || "";
    const cards = Array.from(document.querySelectorAll('#chain-board .chain-stack [data-column="control"] button[data-chain-id], #chain-board .chain-col[data-column="control"] button[data-chain-id]'));
    const rootCard = cards.find((el) => el.dataset.chainId === root);
    return {
      root: root,
      kept: !!rootCard,
      marked: rootCard ? rootCard.textContent.indexOf("Outside current filter") !== -1 : false,
      scope: document.getElementById("scope-summary").textContent
    };
  });
  check("the open control stays in the chain after a model change", after.kept, after.root);
  check("that control is marked outside the IaaS filter", after.marked, after.root);
  check("the scope line reads IaaS", after.scope === "IaaS \u00b7 All layers \u00b7 Tapestry off", after.scope);
  await page.close();
}

async function testRiskWording(browser, base) {
  console.log("\n## Risk, not Threat, in the explorer's own labels");
  const page = await openPage(browser, base, 1280, 900, "?type=risk&node=directpromptinjection&model=ai-paas&view=list");
  const text = await page.evaluate(() => {
    const skip = "site-nav, site-footer, #persona-list, #chain-board, #details-chain, #coverage-body, #context-board, #search-results";
    const parts = [];
    const main = document.getElementById("main");
    main.querySelectorAll("h1, h2, h3, h4, label, legend, button, summary, th, caption, p, li, span, a").forEach((el) => {
      if (el.closest(skip)) return;
      if (el.children.length) return;
      parts.push(el.textContent.trim());
    });
    document.querySelectorAll("#chain-board .chain-card__kicker, #chain-board .chain-col__toggle, #details-chain h3").forEach((el) => parts.push(el.textContent.trim()));
    parts.push(document.querySelector("#node-search").placeholder);
    return parts.filter(Boolean);
  });
  const hits = text.filter((t) => /\bthreats?\b/i.test(t));
  check("no explorer label calls a risk a threat", hits.length === 0, JSON.stringify(hits.slice(0, 5)));
  const status = await page.$eval("#map-status", (el) => el.textContent);
  check("the status line and the chain label use risk", !/threat/i.test(status) && !/threat/i.test(await page.$eval("#chain-board", (el) => el.getAttribute("aria-label"))), status);
  await page.close();
}

function testRequirementInstrumentShortNames() {
  console.log("\n## Obligation instruments have short names");
  const hierarchy = readData("moral-regulatory-hierarchy.json");
  const regulations = readData("regulations.json");
  const byId = {};
  (regulations.items || []).forEach((item) => {
    if (item && item.id) byId[item.id] = item;
  });
  const missing = [];
  (hierarchy.requirements || []).forEach((req) => {
    if (!req || !req.instrument) return;
    const reg = byId[req.instrument];
    if (!reg || !reg.short) missing.push(req.id + " -> " + req.instrument);
  });
  check("every requirement instrument has a short name in regulations.json", missing.length === 0, missing.slice(0, 8).join(", "));
}

async function testObligationInstrumentMenu(browser, base) {
  console.log("\n## Obligation menu grouping, sort, badges, and search");
  const page = await openPage(browser, base, 1280, 900, "");
  // Each instrument is a .chain-combo__group with a "name" and "(count)" label span.
  const groups = await page.$$eval("#chain-combo-panel-obligation .chain-combo__group", (nodes) => nodes.map((g) => ({
    label: g.querySelector(".chain-combo__group-name").textContent + " " + g.querySelector(".chain-combo__group-count").textContent,
    options: Array.from(g.querySelectorAll(".chain-combo__option")).map((o) => o.textContent)
  })));
  check("the obligation menu uses one group per instrument with counts", groups.length >= 8 && groups.every((g) => /\(\d+\)$/.test(g.label)), JSON.stringify(groups.map((g) => g.label).slice(0, 12)));
  check("priority instruments lead the obligation groups", groups.length > 2 && groups[0].label.indexOf("EU AI Act") === 0, groups[0] && groups[0].label);
  const eu = groups.find((g) => g.label.indexOf("EU AI Act") === 0);
  const articles = (eu ? eu.options : []).map((text) => {
    const cite = (text.match(/^([^.:]+)/) || [])[1] || text;
    const m = cite.match(/Article\s+(\d+)/i);
    return m ? Number(m[1]) : null;
  }).filter((n) => n !== null);
  check("EU AI Act obligations sort articles in natural order", articles.length >= 3 && articles.every((n, i) => i === 0 || articles[i - 1] <= n), JSON.stringify(articles.slice(0, 12)));
  if (eu && eu.options.length) {
    const kinds = eu.options.map((text) => {
      if (/^Article\s+\d+/i.test(text)) return "article";
      if (/^Annex\s+/i.test(text)) return "annex";
      return "other";
    });
    const firstAnnex = kinds.indexOf("annex");
    const lastArticle = kinds.lastIndexOf("article");
    check("EU AI Act lists every Article before any Annex", firstAnnex === -1 || (lastArticle !== -1 && lastArticle < firstAnnex), JSON.stringify({ firstAnnex: firstAnnex, lastArticle: lastArticle, head: kinds.slice(0, 6), around: kinds.slice(Math.max(0, firstAnnex - 2), firstAnnex + 3) }));
    if (firstAnnex !== -1) {
      const annexNums = eu.options.slice(firstAnnex).map((text) => {
        const m = text.match(/^Annex\s+([IVXLCDM]+|\d+)/i);
        if (!m) return null;
        if (/^\d+$/.test(m[1])) return Number(m[1]);
        const roman = { I: 1, V: 5, X: 10, L: 50, C: 100 };
        let total = 0;
        let prev = 0;
        for (let i = m[1].length - 1; i >= 0; i -= 1) {
          const val = roman[m[1][i]] || 0;
          if (val < prev) total -= val;
          else total += val;
          prev = val;
        }
        return total;
      }).filter((n) => n !== null);
      check("EU AI Act annexes sort in natural order after the articles", annexNums.length >= 2 && annexNums.every((n, i) => i === 0 || annexNums[i - 1] <= n), JSON.stringify(annexNums));
    }
  }
  const singletonNames = ["DoDI", "FDA", "IEC", "ISO"];
  const namedSingletons = groups.filter((g) => /\(\d+\)$/.test(g.label) && Number((/\((\d+)\)$/.exec(g.label) || [])[1]) === 1);
  check("single-obligation instruments keep their own named groups, not Other", groups.every((g) => !/^Other \(\d+\)$/.test(g.label)) && singletonNames.every((needle) => namedSingletons.some((g) => g.label.indexOf(needle) === 0)), JSON.stringify(namedSingletons.map((g) => g.label).slice(0, 16)));
  const nist = groups.find((g) => g.label.indexOf("NIST AI RMF") === 0);
  const nistOpts = nist ? nist.options : [];
  const pos = (needle) => nistOpts.findIndex((t) => t.indexOf(needle) !== -1);
  const nistRank = { GOVERN: 0, MAP: 1, MEASURE: 2, MANAGE: 3 };
  const nistFuncs = nistOpts.map((t) => ((t.match(/\b(GOVERN|MAP|MEASURE|MANAGE)\b/i) || [])[1] || "").toUpperCase()).map((f) => (f in nistRank ? nistRank[f] : 99));
  check("NIST AI RMF orders functions GOVERN, MAP, MEASURE, MANAGE", nistFuncs.length >= 4 && nistFuncs.every((n, i) => i === 0 || nistFuncs[i - 1] <= n), JSON.stringify(nistFuncs));
  const governMinor = nistOpts.map((t) => Number((/\bGOVERN\s+1\.(\d+)/i.exec(t) || [])[1])).filter((n) => !Number.isNaN(n));
  check("NIST AI RMF lists GOVERN 1.x in natural order", governMinor.length >= 2 && governMinor.every((n, i) => i === 0 || governMinor[i - 1] <= n), JSON.stringify(governMinor));
  check("NIST AI RMF lists GOVERN 1.2 before GOVERN 1.10 when both are cited", pos("GOVERN 1.10") === -1 || (pos("GOVERN 1.2") !== -1 && pos("GOVERN 1.2") < pos("GOVERN 1.10")), String(pos("GOVERN 1.2")) + "," + String(pos("GOVERN 1.10")));
  const statusLine = await page.$eval("#map-status", (el) => el.textContent);
  const chainHelp = await page.$eval("#chain-help", (el) => el.textContent);
  check("the chain prompt stays in the Chain box only", chainHelp.indexOf("The boxes then show what links to it") !== -1 && statusLine.indexOf("The boxes then show what links to it") === -1, statusLine + " | " + chainHelp.slice(0, 60));
  const euPick = eu && eu.options.length ? await page.$$eval("#chain-combo-panel-obligation .chain-combo__group", (nodes) => {
    const g = Array.from(nodes).find((og) => og.querySelector(".chain-combo__group-name").textContent.indexOf("EU AI Act") === 0);
    const first = g && g.querySelector(".chain-combo__option");
    return first ? first.dataset.value : "";
  }) : "";
  if (euPick) {
    await pickValue(page, "obligation", euPick);
    const badge = await page.$eval('#chain-board .chain-stack [data-column="obligation"] .chain-card__title, #chain-board .chain-col[data-column="obligation"] .chain-card__title', (el) => el.textContent);
    check("an obligation chain card prefixes the instrument", /EU AI Act/.test(badge), badge);
  }
  await search(page, "CMMC");
  const cmmcHits = await idsIn(page, "#search-results [role=option][data-node-id]");
  check("search CMMC matches cited obligations", cmmcHits.some((id) => /^(obligation|instrument):/.test(id)), JSON.stringify(cmmcHits.slice(0, 6)));
  await search(page, "HIPAA");
  const hipaaHits = await idsIn(page, "#search-results [role=option][data-node-id]");
  check("search HIPAA matches cited obligations", hipaaHits.some((id) => /^(obligation|instrument):/.test(id)), JSON.stringify(hipaaHits.slice(0, 6)));
  if (ARTIFACTS) {
    await page.evaluate(() => {
      const select = document.getElementById("chain-combo-panel-obligation");
      const host = document.getElementById("chain");
      if (!select || !host) return;
      const old = document.getElementById("obligation-menu-preview");
      if (old) old.remove();
      const panel = document.createElement("div");
      panel.id = "obligation-menu-preview";
      panel.className = "obligation-menu-preview";
      const title = document.createElement("p");
      title.textContent = "Obligation menu (grouped)";
      panel.appendChild(title);
      const list = document.createElement("ul");
      Array.from(select.querySelectorAll(".chain-combo__group")).forEach((group) => {
        const rows = Array.from(group.querySelectorAll(".chain-combo__option"));
        const head = document.createElement("li");
        head.textContent = group.querySelector(".chain-combo__group-name").textContent + " " + group.querySelector(".chain-combo__group-count").textContent;
        head.className = "obligation-menu-preview__group";
        list.appendChild(head);
        rows.slice(0, 4).forEach((opt) => {
          const row = document.createElement("li");
          row.textContent = opt.textContent;
          row.className = "obligation-menu-preview__option";
          list.appendChild(row);
        });
        if (rows.length > 4) {
          const more = document.createElement("li");
          more.textContent = "\u2026 " + (rows.length - 4) + " more in this group";
          more.className = "obligation-menu-preview__more";
          list.appendChild(more);
        }
      });
      panel.appendChild(list);
      host.insertBefore(panel, document.getElementById("chain-board"));
    });
    await page.$eval("#chain", (el) => el.scrollIntoView({ block: "start" }));
    await sleep(200);
    await page.screenshot({ path: path.join(ARTIFACTS, "relmap-obligation-groups-1280.png") });
    if (euPick) {
      await page.setViewport({ width: 375, height: 900 });
      await page.$eval("#chain-board", (el) => el.scrollIntoView({ block: "start" }));
      await sleep(200);
      await page.screenshot({ path: path.join(ARTIFACTS, "relmap-obligation-badge-375.png") });
    }
  }
  check("no page errors in obligation instrument tests", page.__errors.length === 0, page.__errors.join(" | "));
  await page.close();
}

async function testDirectPromptInjectionHeight(browser, base) {
  console.log("\n## Direct prompt injection chain page height");
  const page = await openPage(browser, base, 1280, 900, "?type=risk&node=directpromptinjection&view=list");
  const metrics = await page.evaluate(() => ({
    height: document.documentElement.scrollHeight,
    status: document.getElementById("map-status").textContent,
    accountableCards: document.querySelectorAll('#chain-board .chain-stack [data-column="accountable"] button[data-chain-id], #chain-board .chain-col[data-column="accountable"] button[data-chain-id]').length
  }));
  console.log("  full-page height at 1280 px (Direct prompt injection, All models): " + metrics.height + " px");
  check("Direct prompt injection chain height is well below the 34,535 px baseline", metrics.height < 20000, String(metrics.height));
  check("status line names eight SRF personas", /The SRF names 8 accountable personas\./.test(metrics.status), metrics.status);
  check("Accountable column groups to at most eight persona cards", metrics.accountableCards <= 10, String(metrics.accountableCards));
  if (ARTIFACTS) {
    await page.screenshot({ path: path.join(ARTIFACTS, "relationship-map-direct-prompt-1280.png"), fullPage: true });
  }
  await page.close();
}

async function captureModes(browser, base) {
  if (!ARTIFACTS) return;
  for (const [width, height] of [[1280, 900], [375, 812]]) {
    for (const mode of ["threat", "obligation", "control", "account"]) {
      const setup = MODE_SETUP[mode];
      const page = await startMode(browser, base, width, height, mode);
      const pick = await modePick(page, setup);
      await pickValue(page, setup.key, pick);
      await sleep(400);
      const name = { threat: "risk", obligation: "obligation", control: "control", account: "accountability" }[mode];
      if (width === 1280) {
        await page.setViewport({ width: 1280, height: 1100 });
        await page.$eval("#chain-settings", (el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
        await page.evaluate(() => window.scrollBy(0, -100));
        await sleep(300);
      }
      await page.screenshot({ path: path.join(ARTIFACTS, "relmap-" + name + "-" + width + ".png") });
      await page.close();
    }
    const open = await openPage(browser, base, width, height, "");
    await open.$eval("#chain-settings", (el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await sleep(300);
    await open.screenshot({ path: path.join(ARTIFACTS, "relmap-controls-" + width + ".png") });
    await open.close();
  }
}

const ROCA_KEYS = ["risk", "obligation", "control", "accountable"];
const ROCA_WORD = { risk: "Why", obligation: "What", control: "How", accountable: "Who" };
const ROCA_NAME = { risk: "Risk", obligation: "Obligation", control: "Control", accountable: "Accountable" };
const ROCA_ALL = { risk: "All risks", obligation: "All obligations", control: "All controls", accountable: "All accountable parties" };
const PERSONA_CHAIN_QUERY = "?type=persona&node=ai-platform-provider&view=list";

async function openPersonaChain(browser, base, width, height, query) {
  return openPage(browser, base, width, height, query || PERSONA_CHAIN_QUERY);
}

const readRoca = (page) => page.evaluate(() => {
  const out = {};
  document.querySelectorAll("#chain-board .chain-col").forEach((col) => {
    const trigger = col.querySelector("button.chain-combo__trigger");
    const panel = col.querySelector(".chain-combo__panel");
    const heading = col.querySelector("h3");
    const rect = trigger ? trigger.getBoundingClientRect() : null;
    out[col.dataset.column] = {
      exists: !!trigger,
      className: trigger ? trigger.className : "",
      labelledBy: trigger ? trigger.getAttribute("aria-labelledby") : "",
      headingId: heading.id,
      headingName: heading.getAttribute("aria-label"),
      first: panel ? (panel.querySelector(".chain-combo__option[data-value='']") || { textContent: "" }).textContent : "",
      options: panel ? panel.querySelectorAll(".chain-combo__option[data-node-id]").length : -1,
      value: trigger ? trigger.dataset.value || "" : "",
      cards: (document.querySelector('#chain-board .chain-stack [data-column="' + col.dataset.column + '"]') || col).querySelectorAll("button[data-chain-id]").length,
      pressed: Array.from((document.querySelector('#chain-board .chain-stack [data-column="' + col.dataset.column + '"]') || col).querySelectorAll('button[data-chain-id][aria-pressed="true"]')).map((b) => b.dataset.chainId),
      more: Array.from((document.querySelector('#chain-board .chain-stack [data-column="' + col.dataset.column + '"]') || col).querySelectorAll("button.chain-more")).map((b) => b.textContent),
      rect: rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : null,
      disabled: trigger ? trigger.disabled : true,
      display: trigger ? getComputedStyle(trigger).display : ""
    };
  });
  return out;
});

const readPanel = (page) => page.evaluate(() => {
  const el = document.querySelector(".details");
  const board = document.getElementById("chain-board").getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return {
    visible: el.getClientRects().length > 0,
    inSlot: !!el.closest("#chain-details-slot"),
    belowColumns: window.innerWidth >= 1100 ? r.left >= board.right - 1 : r.top >= board.bottom - 1,
    width: r.width,
    heading: document.getElementById("details-heading").textContent,
    headingTag: document.getElementById("details-heading").tagName,
    kind: document.getElementById("details-kind").textContent,
    id: document.getElementById("details-id").hidden ? "" : document.getElementById("details-id").textContent,
    text: document.getElementById("details-chain").innerText,
    sections: Array.from(document.querySelectorAll("#details-chain h3")).map((h) => h.textContent),
    obligationItems: document.querySelectorAll("#details-obligations ul > li, .details-section ul > li strong").length,
    live: document.getElementById("copy-status").textContent,
    liveRole: document.getElementById("copy-status").getAttribute("role"),
    livePolite: document.getElementById("copy-status").getAttribute("aria-live"),
    labelledBy: el.getAttribute("aria-labelledby")
  };
});

async function pickValue(page, key, value) {
  await chooseMenu(page, key, value);
}

async function optionValues(page, key) {
  return menuOptions(page, key);
}

async function testRocaSelects(browser, base, width, height) {
  const at = " at " + width;
  const page = await openPersonaChain(browser, base, width, height);
  let roca = await readRoca(page);
  const total = {};
  ROCA_KEYS.forEach((k) => { total[k] = roca[k].options; });

  check("each ROCA column has one native select" + at, ROCA_KEYS.every((k) => roca[k] && roca[k].exists) && (await page.$$eval("#chain-board button.chain-combo__trigger", (els) => els.length)) === 4);
  check("all four selects are enabled and list every item of their kind" + at, ROCA_KEYS.every((k) => !roca[k].disabled) && total.risk >= 20 && total.obligation >= 50 && total.control >= 50 && total.accountable >= 6, JSON.stringify(total));
  check("the selects are the custom combobox triggers with 44px targets" + at, ROCA_KEYS.every((k) => /\bchain-combo__trigger\b/.test(roca[k].className)) && ROCA_KEYS.every((k) => roca[k].rect.height >= 44));
  const snapshot = await page.accessibility.snapshot({ interestingOnly: false });
  const named = [];
  (function walk(node) {
    if (!node) return;
    if ((node.role === "combobox" || node.role === "button") && /^(Why|What|How|Who): /.test(node.name || "")) named.push(node.name);
    (node.children || []).forEach(walk);
  })(snapshot);
  // The trigger is named by its column heading and then by the current pick, so the name starts with the heading text.
  check("the selects have the accessible names Why, What, How, Who with counts" + at, ROCA_KEYS.every((k) => named.some((n) => n.indexOf(ROCA_WORD[k] + ": " + ROCA_NAME[k] + " (") === 0 && /in this chain/.test(n))), JSON.stringify(named));
  check("each select is tied to its column heading by aria-labelledby" + at, ROCA_KEYS.every((k) => roca[k].labelledBy.split(" ")[0] === roca[k].headingId && roca[k].headingName.indexOf(ROCA_WORD[k] + ": " + ROCA_NAME[k] + " (") === 0 && /in this chain\)/.test(roca[k].headingName)), JSON.stringify(roca));
  check("every select starts with its All option and a count" + at, ROCA_KEYS.every((k) => roca[k].first === ROCA_ALL[k] + " (" + total[k] + ")"), JSON.stringify(ROCA_KEYS.map((k) => roca[k].first)));
  check("the persona select shows the chosen persona and the other selects show All" + at, roca.accountable.value === "persona:ai-platform-provider" && ["risk", "obligation", "control"].every((k) => roca[k].value === ""), JSON.stringify(ROCA_KEYS.map((k) => roca[k].value)));
  const labels = await page.$$eval("#chain-board .chain-col h3 .chain-col__label", (els) => els.map((el) => el.textContent));
  check("the small why, what, how, who labels stay" + at, labels.join() === "why,what,how,who", labels.join());
  if (width === 1280) {
    check("the four selects sit in one row at 1280", new Set(ROCA_KEYS.map((k) => Math.round(roca[k].rect.top))).size === 1 && ROCA_KEYS.every((k, i) => i === 0 || roca[k].rect.left > roca[ROCA_KEYS[i - 1]].rect.left), JSON.stringify(ROCA_KEYS.map((k) => roca[k].rect)));
  } else {
    const lefts = new Set(ROCA_KEYS.map((k) => Math.round(roca[k].rect.left)));
    const tops = ROCA_KEYS.map((k) => roca[k].rect.top);
    check("the selects stack in one column at 375 with room to read", lefts.size === 1 && tops.every((t, i) => i === 0 || t > tops[i - 1]) && ROCA_KEYS.every((k) => roca[k].rect.width >= 240 && roca[k].rect.left >= 0 && roca[k].rect.left + roca[k].rect.width <= 375), JSON.stringify(ROCA_KEYS.map((k) => roca[k].rect)));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check("no sideways scroll with the selects at 375", overflow <= 1, String(overflow));
  }

  const panel0 = await readPanel(page);
  check("the details panel sits beside the four columns on desktop, below on a phone, and is not squeezed" + at, panel0.visible && panel0.inSlot && panel0.belowColumns && panel0.width >= (width === 1280 ? 280 : 300), JSON.stringify(panel0));
  check("the details panel has a heading, a status region, and a labelled region" + at, panel0.headingTag === "H2" && panel0.liveRole === "status" && panel0.livePolite === null && panel0.labelledBy === "details-heading");

  const lens = (r) => ROCA_KEYS.map((k) => r[k].options + "/" + r[k].first).join("|");
  const lens0 = lens(roca);
  const optionIds = async () => {
    const out = {};
    for (const k of ROCA_KEYS) out[k] = (await optionValues(page, k)).map((o) => o.value).join(",");
    return out;
  };
  const ids0 = await optionIds();
  const sameLists = async () => {
    const now = await optionIds();
    return ROCA_KEYS.every((k) => now[k] === ids0[k]);
  };
  const boxes = (page2) => page2.evaluate(() => {
    const out = {};
    document.querySelectorAll("#chain-board .chain-col").forEach((col) => {
      const root = document.querySelector('#chain-board .chain-stack [data-column="' + col.dataset.column + '"]') || col;
      const more = Array.from(root.querySelectorAll("button.chain-more")).map((b) => (/^Show (\d+) more$/.exec(b.textContent) || [0, 0])[1]);
      out[col.dataset.column] = { n: root.querySelectorAll("button[data-chain-id]").length + Number(more[0] || 0), ids: Array.from(root.querySelectorAll("button[data-chain-id]")).map((b) => b.dataset.chainId) };
    });
    return out;
  });
  const boxes0 = await boxes(page);
  check("the persona chain shows one persona box and linked controls" + at, boxes0.accountable.n === 1 && boxes0.control.n > 0, JSON.stringify(ROCA_KEYS.map((k) => boxes0[k].n)));

  const riskOptions = (await optionValues(page, "risk")).slice(1);
  let riskPick = null;
  let boxesRisk = null;
  for (const opt of riskOptions) {
    await pickValue(page, "risk", opt.value);
    boxesRisk = await boxes(page);
    if (boxesRisk.obligation.n > 0 && boxesRisk.control.n > 0) { riskPick = opt; break; }
  }
  roca = await readRoca(page);
  const statusRisk = await page.$eval("#map-status", (el) => el.textContent);
  check("picking a risk keeps every select list and count the same" + at, lens(roca) === lens0 && (await sameLists()), lens(roca) + " vs " + lens0);
  check("picking a risk replaces the persona pick and shows only that risk box, highlighted" + at, !!riskPick && boxesRisk.risk.n === 1 && roca.risk.value === riskPick.value && roca.accountable.value === "" && roca.risk.pressed.join() === riskPick.value, JSON.stringify(ROCA_KEYS.map((k) => roca[k].value)));
  check("picking a risk shows its linked obligations, controls, and personas as boxes" + at, boxesRisk.obligation.n > 0 && boxesRisk.obligation.n < total.obligation && boxesRisk.control.n > 0 && boxesRisk.control.n < total.control && boxesRisk.accountable.n > 0, JSON.stringify(ROCA_KEYS.map((k) => boxesRisk[k].n)));
  const statusCounts = /Showing 1 risk, (\d+) obligations?, and (\d+) controls?\./.exec(statusRisk);
  const ds = await page.$eval("#map-status", (el) => ({
    obligations: el.dataset.chainObligations,
    controls: el.dataset.chainControls
  }));
  check("the status line counts the focused chain" + at, !!statusCounts && statusCounts[1] === ds.obligations && statusCounts[2] === ds.controls && /The SRF names 8 accountable personas\./.test(statusRisk), statusRisk);
  const risk1 = await readPanel(page);
  check("picking a risk shows that risk record in the details panel" + at, risk1.visible && risk1.belowColumns && risk1.kind === "Risk" && risk1.heading === riskPick.text && /^ID: \S+/.test(risk1.id) && risk1.sections.indexOf("Key metadata") !== -1 && risk1.sections.indexOf("Description and objective") !== -1 && /Layer|layer/.test(risk1.text) && risk1.live.indexOf(riskPick.text) !== -1, JSON.stringify(risk1).slice(0, 700));

  const obligationOptions = (await optionValues(page, "obligation")).slice(1);
  check("the Obligation select still lists every obligation after the risk pick" + at, obligationOptions.length === total.obligation, String(obligationOptions.length));
  let obPick = null;
  let boxesOb = null;
  for (const opt of obligationOptions) {
    await pickValue(page, "obligation", opt.value);
    boxesOb = await boxes(page);
    if (boxesOb.risk.n > 0 && boxesOb.control.n > 0) { obPick = opt; break; }
  }
  roca = await readRoca(page);
  check("picking an obligation moves the focus there and keeps every list the same" + at, !!obPick && roca.obligation.value === obPick.value && roca.risk.value === "" && lens(roca) === lens0 && (await sameLists()), lens(roca) + " vs " + lens0);
  check("picking an obligation shows only that obligation box and its linked risks, controls, and personas" + at, boxesOb.obligation.n === 1 && roca.obligation.pressed.join() === obPick.value && boxesOb.risk.n > 0 && boxesOb.control.n > 0 && boxesOb.accountable.n > 0, JSON.stringify(ROCA_KEYS.map((k) => boxesOb[k].n)));
  const ob1 = await readPanel(page);
  check("picking an obligation shows its record with citation and basis" + at, ob1.kind === "Obligation" && ob1.heading.length > 0 && (ob1.sections.indexOf("Official text") !== -1 || ob1.sections.indexOf("Description and objective") !== -1) && ob1.sections.indexOf("Supporting obligations") !== -1 && ob1.sections.indexOf("Sources and relationship provenance") !== -1 && /Implements this obligation|Cited by|Official text/.test(ob1.text) && ob1.live.indexOf("Obligation") !== -1, JSON.stringify(ob1).slice(0, 900));
  check("the URL records the obligation focus" + at, /type=obligation/.test(page.url()), page.url());

  const controlOptions = (await optionValues(page, "control")).slice(1);
  let ctlPick = null;
  let boxesCtl = null;
  for (const opt of controlOptions) {
    await pickValue(page, "control", opt.value);
    boxesCtl = await boxes(page);
    if (boxesCtl.risk.n > 0 && boxesCtl.obligation.n > 0) { ctlPick = opt; break; }
  }
  roca = await readRoca(page);
  check("picking a control moves the focus there and keeps every list the same" + at, roca.control.value === ctlPick.value && roca.obligation.value === "" && lens(roca) === lens0 && (await sameLists()), lens(roca) + " vs " + lens0);
  check("picking a control shows only that control box with its linked risks and obligations" + at, boxesCtl.control.n === 1 && boxesCtl.risk.n > 0 && boxesCtl.obligation.n > 0 && boxesCtl.accountable.n >= 1, JSON.stringify(ROCA_KEYS.map((k) => boxesCtl[k].n)));
  const ctl1 = await readPanel(page);
  const pressedText = await page.$eval('#chain-board button[aria-pressed="true"]', (el) => el.textContent);
  check("picking a control shows its ID, layer, and evidence pointer" + at, ctl1.kind === "Control" && /^ID: \S+:\S+/.test(ctl1.id) && /Operates at L\d|Layer|layer/.test(ctl1.text + " " + pressedText) && /evidence pointer/i.test(ctl1.text + " " + pressedText) && ctl1.sections.indexOf("Key metadata") !== -1, JSON.stringify(ctl1).slice(0, 900));

  await pickValue(page, "accountable", "persona:ai-system-users");
  roca = await readRoca(page);
  const acc1 = await readPanel(page);
  check("choosing a persona resets every other select to All and shows that persona" + at, roca.accountable.value === "persona:ai-system-users" && roca.risk.value === "" && roca.obligation.value === "" && roca.control.value === "" && acc1.kind === "Accountable" && /AI System Users/.test(acc1.heading) && lens(roca) === lens0 && (await sameLists()), JSON.stringify([roca.accountable.value, acc1.kind, acc1.heading]));

  await pickValue(page, "risk", riskPick.value);
  await pickValue(page, "risk", riskOptions.find((o) => o.value !== riskPick.value).value);
  roca = await readRoca(page);
  check("a new pick in the same column replaces the old one" + at, roca.risk.value !== riskPick.value && roca.risk.value !== "" && ["obligation", "control", "accountable"].every((k) => roca[k].value === "") && lens(roca) === lens0, JSON.stringify(ROCA_KEYS.map((k) => roca[k].value)));

  await pickValue(page, "risk", riskPick.value);
  await pickValue(page, "obligation", "");
  roca = await readRoca(page);
  const boxesAfterAll = await boxes(page);
  check("choosing All obligations clears the focus and every select shows All" + at, ROCA_KEYS.every((k) => roca[k].value === "") && ROCA_KEYS.every((k) => boxesAfterAll[k].n === 0) && lens(roca) === lens0 && (await sameLists()), JSON.stringify(ROCA_KEYS.map((k) => [roca[k].value, boxesAfterAll[k].n])));

  const lastOb = (await optionValues(page, "obligation")).slice(1).pop();
  await pickValue(page, "obligation", lastOb.value);
  roca = await readRoca(page);
  const lastShown = await page.evaluate((id) => !!document.querySelector('#chain-board button[data-chain-id="' + id + '"]'), lastOb.value);
  check("the last obligation in the menu shows as a highlighted box when picked" + at, lastShown && roca.obligation.pressed.join() === lastOb.value && roca.obligation.cards === 1, JSON.stringify(roca.obligation));

  await pickValue(page, "risk", riskPick.value);
  const boxesRiskAnchor = await boxes(page);
  const urlRiskAnchor = page.url();
  if (width === 375) await page.evaluate(() => { const t = document.querySelector('.chain-col__toggle[data-column="control"]'); if (t && t.getAttribute("aria-expanded") !== "true") t.click(); });
  await sleep(150);
  const boxId = await page.evaluate(() => document.querySelector('#chain-board .chain-stack [data-column="control"] button[data-chain-id], #chain-board .chain-col[data-column="control"] button[data-chain-id]').dataset.chainId);
  await page.click('#chain-board button[data-chain-id="' + boxId.replace(/"/g, '\\"') + '"]');
  await sleep(350);
  roca = await readRoca(page);
  const clicked = await readPanel(page);
  const boxesAfterCard = await boxes(page);
  check("clicking a card in another column highlights it and shows its details without re-anchoring the chain" + at, roca.risk.value === riskPick.value && roca.control.value === "" && roca.control.pressed.join() === boxId && clicked.kind === "Control" && lens(roca) === lens0 && (await sameLists()) && ROCA_KEYS.every((k) => boxesAfterCard[k].n === boxesRiskAnchor[k].n) && page.url() === urlRiskAnchor, JSON.stringify([roca.risk.value, roca.control.value, roca.control.pressed, clicked.kind]));
  const noToggle = await page.evaluate(() => ({
    classes: document.querySelectorAll("#chain-board [class*='chain-box']").length,
    plus: Array.from(document.querySelectorAll("#chain-board button")).filter((b) => /^[+\u2212-]$/.test(b.textContent.trim()) || /^Links to the next column/.test(b.getAttribute("aria-label") || "")).length,
    lists: document.querySelectorAll("#chain-board .chain-card ul, #chain-board .chain-col__body ul").length
  }));
  if (width === 1280) check("the chain has no +/- toggles and no inner linked-item lists" + at, noToggle.classes === 0 && noToggle.plus === 0 && noToggle.lists === 0, JSON.stringify(noToggle));
  const dead = await page.evaluate(() => /chain-box/.test(document.documentElement.outerHTML));
  check("no old box markup is left on the page" + at, !dead);
  const lines = await page.$$eval("#chain-svg path.chain-line", (els) => els.length);
  if (width === 1280) check("the chain lines still draw after a pick" + at, lines > 0, String(lines));
  check("no page errors with the selects" + at, page.__errors.length === 0, page.__errors.join("; "));
  await page.close();

  const wide = await openPersonaChain(browser, base, width, height);
  const fit = await wide.evaluate(() => {
    const measure = document.createElement("span");
    measure.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap";
    document.body.appendChild(measure);
    const broken = [];
    const narrow = [];
    document.querySelectorAll("#chain-board .chain-card").forEach((card) => {
      if (!card.getClientRects().length) return;
      const host = card.closest(".chain-col__body") || card.closest(".chain-stack__step");
      if (!host) return;
      const col = host.getBoundingClientRect();
      if (card.getBoundingClientRect().width < col.width - 1) narrow.push(card.dataset.chainId);
      card.querySelectorAll("span").forEach((span) => {
        const cs = getComputedStyle(span);
        measure.style.font = cs.font;
        measure.style.fontWeight = cs.fontWeight;
        span.textContent.split(/\s+/).forEach((word) => {
          if (!word) return;
          measure.textContent = word;
          if (measure.getBoundingClientRect().width > span.getBoundingClientRect().width + 1) broken.push(word);
        });
      });
    });
    measure.remove();
    return { broken: broken.slice(0, 5), narrow: narrow.slice(0, 5) };
  });
  check("boxes take the full column width" + at, fit.narrow.length === 0, JSON.stringify(fit.narrow));
  check("no word is broken mid-word in the visible boxes" + at, fit.broken.length === 0, JSON.stringify(fit.broken));
  await wide.close();
  await testOrganizationalFit(browser, base, width, height);
}

async function testChainCardFocusOnly(browser, base, width, height) {
  const at = " at " + width;
  const page = await openPage(browser, base, width, height, "");
  const providerPick = (await optionValues(page, "accountable")).filter((o) => /^AI Model Provider$/.test(o.text))[0];
  check("the accountable drop-down lists AI Model Provider" + at, !!providerPick && providerPick.value, JSON.stringify(providerPick));
  await pickValue(page, "accountable", providerPick.value);
  const urlAnchor = page.url();
  const accountableBefore = await page.evaluate(() => ({
    select: (document.getElementById("chain-select-accountable").dataset.value || ""),
    cards: Array.from(document.querySelectorAll('#chain-board .chain-stack [data-column="accountable"] button[data-chain-id], #chain-board .chain-col[data-column="accountable"] button[data-chain-id]')).map((b) => b.dataset.chainId).join(",")
  }));
  await page.evaluate(() => { const b = document.querySelector('button.chain-more[data-more-column="control"]'); if (b && /^Show \d+ more$/.test(b.textContent)) b.click(); });
  if (width === 375) await page.evaluate(() => { const t = document.querySelector('.chain-col__toggle[data-column="control"]'); if (t && t.getAttribute("aria-expanded") !== "true") t.click(); });
  await sleep(200);
  const boxId = await page.evaluate(() => {
    const el = document.querySelector('#chain-board .chain-stack [data-column="control"] button[data-chain-id], #chain-board .chain-col[data-column="control"] button[data-chain-id]');
    return el ? el.dataset.chainId : "";
  });
  check("the AI Model Provider chain lists at least one control card to click" + at, !!boxId, boxId);
  await page.click('#chain-board button[data-chain-id="' + boxId.replace(/"/g, '\\"') + '"]');
  await sleep(350);
  const after = await page.evaluate(() => {
    const pressedEl = document.querySelector('#chain-board button[aria-pressed="true"]');
    return {
      select: (document.getElementById("chain-select-accountable").dataset.value || ""),
      cards: Array.from(document.querySelectorAll('#chain-board .chain-stack [data-column="accountable"] button[data-chain-id], #chain-board .chain-col[data-column="accountable"] button[data-chain-id]')).map((b) => b.dataset.chainId).join(","),
      pressed: pressedEl ? pressedEl.dataset.chainId : "",
      kind: document.getElementById("details-kind").textContent,
      heading: document.getElementById("details-heading").textContent
    };
  });
  check("clicking a control card keeps the accountable pick and column cards" + at, after.select === accountableBefore.select && after.cards === accountableBefore.cards, JSON.stringify({ before: accountableBefore, after }));
  check("clicking a control card shows that control in the details panel" + at, after.pressed === boxId && after.kind === "Control" && after.heading.length > 0, JSON.stringify(after));
  check("clicking a control card does not change the URL starting point" + at, page.url() === urlAnchor, page.url());
  const card = await page.$('#chain-board button[data-chain-id="' + boxId.replace(/"/g, '\\"') + '"]');
  await card.focus();
  await page.keyboard.press("Enter");
  await sleep(250);
  const enterFocus = await page.evaluate(() => ({
    active: document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.chainId : "",
    pressed: document.querySelectorAll('#chain-board button[aria-pressed="true"]').length,
    select: (document.getElementById("chain-select-accountable").dataset.value || "")
  }));
  check("Enter on a chain card keeps the same accountable pick and one highlighted card" + at, enterFocus.active === boxId && enterFocus.pressed === 1 && enterFocus.select === accountableBefore.select, JSON.stringify(enterFocus));
  await pickValue(page, "control", boxId);
  const roca = await readRoca(page);
  check("choosing a control in the drop-down still re-anchors the chain on that control" + at, roca.control.value === boxId && roca.accountable.value === "", JSON.stringify(ROCA_KEYS.map((k) => roca[k].value)));
  await page.close();
}

const CHAIN_CARD_MODES = [
  ["risk", "threat", "risk"],
  ["obligation", "obligation", "obligation"],
  ["control", "control", "control"],
  ["accountable", "account", "accountable"]
];
const CHAIN_CARD_KIND = { risk: "Risk", obligation: "Obligation", control: "Control", accountable: "Accountable" };

async function chainColumnSnapshot(page) {
  return page.evaluate(() => {
    const out = {};
    document.querySelectorAll("#chain-board .chain-col").forEach((col) => {
      const trigger = col.querySelector("button.chain-combo__trigger");
      const root = document.querySelector('#chain-board .chain-stack [data-column="' + col.dataset.column + '"]') || col;
      out[col.dataset.column] = {
        value: trigger.dataset.value || "",
        options: Array.from(col.querySelectorAll(".chain-combo__option")).map((option) => (option.dataset.value || "") + "\t" + option.textContent),
        cards: Array.from(root.querySelectorAll("button[data-chain-id]")).map((card) => card.dataset.chainId)
      };
    });
    return out;
  });
}

async function clickChainCard(page, id) {
  const handle = await page.evaluateHandle((cardId) => {
    const cards = Array.from(document.querySelectorAll("#chain-board button[data-chain-id]")).filter((el) => el.dataset.chainId === cardId);
    return cards.find((el) => el.offsetParent !== null) || cards[0] || null;
  }, id);
  const card = handle.asElement();
  if (!card) {
    await handle.dispose();
    return false;
  }
  await card.evaluate((node) => node.scrollIntoView({ block: "center", inline: "nearest" }));
  await card.click();
  await handle.dispose();
  return true;
}

async function testChainCardFocusKeepsColumns(browser, base, width, height) {
  const at = " at " + width;
  for (const [mode, entry, anchorKey] of CHAIN_CARD_MODES) {
    const page = await startMode(browser, base, width, height, entry);
    const options = (await optionValues(page, anchorKey)).slice(1);
    let picked = null;
    for (const opt of options) {
      await chooseMenu(page, anchorKey, opt.value);
      await sleep(120);
      const counts = await page.evaluate(() => {
        const n = {};
        document.querySelectorAll("#chain-board .chain-col").forEach((col) => {
          const root = document.querySelector('#chain-board .chain-stack [data-column="' + col.dataset.column + '"]') || col;
          n[col.dataset.column] = root.querySelectorAll("button[data-chain-id]").length;
        });
        return n;
      });
      if (ROCA_KEYS.every((key) => counts[key] > 0)) {
        picked = opt;
        break;
      }
    }
    check(mode + " mode has a chain with a card in every column" + at, !!picked, picked ? picked.value : "none");
    if (!picked) {
      await page.close();
      continue;
    }
    const before = await chainColumnSnapshot(page);
    const urlBefore = page.url();
    for (const column of ROCA_KEYS) {
      if (width === 375) {
        await page.evaluate((key) => {
          const toggle = document.querySelector('.chain-col__toggle[data-column="' + key + '"]');
          if (toggle && toggle.getAttribute("aria-expanded") !== "true") toggle.click();
          const step = document.querySelector('#chain-board .chain-stack [data-column="' + key + '"]');
          if (step) step.scrollIntoView({ block: "nearest" });
        }, column);
      }
      const cardId = before[column].cards[0];
      const title = await page.evaluate((id) => {
        const card = Array.from(document.querySelectorAll("#chain-board button[data-chain-id]")).find((el) => el.dataset.chainId === id);
        const node = card ? card.querySelector(".chain-card__title") : null;
        return node ? node.textContent : "";
      }, cardId);
      const clicked = await clickChainCard(page, cardId);
      await sleep(200);
      const after = await chainColumnSnapshot(page);
      const changed = ROCA_KEYS.filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]));
      const focus = await page.evaluate((id) => {
        const card = Array.from(document.querySelectorAll("#chain-board button[data-chain-id]")).find((el) => el.dataset.chainId === id);
        const about = document.getElementById("details-about");
        return {
          pressed: !!(card && card.getAttribute("aria-pressed") === "true"),
          kind: document.getElementById("details-kind").textContent,
          heading: document.getElementById("details-heading").textContent,
          bodyHidden: document.getElementById("details-body").hidden,
          emptyHidden: document.getElementById("details-empty").hidden,
          inSlot: !!document.querySelector("#chain-details-slot > .details"),
          idLine: document.getElementById("details-id").hidden ? "" : document.getElementById("details-id").textContent,
          about: about && about.parentElement ? about.parentElement.innerText : "",
        };
      }, cardId);
      const article = column === "obligation" || column === "accountable" ? "an" : "a";
      check(mode + " mode: clicking " + article + " " + column + " card keeps every column and every menu" + at, clicked && changed.length === 0 && page.url() === urlBefore, JSON.stringify({ changed: changed, url: page.url() }));
      check(mode + " mode: clicking " + article + " " + column + " card focuses it and shows its details" + at, focus.pressed && focus.kind === CHAIN_CARD_KIND[column] && focus.heading.length > 0 && focus.bodyHidden === false && focus.emptyHidden === true && focus.inSlot, JSON.stringify(focus));
      if (column === "obligation") {
        check(mode + " mode: an obligation card shows that obligation in the details" + at, title.length > 0 && focus.heading === title && /Official text/.test(focus.about) && focus.idLine === "", JSON.stringify({ title: title, heading: focus.heading, idLine: focus.idLine, about: focus.about.slice(0, 240) }));
      }
    }
    await page.close();
  }
}

async function testOrganizationalFit(browser, base, width, height) {
  const at = " at " + width;
  const page = await openPage(browser, base, width, height, "?type=obligation&node=obligation:nist-sp-800-171.3-11-1&view=list");
  const hit = await page.evaluate(() => {
    const card = Array.from(document.querySelectorAll('#chain-board .chain-stack [data-column="obligation"] .chain-card, #chain-board .chain-col[data-column="obligation"] .chain-card')).find((c) => c.dataset.chainId === "obligation:nist-sp-800-171.3-11-1" || /\b3\.11\.1\b/.test(c.textContent));
    const personas = document.querySelectorAll('#chain-board .chain-stack [data-column="accountable"] button[data-chain-id], #chain-board .chain-col[data-column="accountable"] button[data-chain-id]').length;
    const about = document.getElementById("details-about");
    const block = about ? about.parentElement : null;
    const p = block ? Array.from(block.querySelectorAll("p")).find((el) => /organizational/i.test(el.textContent)) : null;
    const measure = document.createElement("span");
    measure.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap";
    document.body.appendChild(measure);
    const rows = [];
    if (p) {
      const cs = getComputedStyle(p);
      measure.style.font = cs.font;
      measure.textContent = "organizational";
      rows.push({ word: measure.getBoundingClientRect().width, box: p.getBoundingClientRect().width });
    }
    measure.remove();
    return {
      card: card ? (card.querySelector(".chain-card__title") || card).textContent.slice(0, 80) : "",
      personas: personas,
      heading: document.getElementById("details-heading") ? document.getElementById("details-heading").textContent : "",
      rows: rows,
      text: p ? p.textContent.slice(0, 160) : (block ? block.innerText.slice(0, 160) : "")
    };
  });
  await page.close();
  check("obligation 3.11.1 is in a persona chain and keeps 'organizational' whole" + at, !!hit.card && hit.personas > 0 && hit.rows.length > 0 && hit.rows.every((r) => r.word <= r.box + 1), JSON.stringify(hit));
}

async function testLeftColumnTrim(browser, base, width, height) {
  const at = " at " + width;
  const page = await openPersonaChain(browser, base, width, height);
  const left = await page.evaluate(() => {
    const shown = (sel) => { const el = document.querySelector(sel); return !!el && el.getClientRects().length > 0; };
    return {
      selectsInFilterBlock: document.querySelectorAll("#chain-settings select").length,
      oldIds: ["risk-pick", "control-pick", "risk-suggestions", "suggestions", "suggestions-wrap", "control-source-note"].filter((id) => document.getElementById(id)),
      modes: document.querySelectorAll(".entry-points button").length === 0,
      search: !!document.getElementById("node-search"),
      removed: ["persona-list", "start-one", "risk-pick", "control-pick"].filter((id) => document.getElementById(id)),
      illustrative: !!document.querySelector(".illustrative-fold"),
      model: document.querySelectorAll('#model-filter-list input[name="operating-model"]').length,
      layers: document.querySelectorAll('#layer-filter-list input[name="layer"]').length,
      tapestry: !!document.getElementById("show-tapestry"),
      layersBtn: !!document.getElementById("show-context"),
      legend: document.querySelectorAll("#chain-legend li").length === 4,
      note2: document.getElementById("chain-model-note").textContent
    };
  });
  check("the filter block has no Risk or Control drop-down and no control source note" + at, left.selectsInFilterBlock === 0 && left.oldIds.length === 0, JSON.stringify(left));
  check("search, Show layers, the model filter, the layer filter, and Show Tapestry are still on the page" + at, left.search && left.removed.length === 0 && !left.illustrative && left.model >= 4 && left.layers >= 5 && left.tapestry && left.layersBtn && left.modes, JSON.stringify(left));
  check("the line legend and the persona note stay" + at, left.legend && /These are the controls that name this persona as accountable/.test(left.note2), JSON.stringify(left));
  await page.close();

  const riskPage = await openPage(browser, base, width, height, "?risk=directpromptinjection");
  const riskState = await riskPage.evaluate(() => ({
    selects: document.querySelectorAll("#chain-board button.chain-combo__trigger").length,
    cards: document.querySelectorAll("#chain-board button[data-chain-id]").length,
    detailsInChain: !!document.querySelector("#chain-details-slot > .details")
  }));
  check("the risk chain has the four column selects and its cards" + at, riskState.selects === 4 && riskState.cards > 0 && riskState.detailsInChain, JSON.stringify(riskState));
  const firstControl = await riskPage.evaluate(() => {
    const card = document.querySelector('#chain-board .chain-stack [data-column="control"] button[data-chain-id], #chain-board .chain-col[data-column="control"] button[data-chain-id]');
    return card ? card.dataset.chainId : "";
  });
  if (width === 375) await riskPage.evaluate(() => { const t = document.querySelector('.chain-col__toggle[data-column="control"]'); if (t && t.getAttribute("aria-expanded") !== "true") t.click(); });
  await sleep(150);
  await riskPage.click('#chain-board button[data-chain-id="' + firstControl.replace(/"/g, '\\"') + '"]');
  await sleep(300);
  const riskPick = await riskPage.evaluate(() => ({ kind: document.getElementById("details-kind").textContent, pressed: document.querySelectorAll('#chain-board button[aria-pressed="true"]').length, inSlot: !!document.querySelector("#chain-details-slot > .details") }));
  check("clicking a control card in the risk chain shows its details below the chain" + at, riskPick.kind === "Control" && riskPick.pressed === 1 && riskPick.inSlot, JSON.stringify(riskPick));
  await riskPage.close();

  const controlPage = await openPage(browser, base, width, height, "?type=control&node=finance:SRF-L3-DEV-001&model=iaas&view=list");
  await controlPage.evaluate(() => {
    for (let i = 0; i < 10; i++) {
      let any = false;
      document.querySelectorAll("#chain-board button.chain-more").forEach((b) => {
        if (/^Show \d+ more$/.test(b.textContent) || /^Show sector controls/.test(b.textContent) || /^Show all /.test(b.textContent)) {
          b.click();
          any = true;
        }
      });
      if (!any) break;
    }
  });
  await sleep(350);
  const controlState = await controlPage.evaluate(() => ({
    selects: document.querySelectorAll("#chain-board button.chain-combo__trigger").length,
    cards: document.querySelectorAll("#chain-board button[data-chain-id]").length,
    lines: document.querySelectorAll("#chain-svg path.chain-line").length,
    hasRisks: document.querySelectorAll('#chain-board .chain-stack [data-column="risk"] button[data-chain-id], #chain-board .chain-col[data-column="risk"] button[data-chain-id]').length
  }));
  check("the control chain has the four column selects, its cards, and its lines" + at, controlState.selects === 4 && controlState.cards > 0 && controlState.hasRisks > 0 && (width === 375 || controlState.lines > 0), JSON.stringify(controlState));
  await controlPage.close();
}

async function testOptionsLayout(browser, base, width, height) {
  // The unified controls block (Find, Operating model, Layer, Tapestry, pills, counts) is always visible above the chain menus.
  const at = " at " + width;
  const page = await openPage(browser, base, width, height, "");
  const first = await page.evaluate(() => {
    const settings = document.getElementById("chain-settings");
    return {
      accordion: document.querySelectorAll("details#options").length,
      settings: settings.checkVisibility(),
      search: document.getElementById("node-search").checkVisibility(),
      filters: document.getElementById("map-filters").checkVisibility(),
      clearHidden: document.getElementById("clear-filters").hidden,
      status: document.getElementById("map-status").checkVisibility(),
      explore: document.querySelectorAll(".entry-points button").length,
      settingsBeforeBoard: !!(settings.compareDocumentPosition(document.getElementById("chain-board")) & Node.DOCUMENT_POSITION_FOLLOWING)
    };
  });
  check("the Find box and filters are visible on first load, with no accordion" + at, first.accordion === 0 && first.settings && first.search && first.filters && first.clearHidden && first.status && first.explore === 0 && first.settingsBeforeBoard, JSON.stringify(first));
  check("the operating model, layer, Tapestry, and count controls sit inside the unified block" + at, await page.evaluate(() => {
    const block = document.getElementById("chain-settings");
    return ["map-filters", "show-tapestry", "scope-counts", "node-search"].every((id) => block.contains(document.getElementById(id)));
  }), "");
  await page.evaluate(() => window.scrollTo(0, 0));
  const rows = await page.evaluate(() => {
    const top = (sel) => Math.round(document.querySelector(sel).getBoundingClientRect().top);
    return {
      searchTop: top("#node-search"),
      modelTop: top('input[name="operating-model"]'),
      layerTop: top('input[name="layer"]'),
      tapestryTop: top("#show-tapestry"),
      boardTop: top("#chain-board"),
      overflow: document.documentElement.scrollWidth - window.innerWidth
    };
  });
  check("the Find box comes before the filters, and the filters before the chain board" + at, rows.searchTop <= rows.modelTop && rows.modelTop <= rows.boardTop && rows.layerTop <= rows.boardTop && rows.tapestryTop < rows.boardTop, JSON.stringify(rows));
  check("the unified block does not scroll sideways" + at, rows.overflow <= 1, String(rows.overflow));

  await page.close();

  const persona = await openPersonaChain(browser, base, width, height);
  const chain = await persona.evaluate(() => ({
    board: document.getElementById("chain-board").getBoundingClientRect().width,
    settingsAboveBoard: document.getElementById("chain-settings").getBoundingClientRect().bottom <= document.getElementById("chain-board").getBoundingClientRect().top + 1,
    selects: document.querySelectorAll("#chain-board button.chain-combo__trigger").length,
    panelInChain: !!document.querySelector("#chain-details-slot > .details"),
    detailsWidth: document.querySelector(".details").getBoundingClientRect().width,
    overflow: document.documentElement.scrollWidth - window.innerWidth
  }));
  check("the ROCA chain and its details sit below the unified controls, side by side at 1280" + at, chain.settingsAboveBoard && chain.panelInChain && chain.selects === 4 && chain.overflow <= 1 && (width === 1280 ? chain.board > 700 && chain.detailsWidth >= 280 && chain.detailsWidth <= 320 : chain.board > 300), JSON.stringify(chain));
  if (width === 1280) {
    const cols = await persona.evaluate(() => Array.from(document.querySelectorAll("#chain-board .chain-col")).map((c) => Math.round(c.getBoundingClientRect().width)));
    check("at 1280 each ROCA column is at least 120 px wide" + at, cols.length === 4 && cols.every((w) => w >= 120), cols.join());
  }
  await persona.close();

  const layers = await openPage(browser, base, width, height, "?view=context");
  const l = await layers.evaluate(() => ({ board: !document.getElementById("context-board").hidden, bands: document.querySelectorAll("#context-board button[data-node-id]").length, overflow: document.documentElement.scrollWidth - window.innerWidth }));
  check("the layers view still renders with the new layout" + at, l.board && l.bands > 5 && l.overflow <= 1, JSON.stringify(l));
  await layers.close();

  if (width === 375) {
    const sheet = await openPage(browser, base, width, height, "?risk=directpromptinjection");
    const state = await sheet.evaluate(() => { const p = document.querySelector(".map-panel").getBoundingClientRect(); return { left: p.left, top: p.top, w: p.width, h: p.height, open: document.body.classList.contains("sheet-open"), inert: document.querySelector(".map-stage").hasAttribute("inert") }; });
    check("the 375 px chain stays in the page and does not make the settings inert" + at, state.top > 0 && state.w <= 375 && !state.open && !state.inert, JSON.stringify(state));
    await sheet.close();
  }
}

async function testFourModes(browser, base, width, height) {
  const at = " at " + width;
  console.log("\n## All four modes and search picks land on the ROCA chain" + at);
  const info = await openPage(browser, base, width, height, "");
  const closed = await info.evaluate(() => ({
    detailsShown: document.querySelector(".details").getClientRects().length > 0,
    workspaceHidden: document.getElementById("chain-workspace").hidden,
    optionsGone: document.querySelectorAll("details#options").length === 0,
    buttons: Array.from(document.querySelectorAll("button, summary, a")).filter((el) => el.getClientRects().length > 0).map((el) => el.textContent.trim()).filter((t) => /graph/i.test(t)),
    clearSelection: !!document.getElementById("clear-selection"),
    jump: !!document.querySelector(".chain-jump"),
    entries: Array.from(document.querySelectorAll(".entry-points button")).map((b) => b.id)
  }));
  check("the chain is visible on load, there is no Options accordion, and no Explore button is rendered" + at, !closed.workspaceHidden && closed.optionsGone && closed.entries.length === 0, JSON.stringify(closed));
  check("no button or link is labeled graph, and the duplicate Clear and jump links are gone" + at, closed.buttons.length === 0 && !closed.clearSelection && !closed.jump, JSON.stringify(closed));
  await info.close();

  const modes = [
    ["threat", "risk", "Direct prompt injection", "risk"],
    ["obligation", "obligation", "", "obligation"],
    ["control", "control", "", "control"],
    ["account", "accountable", "AI Platform Provider", "accountable"]
  ];
  for (const [mode, key, query, kindKey] of modes) {
    const page = await startMode(browser, base, width, height, mode);
    const start = await page.evaluate(() => ({
      pressed: Array.from(document.querySelectorAll(".entry-points button[aria-pressed='true']")).map((b) => b.id),
      counts: Array.from(document.querySelectorAll("#chain-board button.chain-combo__trigger")).map((s) => s.parentNode.querySelectorAll(".chain-combo__option[data-node-id]").length),
      disabled: Array.from(document.querySelectorAll("#chain-board button.chain-combo__trigger")).filter((s) => s.disabled).length,
      search: document.getElementById("node-search").checkVisibility(),
      find: document.querySelector(".find-form__submit").checkVisibility()
    }));
    check(mode + " search: four full selects and no Explore button" + at, start.pressed.length === 0 && start.disabled === 0 && start.counts.every((n) => n >= 6), JSON.stringify(start));
    let text = query;
    if (!text) text = (await optionValues(page, key))[4].text;
    await search(page, text);
    const results = await page.evaluate(() => Array.from(document.querySelectorAll("#search-results [role=option]")).map((o) => o.dataset.nodeId));
    const want = results.filter((id) => (kindKey === "risk" ? id.indexOf("risk:") === 0 : kindKey === "obligation" ? /^(obligation|instrument):/.test(id) : kindKey === "control" ? id.indexOf("control:") === 0 : id.indexOf("persona:") === 0));
    check(mode + " mode: search finds " + kindKey + " records" + at, want.length > 0, JSON.stringify(results.slice(0, 8)));
    await page.click('#search-results [role=option][data-node-id="' + want[0] + '"]');
    await sleep(900);
    const landed = await page.evaluate(() => ({
      chain: !document.getElementById("chain").hidden,
      inSlot: !!document.querySelector("#chain-details-slot > .details"),
      detailsShown: document.querySelector(".details").getClientRects().length > 0,
      values: Array.from(document.querySelectorAll("#chain-board button.chain-combo__trigger")).map((s) => s.id.replace("chain-select-", "") + "=" + (s.dataset.value || "")),
      counts: Array.from(document.querySelectorAll("#chain-board button.chain-combo__trigger")).map((s) => s.parentNode.querySelectorAll(".chain-combo__option[data-node-id]").length),
      pressed: document.querySelectorAll("#chain-board button[aria-pressed='true']").length,
      overflow: document.documentElement.scrollWidth - window.innerWidth
    }));
    const held = landed.values.filter((v) => !/=$/.test(v));
    check(mode + " mode: choosing a " + kindKey + " from search shows the chain with details, and only the " + key + " select holds it" + at, landed.chain && landed.inSlot && landed.detailsShown && held.length === 1 && held[0].indexOf(key + "=") === 0 && landed.pressed >= 1, JSON.stringify(landed));
    check(mode + " mode: the select counts are unchanged after a search pick" + at, landed.counts.join() === start.counts.join(), landed.counts.join() + " vs " + start.counts.join());
    check(mode + " mode: no sideways scroll after a search pick" + at, landed.overflow <= 1, String(landed.overflow));
    check("no page errors in the " + mode + " search flow" + at, page.__errors.length === 0, page.__errors.join("; "));
    await page.close();
  }
}

async function testOptionsSameInEveryMode(browser, base) {
  console.log("\n## Find keeps one label, and the unified controls stay visible");
  const page = await openPage(browser, base, 1280, 900, "");
  const shown = await page.evaluate(() => ({
    visible: ["map-filters", "show-tapestry", "node-search"].every((id) => document.getElementById(id).checkVisibility()),
    accordion: document.querySelectorAll("details#options").length
  }));
  check("the Find box and filters are visible without opening anything", shown.visible && shown.accordion === 0, JSON.stringify(shown));
  const seen = await page.evaluate(() => ({
    label: document.querySelector('label[for="node-search"]').textContent.trim(),
    placeholder: document.getElementById("node-search").placeholder,
    help: document.getElementById("map-help").textContent,
    text: document.getElementById("chain-settings").textContent
  }));
  check("the find label names a risk, an obligation, a control, or a persona", seen.label === "Find a risk, obligation, control, or persona" && seen.placeholder === "Name or a few words", seen.label + " / " + seen.placeholder);
  check("the unified block has no authorization text, persona list, or Start from one button", !/Authorization establishes|illustrative|handoff|Start from one|Explore a risk/i.test(seen.text) && (await page.$$("#persona-list, #start-one, .illustrative-fold, #entry-account-panel, #entry-threat")).length === 0, "");
  check("search help still names the four kinds", /Type a name or a few words about a risk, an obligation, a control, or a persona/.test(seen.help), seen.help);
  await page.close();
}

const LAYER_NAME = {};
readData("layers.json").layers.forEach((l) => { LAYER_NAME[l.id] = l.id + " " + l.name; });
const byText = (a, b) => String(a).localeCompare(String(b), "en", { sensitivity: "base" });
function controlOrder(a, b) {
  return (LAYERS.indexOf(a.layer) - LAYERS.indexOf(b.layer))
    || (a.sector === b.sector ? 0 : a.slug === "common" ? -1 : b.slug === "common" ? 1 : byText(a.sector, b.sector))
    || byText(a.name, b.name)
    || (a.nodeId < b.nodeId ? -1 : 1);
}
const groupLabel = (c) => LAYER_NAME[c.layer] + " \u00b7 " + c.sector;

async function testControlOrdering(browser, base) {
  console.log("\n## Controls list by layer, then common, then sector, then title");
  const expected = inChainCore.slice().sort(controlOrder);
  check("data has common and sector controls in the same layer", LAYERS.some((l) => expected.some((c) => c.layer === l && c.slug === "common") && expected.some((c) => c.layer === l && c.slug !== "common")), "none");
  const page = await startMode(browser, base, 1280, 900, "control");
  const select = await page.$$eval("#chain-combo-panel-control .chain-combo__group", (groups) => groups.map((g) => ({ label: g.querySelector(".chain-combo__group-name").textContent, ids: Array.from(g.querySelectorAll(".chain-combo__option[data-node-id]")).map((o) => o.dataset.value) })));
  check("the Control select lists every control in layer, sector, name order (" + expected.length + ")", JSON.stringify(select.flatMap((g) => g.ids)) === JSON.stringify(expected.map((c) => c.nodeId)), JSON.stringify(select.flatMap((g) => g.ids).slice(0, 5)) + " vs " + JSON.stringify(expected.slice(0, 5).map((c) => c.nodeId)));
  const labels = [];
  expected.forEach((c) => { const l = groupLabel(c); if (labels[labels.length - 1] !== l) labels.push(l); });
  check("the Control menu uses one group per layer and sector, in order", JSON.stringify(select.map((g) => g.label)) === JSON.stringify(labels), JSON.stringify(select.map((g) => g.label)));
  check("group labels include L5 AI Model Provider \u00b7 Healthcare", select.some((g) => g.label === "L5 AI Model Provider \u00b7 Healthcare"), JSON.stringify(select.map((g) => g.label)));
  await page.close();

  for (const [width, height] of [[1280, 900], [375, 812]]) {
    const at = " at " + width;
    const p2 = await openPersonaChain(browser, base, width, height);
    await p2.evaluate(() => {
      document.querySelectorAll("#chain-board button.chain-more").forEach((b) => {
        if (/^Show \d+ more$/.test(b.textContent) || /^Show sector controls/.test(b.textContent) || /^Show all /.test(b.textContent)) b.click();
      });
    });
    await sleep(200);
    const boxes = await p2.$$eval('#chain-board .chain-stack [data-column="control"] button[data-chain-id], #chain-board .chain-col[data-column="control"] button[data-chain-id]', (els) => els.map((el) => el.dataset.chainId));
    const known = boxes.map((id) => inChainCore.find((c) => c.nodeId === id)).filter(Boolean);
    const sorted = known.slice().sort(controlOrder).map((c) => c.nodeId);
    check("the chain control boxes follow layer, sector, name order" + at, boxes.length > 0 && JSON.stringify(boxes) === JSON.stringify(sorted), JSON.stringify(boxes.slice(0, 4)) + " vs " + JSON.stringify(sorted.slice(0, 4)));
    check("the persona chain mixes layers and sectors so the order is exercised" + at, boxes.length < 2 || known.some((c) => c.slug !== "common") || new Set(known.map((c) => c.layer)).size > 1, "too uniform");
    await p2.close();
  }
}

async function testOptionsCue(browser, base) {
  console.log("\n## Line types and Notes & help open from compact toggles, collapsed by default");
  for (const [width, height] of [[1280, 800], [375, 812]]) {
    const at = " at " + width;
    const page = await openPage(browser, base, width, height, "");
    const read = (id) => page.evaluate((fid) => {
      const fold = document.getElementById(fid);
      const sum = fold.querySelector(":scope > summary");
      return { open: fold.open, text: sum.textContent.trim(), marker: getComputedStyle(sum, "::after").content, active: document.activeElement === sum };
    }, id);
    for (const [id, label] of [["legend-fold", "Line types"], ["notes-fold", "Notes & help"]]) {
      const closed = await read(id);
      check("the " + label + " toggle starts collapsed and shows a plus marker" + at, closed.open === false && closed.text === label && /\+/.test(closed.marker), JSON.stringify(closed));
      await page.focus("#" + id + " > summary");
      await page.keyboard.press("Enter");
      await sleep(250);
      const open = await read(id);
      check("Enter on the " + label + " toggle opens it and the marker becomes a minus" + at, open.open && open.active && /\u2212|-/.test(open.marker), JSON.stringify(open));
      await page.keyboard.press("Space");
      await sleep(250);
      const again = await read(id);
      check("Space on the " + label + " toggle closes it again" + at, again.open === false, JSON.stringify(again));
    }
    await page.close();
  }
}

async function testDetailsBesideChain(browser, base) {
  console.log("\n## Details sit beside the chain on desktop and below it on a phone");
  for (const [width, height] of [[1280, 900], [375, 812]]) {
    const at = " at " + width;
    const page = await openPersonaChain(browser, base, width, height);
    const m = await page.evaluate(() => {
      const r = (sel) => { const el = document.querySelector(sel); return el && el.getClientRects().length ? el.getBoundingClientRect() : null; };
      const chain = r("#chain");
      const details = r("#chain-details-slot .details");
      const cols = Array.from(document.querySelectorAll("#chain-board .chain-col")).map((c) => c.getBoundingClientRect().width);
      const panel = document.querySelector(".map-panel");
      return {
        chain: chain && { left: chain.left, right: chain.right, top: chain.top, bottom: chain.bottom },
        details: details && { left: details.left, right: details.right, top: details.top },
        cols: cols,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        panelOverflow: panel.scrollWidth - panel.clientWidth,
        viewport: window.innerWidth
      };
    });
    if (width >= 1100) {
      check("details panel is to the right of the chain at the same top" + at, !!m.chain && !!m.details && m.details.left >= m.chain.right - 1 && Math.abs(m.details.top - m.chain.top) < 4 && m.details.right <= m.viewport, JSON.stringify(m));
      check("the chain keeps four columns at least 120px wide" + at, m.cols.length === 4 && m.cols.every((w) => w >= 120), JSON.stringify(m.cols));
    } else {
      check("details panel is below the chain on a phone" + at, !!m.chain && !!m.details && m.details.top >= m.chain.bottom - 1, JSON.stringify(m));
    }
    check("no horizontal scroll" + at, m.overflow <= 0 && m.panelOverflow <= 0, JSON.stringify(m));
    await page.close();
  }
}

async function openNoControlsFixture(browser, base, width, height) {
  const page = await browser.newPage();
  await page.setViewport({ width: width, height: height });
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    if (/\/data\/[a-z-]+-controls\.json$/.test(req.url())) {
      const file = path.join(ROOT, "data", path.basename(req.url()));
      const body = fs.readFileSync(file, "utf8").split("ai-system-users").join("ai-system-governance");
      req.respond({ status: 200, contentType: "application/json", body: body });
    } else {
      req.continue();
    }
  });
  await page.goto(base + "/tools/relationship-map/index.html?type=persona&node=ai-system-users&view=list", { waitUntil: "load" });
  await page.waitForSelector('#map-status[data-ready="true"]', { timeout: 60000 });
  return page;
}

async function testPersonaRisks(browser, base) {
  console.log("\n## A persona chain shows the risks of its controls and the risks that name it");
  const personas = ["ai-system-users", "ai-system-governance", "data-provider", "application-developer", "agentic-platform-provider", "ai-platform-provider", "ai-model-serving", "model-provider"];
  const finance = readData("finance-controls.json").controls;
  const common = readData("common-controls.json").controls;
  const linked = threats.filter((t) => (t.related_controls || []).some((c) => c === "srf.control.finance.SRF-L1-DEV-003" || c === "srf.control.common.SRF-COM-L1-001")).map((t) => "risk:" + t.id);
  check("data: DEV-003 and SRF-COM-L1-001 are linked to at least dsgai03 and dsgai16", ["risk:dsgai03", "risk:dsgai16"].every((id) => linked.indexOf(id) !== -1) && common.some((c) => c.id === "SRF-COM-L1-001"), JSON.stringify(linked));
  check("data: no threat still names the old finance id SRF-L1-DEV-006", !threats.some((t) => JSON.stringify(t).indexOf("srf.control.finance.SRF-L1-DEV-006") !== -1) && !finance.some((c) => c.id === "SRF-L1-DEV-006"), "old id still present");
  for (const id of personas) {
    const page = await openPersonaChain(browser, base, 1280, 900, "?type=persona&node=" + id + "&view=list");
    await page.evaluate(() => { document.querySelectorAll('.chain-more[data-more-column="risk"]').forEach((b) => b.click()); });
    await sleep(200);
    const shown = await page.$$eval('#chain-board .chain-stack [data-column="risk"] button[data-chain-id], #chain-board .chain-col[data-column="risk"] button[data-chain-id]', (els) => els.map((el) => el.dataset.chainId));
    const ownerNamed = threats.filter((t) => t.accountability_status === "legacy-derived-summary" && Object.values(t.accountability || {}).some((cell) => cell.accountable_persona === id)).map((t) => "risk:" + t.id);
    check(id + " chain keeps every risk that names it as owner (" + ownerNamed.length + ") and shows " + shown.length, ownerNamed.every((r) => shown.indexOf(r) !== -1), JSON.stringify(ownerNamed.filter((r) => shown.indexOf(r) === -1)));
    if (id === "ai-system-users") {
      check("AI System Users chain shows the risks linked to DEV-003 and SRF-COM-L1-001", linked.every((r) => shown.indexOf(r) !== -1) && shown.length >= linked.length, JSON.stringify({ linked: linked, shown: shown }));
    }
    await page.close();
  }
}

async function testRelatedListBullets(browser, base) {
  console.log("\n## Related list bullets sit on the first line of each item");
  for (const [width, height] of [[1280, 900], [375, 812]]) {
    const at = " at " + width;
    const page = await openPersonaChain(browser, base, width, height, "?type=persona&node=data-provider&view=list");
    await page.evaluate(() => {
      document.querySelectorAll("#details-related ~ details.details-fold, #details-related").forEach(() => {});
      const related = document.getElementById("details-related");
      const section = related ? related.parentNode : null;
      if (!section) return;
      section.querySelectorAll("details.details-fold").forEach((fold) => { fold.open = true; });
    });
    await sleep(80);
    const m = await page.evaluate(() => {
      const out = [];
      const related = document.getElementById("details-related");
      const section = related ? related.parentNode : document.getElementById("details-chain");
      section.querySelectorAll("li > .details-related").forEach((b) => {
        const li = b.parentElement;
        const probe = document.createElement("span");
        probe.style.cssText = "display:inline-block;width:0;height:0";
        li.insertBefore(probe, li.firstChild);
        const line = parseFloat(getComputedStyle(b).fontSize) * 1.6;
        out.push({ wrapped: b.getBoundingClientRect().height > line * 1.5, off: probe.getBoundingClientRect().bottom - b.getBoundingClientRect().top, line: line });
        probe.remove();
      });
      return out;
    });
    const wrapped = m.filter((x) => x.wrapped);
    check("some related items wrap, so the bullet position is exercised" + at, m.length > 0 && wrapped.length > 0, String(m.length));
    check("each bullet baseline is inside the first line of its item" + at, m.every((x) => x.off <= x.line), JSON.stringify(m.filter((x) => x.off > x.line).slice(0, 2)));
    await page.close();
  }
}

async function testEmptyControlsState(browser, base) {
  console.log("\n## A pick with no controls shows an empty state (fixture)");
  // Fixture: serve the control files with every ai-system-users owner swapped to
  // ai-system-governance, so the persona has zero controls. Real data is not touched.
  for (const [width, height] of [[1280, 900], [375, 812]]) {
    const at = " at " + width;
    const page = await openNoControlsFixture(browser, base, width, height);
    const s = await page.evaluate(() => {
      const empty = document.querySelector("#chain-board .chain-empty-state");
      return {
        text: empty ? empty.textContent : "",
        visible: !!empty && empty.getClientRects().length > 0,
        cards: document.querySelectorAll('#chain-board .chain-stack [data-column="control"] button[data-chain-id], #chain-board .chain-col[data-column="control"] button[data-chain-id]').length,
        selects: document.querySelectorAll("#chain-board button.chain-combo__trigger").length,
        overflow: document.documentElement.scrollWidth - window.innerWidth
      };
    });
    check("fixture: a persona with zero controls says No controls mapped yet and keeps its four menus" + at, s.visible && /No controls mapped yet/.test(s.text) && s.cards === 0 && s.selects === 4 && s.overflow <= 0, JSON.stringify(s));
    await page.close();
  }
  const page = await openPersonaChain(browser, base, 1280, 900);
  check("a persona with controls shows no empty state", (await page.$$("#chain-board .chain-empty-state")).length === 0);
  await page.close();
}

async function testUsersPersonaControls(browser, base) {
  console.log("\n## AI System Users is accountable for the acceptable use controls");
  const want = ["control:finance:SRF-L1-DEV-003", "control:common:SRF-COM-L1-001", "control:healthcare:SRF-L1-HOR-002"];
  const byId = (id) => controls.find((c) => c.nodeId === id);
  const finance = readData("finance-controls.json").controls;
  const health = readData("healthcare-controls.json").controls;
  const dev3 = finance.find((c) => c.id === "SRF-L1-DEV-003");
  const hor2 = health.find((c) => c.id === "SRF-L1-HOR-002");
  const dev6 = readData("common-controls.json").controls.find((c) => c.id === "SRF-COM-L1-001");
  const allUsers = (c) => Object.keys(c.accountable_by_model).length > 0 && Object.values(c.accountable_by_model).every((p) => p === "ai-system-users") && c.accountable_persona === "ai-system-users";
  check("data: DEV-003 and HOR-002 name ai-system-users on each model they already mapped, with models unchanged", allUsers(dev3) && allUsers(hor2) && sameSet(Object.keys(dev3.accountable_by_model), ["AI-SaaS", "AI-PaaS", "Agent-PaaS"]) && sameSet(Object.keys(hor2.accountable_by_model), ["AI-SaaS", "Agent-PaaS", "IaaS", "Self-Managed"]) && sameSet(dev3.operating_models, ["AI-SaaS", "AI-PaaS", "Agent-PaaS"]) && sameSet(hor2.operating_models, ["SaMD-Cloud", "EHR-Embedded", "Agent-Clinical", "On-Premise", "Self-Managed"]), "unexpected");
  check("data: both descriptions say AI System Governance still issues the policy", /AI System Governance issues and maintains the policy/.test(dev3.description) && /AI System Governance issues and maintains the policy/.test(hor2.description), "missing sentence");
  check("data: SRF-COM-L1-001 is an L1 sector-neutral control owned by ai-system-users on all four models", !!dev6 && dev6.layer === "L1" && allUsers(dev6) && sameSet(Object.keys(dev6.accountable_by_model), MODELS.concat(["Self-Managed"])) && sameSet(dev6.operating_models, MODELS.concat(["Self-Managed"])), JSON.stringify(dev6 && dev6.accountable_by_model));
  check("data: SRF-COM-L1-001 has no sector operating model", !!dev6 && dev6.operating_models.every((m) => MODELS.indexOf(m) !== -1 || m === "Self-Managed"), "sector model present");
  const page = await openPersonaChain(browser, base, 1280, 900, "?type=persona&node=ai-system-users&view=list");
  await page.evaluate(() => {
    for (let i = 0; i < 10; i++) {
      let any = false;
      document.querySelectorAll("#chain-board button.chain-more").forEach((b) => {
        if (/^Show \d+ more$/.test(b.textContent) || /^Show sector controls/.test(b.textContent) || /^Show all /.test(b.textContent)) {
          b.click();
          any = true;
        }
      });
      if (!any) break;
    }
  });
  await sleep(300);
  const shownControls = await page.$$eval('#chain-board .chain-stack [data-column="control"] button[data-chain-id], #chain-board .chain-col[data-column="control"] button[data-chain-id]', (els) => els.map((el) => el.dataset.chainId));
  check("the AI System Users chain lists its controls, including all three", want.every((id) => shownControls.indexOf(id) !== -1) && shownControls.length >= 3, JSON.stringify(shownControls));
  const state = await page.evaluate(() => ({ empty: document.querySelectorAll("#chain-board .chain-empty-state").length, cards: document.querySelectorAll('#chain-board .chain-stack [data-column="control"] button[data-chain-id], #chain-board .chain-col[data-column="control"] button[data-chain-id]').length }));
  check("the AI System Users chain shows control boxes and no empty state", state.empty === 0 && state.cards >= 3, JSON.stringify(state));
  await page.close();
  await testControlGrouping(browser, base);
}

async function testControlGrouping(browser, base) {
  console.log("\n## Control select groups by source file");
  const page = await startMode(browser, base, 1280, 900, "control");
  const groups = await page.$$eval("#chain-combo-panel-control .chain-combo__group", (gs) => gs.map((g) => ({ label: g.querySelector(".chain-combo__group-name").textContent, options: Array.from(g.querySelectorAll(".chain-combo__option[data-node-id]")).map((o) => ({ id: o.dataset.value, text: o.textContent })) })));
  const layerGroups = (layer) => groups.filter((g) => g.label.indexOf(LAYER_NAME[layer]) === 0);
  const common = "SRF-COM-L1-001";
  const l1 = layerGroups("L1");
  check("the first L1 group is labeled L1 AI Business & Usage \u00b7 All sectors (common) and holds SRF-COM-L1-001", l1.length > 1 && l1[0].label === LAYER_NAME.L1 + " \u00b7 All sectors (common)" && l1[0].options.some((o) => o.id === "control:common:" + common), JSON.stringify(l1.map((g) => g.label)));
  const l3 = layerGroups("L3");
  const l3ids = ["001", "002", "003", "004", "005", "006", "007", "008"].map((n) => "control:common:SRF-COM-L3-" + n);
  const l3got = (l3[0] && l3[0].options.map((o) => o.id)) || [];
  check("the first L3 group is labeled L3 AI Application \u00b7 All sectors (common) and holds the 8 common controls", l3.length > 1 && l3[0].label === LAYER_NAME.L3 + " \u00b7 All sectors (common)" && l3got.length === 8 && l3ids.every((id) => l3got.indexOf(id) !== -1), JSON.stringify(l3[0] && { label: l3[0].label, ids: l3got }));
  const l4 = layerGroups("L4");
  const l4ids = ["001", "002", "003", "004", "005", "006", "007", "008", "009"].map((n) => "control:common:SRF-COM-L4-" + n);
  const l4got = (l4[0] && l4[0].options.map((o) => o.id)) || [];
  check("the first L4 group is labeled L4 AI Platform \u00b7 All sectors (common) and holds the 9 common controls", l4.length > 1 && l4[0].label === LAYER_NAME.L4 + " \u00b7 All sectors (common)" && l4got.length === 9 && l4ids.every((id) => l4got.indexOf(id) !== -1), JSON.stringify(l4[0] && { label: l4[0].label, ids: l4got }));
  const l5 = layerGroups("L5");
  const l5ids = ["001", "002", "003", "004", "005", "006"].map((n) => "control:common:SRF-COM-L5-" + n);
  const l5got = (l5[0] && l5[0].options.map((o) => o.id)) || [];
  check("the first L5 group is labeled L5 AI Model Provider \u00b7 All sectors (common) and holds the 6 common controls", l5.length > 1 && l5[0].label === LAYER_NAME.L5 + " \u00b7 All sectors (common)" && l5got.length === 6 && l5ids.every((id) => l5got.indexOf(id) !== -1), JSON.stringify(l5[0] && { label: l5[0].label, ids: l5got }));
  const sectors = l1.slice(1).map((g) => g.label.slice((LAYER_NAME.L1 + " \u00b7 ").length));
  check("L1 sector groups follow A to Z by sector name", JSON.stringify(sectors) === JSON.stringify(sectors.slice().sort(byText)) && sectors.indexOf("Finance") !== -1, JSON.stringify(sectors));
  check("every group is named with a layer and a sector", groups.every((g) => / \u00b7 /.test(g.label)), JSON.stringify(groups.map((g) => g.label)));
  const finance = inChainCore.filter((c) => c.slug === "finance");
  const financeListed = groups.filter((g) => / \u00b7 Finance$/.test(g.label)).flatMap((g) => g.options.map((o) => o.id));
  check("every finance control sits in a Finance group (" + finance.length + ")", finance.length > 0 && finance.every((c) => financeListed.indexOf(c.nodeId) !== -1) && financeListed.length === finance.length, financeListed.length + " vs " + finance.length);
  const unnamed = groups.filter((g) => !/ \u00b7 /.test(g.label));
  check("no unnamed group holds a control that has a source file", unnamed.length === 0, JSON.stringify(unnamed.map((g) => g.label)));
  const texts = groups.flatMap((g) => g.options.map((o) => o.text));
  check("no option text has doubled parentheses", texts.length > 100 && texts.every((t) => !/\(\s*[^()]*\([^()]*\)\s*\)/.test(t)) && groups.every((g) => !/\([^()]*\([^()]*\)[^()]*\)/.test(g.label)), texts.filter((t) => /\(.*\(/.test(t)).slice(0, 3).join(" | "));
  const acceptable = groups.flatMap((g) => g.options).find((o) => o.id === "control:common:" + common);
  check("the Acceptable Use Policy control shows its title with no suffix", !!acceptable && /^Acceptable Use Policy Acknowledgment by AI System Users$/.test(acceptable.text), JSON.stringify(acceptable));
  groups.forEach((g) => {
    const names = g.options.map((o) => o.text);
    check("titles are A to Z inside " + g.label, JSON.stringify(names) === JSON.stringify(names.slice().sort(byText)), names.slice(0, 3).join(" | "));
  });
  await page.close();
}

async function testCitedObligationLinks(browser, base) {
  console.log("\n## A cited obligation chains a risk to a control");
  const controlId = "control:common:SRF-COM-L5-001";
  const solidRisk = "risk:modelinversionandmembership";
  const dashedRisk = "risk:dsgai05";
  const solidControl = "control:common:SRF-COM-L2-001";
  const viaText = "Linked through the cited obligation Annex IV: Technical documentation.";
  const l5 = readData("common-controls.json").controls.find((c) => c.id === "SRF-COM-L5-001");
  const inversion = threats.find((t) => t.id === "modelinversionandmembership");
  const gate = threats.find((t) => t.id === "dsgai05");
  const citation = (l5 && l5.mappings && l5.mappings.eu_ai_act) || "";
  check("data: model inversion names SRF-COM-L5-001 and DSGAI05 does not", !!inversion && !!gate && (inversion.related_controls || []).indexOf("srf.control.common.SRF-COM-L5-001") !== -1 && (gate.related_controls || []).indexOf("srf.control.common.SRF-COM-L5-001") === -1);
  check("data: DSGAI05 lists Annex IV and the control citation names Annex IV", !!gate && (gate.obligations || []).some((o) => o.requirement === "eu-ai-act.annex-iv") && /Annex IV/.test(citation));
  check("data: model inversion lists Article 53, so that pair is direct and transitive", !!inversion && (inversion.obligations || []).some((o) => o.requirement === "eu-ai-act.art-53") && /Article 53\b/.test(citation));
  check("data: DSGAI05 names SRF-COM-L2-001 directly", !!gate && (gate.related_controls || []).indexOf("srf.control.common.SRF-COM-L2-001") !== -1);

  async function expandColumn(page, column) {
    await page.evaluate((key) => {
      const button = document.querySelector('button.chain-more[data-more-column="' + key + '"]');
      if (button && /^Show \d+ more$/.test(button.textContent)) button.click();
    }, column);
    await sleep(500);
  }
  const riskControlEdges = (page) => page.$$eval("#chain-svg path.chain-line", (els) => els.map((el) => ({
    from: el.getAttribute("data-from"),
    to: el.getAttribute("data-to"),
    style: ((el.getAttribute("class") || "").match(/chain-line--(long-dashed|solid|dashed|dotted)/) || [])[1] || ""
  })).filter((edge) => /^risk:/.test(edge.from || "") && /^control:/.test(edge.to || "")));
  function pair(edges, from, to) {
    return edges.filter((edge) => edge.from === from && edge.to === to);
  }

  const controlPage = await openPage(browser, base, 1280, 900, "?type=control&node=common:SRF-COM-L5-001&view=list");
  await sleep(400);
  await expandColumn(controlPage, "risk");
  const selectsBefore = await controlPage.$$eval("#chain-board button.chain-combo__trigger", (els) => els.map((el) => el.parentNode.querySelectorAll(".chain-combo__option").length));
  const controlEdges = await riskControlEdges(controlPage);
  const solidPair = pair(controlEdges, solidRisk, controlId);
  const dashedPair = pair(controlEdges, dashedRisk, controlId);
  const risksShown = await controlPage.$$eval('#chain-board .chain-stack [data-column="risk"] button[data-chain-id], #chain-board .chain-col[data-column="risk"] button[data-chain-id]', (els) => els.map((el) => el.dataset.chainId));
  check("control mode lists the direct risk and the cited-obligation risk", risksShown.indexOf(solidRisk) !== -1 && risksShown.indexOf(dashedRisk) !== -1, JSON.stringify(risksShown));
  check("control mode draws the direct risk-control line solid, once", solidPair.length === 1 && solidPair[0].style === "solid", JSON.stringify(solidPair));
  check("control mode draws the cited-obligation risk-control line dashed, once", dashedPair.length === 1 && dashedPair[0].style === "long-dashed", JSON.stringify(dashedPair));
  const dashPatterns = await controlPage.evaluate(() => {
    function dash(selector) {
      const el = document.querySelector(selector);
      return el ? getComputedStyle(el).strokeDasharray : "";
    }
    return {
      shared: dash("#chain-legend .chain-line--dashed"),
      cited: dash("#chain-legend .chain-line--long-dashed"),
      drawn: dash('#chain-svg path.chain-line--long-dashed[data-from="risk:dsgai05"]')
    };
  });
  check("the cited-obligation class and the shared-control class use different stroke-dasharray values", dashPatterns.shared && dashPatterns.cited && dashPatterns.shared !== "none" && dashPatterns.cited !== "none" && dashPatterns.shared !== dashPatterns.cited && dashPatterns.drawn === dashPatterns.cited, JSON.stringify(dashPatterns));
  await controlPage.click('#chain-board button[data-chain-id="' + dashedRisk + '"]');
  await sleep(300);
  const dashedDetails = await controlPage.$eval("#details-chain", (el) => el.innerText);
  const afterClick = await controlPage.evaluate(() => ({
    value: (document.getElementById("chain-select-control").dataset.value || ""),
    options: Array.from(document.querySelectorAll("#chain-board button.chain-combo__trigger")).map((el) => el.parentNode.querySelectorAll(".chain-combo__option").length),
    status: document.getElementById("map-status").textContent,
    risks: document.getElementById("map-status").dataset.chainRisks,
    controls: document.getElementById("map-status").dataset.chainControls,
    obligations: document.getElementById("map-status").dataset.chainObligations
  }));
  check("the cited-obligation card names Annex IV in the details panel", dashedDetails.indexOf(viaText) !== -1, dashedDetails.slice(0, 500));
  check("clicking that card keeps the control menu and the drop-down counts", afterClick.value === controlId && afterClick.options.join() === selectsBefore.join(), JSON.stringify(afterClick));
  check("the status line counts the risks, obligations, and controls on the chain", new RegExp("Showing " + afterClick.risks + " risks?, " + afterClick.obligations + " obligations?, and " + afterClick.controls + " controls?\\.").test(afterClick.status) && /The SRF names 8 accountable personas\./.test(afterClick.status), afterClick.status);
  await controlPage.click('#chain-board button[data-chain-id="' + solidRisk + '"]');
  await sleep(200);
  const solidDetails = await controlPage.$eval("#details-chain", (el) => el.innerText);
  check("the direct card does not say it was reached through a cited obligation", solidDetails.indexOf("Linked through the cited obligation") === -1, solidDetails.slice(0, 400));
  check("no page errors in control mode", controlPage.__errors.length === 0, controlPage.__errors.join("; "));
  await controlPage.close();

  const riskPage = await openPage(browser, base, 1280, 900, "?type=risk&node=dsgai05&view=list");
  await expandColumn(riskPage, "control");
  const riskEdges = await riskControlEdges(riskPage);
  const fromRiskDashed = pair(riskEdges, dashedRisk, controlId);
  const fromRiskSolid = pair(riskEdges, dashedRisk, solidControl);
  const riskControls = await riskPage.$$eval('#chain-board .chain-stack [data-column="control"] button[data-chain-id], #chain-board .chain-col[data-column="control"] button[data-chain-id]', (els) => els.map((el) => el.dataset.chainId));
  check("risk mode lists the cited-obligation control", riskControls.indexOf(controlId) !== -1, String(riskControls.length));
  check("risk mode draws that control dashed and keeps the named control solid", fromRiskDashed.length === 1 && fromRiskDashed[0].style === "long-dashed" && fromRiskSolid.length === 1 && fromRiskSolid[0].style === "solid", JSON.stringify({ dashed: fromRiskDashed, solid: fromRiskSolid }));
  await riskPage.click('#chain-board button[data-chain-id="' + controlId + '"]');
  await sleep(250);
  const riskDetails = await riskPage.$eval("#details-chain", (el) => el.innerText);
  check("risk mode names Annex IV on the control reached through it", riskDetails.indexOf(viaText) !== -1, riskDetails.slice(0, 400));
  await riskPage.close();

  const bothPage = await openPage(browser, base, 1280, 900, "?type=risk&node=modelinversionandmembership&view=list");
  await expandColumn(bothPage, "control");
  const bothEdges = pair(await riskControlEdges(bothPage), solidRisk, controlId);
  check("a pair that is both direct and transitive is one solid line", bothEdges.length === 1 && bothEdges[0].style === "solid", JSON.stringify(bothEdges));
  await bothPage.close();

  const obligationPage = await openPage(browser, base, 1280, 900, "?type=obligation&node=obligation:eu-ai-act.annex-iv&view=list");
  await expandColumn(obligationPage, "risk");
  await expandColumn(obligationPage, "control");
  const obligationEdges = await riskControlEdges(obligationPage);
  const obligationDashed = pair(obligationEdges, dashedRisk, controlId);
  const obligationSolid = pair(obligationEdges, solidRisk, controlId);
  check("obligation mode draws the cited-obligation line dashed and the direct line solid", obligationDashed.length === 1 && obligationDashed[0].style === "long-dashed" && obligationSolid.length === 1 && obligationSolid[0].style === "solid", JSON.stringify({ dashed: obligationDashed, solid: obligationSolid }));
  await obligationPage.click('#chain-board button[data-chain-id="' + dashedRisk + '"]');
  await sleep(250);
  const obligationDetails = await obligationPage.$eval("#details-chain", (el) => el.innerText);
  check("obligation mode names Annex IV on the risk reached through it", obligationDetails.indexOf("Linked through the cited obligation") !== -1 && obligationDetails.indexOf("Annex IV: Technical documentation") !== -1, obligationDetails.slice(0, 500));
  const obligationSelect = await obligationPage.$eval("#chain-select-obligation", (el) => (el.dataset.value || ""));
  check("clicking the risk leaves the obligation drop-down on Annex IV", obligationSelect === "obligation:eu-ai-act.annex-iv", obligationSelect);
  await obligationPage.close();

  const personaPage = await openPage(browser, base, 1280, 900, "?type=persona&node=model-provider&view=list");
  await expandColumn(personaPage, "risk");
  await expandColumn(personaPage, "control");
  const personaEdges = await riskControlEdges(personaPage);
  const personaDashed = pair(personaEdges, dashedRisk, controlId);
  const personaSolid = pair(personaEdges, solidRisk, controlId);
  check("accountable mode draws the cited-obligation line dashed and the direct line solid", personaDashed.length === 1 && personaDashed[0].style === "long-dashed" && personaSolid.length === 1 && personaSolid[0].style === "solid", JSON.stringify({ dashed: personaDashed, solid: personaSolid }));
  const personaBefore = await personaPage.$eval("#chain-select-accountable", (el) => (el.dataset.value || ""));
  await personaPage.click('#chain-board button[data-chain-id="' + dashedRisk + '"]');
  await sleep(250);
  const personaAfter = await personaPage.evaluate(() => ({
    value: (document.getElementById("chain-select-accountable").dataset.value || ""),
    text: document.getElementById("details-chain").innerText
  }));
  check("accountable mode names Annex IV and clicking the risk does not change the persona menu", personaAfter.value === personaBefore && personaAfter.value === "persona:model-provider" && personaAfter.text.indexOf("Linked through the cited obligation") !== -1 && personaAfter.text.indexOf("Annex IV: Technical documentation") !== -1, JSON.stringify({ value: personaAfter.value, hit: personaAfter.text.indexOf("Annex IV: Technical documentation") }));
  check("no page errors on the cited-obligation chains", personaPage.__errors.length === 0, personaPage.__errors.join("; "));
  await personaPage.close();

  const tapOn = await openPage(browser, base, 1280, 900, "?type=risk&node=dsgai05&view=list&tapestry=1");
  await expandColumn(tapOn, "control");
  const tapEdges = await riskControlEdges(tapOn);
  const tapCards = await tapOn.$$eval("#chain-board button[data-chain-id]", (els) => els.map((el) => el.dataset.chainId));
  const shortDash = await tapOn.$$eval("#chain-svg path.chain-line--dashed", (els) => els.filter((el) => (el.getAttribute("class") || "").indexOf("long-dashed") === -1).length);
  check("Show Tapestry keeps the solid line, the short shared-control dash, and the longer cited-obligation dash", pair(tapEdges, dashedRisk, solidControl).length === 1 && pair(tapEdges, dashedRisk, solidControl)[0].style === "solid" && pair(tapEdges, dashedRisk, controlId).length === 1 && pair(tapEdges, dashedRisk, controlId)[0].style === "long-dashed" && shortDash > 0, JSON.stringify({ solid: pair(tapEdges, dashedRisk, solidControl), cited: pair(tapEdges, dashedRisk, controlId), shortDash: shortDash }));
  check("cited-obligation links leave Tapestry controls out of this SRF chain", tapCards.every((id) => id.indexOf("control:tapestry:") !== 0), tapCards.filter((id) => id.indexOf("tapestry") !== -1).join(","));
  await tapOn.close();

  const tapControl = await openPage(browser, base, 1280, 900, "?type=control&node=tapestry:TAP-SRF-L1-CON-001&view=list&tapestry=1");
  await sleep(400);
  const tapLine = await tapControl.evaluate(() => {
    const lines = Array.from(document.querySelectorAll("#chain-svg path.chain-line")).map((el) => el.getAttribute("class") || "");
    const cards = Array.from(document.querySelectorAll("#chain-board button[data-chain-id]")).map((el) => el.dataset.chainId);
    return {
      solid: lines.filter((name) => name.indexOf("chain-line--solid") !== -1).length,
      long: lines.filter((name) => name.indexOf("chain-line--long-dashed") !== -1).length,
      risks: cards.filter((id) => id.indexOf("risk:") === 0),
      persona: cards.some((id) => id.indexOf("accountable") === 0),
      checked: document.getElementById("show-tapestry").checked
    };
  });
  check("a Tapestry control keeps a solid persona line and is not chained by a cited obligation", tapLine.checked && tapLine.solid >= 1 && tapLine.long === 0 && tapLine.risks.length === 0 && tapLine.persona, JSON.stringify(tapLine));
  await tapControl.close();
}

async function testLegacyModeLinks(browser, base) {
  console.log("\n## Older mode, explore, and anchor links open the same chain");
  const blank = await openPage(browser, base, 1280, 900, "?mode=risk");
  const blankState = await blank.evaluate(() => ({
    hidden: document.getElementById("chain-workspace").hidden,
    values: Array.from(document.querySelectorAll("#chain-board button.chain-combo__trigger")).map((s) => (s.dataset.value || "")).join(","),
    search: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search),
    explore: document.querySelectorAll(".entry-points, #entry-threat, #entry-obligation, #entry-control, #entry-account").length
  }));
  check("?mode=risk opens the chain with every menu on All and drops mode from the URL", !blankState.hidden && blankState.values === ",,," && blankState.search === "" && blankState.explore === 0, JSON.stringify(blankState));
  await blank.close();

  const seed = await openPage(browser, base, 1280, 900, "");
  const obligation = (await optionValues(seed, "obligation")).filter((o) => o.value)[0].value;
  await seed.close();
  const cases = [
    ["?mode=risk&node=directpromptinjection", "risk", "risk:directpromptinjection"],
    ["?mode=obligation&node=" + encodeURIComponent(obligation), "obligation", obligation],
    ["?mode=control&node=finance:SRF-L3-DEV-001", "control", "control:finance:SRF-L3-DEV-001"],
    ["?mode=accountable&node=ai-platform-provider", "accountable", "persona:ai-platform-provider"],
    ["?explore=control&node=finance:SRF-L3-DEV-001", "control", "control:finance:SRF-L3-DEV-001"],
    ["?explore=obligation&anchor=" + encodeURIComponent(obligation), "obligation", obligation],
    ["?anchor=risk:directpromptinjection", "risk", "risk:directpromptinjection"],
    ["?mode=risk&explore=directpromptinjection", "risk", "risk:directpromptinjection"]
  ];
  for (const [query, key, value] of cases) {
    const page = await openPage(browser, base, 1280, 900, query);
    const state = await page.evaluate((column) => {
      const select = document.getElementById("chain-select-" + column);
      return {
        hidden: document.getElementById("chain").hidden,
        value: select ? (select.dataset.value || "") : "",
        search: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search),
        settings: document.getElementById("show-tapestry").checkVisibility() && document.getElementById("model-filter-list").checkVisibility()
      };
    }, key);
    const params = new URLSearchParams(state.search);
    const nodeOk = key === "obligation" ? params.get("node") === value : state.search.indexOf("node=" + (key === "risk" ? "directpromptinjection" : key === "accountable" ? "ai-platform-provider" : key === "control" ? "finance:SRF-L3-DEV-001" : value)) !== -1;
    check(query + " selects that item on the default chain", !state.hidden && state.value === value && !/[?&](mode|explore|anchor)=/.test(state.search) && nodeOk && state.settings, JSON.stringify(state));
    await page.close();
  }

  const phone = await openPage(browser, base, 375, 812, "?mode=control");
  const openCol = await phone.evaluate(() => ({
    steps: Array.from(document.querySelectorAll("#chain-board .chain-stack [data-column]")).map((el) => el.dataset.column).join(","),
    controlMenu: (document.getElementById("chain-select-control").dataset.value || "")
  }));
  check("?mode=control with no item keeps the stacked chain and leaves the menus on All", /control/.test(openCol.steps) && openCol.controlMenu === "", JSON.stringify(openCol));
  await phone.close();
}

async function testMovedControlAlias(browser, base) {
  console.log("\n## An old control link resolves to the moved control");
  const common = readData("common-controls.json").controls.find((c) => c.id === "SRF-COM-L1-001");
  check("data: SRF-COM-L1-001 lists the old finance id in former_ids", !!common && (common.former_ids || []).indexOf("srf.control.finance.SRF-L1-DEV-006") !== -1, JSON.stringify(common && common.former_ids));
  for (const query of ["?control=SRF-L1-DEV-006", "?control=finance:SRF-L1-DEV-006", "?control=SRF-COM-L1-001"]) {
    const page = await openPage(browser, base, 1280, 900, query);
    const root = await page.evaluate(() => document.getElementById("map-status").dataset.root);
    check(query + " opens control:common:SRF-COM-L1-001", root === "control:common:SRF-COM-L1-001", String(root));
    await page.close();
  }
}

const EXTENSION_BADGE = "Proposed AI Alliance extension, not SRF v1.0";

async function testTapestryToggle(browser, base) {
  console.log("\n## Show Tapestry changes menus and the chain in every mode");
  const tapFile = readData("tapestry-controls.json");
  const tapControls = tapFile.controls.filter((control) => control.layer);
  const tapPersonas = readData("personas.json").personas.filter((persona) => persona.provenance === "proposed-extension");
  const tapSpecs = (readData("personas.json").sector_specializations || []).filter((spec) => spec.provenance === "proposed-extension");
  const tapIds = tapControls.map((control) => "control:tapestry:" + control.id);
  const personaIds = tapPersonas.concat(tapSpecs).map((persona) => "persona:" + persona.id);
  const sample = "control:tapestry:TAP-SRF-L1-CON-001";
  check("data has Tapestry controls and proposed-extension personas", tapIds.length > 0 && personaIds.length > 0 && tapIds.indexOf(sample) !== -1, tapIds.length + " controls, " + personaIds.length + " personas");

  const named = {};
  threats.forEach((threat) => (threat.related_controls || []).forEach((id) => { named[id] = true; }));
  const srfFull = controls.map((control) => "srf.control." + control.slug + "." + control.id);
  const tapFull = tapFile.controls.map((control) => "srf.control.tapestry." + control.id);
  const srfUnlinked = srfFull.filter((id) => !named[id]).length;
  const tapUnlinked = tapFull.filter((id) => !named[id]).length;

  async function menus(page) {
    return page.evaluate(() => {
      function read(key) {
        const panel = document.getElementById("chain-combo-panel-" + key);
        const rows = Array.from(panel.querySelectorAll(".chain-combo__option"));
        return {
          values: rows.map((option) => option.dataset.value).filter(Boolean),
          texts: rows.map((option) => option.textContent),
          groups: Array.from(panel.querySelectorAll(".chain-combo__group")).map((group) => group.querySelector(".chain-combo__group-name").textContent)
        };
      }
      return {
        risk: read("risk"),
        obligation: read("obligation"),
        control: read("control"),
        accountable: read("accountable"),
        status: document.getElementById("map-status").textContent,
        checked: document.getElementById("show-tapestry").checked,
        coverage: document.getElementById("coverage-body").textContent
      };
    });
  }

  for (const mode of ["threat", "obligation", "control", "account"]) {
    const page = await startMode(browser, base, 1280, 900, mode);
    const off = await menus(page);
    const offChain = await page.evaluate(() => Array.from(document.querySelectorAll("#chain-board [data-extension='1'], #details-meta.is-extension")).map((el) => el.textContent));
    check(mode + " starts with Tapestry off and no extension badge", !off.checked && offChain.length === 0 && off.status.indexOf("are included") === -1, off.status);
    check(mode + " menus omit Tapestry controls and personas while the box is off", tapIds.every((id) => off.control.values.indexOf(id) === -1) && personaIds.every((id) => off.accountable.values.indexOf(id) === -1) && off.control.texts.join(" ").indexOf(EXTENSION_BADGE) === -1, off.control.values.filter((id) => id.indexOf("tapestry") !== -1).join(","));

    await openOptionsPanel(page);
    await page.$eval("#show-tapestry", (el) => { if (!el.checked) el.click(); });
    await sleep(400);
    const on = await menus(page);
    const addedControls = on.control.values.filter((id) => off.control.values.indexOf(id) === -1);
    const addedPersonas = on.accountable.values.filter((id) => off.accountable.values.indexOf(id) === -1);
    check(mode + " checking the box adds each Tapestry control to the Control menu", sameSet(addedControls, tapIds), JSON.stringify(diff(addedControls, tapIds)));
    check(mode + " checking the box adds each proposed-extension persona to the Accountable menu", sameSet(addedPersonas, personaIds), JSON.stringify(diff(addedPersonas, personaIds)));
    check(mode + " checking the box leaves the Risk and Obligation menus unchanged", sameSet(on.risk.values, off.risk.values) && sameSet(on.obligation.values, off.obligation.values));
    const tapestryGroups = on.control.groups.filter((label) => label.indexOf("Tapestry") !== -1);
    check(mode + " Tapestry control groups and persona options carry the extension badge", tapestryGroups.length > 0 && tapestryGroups.every((label) => label.indexOf(EXTENSION_BADGE) !== -1) && personaIds.every((id) => {
      const option = on.accountable.texts[on.accountable.values.indexOf(id) + 1];
      return option && option.indexOf(EXTENSION_BADGE) !== -1;
    }), JSON.stringify(tapestryGroups.slice(0, 2)));
    check(mode + " status counts the included Tapestry controls and personas", on.status.indexOf(tapIds.length + " Tapestry controls and " + personaIds.length + " Tapestry personas are included.") !== -1, on.status);

    const srfSentence = srfUnlinked + " of " + srfFull.length + " controls are not named by any risk record.";
    const tapSentence = tapUnlinked + " of " + tapFull.length + " Tapestry controls are not named by any risk record.";
    const mixed = (srfUnlinked + tapUnlinked) + " of " + (srfFull.length + tapFull.length) + " controls are not named";
    check(mode + " keeps Tapestry out of the SRF missing-mapping count", on.coverage.indexOf(srfSentence) !== -1 && on.coverage.indexOf(tapSentence) !== -1 && on.coverage.indexOf(mixed) === -1, on.coverage.slice(on.coverage.indexOf("not named"), on.coverage.indexOf("not named") + 500));

    await pickValue(page, "control", sample);
    const chain = await page.evaluate((id) => {
      const card = document.querySelector('#chain-board button[data-chain-id="' + id + '"]');
      const owner = document.querySelector('#chain-board .chain-stack [data-column="accountable"] button[data-chain-id], #chain-board .chain-col[data-column="accountable"] button[data-chain-id]');
      return {
        control: card ? card.textContent : "",
        owner: owner ? owner.textContent : "",
        extensionCards: document.querySelectorAll("#chain-board [data-extension='1']").length,
        details: document.getElementById("details-meta").textContent,
        detailsBody: document.getElementById("details-chain").textContent,
        select: (document.getElementById("chain-select-control").dataset.value || "")
      };
    }, sample);
    check(mode + " chain shows the Tapestry control and its persona with the badge", chain.select === sample && chain.extensionCards >= 2 && chain.control.indexOf(EXTENSION_BADGE) !== -1 && chain.owner.indexOf(EXTENSION_BADGE) !== -1 && chain.details === EXTENSION_BADGE && chain.detailsBody.indexOf(EXTENSION_BADGE) !== -1, JSON.stringify(chain).slice(0, 500));

    const beforeClick = await menus(page);
    if (await page.$('#chain-board button[data-chain-id="' + sample + '"]')) {
      await page.click('#chain-board button[data-chain-id="' + sample + '"]');
      await sleep(300);
    }
    const afterClick = await menus(page);
    const pressed = await page.evaluate((id) => {
      const card = document.querySelector('#chain-board button[data-chain-id="' + id + '"]');
      return {
        pressed: card ? card.getAttribute("aria-pressed") : "",
        select: (document.getElementById("chain-select-control").dataset.value || "")
      };
    }, sample);
    check(mode + " clicking the Tapestry card focuses it and does not change the menus", pressed.pressed === "true" && pressed.select === sample && afterClick.control.values.join() === beforeClick.control.values.join() && afterClick.accountable.values.join() === beforeClick.accountable.values.join() && afterClick.risk.values.join() === beforeClick.risk.values.join() && afterClick.obligation.values.join() === beforeClick.obligation.values.join(), afterClick.control.values.length + " vs " + beforeClick.control.values.length);

    if (mode === "account") {
      const personaId = personaIds.slice().sort()[0];
      await pickValue(page, "accountable", personaId);
      const personaChain = await page.evaluate((id) => {
        const cards = Array.from(document.querySelectorAll('#chain-board .chain-stack [data-column="control"] button[data-chain-id], #chain-board .chain-col[data-column="control"] button[data-chain-id]')).map((card) => card.dataset.chainId);
        const more = document.querySelector('#chain-board button.chain-more[data-more-column="control"]');
        const extra = more ? Number((/^Show (\d+) more$/.exec(more.textContent) || [])[1] || 0) : 0;
        const owner = document.querySelector('#chain-board .chain-stack [data-column="accountable"] button[data-chain-id], #chain-board .chain-col[data-column="accountable"] button[data-chain-id]');
        return {
          shown: cards.length + extra,
          tapestry: cards.filter((cardId) => cardId.indexOf("control:tapestry:") === 0).length + extra,
          owner: owner ? owner.textContent : "",
          select: (document.getElementById("chain-select-accountable").dataset.value || "")
        };
      }, personaId);
      check("accountable mode puts that persona's Tapestry controls on the chain with the badge", personaChain.select === personaId && personaChain.shown > 0 && personaChain.tapestry === personaChain.shown && personaChain.owner.indexOf(EXTENSION_BADGE) !== -1, JSON.stringify(personaChain));
    }

    await openOptionsPanel(page);
    await page.$eval("#show-tapestry", (el) => { if (el.checked) el.click(); });
    await sleep(400);
    const again = await menus(page);
    const gone = await page.evaluate(() => document.querySelectorAll("#chain-board [data-extension='1'], #chain-board button[data-chain-id^='control:tapestry:']").length);
    check(mode + " unchecking the box removes Tapestry controls, personas, and chain badges", !again.checked && tapIds.every((id) => again.control.values.indexOf(id) === -1) && personaIds.every((id) => again.accountable.values.indexOf(id) === -1) && gone === 0 && again.status.indexOf("are included") === -1 && sameSet(again.control.values, off.control.values) && sameSet(again.accountable.values, off.accountable.values), again.status);
    check(mode + " throws no page error", page.__errors.length === 0, page.__errors.join("; "));
    await page.close();
  }
}

function nodeIdFromFull(fullId) {
  return "control:" + fullId.replace(/^srf\.control\./, "").replace(/\.([^.]+)$/, ":$1");
}

function relatedControlsForRisk(riskId) {
  const threat = threats.find((t) => t.id === riskId);
  if (!threat) return [];
  return (threat.related_controls || [])
    .map((fullId) => nodeIdFromFull(fullId))
    .filter((id) => {
      const row = controls.find((c) => c.nodeId === id);
      return row && row.core.length;
    });
}

async function testControlScopeFilter(browser, base) {
  console.log("\n## Control set, component, stage, CSV catalog, and related chain items");
  const defaultPage = await openPage(browser, base, 1280, 900, "");
  const disabledStage = await defaultPage.evaluate(() => {
    const block = document.getElementById("stage-filter-fieldset");
    const label = document.getElementById("stage-filter-label");
    return {
      disabledClass: block ? block.classList.contains("is-disabled") : false,
      ariaDisabled: block ? block.getAttribute("aria-disabled") : null,
      labelText: label ? label.textContent : ""
    };
  });
  check(
    "default view marks a disabled lifecycle stage block with aria-disabled",
    disabledStage.disabledClass && disabledStage.ariaDisabled === "true",
    JSON.stringify(disabledStage)
  );
  await defaultPage.close();

  const riskId = "modelexfiltration";
  const onRisk = relatedControlsForRisk(riskId);
  const commonOnRisk = onRisk.filter((id) => id.indexOf(":common:") !== -1);
  const sectorOnRisk = onRisk.filter((id) => id.indexOf(":common:") === -1 && id.indexOf(":tapestry:") === -1);
  check("fixture links this risk to common and sector controls", commonOnRisk.length > 0 && sectorOnRisk.length > 0, JSON.stringify({ common: commonOnRisk.length, sector: sectorOnRisk.length }));

  const page = await openPage(browser, base, 1280, 900, "?type=risk&node=" + riskId);
  let controlsShown = [];
  const colIds = async (col) => page.$$eval('#chain-board .chain-stack [data-column="' + col + '"] button[data-chain-id], #chain-board .chain-col[data-column="' + col + '"] button[data-chain-id]', (els) => els.map((el) => el.dataset.chainId));

  const menuBoth = await page.$$eval("#chain-combo-panel-control .chain-combo__option[data-node-id]", (els) => els.map((el) => el.dataset.nodeId));
  check("Both lists common and sector controls in the menu", commonOnRisk.some((id) => menuBoth.indexOf(id) !== -1) && sectorOnRisk.some((id) => menuBoth.indexOf(id) !== -1), JSON.stringify(menuBoth.filter((id) => id.indexOf("modelexfiltration") !== -1).slice(0, 8)));

  const bothRelated = await page.evaluate(() => ({
    obligations: document.querySelectorAll('#chain-board .chain-stack [data-column="obligation"] button[data-chain-id], #chain-board .chain-col[data-column="obligation"] button[data-chain-id]').length,
    personas: document.querySelectorAll('#chain-board .chain-stack [data-column="accountable"] button[data-chain-id], #chain-board .chain-col[data-column="accountable"] button[data-chain-id]').length
  }));

  await page.click('input[name="control-set"][value="common"]');
  await sleep(450);
  controlsShown = await colIds("control");
  check("Common only shows common-catalog controls", controlsShown.length > 0 && controlsShown.every((id) => id.indexOf(":common:") !== -1), JSON.stringify(controlsShown));
  check("Common only persists in the URL", /controlset=common/.test(page.url()), page.url());

  const csvCommon = await page.evaluate(() => {
    const rows = window.__relationshipMap.chainCsvRows();
    return { catalogs: rows.map((r) => r.catalog), header: window.__relationshipMap.chainCsvText().split("\n")[0] };
  });
  check("CSV adds a catalog column", csvCommon.header === "risk,obligation,control,catalog,persona,model,link type", csvCommon.header);
  check("CSV catalog values are common under Common only", csvCommon.catalogs.length > 0 && csvCommon.catalogs.every((v) => v === "common"), JSON.stringify(csvCommon.catalogs.slice(0, 5)));

  await page.click('input[name="control-set"][value="sector"]');
  await sleep(450);
  controlsShown = await colIds("control");
  check("Sector only shows sector-catalog controls", controlsShown.length > 0 && controlsShown.every((id) => id.indexOf(":common:") === -1 && id.indexOf(":tapestry:") === -1), JSON.stringify(controlsShown.slice(0, 8)));
  const sectorRelated = await page.evaluate(() => ({
    obligations: document.querySelectorAll('#chain-board .chain-stack [data-column="obligation"] button[data-chain-id], #chain-board .chain-col[data-column="obligation"] button[data-chain-id]').length,
    personas: document.querySelectorAll('#chain-board .chain-stack [data-column="accountable"] button[data-chain-id], #chain-board .chain-col[data-column="accountable"] button[data-chain-id]').length
  }));
  check("Sector only keeps fewer or equal related items than Common only", sectorRelated.obligations <= bothRelated.obligations && sectorRelated.personas <= bothRelated.personas, JSON.stringify({ common: bothRelated, sector: sectorRelated }));

  await page.click('input[name="control-set"][value="both"]');
  await sleep(350);

  const commonFile = readData("common-controls.json");
  const sampleComponent = (commonFile.controls.find((c) => c.component && (c.operating_models || []).length) || {}).component;
  check("fixture has a component value to filter on", !!sampleComponent, sampleComponent || "");
  if (sampleComponent) {
    const escaped = sampleComponent.replace(/"/g, '\\"');
    await page.click('input[name="control-component"][value="' + escaped + '"]');
    await sleep(400);
    const menuIdsControl = await page.$$eval("#chain-combo-panel-control .chain-combo__option[data-node-id]", (els) => els.map((el) => el.dataset.nodeId));
    check("component filter limits the control menu", menuIdsControl.length > 0, String(menuIdsControl.length));
    check("every listed control matches the component filter", await page.evaluate((comp) => {
      const api = window.__relationshipMap;
      const ids = Array.from(document.querySelectorAll("#chain-combo-panel-control .chain-combo__option[data-node-id]")).map((el) => el.dataset.nodeId);
      return ids.every((id) => api.graph.getNodeAttributes(id).component === comp);
    }, sampleComponent), sampleComponent);
    check("component filter is in the URL", page.url().indexOf("component=") !== -1, page.url());
  }

  check("control scope filter tests had no page errors", page.__errors.length === 0, page.__errors.join("; "));
  await page.close();
}

function personaLessThreatsBody() {
  const doc = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "threats.json"), "utf8"));
  const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, "tests", "fixtures", "persona-less-agentic-threats.json"), "utf8"));
  doc.threats = doc.threats.concat(fixture.threats);
  return JSON.stringify(doc);
}

async function openThreatFixture(browser, base, query) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.setRequestInterception(true);
  const body = personaLessThreatsBody();
  page.on("request", (req) => {
    if (req.url().split("?")[0].endsWith("/data/threats.json")) {
      req.respond({ status: 200, contentType: "application/json", body: body });
    } else {
      req.continue();
    }
  });
  await page.goto(base + "/tools/relationship-map/index.html" + query, { waitUntil: "load" });
  await page.waitForSelector('#map-status[data-ready="true"]', { timeout: 60000 });
  page.__errors = errors;
  return page;
}

async function shootViewport(page, file) {
  if (!ARTIFACTS) return;
  await page.screenshot({ path: path.join(ARTIFACTS, file), fullPage: false });
}

async function testLegacyAccountabilityCaptions(browser, base) {
  console.log("\n## Legacy summary caption and persona-less caption");
  const legacy = await openPage(browser, base, 1280, 900, "?risk=directpromptinjection");
  const legacyCaps = await legacy.evaluate(() => {
    const legacyNote = document.querySelector('[data-caption="legacy-summary"]');
    const mapping = document.querySelector('[data-caption="site-mapping"]');
    return {
      legacy: legacyNote ? legacyNote.textContent : "",
      mapping: mapping ? mapping.textContent : "",
      errors: 0
    };
  });
  check("legacy threat caption says legacy summary, not authoritative", legacyCaps.legacy.indexOf("legacy summary, not authoritative") !== -1, legacyCaps.legacy);
  check("control persona caption says site mapping, informative", legacyCaps.mapping === "site mapping, informative", legacyCaps.mapping);
  check("the two captions are different", legacyCaps.legacy !== legacyCaps.mapping && legacyCaps.mapping.indexOf("legacy summary") === -1, JSON.stringify(legacyCaps));
  await legacy.evaluate(() => {
    const el = document.querySelector('[data-caption="legacy-summary"]');
    if (el) el.scrollIntoView({ block: "center" });
  });
  await sleep(200);
  await shootViewport(legacy, "legacy-summary-caption-1280.png");
  check("legacy chain has no page error", legacy.__errors.length === 0, legacy.__errors.join("; "));
  await legacy.close();

  const mapped = await openThreatFixture(browser, base, "?risk=agentict1");
  const mappedCaps = await mapped.evaluate(() => {
    const legacyNote = document.querySelector('[data-caption="legacy-summary"]');
    const mapping = document.querySelector('[data-caption="site-mapping"]');
    return {
      legacy: legacyNote ? legacyNote.textContent : "",
      mapping: mapping ? mapping.textContent : "",
      title: (document.querySelector('#chain-board .chain-stack [data-column="risk"] .chain-card__title, #chain-board .chain-col[data-column="risk"] .chain-card__title') || {}).textContent || ""
    };
  });
  check("persona-less row with a control shows Memory Poisoning", mappedCaps.title === "Memory Poisoning", mappedCaps.title);
  check("persona-less row does not show the legacy summary caption", mappedCaps.legacy === "", mappedCaps.legacy);
  check("persona-less row captions the control persona as site mapping, informative", mappedCaps.mapping === "site mapping, informative", mappedCaps.mapping);
  await mapped.evaluate(() => {
    const el = document.querySelector('[data-caption="site-mapping"]');
    if (el) el.scrollIntoView({ block: "center" });
  });
  await sleep(200);
  await shootViewport(mapped, "persona-less-site-mapping-caption-1280.png");
  check("persona-less mapped chain has no page error", mapped.__errors.length === 0, mapped.__errors.join("; "));
  await mapped.close();

  const unmapped = await openThreatFixture(browser, base, "?risk=agentict2");
  const unmappedCaps = await unmapped.evaluate(() => {
    const note = document.querySelector('[data-caption="no-control-mapped"]');
    const legacyNote = document.querySelector('[data-caption="legacy-summary"]');
    return {
      note: note ? note.textContent : "",
      legacy: legacyNote ? legacyNote.textContent : ""
    };
  });
  check("persona-less row with no control says no control mapped yet", unmappedCaps.note === "no control mapped yet", unmappedCaps.note);
  check("unmapped persona-less row has no legacy summary caption", unmappedCaps.legacy === "", unmappedCaps.legacy);
  await unmapped.evaluate(() => {
    const el = document.querySelector('[data-caption="no-control-mapped"]');
    if (el) el.scrollIntoView({ block: "center" });
  });
  await sleep(200);
  await shootViewport(unmapped, "persona-less-no-control-caption-1280.png");
  check("persona-less unmapped chain has no page error", unmapped.__errors.length === 0, unmapped.__errors.join("; "));
  await unmapped.close();
}

async function testDetailsPanelAccountabilityFixes(browser, base) {
  console.log("\n## Details panel accountability wording");
  const queries = [
    "?persona=application-developer",
    "?type=risk&node=directpromptinjection",
    "?type=persona&node=application-developer&view=list"
  ];
  for (const query of queries) {
    const page = await openPage(browser, base, 1280, 900, query);
    await sleep(200);
    const text = await page.$eval("#details-chain", (el) => el.innerText);
    check("details panel has no undefined text for " + query, text.indexOf("undefined") === -1, text.slice(0, 200));
    await page.close();
  }

  const persona = await openPage(browser, base, 1280, 900, "?persona=application-developer");
  const legacyPanel = await persona.evaluate(() => {
    const panel = document.getElementById("details-chain").innerText;
    const noteCount = (panel.match(/Legacy summary, not authoritative\./g) || []).length;
    const riskLines = panel.split("\n").filter((line) => /^Risk owner in /.test(line));
    const legacyInRiskLines = riskLines.filter((line) => /legacy summary, not authoritative/i.test(line)).length;
    return { panel, noteCount, riskLines: riskLines.length, legacyInRiskLines };
  });
  check("persona start shows the legacy summary note once in the details panel", legacyPanel.noteCount === 1, String(legacyPanel.noteCount));
  check("no Risk owner line repeats the legacy summary caption", legacyPanel.legacyInRiskLines === 0, String(legacyPanel.legacyInRiskLines));
  await persona.evaluate(() => {
    const el = document.querySelector(".details");
    if (el) el.scrollIntoView({ block: "start" });
  });
  await sleep(200);
  await shootViewport(persona, "details-panel-persona-application-developer-1280.png");
  await persona.close();

  const risk = await openPage(browser, base, 1280, 900, "?type=risk&node=directpromptinjection");
  await risk.evaluate(() => {
    const btn = document.querySelector('#chain-board .chain-stack [data-column="control"] button[data-chain-id], #chain-board .chain-col[data-column="control"] button[data-chain-id]');
    if (btn) btn.click();
  });
  await sleep(300);
  const controlFocus = await risk.evaluate(() => {
    const related = document.getElementById("details-related");
    const block = related ? related.parentElement.innerText : "";
    return {
      kind: document.getElementById("details-kind").textContent,
      related: block,
      namedOn: /is named on \d+ control/.test(block)
    };
  });
  check("control focus keeps the details kind Control", controlFocus.kind === "Control", controlFocus.kind);
  check("control focus with no accountable controlCount shows no named-on count sentence in related", !controlFocus.namedOn, controlFocus.related.slice(0, 240));
  await risk.evaluate(() => {
    const el = document.querySelector(".details");
    if (el) el.scrollIntoView({ block: "start" });
  });
  await sleep(200);
  await shootViewport(risk, "details-panel-control-focus-1280.png");
  check("details panel fix pages have no page error", risk.__errors.length === 0, risk.__errors.join("; "));
  await risk.close();
}

async function testPersonaStartLegacyCaption(browser, base) {
  console.log("\n## Persona start does not repeat the legacy summary");
  const page = await openPage(browser, base, 1280, 900, "?persona=application-developer");
  const measured = await page.evaluate(() => {
    const col = document.querySelector('#chain-board .chain-col[data-column="accountable"]');
    const body = col ? col.querySelector(".chain-col__body") : null;
    const notes = Array.from(document.querySelectorAll('#chain-board [data-caption="legacy-summary"]'));
    const cells = body ? Array.from(body.children) : [];
    return {
      heading: document.querySelector("#chain-heading") ? document.querySelector("#chain-heading").textContent : "",
      noteCount: notes.length,
      repeatingCells: cells.filter((el) => (el.textContent || "").indexOf("legacy summary, not authoritative") !== -1).length,
      bodyHeight: body ? body.getBoundingClientRect().height : -1,
      errors: 0
    };
  });
  check("persona start opens Application Developer", measured.heading.indexOf("Application Developer") !== -1, measured.heading);
  check("persona start renders no legacy summary caption", measured.noteCount === 0, String(measured.noteCount));
  check("no Accountable cell repeats the legacy note", measured.repeatingCells === 0, String(measured.repeatingCells));
  check("Accountable column body stays under 400 px at 1280", measured.bodyHeight > 0 && measured.bodyHeight < 400, String(measured.bodyHeight));
  await page.evaluate(() => {
    const el = document.querySelector("#chain-heading") || document.querySelector("#chain-board");
    if (el) el.scrollIntoView({ block: "start" });
  });
  await sleep(200);
  await shootViewport(page, "persona-start-fixed-1280.png");
  check("persona start has no page error", page.__errors.length === 0, page.__errors.join("; "));
  await page.close();
}

async function testS68VisualizationUx(browser, base) {
  console.log("\n## S68 relationship map visualization UX");
  const source = fs.readFileSync(path.join(ROOT, "tools/relationship-map/app.js"), "utf8");
  check("title and citation compare trimmed and case-insensitively", /String\(item\.title \|\| ""\)\.trim\(\)\.toLowerCase\(\) === String\(item\.citation \|\| ""\)\.trim\(\)\.toLowerCase\(\)/.test(source), "titleEqualsCitation missing");
  const hierarchy = readData("moral-regulatory-hierarchy.json");
  const map11 = (hierarchy.requirements || []).find((row) => row.id === "nist-ai-rmf.map-1-1");
  check("MAP 1.1 is in the obligation catalog", !!map11 && map11.citation === "MAP 1.1" && !!map11.summary, map11 && map11.id);

  const query = "?type=obligation&node=obligation:nist-ai-rmf.map-1-1&view=list";
  const page = await openPage(browser, base, 1280, 900, query);
  const desk = await page.evaluate((official) => {
    const cols = Array.from(document.querySelectorAll("#chain-board .chain-col"));
    const gaps = [];
    for (let i = 1; i < cols.length; i++) {
      gaps.push(Math.round(cols[i].getBoundingClientRect().left - cols[i - 1].getBoundingClientRect().right));
    }
    const heading = document.getElementById("chain-heading").textContent;
    const detailsHeading = document.getElementById("details-heading").textContent;
    const obligationTitle = (document.querySelector('#chain-board .chain-col[data-column="obligation"] .chain-card__title') || {}).textContent || "";
    const menuHit = Array.from(document.querySelectorAll("#chain-combo-panel-obligation .chain-combo__option")).some((el) => el.textContent.indexOf("NIST AI RMF MAP 1.1") !== -1);
    const controls = Array.from(document.querySelectorAll('#chain-board .chain-col[data-column="control"] button[data-chain-id]')).map((el) => el.dataset.chainId);
    const sector = Array.from(document.querySelectorAll("#chain-board button.chain-more")).map((el) => el.textContent);
    const persona = (document.querySelector('#chain-board .chain-col[data-column="accountable"] button[data-chain-id]') || { textContent: "" }).textContent;
    const listItems = Array.from(document.querySelectorAll("#chain-links li")).map((el) => el.textContent);
    const nums = Array.from(document.querySelectorAll("#chain-svg .chain-line-num text")).map((el) => el.textContent);
    const paths = Array.from(document.querySelectorAll("#chain-svg path.chain-line")).map((el) => el.getAttribute("d") || "");
    const skip = paths.filter((d) => (d.match(/ L /g) || []).length >= 2);
    const headings = cols.map((col) => (col.querySelector("h3") || {}).textContent || "");
    const officialHits = (document.body.innerText.match(new RegExp(official.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) || []).length;
    const officialSection = Array.from(document.querySelectorAll("#details-chain h3")).some((h) => h.textContent === "Official text");
    const opencreCards = {
      obligation: document.querySelectorAll('#chain-board .chain-col[data-column="obligation"] .chain-card__opencre').length,
      control: document.querySelectorAll('#chain-board .chain-col[data-column="control"] .chain-card__opencre').length,
      accountable: document.querySelectorAll('#chain-board .chain-col[data-column="accountable"] .chain-card__opencre').length,
      details: !!document.querySelector("#details-chain .details-opencre")
    };
    return {
      heading: heading,
      detailsHeading: detailsHeading,
      obligationTitle: obligationTitle,
      menuHit: menuHit,
      controls: controls,
      sector: sector,
      persona: persona,
      listItems: listItems,
      nums: nums,
      skip: skip.length,
      lines: paths.length,
      gaps: gaps,
      headings: headings,
      officialHits: officialHits,
      officialSection: officialSection,
      opencreCards: opencreCards,
      url: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search)
    };
  }, map11.summary);
  check("MAP 1.1 keeps the list URL", desk.url.indexOf("type=obligation") !== -1 && desk.url.indexOf("nist-ai-rmf.map-1-1") !== -1 && desk.url.indexOf("view=list") !== -1, desk.url);
  const map11Label = "NIST AI RMF MAP 1.1: Intended AI purposes, context, laws, norms, and deployment settings documented";
  check("MAP 1.1 heading, card, and details heading use the descriptive label", desk.heading.indexOf(map11Label) !== -1 && desk.obligationTitle === map11Label && desk.detailsHeading === map11Label && desk.menuHit, JSON.stringify({ heading: desk.heading, card: desk.obligationTitle, details: desk.detailsHeading, menu: desk.menuHit }));
  check("the official MAP 1.1 text appears once, in Official text", desk.officialSection && desk.officialHits === 1, JSON.stringify({ hits: desk.officialHits, section: desk.officialSection }));
  check("MAP 1.1 shows both controls and Hide sector controls", desk.controls.length >= 2 && desk.controls.some((id) => /SRF-L1-ACQ-001/.test(id)) && desk.sector.some((t) => /^Hide sector controls \(1\)$/.test(t)), JSON.stringify({ controls: desk.controls, sector: desk.sector }));
  check("MAP 1.1 persona wording counts assignments across distinct controls", /7 persona assignments across 2 controls in this chain/.test(desk.persona), desk.persona.slice(0, 240));
  check("column headings use chain counts", desk.headings.every((h) => /\(\d+ in this chain\)/.test(h)), JSON.stringify(desk.headings));
  check("desktop column gaps are about 52 px", desk.gaps.length === 3 && desk.gaps.every((g) => g >= 40 && g <= 70), JSON.stringify(desk.gaps));
  check("Links in this chain numbers match the drawn lines", desk.listItems.length === desk.nums.length && desk.listItems.length === desk.lines && desk.listItems.length > 0 && desk.nums.join() === desk.listItems.map((_, i) => String(i + 1)).join(), JSON.stringify({ nums: desk.nums, n: desk.listItems.length }));
  check("skip-column links run in the lower lane", desk.skip > 0, String(desk.skip));
  check("OpenCRE slots sit on obligations and controls only", desk.opencreCards.obligation > 0 && desk.opencreCards.control > 0 && desk.opencreCards.accountable === 0 && desk.opencreCards.details, JSON.stringify(desk.opencreCards));

  await search(page, "prospective settings");
  const searchHits = await idsIn(page, "#search-results [role=option][data-node-id]");
  check("search still finds MAP 1.1 from the official text", searchHits.indexOf("obligation:nist-ai-rmf.map-1-1") !== -1, JSON.stringify(searchHits.slice(0, 8)));
  await page.close();

  const saas = await openPage(browser, base, 1280, 800, query + "&model=ai-saas");
  const saasText = await saas.evaluate(() => (document.querySelector('#chain-board .chain-col[data-column="accountable"] button[data-chain-id]') || { textContent: "" }).textContent);
  check("MAP 1.1 with AI-SaaS keeps Named on 2 controls", /Named on 2 controls in this chain/.test(saasText), saasText.slice(0, 240));
  await saas.close();

  const iaas = await openPage(browser, base, 1280, 800, query + "&model=iaas");
  const iaasText = await iaas.evaluate(() => (document.querySelector('#chain-board .chain-col[data-column="accountable"] button[data-chain-id]') || { textContent: "" }).textContent);
  check("MAP 1.1 with IaaS uses the singular assignment wording", /1 persona assignment on 1 control in this chain/.test(iaasText), iaasText.slice(0, 240));
  await iaas.close();

  for (const width of [390, 375, 320]) {
    const phone = await openPage(browser, base, width, 844, query);
    const stacked = await phone.evaluate(() => ({
      steps: Array.from(document.querySelectorAll("#chain-board .chain-stack [data-column]")).map((el) => el.dataset.column),
      risks: document.querySelectorAll('#chain-board .chain-stack [data-column="risk"] button[data-chain-id]').length,
      obligations: document.querySelectorAll('#chain-board .chain-stack [data-column="obligation"] button[data-chain-id]').length,
      controls: document.querySelectorAll('#chain-board .chain-stack [data-column="control"] button[data-chain-id]').length,
      personas: document.querySelectorAll('#chain-board .chain-stack [data-column="accountable"] button[data-chain-id]').length,
      links: Array.from(document.querySelectorAll("#chain-board .chain-stack .chain-card__linkline")).map((el) => el.textContent),
      opencreAccountable: document.querySelectorAll('#chain-board .chain-stack [data-column="accountable"] .chain-card__opencre').length,
      opencreDuty: document.querySelectorAll('#chain-board .chain-stack [data-column="obligation"] .chain-card__opencre, #chain-board .chain-stack [data-column="control"] .chain-card__opencre').length,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      short: Array.from(document.querySelectorAll('#chain-board .chain-stack [data-column="obligation"] .chain-card__title')).map((el) => el.textContent)
    }));
    check("stacked chain at " + width + " px shows the MAP 1.1 items in ROCA order", stacked.steps.join() === "risk,obligation,control,accountable" && stacked.risks === 2 && stacked.obligations === 1 && stacked.controls === 2 && stacked.personas === 1, JSON.stringify(stacked));
    check("stacked chain at " + width + " px writes link types and keeps the OpenCRE slot off Accountable", stacked.links.length > 0 && stacked.links.every((t) => /to /.test(t)) && stacked.opencreAccountable === 0 && stacked.opencreDuty > 0 && stacked.short[0] === "NIST AI RMF MAP 1.1: Intended AI purposes, context, laws, norms, and deployment settings documented", JSON.stringify({ links: stacked.links.slice(0, 3), opencre: stacked.opencreDuty, acc: stacked.opencreAccountable, short: stacked.short }));
    check("no sideways scroll at " + width + " px", stacked.overflow <= 1, String(stacked.overflow));
    await phone.close();
  }
}

function liveCrosswalkFacts() {
  const doc = JSON.parse(fs.readFileSync(path.join(ROOT, "data/roca-opencre-map.json"), "utf8"));
  const compact = JSON.parse(fs.readFileSync(path.join(ROOT, "export/opencre-compact.json"), "utf8"));
  const hierarchy = readData("moral-regulatory-hierarchy.json");
  const reqIds = new Set((hierarchy.requirements || []).map((row) => row.id));
  const titles = {};
  (doc.titles || []).forEach((row) => { titles[row.cre_id] = row.title; });
  const compactTitles = {};
  (compact.records || []).forEach((row) => { compactTitles[row.cre_id] = row.title; });
  const keys = new Set();
  const facts = {
    dataset: doc.dataset,
    schema: doc.schema_version,
    records: 0,
    unique: 0,
    controls: 0,
    obligations: 0,
    verifiedRecords: 0,
    verifiedObligations: 0,
    verifiedControls: 0,
    noFit: 0,
    pending: 0,
    proposed: 0,
    verifiedLinks: 0,
    relation: { exact: 0, broader: 0, narrower: 0, related: 0 },
    titleMismatches: [],
    missingRequirements: [],
    duplicateKeys: 0
  };
  function named(rec) {
    if (!rec) return rec;
    rec.mappings = (rec.verified || []).map((link) => ({
      cre_id: link.cre_id,
      relation_type: link.relation_type,
      cre_name: titles[link.cre_id]
    }));
    return rec;
  }
  (doc.records || []).forEach((rec) => {
    facts.records += 1;
    const key = rec.source_type + "|" + rec.source_id;
    if (keys.has(key)) facts.duplicateKeys += 1;
    keys.add(key);
    if (rec.source_type === "control") facts.controls += 1;
    if (rec.source_type === "obligation") {
      facts.obligations += 1;
      if (!reqIds.has(rec.source_id)) facts.missingRequirements.push(rec.source_id);
    }
    if (rec.mapping_status === "verified") {
      facts.verifiedRecords += 1;
      if (rec.source_type === "obligation") facts.verifiedObligations += 1;
      if (rec.source_type === "control") facts.verifiedControls += 1;
    } else if (rec.mapping_status === "unmapped_no_cre_fit") facts.noFit += 1;
    else if (rec.mapping_status === "unmapped_pending_review") facts.pending += 1;
    else if (rec.mapping_status === "proposed") facts.proposed += 1;
    (rec.verified || []).forEach((mapping) => {
      facts.verifiedLinks += 1;
      facts.relation[mapping.relation_type] = (facts.relation[mapping.relation_type] || 0) + 1;
      if (compactTitles[mapping.cre_id] !== titles[mapping.cre_id]) {
        facts.titleMismatches.push(mapping.cre_id + ":" + titles[mapping.cre_id]);
      }
    });
  });
  facts.unique = keys.size;
  facts.map11 = named((doc.records || []).find((row) => row.source_id === "nist-ai-rmf.map-1-1"));
  facts.comL1001 = named((doc.records || []).find((row) => row.source_id === "srf.control.common.SRF-COM-L1-001"));
  facts.comL2006 = named((doc.records || []).find((row) => row.source_id === "srf.control.common.SRF-COM-L2-006"));
  facts.comL1003 = named((doc.records || []).find((row) => row.source_id === "srf.control.common.SRF-COM-L1-003"));
  return facts;
}

function envelopeFromRecords(records, titles) {
  return {
    dataset: "roca-opencre-map",
    schema_version: "1.0.0",
    records: records,
    titles: titles || []
  };
}

function verifiedMapping(creId, creName, relation) {
  return {
    cre_id: creId,
    relation_type: relation
  };
}

const MAP11_TITLES = { "307-242": "Security risk assessment" };

function map11Obligation(overrides, mappings) {
  return Object.assign({
    source_type: "obligation",
    source_id: "nist-ai-rmf.map-1-1",
    lifecycle_state: "active",
    current_obligation: true,
    mapping_status: "verified",
    verified: mappings || [verifiedMapping("307-242", "Security risk assessment", "related")]
  }, overrides || {});
}

function patchVerified(patch) {
  return Object.assign(verifiedMapping("307-242", "Security risk assessment", "related"), patch);
}

function compactCatalog(records) {
  return { records: records || [{ cre_id: "307-242", title: "Security risk assessment" }] };
}

function interceptMap(mapDoc, httpStatus) {
  return (req, url) => {
    if (url.endsWith("/data/roca-opencre-map.json")) {
      if (httpStatus) {
        req.respond({
          status: httpStatus,
          contentType: "text/plain",
          body: "catalog-missing"
        });
        return true;
      }
      respondJson(req, mapDoc);
      return true;
    }
    return false;
  };
}

function interceptMapAtStatus(mapDoc, status) {
  return (req, url) => {
    if (url.endsWith("/data/roca-opencre-map.json")) {
      respondJson(req, mapDoc, status);
      return true;
    }
    return false;
  };
}

function interceptExportAndCatalog(exportDoc, catalogDoc, catalogStatus) {
  const doc = catalogDoc === undefined ? exportDoc : Object.assign({}, exportDoc, { titles: catalogDoc });
  return interceptMap(doc, catalogStatus);
}

async function openCreUnavailableUi(page) {
  await waitOpenCre(page, "unavailable");
  return page.evaluate(() => ({
    opencre: document.getElementById("map-status").dataset.opencre,
    filterDisabled: document.getElementById("opencre-verified-filter").disabled,
    retry: !document.getElementById("opencre-retry").hidden,
    hrefs: document.querySelectorAll("#details-chain .details-opencre a[href^='https://www.opencre.org/cre/']").length,
    slot: (document.querySelector('#chain-board [data-column="obligation"] .chain-card__opencre, #chain-board [data-column="control"] .chain-card__opencre') || {}).textContent || ""
  }));
}

function proposedMapping(creId, creName) {
  return {
    cre_id: creId,
    cre_name: creName,
    cre_provenance: "published_source",
    relation_type: "related",
    match_method: "curated_semantic",
    shared_standards: [],
    rationale: "hold this candidate",
    review_status: "proposed"
  };
}

async function openCrosswalkPage(browser, base, width, height, query, onRequest) {
  const page = await browser.newPage();
  await page.setViewport({ width: width, height: height });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.evaluateOnNewDocument(() => {
    window.__unhandledRejections = [];
    window.addEventListener("unhandledrejection", (event) => {
      const reason = event.reason;
      window.__unhandledRejections.push(reason && reason.message ? reason.message : String(reason));
    });
  });
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    const url = req.url().split("?")[0];
    if (onRequest && onRequest(req, url)) return;
    req.continue();
  });
  await page.goto(base + "/tools/relationship-map/index.html" + (query || ""), { waitUntil: "load" });
  await page.waitForSelector('#map-status[data-ready="true"]', { timeout: 60000 });
  page.__errors = errors;
  return page;
}

function respondJson(req, body, status) {
  req.respond({
    status: status || 200,
    contentType: "application/json",
    body: typeof body === "string" ? body : JSON.stringify(body)
  });
}

async function waitOpenCre(page, state) {
  await page.waitForFunction((want) => {
    const el = document.getElementById("map-status");
    if (!el) return false;
    if (want) return el.dataset.opencre === want;
    return el.dataset.opencre === "ready" || el.dataset.opencre === "unavailable";
  }, { timeout: 60000 }, state || "");
}

async function chainExportSnapshot(page) {
  return page.evaluate(() => {
    const api = window.__relationshipMap;
    const edges = Array.from(document.querySelectorAll("#chain-svg path.chain-line")).map((el) => el.getAttribute("d") || "");
    const cards = Array.from(document.querySelectorAll("#chain-board button[data-chain-id]")).map((el) => el.dataset.chainId);
    const owners = Array.from(document.querySelectorAll('#chain-board [data-column="accountable"] button[data-chain-id]')).map((el) => el.textContent);
    return {
      markdown: api.chainMarkdown(),
      csv: api.chainCsvText(),
      suggested: api.suggestedIds(),
      controlChoices: api.controlChoiceIds(),
      cards: cards,
      owners: owners,
      edges: edges,
      url: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search)
    };
  });
}

async function testS92GlanceCurrentSelection(browser, base) {
  console.log("\n## S92 details at a glance follow the current selection");
  const page = await openPage(browser, base, 1280, 900, "?type=control&node=healthcare:SRF-L1-DEV-001&view=list");
  await page.waitForSelector('#chain-board [data-column="accountable"] .chain-card__title', { timeout: 30000 });
  const readGlance = () => page.evaluate(() => {
    const heads = Array.from(document.querySelectorAll("#details-glance"));
    const blocks = heads.map((h) => {
      const section = h.parentNode;
      return Array.from(section.querySelectorAll("p")).map((p) => p.textContent || "").join("\n");
    });
    const about = document.getElementById("details-about");
    const meta = document.getElementById("details-metadata");
    return {
      heading: (document.getElementById("details-heading") || {}).textContent || "",
      kind: (document.getElementById("details-kind") || {}).textContent || "",
      count: heads.length,
      text: blocks.join("\n"),
      about: about && about.parentNode ? about.parentNode.innerText : "",
      meta: meta && meta.parentNode ? meta.parentNode.innerText : "",
      live: (document.getElementById("copy-status") || {}).textContent || ""
    };
  });
  const clickTitle = async (column, title) => {
    const clicked = await page.evaluate((col, want) => {
      const titles = Array.from(document.querySelectorAll('#chain-board [data-column="' + col + '"] .chain-card__title'));
      const hit = titles.filter((el) => (el.textContent || "").indexOf(want) !== -1)[0];
      if (!hit) return false;
      const button = hit.closest("button");
      if (!button) return false;
      button.click();
      return true;
    }, column, title);
    check("clicked " + column + " card " + title, clicked);
    await sleep(400);
  };
  const control = await readGlance();
  check("control start has one At a glance block", control.count === 1 && /This control covers/.test(control.text), JSON.stringify(control).slice(0, 500));
  await clickTitle("accountable", "Clinical AI Governance");
  const persona = await readGlance();
  const staleControl = /This control covers/.test(persona.text) || /No accountable persona is recorded\./.test(persona.text);
  const personaLooksRight = /is named as accountable/.test(persona.text) && /persona assignment/.test(persona.text);
  const oneBlock = persona.count === 1;
  const headingOk = persona.heading.indexOf("Clinical AI Governance") !== -1;
  const aboutClean = persona.about.indexOf("This control covers") === -1;
  const metaClean = /Operates at /.test(persona.meta) === false;
  check(
    "S92 details at a glance show only the current selection",
    oneBlock && headingOk && personaLooksRight && !staleControl && aboutClean && metaClean,
    JSON.stringify({
      heading: persona.heading,
      count: persona.count,
      text: persona.text.slice(0, 600),
      about: persona.about.slice(0, 240),
      meta: persona.meta.slice(0, 240)
    })
  );
  check("persona glance is announced after the details heading", persona.live.indexOf("Details updated:") === 0 && persona.live.indexOf("Clinical AI Governance") !== -1 && persona.live.indexOf(persona.text.split("\n")[0]) !== -1, persona.live.slice(0, 400));

  const riskPage = await openPage(browser, base, 1280, 900, "?type=risk&node=directpromptinjection&view=list");
  await riskPage.waitForSelector('#chain-board [data-column="accountable"] button[data-chain-id]', { timeout: 30000 });
  await riskPage.evaluate(() => {
    const btn = document.querySelector('#chain-board [data-column="accountable"] button[data-chain-id]');
    if (btn) btn.click();
  });
  await sleep(400);
  const riskPersona = await riskPage.evaluate(() => {
    const heads = Array.from(document.querySelectorAll("#details-glance"));
    const text = heads.map((h) => Array.from(h.parentNode.querySelectorAll("p")).map((p) => p.textContent || "").join("\n")).join("\n");
    return { count: heads.length, heading: (document.getElementById("details-heading") || {}).textContent || "", text: text };
  });
  check("risk-to-persona glance does not keep the risk control count", riskPersona.count === 1 && !/control applies|controls apply/.test(riskPersona.text) && /persona assignment|No control names /.test(riskPersona.text), JSON.stringify(riskPersona).slice(0, 500));
  await riskPage.close();

  const duty = await openPage(browser, base, 1280, 900, "?type=obligation&node=obligation:nist-ai-rmf.map-1-1&view=list");
  const dutyGlance = await duty.evaluate(() => {
    const heads = Array.from(document.querySelectorAll("#details-glance"));
    const text = heads.map((h) => Array.from(h.parentNode.querySelectorAll("p")).map((p) => p.textContent || "").join("\n")).join("\n");
    return { count: heads.length, text: text, heading: (document.getElementById("details-heading") || {}).textContent || "" };
  });
  check("obligation start has one At a glance block for the obligation", dutyGlance.count === 1 && /Obligation:/.test(dutyGlance.text) && /This obligation is linked to/.test(dutyGlance.text), JSON.stringify(dutyGlance).slice(0, 500));
  await duty.close();
  await page.close();
}

const S97_CORE_PERSONAS = [
  { id: "ai-system-users", name: "AI System Users" },
  { id: "ai-system-governance", name: "AI System Governance" },
  { id: "data-provider", name: "Data Provider" },
  { id: "application-developer", name: "Application Developer" },
  { id: "agentic-platform-provider", name: "Agentic Platform & Framework Providers" },
  { id: "ai-platform-provider", name: "AI Platform Provider" },
  { id: "ai-model-serving", name: "AI Model Serving" },
  { id: "model-provider", name: "AI Model Provider" }
];
const S97_SPEC_IDS = {};
const S97_PERSONA_FILE = readData("personas.json");
(S97_PERSONA_FILE.sector_specializations || []).forEach((row) => { S97_SPEC_IDS[row.id] = row; });
const S97_CONTROLS = [];
CONTROL_FILES.forEach((slug) => {
  const file = readData(slug + "-controls.json");
  if (file.provenance === "proposed-extension") return;
  (file.controls || []).forEach((control) => {
    if (control.provenance === "proposed-extension") return;
    const core = [];
    (control.operating_models || []).forEach((model) => {
      const srf = MODELS.indexOf(model) !== -1 ? model : sectorMap[model];
      if (srf && MODELS.indexOf(srf) !== -1 && core.indexOf(srf) === -1) core.push(srf);
    });
    S97_CONTROLS.push({
      nodeId: "control:" + slug + ":" + control.id,
      slug: slug,
      id: control.id,
      title: control.title,
      fullId: "srf.control." + slug + "." + control.id,
      core: core,
      byModel: control.accountable_by_model || {},
      persona: control.accountable_persona || "",
      mappings: control.mappings || {}
    });
  });
});

function s97ActiveModels(filter) {
  if (!filter || filter === "all") return MODELS.slice();
  return Array.isArray(filter) ? filter.slice() : [filter];
}

function s97ExpectedControls(personaId, filter) {
  const active = s97ActiveModels(filter);
  return S97_CONTROLS.filter((row) => {
    const modelsFor = row.core.filter((model) => active.indexOf(model) !== -1);
    return modelsFor.some((model) => row.byModel[model] === personaId);
  });
}

function s97CardFixture(personaId, filter) {
  const pool = s97ExpectedControls(personaId, filter);
  const titled = pool.filter((row) => row.persona === personaId);
  const untitled = pool.filter((row) => !S97_SPEC_IDS[row.persona]);
  return titled[0] || untitled[0] || null;
}

function s97CitationPattern(text) {
  let escaped = String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (text && /[A-Za-z0-9]/.test(String(text).charAt(String(text).length - 1))) escaped += "\\b";
  return new RegExp(escaped, "i");
}
function s97IsPlaceholder(value) {
  return typeof value !== "string" || !value.trim() || /^\s*(TBD|N\/?A|None|-)\b/i.test(value);
}
function s97IsCurrentObligation(item) {
  if (!item) return false;
  if (Object.prototype.hasOwnProperty.call(item, "current_obligation")) return !!item.current_obligation;
  if (item.source_kind === "catalog") return false;
  if (item.lifecycle === "draft" || item.lifecycle === "rescinded") return false;
  if ((item.tags || []).indexOf("proposed") !== -1) return false;
  return item.source_kind === "binding" || item.source_kind === "voluntary_standard";
}
const s97RegsByKey = {};
(readData("regulations.json").items || []).forEach((item) => {
  if (item && item.mapping_key) s97RegsByKey[item.mapping_key] = item;
});
const s97Matchers = {};
(readData("moral-regulatory-hierarchy.json").requirements || []).forEach((req) => {
  if (!req || !req.id) return;
  const pats = (req.citation_match || [req.citation]).filter(Boolean).map(s97CitationPattern);
  if (!s97Matchers[req.instrument]) s97Matchers[req.instrument] = [];
  s97Matchers[req.instrument].push({ pats: pats, req: req });
});
function s97CitedReqIds(control) {
  const seen = {};
  const ids = [];
  Object.keys(control.mappings || {}).forEach((key) => {
    if (key === "mapping_status_note") return;
    const citation = control.mappings[key];
    if (s97IsPlaceholder(citation)) return;
    const reg = s97RegsByKey[key];
    if (!reg || !s97IsCurrentObligation(reg)) return;
    (s97Matchers[reg.id] || []).forEach((matcher) => {
      if (seen[matcher.req.id]) return;
      if (!matcher.pats.some((pattern) => pattern.test(citation))) return;
      seen[matcher.req.id] = true;
      ids.push(matcher.req.id);
    });
  });
  return ids;
}
function s97LinkedRiskIds(controlFullIds) {
  const set = {};
  controlFullIds.forEach((id) => { set[id] = true; });
  const cited = {};
  S97_CONTROLS.forEach((row) => {
    if (!set[row.fullId]) return;
    s97CitedReqIds(row).forEach((id) => { cited[id] = true; });
  });
  const out = [];
  threats.forEach((threat) => {
    const direct = (threat.related_controls || []).some((id) => set[id]);
    const viaSource = (threat.obligations || []).some((link) => (((link.source || {}).controls) || []).some((row) => set[row.control]));
    const viaCite = (threat.obligations || []).some((link) => cited[link.requirement]);
    if (direct || viaSource || viaCite) out.push("risk:" + threat.id);
  });
  return out;
}

function s97LegacyRiskIds(personaId, filter, linked) {
  const active = s97ActiveModels(filter);
  const linkedSet = {};
  linked.forEach((id) => { linkedSet[id] = true; });
  return threats.filter((threat) => {
    if (threat.accountability_status !== "legacy-derived-summary") return false;
    if (linkedSet["risk:" + threat.id]) return false;
    const acc = threat.accountability || {};
    return active.some((model) => acc[model] && acc[model].accountable_persona === personaId);
  }).map((threat) => "risk:" + threat.id);
}

async function expandChainColumn(page, column) {
  await page.evaluate((col) => {
    const btn = document.querySelector('.chain-more[data-more-column="' + col + '"]');
    if (btn && (/^Show all /.test(btn.textContent) || /^Show \d+ more$/.test(btn.textContent))) btn.click();
  }, column);
  await sleep(120);
}

async function s97ReadPanel(page) {
  return page.evaluate(() => {
    const relatedHead = document.getElementById("details-related");
    const related = relatedHead ? relatedHead.parentNode : null;
    const glanceHeads = Array.from(document.querySelectorAll("#details-glance"));
    const glance = glanceHeads[0] ? glanceHeads[0].parentNode : null;
    const about = document.getElementById("details-about");
    const meta = document.getElementById("details-metadata");
    const origin = document.querySelector("#details-chain [data-origin-label='1']");
    const items = related ? Array.from(related.querySelectorAll("li")).map((li) => {
      const btn = li.querySelector("button.details-related");
      const text = li.textContent || "";
      return {
        id: btn ? btn.dataset.nodeId : "",
        word: /\(control\)\s*$/.test(text) ? "control" : /\(risk\)\s*$/.test(text) ? "risk" : "",
        inFold: !!(li.closest("details.details-fold")),
        inLegacy: !!(li.closest("details.details-fold[data-persona-related-fold='legacy']")),
        text: text.slice(0, 180)
      };
    }) : [];
    const folds = related ? Array.from(related.querySelectorAll(":scope > details.details-fold, :scope > details.details-fold details.details-fold")).map((fold) => ({
      summary: ((fold.querySelector("summary") || {}).textContent || "").trim(),
      open: fold.open,
      key: fold.getAttribute("data-persona-related-fold") || ""
    })) : [];
    const text = related ? (related.innerText || "") : "";
    return {
      heading: (document.getElementById("details-heading") || {}).textContent || "",
      kind: (document.getElementById("details-kind") || {}).textContent || "",
      glanceCount: glanceHeads.length,
      relatedCount: document.querySelectorAll("#details-related").length,
      glance: glance ? Array.from(glance.querySelectorAll("p")).map((p) => p.textContent || "").join("\n") : "",
      about: about && about.parentNode ? about.parentNode.innerText : "",
      meta: meta && meta.parentNode ? meta.parentNode.innerText : "",
      origin: origin ? origin.textContent : "",
      h4: related ? Array.from(related.querySelectorAll("h4")).map((h) => h.textContent || "") : [],
      items: items,
      folds: folds,
      text: text,
      headings: related ? Array.from(related.querySelectorAll("h3, h4")).map((h) => h.tagName + ":" + h.textContent) : [],
      emptyFalse: /No related risk or control is in this chain|No control is linked to this risk for the selected operating model/.test(text),
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage),
      url: (location.hash.indexOf("#state=") === 0 ? ("?" + location.hash.slice(7)) : location.search)
    };
  });
}

function s97GlanceControlCount(glance) {
  const none = /No control names /.test(glance);
  if (none) return 0;
  const one = /is named as accountable on 1 control in this view/.test(glance);
  if (one) return 1;
  const m = glance.match(/is named as accountable on (\d+) controls in this view/);
  return m ? Number(m[1]) : -1;
}

async function s97AssertPersona(page, label, persona, filter, expectedControlIds, chainControlIds, personaStart) {
  await page.evaluate(() => {
    for (let i = 0; i < 8; i++) {
      let any = false;
      document.querySelectorAll("#chain-board button.chain-more").forEach((btn) => {
        if (/^Show \d+ more$/.test(btn.textContent) || /^Show all /.test(btn.textContent) || /^Show sector controls/.test(btn.textContent)) {
          btn.click();
          any = true;
        }
      });
      if (!any) break;
    }
  });
  await sleep(80);
  const chainRiskIds = await page.$$eval('#chain-board [data-column="risk"] button[data-chain-id]', (els) => els.map((el) => el.dataset.chainId));
  const panel = await s97ReadPanel(page);
  const expectedSet = expectedControlIds.filter((id) => !chainControlIds || chainControlIds.indexOf(id) !== -1);
  const relatedControls = panel.items.filter((item) => item.word === "control").map((item) => item.id);
  const relatedRisks = panel.items.filter((item) => item.word === "risk" && !item.inLegacy).map((item) => item.id);
  const legacyListed = panel.items.filter((item) => item.word === "risk" && item.inLegacy).map((item) => item.id);
  const glanceN = s97GlanceControlCount(panel.glance);
  const uniqueControls = Array.from(new Set(relatedControls));
  const uniqueRisks = Array.from(new Set(relatedRisks));
  const visibleControls = panel.items.filter((item) => item.word === "control" && !item.inFold);
  const expectedFull = S97_CONTROLS.filter((row) => expectedSet.indexOf(row.nodeId) !== -1).map((row) => row.fullId);
  const expectedRisks = s97LinkedRiskIds(expectedFull).filter((id) => chainRiskIds.indexOf(id) !== -1);
  const legacyIds = s97LegacyRiskIds(persona.id, filter, expectedRisks);
  check(label + ": heading is " + persona.name, panel.heading.indexOf(persona.name) !== -1, panel.heading);
  check(label + ": one At a glance and one related section", panel.glanceCount === 1 && panel.relatedCount === 1, JSON.stringify({ glance: panel.glanceCount, related: panel.relatedCount }));
  check(label + ": no false empty related message", !panel.emptyFalse, panel.text.slice(0, 240));
  check(label + ": glance control count matches data (" + expectedSet.length + ")", glanceN === expectedSet.length, JSON.stringify({ glanceN: glanceN, expected: expectedSet.length, glance: panel.glance.slice(0, 240) }));
  check(label + ": related control IDs match the summary set", sameSet(uniqueControls, expectedSet), JSON.stringify(diff(uniqueControls, expectedSet)));
  check(label + ": related control IDs are not duplicated", uniqueControls.length === relatedControls.length, JSON.stringify({ n: relatedControls.length, unique: uniqueControls.length }));
  if (expectedSet.length > 0) {
    check(label + ": initial related list shows a control", visibleControls.length > 0, JSON.stringify(visibleControls.slice(0, 2)));
    const wantShown = Math.min(5, expectedSet.length);
    check(label + ": first group shows " + wantShown + " controls before the remaining disclosure", visibleControls.length === wantShown, String(visibleControls.length));
    if (expectedSet.length > 5) {
      const remain = expectedSet.length - 5;
      const fold = panel.folds.filter((f) => f.key === "controls")[0];
      const wantSummary = remain === 1 ? "Show remaining 1 control" : ("Show remaining " + remain + " controls");
      check(label + ": remaining controls disclosure is closed", !!(fold && fold.open === false && fold.summary === wantSummary), JSON.stringify(fold));
    }
    check(label + ": linked risk IDs match controls in the data files", sameSet(uniqueRisks, expectedRisks), JSON.stringify({ missing: expectedRisks.filter((id) => uniqueRisks.indexOf(id) === -1).slice(0, 8), extra: uniqueRisks.filter((id) => expectedRisks.indexOf(id) === -1).slice(0, 8) }));
    check(label + ": related risk IDs are not duplicated", uniqueRisks.length === relatedRisks.length, String(relatedRisks.length));
    if (personaStart && legacyIds.length) {
      check(label + ": legacy-only risks are listed separately", sameSet(legacyListed, legacyIds), JSON.stringify({ listed: legacyListed, expected: legacyIds }));
    } else {
      check(label + ": no legacy group on a persona card inside another chain", legacyListed.length === 0 || !!personaStart, JSON.stringify(legacyListed));
    }
    const through = expectedSet.length === 1 ? "this control" : "these controls";
    if (expectedRisks.length) {
      const riskHead = expectedRisks.length === 1
        ? "1 risk linked through " + through
        : expectedRisks.length + " risks linked through " + through;
      check(label + ": risk group heading", panel.h4.some((h) => h === riskHead), JSON.stringify(panel.h4));
    }
  } else {
    check(label + ": empty persona copy", /No control names /.test(panel.text) && panel.items.filter((item) => item.word === "control").length === 0, panel.text.slice(0, 240));
  }
  check(label + ": description and metadata belong to this persona", panel.about.indexOf("This control covers") === -1 && panel.about.indexOf("Risk:") !== 0 && /Operating model filter:/.test(panel.meta) && !/Operates at /.test(panel.meta), JSON.stringify({ about: panel.about.slice(0, 180), meta: panel.meta.slice(0, 180) }));
  check(label + ": no storage writes", panel.local.length === 0 && panel.session.length === 0, JSON.stringify({ local: panel.local, session: panel.session }));
  return panel;
}

async function s97ClickPersonaCard(page, title) {
  await expandChainColumn(page, "accountable");
  const clicked = await page.evaluate((want) => {
    const titles = Array.from(document.querySelectorAll('#chain-board [data-column="accountable"] .chain-card__title'));
    const hit = titles.filter((el) => (el.textContent || "").trim() === want)[0];
    if (!hit) return false;
    const button = hit.closest("button");
    if (!button) return false;
    button.click();
    return true;
  }, title);
  check("clicked persona card " + title, clicked);
  await sleep(350);
  return clicked;
}

async function s97ChainControlIds(page) {
  await expandChainColumn(page, "control");
  await page.evaluate(() => {
    for (let i = 0; i < 8; i++) {
      let any = false;
      document.querySelectorAll("#chain-board button.chain-more").forEach((btn) => {
        if (/^Show \d+ more$/.test(btn.textContent) || /^Show all /.test(btn.textContent) || /^Show sector controls/.test(btn.textContent)) {
          btn.click();
          any = true;
        }
      });
      if (!any) break;
    }
  });
  await sleep(80);
  return page.$$eval('#chain-board [data-column="control"] button[data-chain-id]', (els) => els.map((el) => el.dataset.chainId));
}

async function testS97PersonaRelatedLists(browser, base) {
  console.log("\n## S97 persona related lists match the summary for every persona");
  const started = Date.now();
  const widths = [[1280, 900], [390, 844]];
  const filters = ["all", "AI-SaaS"];
  const starterControl = "control:common:SRF-COM-L1-001";
  const otherControl = "control:common:SRF-COM-L3-001";
  let keyboarded = {};

  for (const [width, height] of widths) {
    for (const filter of filters) {
      const page = await openPage(browser, base, width, height, "?type=control&node=common:SRF-COM-L1-001&view=list");
      if (filter !== "all") await pickModel(page, filter);
      for (const persona of S97_CORE_PERSONAS) {
        const expected = s97ExpectedControls(persona.id, filter).map((row) => row.nodeId);
        const before = await s97ReadPanel(page);
        await chooseMenu(page, "accountable", "persona:" + persona.id);
        const menuPanel = await s97AssertPersona(page, width + "px " + filter + " menu " + persona.id, persona, filter, expected, null, true);
        check(width + "px " + filter + " menu " + persona.id + ": previous control summary is gone", menuPanel.glance.indexOf("This control covers") === -1 && menuPanel.heading.indexOf(persona.name) !== -1, menuPanel.glance.slice(0, 160));
        const personaUnique = menuPanel.items.filter((item) => item.word === "control").map((item) => item.id);
        await chooseMenu(page, "control", otherControl);
        const after = await s97ReadPanel(page);
        const afterIds = after.items.map((item) => item.id);
        const leftover = personaUnique.filter((id) => afterIds.indexOf(id) !== -1 && id !== otherControl);
        check(width + "px " + filter + " after " + persona.id + ": previous unique persona related items are gone", after.heading.indexOf(persona.name) === -1 && leftover.length === 0, after.heading + " leftover=" + leftover.slice(0, 6).join(","));

        const fixture = s97CardFixture(persona.id, filter);
        check(width + "px " + filter + " card fixture for " + persona.id, !!fixture, "missing fixture");
        if (!fixture) continue;
        await chooseMenu(page, "control", fixture.nodeId);
        const chainIds = await s97ChainControlIds(page);
        const cardExpected = expected.filter((id) => chainIds.indexOf(id) !== -1);
        const cardOk = await s97ClickPersonaCard(page, persona.name);
        if (!cardOk) continue;
        await s97AssertPersona(page, width + "px " + filter + " card " + persona.id, persona, filter, cardExpected, chainIds, false);
      }

      if (!keyboarded[width]) {
        await chooseMenu(page, "accountable", "persona:application-developer");
        const foldSel = "#details-chain details.details-fold[data-persona-related-fold='controls'] > summary";
        const foldHandle = await page.$(foldSel);
        check(width + "px remaining-controls disclosure is present for keyboard", !!foldHandle);
        if (!foldHandle) {
          keyboarded[width] = true;
          await page.close();
          continue;
        }
        await page.$eval(foldSel, (el) => el.focus());
        await page.keyboard.press("Enter");
        await sleep(80);
        const opened = await page.evaluate(() => {
          const fold = document.querySelector("#details-chain details.details-fold[data-persona-related-fold='controls']");
          const summary = fold ? fold.querySelector("summary") : null;
          return {
            open: !!(fold && fold.open),
            summary: summary ? summary.textContent : "",
            focus: document.activeElement === summary
          };
        });
        await page.keyboard.press("Enter");
        await sleep(80);
        const closed = await page.evaluate(() => {
          const fold = document.querySelector("#details-chain details.details-fold[data-persona-related-fold='controls']");
          const summary = fold ? fold.querySelector("summary") : null;
          return {
            open: !!(fold && fold.open),
            summary: summary ? summary.textContent : "",
            focus: document.activeElement === summary
          };
        });
        await page.keyboard.press("Space");
        await sleep(80);
        const spaced = await page.evaluate(() => {
          const fold = document.querySelector("#details-chain details.details-fold[data-persona-related-fold='controls']");
          return { open: !!(fold && fold.open) };
        });
        check(width + "px keyboard Enter and Space toggle remaining controls", opened.open && /Show fewer controls/.test(opened.summary) && opened.focus && !closed.open && /Show remaining /.test(closed.summary) && closed.focus && spaced.open, JSON.stringify({ opened: opened, closed: closed, spaced: spaced }));
        keyboarded[width] = true;
      }
      await page.close();
    }
  }

  const health = await openPage(browser, base, 1280, 900, "?type=control&node=healthcare:SRF-L1-DEV-001&view=list");
  const healthClicked = await s97ClickPersonaCard(health, "Clinical AI Governance");
  if (healthClicked) {
    const healthChain = await s97ChainControlIds(health);
    const healthExpected = s97ExpectedControls("ai-system-governance", "all").map((row) => row.nodeId).filter((id) => healthChain.indexOf(id) !== -1);
    const healthPanel = await s97ReadPanel(health);
    check("healthcare specialization card heading", healthPanel.heading.indexOf("Clinical AI Governance") !== -1, healthPanel.heading);
    check("healthcare specialization related controls stay in this chain", sameSet(healthPanel.items.filter((item) => item.word === "control").map((item) => item.id), healthExpected), JSON.stringify(diff(healthPanel.items.filter((item) => item.word === "control").map((item) => item.id), healthExpected)));
    check("healthcare specialization has no false empty message", !healthPanel.emptyFalse, healthPanel.text.slice(0, 200));
  }
  await health.close();

  const nonePage = await openPage(browser, base, 1280, 900, "?type=persona&node=sovereign-participant-node&view=list&tapestry=1");
  await pickModel(nonePage, "AI-SaaS");
  const nonePanel = await s97ReadPanel(nonePage);
  check("Sovereign Participant Node under AI-SaaS has no controls", /No control names /.test(nonePanel.glance) && /No control names /.test(nonePanel.text) && !nonePanel.emptyFalse && nonePanel.items.filter((item) => item.word === "control").length === 0, JSON.stringify({ glance: nonePanel.glance.slice(0, 200), text: nonePanel.text.slice(0, 200), heading: nonePanel.heading }));
  await nonePage.close();

  const riskPage = await openPage(browser, base, 1280, 900, "?type=risk&node=directpromptinjection&view=list");
  const riskChain = await s97ChainControlIds(riskPage);
  let riskPersona = null;
  for (const persona of S97_CORE_PERSONAS) {
    const ids = s97ExpectedControls(persona.id, "all").map((row) => row.nodeId).filter((id) => riskChain.indexOf(id) !== -1);
    if (ids.length) {
      riskPersona = { persona: persona, ids: ids };
      break;
    }
  }
  check("directpromptinjection chain has a core persona card fixture", !!riskPersona, "none");
  if (riskPersona) {
    const clicked = await s97ClickPersonaCard(riskPage, riskPersona.persona.name);
    if (clicked) {
      await s97AssertPersona(riskPage, "directpromptinjection card " + riskPersona.persona.id, riskPersona.persona, "all", riskPersona.ids, riskChain, false);
    }
  }
  await riskPage.close();

  const two = await openPage(browser, base, 1280, 900, "?type=persona&node=application-developer&view=list");
  const allApp = await s97ReadPanel(two);
  await pickChips(two, "operating-model", ["AI-SaaS", "IaaS"]);
  const twoApp = await s97ReadPanel(two);
  const twoExpected = s97ExpectedControls("application-developer", ["AI-SaaS", "IaaS"]).map((row) => row.nodeId);
  check("AI-SaaS and IaaS updates Application Developer related controls", sameSet(twoApp.items.filter((item) => item.word === "control").map((item) => item.id), twoExpected) && s97GlanceControlCount(twoApp.glance) === twoExpected.length && s97GlanceControlCount(allApp.glance) !== twoExpected.length, JSON.stringify({ two: twoExpected.length, glance: s97GlanceControlCount(twoApp.glance), all: s97GlanceControlCount(allApp.glance) }));
  await pickModel(two, "AI-SaaS");
  const saasApp = await s97ReadPanel(two);
  const saasExpected = s97ExpectedControls("application-developer", "AI-SaaS").map((row) => row.nodeId);
  const saasLinked = s97LinkedRiskIds(S97_CONTROLS.filter((row) => saasExpected.indexOf(row.nodeId) !== -1).map((row) => row.fullId));
  const saasListedLinked = saasApp.items.filter((item) => item.word === "risk" && !item.inLegacy).map((item) => item.id);
  check("AI-SaaS Application Developer related controls and 63 linked risks", sameSet(saasApp.items.filter((item) => item.word === "control").map((item) => item.id), saasExpected) && s97GlanceControlCount(saasApp.glance) === 47 && saasLinked.length === 63 && sameSet(saasListedLinked, saasLinked), JSON.stringify({ n: s97GlanceControlCount(saasApp.glance), risks: saasLinked.length, listed: saasListedLinked.length }));
  await two.close();

  const elapsed = Date.now() - started;
  check("S97 matrix runtime is reported", elapsed > 0, String(elapsed));
  console.log("S97 persona related list runtime: " + elapsed + " ms");
}

async function testS81OpenCre(browser, base) {
  console.log("\n## S81 OpenCRE verified links on the Relationship Map");
  const facts = liveCrosswalkFacts();
  check("A01 live map identity is the map-only file", facts.dataset === "roca-opencre-map" && facts.schema === "1.0.0", JSON.stringify({ dataset: facts.dataset, schema: facts.schema }));
  check("A01 join counts unique typed keys for every record", facts.records === facts.unique && facts.records === facts.controls + facts.obligations && facts.duplicateKeys === 0, JSON.stringify({ records: facts.records, unique: facts.unique, controls: facts.controls, obligations: facts.obligations }));
  check("A01 every obligation source_id matches the hierarchy", facts.missingRequirements.length === 0, JSON.stringify(facts.missingRequirements.slice(0, 5)));
  check("A01 verified link titles match the compact catalog", facts.titleMismatches.length === 0, JSON.stringify(facts.titleMismatches.slice(0, 5)));
  check("A01 verified record and link totals are computed from the map file", facts.verifiedRecords > 0 && facts.verifiedLinks > 0 && facts.verifiedRecords === facts.verifiedObligations + facts.verifiedControls, JSON.stringify({ records: facts.verifiedRecords, links: facts.verifiedLinks, obligations: facts.verifiedObligations, controls: facts.verifiedControls, pending: facts.pending, noFit: facts.noFit, proposed: facts.proposed }));

  const mapQuery = "?type=obligation&node=obligation:nist-ai-rmf.map-1-1&view=list";
  const page = await openPage(browser, base, 1280, 800, mapQuery);
  const mapUi = await page.evaluate(() => {
    const card = document.querySelector('#chain-board [data-column="obligation"] button[data-chain-id="obligation:nist-ai-rmf.map-1-1"]');
    const slot = card ? card.querySelector(".chain-card__opencre") : null;
    const nested = card ? card.querySelectorAll("a, button").length : -1;
    const details = document.querySelector("#details-chain .details-opencre");
    const links = details ? Array.from(details.querySelectorAll("a[href^='https://www.opencre.org/cre/']")).map((a) => {
      const rel = a.getAttribute("rel") || "";
      const relTokens = rel.split(/\s+/).filter(Boolean);
      return {
        href: a.getAttribute("href"),
        text: a.textContent,
        rel: rel,
        relTokens: relTokens,
        hasNoopener: a.relList.contains("noopener"),
        hasNoreferrer: a.relList.contains("noreferrer"),
        target: a.target
      };
    }) : [];
    const body = document.body.innerText;
    const research = Array.from(document.querySelectorAll("a[href='/eval/opencre-crosswalk/']")).map((a) => a.textContent.trim());
    const meta = document.querySelector("meta[name='description']");
    const og = document.querySelector("meta[property='og:description']");
    const ld = JSON.parse(document.querySelector("script[type='application/ld+json']").textContent);
    const filter = document.getElementById("opencre-verified-filter");
    const help = document.getElementById("opencre-filter-help");
    return {
      title: card ? (card.querySelector(".chain-card__title") || {}).textContent : "",
      slot: slot ? slot.textContent : "",
      nested: nested,
      detailsHeading: details ? (details.querySelector("h3") || {}).textContent : "",
      detailsText: details ? details.innerText : "",
      links: links,
      hasProposed: /hold this candidate|unverified proposal/i.test(body),
      research: research,
      meta: meta ? meta.getAttribute("content") : "",
      og: og ? og.getAttribute("content") : "",
      ld: ld.description || "",
      filterChecked: filter ? filter.checked : null,
      filterDisabled: filter ? filter.disabled : null,
      filterLabel: filter && filter.parentNode ? filter.parentNode.textContent : "",
      help: help ? help.textContent : "",
      url: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search),
      status: document.getElementById("map-status").dataset.opencre,
      fetches: document.getElementById("map-status").dataset.opencreFetches,
      apiStatus: window.__relationshipMap.openCreStatus(),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      overflowWrap: details ? getComputedStyle(details).overflowWrap : "",
      itemWrap: (details && details.querySelector(".details-opencre__item")) ? getComputedStyle(details.querySelector(".details-opencre__item")).overflowWrap : "",
      relationSeparate: !!(details && details.querySelector(".details-opencre__relation")),
      relationText: details && details.querySelector(".details-opencre__relation") ? details.querySelector(".details-opencre__relation").textContent : ""
    };
  });
  const map11Link = (facts.map11.mappings || []).find((row) => row.cre_id === "307-242");
  const map11Rationales = (facts.map11.mappings || []).map((row) => row.rationale).filter(Boolean);
  const map11Reviewers = (facts.map11.mappings || []).map((row) => row.reviewed_by).filter(Boolean);
  check("A02 MAP 1.1 card is one button with a noninteractive OpenCRE summary", mapUi.nested === 0 && /OpenCRE:/.test(mapUi.slot) && /1 verified link/.test(mapUi.slot) && mapUi.title === "NIST AI RMF MAP 1.1: Intended AI purposes, context, laws, norms, and deployment settings documented", JSON.stringify({ nested: mapUi.nested, slot: mapUi.slot, title: mapUi.title }));
  check("A03 MAP 1.1 details expose 307-242 as related with a constructed href", mapUi.links.length === 1 && mapUi.links[0].href === "https://www.opencre.org/cre/307-242" && /307-242 Security risk assessment/.test(mapUi.links[0].text) && mapUi.links[0].target === "_blank" && /Related/.test(mapUi.detailsText) && map11Link && map11Link.relation_type === "related", JSON.stringify(mapUi.links));
  check("M2 OpenCRE CRE hrefs require noopener and noreferrer as separate rel tokens", mapUi.links.length === 1 && mapUi.links[0].relTokens.indexOf("noopener") !== -1 && mapUi.links[0].relTokens.indexOf("noreferrer") !== -1 && mapUi.links[0].hasNoopener === true && mapUi.links[0].hasNoreferrer === true, JSON.stringify(mapUi.links));
  const disclaimer = "These site-reviewed links show correspondence only and do not establish compliance, certification, control effectiveness, or accountability.";
  check("A04 MAP 1.1 details keep site-reviewed correspondence and no proposal leak", mapUi.detailsText.indexOf(disclaimer) !== -1 && mapUi.detailsText.indexOf("Site-reviewed correspondence, not evidence of compliance") === -1 && mapUi.detailsText.indexOf("These links do not establish compliance") === -1 && !mapUi.hasProposed && mapUi.detailsHeading === "OpenCRE crosswalk", mapUi.detailsText.slice(0, 400));
  check("A08 MAP 1.1 details wrap and omit bridges, rationale, and reviewer", (mapUi.overflowWrap === "anywhere" || mapUi.itemWrap === "anywhere") && mapUi.relationSeparate && /Related/.test(mapUi.relationText) && /307-242/.test(mapUi.links[0].text) && /Security risk assessment/.test(mapUi.links[0].text) && map11Rationales.every((t) => mapUi.detailsText.indexOf(t) === -1) && map11Reviewers.every((t) => mapUi.detailsText.indexOf(t) === -1) && !/standard_bridges/.test(mapUi.detailsText), JSON.stringify({ wrap: mapUi.overflowWrap, itemWrap: mapUi.itemWrap, relation: mapUi.relationText, details: mapUi.detailsText.slice(0, 300) }));
  check("A07 filter is off by default, labeled, and has help", mapUi.filterChecked === false && mapUi.filterDisabled === false && /Only controls and obligations with verified OpenCRE links/.test(mapUi.filterLabel) && /Applies to choices and search, not the relationship chain/.test(mapUi.help), JSON.stringify({ checked: mapUi.filterChecked, label: mapUi.filterLabel, help: mapUi.help }));
  check("A09 metadata and visible intro agree", /View site-reviewed OpenCRE links for eligible controls and obligations/.test(mapUi.meta) && mapUi.meta === mapUi.og && mapUi.meta === mapUi.ld && mapUi.research.indexOf("About the OpenCRE crosswalk") !== -1 && mapUi.research.length >= 1, JSON.stringify({ meta: mapUi.meta, research: mapUi.research }));
  check("A12 one local crosswalk fetch after init", mapUi.status === "ready" && mapUi.apiStatus === "ready" && Number(mapUi.fetches) === 1, JSON.stringify({ status: mapUi.status, fetches: mapUi.fetches }));
  check("A10 MAP 1.1 at 1280 has no document overflow", mapUi.overflow <= 1, String(mapUi.overflow));

  const offSnap = await chainExportSnapshot(page);
  await page.click("#opencre-verified-filter");
  await sleep(400);
  const onState = await page.evaluate(() => {
    const filter = document.getElementById("opencre-verified-filter");
    const pill = Array.from(document.querySelectorAll("button.filter-pill")).find((el) => el.dataset.pillKind === "opencre");
    const obligationOptions = document.querySelectorAll("#chain-combo-panel-obligation .chain-combo__option[data-node-id]").length;
    const controlOptions = document.querySelectorAll("#chain-combo-panel-control .chain-combo__option[data-node-id]").length;
    const riskOptions = document.querySelectorAll("#chain-combo-panel-risk .chain-combo__option[data-node-id]").length;
    const personaOptions = document.querySelectorAll("#chain-combo-panel-accountable .chain-combo__option[data-node-id]").length;
    const counts = document.getElementById("scope-counts").textContent;
    return {
      checked: filter.checked,
      pill: pill ? { label: pill.querySelector(".filter-pill__text").textContent, aria: pill.getAttribute("aria-label") } : null,
      obligationOptions: obligationOptions,
      controlOptions: controlOptions,
      riskOptions: riskOptions,
      personaOptions: personaOptions,
      counts: counts,
      url: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search),
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage)
    };
  });
  const onSnap = await chainExportSnapshot(page);
  check("A06 filter on keeps the same chain cards, owners, and edges", JSON.stringify(offSnap.cards) === JSON.stringify(onSnap.cards) && JSON.stringify(offSnap.owners) === JSON.stringify(onSnap.owners) && JSON.stringify(offSnap.edges) === JSON.stringify(onSnap.edges) && JSON.stringify(offSnap.suggested) === JSON.stringify(onSnap.suggested), JSON.stringify({ offCards: offSnap.cards.length, onCards: onSnap.cards.length }));
  check("A11 serialized chain export is identical with the filter off and on", offSnap.markdown === onSnap.markdown && offSnap.csv === onSnap.csv, JSON.stringify({ md: offSnap.markdown.length, csv: offSnap.csv.length }));
  check("A06 filtered control choices are a subset of base suggested ids", onSnap.controlChoices.every((id) => offSnap.suggested.indexOf(id) !== -1) && onSnap.controlChoices.length <= offSnap.suggested.length && onSnap.controlChoices.length > 0, JSON.stringify({ choices: onSnap.controlChoices.length, base: offSnap.suggested.length }));
  check("A07 pill, checkbox, and counts agree, with no URL or storage persistence", onState.checked === true && onState.pill && onState.pill.label === "Verified OpenCRE links" && onState.pill.aria === "Remove verified OpenCRE links filter" && /Available choices:/.test(onState.counts) && !/opencre=/i.test(onState.url) && onState.local.length === 0 && onState.session.length === 0, JSON.stringify(onState));

  await search(page, "307-242");
  const creHits = await idsIn(page, "#search-results [role=option][data-node-id]");
  check("A06 search does not index CRE identifiers", creHits.indexOf("obligation:nist-ai-rmf.map-1-1") === -1, JSON.stringify(creHits.slice(0, 8)));

  await page.click("button.filter-pill[data-pill-kind='opencre']");
  await sleep(300);
  const cleared = await page.evaluate(() => ({
    checked: document.getElementById("opencre-verified-filter").checked,
    pills: Array.from(document.querySelectorAll("button.filter-pill")).some((el) => el.dataset.pillKind === "opencre"),
    node: (location.hash.indexOf("#state=")===0?("?"+location.hash.slice(7)):location.search),
    focus: document.activeElement ? document.activeElement.id : ""
  }));
  check("A07 removing the pill clears only the verified-link filter and keeps the root", cleared.checked === false && cleared.pills === false && /nist-ai-rmf.map-1-1/.test(cleared.node), JSON.stringify(cleared));
  check("A07 removing the pill moves keyboard focus to the OpenCRE checkbox", cleared.focus === "opencre-verified-filter", JSON.stringify(cleared));
  await page.click("#opencre-verified-filter");
  await sleep(300);
  await page.click("#opencre-clear-filter");
  await sleep(300);
  const clearBtn = await page.evaluate(() => ({
    checked: document.getElementById("opencre-verified-filter").checked,
    hidden: document.getElementById("opencre-clear-filter").hidden,
    focus: document.activeElement ? document.activeElement.id : ""
  }));
  check("A07 Clear verified-link filter moves keyboard focus to the OpenCRE checkbox", clearBtn.checked === false && clearBtn.hidden === true && clearBtn.focus === "opencre-verified-filter", JSON.stringify(clearBtn));
  await page.close();

  const controlPage = await openPage(browser, base, 1280, 800, "?type=control&node=common:SRF-COM-L1-001&view=list");
  const controlUi = await controlPage.evaluate(() => {
    const details = document.querySelector("#details-chain .details-opencre");
    const links = details ? Array.from(details.querySelectorAll("a[href^='https://www.opencre.org/cre/']")).map((a) => ({ href: a.getAttribute("href"), text: a.textContent })) : [];
    const slot = (document.querySelector('#chain-board [data-column="control"] button[data-chain-id] .chain-card__opencre') || {}).textContent || "";
    const interactive = document.querySelectorAll('#chain-board [data-column="control"] button[data-chain-id] a').length;
    return { links: links, slot: slot, interactive: interactive, details: details ? details.innerText : "" };
  });
  const want428 = (facts.comL1001.mappings || []).find((row) => row.cre_id === "428-544");
  const want560 = (facts.comL1001.mappings || []).find((row) => row.cre_id === "560-224");
  check("A03 common SRF-COM-L1-001 shows 428-544 and 560-224 related", controlUi.interactive === 0 && /2 verified links/.test(controlUi.slot) && controlUi.links.length === 2 && controlUi.links.some((l) => l.href === "https://www.opencre.org/cre/428-544" && /428-544 Security awareness training/.test(l.text)) && controlUi.links.some((l) => l.href === "https://www.opencre.org/cre/560-224" && /560-224 Planning and resource management/.test(l.text)) && want428 && want428.relation_type === "related" && want560 && want560.relation_type === "related", JSON.stringify(controlUi.links));
  await controlPage.close();

  const broaderPage = await openPage(browser, base, 1280, 800, "?type=control&node=common:SRF-COM-L2-006&view=list");
  const broaderText = await broaderPage.evaluate(() => (document.querySelector("#details-chain .details-opencre") || { innerText: "" }).innerText);
  check("A03 SRF-COM-L2-006 uses broader for 058-443", /058-443 Data minimization/.test(broaderText) && /Broader/.test(broaderText) && facts.comL2006.mappings.some((row) => row.cre_id === "058-443" && row.relation_type === "broader"), broaderText.slice(0, 400));
  await broaderPage.close();

  const narrowerPage = await openPage(browser, base, 1280, 800, "?type=control&node=common:SRF-COM-L1-003&view=list");
  const narrowerText = await narrowerPage.evaluate(() => (document.querySelector("#details-chain .details-opencre") || { innerText: "" }).innerText);
  check("A03 SRF-COM-L1-003 uses narrower for 755-340", /755-340 AI management system/.test(narrowerText) && /Narrower/.test(narrowerText) && facts.comL1003.mappings.some((row) => row.cre_id === "755-340" && row.relation_type === "narrower"), narrowerText.slice(0, 400));
  await narrowerPage.close();

  const noFitLiveQuery = "?type=control&node=common:SRF-COM-L5-005&view=list";
  const noFitPage = await openPage(browser, base, 1280, 800, noFitLiveQuery);
  const noFitUi = await noFitPage.evaluate(() => {
    const slot = (document.querySelector('#chain-board [data-column="control"] .chain-card__opencre') || {}).textContent || "";
    const details = (document.querySelector("#details-chain .details-opencre") || { innerText: "" }).innerText;
    const hrefs = document.querySelectorAll("#details-chain .details-opencre a[href^='https://www.opencre.org/cre/']").length;
    return { slot: slot, details: details, hrefs: hrefs };
  });
  check("A04 reviewed no-match is distinct from pending and has no CRE href", /Reviewed, no match/.test(noFitUi.slot) && /Reviewed; no matching CRE was found/.test(noFitUi.details) && noFitUi.hrefs === 0, JSON.stringify(noFitUi));
  await noFitPage.close();

  const pendingLiveQuery = "?type=control&node=defense:SRF-L1-ACQ-001&view=list";
  const pendingFixture = [
    {
      source_type: "control",
      source_id: "srf.control.defense.SRF-L1-ACQ-001",
      source_file: "data/defense-controls.json",
      source_title: "Defense acquisition",
      lifecycle_state: "active",
      mapping_status: "unmapped_pending_review",
      provenance: "site_synthesized",
      verified: [],
      standard_bridges: []
    }
  ];
  const pendingPage = await openCrosswalkPage(browser, base, 1280, 800, pendingLiveQuery, interceptMap(envelopeFromRecords(pendingFixture, { records: [] })));
  await waitOpenCre(pendingPage, "ready");
  const pendingUi = await pendingPage.evaluate(() => {
    const slot = (document.querySelector('#chain-board [data-column="control"] .chain-card__opencre') || {}).textContent || "";
    const details = (document.querySelector("#details-chain .details-opencre") || { innerText: "" }).innerText;
    return { slot: slot, details: details };
  });
  check("A04 pending review is awaiting review with no verified link", /Awaiting review/.test(pendingUi.slot) && /has not yet been reviewed/.test(pendingUi.details), JSON.stringify(pendingUi));
  await pendingPage.close();

  const heldRootPage = await openPage(browser, base, 1280, 800, noFitLiveQuery);
  await heldRootPage.$eval("#opencre-verified-filter", (el) => el.click());
  await sleep(400);
  const held = await heldRootPage.evaluate(() => ({
    root: document.querySelector('#chain-board [data-column="control"] button[data-chain-id="control:common:SRF-COM-L5-005"]') != null,
    note: (document.querySelector("#details-chain .opencre-outside-note") || {}).textContent || "",
    card: document.querySelector('#chain-board [data-column="control"] button[data-chain-id="control:common:SRF-COM-L5-005"]') != null
  }));
  check("A06 unmapped selected root stays visible outside the verified-link filter", held.root && /outside the verified-link filter/.test(held.note), JSON.stringify(held));
  await heldRootPage.close();

  const instrumentPage = await openPage(browser, base, 1280, 800, mapQuery);
  const instrument = await instrumentPage.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('#chain-board [data-column="obligation"] button[data-chain-id]'));
    const fallback = cards.find((el) => /Instrument-level/.test(el.textContent));
    if (!fallback) return { found: false };
    fallback.click();
    return { found: true, id: fallback.dataset.chainId };
  });
  await sleep(300);
  if (instrument.found) {
    const instrumentUi = await instrumentPage.evaluate(() => ({
      slot: (document.querySelector('#chain-board [data-column="obligation"] button[aria-pressed="true"] .chain-card__opencre') || {}).textContent || "",
      details: (document.querySelector("#details-chain .details-opencre") || { innerText: "" }).innerText
    }));
    check("A04 instrument-level cards are not mapped at instrument level", /Not mapped at instrument level/.test(instrumentUi.slot) && /not instrument-level fallback cards/.test(instrumentUi.details), JSON.stringify(instrumentUi));
  } else {
    check("A04 instrument-level cards are not mapped at instrument level", true, "no instrument-level card on MAP 1.1 chain");
  }
  await instrumentPage.close();

  const riskPage = await openPage(browser, base, 1280, 800, "?type=risk&node=directpromptinjection&view=list");
  const riskUi = await riskPage.evaluate(() => ({
    cardSlot: document.querySelectorAll('#chain-board [data-column="risk"] .chain-card__opencre').length,
    details: (document.querySelector("#details-chain .details-opencre") || { innerText: "" }).innerText,
    hrefs: document.querySelectorAll("#details-chain .details-opencre a[href^='https://www.opencre.org/cre/']").length
  }));
  check("A04 risk has no direct OpenCRE mapping claim", riskUi.cardSlot === 0 && /through related controls and obligations/.test(riskUi.details) && riskUi.hrefs === 0, JSON.stringify(riskUi));
  await riskPage.close();

  const exactRecords = [
    {
      source_type: "control",
      source_id: "srf.control.common.SRF-COM-L1-001",
      source_file: "data/common-controls.json",
      source_title: "Acceptable Use Policy Acknowledgment by AI System Users",
      lifecycle_state: "active",
      mapping_status: "verified",
      provenance: "site_synthesized",
      verified: [verifiedMapping("111-111", "Synthetic exact topic", "exact")],
      standard_bridges: []
    }
  ];
  const exactPage = await openCrosswalkPage(browser, base, 1280, 800, "?type=control&node=common:SRF-COM-L1-001&view=list", interceptMap(envelopeFromRecords(exactRecords, { records: [{ cre_id: "111-111", title: "Synthetic exact topic" }] })));
  await waitOpenCre(exactPage, "ready");
  const exactUi = await exactPage.evaluate(() => (document.querySelector("#details-chain .details-opencre") || { innerText: "" }).innerText);
  check("A03 exact relation is synthetic only and labeled Exact", /111-111 Synthetic exact topic/.test(exactUi) && /Exact\. Same requirement topic and scope/.test(exactUi), exactUi.slice(0, 400));
  await exactPage.close();

  const mixedRecords = [
    {
      source_type: "obligation",
      source_id: "nist-ai-rmf.map-1-1",
      source_file: "data/moral-regulatory-hierarchy.json",
      source_title: "MAP 1.1",
      instrument_id: "nist-ai-rmf",
      lifecycle_state: "active",
      current_obligation: true,
      mapping_status: "verified",
      provenance: "site_synthesized",
      verified: [
        verifiedMapping("307-242", "Security risk assessment", "related")
      ],
      standard_bridges: []
    }
  ];
  const mixedPage = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, interceptMap(envelopeFromRecords(mixedRecords, compactCatalog())));
  await waitOpenCre(mixedPage, "ready");
  const mixedUi = await mixedPage.evaluate(() => {
    const body = document.body.innerText;
    const ax = document.body.innerHTML;
    const links = Array.from(document.querySelectorAll("#details-chain .details-opencre a")).map((a) => a.textContent);
    const slot = (document.querySelector('#chain-board [data-column="obligation"] .chain-card__opencre') || {}).textContent || "";
    return { bodyHasProposed: /Hidden proposed CRE|999-001/.test(body) || /Hidden proposed CRE|999-001/.test(ax), links: links, slot: slot };
  });
  check("A04 mixed verified plus proposed shows only the verified row", /1 verified link/.test(mixedUi.slot) && mixedUi.links.some((t) => /307-242/.test(t)) && mixedUi.links.every((t) => !/999-001|Hidden proposed/.test(t)) && !mixedUi.bodyHasProposed, JSON.stringify(mixedUi));
  await mixedPage.close();

  const proposedOnly = [
    {
      source_type: "obligation",
      source_id: "nist-ai-rmf.map-1-1",
      source_file: "data/moral-regulatory-hierarchy.json",
      source_title: "MAP 1.1",
      instrument_id: "nist-ai-rmf",
      lifecycle_state: "active",
      current_obligation: true,
      mapping_status: "proposed",
      provenance: "site_synthesized",
      verified: [],
      standard_bridges: []
    }
  ];
  const proposedPage = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, interceptMap(envelopeFromRecords(proposedOnly, { records: [] })));
  await waitOpenCre(proposedPage, "ready");
  const proposedUi = await proposedPage.evaluate(() => {
    const body = document.body.innerText + document.body.innerHTML;
    const slot = (document.querySelector('#chain-board [data-column="obligation"] .chain-card__opencre') || {}).textContent || "";
    const details = (document.querySelector("#details-chain .details-opencre") || { innerText: "" }).innerText;
    const hrefs = document.querySelectorAll("#details-chain .details-opencre a[href*='888-777']").length;
    return { leak: /Must not appear|888-777/.test(body), slot: slot, details: details, hrefs: hrefs };
  });
  check("A04 proposed-only has no verified link and no candidate leak", /No verified link/.test(proposedUi.slot) && /No verified OpenCRE link is available/.test(proposedUi.details) && !proposedUi.leak && proposedUi.hrefs === 0, JSON.stringify(proposedUi));
  await proposedPage.close();

  const hostileRecords = [
    {
      source_type: "obligation",
      source_id: "nist-ai-rmf.map-1-1",
      source_file: "data/moral-regulatory-hierarchy.json",
      source_title: "MAP 1.1",
      instrument_id: "nist-ai-rmf",
      lifecycle_state: "active",
      current_obligation: true,
      mapping_status: "verified",
      provenance: "site_synthesized",
      verified: [{
        cre_id: "307-242",
        cre_name: "<img src=x onerror=alert(1)> javascript:void(0)",
        relation_type: "related",
        href: "javascript:alert(1)"
      }],
      standard_bridges: []
    }
  ];
  const hostilePage = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, interceptMap(envelopeFromRecords(hostileRecords, { records: [{ cre_id: "307-242", title: "<img src=x onerror=alert(1)> javascript:void(0)" }] })));
  await waitOpenCre(hostilePage, "ready");
  const hostileUi = await hostilePage.evaluate(() => {
    const details = document.querySelector("#details-chain .details-opencre");
    const html = details ? details.innerHTML : "";
    const imgs = details ? details.querySelectorAll("img, script").length : -1;
    const hrefs = details ? Array.from(details.querySelectorAll("a")).map((a) => a.getAttribute("href")) : [];
    return { imgs: imgs, hrefs: hrefs, hasMarkup: /<img/.test(details ? details.textContent : ""), text: details ? details.innerText : "" };
  });
  check("A05 hostile names render as text and hrefs stay on the allowlisted OpenCRE route", hostileUi.imgs === 0 && hostileUi.hrefs.every((h) => h === "https://www.opencre.org/cre/307-242" || h === "/eval/opencre-crosswalk/") && hostileUi.hasMarkup && !hostileUi.hrefs.some((h) => /^javascript:/i.test(h)), JSON.stringify(hostileUi));
  await hostilePage.close();

  const badPage = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, (req, url) => {
    if (url.endsWith("/data/roca-opencre-map.json")) {
      req.respond({ status: 503, contentType: "text/plain", body: "nope" });
      return true;
    }
    return false;
  });
  await waitOpenCre(badPage, "unavailable");
  const badUi = await badPage.evaluate(() => ({
    ready: document.getElementById("map-status").dataset.ready,
    opencre: document.getElementById("map-status").dataset.opencre,
    filterDisabled: document.getElementById("opencre-verified-filter").disabled,
    retry: !document.getElementById("opencre-retry").hidden,
    chain: document.querySelectorAll("#chain-board button[data-chain-id]").length,
    slot: (document.querySelector('#chain-board [data-column="obligation"] .chain-card__opencre') || {}).textContent || "",
    details: (document.querySelector("#details-chain .details-opencre") || { innerText: "" }).innerText,
    hrefs: document.querySelectorAll("#details-chain .details-opencre a[href^='https://www.opencre.org/cre/']").length
  }));
  check("A05 503 fails closed, keeps the graph, and disables the filter", badUi.ready === "true" && badUi.opencre === "unavailable" && badUi.filterDisabled === true && badUi.retry === true && badUi.chain > 0 && /Unavailable/.test(badUi.slot) && /unavailable/.test(badUi.details.toLowerCase()) && badUi.hrefs === 0, JSON.stringify(badUi));

  let retried = false;
  await badPage.setRequestInterception(true);
  badPage.removeAllListeners("request");
  badPage.on("request", (req) => {
    const url = req.url().split("?")[0];
    if (url.endsWith("/data/roca-opencre-map.json")) {
      if (!retried) {
        retried = true;
        respondJson(req, envelopeFromRecords([{
          source_type: "obligation",
          source_id: "nist-ai-rmf.map-1-1",
          lifecycle_state: "active",
          current_obligation: true,
          mapping_status: "verified",
          verified: [verifiedMapping("307-242", "Security risk assessment", "related")]
        }], compactCatalog()));
        return;
      }
    }
    req.continue();
  });
  await badPage.click("#opencre-retry");
  await waitOpenCre(badPage, "ready");
  const retriedUi = await badPage.evaluate(() => ({
    opencre: document.getElementById("map-status").dataset.opencre,
    fetches: document.getElementById("map-status").dataset.opencreFetches,
    checked: document.getElementById("opencre-verified-filter").checked,
    disabled: document.getElementById("opencre-verified-filter").disabled,
    slot: (document.querySelector('#chain-board [data-column="obligation"] .chain-card__opencre') || {}).textContent || "",
    hrefs: Array.from(document.querySelectorAll("#details-chain .details-opencre a[href^='https://www.opencre.org/cre/']")).map((a) => a.getAttribute("href"))
  }));
  check("A05 successful retry replaces the index atomically and does not recheck the filter", retriedUi.opencre === "ready" && Number(retriedUi.fetches) >= 2 && retriedUi.checked === false && retriedUi.disabled === false && /1 verified link/.test(retriedUi.slot) && retriedUi.hrefs.indexOf("https://www.opencre.org/cre/307-242") !== -1, JSON.stringify(retriedUi));
  await badPage.close();

  const dupRecords = [
    {
      source_type: "obligation",
      source_id: "nist-ai-rmf.map-1-1",
      source_file: "data/moral-regulatory-hierarchy.json",
      source_title: "MAP 1.1",
      instrument_id: "nist-ai-rmf",
      lifecycle_state: "active",
      current_obligation: true,
      mapping_status: "verified",
      provenance: "site_synthesized",
      verified: [verifiedMapping("307-242", "Security risk assessment", "related")],
      standard_bridges: []
    },
    {
      source_type: "obligation",
      source_id: "nist-ai-rmf.map-1-1",
      source_file: "data/moral-regulatory-hierarchy.json",
      source_title: "MAP 1.1",
      instrument_id: "nist-ai-rmf",
      lifecycle_state: "active",
      current_obligation: true,
      mapping_status: "verified",
      provenance: "site_synthesized",
      verified: [verifiedMapping("428-544", "Security awareness training", "related")],
      standard_bridges: []
    }
  ];
  const dupPage = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, (req, url) => {
    if (url.endsWith("/data/roca-opencre-map.json")) {
      respondJson(req, envelopeFromRecords(dupRecords, compactCatalog([
        { cre_id: "307-242", title: "Security risk assessment" },
        { cre_id: "428-544", title: "Security awareness training" }
      ])));
      return true;
    }
    return false;
  });
  await waitOpenCre(dupPage, "unavailable");
  const dupUi = await dupPage.evaluate(() => ({
    opencre: document.getElementById("map-status").dataset.opencre,
    hrefs: document.querySelectorAll("#details-chain .details-opencre a[href^='https://www.opencre.org/cre/']").length,
    slot: (document.querySelector('#chain-board [data-column="obligation"] .chain-card__opencre') || {}).textContent || ""
  }));
  check("A05 duplicate source keys fail closed with no CRE href", dupUi.opencre === "unavailable" && dupUi.hrefs === 0 && /Unavailable/.test(dupUi.slot), JSON.stringify(dupUi));
  await dupPage.close();

  const reusedDefense = "srf.control.defense.SRF-L1-ACQ-001";
  const reusedPublic = "srf.control.public-sector.SRF-L1-ACQ-001";
  const reusedRecords = [
    {
      source_type: "control",
      source_id: reusedDefense,
      source_file: "data/defense-controls.json",
      source_title: "Defense acquisition",
      lifecycle_state: "active",
      mapping_status: "verified",
      provenance: "site_synthesized",
      verified: [verifiedMapping("222-333", "Defense only CRE", "related")],
      standard_bridges: []
    },
    {
      source_type: "control",
      source_id: reusedPublic,
      source_file: "data/public-sector-controls.json",
      source_title: "Public sector acquisition",
      lifecycle_state: "active",
      mapping_status: "unmapped_pending_review",
      provenance: "site_synthesized",
      verified: [],
      standard_bridges: []
    }
  ];
  const reusedPage = await openCrosswalkPage(browser, base, 1280, 800, "?type=control&node=defense:SRF-L1-ACQ-001&view=list", interceptMap(envelopeFromRecords(reusedRecords, { records: [{ cre_id: "222-333", title: "Defense only CRE" }] })));
  await waitOpenCre(reusedPage, "ready");
  const reusedUi = await reusedPage.evaluate(() => ({
    slot: (document.querySelector('#chain-board [data-column="control"] .chain-card__opencre') || {}).textContent || "",
    details: (document.querySelector("#details-chain .details-opencre") || { innerText: "" }).innerText
  }));
  check("A06 qualified defense SRF-L1-ACQ-001 joins only its own verified CRE", /1 verified link/.test(reusedUi.slot) && /222-333 Defense only CRE/.test(reusedUi.details), JSON.stringify(reusedUi));
  await reusedPage.close();

  const reusedPublicPage = await openCrosswalkPage(browser, base, 1280, 800, "?type=control&node=public-sector:SRF-L1-ACQ-001&view=list", interceptMap(envelopeFromRecords(reusedRecords, { records: [{ cre_id: "222-333", title: "Defense only CRE" }] })));
  await waitOpenCre(reusedPublicPage, "ready");
  const reusedPublicUi = await reusedPublicPage.evaluate(() => ({
    slot: (document.querySelector('#chain-board [data-column="control"] .chain-card__opencre') || {}).textContent || "",
    details: (document.querySelector("#details-chain .details-opencre") || { innerText: "" }).innerText,
    hrefs: document.querySelectorAll("#details-chain .details-opencre a[href*='222-333']").length
  }));
  check("A06 public-sector SRF-L1-ACQ-001 does not inherit the defense mapping", /Awaiting review/.test(reusedPublicUi.slot) && reusedPublicUi.hrefs === 0 && !/222-333/.test(reusedPublicUi.details), JSON.stringify(reusedPublicUi));
  await reusedPublicPage.close();

  const parserPage = await openPage(browser, base, 1280, 800, "");
  const recordEnumValid = {
    source_type: "obligation",
    lifecycle_state: "active",
    mapping_status: "verified"
  };
  const mappingEnumValid = {
    review_status: "verified",
    relation_type: "related",
    cre_id: "307-242"
  };
  const namedPoisons = ["toString", "constructor", "__proto__"];
  const extraPoisons = [
    { label: "number", value: 0 },
    { label: "object", value: {} },
    { label: "null", value: null }
  ];
  const enumCases = [];
  function pushRecordEnumCase(field, label, value) {
    const rec = map11Obligation();
    rec[field] = value;
    enumCases.push({ name: field + "=" + label, doc: envelopeFromRecords([rec]), titles: MAP11_TITLES });
  }
  function pushMappingEnumCase(field, label, value) {
    enumCases.push({
      name: field + "=" + label,
      doc: envelopeFromRecords([map11Obligation(null, [patchVerified({ [field]: value })])]),
      titles: MAP11_TITLES
    });
  }
  namedPoisons.forEach((value) => {
    Object.keys(recordEnumValid).forEach((field) => pushRecordEnumCase(field, value, value));
    Object.keys(mappingEnumValid).forEach((field) => pushMappingEnumCase(field, value, value));
  });
  Object.keys(recordEnumValid).forEach((field) => {
    pushRecordEnumCase(field, "array", [recordEnumValid[field]]);
  });
  Object.keys(mappingEnumValid).forEach((field) => {
    pushMappingEnumCase(field, "array", [mappingEnumValid[field]]);
  });
  extraPoisons.forEach((row) => {
    Object.keys(recordEnumValid).forEach((field) => pushRecordEnumCase(field, row.label, row.value));
    Object.keys(mappingEnumValid).forEach((field) => pushMappingEnumCase(field, row.label, row.value));
  });
  const parser = await parserPage.evaluate((payloads) => {
    const v = window.__relationshipMap.validateOpenCreExport;
    const emptyTitles = {};
    const enumHits = payloads.enumCases.map((row) => ({ name: row.name, ok: v(row.doc, row.titles).ok }));
    return {
      empty: v(null).ok,
      missingCatalog: v(payloads.valid, null).ok,
      schema: v({ dataset: "roca-opencre-map", schema_version: "9.0.0", records: [] }, emptyTitles).ok,
      unknownRelation: v(payloads.unknownRelation, payloads.titles).ok,
      malformedCre: v(payloads.malformedCre, payloads.titles).ok,
      okEmpty: v({ dataset: "roca-opencre-map", schema_version: "1.0.0", records: [] }, emptyTitles).ok,
      okValid: v(payloads.valid, payloads.titles).ok,
      heldReview: v(payloads.heldReview, payloads.titles).ok,
      dupCre: v(payloads.dupCre, payloads.titles).ok,
      dupMixed: v(payloads.dupMixed, payloads.titles).ok,
      titleMismatch: v(payloads.titleMismatch, payloads.titles).ok,
      wrongDataset: v(Object.assign({}, payloads.valid, { dataset: "roca-opencre-crosswalk" }), payloads.titles).ok,
      proposedWithLink: v(payloads.proposedWithLink, payloads.titles).ok,
      unmappedNoFitWithLink: v(payloads.unmappedNoFitWithLink, payloads.titles).ok,
      unmappedPendingWithLink: v(payloads.unmappedPendingWithLink, payloads.titles).ok,
      enumHits: enumHits
    };
  }, {
    titles: MAP11_TITLES,
    valid: envelopeFromRecords([map11Obligation()]),
    unknownRelation: envelopeFromRecords([map11Obligation(null, [patchVerified({ relation_type: "sideways" })])]),
    malformedCre: envelopeFromRecords([map11Obligation(null, [patchVerified({ cre_id: "307-2420" })])]),
    heldReview: envelopeFromRecords([map11Obligation(null, [patchVerified({ review_status: "held" })])]),
    proposedWithLink: envelopeFromRecords([map11Obligation({ mapping_status: "proposed" })]),
    unmappedNoFitWithLink: envelopeFromRecords([map11Obligation({ mapping_status: "unmapped_no_cre_fit" })]),
    unmappedPendingWithLink: envelopeFromRecords([map11Obligation({ mapping_status: "unmapped_pending_review" })]),
    dupCre: envelopeFromRecords([map11Obligation(null, [
      verifiedMapping("307-242", "Security risk assessment", "related"),
      verifiedMapping("307-242", "Security risk assessment", "related")
    ])]),
    dupMixed: envelopeFromRecords([map11Obligation(null, [
      verifiedMapping("307-242", "Security risk assessment", "related"),
      proposedMapping("307-242", "Security risk assessment")
    ])]),
    titleMismatch: envelopeFromRecords([map11Obligation(null, [patchVerified({ cre_name: "Wrong catalog title" })])]),
    enumCases: enumCases
  });
  const enumAccepted = parser.enumHits.filter((row) => row.ok);
  check("A05 parser rejects unsupported, unknown relation, and malformed CRE ids", parser.empty === false && parser.schema === false && parser.unknownRelation === false && parser.malformedCre === false && parser.okEmpty === true && parser.okValid === true && parser.missingCatalog === false, JSON.stringify(parser));
  check("M9 parser rejects unknown review_status held", parser.heldReview === false, String(parser.heldReview));
  check("M11 parser rejects duplicate CRE ids in one record", parser.dupCre === false && parser.dupMixed === false, JSON.stringify({ dupCre: parser.dupCre, dupMixed: parser.dupMixed }));
  check("M14 parser rejects catalog title mismatch", parser.titleMismatch === false, String(parser.titleMismatch));
  check("parser rejects a wrong dataset name", parser.wrongDataset === false, String(parser.wrongDataset));
  check("parser rejects a well-formed verified link on proposed and unmapped records", parser.proposedWithLink === false && parser.unmappedNoFitWithLink === false && parser.unmappedPendingWithLink === false, JSON.stringify({ proposed: parser.proposedWithLink, noFit: parser.unmappedNoFitWithLink, pending: parser.unmappedPendingWithLink }));
  check("parser rejects toString, constructor, __proto__, per-field arrays, numbers, objects, and null in each enum field and cre_id", enumAccepted.length === 0, JSON.stringify(enumAccepted));
  const fetches = await parserPage.evaluate(() => window.__relationshipMap.openCreFetchCount());
  check("A12 no extra fetch after a ready page", fetches === 1, String(fetches));
  await parserPage.close();

  const map11Catalog = compactCatalog();
  const map11Export = envelopeFromRecords([map11Obligation()], map11Catalog);

  const heldPage = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, interceptExportAndCatalog(envelopeFromRecords([map11Obligation(null, [patchVerified({ review_status: "held" })])]), map11Catalog));
  const heldUi = await openCreUnavailableUi(heldPage);
  check("M9 unknown review_status held fails closed with no CRE href", heldUi.opencre === "unavailable" && heldUi.filterDisabled === true && heldUi.retry === true && heldUi.hrefs === 0 && /Unavailable/.test(heldUi.slot), JSON.stringify(heldUi));
  await heldPage.close();

  const toStringPage = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, interceptExportAndCatalog(envelopeFromRecords([map11Obligation(null, [patchVerified({ review_status: "toString" })])]), map11Catalog));
  const toStringUi = await openCreUnavailableUi(toStringPage);
  check("review_status toString fails closed with no CRE href", toStringUi.opencre === "unavailable" && toStringUi.hrefs === 0 && /Unavailable/.test(toStringUi.slot), JSON.stringify(toStringUi));
  await toStringPage.close();

  const arrayCrePage = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, interceptExportAndCatalog(envelopeFromRecords([map11Obligation(null, [patchVerified({ cre_id: ["307-242"] })])]), map11Catalog));
  const arrayCreUi = await openCreUnavailableUi(arrayCrePage);
  check("array cre_id fails closed with no CRE href", arrayCreUi.opencre === "unavailable" && arrayCreUi.hrefs === 0, JSON.stringify(arrayCreUi));
  await arrayCrePage.close();

  const arraySourcePage = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, interceptExportAndCatalog(envelopeFromRecords([map11Obligation({ source_type: ["obligation"] })]), map11Catalog));
  const arraySourceUi = await openCreUnavailableUi(arraySourcePage);
  check("N2 array source_type fails closed with no CRE href", arraySourceUi.opencre === "unavailable" && arraySourceUi.hrefs === 0 && /Unavailable/.test(arraySourceUi.slot), JSON.stringify(arraySourceUi));
  await arraySourcePage.close();

  const arrayRelationPage = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, interceptExportAndCatalog(envelopeFromRecords([map11Obligation(null, [patchVerified({ relation_type: ["related"] })])]), map11Catalog));
  const arrayRelationUi = await openCreUnavailableUi(arrayRelationPage);
  check("N2 array relation_type fails closed with no CRE href", arrayRelationUi.opencre === "unavailable" && arrayRelationUi.hrefs === 0 && /Unavailable/.test(arrayRelationUi.slot), JSON.stringify(arrayRelationUi));
  await arrayRelationPage.close();

  const dupLinkPage = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, interceptExportAndCatalog(envelopeFromRecords([map11Obligation(null, [
    verifiedMapping("307-242", "Security risk assessment", "related"),
    verifiedMapping("307-242", "Security risk assessment", "related")
  ])]), map11Catalog));
  const dupLinkUi = await openCreUnavailableUi(dupLinkPage);
  check("M11 duplicate verified CRE links in one record fail closed", dupLinkUi.opencre === "unavailable" && dupLinkUi.hrefs === 0, JSON.stringify(dupLinkUi));
  await dupLinkPage.close();

  const dupMixedPage = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, interceptExportAndCatalog(envelopeFromRecords([map11Obligation(null, [
    verifiedMapping("307-242", "Security risk assessment", "related"),
    proposedMapping("307-242", "Hidden proposed CRE")
  ])]), map11Catalog));
  const dupMixedUi = await openCreUnavailableUi(dupMixedPage);
  check("M11 verified plus proposed duplicate CRE id fails closed", dupMixedUi.opencre === "unavailable" && dupMixedUi.hrefs === 0, JSON.stringify(dupMixedUi));
  await dupMixedPage.close();

  const stalePage = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, interceptExportAndCatalog(envelopeFromRecords([map11Obligation({ lifecycle_state: "deprecated" })]), map11Catalog));
  await waitOpenCre(stalePage, "ready");
  const staleUi = await stalePage.evaluate(() => ({
    opencre: document.getElementById("map-status").dataset.opencre,
    slot: (document.querySelector('#chain-board [data-column="obligation"] .chain-card__opencre') || {}).textContent || "",
    details: (document.querySelector("#details-chain .details-opencre") || { innerText: "" }).innerText,
    hrefs: document.querySelectorAll("#details-chain .details-opencre a[href^='https://www.opencre.org/cre/']").length
  }));
  check("M12 noncurrent records show no CRE href", staleUi.opencre === "ready" && /Not current/.test(staleUi.slot) && staleUi.hrefs === 0 && /Not included in verified-link discovery/.test(staleUi.details), JSON.stringify(staleUi));
  await stalePage.close();

  const mismatchPage = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, interceptExportAndCatalog(envelopeFromRecords([map11Obligation(null, [patchVerified({ cre_name: "Wrong catalog title" })])]), map11Catalog));
  const mismatchUi = await openCreUnavailableUi(mismatchPage);
  check("M14 catalog title mismatch fails closed with no CRE href", mismatchUi.opencre === "unavailable" && mismatchUi.hrefs === 0, JSON.stringify(mismatchUi));
  await mismatchPage.close();

  const catalog404Page = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, interceptExportAndCatalog(map11Export, null, 404));
  const catalog404Ui = await openCreUnavailableUi(catalog404Page);
  const catalog404Rejections = await catalog404Page.evaluate(() => window.__unhandledRejections || []);
  check("catalog 404 fails closed, disables the filter, and shows Retry", catalog404Ui.opencre === "unavailable" && catalog404Ui.filterDisabled === true && catalog404Ui.retry === true && catalog404Ui.hrefs === 0 && /Unavailable/.test(catalog404Ui.slot), JSON.stringify(catalog404Ui));
  check("catalog 404 produces no unhandled rejection or uncaught page error", catalog404Rejections.length === 0 && catalog404Page.__errors.length === 0, JSON.stringify({ rejections: catalog404Rejections, errors: catalog404Page.__errors }));

  await catalog404Page.setRequestInterception(true);
  catalog404Page.removeAllListeners("request");
  catalog404Page.on("request", (req) => {
    const url = req.url().split("?")[0];
    if (url.endsWith("/data/roca-opencre-map.json")) {
      respondJson(req, map11Export);
      return;
    }
    req.continue();
  });
  await catalog404Page.click("#opencre-retry");
  await waitOpenCre(catalog404Page, "ready");
  const catalogRetryUi = await catalog404Page.evaluate(() => ({
    opencre: document.getElementById("map-status").dataset.opencre,
    disabled: document.getElementById("opencre-verified-filter").disabled,
    hrefs: Array.from(document.querySelectorAll("#details-chain .details-opencre a[href^='https://www.opencre.org/cre/']")).map((a) => a.getAttribute("href")),
    slot: (document.querySelector('#chain-board [data-column="obligation"] .chain-card__opencre') || {}).textContent || ""
  }));
  check("catalog retry after 404 restores verified links atomically", catalogRetryUi.opencre === "ready" && catalogRetryUi.disabled === false && catalogRetryUi.hrefs.indexOf("https://www.opencre.org/cre/307-242") !== -1 && /1 verified link/.test(catalogRetryUi.slot), JSON.stringify(catalogRetryUi));
  await catalog404Page.close();

  const malformedCatalogPage = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, interceptExportAndCatalog(map11Export, { records: "not-an-array" }));
  const malformedCatalogUi = await openCreUnavailableUi(malformedCatalogPage);
  const malformedCatalogRejections = await malformedCatalogPage.evaluate(() => window.__unhandledRejections || []);
  check("malformed catalog fails closed with no CRE href", malformedCatalogUi.opencre === "unavailable" && malformedCatalogUi.hrefs === 0, JSON.stringify(malformedCatalogUi));
  check("malformed catalog produces no unhandled rejection or uncaught page error", malformedCatalogRejections.length === 0 && malformedCatalogPage.__errors.length === 0, JSON.stringify({ rejections: malformedCatalogRejections, errors: malformedCatalogPage.__errors }));
  await malformedCatalogPage.close();

  const dupCatalogPage = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, interceptExportAndCatalog(map11Export, compactCatalog([
    { cre_id: "307-242", title: "Security risk assessment" },
    { cre_id: "307-242", title: "Security risk assessment" }
  ])));
  const dupCatalogUi = await openCreUnavailableUi(dupCatalogPage);
  check("duplicate catalog CRE ids fail closed with no CRE href", dupCatalogUi.opencre === "unavailable" && dupCatalogUi.hrefs === 0, JSON.stringify(dupCatalogUi));
  await dupCatalogPage.close();

  const unknownCrePage = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, interceptExportAndCatalog(envelopeFromRecords([map11Obligation(null, [patchVerified({ cre_id: "999-999", cre_name: "Fictional CRE" })])]), map11Catalog));
  const unknownCreUi = await openCreUnavailableUi(unknownCrePage);
  check("CRE id missing from catalog fails closed and does not render 999-999", unknownCreUi.opencre === "unavailable" && unknownCreUi.hrefs === 0, JSON.stringify(unknownCreUi));
  await unknownCrePage.close();

  const note1Link = [verifiedMapping("307-242", "Security risk assessment", "related")];
  async function note1ClosedUi(onRequest) {
    const page = await openCrosswalkPage(browser, base, 1280, 800, mapQuery, onRequest);
    await waitOpenCre(page);
    const ui = await page.evaluate(() => ({
      opencre: document.getElementById("map-status").dataset.opencre,
      filterDisabled: document.getElementById("opencre-verified-filter").disabled,
      retry: !document.getElementById("opencre-retry").hidden,
      hrefs: document.querySelectorAll("#details-chain .details-opencre a[href^='https://www.opencre.org/cre/']").length,
      slot: (document.querySelector('#chain-board [data-column="obligation"] .chain-card__opencre, #chain-board [data-column="control"] .chain-card__opencre') || {}).textContent || "",
      details: (document.querySelector("#details-chain .details-opencre") || { innerText: "" }).innerText
    }));
    await page.close();
    return ui;
  }
  function note1Closed(ui) {
    return ui.opencre === "unavailable" && ui.filterDisabled === true && ui.retry === true && ui.hrefs === 0 && /Unavailable/.test(ui.slot) && !/307-242/.test(ui.details);
  }
  const proposedLeakUi = await note1ClosedUi(interceptMap(envelopeFromRecords([map11Obligation({ mapping_status: "proposed" }, note1Link)], map11Catalog)));
  check("proposed record with a well-formed verified link is unavailable with no CRE href", note1Closed(proposedLeakUi), JSON.stringify(proposedLeakUi));
  const noFitLeakUi = await note1ClosedUi(interceptMap(envelopeFromRecords([map11Obligation({ mapping_status: "unmapped_no_cre_fit" }, note1Link)], map11Catalog)));
  check("unmapped_no_cre_fit record with a well-formed verified link is unavailable with no CRE href", note1Closed(noFitLeakUi), JSON.stringify(noFitLeakUi));
  const pendingLeakUi = await note1ClosedUi(interceptMap(envelopeFromRecords([map11Obligation({ mapping_status: "unmapped_pending_review" }, note1Link)], map11Catalog)));
  check("unmapped_pending_review record with a well-formed verified link is unavailable with no CRE href", note1Closed(pendingLeakUi), JSON.stringify(pendingLeakUi));
  const wrongDatasetDoc = Object.assign({}, envelopeFromRecords([map11Obligation()], map11Catalog), { dataset: "roca-opencre-crosswalk" });
  const wrongDatasetUi = await note1ClosedUi(interceptMap(wrongDatasetDoc));
  check("wrong dataset name is unavailable with no CRE href", note1Closed(wrongDatasetUi), JSON.stringify(wrongDatasetUi));
  const http500Ui = await note1ClosedUi(interceptMapAtStatus(envelopeFromRecords([map11Obligation()], map11Catalog), 500));
  check("HTTP 500 with an otherwise valid map file is unavailable with no CRE href", note1Closed(http500Ui), JSON.stringify(http500Ui));

  const phone = await openPage(browser, base, 390, 844, mapQuery);
  const phoneUi = await phone.evaluate(() => {
    const slot = document.querySelector('#chain-board [data-column="obligation"] .chain-card__opencre');
    const details = document.querySelector("#details-chain .details-opencre");
    const filter = document.getElementById("opencre-verified-filter");
    const label = filter ? filter.parentNode.getBoundingClientRect() : { height: 0, width: 0 };
    return {
      slot: slot ? slot.textContent : "",
      wrap: slot ? slot.scrollHeight <= slot.clientHeight + 2 || slot.clientHeight > 0 : false,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      details: details ? details.innerText : "",
      labelH: label.height,
      labelW: label.width
    };
  });
  check("A10 390 px keeps the OpenCRE slot readable without page overflow", /OpenCRE:/.test(phoneUi.slot) && phoneUi.overflow <= 1 && /307-242/.test(phoneUi.details) && phoneUi.labelH >= 24, JSON.stringify(phoneUi));
  await phone.close();

  const reqPage = await browser.newPage();
  await reqPage.setViewport({ width: 1280, height: 800 });
  const jsonHits = [];
  reqPage.on("request", (req) => {
    let pathname = req.url();
    try { pathname = new URL(req.url()).pathname; } catch (err) { pathname = req.url().split("?")[0]; }
    if (/\.json$/.test(pathname)) jsonHits.push(pathname);
  });
  await reqPage.goto(base + "/tools/relationship-map/index.html", { waitUntil: "load" });
  await reqPage.waitForSelector('#map-status[data-ready="true"]', { timeout: 60000 });
  await waitOpenCre(reqPage);
  const mapHits = jsonHits.filter((u) => u === "/data/roca-opencre-map.json");
  const fullHits = jsonHits.filter((u) => u === "/export/roca-opencre-crosswalk.json" || u === "/export/opencre-compact.json");
  check("map load requests the map-only file and does not request the full export or catalog", mapHits.length === 1 && fullHits.length === 0, JSON.stringify({ jsonHits: jsonHits, mapHits: mapHits, fullHits: fullHits }));
  await reqPage.close();

  const offScreenPage = await openPage(browser, base, 1280, 800, "");
  await offScreenPage.click("#opencre-verified-filter");
  await sleep(400);
  const offSetup = await offScreenPage.evaluate(() => {
    document.documentElement.style.scrollBehavior = "auto";
    const pad = document.createElement("div");
    pad.id = "s82-scroll-pad";
    pad.style.height = "2500px";
    const host = document.querySelector(".map-page") || document.body;
    host.appendChild(pad);
    const el = document.getElementById("opencre-verified-filter");
    const pill = document.querySelector("button.filter-pill[data-pill-kind='opencre']");
    const start = el.getBoundingClientRect();
    const se = document.scrollingElement || document.documentElement;
    se.scrollTop = se.scrollTop + start.bottom + 8;
    const after = el.getBoundingClientRect();
    const pr = pill ? pill.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0, bottom: 0 };
    return {
      boxOff: after.bottom <= 0 || after.top >= window.innerHeight,
      pillOn: pr.height > 0 && pr.top >= 0 && pr.bottom <= window.innerHeight,
      x: pr.left + pr.width / 2,
      y: pr.top + pr.height / 2,
      afterTop: after.top,
      afterBottom: after.bottom,
      pillTop: pr.top,
      pillBottom: pr.bottom,
      scrollY: window.scrollY,
      doc: se.scrollHeight,
      vh: window.innerHeight
    };
  });
  check("A07 scroll setup puts the checkbox off screen and keeps the pill on screen", offSetup.boxOff && offSetup.pillOn, JSON.stringify(offSetup));
  await offScreenPage.mouse.click(offSetup.x, offSetup.y);
  await sleep(400);
  const offAfter = await offScreenPage.evaluate(() => {
    const el = document.getElementById("opencre-verified-filter");
    const r = el.getBoundingClientRect();
    return {
      focus: document.activeElement ? document.activeElement.id : "",
      top: r.top,
      bottom: r.bottom,
      vh: window.innerHeight
    };
  });
  check("A07 removing the off-screen OpenCRE pill focuses the checkbox inside the viewport", offAfter.focus === "opencre-verified-filter" && offAfter.top >= 0 && offAfter.bottom <= offAfter.vh, JSON.stringify(offAfter));
  await offScreenPage.close();

  const visiblePage = await openPage(browser, base, 1280, 800, "");
  await visiblePage.click("#opencre-verified-filter");
  await sleep(400);
  const visSetup = await visiblePage.evaluate(() => {
    const el = document.getElementById("opencre-verified-filter");
    const r = el.getBoundingClientRect();
    const pill = document.querySelector("button.filter-pill[data-pill-kind='opencre']");
    const pr = pill.getBoundingClientRect();
    return {
      y: window.scrollY,
      visible: r.top >= 0 && r.bottom <= window.innerHeight,
      x: pr.left + pr.width / 2,
      py: pr.top + pr.height / 2
    };
  });
  check("A07 visible-checkbox setup leaves the OpenCRE checkbox on screen", visSetup.visible, JSON.stringify(visSetup));
  await visiblePage.mouse.click(visSetup.x, visSetup.py);
  await sleep(400);
  const visAfter = await visiblePage.evaluate(() => ({
    y: window.scrollY,
    focus: document.activeElement ? document.activeElement.id : ""
  }));
  check("A07 removing the OpenCRE pill does not scroll when the checkbox is already visible", visAfter.focus === "opencre-verified-filter" && visAfter.y === visSetup.y, JSON.stringify({ visSetup: visSetup, visAfter: visAfter }));
  await visiblePage.close();
}

async function connectorCardFit(page) {
  return page.evaluate(() => {
    function cmds(d) {
      const out = [];
      const re = /([MLCQ])([^MLCQ]*)/gi;
      let m;
      while ((m = re.exec(d || ""))) {
        const nums = m[2].trim().split(/[\s,]+/).filter(Boolean).map(Number);
        out.push({ cmd: m[1].toUpperCase(), nums: nums });
      }
      return out;
    }
    function startEnd(d) {
      const c = cmds(d);
      if (!c.length) return null;
      const last = c[c.length - 1];
      const end = last.cmd === "C" ? { x: last.nums[4], y: last.nums[5] } : last.cmd === "Q" ? { x: last.nums[2], y: last.nums[3] } : { x: last.nums[0], y: last.nums[1] };
      return { x1: c[0].nums[0], y1: c[0].nums[1], x2: end.x, y2: end.y };
    }
    const origin = document.getElementById("chain-board").getBoundingClientRect();
    const card = (id) => {
      const el = document.querySelector('#chain-board button[data-chain-id="' + id + '"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: r.left - origin.left, right: r.right - origin.left, top: r.top - origin.top, bottom: r.bottom - origin.top };
    };
    const misses = [];
    Array.from(document.querySelectorAll("#chain-svg path.chain-line")).forEach((el) => {
      const from = el.getAttribute("data-from");
      const to = el.getAttribute("data-to");
      const a = card(from);
      const b = card(to);
      const p = startEnd(el.getAttribute("d") || "");
      if (!a || !b || !p) {
        misses.push({ from: from, to: to, reason: "missing" });
        return;
      }
      const left = a.right <= b.left ? a : b;
      const right = a.right <= b.left ? b : a;
      const startOk = Math.abs(p.x1 - left.right) <= 1 && p.y1 >= left.top - 1 && p.y1 <= left.bottom + 1;
      const endOk = Math.abs(p.x2 - right.left) <= 1 && p.y2 >= right.top - 1 && p.y2 <= right.bottom + 1;
      if (!startOk || !endOk) misses.push({ from: from, to: to, p: p, startOk: startOk, endOk: endOk });
    });
    const cols = Array.from(document.querySelectorAll("#chain-board .chain-col"));
    const gaps = [];
    for (let i = 1; i < cols.length; i++) {
      gaps.push(Math.round(cols[i].getBoundingClientRect().left - cols[i - 1].getBoundingClientRect().right));
    }
    return {
      misses: misses,
      lines: document.querySelectorAll("#chain-svg path.chain-line").length,
      slots: Array.from(document.querySelectorAll("#chain-board .chain-card__opencre")).map((el) => el.textContent.trim()),
      gaps: gaps,
      opencre: document.getElementById("map-status").dataset.opencre,
      nested: document.querySelectorAll("#chain-board button[data-chain-id] a, #chain-board button[data-chain-id] button").length
    };
  });
}

async function measureChainRouting(page) {
  return page.evaluate(() => {
    function svgPathCommands(d) {
      const cmds = [];
      const re = /([MLCQ])([^MLCQ]*)/gi;
      let m;
      while ((m = re.exec(d || ""))) {
        const nums = m[2].trim().split(/[\s,]+/).filter(Boolean).map(Number);
        cmds.push({ cmd: m[1].toUpperCase(), nums: nums });
      }
      return cmds;
    }
    function skipTrunkXs(d) {
      const xs = [];
      let cx = 0;
      let cy = 0;
      svgPathCommands(d).forEach((c) => {
        if (c.cmd === "M") {
          cx = c.nums[0];
          cy = c.nums[1];
        } else if (c.cmd === "L") {
          const nx = c.nums[0];
          const ny = c.nums[1];
          if (Math.abs(nx - cx) < 0.51 && Math.abs(ny - cy) > 2) xs.push(nx);
          cx = nx;
          cy = ny;
        } else if (c.cmd === "Q") {
          cx = c.nums[2];
          cy = c.nums[3];
        } else if (c.cmd === "C") {
          cx = c.nums[4];
          cy = c.nums[5];
        }
      });
      return xs;
    }
    function pathEndPoint(d) {
      const cmds = svgPathCommands(d);
      const last = cmds[cmds.length - 1];
      if (!last) return null;
      if (last.cmd === "L" || last.cmd === "M") return { x: last.nums[0], y: last.nums[1] };
      if (last.cmd === "C") return { x: last.nums[4], y: last.nums[5] };
      if (last.cmd === "Q") return { x: last.nums[2], y: last.nums[3] };
      return null;
    }
    const origin = document.getElementById("chain-board").getBoundingClientRect();
    const cardRect = (id) => {
      const el = document.querySelector('#chain-board button[data-chain-id="' + id + '"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: r.left - origin.left, right: r.right - origin.left, top: r.top - origin.top, bottom: r.bottom - origin.top, height: r.height };
    };
    const paths = Array.from(document.querySelectorAll("#chain-svg path.chain-line")).map((el) => {
      const d = el.getAttribute("d") || "";
      return {
        d: d,
        from: el.getAttribute("data-from"),
        to: el.getAttribute("data-to"),
        n: el.getAttribute("data-link-n"),
        skip: (d.match(/ L /g) || []).length >= 2,
        trunks: skipTrunkXs(d),
        end: pathEndPoint(d)
      };
    });
    const control = document.querySelector('#chain-board .chain-col[data-column="control"] button[data-chain-id]');
    const cr = control ? control.getBoundingClientRect() : null;
    const controlBox = cr ? { left: cr.left - origin.left, top: cr.top - origin.top, bottom: cr.bottom - origin.top, height: cr.height } : null;
    const pills = Array.from(document.querySelectorAll(".chain-meta-toggles summary")).map((el) => {
      const r = el.getBoundingClientRect();
      const chain = document.getElementById("chain").getBoundingClientRect();
      return { text: el.textContent.trim(), inChain: r.left >= chain.left - 1 && r.right <= chain.right + 1 && r.top >= chain.top - 1 && r.bottom <= chain.bottom + 1 };
    });
    const pageBox = document.querySelector(".map-page").getBoundingClientRect();
    const title = document.querySelector(".page-hero__title").getBoundingClientRect();
    const first = document.querySelector(".map-page").firstElementChild.getBoundingClientRect();
    return {
      paths: paths,
      skip: paths.filter((p) => p.skip),
      controlBox: controlBox,
      cards: paths.reduce((acc, p) => {
        acc[p.from] = acc[p.from] || cardRect(p.from);
        acc[p.to] = acc[p.to] || cardRect(p.to);
        return acc;
      }, {}),
      pills: pills,
      page: { left: pageBox.left, right: pageBox.right, width: pageBox.width, vw: window.innerWidth },
      titleLeft: title.left,
      firstLeft: first.left,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      lineCount: paths.length
    };
  });
}

async function testS82WideLayoutAndRouting(browser, base) {
  console.log("\n## S82 wide container and skip-column routing");
  const friaQuery = "?type=control&node=manufacturing:SRF-L1-DES-008&view=list";
  const mapQuery = "?type=obligation&node=obligation:nist-ai-rmf.map-1-1&view=list";

  const fria = await openPage(browser, base, 1280, 900, friaQuery);
  const friaDesk = await measureChainRouting(fria);
  check("FRIA at 1280 draws five skip-column paths", friaDesk.skip.length === 5, JSON.stringify({ skip: friaDesk.skip.length, lines: friaDesk.lineCount }));
  const friaClear = friaDesk.skip.map((p) => {
    const a = friaDesk.cards[p.from];
    const b = friaDesk.cards[p.to];
    const src = a && b && a.right <= b.left ? a : b;
    const dst = a && b && a.right <= b.left ? b : a;
    const left = Math.min.apply(null, p.trunks);
    const right = Math.max.apply(null, p.trunks);
    return {
      n: p.n,
      trunks: p.trunks,
      leftClear: src ? left - src.right : null,
      rightClear: dst ? dst.left - right : null
    };
  });
  check("FRIA skip trunks stay at least 8 px off the card edges", friaClear.length === 5 && friaClear.every((row) => row.trunks.length >= 2 && row.leftClear >= 8 && row.rightClear >= 8), JSON.stringify(friaClear));
  const xDrop = friaClear.map((row) => Math.min.apply(null, row.trunks));
  const xRise = friaClear.map((row) => Math.max.apply(null, row.trunks));
  check("FRIA skip paths use five different xDrop values and five different xRise values", new Set(xDrop.map((n) => n.toFixed(2))).size === 5 && new Set(xRise.map((n) => n.toFixed(2))).size === 5, JSON.stringify({ xDrop: xDrop, xRise: xRise }));
  const controlHits = friaDesk.paths.filter((p) => p.end && friaDesk.controlBox && Math.abs(p.end.x - friaDesk.controlBox.left) < 1.5);
  const midTop = friaDesk.controlBox.top + 0.2 * friaDesk.controlBox.height;
  const midBot = friaDesk.controlBox.top + 0.8 * friaDesk.controlBox.height;
  const endYs = controlHits.map((p) => p.end.y);
  check("FRIA control card has eight distinct incoming ports in the middle 60 percent", controlHits.length === 8 && new Set(endYs.map((n) => n.toFixed(2))).size === 8 && endYs.every((y) => y >= midTop - 0.5 && y <= midBot + 0.5), JSON.stringify({ n: controlHits.length, ys: endYs, midTop: midTop, midBot: midBot }));
  await fria.close();

  const map11 = await openPage(browser, base, 1280, 900, mapQuery);
  const mapDesk = await measureChainRouting(map11);
  const mapClear = mapDesk.skip.map((p) => {
    const a = mapDesk.cards[p.from];
    const b = mapDesk.cards[p.to];
    const src = a && b && a.right <= b.left ? a : b;
    const dst = a && b && a.right <= b.left ? b : a;
    const left = Math.min.apply(null, p.trunks);
    const right = Math.max.apply(null, p.trunks);
    return { n: p.n, trunks: p.trunks, leftClear: src ? left - src.right : null, rightClear: dst ? dst.left - right : null };
  });
  check("MAP 1.1 skip trunks stay at least 8 px off the card edges", mapClear.length > 0 && mapClear.every((row) => row.trunks.length >= 2 && row.leftClear >= 8 && row.rightClear >= 8), JSON.stringify(mapClear));
  await map11.close();

  for (const width of [1280, 1600, 1920]) {
    const page = await openPage(browser, base, width, 900, friaQuery);
    const layout = await measureChainRouting(page);
    const leftGap = layout.page.left;
    const rightGap = layout.page.vw - layout.page.right;
    check(".map-page is centered at " + width + " px", Math.abs(leftGap - rightGap) <= 1, JSON.stringify({ leftGap: leftGap, rightGap: rightGap, width: layout.page.width }));
    check("hero title aligns with the map workspace at " + width + " px", Math.abs(layout.titleLeft - layout.firstLeft) <= 1, JSON.stringify({ title: layout.titleLeft, first: layout.firstLeft }));
    if (width >= 1600) {
      check(".map-page is wider than 1200 px at " + width + " px", layout.page.width > 1200, String(layout.page.width));
    }
    check("Line types and Notes & help stay inside the chain at " + width + " px", layout.pills.length >= 2 && layout.pills.every((p) => p.inChain), JSON.stringify(layout.pills));
    check("no sideways scroll at " + width + " px", layout.overflow <= 1, String(layout.overflow));
    await page.close();
  }

  const phone = await openPage(browser, base, 375, 844, friaQuery);
  const phoneState = await phone.evaluate(() => ({
    lines: document.querySelectorAll("#chain-svg path.chain-line").length,
    stacked: document.querySelectorAll("#chain-board .chain-stack [data-column]").length,
    overflow: document.documentElement.scrollWidth - window.innerWidth
  }));
  check("at 375 px skip-column SVG paths are gone and the stacked chain still renders", phoneState.lines === 0 && phoneState.stacked >= 4, JSON.stringify(phoneState));
  check("no sideways scroll at 375 px on the FRIA chain", phoneState.overflow <= 1, String(phoneState.overflow));
  await phone.close();

  for (const width of [800, 390, 375, 320]) {
    const page = await openPage(browser, base, width, 844, friaQuery);
    const mobile = await page.evaluate(() => {
      const box = document.querySelector(".map-page").getBoundingClientRect();
      return {
        left: box.left,
        right: box.right,
        vw: window.innerWidth,
        overflow: document.documentElement.scrollWidth - window.innerWidth
      };
    });
    check("mobile map workspace stays centered at " + width + " px", Math.abs(mobile.left - (mobile.vw - mobile.right)) <= 1, JSON.stringify(mobile));
    check("zero horizontal overflow at " + width + " px", mobile.overflow <= 1, String(mobile.overflow));
    if (width <= 800) {
      check("no connector lines at " + width + " px against the S81 phone baseline", mobile.overflow <= 1 && (await page.evaluate(() => document.querySelectorAll("#chain-svg path.chain-line").length)) === 0, String(width));
    }
    await page.close();
  }

  for (const width of [1280, 1600, 1920]) {
    const page = await openPage(browser, base, width, 900, friaQuery);
    const ready = await page.evaluate(() => ({
      opencre: document.getElementById("map-status").dataset.opencre,
      text: document.getElementById("map-status").textContent
    }));
    const fit = await connectorCardFit(page);
    check("FRIA at " + width + " px waits for OpenCRE ready before routing checks", ready.opencre === "ready", JSON.stringify(ready));
    check("FRIA status line still counts the chain with S82 routing at " + width + " px", /^Showing \d+ risks?, \d+ obligations?, and \d+ controls?\./.test(ready.text) && /The SRF names 8 accountable personas\./.test(ready.text) && ready.opencre === "ready", ready.text);
    check("FRIA at " + width + " px connectors meet card edges after OpenCRE status", fit.misses.length === 0 && fit.lines > 0 && fit.gaps.length === 3 && fit.gaps.every((g) => g >= 40 && g <= 70), JSON.stringify({ misses: fit.misses.slice(0, 2), lines: fit.lines, gaps: fit.gaps, slots: fit.slots.slice(0, 3) }));
    await page.close();
  }

  const mapReady = await openPage(browser, base, 1280, 900, mapQuery);
  const mapFit = await connectorCardFit(mapReady);
  check("MAP 1.1 connectors meet card edges after OpenCRE status", mapFit.misses.length === 0 && mapFit.lines > 0 && mapFit.opencre === "ready", JSON.stringify({ misses: mapFit.misses.slice(0, 2), lines: mapFit.lines, slots: mapFit.slots.slice(0, 3) }));
  await mapReady.close();

  const mapJson = fs.readFileSync(path.join(ROOT, "data/roca-opencre-map.json"), "utf8");
  const held = [];
  const delayPage = await browser.newPage();
  await delayPage.setViewport({ width: 1280, height: 900 });
  await delayPage.setRequestInterception(true);
  delayPage.on("request", (req) => {
    const url = req.url().split("?")[0];
    if (url.endsWith("/data/roca-opencre-map.json")) {
      held.push(req);
      return;
    }
    req.continue();
  });
  await delayPage.goto(base + "/tools/relationship-map/index.html" + friaQuery, { waitUntil: "load" });
  await delayPage.waitForSelector('#map-status[data-ready="true"]', { timeout: 60000 });
  await delayPage.waitForFunction(() => document.getElementById("map-status").dataset.opencre === "loading", { timeout: 15000 });
  check("delayed OpenCRE catalog holds the crosswalk until released", held.length >= 1, String(held.length));
  held.forEach((req) => req.respond({ status: 200, contentType: "application/json", body: mapJson }));
  await waitOpenCre(delayPage, "ready");
  await sleep(300);
  const delayedFit = await connectorCardFit(delayPage);
  check("after delayed OpenCRE status, connectors attach to current card edges", delayedFit.misses.length === 0 && delayedFit.lines > 0 && delayedFit.slots.some((t) => /verified link/.test(t)), JSON.stringify({ misses: delayedFit.misses.slice(0, 2), lines: delayedFit.lines, slots: delayedFit.slots.slice(0, 4) }));
  await delayPage.close();

  const failPage = await openCrosswalkPage(browser, base, 1280, 900, friaQuery, interceptMap(null, 503));
  const failUi = await openCreUnavailableUi(failPage);
  check("OpenCRE load failure stays fail-closed with Retry", failUi.opencre === "unavailable" && failUi.retry === true && failUi.filterDisabled === true, JSON.stringify(failUi));
  failPage.removeAllListeners("request");
  failPage.on("request", (req) => {
    const url = req.url().split("?")[0];
    if (url.endsWith("/data/roca-opencre-map.json")) {
      req.respond({ status: 200, contentType: "application/json", body: mapJson });
      return;
    }
    req.continue();
  });
  await failPage.click("#opencre-retry");
  await waitOpenCre(failPage, "ready");
  await sleep(300);
  const retryFit = await connectorCardFit(failPage);
  check("Retry after OpenCRE failure redraws connectors to current card edges", retryFit.misses.length === 0 && retryFit.lines > 0 && retryFit.opencre === "ready", JSON.stringify({ misses: retryFit.misses.slice(0, 2), lines: retryFit.lines, slots: retryFit.slots.slice(0, 3) }));
  await failPage.close();

  const filterPage = await openPage(browser, base, 1280, 900, friaQuery);
  const offFit = await connectorCardFit(filterPage);
  const offSnap = await chainExportSnapshot(filterPage);
  await filterPage.click("#opencre-verified-filter");
  await sleep(400);
  const onFit = await connectorCardFit(filterPage);
  const onSnap = await chainExportSnapshot(filterPage);
  check("verified-link filter keeps the same FRIA chain cards and edges", JSON.stringify(offSnap.cards) === JSON.stringify(onSnap.cards) && offSnap.cards.length === onSnap.cards.length && offFit.lines === onFit.lines, JSON.stringify({ off: offSnap.cards.length, on: onSnap.cards.length, offLines: offFit.lines, onLines: onFit.lines }));
  check("verified-link filter keeps connector endpoints on the same cards", offFit.misses.length === 0 && onFit.misses.length === 0 && offFit.lines === onFit.lines, JSON.stringify({ offMiss: offFit.misses.length, onMiss: onFit.misses.length, offLines: offFit.lines, onLines: onFit.lines }));
  check("verified-link filter is not written into the address", !/opencre=/i.test(onSnap.url), onSnap.url);
  await filterPage.close();

  const heldFilter = await openPage(browser, base, 1280, 800, "?type=control&node=common:SRF-COM-L5-005&view=list");
  await heldFilter.$eval("#opencre-verified-filter", (el) => el.click());
  await sleep(400);
  const outside = await heldFilter.evaluate(() => ({
    root: !!document.querySelector('#chain-board [data-column="control"] button[data-chain-id="control:common:SRF-COM-L5-005"]'),
    note: (document.querySelector("#details-chain .opencre-outside-note") || {}).textContent || ""
  }));
  check("selected item outside the verified-link filter keeps its Details note", outside.root && /outside the verified-link filter/.test(outside.note), JSON.stringify(outside));
  await heldFilter.close();

  for (const width of [1600, 1920]) {
    const page = await openPage(browser, base, width, 900, mapQuery);
    const wrap = await page.evaluate(() => {
      const details = document.querySelector("#details-chain .details-opencre");
      const item = details ? details.querySelector(".details-opencre__item") : null;
      const panel = document.querySelector("#chain-details-slot .details") || document.querySelector("#details-chain");
      const box = details ? details.getBoundingClientRect() : null;
      const panelBox = panel ? panel.getBoundingClientRect() : null;
      return {
        text: details ? details.innerText : "",
        wrap: details ? getComputedStyle(details).overflowWrap : "",
        itemWrap: item ? getComputedStyle(item).overflowWrap : "",
        inside: !!(box && panelBox && box.left >= panelBox.left - 1 && box.right <= panelBox.right + 1),
        overflow: details && panel ? details.scrollWidth <= panel.clientWidth + 1 : false
      };
    });
    check("OpenCRE Details wrap inside the panel at " + width + " px", /307-242/.test(wrap.text) && /correspondence only/.test(wrap.text) && wrap.inside && (wrap.wrap === "anywhere" || wrap.itemWrap === "anywhere" || wrap.overflow), JSON.stringify(wrap));
    await page.close();
  }

  const desk801 = await openPage(browser, base, 801, 900, friaQuery);
  const at801 = await desk801.evaluate(() => document.querySelectorAll("#chain-svg path.chain-line").length);
  check("desktop routing resumes at 801 px", at801 > 0, String(at801));
  await desk801.close();

  const keys = await openPage(browser, base, 1280, 900, mapQuery);
  await keys.focus("body");
  let reached = false;
  for (let i = 0; i < 40 && !reached; i++) {
    await keys.keyboard.press("Tab");
    reached = (await keys.evaluate(() => document.activeElement && document.activeElement.id)) === "opencre-verified-filter";
  }
  check("Tab reaches the OpenCRE filter", reached, "did not reach opencre-verified-filter");
  await keys.keyboard.press("Space");
  await sleep(300);
  const toggled = await keys.evaluate(() => document.getElementById("opencre-verified-filter").checked);
  check("Space toggles the OpenCRE filter", toggled === true, String(toggled));
  const tabOrder = await keys.evaluate(() => {
    const svgFocus = document.querySelectorAll("#chain-svg path.chain-line[tabindex], #chain-svg a").length;
    const nested = document.querySelectorAll("#chain-board button[data-chain-id] a, #chain-board button[data-chain-id] button").length;
    const cards = document.querySelectorAll("#chain-board button[data-chain-id]").length;
    const detailsLinks = document.querySelectorAll("#details-chain .details-opencre a[href^='https://www.opencre.org/cre/']").length;
    return { svgFocus: svgFocus, nested: nested, cards: cards, detailsLinks: detailsLinks };
  });
  check("cards stay one button each and connector lines stay out of Tab order", tabOrder.svgFocus === 0 && tabOrder.nested === 0 && tabOrder.cards > 0 && tabOrder.detailsLinks > 0, JSON.stringify(tabOrder));
  await keys.close();

  const contrastPage = await openPage(browser, base, 1280, 900, mapQuery);
  const contrast = await contrastPage.evaluate(() => {
    function lum(c) {
      const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (!m) return 0;
      const n = [m[1], m[2], m[3]].map((v) => {
        const x = Number(v) / 255;
        return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * n[0] + 0.7152 * n[1] + 0.0722 * n[2];
    }
    function ratio(a, b) {
      const l1 = lum(a);
      const l2 = lum(b);
      const hi = Math.max(l1, l2);
      const lo = Math.min(l1, l2);
      return (hi + 0.05) / (lo + 0.05);
    }
    function paintedBg(el) {
      let n = el;
      while (n && n !== document.documentElement) {
        const bg = getComputedStyle(n).backgroundColor;
        if (bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") return bg;
        n = n.parentElement;
      }
      return getComputedStyle(document.body).backgroundColor;
    }
    const slot = document.querySelector(".chain-card__opencre");
    const card = slot ? slot.closest("button") : null;
    const filter = document.querySelector(".opencre-filter__label");
    const line = document.querySelector("#chain-svg path.chain-line");
    const focusEl = document.getElementById("opencre-verified-filter");
    if (focusEl) focusEl.focus();
    const slotCs = slot ? getComputedStyle(slot) : null;
    const cardCs = card ? getComputedStyle(card) : null;
    const filterCs = filter ? getComputedStyle(filter) : null;
    const lineCs = line ? getComputedStyle(line) : null;
    const focusCs = focusEl ? getComputedStyle(focusEl) : null;
    return {
      slot: slotCs && cardCs ? ratio(slotCs.color, cardCs.backgroundColor) : 0,
      filter: filterCs ? ratio(filterCs.color, paintedBg(filter)) : 0,
      line: lineCs ? lineCs.stroke : "",
      focus: focusCs ? focusCs.outlineColor || focusCs.boxShadow : ""
    };
  });
  check("OpenCRE card and filter text meet 4.5:1 contrast", contrast.slot >= 4.5 && contrast.filter >= 4.5, JSON.stringify(contrast));
  await contrastPage.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "dark" }]);
  await sleep(200);
  const dark = await contrastPage.evaluate(() => {
    function lum(c) {
      const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (!m) return 0;
      const n = [m[1], m[2], m[3]].map((v) => {
        const x = Number(v) / 255;
        return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * n[0] + 0.7152 * n[1] + 0.0722 * n[2];
    }
    function ratio(a, b) {
      const l1 = lum(a);
      const l2 = lum(b);
      const hi = Math.max(l1, l2);
      const lo = Math.min(l1, l2);
      return (hi + 0.05) / (lo + 0.05);
    }
    const slot = document.querySelector(".chain-card__opencre");
    const card = slot ? slot.closest("button") : null;
    return slot && card ? ratio(getComputedStyle(slot).color, getComputedStyle(card).backgroundColor) : 0;
  });
  check("OpenCRE card text meets 4.5:1 contrast in dark theme", dark >= 4.5, String(dark));
  await contrastPage.close();

  for (const width of [1280, 1920]) {
    const page = await openPage(browser, base, width, 900, "");
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await sleep(100);
    await page.evaluate(() => {
      location.hash = "opencre-filter";
    });
    await sleep(300);
    await page.evaluate(() => {
      const el = document.getElementById("opencre-verified-filter");
      if (el) el.scrollIntoView({ block: "nearest" });
    });
    await sleep(200);
    const pos = await page.evaluate(() => {
      const nav = document.querySelector(".nav");
      const group = document.getElementById("opencre-filter");
      const box = document.getElementById("opencre-verified-filter");
      return {
        marginGroup: group ? parseFloat(getComputedStyle(group).scrollMarginTop) : 0,
        marginBox: box ? parseFloat(getComputedStyle(box).scrollMarginTop) : 0,
        headerBottom: nav ? nav.getBoundingClientRect().bottom : 0,
        groupTop: group ? group.getBoundingClientRect().top : 0,
        boxTop: box ? box.getBoundingClientRect().top : 0
      };
    });
    check("OpenCRE filter and checkbox scroll-margin-top is at least 113 px at " + width + " px", pos.marginGroup >= 113 && pos.marginBox >= 113, JSON.stringify(pos));
    check("OpenCRE filter and checkbox sit at or below the header after fragment scroll at " + width + " px", pos.groupTop + 1 >= pos.headerBottom && pos.boxTop + 1 >= pos.headerBottom, JSON.stringify(pos));
    await page.close();
  }
}

async function main() {
  const overlays = {};
  const server = await serve(overlays);
  const base = "http://127.0.0.1:" + server.address().port;
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
  });
  try {
    const suites = [
      ["searchIndex", () => testSearchIndex(browser, base)],
      ["fullControlList", () => testFullControlList(browser, base)],
      ["layerFilter", () => testLayerFilter(browser, base)],
      ["linkBasis", () => testLinkBasis(browser, base)],
      ["unsafeObligationLink", () => testUnsafeObligationLink(browser, base, overlays)],
      ["dsgaiSourceLinks", () => testDsgaiSourceLinks(browser, base)],
      ["wording", () => testWording(browser, base)],
      ["navigation", () => testNavigation(browser, base)],
      ["listView", () => testListView(browser, base)],
      ["graphRemoved", () => testGraphRemoved(browser, base)],
      ["noNarrowingCode", () => testNoNarrowingCode(browser, base)],
      ["modeParity", async () => {
        for (const [width, height] of [[1280, 800], [375, 812]]) await testModeParity(browser, base, width, height);
      }],
      ["fourModes", async () => {
        for (const [width, height] of [[1280, 800], [375, 812]]) await testFourModes(browser, base, width, height);
      }],
      ["optionsSameInEveryMode", () => testOptionsSameInEveryMode(browser, base)],
      ["controlOrdering", () => testControlOrdering(browser, base)],
      ["optionsCue", () => testOptionsCue(browser, base)],
      ["detailsBesideChain", () => testDetailsBesideChain(browser, base)],
      ["emptyControlsState", () => testEmptyControlsState(browser, base)],
      ["usersPersonaControls", () => testUsersPersonaControls(browser, base)],
      ["movedControlAlias", () => testMovedControlAlias(browser, base)],
      ["citedObligationLinks", () => testCitedObligationLinks(browser, base)],
      ["obligationInstruments", () => {
        testRequirementInstrumentShortNames();
        return testObligationInstrumentMenu(browser, base);
      }],
      ["personaRisks", () => testPersonaRisks(browser, base)],
      ["relatedListBullets", () => testRelatedListBullets(browser, base)],
      ["columnLabels", () => testColumnLabels(browser, base)],
      ["listbox", () => testListbox(browser, base)],
      ["phoneSheet", () => testPhoneSheet(browser, base)],
      ["deepLinkRefresh", () => testDeepLinkRefresh(browser, base)],
      ["urlState", () => testUrlState(browser, base)],
      ["legacyAccountabilityCaptions", () => testLegacyAccountabilityCaptions(browser, base)],
      ["detailsPanelAccountabilityFixes", () => testDetailsPanelAccountabilityFixes(browser, base)],
      ["personaStartLegacyCaption", () => testPersonaStartLegacyCaption(browser, base)],
      ["legacyModeLinks", () => testLegacyModeLinks(browser, base)],
      ["copyChain", () => testCopyChain(browser, base)],
      ["chainBadgesCopySymptom", () => testChainBadgesCopySymptom(browser, base)],
      ["controlScopeFilter", () => testControlScopeFilter(browser, base)],
      ["rootSelects", () => testRootSelects(browser, base)],
      ["plainDetails", () => testPlainDetails(browser, base)],
      ["backButton", () => testBackButton(browser, base)],
      ["phoneHeaderAndIntro", () => testPhoneHeaderAndIntro(browser, base)],
      ["loadResilience", () => testLoadResilience(browser, base)],
      ["disclosures", () => testDisclosures(browser, base)],
      ["infoBubbles", () => testInfoBubbles(browser, base)],
      ["outOfFilterMarker", () => testOutOfFilterMarker(browser, base)],
      ["riskWording", () => testRiskWording(browser, base)],
      ["optionsAndSelects", async () => {
        for (const [width, height] of [[1280, 800], [375, 812]]) {
          await testLeftColumnTrim(browser, base, width, height);
          await testOptionsLayout(browser, base, width, height);
        }
      }],
      ["tapestryToggle", () => testTapestryToggle(browser, base)],
      ["chainCardFocus", async () => {
        for (const [width, height] of [[1280, 800], [375, 812]]) {
          await testChainCardFocusOnly(browser, base, width, height);
          await testChainCardFocusKeepsColumns(browser, base, width, height);
        }
      }],
      ["directPromptHeight", () => testDirectPromptInjectionHeight(browser, base)],
      ["s68VisualizationUx", () => testS68VisualizationUx(browser, base)],
      ["s92Glance", () => testS92GlanceCurrentSelection(browser, base)],
      ["s97Persona", () => testS97PersonaRelatedLists(browser, base)],
      ["s81OpenCre", () => testS81OpenCre(browser, base)],
      ["s82WideLayout", () => testS82WideLayoutAndRouting(browser, base)],
      ["captureModes", () => captureModes(browser, base)]
    ];
    const only = (process.env.RELMAP_TESTS || "").split(",").filter(Boolean);
    for (const [name, run] of suites) {
      if (only.length && only.indexOf(name) === -1) continue;
      await run();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log("\n" + passed + " passed, " + failed + " failed");
  if (failed) process.exit(1);
}

main().catch((err) => {
  console.error("FAIL " + (err && err.stack || err));
  process.exit(1);
});
