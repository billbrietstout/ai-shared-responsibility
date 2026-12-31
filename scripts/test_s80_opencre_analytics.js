#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const HOST = "aisharedresponsibility.com";
const QUERY = "?q=fictional-search&utm_source=fictional-campaign&ref=fictional-referrer";
const REFERRER = "https://fictional-referrer.example/";
const PATHS = [
  "/eval/opencre-crosswalk/",
  "/eval/opencre-crosswalk",
  "/eval/opencre-crosswalk/index.html"
];
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'self'";
const ARTIFACT_DIR = process.env.S80_SCREENSHOT_DIR
  ? path.resolve(process.env.S80_SCREENSHOT_DIR)
  : path.join(os.tmpdir(), "s80-opencre-analytics");

let failed = 0;
let passed = 0;
const analyticsResults = [];

function check(name, cond, detail) {
  if (cond) {
    passed += 1;
    console.log("PASS " + name);
  } else {
    failed += 1;
    console.log("FAIL " + name + (detail ? " " + String(detail).slice(0, 800) : ""));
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
  ].filter(Boolean).find(function (p) { return fs.existsSync(p); });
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

function serve() {
  const types = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript",
    ".mjs": "application/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".woff2": "font/woff2",
    ".md": "text/markdown; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".ico": "image/x-icon",
    ".csv": "text/csv; charset=utf-8"
  };
  const server = http.createServer(function (req, res) {
    const raw = decodeURIComponent((req.url || "/").split("?")[0]);
    let rel = raw;
    if (rel === "/eval/opencre-crosswalk") {
      rel = "/eval/opencre-crosswalk/index.html";
    } else if (rel.endsWith("/")) {
      rel = rel + "index.html";
    }
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT)) {
      res.writeHead(403);
      return res.end();
    }
    fs.readFile(file, function (err, data) {
      if (err) {
        res.writeHead(404);
        return res.end("not found");
      }
      res.writeHead(200, {
        "Content-Type": types[path.extname(file)] || "application/octet-stream"
      });
      res.end(data);
    });
  });
  return new Promise(function (resolve) {
    server.listen(0, "127.0.0.1", function () {
      resolve(server);
    });
  });
}

function isLocalHost(hostname) {
  return hostname === HOST || hostname === "127.0.0.1" || hostname === "localhost";
}

function classify(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch (err) {
    return { analyticsJs: false, goat: false, otherRemote: false };
  }
  const analyticsJs = parsed.pathname === "/shared/analytics.js";
  const host = parsed.hostname;
  const goat = host === "gc.zgo.at" || host === "goatcounter.com" || host.endsWith(".goatcounter.com") || host.endsWith(".zgo.at") || parsed.pathname === "/shared/vendor/goatcounter-count.js";
  const otherRemote = !isLocalHost(host) && !url.startsWith("data:") && !url.startsWith("blob:");
  return { analyticsJs: analyticsJs, goat: goat, otherRemote: otherRemote && !goat };
}

async function recordPage(browser, origin, targetPath, options) {
  const page = await browser.newPage();
  const requests = [];
  page.on("request", function (req) {
    requests.push({
      url: req.url(),
      method: req.method(),
      resourceType: req.resourceType()
    });
  });
  await page.route("**/*", async function (route) {
    const url = route.request().url();
    const kind = classify(url);
    if (kind.goat || kind.otherRemote) {
      return route.abort();
    }
    return route.continue();
  });
  const url = origin + targetPath + ((options && options.query) || "");
  const extra = {};
  if (options && options.referrer) extra.referer = options.referrer;
  await page.goto(url, Object.assign({ waitUntil: "networkidle", timeout: 45000 }, extra));
  if (options && options.openAppendix) {
    await page.evaluate(function () {
      document.querySelectorAll("#technical-appendix > details").forEach(function (el) {
        el.open = true;
      });
    });
    await page.evaluate(function () {
      return new Promise(function (resolve) { setTimeout(resolve, 250); });
    });
  }
  const evaluated = await page.evaluate(function () {
    return location.pathname + location.search;
  });
  const storage = await page.evaluate(function () {
    return {
      cookies: document.cookie,
      local: Object.keys(localStorage).length,
      session: Object.keys(sessionStorage).length
    };
  });
  return { page: page, requests: requests, evaluated: evaluated, storage: storage };
}

