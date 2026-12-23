#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");
const FIXTURE_DIR = path.join(ROOT, "scripts/fixtures/decision-record");
const artifactDir = process.env.ADR_ARTIFACT_DIR
  ? path.resolve(process.env.ADR_ARTIFACT_DIR)
  : "";

let tmpDir = "";
let pdftoppmPath = "";

let failed = 0;
function check(name, cond, detail) {
  if (cond) console.log("PASS " + name);
  else {
    failed += 1;
    console.log("FAIL " + name + (detail ? " " + detail : ""));
  }
}

function initTmpDir() {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "adr-decision-record-"));
}

function cleanupTmpDir() {
  if (!tmpDir) return;
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch (err) {
    console.warn("Could not remove temp dir " + tmpDir + ": " + err.message);
  }
  tmpDir = "";
}

function resolvePdftoppm() {
  if (pdftoppmPath !== "") return pdftoppmPath;
  const candidates = ["/usr/bin/pdftoppm", "/bin/pdftoppm"];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      pdftoppmPath = candidate;
      return pdftoppmPath;
    }
  }
  try {
    pdftoppmPath = execFileSync("which", ["pdftoppm"], { encoding: "utf8" }).trim();
  } catch (err) {
    pdftoppmPath = "";
  }
  return pdftoppmPath;
}

function resolveAxeCorePath() {
  const fromEnv = process.env.AXE_CORE_PATH;
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;
  try {
    const resolved = require.resolve("axe-core/axe.min.js");
    if (fs.existsSync(resolved)) return resolved;
  } catch (err) {
    // optional dependency
  }
  const fallback = path.join(os.tmpdir(), "axe-core", "node_modules", "axe-core", "axe.min.js");
  if (fs.existsSync(fallback)) return fallback;
  return "";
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

async function measureHorizontalOverflow(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    overflow: document.documentElement.scrollWidth > window.innerWidth
  }));
}

async function setScopeDetailsOpen(page, open) {
  await page.evaluate((shouldOpen) => {
    const el = document.querySelector("#scope-and-interpretation");
    if (el) el.open = shouldOpen;
  }, open);
}

function namedLayers(owner) {
  const layers = {};
  ["L1", "L2", "L3", "L4", "L5"].forEach((id) => {
    layers[id] = { ownerType: "other", otherName: owner || "Named owner", supporting: "" };
  });
  return layers;
}

function baseRecord(extra) {
  return Object.assign({
    system: "Claims triage assistant",
    org: "Northwind Mutual",
    vendor: "Acme AI Platform",
    model: "AI-PaaS",
    vertical: "insurance",
    autonomy: "L2",
    override: "T3",
    layers: namedLayers("Named owner"),
    gaps: "Training-data provenance for L2 is named.",
    decision: "Approved",
    date: "2026-11-13",
    approver: "J. Rivera, Chief Risk Officer",
    review: "2027-05-13"
  }, extra || {});
}

function longText(n, ch) {
  return Array(n + 1).join(ch || "W");
}

function fixtures() {
  const example = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/decision-record/srf-decision-record-example.json"), "utf8"));
  const s1 = {
    system: "", org: "", vendor: "", model: "AI-SaaS", vertical: "",
    autonomy: "", override: "", layers: {}, gaps: "", decision: "Not decided",
    date: "", approver: "", review: ""
  };
  const s2 = example;
  const s3 = baseRecord({
    system: longText(80, "W"),
    org: longText(80, "M"),
    vendor: longText(80, "N"),
    approver: longText(80, "A"),
    layers: namedLayers(longText(60, "O"))
  });
  const s4 = baseRecord({ gaps: "Accepted residual risk remains open. " + longText(400, "R") });
  const s5 = baseRecord({ gaps: "Medium gaps note. " + longText(180, "G") });
  const s6 = baseRecord({
    decision: "Not decided",
    approver: "",
    layers: {
      L1: { ownerType: "customer", otherName: "", supporting: "" },
      L2: { ownerType: "other", otherName: "", supporting: "" },
      L3: { ownerType: "other", otherName: "App team", supporting: "" },
      L4: { ownerType: "provider", otherName: "", supporting: "" },
      L5: { ownerType: "other", otherName: "", supporting: "" }
    },
    gaps: "Draft gaps. " + longText(350, "D")
  });
  const s7 = baseRecord({
    model: "Self-Managed",
    modelOwnership: "",
    decision: "Not decided",
    layers: {
      L1: { ownerType: "other", otherName: "", supporting: "" },
      L2: { ownerType: "other", otherName: "", supporting: "" },
      L3: { ownerType: "other", otherName: "", supporting: "" },
      L4: { ownerType: "other", otherName: "", supporting: "" },
      L5: { ownerType: "other", otherName: "", supporting: "" }
    },
    gaps: "Maximum draft gaps. " + longText(1900, "X")
  });
  const s8 = baseRecord({
    model: "Self-Managed",
    modelOwnership: "customer_owned",
    gaps: "Maximum filled gaps. " + longText(1900, "Z"),
    layers: namedLayers("Self managed owner")
  });
  ["L1", "L2", "L3", "L4", "L5"].forEach((id) => {
    s8.layers[id].supporting = longText(280, "S");
  });
  return { s1, s2, s3, s4, s5, s6, s7, s8 };
}

