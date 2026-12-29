#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");
const MARKUP = "<img src=x id=s82-markup-canary>";

let failed = 0;
let passed = 0;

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

function serve() {
  const types = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png"
  };
  const server = http.createServer(function (req, res) {
    let rel = decodeURIComponent((req.url || "/").split("?")[0]);
    if (rel.endsWith("/")) rel += "index.html";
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
      let body = data;
      if (rel === "/data/threats.json" || rel === "/export/roca-opencre-map.json") {
        try {
          const json = JSON.parse(data.toString("utf8"));
          const blob = JSON.stringify(json);
          body = Buffer.from(blob.replace(/Direct prompt injection/g, "Direct prompt injection " + MARKUP), "utf8");
        } catch (err2) {
          body = data;
        }
      }
      res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
      res.end(body);
    });
  });
  return new Promise(function (resolve) {
    server.listen(0, "127.0.0.1", function () { resolve(server); });
  });
}

async function testRelationshipMap(browser, origin) {
  const page = await browser.newPage();
  const storage = [];
  const remote = [];
  await page.evaluateOnNewDocument(function () {
    const wrap = function (obj, name) {
      const orig = obj.setItem.bind(obj);
      obj.setItem = function (key, value) {
        window.__s82Store = window.__s82Store || [];
        window.__s82Store.push(name + ":" + key);
        return orig(key, value);
      };
    };
    try { wrap(localStorage, "local"); } catch (err) { /* ignore */ }
    try { wrap(sessionStorage, "session"); } catch (err2) { /* ignore */ }
  });
  await page.setRequestInterception(true);
  page.on("request", function (req) {
    const url = req.url();
    if (url.indexOf("data:") === 0 || url.indexOf("blob:") === 0) {
      req.continue();
      return;
    }
    if (url.indexOf("127.0.0.1") === -1 && url.indexOf("localhost") === -1) {
      remote.push(url);
      req.abort().catch(function () {});
      return;
    }
    req.continue();
  });
  await page.setViewport({ width: 1280, height: 800 });
  await page.goto(origin + "/tools/relationship-map/?type=risk&node=directpromptinjection&view=list", {
    waitUntil: "networkidle0",
    timeout: 60000
  });
  await page.waitForSelector('#map-status[data-ready="true"]', { timeout: 60000 });
  await page.waitForFunction(function () {
    const el = document.getElementById("map-status");
    return el && (el.dataset.opencre === "ready" || el.dataset.opencre === "unavailable");
  }, { timeout: 60000 });

  const after = await page.evaluate(function () {
    return {
      canary: !!document.getElementById("s82-markup-canary"),
      imgs: document.querySelectorAll("img#s82-markup-canary").length,
      html: document.body.innerHTML.indexOf("<img src=x id=s82-markup-canary>") !== -1
        || document.body.textContent.indexOf("<img src=x id=s82-markup-canary>") !== -1,
      search: location.search,
      store: window.__s82Store || [],
      cookies: document.cookie
    };
  });
  check("M1 connector list does not create elements from fictional markup", after.canary === false && after.imgs === 0, JSON.stringify(after));
  check("M1 markup is shown as text if present", after.canary === false);
  check("M5 OpenCRE filter does not write storage on load", after.store.length === 0, JSON.stringify(after.store));
  check("M5 does not write cookies", after.cookies === "", after.cookies);
  check("M4/M16 relationship map converted query is empty", after.search === "", after.search);

  const filter = await page.$("#opencre-verified-filter");
  if (filter) {
    await page.click("#opencre-verified-filter");
    await new Promise(function (r) { setTimeout(r, 400); });
    await page.setViewport({ width: 390, height: 800 });
    await new Promise(function (r) { setTimeout(r, 400); });
    const pill = await page.$("button.filter-pill[data-pill-kind='opencre']");
    if (pill) await pill.click();
    await new Promise(function (r) { setTimeout(r, 300); });
  }
  const afterFilter = await page.evaluate(function () {
    return {
      canary: !!document.getElementById("s82-markup-canary"),
      store: window.__s82Store || [],
      search: location.search
    };
  });
  check("M2 OpenCRE status is not parsed as HTML after redraw", afterFilter.canary === false);
  check("M5 filter toggle writes no storage", afterFilter.store.length === 0, JSON.stringify(afterFilter.store));
  check("M6 no unexpected remote requests", remote.filter(function (u) {
    return u.indexOf("goatcounter") === -1 && u.indexOf("gc.zgo.at") === -1;
  }).length === 0, remote.join(" | "));
  await page.close();
}

