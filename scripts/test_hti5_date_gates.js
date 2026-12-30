#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const JS_REL = "shared/hti5-date-gates.js";
const MANIFEST_REL = "data/standards/manifest.json";
const REGS_REL = "data/regulations.json";
const PAGE_REL = "regulations/index.html";
const XSS_PREFIX = '<img src=x onerror="window.__pwned=1">';
const ONLY = process.env.S86_TEST || "";
const ALLOWED_S86_TESTS = [
  "",
  "s86_label_renders_as_text",
  "s86_bad_manifest_still_renders_list"
];
const SHOT_DIR = process.env.S86_SCREENSHOT_DIR
  ? path.resolve(process.env.S86_SCREENSHOT_DIR)
  : path.join(os.tmpdir(), "s86-hti5-labels");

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

function serve(overlays, unavailablePaths) {
  overlays = overlays || {};
  unavailablePaths = new Set(unavailablePaths || []);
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
    if (unavailablePaths.has(p)) {
      res.writeHead(404);
      return res.end("not found");
    }
    if (Object.prototype.hasOwnProperty.call(overlays, p)) {
      const body = overlays[p];
      const responsePath = p.endsWith("/") ? p + "index.html" : p;
      const buf = Buffer.isBuffer(body)
        ? body
        : Buffer.from(typeof body === "string" ? body : JSON.stringify(body));
      res.writeHead(200, {
        "Content-Type": types[path.extname(responsePath)] || "application/json; charset=utf-8"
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

function loadGates(source) {
  const ctx = { module: { exports: {} }, exports: {} };
  ctx.module.exports = ctx.exports;
  ctx.globalThis = ctx;
  vm.runInNewContext(source, ctx, { filename: JS_REL });
  return ctx.module.exports;
}

function cloneDelayed(manifest, mutator) {
  const copy = JSON.parse(JSON.stringify(manifest));
  copy.hti5_effective_dates = (copy.hti5_effective_dates || []).map((item) => {
    if (!item || item.instructions !== "7, 10, and 12") return item;
    return mutator(item);
  });
  return copy;
}

function expectedRegCount() {
  const regs = JSON.parse(fs.readFileSync(path.join(ROOT, REGS_REL), "utf8"));
  return (regs.items || []).length;
}

function s86LabelOnlyOnHti1(probe) {
  return probe.count === 1 && probe.insideHti1;
}

async function labelOnPage(browser, base, iso, width) {
  const context = await browser.newContext({
    viewport: { width: width, height: 900 }
  });
  await context.addInitScript((clock) => {
    window.__SRF_NOW = new Date(clock);
  }, iso);
  const page = await context.newPage();
  await page.goto(base + "/regulations/", { waitUntil: "networkidle", timeout: 30000 });
  const card = page.locator("#reg-onc-hti-1");
  await card.waitFor({ timeout: 15000 });
  await card.scrollIntoViewIfNeeded();
  const labelProbe = await page.evaluate(() => {
    const labels = Array.from(
      document.querySelectorAll("[data-hti5-delayed-label]")
    );
    return {
      count: labels.length,
      insideHti1: labels.length === 1 &&
        !!labels[0].closest("#reg-onc-hti-1")
    };
  });
  check(
    "s86_label_only_on_hti1 counts one label inside the HTI-1 card",
    s86LabelOnlyOnHti1(labelProbe),
    JSON.stringify(labelProbe)
  );
  const text = await page.locator("#reg-onc-hti-1 [data-hti5-delayed-label]").innerText();
  return { page: page, context: context, card: card, text: text.trim() };
}

async function openRegulations(browser, base, init) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 }
  });
  if (init) await context.addInitScript(init.fn, init.arg);
  const page = await context.newPage();
  await page.goto(base + "/regulations/", { waitUntil: "networkidle", timeout: 30000 });
  await page.locator(".reg-list").waitFor({ timeout: 15000 });
  return { page: page, context: context };
}

function helperThrows(fn) {
  try {
    fn();
    return false;
  } catch (_err) {
    return true;
  }
}