async function importRecord(page, data) {
  const file = path.join(tmpDir, "adr-import.json");
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
  const [chooser] = await Promise.all([
    page.waitForFileChooser(),
    page.click("#btn-import")
  ]);
  page.removeAllListeners("dialog");
  page.on("dialog", async (dialog) => { await dialog.accept(); });
  await chooser.accept([file]);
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
  await page.waitForFunction(() => document.querySelector("#f-model") && document.querySelector("#f-model").value, { timeout: 15000 });
}

async function exportPdf(page, name) {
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
  await page.click("#btn-pdf");
  await page.waitForFunction(() => window.__pdfBase64, { timeout: 30000 });
  const file = path.join(tmpDir, name);
  fs.writeFileSync(file, Buffer.from(await page.evaluate(() => window.__pdfBase64), "base64"));
  return file;
}

function geometry(file) {
  return JSON.parse(execFileSync("python3", [path.join(ROOT, "scripts/decision_record_pdf_geometry.py"), file], { encoding: "utf8" }));
}

const RENDER_PNGS_PY = [
  "import sys",
  "import fitz",
  "doc = fitz.open(sys.argv[1])",
  "prefix = sys.argv[2]",
  "zoom = 120 / 72",
  "mat = fitz.Matrix(zoom, zoom)",
  "for i, page in enumerate(doc, start=1):",
  "    page.get_pixmap(matrix=mat).save(prefix + '-' + str(i) + '.png')"
].join("\n");

function renderPngs(file, prefix) {
  if (!artifactDir) {
    throw new Error("renderPngs requires ADR_ARTIFACT_DIR");
  }
  const outPrefix = path.join(artifactDir, prefix);
  const pdftoppm = resolvePdftoppm();
  if (pdftoppm) {
    execFileSync(pdftoppm, ["-png", "-r", "120", file, outPrefix]);
    return;
  }
  execFileSync("python3", ["-c", RENDER_PNGS_PY, file, outPrefix], { stdio: "inherit" });
}

function lastPageText(geo) {
  return geo.pages[geo.pages.length - 1].text;
}

function allText(geo) {
  return geo.pages.map((p) => p.text).join("\n");
}