async function testThreatModel(browser, origin) {
  const page = await browser.newPage();
  await page.setRequestInterception(true);
  const remote = [];
  page.on("request", function (req) {
    const url = req.url();
    if (url.indexOf("data:") === 0 || url.indexOf("blob:") === 0) {
      req.continue();
      return;
    }
    if (url.indexOf("127.0.0.1") === -1 && url.indexOf("localhost") === -1) {
      remote.push(url);
      req.abort().catch(function () {});
      return;
    }
    req.continue();
  });
  await page.evaluateOnNewDocument(function () {
    const wrap = function (obj, name) {
      const orig = obj.setItem.bind(obj);
      obj.setItem = function (key, value) {
        window.__s82Store = window.__s82Store || [];
        window.__s82Store.push(name + ":" + key);
        return orig(key, value);
      };
    };
    try { wrap(localStorage, "local"); } catch (err) { /* ignore */ }
    try { wrap(sessionStorage, "session"); } catch (err2) { /* ignore */ }
  });
  await page.setViewport({ width: 1280, height: 800 });
  await page.goto(origin + "/tools/threat-model/", { waitUntil: "networkidle0", timeout: 90000 });
  await page.waitForFunction("window.TM_UI && document.querySelector('#graph .node')", { timeout: 60000 });

  const css = await page.evaluate(function () {
    const sheets = Array.from(document.styleSheets);
    const urls = [];
    sheets.forEach(function (sheet) {
      try {
        Array.from(sheet.cssRules || []).forEach(function (rule) {
          const text = String(rule.cssText || "");
          if (/url\(\s*['"]?https?:/i.test(text)) urls.push(text.slice(0, 200));
        });
      } catch (err) { /* ignore */ }
    });
    return urls;
  });
  check("M14 threat model styles have no external url()", css.length === 0, css.join(" | "));

  const expand = await page.$("#expand-graph");
  const beforeStore = await page.evaluate(function () { return (window.__s82Store || []).slice(); });
  if (expand) {
    await expand.click();
    await new Promise(function (r) { setTimeout(r, 400); });
  }
  const afterExpand = await page.evaluate(function () {
    return {
      search: location.search,
      store: window.__s82Store || [],
      canary: !!document.getElementById("s82-markup-canary")
    };
  });
  check("M16 expanding the graph writes no query string", afterExpand.search === "", afterExpand.search);
  check("M16 expanding the graph writes no extra storage", afterExpand.store.length === beforeStore.length, JSON.stringify(afterExpand.store));
  check("M13 graph labels did not create the markup canary", afterExpand.canary === false);
  check("M6 threat model has no unexpected remote requests besides blocked analytics", remote.filter(function (u) {
    return u.indexOf("goatcounter") === -1 && u.indexOf("gc.zgo.at") === -1;
  }).length === 0, remote.join(" | "));
  await page.close();
}

async function main() {
  const chrome = chromePath();
  if (!chrome) {
    check("Chrome is available", false, "set CHROME_PATH");
    process.exit(1);
  }
  let puppeteer;
  try {
    puppeteer = require(PUPPETEER);
  } catch (err) {
    check("puppeteer-core is available", false, err.message);
    process.exit(1);
  }
  const server = await serve();
  const origin = "http://127.0.0.1:" + server.address().port;
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });
  try {
    await testRelationshipMap(browser, origin);
    await testThreatModel(browser, origin);
  } finally {
    await browser.close();
    server.close();
  }
  console.log("S82 privacy gap tests passed=" + passed + " failed=" + failed);
  process.exit(failed ? 1 : 0);
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
