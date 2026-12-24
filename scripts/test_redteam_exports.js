#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const Export = require(path.join(ROOT, "tools/redteam-scope/export-record.js"));
const Links = require(path.join(ROOT, "tools/redteam-scope/pdf-threat-links.js"));
const fflate = require(path.join(ROOT, "tools/redteam-scope/vendor/fflate-0.8.4.umd.js"));
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");

let failed = 0;
function check(name, cond, detail) {
  if (cond) console.log("PASS " + name);
  else {
    failed += 1;
    console.log("FAIL " + name + (detail ? " " + detail : ""));
  }
}

const layers = JSON.parse(fs.readFileSync(path.join(ROOT, "data/layers.json"), "utf8")).layers;
const models = JSON.parse(fs.readFileSync(path.join(ROOT, "data/matrix.json"), "utf8")).models;
const threats = JSON.parse(fs.readFileSync(path.join(ROOT, "data/threats.json"), "utf8")).threats;
const DRAFT = "(site draft ID, no official source)";

function fixtureState() {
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

function context(state, generatedAt) {
  return {
    state: state,
    layers: layers,
    models: models,
    threats: threats,
    links: Links,
    generatedAt: generatedAt || "STAMP",
    oversight: JSON.parse(fs.readFileSync(path.join(ROOT, "data/oversight-levels.json"), "utf8"))
  };
}

function parseCsv(text) {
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
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        quoted = false;
        i += 1;
        continue;
      }
      field += c;
      i += 1;
      continue;
    }
    if (c === '"') {
      quoted = true;
      i += 1;
      continue;
    }
    if (c === ",") {
      row.push(field);
      field = "";
      i += 1;
      continue;
    }
    if (c === "\r") {
      i += 1;
      continue;
    }
    if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i += 1;
      continue;
    }
    field += c;
    i += 1;
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function squash(value) {
  return String(value).replace(/\s+/g, "");
}

function missingInOrder(haystack, needles) {
  const hay = squash(haystack);
  let at = 0;
  for (const needle of needles) {
    const sn = squash(needle);
    const found = hay.indexOf(sn, at);
    if (found < 0) return needle;
    at = found + sn.length;
  }
  return "";
}

