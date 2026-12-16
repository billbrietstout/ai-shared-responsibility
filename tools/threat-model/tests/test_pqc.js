// Data and render checks for the PQC lens.
// Run: node tests/test_pqc.js   (from tools/threat-model)
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { JSDOM } = require("jsdom");

const DIR = path.join(__dirname, "..");
const ROOT = path.join(DIR, "..", "..");
const htmlPath = path.join(DIR, "index.html");
const html = fs.readFileSync(htmlPath, "utf8");
const example = JSON.parse(fs.readFileSync(path.join(DIR, "example-o2c.json"), "utf8"));
const touch = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "pqc-touchpoints.json"), "utf8"));
const timeline = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "pqc-timeline.json"), "utf8"));

let pass = 0, fail = 0, pending = 0, started = false;
function finish() {
  if (!started || pending !== 0) return;
  console.log(pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
}
function test(name, fn) {
  pending++;
  const done = (err) => {
    if (err) { fail++; console.log("FAIL " + name + "\n     " + (err.stack || err.message)); }
    else { pass++; console.log("ok   " + name); }
    pending--;
    finish();
  };
  try {
    const out = fn();
    if (out && typeof out.then === "function") out.then(() => done(), done);
    else done();
  } catch (e) { done(e); }
}

function idsOf(list, key) {
  const out = {};
  (list || []).forEach((row) => { out[row[key] || row.id] = true; });
  return out;
}

const NEW_SYSTEMS = [
  { systemId: "sys.case-agentic", exampleFile: "example-case.json", rowCount: 11 },
  { systemId: "sys.case-ai-saas", exampleFile: "example-case-saas.json", rowCount: 14 },
  { systemId: "sys.h2r-agentic", exampleFile: "example-h2r.json", rowCount: 12 },
  { systemId: "sys.i2r-agentic", exampleFile: "example-i2r.json", rowCount: 11 },
  { systemId: "sys.l2o-agentic", exampleFile: "example-l2o.json", rowCount: 11 },
  { systemId: "sys.p2f-agentic", exampleFile: "example-p2f.json", rowCount: 11 },
  { systemId: "sys.p2p-agentic", exampleFile: "example-p2p.json", rowCount: 11 },
  { systemId: "sys.q2a-saas", exampleFile: "example-q2a.json", rowCount: 14 },
  { systemId: "sys.r2f-agentic", exampleFile: "example-r2f.json", rowCount: 11 },
  { systemId: "sys.r2r-agentic", exampleFile: "example-r2r.json", rowCount: 11 },
];

function assertTouchpointIdsExist(example, rows, label) {
  const comps = idsOf(example.components, "id");
  const rels = idsOf(example.relationships, "id");
  rows.forEach((tp) => {
    (tp.target_ids || []).forEach((id) => {
      assert.ok(comps[id] || rels[id], label + " " + tp.id + " target " + id);
    });
    (tp.node_ids || []).forEach((id) => assert.ok(comps[id], label + " " + tp.id + " node " + id));
    (tp.link_ids || []).forEach((id) => assert.ok(rels[id], label + " " + tp.id + " link " + id));
  });
}

function assertSystemTouchpointRules(rows, label) {
  const gaps = rows.filter((tp) => tp.priority === "gap");
  assert.strictEqual(gaps.length, 1, label + " gap count");
  assert.strictEqual(gaps[0].id, "tp.inventory", label);
  const seen = {};
  rows.forEach((tp) => {
    assert.ok(!seen[tp.id], label + " duplicate " + tp.id);
    seen[tp.id] = true;
    if (tp.accountable == null) assert.strictEqual(tp.accountable_note, "unsourced", label + " " + tp.id);
    if (tp.reading === "site") assert.strictEqual(tp.id, "tp.models", label + " " + tp.id);
  });
}

test("both JSON files parse and O2C ids exist", () => {
  assert.strictEqual(touch.pqc_touchpoints_version, "0.1.0-draft");
  assert.strictEqual(timeline.pqc_timeline_version, "0.1.0-draft");
  assert.strictEqual(typeof timeline.p1_secrecy_year, "number");
  const comps = idsOf(example.components, "id");
  const rels = idsOf(example.relationships, "id");
  const rows = touch.systems["sys.o2c-agentic"].touchpoints;
  rows.forEach((tp) => {
    (tp.target_ids || []).forEach((id) => {
      assert.ok(comps[id] || rels[id], tp.id + " target " + id);
    });
    (tp.node_ids || []).forEach((id) => assert.ok(comps[id], tp.id + " node " + id));
    (tp.link_ids || []).forEach((id) => assert.ok(rels[id], tp.id + " link " + id));
  });
});

test("O2C has 11 rows, inbound docs, and no rel.f1", () => {
  const rows = touch.systems["sys.o2c-agentic"].touchpoints;
  assert.strictEqual(rows.length, 11);
  assert.ok(rows.some((tp) => tp.id === "tp.inbound-docs"));
  rows.forEach((tp) => {
    const bag = (tp.target_ids || []).concat(tp.node_ids || []).concat(tp.link_ids || []);
    assert.ok(bag.indexOf("rel.f1") < 0, tp.id);
  });
});

test("site reading, unsourced note, and the rel.f17 tier", () => {
  const rows = touch.systems["sys.o2c-agentic"].touchpoints;
  const models = rows.filter((tp) => tp.id === "tp.models")[0];
  assert.strictEqual(models.reading, "site");
  rows.forEach((tp) => {
    if (tp.accountable == null) assert.strictEqual(tp.accountable_note, "unsourced", tp.id);
  });
  const f17 = rows.filter((tp) => tp.id === "tp.f17")[0];
  assert.strictEqual(f17.priority, "P1");
  assert.strictEqual(f17.provisional, true);
  assert.strictEqual(f17.why, "P1 because this signer or verifier cannot be replaced in place.");
  assert.strictEqual(f17.tier_basis, "example_assumption");
  assert.strictEqual(f17.facts.replaceable_in_place, false);
  assert.strictEqual(f17.facts_basis.replaceable_in_place.basis, "example_assumption");
  assert.strictEqual(f17.facts_basis.replaceable_in_place.label, "Example assumption (site reading, not CoSAI or NIST text)");
});

test("remaining examples: ids, row counts, and touchpoint rules", () => {
  NEW_SYSTEMS.forEach(({ systemId, exampleFile, rowCount }) => {
    const ex = JSON.parse(fs.readFileSync(path.join(DIR, exampleFile), "utf8"));
    const rows = touch.systems[systemId].touchpoints;
    assert.strictEqual(rows.length, rowCount, systemId);
    assertTouchpointIdsExist(ex, rows, systemId);
    assertSystemTouchpointRules(rows, systemId);
  });
});

test("pqc-touchpoints.json has no em dash or en dash", () => {
  const raw = fs.readFileSync(path.join(ROOT, "data", "pqc-touchpoints.json"), "utf8");
  assert.ok(raw.indexOf("\u2014") < 0, "em dash");
  assert.ok(raw.indexOf("\u2013") < 0, "en dash");
});

test("federal timeline rows omit status; deprecation and disallowed keep it", () => {
  const byId = {};
  timeline.entries.forEach((e) => { byId[e.id] = e; });
  assert.strictEqual(byId["federal-key-establishment"].status, undefined);
  assert.strictEqual(byId["federal-signatures"].status, undefined);
  assert.strictEqual(byId.deprecation.status, "subject to change");
  assert.strictEqual(byId.disallowed.status, "subject to change");
});

test("index.html has no hard-coded NIST year", () => {
  const visible = html.replace(/<script type="application\/json"[\s\S]*?<\/script>/g, "");
  assert.ok(visible.indexOf("2030") < 0, "2030");
  assert.ok(visible.indexOf("2035") < 0, "2035");
  assert.ok(html.indexOf("2030") < 0 && html.indexOf("2035") < 0);
});

function mockFetch(calls) {
  return function (url) {
    const target = String(url);
    calls.push(target);
    let file = null;
    if (target.indexOf("pqc-touchpoints.json") >= 0) file = path.join(ROOT, "data", "pqc-touchpoints.json");
    else if (target.indexOf("pqc-timeline.json") >= 0) file = path.join(ROOT, "data", "pqc-timeline.json");
    else return Promise.reject(new Error("unexpected " + target));
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    return Promise.resolve({ ok: true, json: () => Promise.resolve(data) });
  };
}

function openPage(hash) {
  const calls = [];
  const dom = new JSDOM(html, {
    runScripts: "dangerously",
    pretendToBeVisual: true,
    url: "http://localhost/tools/threat-model/" + (hash || ""),
    beforeParse(window) {
      window.fetch = mockFetch(calls);
      window.alert = () => {};
      window.URL.createObjectURL = () => "blob:test";
      window.print = () => { window.__printed = (window.__printed || 0) + 1; };
    }
  });
  return { dom, calls, w: dom.window };
}

function ready(w) {
  return new Promise((resolve) => {
    if (w.document.readyState !== "loading") resolve();
    else w.document.addEventListener("DOMContentLoaded", () => resolve());
  });
}

function until(fn, label) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    (function tick() {
      let ok = false;
      try { ok = fn(); } catch (e) { return reject(e); }
      if (ok) return resolve();
      if (Date.now() - started > 2000) return reject(new Error("timed out: " + label));
      setTimeout(tick, 20);
    })();
  });
}

