#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PAGE_REL = "regulations/index.html";
const REGS_REL = "data/regulations.json";
const SHOT_DIR = process.env.S91_SCREENSHOT_DIR
  ? path.resolve(process.env.S91_SCREENSHOT_DIR)
  : path.join(os.tmpdir(), "s91-regulations-meta");

let failed = 0;
function check(name, cond, detail) {
  if (cond) console.log("PASS " + name);
  else {
    failed += 1;
    console.log("FAIL " + name + (detail ? " " + String(detail).slice(0, 400) : ""));
  }
}

function chromePath() {
  return [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/local/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ].filter(Boolean).find((p) => fs.existsSync(p));
}

function loadPlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_CORE_PATH,
    path.join(ROOT, "node_modules/playwright-core")
  ].filter(Boolean);
  let lastErr = null;
  for (let i = 0; i < candidates.length; i += 1) {
    try {
      return require(candidates[i]);
    } catch (err) {
      lastErr = err;
    }
  }
  try {
    return require("playwright-core");
  } catch (err) {
    lastErr = err;
  }
  throw lastErr || new Error("playwright-core is not installed");
}

function serve(overlays) {
  overlays = overlays || {};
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
    if (Object.prototype.hasOwnProperty.call(overlays, p)) {
      const body = overlays[p];
      const buf = Buffer.isBuffer(body)
        ? body
        : Buffer.from(typeof body === "string" ? body : JSON.stringify(body));
      res.writeHead(200, {
        "Content-Type": types[path.extname(p)] || "application/json; charset=utf-8"
      });
      return res.end(buf);
    }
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

function unguardedMetaHtml(item) {
  return `<div class="reg-item__meta">
                  <span>${item.body}</span>
                  <span>v${item.version}</span>
                  <span>Published ${item.published}</span>
                </div>`;
}

function filledCard(regs) {
  return (regs.items || []).find(
    (item) =>
      item &&
      item.id &&
      item.id !== "onc-hti-1" &&
      item.version != null &&
      String(item.version).trim() !== "" &&
      item.published != null &&
      String(item.published).trim() !== ""
  );
}

function fixtureRegs(base) {
  const copy = JSON.parse(JSON.stringify(base));
  copy.items = [
    {
      id: "s91-fixture",
      name: "S91 fixture card",
      body: "Fixture Body",
      scope: "Fixture scope text",
      tags: [],
      srf_layers: ["L1"],
      last_verified: "2026-12-29",
      url: "https://example.com/s91-fixture"
    }
  ];
  return copy;
}

async function openRegs(browser, base, width, overlaysInit) {
  const context = await browser.newContext({
    viewport: { width: width, height: 900 }
  });
  if (overlaysInit) await context.addInitScript(overlaysInit.fn, overlaysInit.arg);
  const page = await context.newPage();
  await page.goto(base + "/regulations/", { waitUntil: "networkidle", timeout: 30000 });
  await page.locator(".reg-list").waitFor({ timeout: 15000 });
  return { page: page, context: context };
}

async function cardProbe(page, selector) {
  const card = page.locator(selector);
  await card.waitFor({ timeout: 15000 });
  await card.scrollIntoViewIfNeeded();
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return { present: false };
    const meta = el.querySelector(".reg-item__meta");
    const spans = meta
      ? Array.from(meta.querySelectorAll("span")).map((s) => s.textContent.trim())
      : [];
    const label = el.querySelector("[data-hti5-delayed-label]");
    return {
      present: true,
      bodyText: el.innerText || "",
      hasMeta: !!meta,
      spans: spans,
      hasVersionSpan: spans.some((t) => /^v/.test(t)),
      hasPublishedSpan: spans.some((t) => /^Published\s/.test(t)),
      hti5: label ? label.textContent.trim() : ""
    };
  }, selector);
}

function containsUndefined(text) {
  return /\bundefined\b/i.test(text) || /vundefined/i.test(text);
}

