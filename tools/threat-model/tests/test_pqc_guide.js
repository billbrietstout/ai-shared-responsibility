// Static checks for the PQC plain-language guide page.
// Run: node tests/test_pqc_guide.js   (from tools/threat-model)
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { JSDOM } = require("jsdom");

const DIR = path.join(__dirname, "..");
const ROOT = path.join(DIR, "..", "..");
const guidePath = path.join(DIR, "pqc-guide", "index.html");
const html = fs.readFileSync(guidePath, "utf8");
const touch = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "pqc-touchpoints.json"), "utf8"));

const TABLE_NAMES = [
  "Customer master (bank details) and order ledger",
  "Inbound order documents (PO email, EDI)",
  "Prompts and business context, orchestrator to LLM gateway",
  "Credit bureau feed to credit scoring",
  "Reasoning and fallback model weights (site reading)",
  "Pick and ship release to the warehouse edge host",
  "Cryptographic inventory",
];
const jsonNames = new Set(
  touch.systems["sys.o2c-agentic"].touchpoints.map((tp) => tp.name)
);
TABLE_NAMES.forEach((name) => {
  const alt = name.replace(" (site reading)", "");
  assert.ok(jsonNames.has(name) || jsonNames.has(alt), "table name: " + name);
});

const timeline = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "pqc-timeline.json"), "utf8"));
const review = JSON.parse(fs.readFileSync(path.join(DIR, "pqc-guide", "review-date.json"), "utf8"));
const scriptRe = /<script[\s\S]*?<\/script>/gi;
const visible = html.replace(scriptRe, "");
const dom = new JSDOM(visible);
const body = dom.window.document.body;
const YEAR_RE = /\b(19|20)\d{2}\b/g;
const NSA_YEAR = "NSA says firmware signatures and hardware roots of trust may be difficult to update over a device's life (Dec 2, 2026).";

function textOf(id) {
  const el = dom.window.document.getElementById(id);
  assert.ok(el, id);
  return el.textContent.replace(/\s+/g, " ").trim();
}

