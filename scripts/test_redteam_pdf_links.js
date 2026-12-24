#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const Links = require(path.join(ROOT, "tools/redteam-scope/pdf-threat-links.js"));
const { jsPDF } = require(path.join(ROOT, "shared/vendor/jspdf-2.5.1.umd.min.js"));
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");

let failed = 0;
function check(name, cond, detail) {
  if (cond) console.log("PASS " + name);
  else {
    failed += 1;
    console.log("FAIL " + name + (detail ? " " + detail : ""));
  }
}

const threats = JSON.parse(fs.readFileSync(path.join(ROOT, "data/threats.json"), "utf8")).threats;
const modes = {};
threats.forEach((t) => {
  modes[t.source.link_mode] = (modes[t.source.link_mode] || 0) + 1;
});
check("labelled and site-entry counts stay put and official links are the rest",
  modes["link-labelled"] === 4 && modes["site-entry-labelled"] === 46 &&
    modes.link === threats.length - 4 - 46,
  JSON.stringify(modes));

check("link blue contrast is at least 4.5:1", Links.contrastOnWhite(Links.LINK_RGB) >= 4.5,
  String(Links.contrastOnWhite(Links.LINK_RGB)));
check("legend line matches the signed wording",
  Links.LEGEND_LINE === "Linked IDs open the original source. Full addresses are listed under Sources at the end.");
check("acronym legend matches the signed wording",
  Links.LEGEND_ACRONYMS === "Shared Responsibility Framework (SRF). Site Identifier (ID) (site-defined risk): the ID links to this site's own entry for it, not to an external standards body. Site label, source cited: an ID that this site named, based on the cited public source. OWASP GenAI Data Security (DSGAI) links open the catalog's main page.");
check("acronym legend has no draft wording",
  !/\bdraft\b/i.test(Links.LEGEND_ACRONYMS));
check("shared sources line matches the signed wording",
  Links.SITE_SOURCES_LINE === "Site entries for site-defined risks: https://aisharedresponsibility.com/framework/attack-inventory/ (each site ID opens its own entry).");
check("shared sources line has no draft wording",
  !/\bdraft\b/i.test(Links.SITE_SOURCES_LINE));
check("draft tag is not exported from the link module", Links.TAG_DRAFT === undefined);
check("labelled tag matches the signed wording", Links.TAG_LABELLED === "(site label, source cited)");

const appJs = fs.readFileSync(path.join(ROOT, "tools/redteam-scope/app.js"), "utf8");
const indexHtml = fs.readFileSync(path.join(ROOT, "tools/redteam-scope/index.html"), "utf8");
check("the PDF tool uses the link module", appJs.indexOf("SrfPdfThreatLinks") !== -1);
check("the page loads the link module before the app",
  /src="pdf-threat-links\.js(?:\?v=[0-9a-f]{8,12})?"/.test(indexHtml) &&
  indexHtml.search(/src="pdf-threat-links\.js(?:\?v=[0-9a-f]{8,12})?"/) <
    indexHtml.search(/src="app\.js(?:\?v=[0-9a-f]{8,12})?"/));

let copied = true;
let allow = true;
const urls = new Set();
const siteKeys = new Set();
threats.forEach((t) => {
  const got = Links.linkUrl(t);
  if (t.source.link_mode === "link" || t.source.link_mode === "link-labelled") {
    if (got !== t.source.url) copied = false;
    if (got) urls.add(got);
  } else if (t.source.link_mode === "site-entry-labelled") {
    const expected = "https://aisharedresponsibility.com" + t.site_entry.path;
    if (got !== expected) copied = false;
    if (Links.sourceKey(t) !== Links.SITE_SOURCE_KEY) copied = false;
    siteKeys.add(Links.sourceKey(t));
    if (got) urls.add(got);
  } else if (got !== null) {
    copied = false;
  }
  if (got && t.source.link_mode !== "site-entry-labelled" && !Links.hostAllowed(got)) allow = false;
});
check("the linker returns the stored target", copied);
const publisherUrls = new Set();
let siteAnchors = 0;
threats.forEach((t) => {
  if (t.source.link_mode === "site-entry-labelled") siteAnchors += 1;
  else if (t.source.url) publisherUrls.add(t.source.url);
});
check("publisher URLs plus one anchor per site id",
  urls.size === publisherUrls.size + siteAnchors,
  String(urls.size) + " vs " + (publisherUrls.size + siteAnchors));