test("data files are not requested before the first toggle", async () => {
  const { w, calls } = openPage("");
  await ready(w);
  assert.deepStrictEqual(calls, []);
  assert.strictEqual(w.document.getElementById("pqc-toggle").getAttribute("aria-pressed"), "false");
  assert.ok(w.document.getElementById("pqc-wrap").hidden);
});

test("How to read this lens shows priority_rules with the year filled", async () => {
  const { w } = openPage("#pqc=1");
  await ready(w);
  await until(() => w.document.querySelectorAll(".pqc-rules li").length === 3, "rules");
  const items = [];
  w.document.querySelectorAll(".pqc-rules li").forEach((li) => items.push(li.textContent));
  const filledYear = String(timeline.p1_secrecy_year);
  function filled(text) {
    return String(text).replace(/\{p1_secrecy_year\}/g, filledYear);
  }
  assert.ok(items[0].indexOf(filled(touch.priority_rules.P1)) >= 0, items[0]);
  assert.ok(items[1].indexOf(filled(touch.priority_rules.P2)) >= 0, items[1]);
  assert.ok(items[2].indexOf(filled(touch.priority_rules.P3)) >= 0, items[2]);
});

test("#pqc=1 turns the lens on, and the toggle updates the hash without history growth", async () => {
  const hashed = openPage("#pqc=1");
  await ready(hashed.w);
  await until(() => hashed.w.document.getElementById("pqc-status").textContent.indexOf("11 touchpoints") >= 0, "hash status");
  assert.ok(hashed.calls.length >= 2, "hash load requests the data files");
  assert.strictEqual(hashed.w.document.getElementById("pqc-toggle").getAttribute("aria-pressed"), "true");
  assert.ok(hashed.w.document.getElementById("pqc-status").textContent.indexOf("PQC lens on. 11 touchpoints.") === 0);

  const { w, calls } = openPage("");
  await ready(w);
  const btn = w.document.getElementById("pqc-toggle");
  const before = w.history.length;
  assert.deepStrictEqual(calls, []);
  btn.click();
  assert.strictEqual(btn.getAttribute("aria-pressed"), "true");
  assert.ok(w.location.hash.indexOf("pqc=1") >= 0, w.location.hash);
  assert.strictEqual(w.history.length, before);
  await until(() => w.document.getElementById("pqc-status").textContent.indexOf("4 are P1, 4 are P2, 2 are P3, 1 gap") >= 0, "toggle status");
  assert.strictEqual(calls.length, 2);
  const again = w.history.length;
  btn.click();
  assert.strictEqual(btn.getAttribute("aria-pressed"), "false");
  assert.ok(w.location.hash.indexOf("pqc=") < 0, w.location.hash);
  assert.strictEqual(w.history.length, again);
  assert.strictEqual(w.document.getElementById("pqc-status").textContent, "PQC lens off.");
  btn.click();
  await until(() => w.document.getElementById("pqc-status").textContent.indexOf("11 touchpoints") >= 0, "second on");
  assert.strictEqual(calls.length, 2, "the files are fetched once");
});

