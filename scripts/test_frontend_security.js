#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");
const Export = require(path.join(ROOT, "tools/redteam-scope/export-record.js"));
const ARTIFACT_DIR = process.env.FRONTEND_SECURITY_ARTIFACT_DIR
  ? path.resolve(process.env.FRONTEND_SECURITY_ARTIFACT_DIR)
  : fs.mkdtempSync(path.join(os.tmpdir(), "frontend-security-"));
if (!process.env.FRONTEND_SECURITY_ARTIFACT_DIR) {
  const tmpRoot = os.tmpdir();
  if (ARTIFACT_DIR.indexOf(tmpRoot) !== 0) {
    console.log("FAIL C3 artifact dir is not under the temporary folder");
    process.exit(1);
  }
}
const CSP = "default-src 'self'; script-src 'self' https://gc.zgo.at 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://*.goatcounter.com; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'self'";
const CSP_NO_ANALYTICS = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'self'";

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
    ".jpg": "image/jpeg",
    ".woff2": "font/woff2",
    ".ico": "image/x-icon"
  };
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(req.url.split("?")[0]);
    const file = path.normalize(path.join(ROOT, p.endsWith("/") ? p + "index.html" : p));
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

function toolPages() {
  const out = [];
  function walk(dir) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "node_modules") return;
        walk(full);
      }
      else if (entry.name.endsWith(".html")) out.push(path.relative(ROOT, full).split(path.sep).join("/"));
    });
  }
  walk(path.join(ROOT, "tools"));
  return out.sort();
}

function probeAttrs(html) {
  return ["data-sec-probe", "data-sec-probe2", "data-sec-status", "data-sec-thr", "data-sec-rel"]
    .filter((name) => html.indexOf(name) !== -1);
}

function pyramidEntry(overrides) {
  return Object.assign({
    id: "e-safe",
    level: "POLICY",
    title: "Safe policy",
    statement: "This entry stays text.",
    driverType: "REGULATION",
    driverSource: "Fixture",
    primaryLayer: "L1_BUSINESS",
    mandatory: false,
    ncpRef: null,
    stigRef: null,
    parentIds: [],
    templateId: null,
    isCustom: true,
    createdAt: 1
  }, overrides || {});
}

async function openPage(browser, url, width) {
  const page = await browser.newPage();
  const csp = [];
  const errors = [];
  page.on("console", (msg) => {
    const text = msg.text();
    if (/content security policy/i.test(text)) csp.push(text);
  });
  page.on("pageerror", (err) => errors.push(err.message));
  await page.evaluateOnNewDocument(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.__cspViolations.push(event.violatedDirective + " " + event.blockedURI);
    });
  });
  await page.setViewport({ width: width || 1280, height: 900 });
  await page.goto(url, { waitUntil: "networkidle2", timeout: 30000 });
  return { page: page, csp: csp, errors: errors };
}

async function cspHits(page, extra) {
  const fromPage = await page.evaluate(() => window.__cspViolations || []);
  return fromPage.concat(extra || []);
}

