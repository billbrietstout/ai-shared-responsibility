#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");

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

async function fillNamedRecord(page) {
  await page.$eval("#f-system", (el) => { el.value = "Self managed sample"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.$eval("#f-org", (el) => { el.value = "Sample Org"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.$eval("#f-vendor", (el) => { el.value = "Sample Supplier"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.evaluate(() => {
    document.querySelectorAll("#layers .layer-card").forEach((card) => {
      const other = Array.from(card.querySelectorAll(".seg__btn")).find((btn) => btn.textContent === "Other");
      if (other && !other.classList.contains("is-active")) other.click();
    });
  });
  await page.evaluate(() => {
    document.querySelectorAll("#layers .layer-card input[placeholder='Name the single accountable party']").forEach((input) => {
      if (!input.value) {
        input.value = "Named owner";
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
  });
}

async function exportJson(page) {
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
  await page.click("#btn-export");
  await page.waitForFunction(() => window.__json, { timeout: 15000 });
  return JSON.parse(await page.evaluate(() => window.__json));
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
  const file = path.join("/tmp", name);
  fs.writeFileSync(file, Buffer.from(await page.evaluate(() => window.__pdfBase64), "base64"));
  return pdfText(file);
}

async function acceptInPageConfirmIfOpen(page) {
  const started = Date.now();
  while (Date.now() - started < 2000) {
    const open = await page.evaluate(() => {
      const d = document.getElementById("dc-confirm-dialog");
      return !!(d && (d.open || d.hasAttribute("open")));
    });
    if (open) {
      await page.click("#dc-confirm-ok");
      return;
    }
    await new Promise((r) => setTimeout(r, 50));
  }
}

async function importRecord(page, file) {
  const [chooser] = await Promise.all([
    page.waitForFileChooser(),
    page.click("#btn-import")
  ]);
  await chooser.accept([file]);
  await acceptInPageConfirmIfOpen(page);
  await page.waitForFunction(() => document.querySelector("#f-model") && document.querySelector("#f-model").value === "Self-Managed", { timeout: 15000 });
}

async function run() {
  const chrome = chromePath();
  if (!chrome) {
    check("Chrome is available for Decision Record checks", false, "set CHROME_PATH");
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
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(base + "/tools/decision-record/", { waitUntil: "networkidle0", timeout: 60000 });
    await page.evaluate(() => localStorage.removeItem("srf-decision-record-v1"));
    await page.reload({ waitUntil: "networkidle0", timeout: 60000 });
    await page.waitForSelector("#f-model");
    await page.select("#f-model", "Self-Managed");
    await page.waitForSelector("#model-ownership:not([hidden])");
    const freshSelfManaged = await page.evaluate(() => ({
      notice: !!document.querySelector("#l5-reconfirm-keep"),
      layers: document.querySelector("#layers").innerText,
      record: document.querySelector("#record").innerText
    }));
    check("fresh Self-Managed does not show L5 reconfirmation before any ownership change",
      !freshSelfManaged.notice &&
      freshSelfManaged.layers.indexOf("Confirm the L5 finding owner still applies.") === -1 &&
      freshSelfManaged.record.indexOf("Needs reconfirmation") === -1,
      freshSelfManaged.layers);
    await page.select("#f-model", "AI-PaaS");
    await page.select("#f-model", "Self-Managed");
    const roundTripSelfManaged = await page.evaluate(() => !!document.querySelector("#l5-reconfirm-keep"));
    check("returning to Self-Managed without an ownership change does not re-trigger reconfirmation", !roundTripSelfManaged);

    await fillNamedRecord(page);

    const blank = await page.evaluate(() => ({
      customer: document.querySelector("#f-ownership-customer").checked,
      supplier: document.querySelector("#f-ownership-supplier").checked,
      record: document.querySelector("#record").innerText,
      layers: document.querySelector("#layers").innerText,
      describedby: document.querySelector("#model-ownership").getAttribute("aria-describedby")
    }));
    check("blank Self-Managed ownership is not preselected", !blank.customer && !blank.supplier);
    check("blank Self-Managed ownership stays unresolved",
      blank.record.indexOf("Layer 5 model ownership") !== -1 &&
      blank.record.indexOf("Missing") !== -1 &&
      blank.layers.indexOf("Choose Layer 5 model ownership.") !== -1 &&
      blank.record.indexOf("N/A") === -1 &&
      blank.record.indexOf("Out of scope") === -1,
      blank.record);
    check("blank ownership error is linked with aria-describedby", blank.describedby === "ownership-error");

    const blankJson = await exportJson(page);
    check("JSON export keeps blank modelOwnership outside RECORD_FIELDS",
      blankJson.model === "Self-Managed" && blankJson.modelOwnership === "" &&
      !Object.prototype.hasOwnProperty.call({
        system: 1, org: 1, vendor: 1, model: 1, vertical: 1, autonomy: 1, override: 1,
        layers: 1, gaps: 1, decision: 1, date: 1, approver: 1, review: 1
      }, "modelOwnership"));
    const blankPath = "/tmp/decision-record-blank.json";
    fs.writeFileSync(blankPath, JSON.stringify(blankJson, null, 2));

    await page.reload({ waitUntil: "networkidle0", timeout: 60000 });
    await page.waitForSelector("#f-model");
    const reloadedBlank = await page.evaluate(() => ({
      model: document.querySelector("#f-model").value,
      customer: document.querySelector("#f-ownership-customer").checked,
      supplier: document.querySelector("#f-ownership-supplier").checked,
      record: document.querySelector("#record").innerText
    }));
    check("reload keeps blank Self-Managed ownership unresolved",
      reloadedBlank.model === "Self-Managed" && !reloadedBlank.customer && !reloadedBlank.supplier &&
      reloadedBlank.record.indexOf("Missing") !== -1);

    await page.evaluate(() => localStorage.removeItem("srf-decision-record-v1"));
    await page.reload({ waitUntil: "networkidle0", timeout: 60000 });
    await importRecord(page, blankPath);
    const importedBlank = await page.evaluate(() => ({
      customer: document.querySelector("#f-ownership-customer").checked,
      supplier: document.querySelector("#f-ownership-supplier").checked,
      record: document.querySelector("#record").innerText
    }));
    check("JSON reimport keeps blank modelOwnership unresolved",
      !importedBlank.customer && !importedBlank.supplier && importedBlank.record.indexOf("Missing") !== -1);

    const blankPdf = await exportPdf(page, "decision-record-blank.pdf");
    check("blank ownership PDF says Missing and never N/A",
      blankPdf.indexOf("Layer 5 model ownership") !== -1 &&
      blankPdf.indexOf("Missing") !== -1 &&
      blankPdf.indexOf("N/A") === -1,
      blankPdf.slice(0, 400));

    await page.click("#f-ownership-customer");
    await fillNamedRecord(page);
    const customerPreview = await page.$eval("#record", (el) => el.innerText);
    check("customer-owned preview names Layer 5 model ownership",
      customerPreview.indexOf("Customer-owned model") !== -1 && customerPreview.indexOf("Missing") === -1);
    const customerJson = await exportJson(page);
    check("customer-owned JSON stores modelOwnership", customerJson.modelOwnership === "customer_owned");
    const customerPath = "/tmp/decision-record-customer.json";
    fs.writeFileSync(customerPath, JSON.stringify(customerJson, null, 2));
    await page.reload({ waitUntil: "networkidle0", timeout: 60000 });
    check("reload keeps customer-owned model",
      await page.$eval("#f-ownership-customer", (el) => el.checked));
    await page.evaluate(() => localStorage.removeItem("srf-decision-record-v1"));
    await page.reload({ waitUntil: "networkidle0", timeout: 60000 });
    await importRecord(page, customerPath);
    check("JSON reimport restores customer-owned model",
      await page.$eval("#f-ownership-customer", (el) => el.checked));
    const customerPdf = await exportPdf(page, "decision-record-customer.pdf");
    check("customer-owned PDF names the ownership choice",
      customerPdf.indexOf("Customer-owned model") !== -1, customerPdf.slice(0, 400));

    await page.click("#f-ownership-supplier");
    await page.waitForSelector("#l5-reconfirm-keep");
    const stale = await page.evaluate(() => document.querySelector("#layers").innerText);
    check("ownership change flags the Layer 5 owner for reconfirmation",
      stale.indexOf("Layer 5 model ownership changed. Confirm the L5 finding owner still applies.") !== -1 &&
      stale.indexOf("Needs reconfirmation") !== -1);
    await page.click("#l5-reconfirm-keep");
    const keepFocus = await page.evaluate(() => {
      const el = document.activeElement;
      return {
        body: el === document.body,
        layerOwner: el && el.dataset && el.dataset.layerOwner ? el.dataset.layerOwner : "",
        segBtn: !!(el && el.classList && el.classList.contains("seg__btn"))
      };
    });
    check("Keep moves focus to the selected L5 owner control",
      !keepFocus.body && keepFocus.segBtn && keepFocus.layerOwner.indexOf("L5:") === 0,
      JSON.stringify(keepFocus));
    const supplierPreview = await page.$eval("#record", (el) => el.innerText);
    check("external supplier preview names Layer 5 model ownership",
      supplierPreview.indexOf("External model supplier") !== -1);
    const supplierJson = await exportJson(page);
    check("external supplier JSON stores modelOwnership", supplierJson.modelOwnership === "external_supplier");
    const supplierPath = "/tmp/decision-record-supplier.json";
    fs.writeFileSync(supplierPath, JSON.stringify(supplierJson, null, 2));
    await page.reload({ waitUntil: "networkidle0", timeout: 60000 });
    check("reload keeps external supplier model",
      await page.$eval("#f-ownership-supplier", (el) => el.checked));
    await page.evaluate(() => localStorage.removeItem("srf-decision-record-v1"));
    await page.reload({ waitUntil: "networkidle0", timeout: 60000 });
    await importRecord(page, supplierPath);
    check("JSON reimport restores external supplier model",
      await page.$eval("#f-ownership-supplier", (el) => el.checked));
    const supplierPdf = await exportPdf(page, "decision-record-supplier.pdf");
    check("external supplier PDF names the ownership choice",
      supplierPdf.indexOf("External model supplier") !== -1, supplierPdf.slice(0, 400));

    const legacy = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/decision-record/srf-decision-record-example.json"), "utf8"));
    check("legacy Decision Record example omits modelOwnership", !Object.prototype.hasOwnProperty.call(legacy, "modelOwnership"));
    const legacyPath = "/tmp/decision-record-legacy.json";
    fs.writeFileSync(legacyPath, JSON.stringify(legacy, null, 2));
    await page.evaluate(() => localStorage.removeItem("srf-decision-record-v1"));
    await page.reload({ waitUntil: "networkidle0", timeout: 60000 });
    const [chooser] = await Promise.all([
      page.waitForFileChooser(),
      page.click("#btn-import")
    ]);
    await chooser.accept([legacyPath]);
    await acceptInPageConfirmIfOpen(page);
    await page.waitForFunction(() => document.querySelector("#f-system") && document.querySelector("#f-system").value === "Claims triage assistant", { timeout: 15000 });
    check("legacy JSON without modelOwnership still imports",
      await page.$eval("#f-model", (el) => el.value === "AI-PaaS"));

    await page.evaluate(() => localStorage.removeItem("srf-decision-record-v1"));
    await page.reload({ waitUntil: "networkidle0", timeout: 60000 });
    await page.waitForSelector("#f-system");
    await page.$eval("#f-system", (el) => {
      el.value = "Alpha system";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.click("#btn-download-context");
    await page.waitForSelector("#dc-fact-system");
    await page.$eval("#dc-export-boundary", (el) => {
      el.value = "Boundary A";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.$eval("#dc-export-asof", (el) => {
      el.value = "2026-12-26";
      el.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const labelOpen = await page.evaluate(() => {
      const cb = document.querySelector("#dc-fact-system");
      return cb && cb.parentNode ? cb.parentNode.innerText : "";
    });
    check("export panel shows the system name captured at open",
      labelOpen.indexOf("Alpha system") !== -1, labelOpen);
    await page.$eval("#f-system", (el) => {
      el.value = "Beta system";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const labelLive = await page.evaluate(() => {
      const cb = document.querySelector("#dc-fact-system");
      return cb && cb.parentNode ? cb.parentNode.innerText : "";
    });
    check("open export panel refreshes the live system name",
      labelLive.indexOf("Beta system") !== -1 && labelLive.indexOf("Alpha system") === -1,
      labelLive);
    await page.click("#dc-fact-system");
    await page.evaluate(() => {
      window.__dcJson = "";
      const orig = URL.createObjectURL.bind(URL);
      URL.createObjectURL = function (blob) {
        if (blob && blob.type === "application/json") {
          blob.text().then((text) => { window.__dcJson = text; });
        }
        return orig(blob);
      };
    });
    await page.click("#dc-export-download");
    await page.waitForFunction(() => window.__dcJson, { timeout: 15000 });
    const liveEnvelope = JSON.parse(await page.evaluate(() => window.__dcJson));
    check("downloaded JSON uses the live system name",
      liveEnvelope && liveEnvelope.confirmed_facts &&
      liveEnvelope.confirmed_facts.system === "Beta system",
      JSON.stringify((liveEnvelope && liveEnvelope.confirmed_facts) || {}));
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
  console.log("All Decision Record checks passed");
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