test("O2C rows, inbound reason, model site reading, and the data-driven question", async () => {
  const { w } = openPage("");
  await ready(w);
  w.document.getElementById("pqc-toggle").click();
  await until(() => w.document.getElementById("pqc-wrap").textContent.indexOf("Inbound order documents") >= 0, "rows");
  const body = w.document.getElementById("pqc-wrap").textContent;
  assert.ok(body.indexOf("facts still unknown") < 0, "legend still says facts are unknown");
  assert.ok(body.indexOf("P2 because the secrecy period passes " + timeline.p1_secrecy_year + " and this does not cross the customer-provider boundary.") >= 0);
  const inboundRow = Array.prototype.filter.call(w.document.querySelectorAll("#pqc-wrap tbody tr"), function (tr) {
    return tr.textContent.indexOf("Inbound order documents") >= 0;
  })[0];
  assert.ok(inboundRow, "inbound docs row");
  assert.ok(inboundRow.textContent.indexOf("Unsourced") >= 0);
  assert.ok(inboundRow.textContent.indexOf("customer-owned placeholder") < 0);
  assert.ok(body.indexOf("P1 because this signer or verifier cannot be replaced in place.") >= 0);
  assert.ok(body.indexOf("Plan next") >= 0);
  assert.ok(body.indexOf("Site reading (not CoSAI or NIST text)") >= 0);
  assert.ok(body.indexOf("Key establishment") >= 0);
  assert.ok(body.indexOf("P1 because this link crosses the customer-provider boundary and the secrecy period passes " + timeline.p1_secrecy_year) >= 0);
  const dep = String(timeline.entries.filter((e) => e.id === "deprecation")[0].date).slice(0, 4);
  const dis = String(timeline.entries.filter((e) => e.id === "disallowed")[0].date).slice(0, 4);
  const q = w.TM.scopedModel("L2", "Agent-PaaS").layer_results.filter((r) => r.lifecycle_stage === "store")[0].question;
  assert.strictEqual(q, "How many years must this asset stay secret, and does that pass " + dep + " to " + dis + "?");
  const models = w.document.getElementById("pqc-details-tp.models");
  assert.ok(models);
  models.click();
  const panel = w.document.getElementById("panel").textContent;
  assert.ok(panel.indexOf("PQC at this component") >= 0);
  assert.ok(panel.indexOf("No source we opened names one accountable party for this.") >= 0);
  assert.ok(panel.indexOf("Years it must stay secret (or verifiable)") >= 0);
  assert.ok(panel.indexOf("Can you replace it in place? (crypto agility)") >= 0);
  assert.ok(panel.indexOf("3: Example assumption (site reading, not CoSAI or NIST text)") >= 0, "example fact is missing its label");
  assert.ok(panel.indexOf("Target standard and date") >= 0);
  assert.ok(panel.indexOf("FIPS 204, FIPS 205 (signatures). See the NIST dates above.") >= 0);
  const known = Array.prototype.map.call(w.document.querySelectorAll('#pqc-wrap td[data-label="Facts known"]'), function (td) {
    return td.textContent;
  });
  assert.strictEqual(known.length, 11);
  known.forEach(function (text) {
    assert.strictEqual(text, "0 of 5 known", "example and inferred facts are not known");
  });
});