check("draft ids share one sources key", siteKeys.size === 1);
check("linked hosts are allowlisted", allow);
check("a site-entry path outside the attack inventory is not a link", Links.linkUrl({
  id: "overreliance",
  source: { link_mode: "site-entry-labelled" },
  site_entry: { kind: "attack-inventory-anchor", path: "/tools/redteam-scope/#overreliance" }
}) === null);
check("a site-entry fragment that does not match the id is not a link", Links.linkUrl({
  id: "overreliance",
  source: { link_mode: "site-entry-labelled" },
  site_entry: { kind: "attack-inventory-anchor", path: "/framework/attack-inventory/#other" }
}) === null);
check("a missing source block is not a link", Links.linkUrl({ id: "directpromptinjection", name: "Direct prompt injection" }) === null);
check("a site host is not linked", Links.linkUrl({
  id: "x",
  source: { link_mode: "link", url: "https://aisharedresponsibility.com/data/threats.json" }
}) === null);
check("DSGAI ids share one URL", new Set(threats.filter((t) => t.dsgai).map((t) => Links.linkUrl(t))).size === 1);

function measure(text, size) {
  return text.length * (size === 6 ? 3 : 5);
}
const long = threats.find((t) => t.id === "outputcontainsconventionalinjection");
const lines = Links.layoutThreat(long, measure, 40, 1);
const linkPieces = [];
lines.forEach((line) => line.forEach((p) => { if (p.url) linkPieces.push(p); }));
check("a long id gets one link box per wrapped line", linkPieces.length >= 2, String(linkPieces.length));
check("wrapped link text is only the id", linkPieces.map((p) => p.text).join("") === long.id);
check("the link URL is source.url on every wrapped line", linkPieces.every((p) => p.url === long.source.url));
const tagLine = Links.layoutThreat(threats.find((t) => t.id === "harvestnowdecryptlater"), measure, 400, 2);
const tagBits = [];
tagLine.forEach((line) => line.forEach((p) => tagBits.push(p)));
check("the site-label tag is outside the link",
  tagBits.filter((p) => !p.url).map((p) => p.text).join("").indexOf(Links.TAG_LABELLED) !== -1 &&
  tagBits.filter((p) => p.url).map((p) => p.text).join("") === "harvestnowdecryptlater");
const draft = threats.find((t) => t.id === "overreliance");
const draftBits = [];
Links.layoutThreat(draft, measure, 400, 7).forEach((line) => line.forEach((p) => draftBits.push(p)));
check("no draft wording is printed for a site-entry threat",
  !/\bdraft\b/i.test(draftBits.filter((p) => !p.url).map((p) => p.text).join("")));
check("the draft id is still linked",
  draftBits.filter((p) => p.url).map((p) => p.text).join("") === "overreliance");
check("the draft link is the stored site entry",
  draftBits.filter((p) => p.url).every((p) => p.url === "https://aisharedresponsibility.com" + draft.site_entry.path));

const doc = new jsPDF({ unit: "pt", format: "letter" });
doc.setFont("helvetica", "normal");
doc.setFontSize(8);
const narrowPdf = path.join("/tmp", "threat-id-wrapped.pdf");
Links.drawThreat(doc, long, 54, 72, 70, 11, 1, null);
fs.writeFileSync(narrowPdf, Buffer.from(doc.output("arraybuffer")));
execFileSync("python3", ["-c",
  "from pypdf import PdfReader\n" +
  "urls=[]\n" +
  "for page in PdfReader(" + JSON.stringify(narrowPdf) + ").pages:\n" +
  "    for annot in page.get('/Annots') or []:\n" +
  "        uri=(annot.get_object().get('/A') or {}).get('/URI')\n" +
  "        if uri: urls.append(str(uri))\n" +
  "print('narrow annotations', len(urls))\n" +
  "assert len(urls) >= 2\n" +
  "assert all(u == " + JSON.stringify(long.source.url) + " for u in urls)\n"
], { stdio: "inherit" });
const anns = doc.internal.getCurrentPageInfo().pageContext.annotations.filter((a) => a.type === "link");
check("the built narrow PDF has a link box on each wrapped line", anns.length >= 2, String(anns.length));
check("each built link box uses source.url", anns.every((a) => a.options.url === long.source.url));