async function main() {
  const pages = toolPages();
  pages.forEach((rel) => {
    const html = fs.readFileSync(path.join(ROOT, rel), "utf8");
    const meta = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/);
    const expected = rel.indexOf("tools/opencre-mapping/") === 0 ? CSP_NO_ANALYTICS : CSP;
    check("CSP meta is present on " + rel, !!meta && meta[1] === expected, meta ? meta[1] : "missing");
  });

  const prefixes = ["=1+1", "+1", "-1", "@cmd", "\t=1", "\r=1", "  =1+1", " \t+1"];
  prefixes.forEach((value) => {
    const field = Export.csvField(value);
    const parsed = field.replace(/^"|"$/g, "").replace(/""/g, '"');
    check("Red Team CSV guards " + JSON.stringify(value), parsed.charAt(0) === "'", field);
  });
  check("Red Team CSV still quotes commas", Export.csvField('Say "hello", world') === '"Say ""hello"", world"');
  const csv = Export.renderCsv({
    csvColumns: ["Layer", "Finding owner"],
    rows: [{ Layer: "L1", "Finding owner": "=CMD" }]
  });
  check("Red Team CSV export prefixes a formula cell", csv.indexOf("'=CMD") !== -1, csv);

  const chrome = chromePath();
  if (!chrome) {
    check("Chrome is available", false, "set CHROME_PATH");
    process.exit(1);
  }
  const puppeteer = require(PUPPETEER);
  const server = await serve();
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });
  const base = "http://127.0.0.1:" + server.address().port;
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

  try {
    const pyramid = await openPage(browser, base + "/tools/policy-pyramid/", 1280);
    await pyramid.page.waitForSelector("#pyramid-sections .tier", { timeout: 15000 });
    pyramid.page.on("dialog", (dialog) => dialog.accept());
    const crafted = {
      entries: [
        pyramidEntry(),
        pyramidEntry({
          id: "e-crafted",
          title: "Crafted entry",
          primaryLayer: 'L1_BUSINESS" data-sec-probe="1',
          driverType: 'REGULATION" data-sec-probe2="1',
          parentIds: ['p1" data-sec-probe="1', 12]
        }),
        pyramidEntry({
          id: "e-missing-parents",
          title: "Missing parents",
          parentIds: undefined
        })
      ]
    };
    delete crafted.entries[2].parentIds;
    const file = path.join(ARTIFACT_DIR, "pyramid-import.json");
    fs.writeFileSync(file, JSON.stringify(crafted));
    const input = await pyramid.page.$("#file-import");
    await input.uploadFile(file);
    await pyramid.page.waitForFunction(() => document.querySelectorAll(".entry").length >= 3, { timeout: 10000 });
    const imported = await pyramid.page.evaluate(() => ({
      html: document.getElementById("pyramid-sections").innerHTML,
      cards: document.querySelectorAll(".entry").length,
      probes: document.querySelectorAll("[data-sec-probe], [data-sec-probe2]").length,
      layers: Array.from(document.querySelectorAll(".entry__chip--layer")).map((el) => el.className),
      drivers: Array.from(document.querySelectorAll(".entry__chip--driver")).map((el) => el.className)
    }));
    check("ASR-SEC-01 import renders every valid entry", imported.cards === 3, String(imported.cards));
    check("ASR-SEC-01 import adds no probe attributes", imported.probes === 0 && probeAttrs(imported.html).length === 0, imported.html.slice(0, 200));
    check("ASR-SEC-01 import keeps a known layer class", imported.layers.every((name) => /l-L[1-5]_/.test(name)), imported.layers.join(" | "));
    check("ASR-SEC-01 import keeps a known driver class", imported.drivers.every((name) => /d-(REGULATION|CUSTOMER_DEMAND|COMPANY_INTEREST)/.test(name)), imported.drivers.join(" | "));
    await pyramid.page.reload({ waitUntil: "networkidle2" });
    await pyramid.page.waitForFunction(() => document.querySelectorAll(".entry").length >= 3, { timeout: 10000 });
    const stored = await pyramid.page.evaluate(() => ({
      cards: document.querySelectorAll(".entry").length,
      probes: document.querySelectorAll("[data-sec-probe], [data-sec-probe2]").length,
      html: document.getElementById("pyramid-sections").innerHTML
    }));
    check("ASR-SEC-01 localStorage load still renders the entries", stored.cards === 3, String(stored.cards));
    check("ASR-SEC-01 localStorage load adds no probe attributes", stored.probes === 0 && probeAttrs(stored.html).length === 0);
    const pyramidCsp = await cspHits(pyramid.page, pyramid.csp);
    check("ASR-SEC-05 policy pyramid has no CSP violations", pyramidCsp.length === 0, pyramidCsp.join(" | "));
    check("policy pyramid has no page errors", pyramid.errors.length === 0, pyramid.errors.join(" | "));
    await pyramid.page.screenshot({ path: path.join(ARTIFACT_DIR, "policy-pyramid-1280.png") });

    const threat = await openPage(browser, base + "/tools/threat-model/", 1280);
    await threat.page.waitForSelector("#graph-svg", { timeout: 15000 });
    async function importModel(kind) {
      return threat.page.evaluate((change) => {
        const model = JSON.parse(document.getElementById("example-data").textContent);
        if (change === "status") {
          model.controls[0].status = 'in_place" data-sec-status="1';
          model.components[0].layer = 'L1" data-sec-probe="1';
        } else if (change === "threat") {
          model.threats[0].id = 'thr.spoofed-po" data-sec-thr="1';
        } else if (change === "rel") {
          model.relationships[0].type = 'serving" data-sec-rel="1';
          model.relationships[0].unclassified = true;
        } else if (change === "refs") {
          const threat = model.threats.find((item) => item.id === "thr.spoofed-po");
          threat.external_refs = [
            { source: "bad-js", id: "js", url: "javascript:alert(1)" },
            { source: "bad-data", id: "data", url: "data:text/html,hi" },
            { source: "owasp_ai_exchange", id: "https", url: "https://owaspai.org/go/indirectpromptinjection/" },
            { source: "site", id: "relative", url: "/framework/" }
          ];
        }
        document.querySelector('.tab[data-tab="edit"]').click();
        document.getElementById("import-text").value = JSON.stringify(model);
        document.getElementById("do-import").click();
        return document.getElementById("import-msg").textContent;
      }, kind);
    }
    const status = await importModel("status");
    const statusDom = await threat.page.evaluate(() => {
      const control = window.TM_STATE.model.controls[0];
      window.TM_UI.selectComponent(control.component_id);
      const html = document.getElementById("panel").innerHTML;
      return {
        status: control.status,
        layer: window.TM_STATE.model.components[0].layer,
        probes: document.querySelectorAll("[data-sec-status], [data-sec-probe]").length,
        html: html
      };
    });
    check("ASR-SEC-02 import replaces a crafted control status", statusDom.status === "planned", statusDom.status);
    check("ASR-SEC-02 import replaces a crafted component layer", statusDom.layer === "L1", statusDom.layer);
    check("ASR-SEC-02 control status does not inject an attribute", statusDom.probes === 0 && statusDom.html.indexOf("data-sec-status") === -1, status);

    await importModel("threat");
    const threatDom = await threat.page.evaluate(() => ({
      message: document.getElementById("import-msg").textContent,
      probes: document.querySelectorAll("[data-sec-thr]").length,
      html: document.body.innerHTML.indexOf("data-sec-thr")
    }));
    check("ASR-SEC-02 rejects a crafted threat identifier", /not allowed/.test(threatDom.message), threatDom.message);
    check("ASR-SEC-02 threat identifier does not inject an attribute", threatDom.probes === 0 && threatDom.html === -1);

    await importModel("rel");
    const relDom = await threat.page.evaluate(() => ({
      type: window.TM_STATE.model.relationships[0].type,
      unclassified: window.TM_STATE.model.relationships[0].unclassified,
      probes: document.querySelectorAll("[data-sec-rel]").length,
      marker: (document.getElementById("graph-svg").innerHTML.match(/marker-end="[^"]*"/) || [""])[0],
      html: document.getElementById("graph-svg").innerHTML.indexOf("data-sec-rel")
    }));
    check("ASR-SEC-02 import allow-lists relationship type", relDom.type === "" && relDom.unclassified === true, JSON.stringify(relDom));
    check("ASR-SEC-02 relationship type does not inject an SVG attribute", relDom.probes === 0 && relDom.html === -1 && relDom.marker.indexOf("data-sec") === -1, relDom.marker);

    await importModel("refs");
    const refDom = await threat.page.evaluate(() => {
      window.TM_UI.selectThreat("thr.spoofed-po");
      const links = Array.from(document.querySelectorAll("#catalog-refs a")).map((a) => ({
        href: a.getAttribute("href"),
        rel: a.getAttribute("rel")
      }));
      return {
        links: links,
        html: document.getElementById("catalog-refs") ? document.getElementById("catalog-refs").innerHTML : ""
      };
    });
    check("ASR-SEC-03 blocks javascript and data reference links",
      !refDom.links.some((link) => /^javascript:/i.test(link.href) || /^data:/i.test(link.href)) &&
      refDom.html.indexOf("javascript:") === -1 && refDom.html.indexOf("data:text") === -1,
      JSON.stringify(refDom.links));
    check("ASR-SEC-03 keeps https and relative links with noreferrer",
      refDom.links.some((link) => link.href === "https://owaspai.org/go/indirectpromptinjection/" && link.rel === "noopener noreferrer") &&
      refDom.links.some((link) => link.href === "/framework/" && link.rel === "noopener noreferrer"),
      JSON.stringify(refDom.links));
    const threatCsp = await cspHits(threat.page, threat.csp);
    check("ASR-SEC-05 threat model has no CSP violations", threatCsp.length === 0, threatCsp.join(" | "));
    check("threat model has no page errors", threat.errors.length === 0, threat.errors.join(" | "));
    await threat.page.evaluate(() => {
      const dlg = document.getElementById("dc-confirm-cancel");
      if (dlg) dlg.click();
      const tab = document.querySelector('.tab[data-tab="details"]');
      if (tab) tab.click();
    });
    await threat.page.screenshot({ path: path.join(ARTIFACT_DIR, "threat-model-1280.png") });

    const map = await openPage(browser, base + "/tools/relationship-map/?type=risk&node=directpromptinjection", 1280);
    await map.page.waitForFunction(() => window.__relationshipMap && typeof window.__relationshipMap.csvEscape === "function", { timeout: 20000 });
    const mapCsv = await map.page.evaluate(() => {
      const escape = window.__relationshipMap.csvEscape;
      const samples = ["=1+1", "+1", "-1", "@cmd", "\t=1", "\r=1", "  =1+1", " \t+1"];
      return {
        fields: samples.map((value) => escape(value)),
        quoted: escape('Say "hello", world')
      };
    });
    mapCsv.fields.forEach((field, index) => {
      const parsed = field.replace(/^"|"$/g, "").replace(/""/g, '"');
      check("ASR-SEC-04 relationship map CSV guards prefix " + index, parsed.charAt(0) === "'", field);
    });
    check("ASR-SEC-04 relationship map CSV still quotes commas", mapCsv.quoted === '"Say ""hello"", world"', mapCsv.quoted);
    const mapCsp = await cspHits(map.page, map.csp);
    check("ASR-SEC-05 relationship map has no CSP violations", mapCsp.length === 0, mapCsp.join(" | "));

    for (const relPath of pages) {
      const opened = await openPage(browser, base + "/" + relPath, 1280);
      const hits = await cspHits(opened.page, opened.csp);
      const broken = opened.errors.filter((message) => /content security policy|failed to fetch|unexpected token/i.test(message));
      check("ASR-SEC-05 " + relPath + " loads with no CSP violations", hits.length === 0 && broken.length === 0, hits.concat(broken).join(" | "));
      await opened.page.close();
    }

    await pyramid.page.close();
    await threat.page.close();
    await map.page.close();
  } finally {
    await browser.close();
    server.close();
  }

  if (failed) {
    console.log("FAILED " + failed);
    process.exit(1);
  }
  console.log("All front-end security checks passed.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