async function main() {
  const pageSrc = fs.readFileSync(path.join(ROOT, PAGE_REL), "utf8");
  const regs = JSON.parse(fs.readFileSync(path.join(ROOT, REGS_REL), "utf8"));
  const sample = filledCard(regs);
  const hti1 = (regs.items || []).find((item) => item.id === "onc-hti-1");

  check("catalog has an ONC HTI-1 item", !!hti1);
  check(
    "HTI-1 catalog item has no version or published value",
    !!hti1 &&
      (hti1.version == null || String(hti1.version).trim() === "") &&
      (hti1.published == null || String(hti1.published).trim() === "")
  );
  check("catalog has another item with version and published", !!sample, sample && sample.id);

  const unguardedItem = { body: "ASTP/ONC" };
  const unguarded = unguardedMetaHtml(unguardedItem);
  check(
    "unguarded template prints vundefined and Published undefined",
    unguarded.indexOf("vundefined") !== -1 && unguarded.indexOf("Published undefined") !== -1,
    unguarded
  );
  check(
    "page source defines hasRegCardField",
    pageSrc.indexOf("function hasRegCardField(value)") !== -1
  );
  check(
    "page source guards version before printing it",
    pageSrc.indexOf("if (hasRegCardField(item.version))") !== -1
  );
  check(
    "page source guards published before printing it",
    pageSrc.indexOf("if (hasRegCardField(item.published))") !== -1
  );

  const chrome = chromePath();
  if (!chrome) {
    check("Chrome is available", false, "set CHROME_PATH");
    process.exit(1);
  }
  let playwright;
  try {
    playwright = loadPlaywright();
  } catch (err) {
    check("playwright-core is available", false, err.message);
    process.exit(1);
  }

  const overlays = {};
  const server = await serve(overlays);
  const browser = await playwright.chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });
  const base = "http://127.0.0.1:" + server.address().port;
  fs.mkdirSync(SHOT_DIR, { recursive: true });

  try {
    for (const width of [1280, 390]) {
      const view = await openRegs(browser, base, width);
      const pageText = await view.page.locator("body").innerText();
      check(
        width + "px page text has no undefined",
        !containsUndefined(pageText),
        pageText.match(/[^\n]*undefined[^\n]*/i)
      );
      const hti = await cardProbe(view.page, "#reg-onc-hti-1");
      check(width + "px HTI-1 card is present", hti.present);
      check(
        width + "px HTI-1 has no version span",
        hti.present && !hti.hasVersionSpan,
        JSON.stringify(hti.spans)
      );
      check(
        width + "px HTI-1 has no Published span",
        hti.present && !hti.hasPublishedSpan,
        JSON.stringify(hti.spans)
      );
      check(
        width + "px HTI-5 delayed label still renders",
        hti.present && hti.hti5.length > 0,
        hti.hti5
      );
      const filled = await cardProbe(view.page, "#reg-" + sample.id);
      const expectVersion = "v" + sample.version;
      const expectPublished = "Published " + sample.published;
      check(
        width + "px " + sample.id + " shows " + expectVersion,
        filled.present && filled.spans.indexOf(expectVersion) !== -1,
        JSON.stringify(filled.spans)
      );
      check(
        width + "px " + sample.id + " shows " + expectPublished,
        filled.present && filled.spans.indexOf(expectPublished) !== -1,
        JSON.stringify(filled.spans)
      );
      const shotName = "s91-hti1-after-" + width + ".png";
      const dest = path.join(SHOT_DIR, shotName);
      await view.page.locator("#reg-onc-hti-1").screenshot({ path: dest });
      check("wrote " + shotName, fs.existsSync(dest) && fs.statSync(dest).size > 0);
      await view.context.close();
    }

    overlays["/data/regulations.json"] = fixtureRegs(regs);
    const fixtureView = await openRegs(browser, base, 1280);
    const fixture = await cardProbe(fixtureView.page, "#reg-s91-fixture");
    const fixturePageText = await fixtureView.page.locator("body").innerText();
    check(
      "guarded fixture card is present",
      fixture.present,
      JSON.stringify(fixture)
    );
    check(
      "guarded fixture has no version or Published span",
      fixture.present && !fixture.hasVersionSpan && !fixture.hasPublishedSpan,
      JSON.stringify(fixture.spans)
    );
    check(
      "guarded fixture page has no undefined",
      !containsUndefined(fixturePageText),
      fixturePageText.match(/[^\n]*undefined[^\n]*/i)
    );
    await fixtureView.context.close();

    const pagePath = path.join(ROOT, PAGE_REL);
    const guardNeedle = "return value != null && String(value).trim() !== \"\";";
    check("page source has the field guard return", pageSrc.indexOf(guardNeedle) !== -1);
    const unguardedPage = pageSrc.replace(guardNeedle, "return true;");
    check(
      "mutating the field guard is required to restore unguarded output",
      unguardedPage !== pageSrc && unguardedPage.indexOf("return true;") !== -1
    );
    fs.writeFileSync(pagePath, unguardedPage);
    try {
      const brokenView = await openRegs(browser, base, 1280);
      const broken = await cardProbe(brokenView.page, "#reg-s91-fixture");
      const brokenText = await brokenView.page.locator("body").innerText();
      check(
        "unguarded fixture prints vundefined",
        broken.present &&
          (broken.spans.indexOf("vundefined") !== -1 || containsUndefined(brokenText)),
        JSON.stringify({ spans: broken.spans, sample: brokenText.slice(0, 200) })
      );
      check(
        "unguarded fixture prints Published undefined",
        broken.present &&
          (broken.spans.indexOf("Published undefined") !== -1 ||
            brokenText.indexOf("Published undefined") !== -1),
        JSON.stringify(broken.spans)
      );
      await brokenView.context.close();
    } finally {
      fs.writeFileSync(pagePath, pageSrc);
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (failed) {
    console.log("failed " + failed);
    process.exit(1);
  }
  console.log("ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