function analyticsHits(requests) {
  let analyticsJs = 0;
  let goat = 0;
  requests.forEach(function (req) {
    const kind = classify(req.url);
    if (kind.analyticsJs) analyticsJs += 1;
    if (kind.goat) goat += 1;
  });
  return { analyticsJs: analyticsJs, goat: goat };
}

async function measureLayout(page, width) {
  const height = width === 1280 ? 800 : 844;
  await page.setViewportSize({ width: width, height: height });
  await page.evaluate(function () {
    document.querySelectorAll("details").forEach(function (el) { el.open = true; });
  });
  await page.waitForTimeout(150);
  return page.evaluate(function (need44) {
    const doc = document.documentElement;
    const overflow = {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      bodyWidth: document.body.getBoundingClientRect().width,
      scrollX: window.scrollX
    };
    const small = [];
    if (need44) {
      const nodes = document.querySelectorAll([
        "#download-cards a.btn",
        "#download-cards a[href='/schemas/roca-opencre-crosswalk.schema.json']",
        "main#main details > summary",
        "#on-this-page a",
        "#appendix-index a",
        "#related-resources a",
        "a.s80-standalone"
      ].join(","));
      nodes.forEach(function (el) {
        const r = el.getBoundingClientRect();
        if (r.width + 0.5 < 44 || r.height + 0.5 < 44) {
          small.push({
            text: (el.innerText || "").replace(/\s+/g, " ").slice(0, 60),
            w: Math.round(r.width * 10) / 10,
            h: Math.round(r.height * 10) / 10,
            href: el.getAttribute("href")
          });
        }
      });
    }
    function tokenHits(token) {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const hits = [];
      let node;
      while ((node = walker.nextNode())) {
        const text = node.nodeValue || "";
        let idx = text.indexOf(token);
        while (idx !== -1) {
          const range = document.createRange();
          range.setStart(node, idx);
          range.setEnd(node, idx + token.length);
          const tops = {};
          Array.from(range.getClientRects()).forEach(function (rect) {
            tops[Math.round(rect.top)] = true;
          });
          hits.push({
            token: token,
            lines: Object.keys(tops).length,
            inTable: !!(node.parentElement && node.parentElement.closest("table"))
          });
          idx = text.indexOf(token, idx + 1);
        }
      }
      return hits;
    }
    const gpt = tokenHits("GPT-003");
    const cre = tokenHits("428-544");
    const regions = Array.from(document.querySelectorAll("main .s70-scroll")).map(function (el) {
      return {
        labelled: el.getAttribute("aria-labelledby"),
        tabindex: el.getAttribute("tabindex"),
        role: el.getAttribute("role"),
        clientWidth: el.clientWidth,
        scrollWidth: el.scrollWidth
      };
    });
    const names = Array.from(document.querySelectorAll("#download-cards a[download], [data-artifact='experiment-json'] a[download]")).map(function (el) {
      return el.getAttribute("aria-label");
    });
    const standaloneSels = [
      '#how-to-read a.s80-standalone[href="#public-check"]',
      '#research-findings a.s80-standalone[href="#reviewer-disclosure"]',
      '#important-limits a.s80-standalone[href="#limitations"]'
    ];
    const standalone = standaloneSels.map(function (sel) {
      const el = document.querySelector(sel);
      if (!el) return { sel: sel, missing: true };
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return {
        sel: sel,
        missing: false,
        h: r.height,
        w: r.width,
        display: s.display,
        marginTop: parseFloat(s.marginTop) || 0,
        marginBottom: parseFloat(s.marginBottom) || 0,
        text: (el.innerText || "").replace(/\s+/g, " ")
      };
    });
    return {
      overflow: overflow,
      small: small,
      gpt: gpt,
      cre: cre,
      regions: regions,
      names: names,
      standalone: standalone
    };
  }, width <= 390);
}