test("a cited source counts as known and an inference does not", async () => {
  const { w } = openPage("");
  await ready(w);
  w.document.getElementById("pqc-toggle").click();
  await until(() => w.document.getElementById("pqc-status").textContent.indexOf("11 touchpoints") >= 0, "lens on");
  const pick = w.document.getElementById("example-pick");
  pick.value = "h2r";
  pick.dispatchEvent(new w.Event("change", { bubbles: true }));
  await until(() => w.document.getElementById("pqc-wrap").textContent.indexOf("Employee master data") >= 0, "h2r rows");
  const heads = Array.prototype.map.call(w.document.querySelectorAll("#pqc-wrap thead th"), function (th) {
    return th.textContent;
  });
  assert.ok(heads.indexOf("Facts known") >= 0, heads.join("|"));
  const rows = Array.prototype.slice.call(w.document.querySelectorAll("#pqc-wrap tbody tr"));
  assert.strictEqual(rows.length, 12);
  const healthPlan = rows.filter(function (tr) {
    return tr.textContent.indexOf("Group health plan") >= 0;
  })[0];
  assert.ok(healthPlan, "group health plan row");
  const healthPlanKnown = healthPlan.querySelector('td[data-label="Facts known"]').textContent;
  assert.strictEqual(healthPlanKnown, "1 of 5 known");
  const stores = rows.filter(function (tr) {
    return tr.textContent.indexOf("Employee master data") >= 0;
  })[0];
  assert.ok(stores, "employee master row");
  const storesKnown = stores.querySelector('td[data-label="Facts known"]').textContent;
  assert.strictEqual(storesKnown, "0 of 5 known");
  rows.forEach(function (tr) {
    if (tr === healthPlan || tr === stores) return;
    assert.strictEqual(tr.querySelector('td[data-label="Facts known"]').textContent, "0 of 5 known");
  });
});