async function runLabelRendersAsText(browser, base, overlays, manifest) {
  const xssManifest = cloneDelayed(manifest, (item) => {
    const payload = XSS_PREFIX;
    item.state_label = payload;
    item.in_effect_label = payload;
    item.static_fallback = payload;
    return item;
  });
  overlays["/data/standards/manifest.json"] = xssManifest;
  const pagePath = path.join(ROOT, PAGE_REL);
  const originalPage = fs.readFileSync(pagePath, "utf8");
  check(
    "s86_label_renders_as_text page assigns textContent",
    originalPage.indexOf("p.textContent = text;") !== -1
  );
  try {
    const view = await openRegulations(browser, base, {
      fn: (clock) => {
        window.__SRF_NOW = new Date(clock);
      },
      arg: "2026-12-31T12:00:00-08:00"
    });
    const probe = await view.page.evaluate(() => {
      const el = document.querySelector("#reg-onc-hti-1 [data-hti5-delayed-label]");
      return {
        present: !!el,
        childElements: el ? el.querySelectorAll("*").length : -1,
        pwned: window.__pwned === 1,
        text: el ? el.textContent : ""
      };
    });
    check(
      "s86_label_renders_as_text label is present",
      probe.present,
      JSON.stringify(probe)
    );
    check(
      "s86_label_renders_as_text label has no child elements",
      probe.childElements === 0,
      JSON.stringify(probe)
    );
    check(
      "s86_label_renders_as_text __pwned is not set",
      probe.pwned === false,
      JSON.stringify(probe)
    );
    check(
      "s86_label_renders_as_text label text starts with the fixture markup",
      typeof probe.text === "string" && probe.text.indexOf(XSS_PREFIX) === 0,
      probe.text
    );
    await view.context.close();

    const mutatedPage = originalPage.replace("p.textContent = text;", "p.innerHTML = text;");
    check(
      "s86_label_renders_as_text mutation restores innerHTML",
      mutatedPage !== originalPage && mutatedPage.indexOf("p.innerHTML = text;") !== -1
    );
    fs.writeFileSync(pagePath, mutatedPage);
    try {
      const mutatedView = await openRegulations(browser, base, {
        fn: (clock) => {
          window.__SRF_NOW = new Date(clock);
        },
        arg: "2026-12-31T12:00:00-08:00"
      });
      const mutatedProbe = await mutatedView.page.evaluate(() => {
        const el = document.querySelector("#reg-onc-hti-1 [data-hti5-delayed-label]");
        return {
          present: !!el,
          childElements: el ? el.querySelectorAll("*").length : -1,
          pwned: window.__pwned === 1
        };
      });
      check(
        "s86_label_renders_as_text mutation creates a child element or sets __pwned",
        mutatedProbe.childElements > 0 || mutatedProbe.pwned === true,
        JSON.stringify(mutatedProbe)
      );
      await mutatedView.context.close();
    } finally {
      fs.writeFileSync(pagePath, originalPage);
    }
  } finally {
    delete overlays["/data/standards/manifest.json"];
  }
}

async function runBadManifestStillRenders(browser, base, overlays, manifest) {
  const expected = expectedRegCount();
  check(
    "s86_bad_manifest_still_renders_list derives card count from regulations.json",
    expected > 0,
    expected
  );

  const cases = [
    {
      name: "missing effective_date",
      overlay: cloneDelayed(manifest, (item) => {
        delete item.effective_date;
        return item;
      }),
      clock: "2026-12-31T12:00:00-08:00"
    },
    {
      name: "invalid timezone",
      overlay: cloneDelayed(manifest, (item) => {
        item.calendar_timezone = "Not/AZone";
        return item;
      }),
      clock: "2026-12-31T12:00:00-08:00"
    },
    {
      name: "missing timezone",
      overlay: cloneDelayed(manifest, (item) => {
        delete item.calendar_timezone;
        return item;
      }),
      clock: "2026-12-31T12:00:00-08:00"
    },
    {
      name: "invalid clock",
      overlay: null,
      clock: "not-a-date"
    }
  ];

  for (const scenario of cases) {
    if (scenario.overlay) overlays["/data/standards/manifest.json"] = scenario.overlay;
    else delete overlays["/data/standards/manifest.json"];
    try {
      const view = await openRegulations(browser, base, {
        fn: (clock) => {
          window.__SRF_NOW = clock;
        },
        arg: scenario.clock
      });
      const count = await view.page.locator("article.reg-item").count();
      check(
        "s86_bad_manifest_still_renders_list " + scenario.name + " card count",
        count === expected,
        "got " + count + " expected " + expected
      );
      await view.context.close();
    } finally {
      delete overlays["/data/standards/manifest.json"];
    }
  }
}