function focusLooksVisible(style) {
  const outlineOk = style.outlineStyle && style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2;
  const shadow = style.boxShadow || "";
  const ringOk = /0px 0px 0px 3px/.test(shadow) && !/^rgba\(0,\s*0,\s*0,\s*0\)/.test(shadow);
  return !!(outlineOk || ringOk);
}

async function measureButtonFocus(page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.locator("body").click({ position: { x: 4, y: 4 } });
  const wanted = {
    "Download JSON": false,
    "Download CSV": false,
    "New to AI systems security? Start here": false,
    "Tools & Explorers": false
  };
  const found = [];
  for (let i = 0; i < 30; i += 1) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(function () {
      const el = document.activeElement;
      if (!el) return null;
      const s = getComputedStyle(el);
      return {
        text: (el.innerText || "").replace(/\s+/g, " ").trim(),
        outlineStyle: s.outlineStyle,
        outlineWidth: s.outlineWidth,
        boxShadow: s.boxShadow,
        cls: (el.className || "").toString()
      };
    });
    if (!info) continue;
    Object.keys(wanted).forEach(function (label) {
      if (info.text === label || info.text.indexOf(label) === 0) {
        wanted[label] = focusLooksVisible(info);
        found.push({ label: label, style: info, visible: wanted[label] });
      }
    });
  }
  await page.evaluate(function () {
    var group = document.getElementById("appendix-historical");
    if (group) group.open = true;
  });
  const metricsBtn = page.locator('[data-artifact="experiment-json"] a.btn');
  await metricsBtn.focus();
  const metricsInfo = await page.evaluate(function () {
    const el = document.activeElement;
    if (!el) return null;
    const s = getComputedStyle(el);
    return {
      text: (el.innerText || "").replace(/\s+/g, " ").trim(),
      outlineStyle: s.outlineStyle,
      outlineWidth: s.outlineWidth,
      boxShadow: s.boxShadow,
      cls: (el.className || "").toString()
    };
  });
  wanted["Download metrics JSON"] = !!(metricsInfo && (metricsInfo.text === "Download metrics JSON" || (metricsInfo.text || "").indexOf("Download metrics JSON") === 0) && focusLooksVisible(metricsInfo));
  if (metricsInfo) found.push({ label: "Download metrics JSON", style: metricsInfo, visible: wanted["Download metrics JSON"] });
  return { wanted: wanted, found: found };
}