const plain = new jsPDF({ unit: "pt", format: "letter" });
Links.drawThreat(plain, { id: "overreliance", name: "Over-reliance and automation bias" }, 54, 72, 400, 11, null, null);
const plainAnns = plain.internal.getCurrentPageInfo().pageContext.annotations.filter((a) => a.type === "link");
check("a missing source block falls back to unlinked text", plainAnns.length === 0);

const measureDoc = new jsPDF({ unit: "pt", format: "letter" });
measureDoc.setFont("helvetica", "normal");
measureDoc.setFontSize(8);
let maxIdWidth = 0;
threats.forEach((t) => {
  maxIdWidth = Math.max(maxIdWidth, measureDoc.getTextWidth(String(t.id)));
});

function serve() {
  const types = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".woff2": "font/woff2"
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

async function personaLessScope(browser, base) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  await page.setViewport({ width: 1280, height: 900 });
  await page.setRequestInterception(true);
  const doc = JSON.parse(fs.readFileSync(path.join(ROOT, "data/threats.json"), "utf8"));
  const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fixtures/persona-less-agentic-threats.json"), "utf8"));
  doc.threats = doc.threats.concat(fixture.threats);
  const body = JSON.stringify(doc);
  page.on("request", (req) => {
    if (req.url().split("?")[0].endsWith("/data/threats.json")) {
      req.respond({ status: 200, contentType: "application/json", body: body });
    } else {
      req.continue();
    }
  });
  await page.goto(base + "/tools/redteam-scope/", { waitUntil: "load", timeout: 60000 });
  await page.waitForFunction(() => {
    const list = document.querySelector(".rec-threats");
    return list
      && list.textContent.indexOf("Memory Poisoning") !== -1
      && list.textContent.indexOf("Persona-less row with no control mapped yet") !== -1;
  }, { timeout: 30000 });
  check("red team scoping renders persona-less threats without a page error", errors.length === 0, errors.join("; "));
  await page.close();
}

function pdfMarginCheck(pdfPath, caseLabel, signoff) {
  const mode = signoff ? "--meta-signoff-margin" : "--text-margin";
  const passTag = signoff ? "PASS meta signoff margin" : "PASS text margin";
  const out = execFileSync("python3", [
    path.join(ROOT, "scripts/check_redteam_pdf.py"),
    mode,
    pdfPath,
    "#347 " + caseLabel + " PDF text stays within right margin"
  ], { encoding: "utf8" });
  const match = out.match(/max_right_x=([\d.]+)/);
  const maxX = match ? Number(match[1]) : NaN;
  const authMatch = out.match(/max_authorizer_x=([\d.]+)/);
  const authMaxX = authMatch ? Number(authMatch[1]) : NaN;
  const passed = out.includes(passTag);
  check("#347 " + caseLabel + " PDF right margin", passed, "max_x=" + maxX + " " + out.trim());
  return signoff ? { maxX, authMaxX } : maxX;
}

function longMetaField(prefix) {
  return (prefix + " ").repeat(14).trim();
}

function installPdfCaptureScript() {
  return () => {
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
  };
}

async function clickExportPdf(page) {
  await page.evaluate(() => { window.__pdfBase64 = ""; });
  await page.click("#btn-download");
  await page.click("#btn-pdf");
  await page.waitForFunction(() => window.__pdfBase64, { timeout: 120000 });
  return Buffer.from(await page.evaluate(() => window.__pdfBase64), "base64");
}