async function runHelperLoadFallback(browser, manifest) {
  const server = await serve({}, ["/shared/hti5-date-gates.js"]);
  const base = "http://127.0.0.1:" + server.address().port;
  try {
    const view = await openRegulations(browser, base, {
      fn: (clock) => {
        window.__SRF_NOW = new Date(clock);
      },
      arg: "2026-12-31T12:00:00-08:00"
    });
    await view.page.locator("[data-hti5-delayed-label]").waitFor({
      timeout: 15000
    });
    const probe = await view.page.evaluate(() => {
      const labels = Array.from(
        document.querySelectorAll("[data-hti5-delayed-label]")
      );
      const label = labels[0] || null;
      return {
        helperMissing: typeof window.Hti5DateGates === "undefined",
        count: labels.length,
        insideHti1: labels.length === 1 &&
          !!label.closest("#reg-onc-hti-1"),
        text: label ? label.textContent.trim() : "",
        cardCount: document.querySelectorAll("article.reg-item").length
      };
    });
    const expected = (manifest.hti5_effective_dates || []).find(
      (item) => item.instructions === "7, 10, and 12"
    );
    check(
      "s86_label_only_on_hti1 fallback label is unique and inside HTI-1",
      s86LabelOnlyOnHti1(probe),
      JSON.stringify(probe)
    );
    check(
      "item 23 helper 404 shows the manifest static fallback text",
      !!expected && probe.helperMissing &&
        probe.text === expected.static_fallback,
      JSON.stringify(probe)
    );
    check(
      "item 23 helper 404 still renders every regulation card",
      probe.cardCount === expectedRegCount(),
      "got " + probe.cardCount + " expected " + expectedRegCount()
    );
    await view.context.close();
  } finally {
    server.close();
  }
}

async function runLabelOnlyMutation(browser, base, overlays) {
  const pagePath = path.join(ROOT, PAGE_REL);
  const originalPage = fs.readFileSync(pagePath, "utf8");
  const marker = 'const card = rootEl.querySelector("#reg-onc-hti-1");';
  const injected = marker + [
    "",
    '        rootEl.querySelectorAll("article.reg-item").forEach((target) => {',
    '          const extra = document.createElement("p");',
    '          extra.setAttribute("data-hti5-delayed-label", "");',
    "          target.appendChild(extra);",
    "        });"
  ].join("\n");
  const mutatedPage = originalPage.replace(marker, injected);
  check(
    "s86_label_only_on_hti1 fixture plants a label on every regulation card",
    mutatedPage !== originalPage
  );
  overlays["/regulations/"] = mutatedPage;
  try {
    const view = await openRegulations(browser, base, {
      fn: (clock) => {
        window.__SRF_NOW = new Date(clock);
      },
      arg: "2026-12-31T12:00:00-08:00"
    });
    const probe = await view.page.evaluate(() => {
      const labels = Array.from(
        document.querySelectorAll("[data-hti5-delayed-label]")
      );
      return {
        count: labels.length,
        insideHti1: labels.length === 1 &&
          !!labels[0].closest("#reg-onc-hti-1")
      };
    });
    check(
      "s86_label_only_on_hti1 rejects labels attached to every card",
      !s86LabelOnlyOnHti1(probe),
      JSON.stringify(probe)
    );
    await view.context.close();
  } finally {
    delete overlays["/regulations/"];
  }
}

