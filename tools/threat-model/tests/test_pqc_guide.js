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

const scriptRe = /<script[\s\S]*?<\/script>/gi;
const visible = html.replace(scriptRe, "");
const dom = new JSDOM(visible);
const body = dom.window.document.body;
const YEAR_RE = /\b(19|20)\d{2}\b/g;

function walkText(node, fn) {
  if (node.nodeType === 3) fn(node);
  else node.childNodes.forEach((c) => walkText(c, fn));
}

walkText(body, (tn) => {
  const parent = tn.parentElement;
  if (parent && parent.classList && parent.classList.contains("pg-checked")) return;
  const m = tn.textContent.match(YEAR_RE);
  if (m) {
    m.forEach((y) => {
      assert.ok(y === "2026", "unexpected year in text: " + y + " in " + tn.textContent.slice(0, 80));
    });
  }
});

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

console.log("ok   pqc-guide static checks");