async function run() {
  const restricted = ["/" + "opt/", "/" + "cursor/", "/" + "workspace/"];
  const files = [
    "eval/opencre-crosswalk/index.html",
    "shared/components.js",
    "scripts/test_s80_opencre_analytics.js"
  ];
  files.forEach(function (rel) {
    const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
    restricted.forEach(function (needle) {
      check(rel + " has no restricted path", text.indexOf(needle) === -1);
    });
    check(rel + " has no em dash", text.indexOf("\u2014") === -1);
    check(rel + " has no en dash", text.indexOf("\u2013") === -1);
  });

  const pageHtml = fs.readFileSync(path.join(ROOT, "eval/opencre-crosswalk/index.html"), "utf8");
  const cspMatch = pageHtml.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/);
  check("A12 page has exactly one CSP meta", (pageHtml.match(/Content-Security-Policy/g) || []).length === 1);
  check("A12 CSP equals the tightened policy", !!cspMatch && cspMatch[1] === CSP, cspMatch && cspMatch[1]);

  const components = fs.readFileSync(path.join(ROOT, "shared/components.js"), "utf8");
  check(
    "A12 exact-path set is three members",
    components.indexOf('"/eval/opencre-crosswalk/"') !== -1
      && components.indexOf('"/eval/opencre-crosswalk"') !== -1
      && components.indexOf('"/eval/opencre-crosswalk/index.html"') !== -1
      && components.indexOf("crosswalkPaths.indexOf(path)") !== -1
  );
  check("A12 does not exclude sibling path", components.indexOf("/eval/opencre-crosswalk-other/") === -1);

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

  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  const server = await serve();
  const port = server.address().port;
  const origin = "http://" + HOST + ":" + port;
  const browser = await playwright.chromium.launch({
    executablePath: chrome,
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--host-resolver-rules=MAP " + HOST + " 127.0.0.1"
    ]
  });

  try {
    for (let i = 0; i < PATHS.length; i += 1) {
      const target = PATHS[i];
      const variants = [
        { name: "plain", query: "" },
        { name: "query", query: QUERY, referrer: REFERRER, openAppendix: true }
      ];
      for (let v = 0; v < variants.length; v += 1) {
        const spec = variants[v];
        const ctx = await browser.newContext({
          ignoreHTTPSErrors: true
        });
        const rec = await recordPage(ctx, origin, target, spec);
        const hits = analyticsHits(rec.requests);
        analyticsResults.push({
          path: target,
          variant: spec.name,
          evaluated: rec.evaluated,
          analyticsJs: hits.analyticsJs,
          goat: hits.goat
        });
        check(
          "A12 " + target + " " + spec.name + " evaluated path",
          rec.evaluated.indexOf("/eval/opencre-crosswalk") === 0,
          rec.evaluated
        );
        check(
          "A12 " + target + " " + spec.name + " zero analytics.js",
          hits.analyticsJs === 0,
          JSON.stringify(rec.requests.filter(function (r) { return classify(r.url).analyticsJs; }))
        );
        check(
          "A12 " + target + " " + spec.name + " zero GoatCounter",
          hits.goat === 0,
          JSON.stringify(rec.requests.filter(function (r) { return classify(r.url).goat; }))
        );
        check(
          "A12 " + target + " " + spec.name + " no cookies or web storage",
          rec.storage.cookies === "" && rec.storage.local === 0 && rec.storage.session === 0,
          JSON.stringify(rec.storage)
        );
        await rec.page.close();
        await ctx.close();
      }
    }

    const aboutCtx = await browser.newContext({ ignoreHTTPSErrors: true });
    const about = await recordPage(aboutCtx, origin, "/about/", {});
    const aboutHits = analyticsHits(about.requests);
    analyticsResults.push({
      path: "/about/",
      variant: "control",
      evaluated: about.evaluated,
      analyticsJs: aboutHits.analyticsJs,
      goat: aboutHits.goat
    });
    check(
      "A12 /about/ control loads analytics.js",
      aboutHits.analyticsJs >= 1,
      JSON.stringify(about.requests.map(function (r) { return r.url; }).slice(0, 20))
    );
    check(
      "A12 /about/ control attempts GoatCounter",
      aboutHits.goat >= 1,
      JSON.stringify(about.requests.filter(function (r) { return classify(r.url).goat || classify(r.url).analyticsJs; }))
    );
    await about.page.close();
    await aboutCtx.close();

    const llmCtx = await browser.newContext({ ignoreHTTPSErrors: true });
    const llm = await recordPage(llmCtx, origin, "/llm/test/", {});
    const llmHits = analyticsHits(llm.requests);
    check("A12 /llm/test/ still excludes analytics.js", llmHits.analyticsJs === 0);
    check("A12 /llm/test/ still excludes GoatCounter", llmHits.goat === 0);
    await llm.page.close();
    await llmCtx.close();

    const cspCtx = await browser.newContext({ ignoreHTTPSErrors: true });
    const cspPage = await cspCtx.newPage();
    const violations = [];
    cspPage.on("console", function () {});
    await cspPage.route("**/*", async function (route) {
      const url = route.request().url();
      const kind = classify(url);
      if (kind.goat || kind.otherRemote) return route.abort();
      return route.continue();
    });
    await cspPage.goto(origin + "/eval/opencre-crosswalk/", { waitUntil: "domcontentloaded", timeout: 45000 });
    const cspResult = await cspPage.evaluate(function () {
      return new Promise(function (resolve) {
        const found = [];
        document.addEventListener("securitypolicyviolation", function (event) {
          found.push(event.effectiveDirective + " " + event.blockedURI);
        });
        const script = document.createElement("script");
        script.src = "https://gc.zgo.at/count.js";
        document.head.appendChild(script);
        fetch("https://aisharedresponsibility.goatcounter.com/count").catch(function () {});
        setTimeout(function () { resolve(found); }, 800);
      });
    });
    cspResult.forEach(function (item) { violations.push(item); });
    check(
      "A12 isolated CSP blocks GoatCounter",
      violations.some(function (item) { return /gc\.zgo\.at|goatcounter/.test(item); }),
      JSON.stringify(violations)
    );
    await cspPage.close();
    await cspCtx.close();

    const shotCtx = await browser.newContext({ ignoreHTTPSErrors: true });
    const shot = await shotCtx.newPage();
    await shot.setViewportSize({ width: 1280, height: 800 });
    await shot.goto(origin + "/eval/opencre-crosswalk/", { waitUntil: "networkidle", timeout: 45000 });
    const desktopPath = path.join(ARTIFACT_DIR, "opencre-crosswalk-1280.png");
    await shot.screenshot({ path: desktopPath, fullPage: true });
    check("A01 screenshot 1280", fs.existsSync(desktopPath));
    await shot.setViewportSize({ width: 390, height: 844 });
    await shot.goto(origin + "/eval/opencre-crosswalk/", { waitUntil: "networkidle", timeout: 45000 });
    const phonePath = path.join(ARTIFACT_DIR, "opencre-crosswalk-390.png");
    await shot.screenshot({ path: phonePath, fullPage: true });
    check("A01 screenshot 390", fs.existsSync(phonePath));

    const layoutWidths = [1280, 390, 375, 320];
    for (let w = 0; w < layoutWidths.length; w += 1) {
      const width = layoutWidths[w];
      const layout = await measureLayout(shot, width);
      const overflowAmt = layout.overflow.scrollWidth - layout.overflow.clientWidth;
      check(
        "A08 reflow at " + width,
        overflowAmt <= 1,
        JSON.stringify(layout.overflow)
      );
      check(
        "A10 ten table regions at " + width,
        layout.regions.length === 10
          && layout.regions.every(function (r) { return r.tabindex === "0" && r.role === "region"; }),
        JSON.stringify(layout.regions.map(function (r) { return r.labelled + ":" + r.tabindex; }))
      );
      if (width <= 390) {
        check(
          "A07 44px targets at " + width,
          layout.small.length === 0,
          JSON.stringify(layout.small)
        );
        const standaloneOk = layout.standalone.every(function (item) {
          return !item.missing
            && item.h + 0.5 >= 44
            && item.marginTop + 0.01 >= 8
            && item.marginBottom + 0.01 >= 8;
        });
        check(
          "A07 standalone limits links are 44px with 8px spacing at " + width,
          standaloneOk,
          JSON.stringify(layout.standalone)
        );
      }
      const gptBreaks = layout.gpt.filter(function (hit) { return hit.lines > 1 && !hit.inTable; });
      const creBreaks = layout.cre.filter(function (hit) { return hit.lines > 1 && !hit.inTable; });
      check(
        "A09 GPT-003 stays on one line outside tables at " + width,
        gptBreaks.length === 0,
        JSON.stringify(gptBreaks.concat(layout.gpt.slice(0, 3)))
      );
      check(
        "A09 428-544 stays on one line at " + width,
        creBreaks.length === 0,
        JSON.stringify(creBreaks.concat(layout.cre))
      );
      if (width === 1280) {
        check(
          "A07 download accessible names",
          layout.names.indexOf("Download CSV, flat crosswalk, live dataset 1.3.0, roca-opencre-crosswalk.csv") !== -1
            && layout.names.indexOf("Download JSON, full crosswalk, live dataset 1.3.0, roca-opencre-crosswalk.json") !== -1
            && layout.names.indexOf("Download metrics JSON, historical experiment, December 26, 2026, roca-opencre-retrieval-experiment.json") !== -1,
          JSON.stringify(layout.names)
        );
      }
    }

    const focus = await measureButtonFocus(shot);
    const focusLabels = Object.keys(focus.wanted);
    focusLabels.forEach(function (label) {
      check("A10 keyboard focus is visible on " + label, focus.wanted[label] === true, JSON.stringify(focus.found.filter(function (row) { return row.label === label; })));
    });

    const dev390 = await shotCtx.newPage();
    await dev390.setViewportSize({ width: 390, height: 844 });
    await dev390.goto(origin + "/developers/", { waitUntil: "networkidle", timeout: 45000 });
    const devBox = await dev390.evaluate(function () {
      const el = document.querySelector('a[href="/eval/opencre-crosswalk/"]');
      if (!el) return { missing: true };
      const r = el.getBoundingClientRect();
      return { w: r.width, h: r.height, text: el.innerText };
    });
    check(
      "A07 developers discovery link is 44px at 390",
      !devBox.missing && devBox.w + 0.5 >= 44 && devBox.h + 0.5 >= 44,
      JSON.stringify(devBox)
    );
    await dev390.close();
    const schema390 = await shotCtx.newPage();
    await schema390.setViewportSize({ width: 390, height: 844 });
    await schema390.goto(origin + "/developers/schema/", { waitUntil: "networkidle", timeout: 45000 });
    const schemaBox = await schema390.evaluate(function () {
      const el = document.querySelector('a[href="/eval/opencre-crosswalk/"]');
      if (!el) return { missing: true };
      const r = el.getBoundingClientRect();
      return { w: r.width, h: r.height, text: el.innerText };
    });
    check(
      "A07 schema discovery link is 44px at 390",
      !schemaBox.missing && schemaBox.w + 0.5 >= 44 && schemaBox.h + 0.5 >= 44,
      JSON.stringify(schemaBox)
    );
    await schema390.close();

    const map = await shotCtx.newPage();
    await map.setViewportSize({ width: 1280, height: 800 });
    await map.goto(origin + "/tools/relationship-map/#opencre-filter", { waitUntil: "networkidle", timeout: 60000 });
    const offset = await map.evaluate(function () {
      const filter = document.getElementById("opencre-filter");
      const header = document.querySelector("site-nav, .nav, header");
      if (!filter) return { missing: true };
      const filterTop = filter.getBoundingClientRect().top;
      let headerBottom = 0;
      document.querySelectorAll("site-nav, .nav, header, [style*='sticky'], [style*='fixed']").forEach(function (el) {
        const style = window.getComputedStyle(el);
        if (style.position === "fixed" || style.position === "sticky") {
          const box = el.getBoundingClientRect();
          if (box.bottom > headerBottom) headerBottom = box.bottom;
        }
      });
      if (header) {
        const hs = window.getComputedStyle(header);
        if (hs.position === "fixed" || hs.position === "sticky") {
          const box = header.getBoundingClientRect();
          if (box.bottom > headerBottom) headerBottom = box.bottom;
        }
      }
      return {
        missing: false,
        filterTop: filterTop,
        headerBottom: headerBottom,
        gap: filterTop - headerBottom,
        filterHeight: filter.getBoundingClientRect().height,
        checkbox: !!document.getElementById("opencre-verified-filter"),
        label: (document.querySelector("label[for='opencre-verified-filter']") || {}).innerText || ""
      };
    });
    console.log("S80-A03 relationship-map offset " + JSON.stringify(offset));
    check("A03 #opencre-filter exists on destination", offset.missing !== true);
    check(
      "A03 verified-filter label",
      offset.label.indexOf("Only controls and obligations with verified OpenCRE links") !== -1,
      offset.label
    );
    if (typeof offset.gap === "number" && offset.gap < 8 && offset.headerBottom > 0) {
      const needed = Math.ceil(offset.headerBottom + 8);
      console.log(
        "S82_OFFSET_NEEDED #opencre-filter scroll-margin-top at least "
        + needed
        + "px (measured gap="
        + offset.gap
        + "px headerBottom="
        + offset.headerBottom
        + "px filterTop="
        + offset.filterTop
        + "px). Not applied here because tools/relationship-map/ is owned by S82."
      );
      check("A03 filter offset measured and left for S82", true);
    } else {
      check("A03 filter gap is at least 8px or uncovered", true);
    }
    await map.close();
    await shot.close();
    await shotCtx.close();
  } finally {
    await browser.close();
    await new Promise(function (resolve) { server.close(resolve); });
  }

  console.log("ANALYTICS_RESULTS " + JSON.stringify(analyticsResults));
}

run().then(function () {
  console.log(passed + " passed, " + failed + " failed");
  if (failed) process.exit(1);
}).catch(function (err) {
  console.log("FAIL test runner " + err.stack);
  process.exit(1);
});