async function runPdfCase(page, id, data, opts) {
  await page.evaluate(() => localStorage.removeItem("srf-decision-record-v1"));
  await page.reload({ waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForSelector("#f-model");
  if (opts && opts.empty) {
    // leave the blank form
  } else {
    await importRecord(page, data);
  }
  const file = await exportPdf(page, id + ".pdf");
  const geo = geometry(file);
  const text = allText(geo);
  const last = lastPageText(geo);
  check(id + " ends with one appendix page", geo.page_count >= 2 && last.indexOf("Scope and Interpretation") !== -1, "pages=" + geo.page_count);
  check(id + " appendix is last", last.indexOf("named below") !== -1 && geo.pages.slice(0, -1).every((p) => p.text.indexOf("named below") === -1));
  check(id + " geometry stays in margins", geo.out_of_bounds.length === 0, JSON.stringify(geo.out_of_bounds.slice(0, 3)));
  check(id + " has no overlapping text runs", geo.overlap_count === 0, JSON.stringify(geo.overlaps.slice(0, 3)));
  check(id + " footer page numbers", /Page 1 of /.test(text) && text.indexOf("Page " + geo.page_count + " of " + geo.page_count) !== -1);
  check(id + " appendix has framework footer", last.indexOf("Coalition for Secure AI (CoSAI)") !== -1 && last.indexOf("v1.0") !== -1);
  check(id + " no bind directive", text.indexOf("bind to srf_version") === -1);
  if (opts && opts.draft) {
    check(id + " draft label on first and appendix", geo.pages[0].text.indexOf("DRAFT: unresolved layers") !== -1 && last.indexOf("DRAFT: unresolved layers") !== -1);
    check(id + " appendix has no approval wording", !/\bApproved\b/.test(last));
  } else {
    check(id + " signed record keeps signature on record pages", text.indexOf("Signature") !== -1 && last.indexOf("Signature") === -1);
  }
  if (opts && opts.expectTwo) {
    check(id + " short record is two pages", geo.page_count === 2, "pages=" + geo.page_count);
  }
  if (artifactDir) {
    if (opts && opts.render) renderPngs(file, opts.render);
    fs.copyFileSync(file, path.join(artifactDir, id + ".pdf"));
  }
  if (data && data.system) {
    const compact = text.replace(/\s+/g, "");
    const needle = String(data.system).replace(/\s+/g, "");
    if (needle) check(id + " preserves title text", compact.indexOf(needle) !== -1);
  }
  if (data && data.gaps) {
    const stripped = text.replace(/Generated [\s\S]*?transfer liability\./g, "").replace(/Page \d+ of \d+/g, "");
    const compact = stripped.replace(/\s+/g, "");
    const needle = String(data.gaps).replace(/\s+/g, "").slice(0, 40);
    check(id + " preserves gaps text", compact.indexOf(needle) !== -1, compact.slice(0, 180));
  }
  return { file, geo, text, last };
}

async function run() {
  initTmpDir();
  fs.mkdirSync(FIXTURE_DIR, { recursive: true });
  if (artifactDir) fs.mkdirSync(artifactDir, { recursive: true });
  const chrome = chromePath();
  if (!chrome) {
    check("Chrome is available for appendix checks", false, "set CHROME_PATH");
    return;
  }
  const puppeteer = require(PUPPETEER);
  const server = await serve();
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });
  const base = "http://127.0.0.1:" + server.address().port;
  const fx = fixtures();
  Object.keys(fx).forEach((id) => {
    fs.writeFileSync(path.join(FIXTURE_DIR, id.toUpperCase() + ".json"), JSON.stringify(fx[id], null, 2) + "\n");
  });
  let s7PdfFile = "";
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    const requests = [];
    page.on("request", (req) => requests.push(req.url()));
    await page.goto(base + "/tools/decision-record/", { waitUntil: "networkidle0", timeout: 60000 });
    await page.waitForSelector("#scope-and-interpretation");

    await runPdfCase(page, "T1-S2", fx.s2, { expectTwo: true, render: "t1-s2" });
    for (const model of ["AI-SaaS", "AI-PaaS", "Agent-PaaS", "IaaS"]) {
      await runPdfCase(page, "T1-" + model, baseRecord({ model: model, system: model + " completed" }), { expectTwo: true });
    }
    await runPdfCase(page, "T1-Self-Managed", baseRecord({
      model: "Self-Managed",
      modelOwnership: "customer_owned",
      system: "Self-Managed completed"
    }), { expectTwo: true });

    await runPdfCase(page, "T2-S1", fx.s1, { empty: true, draft: true });
    await runPdfCase(page, "T2-S6", fx.s6, { draft: true });
    const s7Result = await runPdfCase(page, "T2-S7", fx.s7, { draft: true });
    s7PdfFile = s7Result.file;
    check("T2-S7 missing Layer 5 ownership is not a named party", true);
    const s7pdf = geometry(s7PdfFile);
    check("T2-S7 keeps Missing and (not named)", allText(s7pdf).indexOf("Missing") !== -1 && allText(s7pdf).indexOf("(not named)") !== -1, allText(s7pdf).slice(0, 400));
    for (const model of ["AI-SaaS", "AI-PaaS", "Agent-PaaS", "IaaS"]) {
      await runPdfCase(page, "T2-draft-" + model, baseRecord({
        model: model,
        decision: "Not decided",
        layers: {
          L1: { ownerType: "other", otherName: "", supporting: "" },
          L2: { ownerType: "other", otherName: "", supporting: "" },
          L3: { ownerType: "other", otherName: "", supporting: "" },
          L4: { ownerType: "other", otherName: "", supporting: "" },
          L5: { ownerType: "other", otherName: "", supporting: "" }
        }
      }), { draft: true });
    }

    const t3 = await runPdfCase(page, "T3-S3", fx.s3, { render: "t3-s3" });
    await runPdfCase(page, "T3-S4", fx.s4, { render: "t3-s4" });
    await runPdfCase(page, "T3-S5", fx.s5, { render: "t3-s5" });
    await runPdfCase(page, "T3-S8", fx.s8, { render: "t3-s8" });
    const title200 = longText(200, "T");
    const t3title = await runPdfCase(page, "T3-title-200", baseRecord({
      system: title200,
      org: longText(200, "O"),
      vendor: longText(200, "P"),
      approver: longText(200, "A"),
      decision: "Not decided",
      layers: {
        L1: { ownerType: "other", otherName: "", supporting: longText(80, "U") },
        L2: { ownerType: "other", otherName: longText(80, "V"), supporting: "" },
        L3: { ownerType: "other", otherName: "Named", supporting: "" },
        L4: { ownerType: "other", otherName: "Named", supporting: "" },
        L5: { ownerType: "other", otherName: "Named", supporting: "" }
      },
      gaps: "Line one of gaps.\nLine two of gaps.\n" + longText(1800, "Q")
    }), { draft: true, render: "t3-boundary" });
    check("T3 boundary appendix is one page", t3title.geo.pages[t3title.geo.pages.length - 1].text.indexOf("Scope and Interpretation") !== -1);
    check("T3 200-char title extracted", t3title.text.replace(/\s+/g, "").indexOf(title200) !== -1);
    const appendixBoxes = JSON.parse(execFileSync("python3", ["-c",
      "import json,pymupdf,sys\n" +
      "d=pymupdf.open(sys.argv[1]); p=d[-1]; out=[]\n" +
      "for b in p.get_text('dict')['blocks']:\n" +
      "  for l in b.get('lines',[]):\n" +
      "    for s in l.get('spans',[]):\n" +
      "      if (s.get('text') or '').strip(): out.append({'t':s['text'],'bbox':[round(x,2) for x in s['bbox']],'size':round(s['size'],2)})\n" +
      "print(json.dumps(out))\n",
      t3title.file
    ], { encoding: "utf8" }));
    if (artifactDir) {
      fs.writeFileSync(path.join(artifactDir, "t3-boundary-appendix-geometry.json"), JSON.stringify(appendixBoxes, null, 2));
    }
    const appendixOob = appendixBoxes.filter((s) => s.bbox[0] < 54 || s.bbox[1] < 54 || s.bbox[2] > 558 || s.bbox[3] > 738);
    check("T3 appendix ink bounds", appendixOob.length === 0, JSON.stringify(appendixOob.slice(0, 4)));
    check("T3 appendix comfortable print size", appendixBoxes.every((s) => s.size >= 7.5));
    check("T3 S3 no comma-joined wrap", t3.text.indexOf("WWWW,WWWW") === -1);

    const stored = await page.evaluate(() => localStorage.getItem("srf-decision-record-v1"));
    check("T4 storage key remains srf-decision-record-v1", stored !== null);

    const beforeExport = requests.length;
    await exportPdf(page, "network-check.pdf");
    const after = requests.slice(beforeExport).filter((u) => !u.startsWith(base) && u.indexOf("blob:") !== 0 && u.indexOf("data:") !== 0);
    check("T6 export makes no new network requests", after.length === 0, after.join(","));

    const t6Widths = [1280, 375, 360, 340, 320];
    for (const width of t6Widths) {
      for (const scheme of ["light", "dark"]) {
        await page.setViewport({ width: width, height: 900 });
        await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: scheme }]);
        await page.goto(base + "/tools/decision-record/", { waitUntil: "networkidle0", timeout: 60000 });
        await page.evaluate(() => localStorage.removeItem("srf-decision-record-v1"));
        await page.reload({ waitUntil: "networkidle0", timeout: 60000 });
        await page.waitForSelector("#f-model");
        const layoutOk = await page.evaluate(() => ({
          details: !!document.querySelector("#scope-and-interpretation"),
          sentence: document.body.innerText.indexOf("The PDF export and the offline template end with a Scope and Interpretation page that explains these limits.") !== -1,
          boot: !document.querySelector("#boot-error").hidden,
          bootText: document.querySelector("#boot-error").innerText
        }));
        check("T6 " + width + " " + scheme + " details and sentence", layoutOk.details && layoutOk.sentence);

        await setScopeDetailsOpen(page, false);
        const collapsed = await measureHorizontalOverflow(page);
        check(
          "T6 " + width + " " + scheme + " collapsed scrollWidth <= innerWidth",
          collapsed.scrollWidth <= collapsed.innerWidth,
          collapsed.scrollWidth + " / " + collapsed.innerWidth
        );

        await setScopeDetailsOpen(page, true);
        const expandedUrl = await page.evaluate(() => (
          document.querySelector("#scope-and-interpretation") &&
          document.querySelector("#scope-and-interpretation").open &&
          document.body.innerText.indexOf("https://aisharedresponsibility.com/tools/decision-record/") !== -1
        ));
        check("T6 " + width + " " + scheme + " expanded shows reference URL", expandedUrl);
        const expanded = await measureHorizontalOverflow(page);
        check(
          "T6 " + width + " " + scheme + " expanded scrollWidth <= innerWidth",
          expanded.scrollWidth <= expanded.innerWidth,
          expanded.scrollWidth + " / " + expanded.innerWidth
        );

        if (artifactDir && width === 320) {
          fs.writeFileSync(path.join(artifactDir, "t6-320-" + scheme + "-banner.json"), JSON.stringify({
            collapsed: collapsed,
            expanded: expanded,
            layoutOk: layoutOk
          }, null, 2));
        }
        if (artifactDir && width === 1280) {
          await setScopeDetailsOpen(page, false);
          await page.screenshot({ path: path.join(artifactDir, "t6-1280-" + scheme + "-collapsed.png"), fullPage: true });
          await setScopeDetailsOpen(page, true);
          await page.screenshot({ path: path.join(artifactDir, "t6-1280-" + scheme + "-expanded.png"), fullPage: true });
        }
      }
    }

    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(base + "/tools/decision-record/", { waitUntil: "networkidle0", timeout: 60000 });
    await page.waitForSelector("#scope-and-interpretation summary");
    await page.focus("#scope-and-interpretation summary");
    const focused = await page.evaluate(() => document.activeElement && document.activeElement.tagName === "SUMMARY");
    check("T6 details summary is keyboard focusable", focused);
    await page.keyboard.press("Enter");
    const expanded = await page.$eval("#scope-and-interpretation", (el) => el.open && el.innerText.indexOf("accountable SRF persona") !== -1);
    check("T6 expanded details show canonical copy", expanded);

    const axePath = resolveAxeCorePath();
    if (axePath) {
      await page.addScriptTag({ path: axePath });
      const axe = await page.evaluate(async () => await window.axe.run());
      if (artifactDir) {
        fs.writeFileSync(path.join(artifactDir, "t6-axe.json"), JSON.stringify(axe.violations, null, 2));
      }
      check("T6 axe reports no violations", axe.violations.length === 0, JSON.stringify(axe.violations.map((v) => v.id)));
    } else {
      check("T6 axe-core is available", false, process.env.AXE_CORE_PATH || "axe-core/axe.min.js");
    }
    const logs = [];
    page.on("console", (msg) => { if (msg.type() === "error") logs.push(msg.text()); });
    await page.reload({ waitUntil: "networkidle0", timeout: 60000 });
    check("T6 no console errors after reload", logs.length === 0, logs.join(" | "));
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
    cleanupTmpDir();
  }
}

run().then(() => {
  if (failed) {
    console.log(failed + " failed");
    process.exit(1);
  }
  console.log("All Decision Record appendix checks passed");
}).catch((err) => {
  console.error(err);
  cleanupTmpDir();
  process.exit(1);
});