async function main() {
  if (!ALLOWED_S86_TESTS.includes(ONLY)) {
    console.error(
      "FAIL unknown S86_TEST value: " + ONLY +
        "; allowed values are unset, s86_label_renders_as_text, and s86_bad_manifest_still_renders_list"
    );
    process.exit(1);
  }
  const src = fs.readFileSync(path.join(ROOT, JS_REL), "utf8");
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, MANIFEST_REL), "utf8"));
  const gates = loadGates(src);
  const record = gates.delayedRecord(manifest.hti5_effective_dates);
  const runUnit = !ONLY;
  const runPageLabels = !ONLY;
  const runText = !ONLY || ONLY === "s86_label_renders_as_text";
  const runBad = !ONLY || ONLY === "s86_bad_manifest_still_renders_list";

  if (runUnit) {
    check("served delayed record exists", !!record);
    check("helper source does not hard-code 2027-01-01", src.indexOf("2027-01-01") === -1);
    check("helper compares visitor to effective_date", src.indexOf("visitor < effective") !== -1);

    const beforeIso = "2026-12-31T23:00:00-08:00";
    const afterIso = "2027-01-01T00:00:00-08:00";
    const utcStillBefore = "2027-01-01T07:00:00Z";

    check(
      "JS label before the Pacific date is scheduled",
      gates.labelForDelayed(record, beforeIso) === record.state_label,
      gates.labelForDelayed(record, beforeIso)
    );
    check(
      "JS label from the Pacific date is removed",
      gates.labelForDelayed(record, afterIso) === record.in_effect_label,
      gates.labelForDelayed(record, afterIso)
    );
    check(
      "JS label for UTC January 1 morning that is still December 31 Pacific is scheduled",
      gates.labelForDelayed(record, utcStillBefore) === record.state_label,
      gates.labelForDelayed(record, utcStillBefore)
    );

    const missingTz = Object.assign({}, record);
    delete missingTz.calendar_timezone;
    check(
      "JS helper throws when calendar_timezone is missing",
      helperThrows(() => gates.labelForDelayed(missingTz, beforeIso))
    );
    const invalidTz = Object.assign({}, record, { calendar_timezone: "Not/AZone" });
    check(
      "JS helper throws when calendar_timezone is Not/AZone",
      helperThrows(() => gates.labelForDelayed(invalidTz, beforeIso))
    );
    const missingDate = Object.assign({}, record);
    delete missingDate.effective_date;
    check(
      "JS helper throws when effective_date is missing",
      helperThrows(() => gates.labelForDelayed(missingDate, beforeIso))
    );
    check(
      "JS helper throws when the clock is not-a-date",
      helperThrows(() => gates.labelForDelayed(record, "not-a-date"))
    );

    const mutatedSrc = src.replace("if (visitor < effective)", "if (true)");
    check("JS mutation rewrites the comparison", mutatedSrc !== src);
    const mutated = loadGates(mutatedSrc);
    check(
      "JS mutation keeps the scheduled label after the date",
      mutated.labelForDelayed(record, afterIso) === record.state_label,
      mutated.labelForDelayed(record, afterIso)
    );
  }

  const needBrowser = runPageLabels || runText || runBad;
  if (!needBrowser) {
    if (failed) {
      console.log("failed " + failed);
      process.exit(1);
    }
    console.log("ok");
    return;
  }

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
    if (runPageLabels) {
      const beforeIso = "2026-12-31T23:00:00-08:00";
      const afterIso = "2027-01-01T00:00:00-08:00";
      const shots = [
        { iso: beforeIso, width: 1280, name: "hti5-delayed-before-1280.png", expect: record.state_label },
        { iso: beforeIso, width: 390, name: "hti5-delayed-before-390.png", expect: record.state_label },
        { iso: afterIso, width: 1280, name: "hti5-delayed-after-1280.png", expect: record.in_effect_label },
        { iso: afterIso, width: 390, name: "hti5-delayed-after-390.png", expect: record.in_effect_label }
      ];
      for (const shot of shots) {
        const view = await labelOnPage(browser, base, shot.iso, shot.width);
        check(
          "page " + shot.name + " shows the date-driven label",
          view.text === shot.expect,
          view.text
        );
        const dest = path.join(SHOT_DIR, shot.name);
        await view.card.screenshot({ path: dest });
        check("wrote " + shot.name, fs.existsSync(dest) && fs.statSync(dest).size > 0);
        await view.context.close();
      }
    }
    if (runText) {
      await runLabelRendersAsText(browser, base, overlays, manifest);
    }
    if (runBad) {
      await runBadManifestStillRenders(browser, base, overlays, manifest);
    }
    if (runPageLabels) {
      await runLabelOnlyMutation(browser, base, overlays);
    }
    await runHelperLoadFallback(browser, manifest);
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