function docxParts(bytes) {
  const unzipped = fflate.unzipSync(bytes);
  const xml = fflate.strFromU8(unzipped["word/document.xml"]);
  const rels = fflate.strFromU8(unzipped["word/_rels/document.xml.rels"]);
  const plain = xml
    .replace(/<w:br\/>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"');
  return { xml: xml, rels: rels, plain: plain, names: Object.keys(unzipped) };
}

function anchorsFor(model) {
  const out = [model.eyebrow, model.title];
  model.metaPairs.forEach(function (pair) { out.push(pair[0]); out.push(pair[1]); });
  out.push(model.headings.inScope);
  if (model.showThreatLegend) out.push(model.legendLine);
  model.inScopeViews.forEach(function (view) {
    out.push(view.id);
    out.push(view.headerLine);
    out.push(view.owner);
    if (view.authLine) out.push(view.authLine.split("\n")[0]);
    view.warnings.forEach(function (warning) { out.push(warning); });
    if (view.threats.length) {
      out.push(model.headings.threats);
      view.threats.forEach(function (tv) { out.push(tv.id); });
    }
  });
  out.push(model.headings.outScope);
  model.outScopeViews.forEach(function (view) {
    out.push(view.id);
    out.push(view.owner);
  });
  if (model.gaps) out.push(model.headings.rules);
  if (model.evidenceNotes) out.push(model.headings.evidence);
  out.push(model.authorizationLine);
  out.push("Authorizer:");
  out.push(model.authorizerDisplay);
  out.push("Date:");
  out.push(model.dateDisplay);
  if (model.review) {
    out.push("Re-scope by:");
    out.push(model.review);
  }
  out.push(model.bannerText);
  if (model.sourceEntries.length) {
    out.push(model.headings.sources);
    model.sourceEntries.forEach(function (entry) { out.push(entry.text); });
  }
  return out;
}

const quoted = "say \"hello\",\nplease";
const encoded = Export.csvField(quoted);
check("csv field quotes comma, quote, and newline", encoded.charAt(0) === '"' && encoded.indexOf('""') !== -1 && encoded.indexOf("\n") !== -1);
check("csv field round-trips", parseCsv(encoded + "\r\n")[0][0] === quoted, JSON.stringify(parseCsv(encoded + "\r\n")));

const state = fixtureState();
const model = Export.buildExportModel(context(state));
const markdown = Export.renderMarkdown(model);
const csv = Export.renderCsv(model);
const docx = Export.renderDocx(model, fflate);
const parts = docxParts(docx);
const parsed = parseCsv(csv);
const header = parsed[0];
const byLayer = {};
parsed.slice(1).forEach(function (row) { byLayer[row[0]] = row; });
const col = {};
header.forEach(function (name, index) { col[name] = index; });

check("csv starts with a UTF-8 BOM", csv.charCodeAt(0) === 0xFEFF);
check("csv uses CRLF", csv.indexOf("\r\n") !== -1 && csv.indexOf("\n") === csv.indexOf("\r\n") + 1);
check("csv columns 1 to 8 stay byte-identical to the original header",
  header.slice(0, 8).join("|") === Export.CSV_COLUMNS.join("|"), header.join("|"));
check("csv width is 12 columns", header.length === 12, String(header.length));
check("csv appended columns match the record-level contract",
  header.slice(8).join("|") === Export.CSV_COLUMNS_APPENDED.join("|"), header.slice(8).join("|"));
check("csv has one data row per scope layer", parsed.length === 1 + model.rows.length, String(parsed.length));
check("csv row order follows the record", model.rows.every(function (row, index) {
  return parsed[index + 1][0] === row.Layer;
}));
check("csv keeps a comma and quotes in the finding owner", byLayer.L3[col["Finding owner"]] === "Alex, Owner");
check("csv keeps a comma, quotes, and a newline in the authorization reference",
  byLayer.L2[col["Authorization reference"]] === "Grant, \"A-1\"\nsecond line");
check("out-of-scope row has no threat ids", byLayer.L5[col["Threat IDs"]] === "" && byLayer.L5[col["Threat links"]] === "");
check("in-scope threat links include the attack inventory anchor",
  byLayer.L1[col["Threat links"]].indexOf("https://aisharedresponsibility.com/framework/attack-inventory/#overreliance") !== -1);

const l1 = model.inScopeViews.filter(function (view) { return view.id === "L1"; })[0];
const over = l1.threats.filter(function (tv) { return tv.id === "overreliance"; })[0];
check("draft tag is omitted from the threat view", over && over.tag === "" && over.url.indexOf("#overreliance") !== -1);
const labelled = model.inScopeViews.some(function (view) {
  return view.threats.some(function (tv) { return tv.tag === Links.TAG_LABELLED; });
});
check("site-label tag is still included", labelled);

const orderMiss = missingInOrder(markdown, anchorsFor(model).filter(function (item) {
  return item && item !== DRAFT;
}));
check("markdown follows the record order", !orderMiss, orderMiss);

check("markdown has no draft-ID tag", markdown.indexOf(DRAFT) === -1);
check("csv has no draft-ID tag", csv.indexOf(DRAFT) === -1);
check("docx has no draft-ID tag", (parts.xml + parts.rels + parts.plain).indexOf(DRAFT) === -1);
function noDraftWord(text) {
  return !/\bdraft\b/i.test(text);
}
check("legend matches the PDF wording",
  model.legendLine === Links.LEGEND_LINE && model.legendAcronyms === Links.LEGEND_ACRONYMS &&
  Export.LEGEND_ACRONYMS === Links.LEGEND_ACRONYMS && Export.SITE_SOURCES_LINE === Links.SITE_SOURCES_LINE);
check("markdown has no draft wording", noDraftWord(markdown));
check("csv has no draft wording", noDraftWord(csv));
check("docx text has no draft wording", noDraftWord(parts.plain));
check("markdown includes the site ID legend and sources line",
  markdown.indexOf(Export.LEGEND_ACRONYMS) !== -1 && markdown.indexOf(Export.SITE_SOURCES_LINE) !== -1);
check("docx text includes the site ID legend and sources line",
  parts.plain.indexOf(Export.LEGEND_ACRONYMS) !== -1 && parts.plain.indexOf(Export.SITE_SOURCES_LINE) !== -1);
check("docx plain text follows the record order", !missingInOrder(parts.plain, anchorsFor(model)), missingInOrder(parts.plain, anchorsFor(model)));
check("docx links the attack inventory anchor", parts.rels.indexOf("https://aisharedresponsibility.com/framework/attack-inventory/#overreliance") !== -1);
check("docx package has the Word parts",
  ["[Content_Types].xml", "word/document.xml", "word/styles.xml", "word/_rels/document.xml.rels"].every(function (name) {
    return parts.names.indexOf(name) !== -1;
  }));

const fedState = fixtureState();
fedState.model = "Federated-Consortium";
const fedNote = layers[0].federated_consortium_split.note;
const fedMd = Export.renderMarkdown(Export.buildExportModel(context(fedState)));
check("federated note is included for that operating model", fedMd.indexOf(fedNote) !== -1);

let netUsed = false;
const originalFetch = global.fetch;
global.fetch = function () { netUsed = true; return Promise.reject(new Error("fetch")); };
const OriginalXHR = global.XMLHttpRequest;
global.XMLHttpRequest = function () { netUsed = true; };
Export.renderMarkdown(model);
Export.renderCsv(model);
Export.renderDocx(model, fflate);
global.fetch = originalFetch;
if (OriginalXHR) global.XMLHttpRequest = OriginalXHR;
else delete global.XMLHttpRequest;
check("node render does not call fetch or XMLHttpRequest", netUsed === false);

const indexHtml = fs.readFileSync(path.join(ROOT, "tools/redteam-scope/index.html"), "utf8");
check("page offers the three download buttons",
  indexHtml.indexOf(">Word (.docx)<") !== -1 &&
  indexHtml.indexOf(">Markdown (.md)<") !== -1 &&
  indexHtml.indexOf(">Spreadsheet (.csv)<") !== -1);
check("page loads the zip library and the shared record locally",
  /src="vendor\/fflate-0\.8\.4\.umd\.js(?:\?v=[0-9a-f]{8,12})?"/.test(indexHtml) &&
  /src="export-record\.js(?:\?v=[0-9a-f]{8,12})?"/.test(indexHtml) &&
  indexHtml.search(/src="pdf-threat-links\.js(?:\?v=[0-9a-f]{8,12})?"/) <
    indexHtml.search(/src="export-record\.js(?:\?v=[0-9a-f]{8,12})?"/) &&
  indexHtml.search(/src="export-record\.js(?:\?v=[0-9a-f]{8,12})?"/) <
    indexHtml.search(/src="app\.js(?:\?v=[0-9a-f]{8,12})?"/));
check("button markup does not point at a network host",
  indexHtml.indexOf("cdn.") === -1 && indexHtml.indexOf("unpkg") === -1 && indexHtml.indexOf("jsdelivr") === -1);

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

async function browserDownloads() {
  const chrome = chromePath();
  if (!chrome) {
    check("Chrome is available for download checks", false, "set CHROME_PATH");
    return;
  }
  const puppeteer = require(PUPPETEER);
  const server = await serve();
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });
  const slug = "srf-redteam-scope-link-check-sample";
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    const seen = [];
    let watch = false;
    page.on("request", (req) => {
      if (watch) seen.push(req.url());
    });
    await page.evaluateOnNewDocument((saved) => {
      localStorage.setItem("srf-redteam-scope-v1", JSON.stringify(saved));
    }, state);
    const base = "http://127.0.0.1:" + server.address().port;
    await page.goto(base + "/tools/redteam-scope/", { waitUntil: "networkidle0", timeout: 60000 });
    await page.waitForFunction(() => {
      const word = document.querySelector("#btn-word");
      const md = document.querySelector("#btn-md");
      const csv = document.querySelector("#btn-csv");
      return word && md && csv && window.SrfRedteamExport && window.fflate;
    }, { timeout: 30000 });
    const loadUi = await page.evaluate(() => ({
      s3: !!(document.querySelector("#section-3") && document.querySelector("#section-3").classList.contains("is-collapsed")),
      s6: !!(document.querySelector("#section-6") && document.querySelector("#section-6").classList.contains("is-collapsed")),
      s3Aria: document.querySelector("#section-3-toggle") && document.querySelector("#section-3-toggle").getAttribute("aria-expanded"),
      s6Aria: document.querySelector("#section-6-toggle") && document.querySelector("#section-6-toggle").getAttribute("aria-expanded"),
      preview: !!document.querySelector("#btn-preview")
    }));
    check(
      "sections 3 and 6 start collapsed at 1280px",
      loadUi.s3 && loadUi.s6 && loadUi.s3Aria === "false" && loadUi.s6Aria === "false",
      JSON.stringify(loadUi)
    );
    check("#btn-preview is absent on load", !loadUi.preview);
    await page.evaluate(() => {
      window.__downloads = {};
      window.__netCalls = [];
      const origFetch = window.fetch;
      window.fetch = function () {
        window.__netCalls.push("fetch");
        return origFetch.apply(this, arguments);
      };
      const origOpen = XMLHttpRequest.prototype.open;
      XMLHttpRequest.prototype.open = function () {
        window.__netCalls.push("xhr");
        return origOpen.apply(this, arguments);
      };
      const origCreate = URL.createObjectURL.bind(URL);
      let lastBlob = null;
      URL.createObjectURL = function (blob) {
        lastBlob = blob;
        return origCreate(blob);
      };
      const origClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        const name = this.download || "";
        const blob = lastBlob;
        if (name && blob) {
          const pending = blob.arrayBuffer().then((buf) => {
            const bytes = new Uint8Array(buf);
            let binary = "";
            const chunk = 0x8000;
            for (let i = 0; i < bytes.length; i += chunk) {
              binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
            }
            window.__downloads[name] = btoa(binary);
          });
          window.__downloadPending = pending;
        }
        return origClick.apply(this, arguments);
      };
    });
    watch = true;
    for (const id of ["#btn-word", "#btn-md", "#btn-csv"]) {
      await page.click("#btn-download");
      await page.click(id);
      await page.waitForFunction(() => window.__downloadPending, { timeout: 10000 }).catch(() => {});
      await page.evaluate(() => window.__downloadPending || null);
    }
    await page.waitForFunction((names) => names.every((name) => window.__downloads[name]), { timeout: 30000 }, [
      slug + ".docx",
      slug + ".md",
      slug + ".csv"
    ]);
    watch = false;
    const packed = await page.evaluate((names) => {
      const out = { net: window.__netCalls.slice() };
      names.forEach((name) => { out[name] = window.__downloads[name]; });
      return out;
    }, [slug + ".docx", slug + ".md", slug + ".csv"]);
    check("tool download makes no fetch or XHR calls", packed.net.length === 0, packed.net.join(" "));
    check("tool download makes no browser requests", seen.length === 0, seen.join(" "));

    const gotMd = Buffer.from(packed[slug + ".md"], "base64").toString("utf8");
    const gotCsv = Buffer.from(packed[slug + ".csv"], "base64").toString("utf8");
    const gotDocx = Buffer.from(packed[slug + ".docx"], "base64");
    function stamp(value) {
      return value.replace(/Generated .*? via aisharedresponsibility\.com/g, "Generated STAMP via aisharedresponsibility.com");
    }
    check("downloaded markdown matches the shared record", stamp(gotMd) === stamp(markdown));
    check("downloaded csv matches the shared record", gotCsv === csv);
    const gotPlain = docxParts(gotDocx).plain;
    check("downloaded Word text matches the shared record", stamp(gotPlain) === stamp(parts.plain));
    check("downloaded files omit the draft-ID tag",
      gotMd.indexOf(DRAFT) === -1 && gotCsv.indexOf(DRAFT) === -1 && gotPlain.indexOf(DRAFT) === -1);
    check("downloaded Word, Markdown, and CSV have no draft wording",
      noDraftWord(gotMd) && noDraftWord(gotCsv) && noDraftWord(gotPlain));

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
    await page.click("#btn-download");
    await page.click("#btn-pdf");
    await page.waitForFunction(() => window.__pdfBase64, { timeout: 60000 });
    const pdfB64 = await page.evaluate(() => window.__pdfBase64);
    const pdfPath = path.join("/tmp", "redteam-scope-export-fixture.pdf");
    fs.writeFileSync(pdfPath, Buffer.from(pdfB64, "base64"));
    const pdfPageCount = Number(execFileSync("python3", ["-c",
      "from pypdf import PdfReader\n" +
      "print(len(PdfReader(" + JSON.stringify(pdfPath) + ").pages))\n"
    ], { encoding: "utf8" }).trim());
    check("downloaded PDF is a single page", pdfPageCount === 1, String(pdfPageCount));
    const pdfText = execFileSync("python3", ["-c",
      "from pypdf import PdfReader\n" +
      "print('\\n'.join((p.extract_text() or '') for p in PdfReader(" + JSON.stringify(pdfPath) + ").pages))\n"
    ], { encoding: "utf8" });
    check("downloaded PDF has no page-of footer", !/Page\s+\d+\s+of\s+\d+/i.test(pdfText));
    const pdfMiss = missingInOrder(pdfText, anchorsFor(model));
    check("PDF text follows the same fields and order", !pdfMiss, pdfMiss);
    check("downloaded markdown matches that PDF order", !missingInOrder(gotMd, anchorsFor(model)));

    const importPath = path.join("/tmp", "redteam-import-trim.json");
    fs.writeFileSync(importPath, JSON.stringify({
      system: "Trim import sample",
      gaps: "g".repeat(2100),
      evidenceNotes: "e".repeat(1100)
    }));
    let importAlert = "";
    page.on("dialog", async (dialog) => {
      importAlert = dialog.message();
      await dialog.accept();
    });
    await page.evaluate(() => localStorage.removeItem("srf-redteam-scope-v1"));
    await page.reload({ waitUntil: "networkidle0", timeout: 60000 });
    await page.waitForFunction(() => document.querySelector("#file-import"), { timeout: 30000 });
    const [fileChooser] = await Promise.all([
      page.waitForFileChooser(),
      page.click("#btn-import")
    ]);
    await fileChooser.accept([importPath]);
    const started = Date.now();
    while (Date.now() - started < 2000) {
      const open = await page.evaluate(() => {
        const d = document.getElementById("dc-confirm-dialog");
        return !!(d && (d.open || d.hasAttribute("open")));
      });
      if (open) {
        await page.click("#dc-confirm-ok");
        break;
      }
      await new Promise((r) => setTimeout(r, 50));
    }
    await page.waitForFunction(() => {
      const system = document.querySelector("#f-system");
      return system && system.value === "Trim import sample";
    }, { timeout: 30000 });
    const gapsLen = await page.$eval("#f-gaps", (el) => el.value.length);
    const notesLen = await page.$eval("#f-evidence-notes", (el) => el.value.length);
    check("JSON import trims rules of engagement to 2000 characters", gapsLen === 2000, String(gapsLen));
    check("JSON import trims evidence notes to 1000 characters", notesLen === 1000, String(notesLen));
    check("JSON import tells the user which fields were shortened",
      importAlert.indexOf("Rules of engagement / exclusions") !== -1 &&
      importAlert.indexOf("Evidence handling notes") !== -1,
      importAlert);

    await page.evaluate(() => localStorage.removeItem("srf-redteam-scope-v1"));
    await page.reload({ waitUntil: "networkidle0", timeout: 60000 });
    await page.waitForSelector("#f-model");
    await page.select("#f-model", "Self-Managed");
    const freshSelfManaged = await page.evaluate(() => ({
      notice: !!document.querySelector("#l5-reconfirm-keep"),
      layers: document.querySelector("#layers").innerText
    }));
    check("fresh Self-Managed does not show a false L5 reconfirmation notice",
      !freshSelfManaged.notice &&
      freshSelfManaged.layers.indexOf("Confirm the L5 finding owner still applies.") === -1,
      freshSelfManaged.layers);
    await page.select("#f-model", "AI-SaaS");
    await page.select("#f-model", "Self-Managed");
    const roundTripSelfManaged = await page.evaluate(() => !!document.querySelector("#l5-reconfirm-keep"));
    check("returning to Self-Managed without an ownership change does not re-trigger reconfirmation", !roundTripSelfManaged);

    await page.select("#f-vertical", "healthcare");
    await page.click("#section-3-toggle");
    await page.waitForSelector("details[data-record-excluded-threats]");
    await page.evaluate(() => {
      const details = document.querySelector("details[data-record-excluded-threats]");
      if (details) details.open = true;
    });
    await page.waitForSelector("#include-unencryptedcui");
    await page.evaluate(() => {
      const box = document.getElementById("include-unencryptedcui");
      if (!box) throw new Error("missing include-unencryptedcui");
      box.checked = true;
      box.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const optInState = await page.evaluate(() => ({
      open: !!(document.querySelector("details[data-record-excluded-threats]") && document.querySelector("details[data-record-excluded-threats]").open),
      focusedId: document.activeElement && document.activeElement.id,
      body: document.activeElement === document.body
    }));
    check("opt-in keeps excluded-threats disclosure open", optInState.open);
    check("opt-in keeps keyboard focus on the toggled checkbox",
      !optInState.body && optInState.focusedId === "include-unencryptedcui",
      JSON.stringify(optInState));

    await page.evaluate(() => {
      const c = document.getElementById("f-ownership-customer");
      if (c) c.click();
    });
    await page.click('[data-layer-id="L5"] .seg__btn[data-owner="other"]');
    await page.$eval("#L5-owner-other", (el) => {
      el.value = "Named L5 owner";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.click("#f-ownership-supplier");
    await page.waitForSelector("#l5-reconfirm-keep");
    await page.click("#l5-reconfirm-keep");
    const keepFocus = await page.evaluate(() => ({
      body: document.activeElement === document.body,
      owner: document.activeElement && document.activeElement.dataset && document.activeElement.dataset.owner
    }));
    check("Keep moves focus to the selected L5 owner control in the scoping tool",
      !keepFocus.body && keepFocus.owner === "other",
      JSON.stringify(keepFocus));

    const jsonInputHtml = fs.readFileSync(path.join(ROOT, "tools/redteam-scope/json-input/index.html"), "utf8");
    check("JSON input table region has a distinct landmark label",
      jsonInputHtml.indexOf('aria-label="Fields in the export table"') !== -1);
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

function idsFor(vertical, included) {
  return Export.relevantThreats(threats, vertical, null, included || []).map(function (row) { return row.id; }).sort();
}

const manufacturingIds = idsFor("manufacturing");
check("Manufacturing applicable count is 80 of 88", manufacturingIds.length === 80, String(manufacturingIds.length));
check("Manufacturing excludes unencryptedcui by default", manufacturingIds.indexOf("unencryptedcui") === -1);
check("Manufacturing includes algorithmweakenedearly", manufacturingIds.indexOf("algorithmweakenedearly") !== -1);
check("Manufacturing includes weakplatformmfa", manufacturingIds.indexOf("weakplatformmfa") !== -1);
check("Manufacturing includes stopnoncompliance", manufacturingIds.indexOf("stopnoncompliance") !== -1);
const mixed = idsFor("manufacturing", ["unencryptedcui"]);
check("mixed-regime opt-in adds unencryptedcui", mixed.indexOf("unencryptedcui") !== -1 && mixed.length === 81, String(mixed.length));

const EXCLUDED_BY_VERTICAL = {
  manufacturing: ["missingato", "opaquefederalmodelacq", "privacylessacquisition", "unencryptedcui", "unqualifiedclinicalmodel", "unregisteredclinicalplatform", "unscreenedmodelpersonnel", "untrustworthyclinicalsources"],
  finance: ["missingato", "opaquefederalmodelacq", "privacylessacquisition", "unencryptedcui", "unqualifiedclinicalmodel", "unregisteredclinicalplatform", "unscreenedmodelpersonnel", "untrustworthyclinicalsources"],
  healthcare: ["missingato", "opaquefederalmodelacq", "privacylessacquisition", "unencryptedcui", "unscreenedmodelpersonnel"],
  insurance: ["missingato", "opaquefederalmodelacq", "privacylessacquisition", "unencryptedcui", "unqualifiedclinicalmodel", "unregisteredclinicalplatform", "unscreenedmodelpersonnel", "untrustworthyclinicalsources"],
  "public-sector": ["unencryptedcui", "unqualifiedclinicalmodel", "unregisteredclinicalplatform", "unscreenedmodelpersonnel", "untrustworthyclinicalsources"],
  defense: ["missingato", "opaquefederalmodelacq", "privacylessacquisition", "unqualifiedclinicalmodel", "unregisteredclinicalplatform", "untrustworthyclinicalsources"]
};
const EXCLUSION_RATIONALES = {
  unencryptedcui: "This threat is defined around Controlled Unclassified Information under the defense data regime. Other sectors do not carry that CUI handling duty.",
  privacylessacquisition: "This threat is defined around federal artificial intelligence acquisition under Office of Management and Budget memorandum M-25-22. Other sectors do not carry that federal acquisition duty.",
  missingato: "This threat is defined around federal Authorization to Operate and FedRAMP. Other sectors do not carry that federal authorization duty.",
  untrustworthyclinicalsources: "This threat is defined around clinical decision support sources under ONC HTI-1. Other sectors do not carry that clinical source duty.",
  unregisteredclinicalplatform: "This threat is defined around clinical API application registration under ONC HTI-1. Other sectors do not carry that clinical registration duty.",
  unscreenedmodelpersonnel: "This threat is defined around personnel security clearances for high-assurance defense model infrastructure. Other sectors do not carry that clearance duty.",
  opaquefederalmodelacq: "This threat is defined around federal agency model acquisition transparency under Office of Management and Budget memorandum M-25-22. Other sectors do not carry that federal acquisition duty.",
  unqualifiedclinicalmodel: "This threat is defined around clinical predictive model qualification, including Software as a Medical Device under ONC HTI-1. Other sectors do not carry that clinical qualification duty."
};
const allThreatIds = threats.map(function (row) { return row.id; }).sort();
check("General applicability includes every threat", idsFor("").join(",") === allThreatIds.join(",") && allThreatIds.length === 88, String(allThreatIds.length));
Object.keys(EXCLUDED_BY_VERTICAL).forEach(function (vertical) {
  const excluded = EXCLUDED_BY_VERTICAL[vertical].slice().sort();
  const expected = allThreatIds.filter(function (id) { return excluded.indexOf(id) === -1; });
  const got = idsFor(vertical);
  check(vertical + " applicable threat IDs match the frozen fixture", got.join(",") === expected.join(","), got.join(","));
  const excludedRows = Export.excludedThreats(threats, vertical).map(function (row) { return row.id; }).sort();
  check(vertical + " excluded threat IDs match the frozen fixture", excludedRows.join(",") === excluded.join(","), excludedRows.join(","));
  excluded.forEach(function (id) {
    const row = threats.filter(function (item) { return item.id === id; })[0];
    check(vertical + " exclusion rationale is recorded for " + id,
      row && row.applicability && row.applicability.exclusion_rationale === EXCLUSION_RATIONALES[id],
      row && row.applicability ? row.applicability.exclusion_rationale : "missing");
  });
});
check("mixed-regime Manufacturing fixture keeps the other seven exclusions",
  mixed.filter(function (id) { return EXCLUDED_BY_VERTICAL.manufacturing.indexOf(id) !== -1; }).join(",") === "unencryptedcui");

const gapThreat = threats.filter(function (row) { return row.id === "algorithmweakenedearly"; })[0];
const gapNotes = Export.coverageNotes(gapThreat, "manufacturing", []);
check("algorithmweakenedearly shows the Manufacturing gap", gapNotes.indexOf("Gap: no linked control for Manufacturing.") !== -1, gapNotes.join(" | "));
const mfa = threats.filter(function (row) { return row.id === "weakplatformmfa"; })[0];
const mfaNotes = Export.coverageNotes(mfa, "manufacturing", []);
check("weakplatformmfa keeps partial OT coverage and the privileged MFA gap",
  mfaNotes.some(function (line) { return line.indexOf("Partial coverage:") === 0 && line.indexOf("SRF-L4-OPS-006") !== -1; }) &&
  mfaNotes.some(function (line) { return line.indexOf("Multi-Factor Authentication") !== -1; }),
  mfaNotes.join(" | "));

const mutated = JSON.parse(JSON.stringify(gapThreat));
mutated.related_controls = ["srf.control.common.SRF-COM-L4-004"];
check("mutating related_controls does not change Manufacturing applicability",
  Export.isThreatApplicable(mutated, "manufacturing", []) === Export.isThreatApplicable(gapThreat, "manufacturing", []));

const l5 = layers.filter(function (layer) { return layer.id === "L5"; })[0];
check("Self-Managed blank ownership is unresolved",
  Export.layerTier(l5, "Self-Managed", "").label === "Unresolved: choose Layer 5 model ownership");
const selfUnsetOwner = fixtureState();
selfUnsetOwner.model = "Self-Managed";
selfUnsetOwner.modelOwnership = "";
selfUnsetOwner.layers.L5 = { ownerType: "na", otherName: "", authRef: "" };
const selfUnsetModel = Export.buildExportModel(context(selfUnsetOwner));
check("Self-Managed unset L5 Finding owner is Unresolved without mutating ownerType",
  selfUnsetModel.byId.L5.owner === "Unresolved" &&
  selfUnsetOwner.layers.L5.ownerType === "na" &&
  selfUnsetModel.byId.L5.tier.label === "Unresolved: choose Layer 5 model ownership",
  JSON.stringify({ owner: selfUnsetModel.byId.L5.owner, ownerType: selfUnsetOwner.layers.L5.ownerType, tier: selfUnsetModel.byId.L5.tier.label }));
check("Self-Managed customer_owned L5 is testable",
  Export.layerTier(l5, "Self-Managed", "customer_owned").key === "testable");
check("Self-Managed external_supplier L5 needs authorization",
  Export.layerTier(l5, "Self-Managed", "external_supplier").key === "coordinate");

const billState = fixtureState();
billState.autonomy = "L3";
billState.autonomyLevel = "L3";
billState.overrideTier = "T3";
billState.interventionContact = "Duty officer";
billState.inventoryRef = "INV-3";
billState.inventoryLastReviewed = "";
billState.layers.L1.authRef = "Auth-1";
billState.layers.L3.authRef = "Auth-3";
billState.layers.L4.authRef = "Auth-4";
const billItems = Export.missingRequiredItems(billState, layers);
const billCounts = Export.missingRequiredCounts(billState, layers);
const billModel = Export.buildExportModel(context(billState));
check("L3 blank inventory date is one missing autonomy item",
  billCounts.total === 1 && billCounts.autonomy === 1 && billItems.length === 1 &&
  billItems[0].label === "Inventory last reviewed (autonomy L3)",
  JSON.stringify({ counts: billCounts, items: billItems }));
check("preview and export banner name the missing inventory date",
  billModel.bannerText.indexOf("Recorded authorization status: Approved with conditions") === 0 &&
  billModel.bannerText.indexOf("Record incomplete") !== -1 &&
  billModel.bannerText.indexOf("Inventory last reviewed (autonomy L3)") !== -1 &&
  billModel.bannerText.indexOf("Do not begin testing until all missing items are resolved.") !== -1 &&
  billModel.bannerText.indexOf("Every required item is recorded") === -1 &&
  billModel.bannerText.indexOf("both are resolved") === -1,
  billModel.bannerText);
check("banner omits categories whose count is 0",
  billModel.bannerText.indexOf("no named finding owner") === -1 &&
  billModel.bannerText.indexOf("layers with no authorization reference") === -1,
  billModel.bannerText);

const selfBlank = fixtureState();
selfBlank.model = "Self-Managed";
selfBlank.modelOwnership = "";
selfBlank.autonomy = "";
selfBlank.autonomyLevel = "";
selfBlank.layers.L5 = { ownerType: "other", otherName: "Named owner", authRef: "Auth-5" };
const selfBlankCounts = Export.missingRequiredCounts(selfBlank, layers);
const selfBlankItems = Export.missingRequiredItems(selfBlank, layers);
check("Self-Managed blank Layer 5 ownership is a Layer 5 item",
  selfBlankCounts.layer5 === 1 &&
  selfBlankItems.some(function (item) { return item.label === "Layer 5 model ownership"; }),
  JSON.stringify({ counts: selfBlankCounts, items: selfBlankItems }));
check("export banner uses the shared missing-item closing line",
  Export.buildExportModel(context(selfBlank)).bannerText.indexOf("both are resolved") === -1 &&
  Export.missingRequiredBannerText(selfBlank, layers) === Export.buildExportModel(context(selfBlank)).bannerText);

const completeState = fixtureState();
completeState.autonomy = "";
completeState.autonomyLevel = "";
completeState.layers.L1.authRef = "Auth-1";
completeState.layers.L3.authRef = "Auth-3";
completeState.layers.L4.authRef = "Auth-4";
const completeBanner = Export.buildExportModel(context(completeState)).bannerText;
check("complete non-agentic record uses the recorded-status complete line",
  completeBanner === "Recorded authorization status: Approved with conditions. Required fields complete. This record alone does not grant permission to test. Follow the recorded conditions.",
  completeBanner);
check("complete record no longer uses the old all-clear line",
  completeBanner.indexOf("Every required item is recorded") === -1,
  completeBanner);
check("tool sources no longer say both are resolved",
  fs.readFileSync(path.join(ROOT, "tools/redteam-scope/app.js"), "utf8").indexOf("both are resolved") === -1 &&
  fs.readFileSync(path.join(ROOT, "tools/redteam-scope/export-record.js"), "utf8").indexOf("both are resolved") === -1);

const selfState = fixtureState();
selfState.model = "Self-Managed";
selfState.modelOwnership = "external_supplier";
selfState.deploymentCharacteristics = ["on-premises", "air-gapped-disconnected"];
selfState.autonomy = "L5";
selfState.autonomyLevel = "L5";
selfState.overrideTier = "T4";
selfState.interventionContact = "Incident Commander";
selfState.inventoryRef = "INV-12";
selfState.inventoryLastReviewed = "2026-11-30";
selfState.contractClauseRef = "";
selfState.layers.L5 = { ownerType: "other", otherName: "Named supplier", authRef: "Auth-5" };
selfState.providerEnforcedTermination = "unknown";
const selfModel = Export.buildExportModel(context(selfState, "STAMP"));
selfModel.blocks = selfModel.blocks; // keep lint quiet
const selfMd = Export.renderMarkdown(Export.buildExportModel({
  state: selfState, layers: layers, models: models, threats: threats, links: Links, generatedAt: "STAMP",
  oversight: JSON.parse(fs.readFileSync(path.join(ROOT, "data/oversight-levels.json"), "utf8"))
}));
check("exports label Self-Managed as a site extension", selfMd.indexOf("Self-Managed (site extension)") !== -1);
check("A-3 renders Not recorded (recommended)", selfMd.indexOf("Not recorded (recommended)") !== -1);
check("unknown provider halt prompt is in Markdown", selfMd.indexOf("Confirm whether the model provider runtime enforces execution halt") !== -1);
const selfCsv = Export.renderCsv(Export.buildExportModel({
  state: selfState, layers: layers, models: models, threats: threats, links: Links, generatedAt: "STAMP",
  oversight: JSON.parse(fs.readFileSync(path.join(ROOT, "data/oversight-levels.json"), "utf8"))
}));
const selfParsed = parseCsv(selfCsv);
check("CSV record-level values repeat on every layer row",
  selfParsed.slice(1).every(function (row) {
    return row[8] === selfParsed[1][8] && row[9] === selfParsed[1][9] && row[10] === selfParsed[1][10] && row[11] === selfParsed[1][11];
  }));
check("CSV column 10 includes air-gapped constraints",
  selfParsed[1][9].indexOf("On-premises; Air-gapped or disconnected") !== -1 &&
  selfParsed[1][9].indexOf("local manual halt without cloud connectivity") !== -1,
  selfParsed[1][9]);
check("CSV omits stop test scenarios", selfCsv.indexOf("Stop command ignored") === -1);
check("CSV omits the provider halt review prompt", selfCsv.indexOf("Confirm whether the model provider runtime enforces execution halt") === -1);
check("CSV A-3 is Not recorded (recommended)", selfParsed[1][10].indexOf("A-3 contract clause: Not recorded (recommended)") !== -1, selfParsed[1][10]);

["true", "false", "unknown"].forEach(function (value) {
  const st = fixtureState();
  st.providerEnforcedTermination = value;
  const lines = Export.providerTerminationLines(st, threats);
  check("provider_enforced_termination " + value + " has a result line", lines.length > 0, lines.join(" | "));
});

browserDownloads().then(() => {
  if (failed) {
    console.log(failed + " failed");
    process.exit(1);
  }
  console.log("All export checks passed");
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