function fieldText(field) {
  const el = dom.window.document.querySelector('[data-pqc-field="' + field + '"]');
  assert.ok(el, field);
  return el.textContent.replace(/\s+/g, " ").trim();
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function fmtDate(value, precision) {
  const s = String(value || "");
  if (precision === "year") {
    const y = s.match(/^(\d{4})/);
    return y ? y[1] : s;
  }
  const full = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (full) return MONTHS[parseInt(full[2], 10) - 1] + " " + parseInt(full[3], 10) + ", " + full[1];
  const month = s.match(/^(\d{4})-(\d{2})$/);
  if (month) return MONTHS[parseInt(month[2], 10) - 1] + " " + month[1];
  return s;
}

const year = String(timeline.p1_secrecy_year);
let touchpointCount = 0;
let provisionalCount = 0;
let inferredCount = 0;
Object.keys(touch.systems).forEach((sid) => {
  touch.systems[sid].touchpoints.forEach((tp) => {
    if (tp.kind === "inventory") return;
    touchpointCount += 1;
    if (tp.provisional === true) provisionalCount += 1;
    const basis = tp.facts_basis && tp.facts_basis.secrecy_years && tp.facts_basis.secrecy_years.basis;
    if (basis === "inferred_from_retention") inferredCount += 1;
  });
});
const o2c = touch.systems["sys.o2c-agentic"].touchpoints;
const step = { all: o2c.length, P1: 0, P2: 0, P3: 0, gap: 0 };
o2c.forEach((tp) => {
  if (tp.priority === "gap") step.gap += 1;
  else if (step[tp.priority] != null) step[tp.priority] += 1;
});
const exampleCount = Object.keys(touch.systems).length;
assert.strictEqual(fieldText("counts.example_count"), String(exampleCount));
assert.strictEqual(
  fieldText("systems.sys.o2c-agentic.step1_count"),
  "In the order-to-cash example it counts " + step.all + " touchpoints: " + step.P1 + " are P1, " + step.P2 + " are P2, " + step.P3 + " are P3, and " + step.gap + " gap."
);
assert.ok(fieldText("guide.provisional").indexOf("In the " + exampleCount + " examples, " + provisionalCount + " of " + touchpointCount + " touchpoints are provisional.") >= 0);
assert.ok(fieldText("guide.provisional").indexOf("The count leaves out the gap rows, which have no tier.") >= 0);
assert.ok(fieldText("guide.lifetimes").indexOf("In " + inferredCount + " touchpoints I used a cited retention period as the years, which is my reading.") >= 0);
assert.strictEqual(fieldText("priority_rules.P1"), String(touch.priority_rules.P1).replace(/\{p1_secrecy_year\}/g, year));
assert.strictEqual(fieldText("priority_rules.P2"), String(touch.priority_rules.P2).replace(/\{p1_secrecy_year\}/g, year));
assert.strictEqual(fieldText("priority_rules.P3"), String(touch.priority_rules.P3).replace(/\{p1_secrecy_year\}/g, year));
assert.ok(fieldText("guide.tier_order").indexOf("run past the end of " + year) >= 0);
const asOf = fmtDate(timeline.as_of);
assert.strictEqual(touch.tier_rules.secrecy_reference_date, timeline.as_of);
assert.ok(fieldText("guide.three_dates").indexOf(asOf) >= 0);
assert.strictEqual(fieldText("timeline.entries.deprecation.date"), fmtDate(timeline.entries.filter((e) => e.id === "deprecation")[0].date, "year"));
assert.strictEqual(fieldText("timeline.entries.disallowed.date"), fmtDate(timeline.entries.filter((e) => e.id === "disallowed")[0].date, "year"));
const FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(review.last_checked);
assert.ok(dateMatch, review.last_checked);
const reviewText = FULL[parseInt(dateMatch[2], 10) - 1] + " " + parseInt(dateMatch[3], 10) + ", " + dateMatch[1];
assert.strictEqual(fieldText("review.last_checked"), reviewText);
assert.notStrictEqual(review.last_checked, timeline.as_of);

function markedAncestor(node) {
  let el = node.parentElement;
  while (el) {
    if (el.getAttribute && el.getAttribute("data-pqc-field")) return el;
    el = el.parentElement;
  }
  return null;
}

function checkYears(source) {
  const page = new JSDOM(source.replace(scriptRe, ""));
  const unmarked = [];
  function walk(node) {
    if (node.nodeType === 3) {
      const years = node.textContent.match(YEAR_RE);
      if (!years) return;
      const marked = markedAncestor(node);
      if (!marked) {
        unmarked.push(node.textContent);
        years.forEach((y) => {
          if (y !== "2026" || node.textContent.indexOf(NSA_YEAR) < 0) {
            throw new Error("unexpected year in text: " + y + " in " + node.textContent.slice(0, 120));
          }
        });
        return;
      }
      const field = marked.getAttribute("data-pqc-field");
      const actual = marked.textContent.replace(/\s+/g, " ").trim();
      if (field === "timeline.entries.deprecation.date" || field === "timeline.entries.disallowed.date") {
        const id = field.indexOf("deprecation") >= 0 ? "deprecation" : "disallowed";
        const entry = timeline.entries.filter((e) => e.id === id)[0];
        if (actual !== fmtDate(entry.date, entry.date_precision)) {
          throw new Error(field + " does not match the timeline");
        }
      }
      years.forEach((y) => {
        if (actual.indexOf(y) < 0) throw new Error(field + " dropped " + y);
      });
    } else node.childNodes.forEach((c) => walk(c));
  }
  walk(page.window.document.body);
  if (unmarked.length !== 1) throw new Error("unmarked year sentences: " + unmarked.length);
  return unmarked;
}

checkYears(html);

function assertYearMutationFails(source, label) {
  let failed = false;
  try { checkYears(source); } catch (e) { failed = true; }
  assert.ok(failed, label);
}
const typed = html.replace(
  "This site is independent.",
  "This site is independent. Typed year 2030."
);
assertYearMutationFails(typed, "a typed 2030 in static text must fail");
const drifted = html.replace(
  'data-pqc-field="timeline.entries.deprecation.date">2030</span>',
  'data-pqc-field="timeline.entries.deprecation.date">2031</span>'
);
assertYearMutationFails(drifted, "a generated year that does not match the data must fail");

dom.window.document.querySelectorAll('a[href*="/tools/threat-model/"][href*="#"]').forEach((a) => {
  assert.strictEqual(a.getAttribute("target"), "_blank", a.getAttribute("href"));
  assert.strictEqual(a.getAttribute("rel"), "noopener noreferrer", a.getAttribute("href"));
  assert.ok(a.textContent.indexOf("(opens in a new tab)") >= 0, a.getAttribute("href"));
  const href = a.getAttribute("href") || "";
  if (href.indexOf("#") >= 0) {
    const hash = href.slice(href.indexOf("#") + 1);
    const params = {};
    (hash.match(/[^&]+/g) || []).forEach((kv) => {
      const i = kv.indexOf("=");
      if (i > 0) params[kv.slice(0, i)] = kv.slice(i + 1);
    });
    Object.keys(params).forEach((k) => {
      assert.ok(
        k === "example" || k === "pqc" || k === "pqclayer" || k === "pqcfilter" || k === "owners",
        "bad hash key " + k
      );
    });
    if (params.pqclayer) assert.ok(/^L[1-5]$/.test(params.pqclayer));
    if (params.pqcfilter) assert.ok(/^(P1|P2|P3|gaps)$/.test(params.pqcfilter));
  }
});

const HOUSE_SPLIT = "spl" + "it";
const HOUSE_SHAPE = "sh" + "ape";
const banned = [
  /\u2014/g,
  /\u2013/g,
  new RegExp("\\b" + HOUSE_SPLIT + "\\b", "i"),
  new RegExp("\\b" + HOUSE_SHAPE + "\\b", "i"),
  /\bRACI\b/,
  /accountable role/i,
  /Key exchange/i,
];
banned.forEach((re) => {
  assert.ok(!re.test(html), "banned pattern " + re);
});

[
  "using one worked example, order to cash. The tool has",
  "examples, and you can open any of them with the lens on.",
  "None of the examples records a cryptographic inventory, so the lens shows a gap at L1 in each one. The gap shows what the example does not include. It is not a finding about a real organization. In your own system, ask whether the list exists.",
  "Show the L2 touchpoints (stores and the credit bureau feed)",
  "Show the L5 touchpoints (model signing and the gateway link to the models)",
  "Every link, store, and signer or verifier gets a tier. The gap row is not a tier. The lens shows it as a gap.",
  "P1, P2 and P3 are my own migration priorities for this tool. They are not NIST classes and they are not a complete risk rating. They say which touchpoints I would look at first when planning a move to post-quantum cryptography.",
  "A limit of the current examples: every store in them is recorded as at rest, so none of them is P1. That follows from how the examples are recorded. The rule lets a store be P1 if an example records it as crossing the customer-provider boundary. This does not mean stored data is safe. The lens does not measure the risk to stored data or the keys that protect it.",
  "An example assumption is a site reading. An inference sets the secrecy years equal to a cited retention period.",
  "Filled (recorded):",
  "the example has a value; the tiers use it.",
  "Confirmed:",
  "the value's basis is a cited source or owner confirmation; the tool calls these \"known\" and counts only them in \"Facts known\".",
  "Assumed:",
  "the basis is example assumption: a value set for the example with no cited source; it is not confirmed.",
  "Inferred:",
  "the basis is inferred from retention: the years come from a cited retention period by my reading, so the rule is cited but the years are not confirmed. Today this applies only to the years.",
  "Unknown:",
  "the example records no value.",
  "A filled fact that is assumed or inferred does not count as known, so most touchpoints show 0 of 5 known. The tiers still use the filled value.",
  "The example does not record an inventory owner, target standard or target date, so this fact counts as unknown.",
  "The standards named in the side panel are references: they say which NIST standards cover this kind of touchpoint. They are not a target I or anyone chose. The inventory owner keeps the list of cryptography in use. The accountable party decides and answers for the migration. One person or team can hold both roles; the tool does not require them to differ.",
  "A provisional tier is an assessment I computed from example values. It is not confirmed for any real system.",
  "Unknown means the example does not record that fact. In your own system, an unknown is something to ask your teams and vendors.",
  "For a signer or verifier, the data uses the same field for how long it must stay verifiable. The data does not define this more precisely, and the example values are site assumptions.",
  "Question to Answer, AI-SaaS, L5 not applicable",
  "Procure to Pay",
  "Press-Releases-Statements",
].forEach((sentence) => {
  assert.ok(html.indexOf(sentence) >= 0, "missing sentence: " + sentence.slice(0, 80));
});
assert.ok(html.indexOf("Press-Rleases-Statements") < 0, "old NSA spelling remains");
assert.ok(html.indexOf("fetch(") < 0, "guide still fetches");
assert.ok(html.indexOf("/data/pqc-touchpoints.json") < 0);
assert.ok(html.indexOf("/data/pqc-timeline.json") < 0);
["HIPAA", "Hire to Retire", "50 years"].forEach((phrase) => {
  assert.ok(html.indexOf(phrase) < 0, phrase);
});
const signer = fieldText("guide.lifetimes");
const signerAt = signer.indexOf("For a signer or verifier,");
assert.ok(signerAt >= 0);
assert.ok(signer.slice(signerAt).indexOf("secret") < 0, "signer sentence uses secret");
assert.ok(html.indexOf("#example=q2a&amp;pqc=1") >= 0);
assert.ok(html.indexOf("#example=p2p&amp;pqc=1") >= 0);
assert.ok(html.indexOf("no store can be P1") < 0);
assert.ok(body.textContent.indexOf("One person or team can hold both roles") >= 0);
const terms = dom.window.document.querySelectorAll("#pg-evidence-terms li");
assert.strictEqual(terms.length, 5);
["Filled (recorded):", "Confirmed:", "Assumed:", "Inferred:", "Unknown:"].forEach((label, i) => {
  assert.ok(terms[i].textContent.indexOf(label) === 0, label);
});

console.log("ok   pqc-guide static checks");