function pdf347States() {
  const customerLayers = {};
  ["L1", "L2", "L3", "L4", "L5"].forEach((id) => {
    customerLayers[id] = { ownerType: "customer", otherName: "", authRef: "" };
  });
  const filledLayers = {
    L1: { ownerType: "customer", otherName: "", authRef: "" },
    L2: { ownerType: "customer", otherName: "", authRef: "Grant, \"A-1\"\nsecond line" },
    L3: { ownerType: "other", otherName: "Alex, Owner", authRef: "" },
    L4: { ownerType: "provider", otherName: "", authRef: "" },
    L5: { ownerType: "na", otherName: "", authRef: "" }
  };
  const incompleteLayers = {};
  ["L1", "L2", "L3", "L4", "L5"].forEach((id) => {
    if (id === "L3") incompleteLayers[id] = { ownerType: "other", otherName: "", authRef: "" };
    else if (id === "L5") incompleteLayers[id] = { ownerType: "na", otherName: "", authRef: "" };
    else incompleteLayers[id] = { ownerType: "customer", otherName: "", authRef: "" };
  });
  return {
    filled: {
      system: "Filled scope sample",
      org: "Example agency",
      vendor: "Example provider",
      testers: "Internal red team",
      model: "AI-SaaS",
      vertical: "healthcare",
      autonomy: "L2",
      window: "2026-08-04 to 2026-08-15",
      layers: filledLayers,
      evidenceNotes: "Retention follows the target org incident policy.",
      gaps: "No destructive testing on production systems.",
      decision: "Approved with conditions",
      date: "2026-12-15",
      approver: "Sample authorizer",
      review: "2026-12-31"
    },
    incomplete: {
      system: "Incomplete scope sample",
      org: "",
      vendor: "",
      testers: "",
      model: "AI-SaaS",
      vertical: "",
      autonomy: "",
      window: "",
      layers: incompleteLayers,
      evidenceNotes: "",
      gaps: "",
      decision: "Not decided",
      date: "2026-12-15",
      approver: "",
      review: ""
    },
    federated: {
      system: "Federated scope sample",
      org: "Consortium member",
      vendor: "Shared platform",
      testers: "Joint red team",
      model: "Federated-Consortium",
      vertical: "",
      autonomy: "L1",
      window: "2026-09-01 to 2026-09-14",
      layers: customerLayers,
      evidenceNotes: "",
      gaps: "No cross-member production traffic.",
      decision: "Approved",
      date: "2026-12-15",
      approver: "Consortium lead",
      review: ""
    },
    longMeta: {
      system: "Long summary metadata and sign-off wrap sample",
      org: longMetaField("Target organization program office"),
      vendor: longMetaField("Managed service provider entity"),
      testers: longMetaField("External red team contractor"),
      model: "AI-SaaS",
      vertical: "healthcare",
      autonomy: "L2 assisted oversight",
      window: longMetaField("Engagement window with holidays"),
      layers: customerLayers,
      evidenceNotes: "",
      gaps: "",
      decision: "Approved",
      date: longMetaField("2026-12-15 authorization date"),
      approver: longMetaField("Authorizer name and role"),
      review: longMetaField("Re-scope review milestone")
    }
  };
}

async function pdf347MarginCases(browser, base) {
  const cases = pdf347States();
  const maxEdges = {};
  let longMetaEdges = null;
  for (const name of Object.keys(cases)) {
    const casePage = await browser.newPage();
    await casePage.setViewport({ width: 1280, height: 900 });
    await casePage.evaluateOnNewDocument(installPdfCaptureScript());
    await casePage.goto(base + "/tools/redteam-scope/", { waitUntil: "networkidle0", timeout: 120000 });
    await casePage.evaluate((saved) => {
      localStorage.setItem("srf-redteam-scope-v1", JSON.stringify(saved));
    }, cases[name]);
    await casePage.reload({ waitUntil: "networkidle0", timeout: 120000 });
    await casePage.waitForFunction(() => document.querySelector("#btn-pdf"), { timeout: 30000 });
    const bytes = await clickExportPdf(casePage);
    const pdfPath = path.join("/tmp", "redteam-347-" + name + ".pdf");
    fs.writeFileSync(pdfPath, bytes);
    const signoff = name === "longMeta";
    const edge = pdfMarginCheck(pdfPath, name, signoff);
    maxEdges[name] = signoff ? edge.maxX : edge;
    if (signoff) longMetaEdges = edge;
    await casePage.close();
  }
  console.log("347 max right-edge x values: " + JSON.stringify(maxEdges));
  if (longMetaEdges) {
    console.log(
      "longMeta authorizer max x=" + longMetaEdges.authMaxX +
      " (Date column starts at 354 pt)"
    );
  }
}