test("guide Try it links open the row counts the data predicts", async () => {
  const guide = fs.readFileSync(path.join(DIR, "pqc-guide", "index.html"), "utf8");
  const EXAMPLE_FILE = {
    o2c: "example-o2c.json",
    q2a: "example-q2a.json",
    p2p: "example-p2p.json",
  };
  function rowsFor(exampleId) {
    const ex = JSON.parse(fs.readFileSync(path.join(DIR, EXAMPLE_FILE[exampleId]), "utf8"));
    return touch.systems[ex.system.id].touchpoints;
  }
  function predict(rows, layer, filter) {
    return rows.filter((tp) => {
      if (filter === "gaps" && tp.priority !== "gap") return false;
      if ((filter === "P1" || filter === "P2" || filter === "P3") && tp.priority !== filter) return false;
      if (layer && (tp.layers || []).indexOf(layer) < 0) return false;
      return true;
    }).length;
  }
  const hrefs = [];
  const linkRe = /href="(\/tools\/threat-model\/#[^"]+)"/g;
  let match;
  while ((match = linkRe.exec(guide))) hrefs.push(match[1].replace(/&amp;/g, "&"));
  assert.ok(hrefs.length >= 8, "try it links");
  const seen = {};
  for (const href of hrefs) {
    const hash = href.slice(href.indexOf("#"));
    if (seen[hash]) continue;
    seen[hash] = true;
    const params = {};
    (hash.slice(1).match(/[^&]+/g) || []).forEach((kv) => {
      const i = kv.indexOf("=");
      params[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1));
    });
    Object.keys(params).forEach((k) => {
      assert.ok(["example", "pqc", "pqclayer", "pqcfilter", "owners"].indexOf(k) >= 0, k);
    });
    const { w } = openPage(hash);
    await ready(w);
    await until(() => w.document.querySelectorAll("#pqc-wrap tbody tr").length > 0, hash);
    const shown = w.document.querySelectorAll("#pqc-wrap tbody tr").length;
    const expected = predict(rowsFor(params.example || "o2c"), params.pqclayer || "", params.pqcfilter || "");
    assert.strictEqual(shown, expected, hash);
    if (params.owners === "1") {
      assert.strictEqual(w.document.getElementById("owner-ov").checked, true);
    }
    assert.strictEqual(w.document.getElementById("example-pick").value, params.example || "o2c");
  }
  const o2cRows = rowsFor("o2c");
  assert.strictEqual(predict(o2cRows, "L2", ""), 3);
  assert.strictEqual(predict(o2cRows, "L5", ""), 2);
  assert.strictEqual(predict(o2cRows, "", "gaps"), 1);
  assert.strictEqual(predict(o2cRows, "", "P2"), 4);
  assert.ok(guide.indexOf("#example=q2a&amp;pqc=1") >= 0);
  assert.ok(guide.indexOf("#example=p2p&amp;pqc=1") >= 0);
});

test("worksheet lists every touchpoint for a 14-row example", async () => {
  const { w } = openPage("#example=q2a&pqc=1");
  await ready(w);
  await until(() => w.document.querySelectorAll("#pqc-wrap tbody tr").length === 14, "q2a rows");
  w.document.getElementById("pqc-print").click();
  assert.strictEqual(w.__printed, 1);
  const sheet = w.document.getElementById("pqc-sheet");
  assert.ok(w.document.body.classList.contains("pqc-printing"));
  const names = touch.systems["sys.q2a-saas"].touchpoints.map((tp) => tp.name);
  names.forEach((name) => {
    assert.ok(sheet.textContent.indexOf(name) >= 0, name);
  });
  assert.strictEqual(sheet.querySelectorAll("tbody tr").length, 14);
  const heads = Array.prototype.map.call(sheet.querySelectorAll("th"), (th) => th.textContent);
  ["Touchpoint", "Kind", "Layer", "Provisional tier", "Years it must stay secret (or verifiable)", "Algorithm today", "Accountable party", "Catalog threat"].forEach((label) => {
    assert.ok(heads.indexOf(label) >= 0, label);
  });
  assert.strictEqual(sheet.querySelectorAll(".pqc-blank").length, 14 * 5);
  assert.ok(sheet.textContent.indexOf("Not CoSAI or NIST text") >= 0);
  assert.ok(sheet.textContent.indexOf("Every owner is a placeholder.") >= 0);
  const css = w.document.querySelector("style").textContent;
  assert.ok(css.indexOf("#pqc-sheet tr { break-inside: avoid; }") >= 0);
  assert.ok(css.indexOf("#pqc-sheet thead { display: table-header-group; }") >= 0);
  assert.ok(css.indexOf("@page { size: letter landscape;") >= 0);
});

started = true;
finish();

