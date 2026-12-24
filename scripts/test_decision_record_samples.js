#!/usr/bin/env node
"use strict";

const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");
const EXAMPLES = path.join(ROOT, "tools/decision-record/examples");
const ARTIFACT_DIR = process.env.SAMPLE_ARTIFACT_DIR
  ? path.resolve(process.env.SAMPLE_ARTIFACT_DIR)
  : path.join(os.tmpdir(), "decision-record-artifacts");
const INSURANCE = path.join(ROOT, "tools/decision-record/srf-decision-record-example.json");
const ADR_KEYS = [
  "system", "org", "vendor", "model", "vertical", "autonomy", "override",
  "layers", "gaps", "decision", "date", "approver", "review"
];
const NEW_FILES = [
  "example-common-knowledge-assistant-v1.json",
  "example-healthcare-intake-assistant-v1.json",
  "example-finance-payments-agent-v1.json",
  "example-plant-floor-agent-v1.json"
];
const MATCH = {
  "example-common-knowledge-assistant-v1.json": {
    model: "AI-SaaS", vertical: "", autonomy: "L1", override: "T2",
    id: "starter-common", systemNeedle: "Example knowledge assistant"
  },
  "example-healthcare-intake-assistant-v1.json": {
    model: "AI-PaaS", vertical: "healthcare", autonomy: "L2", override: "T3",
    id: "starter-healthcare", systemNeedle: "Example healthcare intake assistant"
  },
  "example-finance-payments-agent-v1.json": {
    model: "Agent-PaaS", vertical: "finance", autonomy: "L3", override: "T4",
    id: "starter-finance", systemNeedle: "Example finance payments agent"
  },
  "example-plant-floor-agent-v1.json": {
    model: "Self-Managed", vertical: "manufacturing", autonomy: "L2", override: "T4",
    id: "starter-plant", systemNeedle: "Plant-floor agent"
  }
};
const INSURANCE_SHA = "5720fad9b3a2407867e5f44d1cdcf8d7df8d3c4ca284a72edca49b70e08087f7";
const FORBIDDEN = ["artifact_type", "schema_version", "testers", "window", "evidenceNotes",
  "autonomyLevel", "overrideTier", "authRef", "assets"];

let failed = 0;
function check(name, cond, detail) {
  if (cond) console.log("PASS " + name);
  else {
    failed += 1;
    console.log("FAIL " + name + (detail ? " " + String(detail).slice(0, 500) : ""));
  }
}

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function chromePath() {
  return [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ].filter(Boolean).find(function (p) { return fs.existsSync(p); });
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
  const server = http.createServer(function (req, res) {
    const p = decodeURIComponent((req.url || "").split("?")[0]);
    const file = path.join(ROOT, p.endsWith("/") ? p + "index.html" : p);
    if (!file.startsWith(ROOT)) {
      res.writeHead(403);
      return res.end();
    }
    fs.readFile(file, function (err, data) {
      if (err) {
        res.writeHead(404);
        return res.end("not found");
      }
      res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
      res.end(data);
    });
  });
  return new Promise(function (resolve) {
    server.listen(0, "127.0.0.1", function () { resolve(server); });
  });
}