async function pdfPagedOverflowCase(browser, base) {
  const doc = JSON.parse(fs.readFileSync(path.join(ROOT, "data/threats.json"), "utf8"));
  const extra = [];
  for (let copy = 0; copy < 3; copy += 1) {
    doc.threats.forEach((threat, index) => {
      extra.push(Object.assign({}, threat, {
        id: threat.id + "_pad" + copy + "_" + index,
        affected_layers: ["L1", "L2", "L3", "L4", "L5"]
      }));
    });
  }
  const bloated = Object.assign({}, doc, {
    threats: doc.threats.concat(extra),
    count: doc.threats.length + extra.length
  });
  const body = JSON.stringify(bloated);
  const layers = {};
  ["L1", "L2", "L3", "L4", "L5"].forEach((id) => {
    layers[id] = { ownerType: "customer", otherName: "", authRef: "" };
  });
  const saved = {
    system: "Paged layout sample",
    org: "Sample org",
    vendor: "Sample provider",
    testers: "Sample team",
    model: "IaaS",
    vertical: "",
    autonomy: "",
    window: "",
    layers: layers,
    evidenceNotes: "",
    gaps: "",
    decision: "Approved",
    date: "2026-12-15",
    approver: "Sample authorizer",
    review: ""
  };
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    if (req.url().split("?")[0].endsWith("/data/threats.json")) {
      req.respond({ status: 200, contentType: "application/json", body: body });
    } else {
      req.continue();
    }
  });
  await page.evaluateOnNewDocument((state) => {
    localStorage.setItem("srf-redteam-scope-v1", JSON.stringify(state));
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
  }, saved);
  await page.goto(base + "/tools/redteam-scope/", { waitUntil: "networkidle0", timeout: 180000 });
  await page.waitForFunction(() => document.querySelector("#btn-pdf"), { timeout: 60000 });
  const bytes = await clickExportPdf(page);
  const pdfPath = path.join("/tmp", "redteam-paged-overflow.pdf");
  fs.writeFileSync(pdfPath, bytes);
  console.log("wrote " + pdfPath + " " + fs.statSync(pdfPath).size + " bytes");
  execFileSync("python3", [
    path.join(ROOT, "scripts/check_redteam_pdf.py"),
    "--paged-record",
    pdfPath
  ], { stdio: "inherit" });
  await page.close();
}

async function samplePdf() {
  const puppeteer = require(PUPPETEER);
  const chrome = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/local/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ].filter(Boolean).find((p) => fs.existsSync(p));
  if (!chrome) {
    check("Chrome is available for the sample PDF", false, "set CHROME_PATH");
    return;
  }
  const server = await serve();
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.evaluateOnNewDocument(() => {
      const layers = {};
      ["L1", "L2", "L3", "L4", "L5"].forEach((id) => {
        layers[id] = { ownerType: "customer", otherName: "", authRef: "" };
      });
      localStorage.setItem("srf-redteam-scope-v1", JSON.stringify({
        system: "Link check sample",
        org: "Sample org",
        vendor: "Sample provider",
        testers: "Sample team",
        model: "IaaS",
        vertical: "",
        autonomy: "",
        window: "",
        layers: layers,
        evidenceNotes: "",
        gaps: "",
        decision: "Not decided",
        date: "2026-12-15",
        approver: "Sample authorizer",
        review: ""
      }));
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
    const base = "http://127.0.0.1:" + server.address().port;
    await personaLessScope(browser, base);
    await page.goto(base + "/tools/redteam-scope/", { waitUntil: "load", timeout: 60000 });
    await page.waitForFunction(() => {
      const sel = document.querySelector("#f-model");
      return sel && Array.from(sel.options).some((o) => o.value === "IaaS");
    }, { timeout: 30000 });
    await page.select("#f-model", "IaaS");
    await page.$eval("#f-system", (el) => {
      el.value = "Link check sample";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.click("#btn-download");
    await page.click("#btn-pdf");
    await page.waitForFunction(() => window.__pdfBase64, { timeout: 60000 });
    const b64 = await page.evaluate(() => window.__pdfBase64);
    const pdfPath = process.env.REDTEAM_PDF || "/tmp/redteam-scope-sample.pdf";
    fs.writeFileSync(pdfPath, Buffer.from(b64, "base64"));
    console.log("wrote " + pdfPath + " " + fs.statSync(pdfPath).size + " bytes");
    const samplePages = Number(execFileSync("python3", ["-c",
      "from pypdf import PdfReader\n" +
      "print(len(PdfReader(" + JSON.stringify(pdfPath) + ").pages))\n"
    ], { encoding: "utf8" }).trim());
    check("sample PDF export is a single page", samplePages === 1, String(samplePages));
    const args = [
      path.join(ROOT, "scripts/check_redteam_pdf.py"),
      pdfPath,
      String(maxIdWidth)
    ];
    if (process.env.REDTEAM_ARTIFACTS) args.push(process.env.REDTEAM_ARTIFACTS);
    execFileSync("python3", args, { stdio: "inherit" });
    await pdf347MarginCases(browser, base);
    await pdfPagedOverflowCase(browser, base);
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

samplePdf().then(() => {
  if (failed) {
    console.log(failed + " failed");
    process.exit(1);
  }
  console.log("All link unit checks passed");
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