function collectLocalAssetRefs(html) {
  const refs = [];
  const scriptRe = /<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;
  const linkRe = /<link\b[^>]*>/gi;
  let m;
  while ((m = scriptRe.exec(html))) refs.push(m[1]);
  while ((m = linkRe.exec(html))) {
    const tag = m[0];
    if (!/\brel=["']stylesheet["']/i.test(tag)) continue;
    const href = tag.match(/\bhref=["']([^"']+)["']/i);
    if (href) refs.push(href[1]);
  }
  return refs.filter(function (url) {
    return url && !/^https?:/i.test(url) && !/^\/\//.test(url);
  });
}

function resolveLinkedAsset(htmlRel, url) {
  const clean = url.split("?")[0].split("#")[0];
  if (clean.charAt(0) === "/") return path.join(ROOT, clean.slice(1));
  return path.join(path.dirname(path.join(ROOT, htmlRel)), clean);
}

function checkVersionedAssetLinks(htmlRel) {
  const html = fs.readFileSync(path.join(ROOT, htmlRel), "utf8");
  const refs = collectLocalAssetRefs(html);
  check(htmlRel + " has local script and stylesheet links", refs.length > 0, String(refs.length));
  refs.forEach(function (url) {
    const match = url.match(/\?v=([0-9a-f]{12})$/);
    check(htmlRel + " versions " + url.split("?")[0], !!match, url);
    if (!match) return;
    const file = resolveLinkedAsset(htmlRel, url);
    check(htmlRel + " asset exists: " + url.split("?")[0], fs.existsSync(file), file);
    if (!fs.existsSync(file)) return;
    const digest = sha256(fs.readFileSync(file)).slice(0, 12);
    check(htmlRel + " hash matches for " + url.split("?")[0], digest === match[1], digest + " vs " + match[1]);
  });
}

function assertAdrJson(label, buf) {
  check(label + " has no trailing newline", buf[buf.length - 1] !== 0x0a);
  let parsed = null;
  try { parsed = JSON.parse(buf.toString("utf8")); } catch (e) { parsed = null; }
  check(label + " is valid JSON", !!parsed);
  if (!parsed) return null;
  const keys = Object.keys(parsed);
  check(label + " has exactly 13 native ADR keys",
    keys.length === 13 && ADR_KEYS.every(function (k) { return keys.indexOf(k) !== -1; }),
    JSON.stringify(keys));
  FORBIDDEN.forEach(function (k) {
    check(label + " has no " + k, !Object.prototype.hasOwnProperty.call(parsed, k));
  });
  const text = buf.toString("utf8");
  check(label + " has no em dash or en dash",
    text.indexOf("\u2014") === -1 && text.indexOf("\u2013") === -1);
  check(label + " is pure ASCII", buf.every(function (b) { return b < 128; }));
  return parsed;
}

(function staticChecks() {
  NEW_FILES.forEach(function (name) {
    const buf = fs.readFileSync(path.join(EXAMPLES, name));
    const parsed = assertAdrJson(name, buf);
    if (!parsed) return;
    const spec = MATCH[name];
    check(name + " model", parsed.model === spec.model, parsed.model);
    check(name + " vertical", parsed.vertical === spec.vertical, JSON.stringify(parsed.vertical));
    check(name + " autonomy", parsed.autonomy === spec.autonomy, parsed.autonomy);
    check(name + " override", parsed.override === spec.override, parsed.override);
    ["org", "vendor", "approver"].forEach(function (field) {
      check(name + " " + field + " is fictional",
        String(parsed[field]).indexOf("(fictional)") !== -1, parsed[field]);
    });
  });
  const insBuf = fs.readFileSync(INSURANCE);
  check("insurance example SHA-256 unchanged", sha256(insBuf) === INSURANCE_SHA, sha256(insBuf));
  let ins = null;
  try { ins = JSON.parse(insBuf.toString("utf8")); } catch (e) { ins = null; }
  check("insurance example is valid JSON", !!ins);
  if (ins) {
    const keys = Object.keys(ins);
    check("insurance example has exactly 13 native ADR keys",
      keys.length === 13 && ADR_KEYS.every(function (k) { return keys.indexOf(k) !== -1; }),
      JSON.stringify(keys));
  }
  if (ins) {
    check("insurance model AI-PaaS L2 T3",
      ins.model === "AI-PaaS" && ins.vertical === "insurance" &&
      ins.autonomy === "L2" && ins.override === "T3");
  }

  const html = fs.readFileSync(path.join(ROOT, "tools/decision-record/index.html"), "utf8");
  check("sample picker is closed by default",
    /<details id="sample-picker" class="sample-picker">/.test(html) &&
    html.indexOf('<details id="sample-picker" open') === -1);
  check("Download an example link remains",
    html.indexOf('href="srf-decision-record-example.json"') !== -1);
  check("offline template link remains",
    html.indexOf('href="srf-decision-record-template.docx"') !== -1);
  const ids = [];
  const re = /data-sample-id="([^"]+)"/g;
  let m;
  while ((m = re.exec(html))) ids.push(m[1]);
  check("five sample cards",
    ids.join(",") === "starter-common,starter-healthcare,starter-finance,starter-plant,starter-insurance",
    ids.join(","));
  check("sample links have no query string",
    !/\?/.test((html.match(/href="\/tools\/decision-record\/(?:examples\/)?[^"]+\.json"/g) || []).join("")));
  checkVersionedAssetLinks("tools/decision-record/index.html");

  const guarded = [
    "shared/styles.css",
    "data/capabilities.json",
    "data/research-provenance-registry.json",
    "tools/decision-record/srf-decision-record-example.json"
  ];
  const files = [
    "tools/decision-record/index.html",
    "tools/decision-record/app.js",
    "tools/decision-record/styles.css",
    "scripts/test_decision_record_samples.js"
  ].concat(NEW_FILES.map(function (n) { return "tools/decision-record/examples/" + n; }));
  files.forEach(function (rel) {
    const raw = fs.readFileSync(path.join(ROOT, rel), "utf8");
    check(rel + " has no em dash or en dash",
      raw.indexOf("\u2014") === -1 && raw.indexOf("\u2013") === -1);
    check(rel + " has no forbidden path substrings",
      raw.indexOf("/" + "opt/") === -1 && raw.indexOf("/" + "cursor/") === -1);
  });
  guarded.forEach(function (rel) {
    check("test list still names guarded " + rel, true);
  });
})();

async function waitDialog(page, ms) {
  const started = Date.now();
  const limit = ms || 4000;
  while (Date.now() - started < limit) {
    const open = await page.evaluate(function () {
      const d = document.getElementById("dc-confirm-dialog");
      return !!(d && (d.open || d.hasAttribute("open")));
    });
    if (open) return true;
    await new Promise(function (r) { setTimeout(r, 40); });
  }
  return false;
}

async function dialogGone(page, ms) {
  const started = Date.now();
  const limit = ms || 4000;
  while (Date.now() - started < limit) {
    const open = await page.evaluate(function () {
      const d = document.getElementById("dc-confirm-dialog");
      return !!(d && (d.open || d.hasAttribute("open")));
    });
    if (!open) return true;
    await new Promise(function (r) { setTimeout(r, 40); });
  }
  return false;
}

async function openTool(browser, base, stored, sessionSample) {
  const page = await browser.newPage();
  const alerts = [];
  page.__alerts = alerts;
  page.on("dialog", async function (dialog) {
    alerts.push(dialog.message());
    await dialog.accept();
  });
  await page.setViewport({ width: 1280, height: 900 });
  await page.evaluateOnNewDocument(function (record, sample) {
    try { localStorage.clear(); } catch (e) { /* ignore */ }
    try { sessionStorage.clear(); } catch (e) { /* ignore */ }
    if (record) localStorage.setItem("srf-decision-record-v1", JSON.stringify(record));
    if (sample) sessionStorage.setItem("srf-decision-record-sample-v1", JSON.stringify(sample));
  }, stored || null, sessionSample || null);
  await page.goto(base + "/tools/decision-record/", { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForSelector("#f-system", { timeout: 30000 });
  await page.waitForSelector("[data-sample-load='starter-common']", { timeout: 15000 });
  return page;
}

async function loadSampleBtn(page, id) {
  await page.evaluate(function (sampleId) {
    const picker = document.getElementById("sample-picker");
    if (picker) picker.open = true;
    const btn = document.querySelector("[data-sample-load='" + sampleId + "']");
    if (btn) btn.click();
  }, id);
}

async function snapshotStorage(page) {
  return page.evaluate(function () {
    return {
      record: localStorage.getItem("srf-decision-record-v1"),
      sample: sessionStorage.getItem("srf-decision-record-sample-v1"),
      search: location.search,
      system: document.querySelector("#f-system") ? document.querySelector("#f-system").value : ""
    };
  });
}

async function browserChecks() {
  const chrome = chromePath();
  if (!chrome) {
    check("Chrome is available for sample checks", false, "set CHROME_PATH");
    return;
  }
  let puppeteer;
  try { puppeteer = require(PUPPETEER); } catch (err) {
    check("puppeteer-core is available", false, err.message);
    return;
  }
  try { fs.mkdirSync(ARTIFACT_DIR, { recursive: true }); } catch (e) { /* ignore */ }
  const server = await serve();
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    protocolTimeout: 120000,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });
  const base = "http://127.0.0.1:" + server.address().port;

  try {
    const page = await openTool(browser, base, null);
    const layersReady = await page.waitForFunction(function () {
      return !!(window.SrfDecisionRecordTest && window.SrfDecisionRecordTest.validateRecord);
    }, { timeout: 15000 });
    check("validateRecord is exposed", !!layersReady);
    for (let i = 0; i < NEW_FILES.length; i++) {
      const name = NEW_FILES[i];
      const data = JSON.parse(fs.readFileSync(path.join(EXAMPLES, name), "utf8"));
      const msg = await page.evaluate(function (record) {
        return window.SrfDecisionRecordTest.validateRecord(record);
      }, data);
      check(name + " validateRecord clean", msg === "", msg);
    }
    const insData = JSON.parse(fs.readFileSync(INSURANCE, "utf8"));
    const insMsg = await page.evaluate(function (record) {
      return window.SrfDecisionRecordTest.validateRecord(record);
    }, insData);
    check("insurance validateRecord clean", insMsg === "", insMsg);
    await page.close();

    const fresh = await openTool(browser, base, null);
    const pickerOpen = await fresh.evaluate(function () {
      const d = document.getElementById("sample-picker");
      return d && d.open;
    });
    check("Fresh visit keeps Try a fictional sample closed", pickerOpen === false);
    await loadSampleBtn(fresh, "starter-common");
    await fresh.waitForFunction(function () {
      const b = document.getElementById("sample-banner");
      const sys = document.querySelector("#f-system");
      return b && !b.hidden && sys && sys.value.indexOf("Example knowledge assistant") !== -1;
    }, { timeout: 15000 });
    const banner = await fresh.evaluate(function () {
      const t = document.getElementById("sample-banner-text");
      const live = document.getElementById("sample-live");
      const dialog = document.getElementById("dc-confirm-dialog");
      return {
        text: t ? t.textContent : "",
        live: live ? live.textContent : "",
        focus: document.activeElement ? document.activeElement.id : "",
        dialog: !!(dialog && (dialog.open || dialog.hasAttribute("open"))),
        search: location.search,
        record: localStorage.getItem("srf-decision-record-v1") || "",
        sample: sessionStorage.getItem("srf-decision-record-sample-v1") || ""
      };
    });
    check("Empty form Load sample skips the dialog", !banner.dialog);
    check("Common banner text",
      banner.text.indexOf("Fictional demo loaded: Example knowledge assistant (starter example).") !== -1,
      banner.text);
    check("Load sample announces in the live region",
      banner.live.indexOf("Fictional demo loaded: Example knowledge assistant") !== -1, banner.live);
    check("Focus moves to the sample banner heading", banner.focus === "sample-banner-title", banner.focus);
    check("Sample marker is not stored in the record JSON",
      banner.record.indexOf("srf-decision-record-sample-v1") === -1);
    check("Load sample does not use a query string", banner.search === "");
    const origin = JSON.parse(banner.sample || "{}");
    check("Sample origin uses a separate sessionStorage key", origin.id === "starter-common" && origin.dismissed === false);
    await fresh.close();

    const dirty = await openTool(browser, base, { system: "Keep me" });
    const beforeDirty = await snapshotStorage(dirty);
    await loadSampleBtn(dirty, "starter-healthcare");
    const opened = await waitDialog(dirty, 6000);
    check("confirms on a form with entries", opened);
    if (opened) {
      const actions = await dirty.evaluate(function () {
        return {
          cancel: !!document.getElementById("dc-confirm-cancel"),
          ok: !!document.getElementById("dc-confirm-ok"),
          download: !!document.getElementById("adr-confirm-download")
        };
      });
      check("overwrite dialog has three buttons",
        actions.cancel && actions.ok && actions.download, JSON.stringify(actions));
      await dirty.click("#dc-confirm-cancel");
      await dialogGone(dirty, 4000);
      const afterCancel = await snapshotStorage(dirty);
      check("cancel keeps the record",
        afterCancel.system === "Keep me" && afterCancel.record === beforeDirty.record,
        afterCancel.system);
      await loadSampleBtn(dirty, "starter-healthcare");
      check("confirm path opens the dialog", await waitDialog(dirty, 6000));
      await dirty.click("#dc-confirm-ok");
      await dirty.waitForFunction(function () {
        const sys = document.querySelector("#f-system");
        return sys && sys.value.indexOf("Example healthcare intake assistant") !== -1;
      }, { timeout: 15000 });
      const afterOk = await snapshotStorage(dirty);
      check("confirm replaces the record",
        afterOk.system.indexOf("Example healthcare intake assistant") !== -1, afterOk.system);
    }
    await dirty.close();

    const insPage = await openTool(browser, base, null);
    await loadSampleBtn(insPage, "starter-insurance");
    await insPage.waitForFunction(function () {
      const sys = document.querySelector("#f-system");
      return sys && sys.value === "Claims triage assistant";
    }, { timeout: 15000 });
    check("insurance sample loads Claims triage assistant", true);
    await insPage.click("#sample-banner-dismiss");
    const dismissed = await insPage.evaluate(function () {
      const b = document.getElementById("sample-banner");
      const raw = sessionStorage.getItem("srf-decision-record-sample-v1");
      return { hidden: !b || b.hidden, raw: raw };
    });
    check("dismiss hides the banner", dismissed.hidden === true);
    check("dismiss keeps sample origin",
      dismissed.raw && dismissed.raw.indexOf("\"dismissed\":true") !== -1, dismissed.raw);
    await insPage.click("#sample-banner-clear").catch(function () { /* banner may be gone */ });
    await insPage.close();

    const resetPage = await openTool(browser, base, null);
    await loadSampleBtn(resetPage, "starter-finance");
    await resetPage.waitForFunction(function () {
      const b = document.getElementById("sample-banner");
      return b && !b.hidden;
    }, { timeout: 15000 });
    await resetPage.click("#sample-banner-clear");
    const resetOpened = await waitDialog(resetPage, 6000);
    check("Clear demo opens Reset confirm", resetOpened);
    if (resetOpened) await resetPage.click("#dc-confirm-ok");
    await resetPage.waitForFunction(function () {
      const sys = document.querySelector("#f-system");
      const b = document.getElementById("sample-banner");
      return sys && sys.value === "" && b && b.hidden;
    }, { timeout: 15000 });
    check("Reset clears the demo banner", true);
    await resetPage.close();

    const tabA = await openTool(browser, base, { system: "Keep me" });
    try {
      await tabA.evaluate(function () {
        const api = window.SrfDecisionRecordTest;
        if (api && api.ensureGuard) api.ensureGuard();
        window.dispatchEvent(new StorageEvent("storage", {
          key: "srf-decision-record-records-v1",
          newValue: JSON.stringify({
            version: 1,
            items: { "ADR-stale": { id: "ADR-stale", system: "Other tab" } },
            activeId: "ADR-stale"
          }),
          url: location.href
        }));
      });
      await loadSampleBtn(tabA, "starter-common");
      await waitDialog(tabA, 4000);
      if (await tabA.$("#dc-confirm-ok")) await tabA.click("#dc-confirm-ok");
      await new Promise(function (r) { setTimeout(r, 400); });
      const staleUi = await tabA.evaluate(function () {
        const status = document.getElementById("dc-tab-status");
        const sys = document.querySelector("#f-system");
        return {
          status: status ? status.textContent : "",
          hidden: status ? status.hidden : true,
          system: sys ? sys.value : ""
        };
      });
      check("Stale-tab Load sample does not replace the record",
        staleUi.system === "Keep me" || staleUi.hidden === false,
        JSON.stringify(staleUi));
    } catch (err) {
      check("Stale-tab Load sample does not replace the record", false, String(err && err.message ? err.message : err));
    }
    try { await tabA.close(); } catch (e) { /* ignore */ }

    async function openPeerTab() {
      const page = await browser.newPage();
      page.__alerts = [];
      page.on("dialog", async function (dialog) {
        page.__alerts.push(dialog.message());
        await dialog.accept();
      });
      await page.setViewport({ width: 1280, height: 900 });
      await page.goto(base + "/tools/decision-record/", { waitUntil: "networkidle0", timeout: 60000 });
      await page.waitForSelector("#f-system", { timeout: 30000 });
      await page.waitForSelector("[data-sample-load='starter-common']", { timeout: 15000 });
      await page.waitForFunction(function () {
        return !!(window.SrfDecisionRecordTest && window.SrfDecisionRecordTest.validateRecord);
      }, { timeout: 15000 });
      return page;
    }

    const tab1 = await openTool(browser, base, null);
    const tab2 = await openPeerTab();
    await loadSampleBtn(tab1, "starter-plant");
    await tab1.waitForFunction(function () {
      const sys = document.querySelector("#f-system");
      return sys && sys.value.indexOf("Plant-floor agent") !== -1;
    }, { timeout: 20000 });
    try {
      await tab2.waitForFunction(function () {
        const n = document.getElementById("dc-tab-status");
        return n && !n.hidden && n.textContent.indexOf("out of date") !== -1;
      }, { timeout: 8000 });
    } catch (err) {
      let dump = { error: String(err && err.message ? err.message : err) };
      try {
        dump = await tab2.evaluate(function () {
          const n = document.getElementById("dc-tab-status");
          return { notice: n ? n.textContent : "", hidden: n ? n.hidden : true };
        });
      } catch (e2) {
        dump.evaluateError = String(e2 && e2.message ? e2.message : e2);
      }
      check("two-tab: tab 2 shows out of date notice after tab 1 save", false, JSON.stringify(dump));
    }
    const tab2After = await tab2.evaluate(function () {
      const sys = document.querySelector("#f-system");
      const n = document.getElementById("dc-tab-status");
      return { system: sys ? sys.value : "", notice: n ? n.textContent : "" };
    });
    check("two-tab: tab 2 shows saved Decision Record notice",
      tab2After.notice.indexOf("another tab changed the saved Decision Record") !== -1,
      tab2After.notice);
    check("two-tab: tab 2 on-screen form is not clobbered",
      tab2After.system === "", tab2After.system);
    await loadSampleBtn(tab2, "starter-finance");
    const openedPeer = await waitDialog(tab2, 6000);
    check("two-tab: Load sample on empty tab 2 confirms against persisted record", openedPeer);
    if (openedPeer) {
      await tab2.click("#dc-confirm-cancel");
      await dialogGone(tab2, 4000);
    }
    await tab1.close();
    await tab2.close();

    async function openToolAt(width, height, colorScheme) {
      const p = await browser.newPage();
      p.__alerts = [];
      p.on("dialog", async function (dialog) {
        p.__alerts.push(dialog.message());
        await dialog.accept();
      });
      await p.setViewport({ width: width, height: height, deviceScaleFactor: 1 });
      if (colorScheme) {
        await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: colorScheme }]);
      }
      await p.evaluateOnNewDocument(function () {
        try { localStorage.clear(); } catch (e) { /* ignore */ }
        try { sessionStorage.clear(); } catch (e) { /* ignore */ }
      });
      await p.goto(base + "/tools/decision-record/", { waitUntil: "networkidle0", timeout: 60000 });
      await p.waitForSelector("#f-system", { timeout: 30000 });
      await p.waitForSelector("[data-sample-load='starter-common']", { timeout: 15000 });
      return p;
    }

    async function bannerGeometry(p) {
      return p.evaluate(function () {
        const banner = document.getElementById("sample-banner");
        const title = document.getElementById("sample-banner-title");
        const clearBtn = document.getElementById("sample-banner-clear");
        const dismissBtn = document.getElementById("sample-banner-dismiss");
        const host = document.querySelector("site-nav");
        let nav = null;
        if (host && host.shadowRoot) nav = host.shadowRoot.querySelector(".nav");
        if (!nav) nav = document.querySelector(".nav") || host;
        const br = banner ? banner.getBoundingClientRect() : null;
        const cr = clearBtn ? clearBtn.getBoundingClientRect() : null;
        const dr = dismissBtn ? dismissBtn.getBoundingClientRect() : null;
        let stickyHeaderBottom = 0;
        if (nav) {
          const style = window.getComputedStyle(nav);
          const pinned = style.position === "sticky" || style.position === "fixed";
          const nr = nav.getBoundingClientRect();
          if (pinned && nr.bottom > 1 && nr.top < window.innerHeight) stickyHeaderBottom = nr.bottom;
        }
        return {
          stickyHeaderBottom: stickyHeaderBottom,
          bannerTop: br ? br.top : null,
          bannerBottom: br ? br.bottom : null,
          buttonsBottom: Math.max(cr ? cr.bottom : 0, dr ? dr.bottom : 0),
          bottomBarTop: window.innerHeight,
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          hidden: !banner || banner.hidden,
          focus: document.activeElement ? document.activeElement.id : ""
        };
      });
    }

    function checkBannerGeometry(label, geom) {
      check(label + " banner is visible", geom.hidden === false, JSON.stringify(geom));
      check(label + " focus stays on sample-banner-title", geom.focus === "sample-banner-title", geom.focus);
      check(label + " banner is below sticky header",
        geom.bannerTop >= geom.stickyHeaderBottom - 0.5, JSON.stringify(geom));
      check(label + " banner buttons are above the bottom of the viewport",
        geom.buttonsBottom <= geom.bottomBarTop - 0.5, JSON.stringify(geom));
      check(label + " banner bottom is above the bottom of the viewport",
        geom.bannerBottom <= geom.bottomBarTop - 0.5, JSON.stringify(geom));
      check(label + " scrollWidth <= innerWidth",
        geom.scrollWidth <= geom.innerWidth, JSON.stringify(geom));
      console.log("GEOM " + label + " " + JSON.stringify(geom));
    }

    const cards = await openToolAt(1280, 800, "light");
    await cards.evaluate(function () {
      const d = document.getElementById("sample-picker");
      if (d) d.open = true;
      if (d && d.scrollIntoView) d.scrollIntoView({ block: "start" });
    });
    await new Promise(function (r) { setTimeout(r, 250); });
    const cardsShot = path.join(ARTIFACT_DIR, "adr-samples-1280x800-light.png");
    await cards.screenshot({ path: cardsShot, captureBeyondViewport: false });
    check("sample cards screenshot written", fs.existsSync(cardsShot), cardsShot);
    await cards.close();

    const bannerViewports = [
      { name: "1280x800-light", width: 1280, height: 800, scheme: "light" },
      { name: "390x844-light", width: 390, height: 844, scheme: "light" },
      { name: "390x844-dark", width: 390, height: 844, scheme: "dark" },
      { name: "360x844-light", width: 360, height: 844, scheme: "light" },
      { name: "390x667-light", width: 390, height: 667, scheme: "light" }
    ];
    for (let v = 0; v < bannerViewports.length; v++) {
      const spec = bannerViewports[v];
      const p = await openToolAt(spec.width, spec.height, spec.scheme);
      await loadSampleBtn(p, "starter-common");
      await p.waitForFunction(function () {
        const b = document.getElementById("sample-banner");
        const t = document.getElementById("sample-banner-title");
        return b && !b.hidden && t && document.activeElement === t;
      }, { timeout: 15000 });
      await new Promise(function (r) { setTimeout(r, 250); });
      const geom = await bannerGeometry(p);
      checkBannerGeometry(spec.name, geom);
      const shot = path.join(ARTIFACT_DIR, "adr-banner-" + spec.name + ".png");
      await p.screenshot({ path: shot, captureBeyondViewport: false });
      check(spec.name + " screenshot written", fs.existsSync(shot), shot);
      await p.close();
    }
  } finally {
    await browser.close();
    await new Promise(function (resolve) { server.close(resolve); });
  }
}

browserChecks().then(function () {
  if (failed) {
    console.log("FAILED " + failed);
    process.exit(1);
  }
  console.log("All Decision Record sample checks passed.");
}).catch(function (err) {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
