#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");
const PHRASE = "s71typedprivacycanary";
const ARTIFACT_DIR = process.env.S71_SCREENSHOT_DIR
  ? path.resolve(process.env.S71_SCREENSHOT_DIR)
  : path.join(os.tmpdir(), "s71-query-privacy");

const PAGES = [
  {
    name: "agentic-ai-security",
    path: "/agentic-ai-security/",
    input: "#inventory-find",
    ready: "#inventory-status",
    live: true
  },
  {
    name: "whitepaper-assessment",
    path: "/assess/whitepaper-assessment/",
    input: "#inventory-find",
    ready: "#inventory-status",
    live: true
  },
  {
    name: "attack-inventory",
    path: "/framework/attack-inventory/",
    input: "#f-text",
    ready: "#f-count",
    live: true
  },
  {
    name: "nist-ai-rmf",
    path: "/nist-ai-rmf/",
    input: "#rag-q",
    ready: "#rag-form",
    live: false,
    submit: "#rag-form button[type=submit]"
  }
];

let failed = 0;
let passed = 0;

function check(name, cond, detail) {
  if (cond) {
    passed += 1;
    console.log("PASS " + name);
  } else {
    failed += 1;
    console.log("FAIL " + name + (detail ? " " + String(detail).slice(0, 500) : ""));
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
    ".mjs": "application/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".woff2": "font/woff2",
    ".md": "text/markdown; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".ico": "image/x-icon"
  };
  const server = http.createServer(function (req, res) {
    const raw = decodeURIComponent((req.url || "/").split("?")[0]);
    const rel = raw.endsWith("/") ? raw + "index.html" : raw;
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

function isLocal(url, origin) {
  return url.startsWith(origin) || url.startsWith("data:") || url.startsWith("blob:");
}

async function waitReady(page, spec) {
  await page.waitForSelector(spec.input, { timeout: 30000 });
  if (spec.ready) {
    await page.waitForFunction(function (sel) {
      const el = document.querySelector(sel);
      if (!el) return false;
      const text = (el.textContent || "").trim();
      if (sel === "#inventory-status") {
        return text.length > 0 && text.indexOf("Loading") === -1;
      }
      if (sel === "#f-count") return text.indexOf("Showing") !== -1;
      if (sel === "#rag-form") {
        return document.querySelectorAll("#rag-examples button").length > 0;
      }
      return true;
    }, { timeout: 30000 }, spec.ready);
  }
}

async function overlayHref(page) {
  await page.evaluate(function () {
    let bar = document.getElementById("s71-location-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "s71-location-bar";
      bar.style.cssText = "position:fixed;left:0;right:0;top:0;z-index:2147483647;"
        + "background:#111;color:#fff;font:14px/1.4 monospace;padding:8px 12px;";
      document.body.appendChild(bar);
    }
    bar.textContent = "location.href=" + location.href;
  });
}

async function runPage(browser, origin, spec) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  const blocked = [];
  await page.setRequestInterception(true);
  page.on("request", function (req) {
    const url = req.url();
    if (isLocal(url, origin)) {
      req.continue();
      return;
    }
    blocked.push(url);
    req.abort().catch(function () {});
  });

  await page.goto(origin + spec.path, { waitUntil: "networkidle0", timeout: 60000 });
  await waitReady(page, spec);

  const before = await page.evaluate(function () {
    const status = document.querySelector("#inventory-status, #f-count, #rag-out");
    return {
      href: location.href,
      search: location.search,
      hash: location.hash,
      signature: status ? (status.textContent || "") : (document.body.innerText || "").slice(0, 2000)
    };
  });

  await page.click(spec.input, { clickCount: 3 });
  await page.type(spec.input, PHRASE, { delay: 10 });
  if (!spec.live && spec.submit) {
    await page.click(spec.submit);
    await page.waitForFunction(function (prev) {
      const el = document.querySelector("#rag-out");
      return el && (el.textContent || "") !== prev;
    }, { timeout: 30000 }, before.signature);
  } else {
    await new Promise(function (resolve) { setTimeout(resolve, 500); });
  }

  const after = await page.evaluate(function (sel) {
    const el = document.querySelector(sel);
    const status = document.querySelector("#inventory-status, #f-count, #rag-out");
    return {
      href: location.href,
      search: location.search,
      hash: location.hash,
      value: el ? el.value : "",
      signature: status ? (status.textContent || "") : (document.body.innerText || "").slice(0, 2000)
    };
  }, spec.input);

  check(spec.name + " input accepted the phrase", after.value.indexOf(PHRASE) !== -1, after.value);
  check(spec.name + " results or status updated after typing", after.signature !== before.signature, before.signature + " => " + after.signature);
  check(spec.name + " location.search does not contain the phrase", after.search.indexOf(PHRASE) === -1, after.search);
  check(spec.name + " location.hash does not contain the phrase", after.hash.indexOf(PHRASE) === -1, after.hash);
  check(spec.name + " location.href does not contain the phrase", after.href.indexOf(PHRASE) === -1, after.href);

  const leak = blocked.filter(function (url) { return url.indexOf(PHRASE) !== -1; });
  check(spec.name + " no blocked network URL contains the phrase", leak.length === 0, leak.join(" "));

  await overlayHref(page);
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  const shot = path.join(ARTIFACT_DIR, spec.name + "-after-search.png");
  await page.screenshot({ path: shot, fullPage: false });
  check(spec.name + " screenshot written", fs.existsSync(shot), shot);
  console.log("SCREENSHOT " + shot);

  const incoming = new URL(spec.path, origin);
  incoming.search = "q=" + encodeURIComponent(PHRASE) + "&scope=all";
  await page.goto(incoming.href, {
    waitUntil: "networkidle0",
    timeout: 60000
  });
  await waitReady(page, spec);
  const stripped = await page.evaluate(function (sel) {
    const el = document.querySelector(sel);
    return {
      search: location.search,
      hash: location.hash,
      href: location.href,
      value: el ? el.value : ""
    };
  }, spec.input);
  check(spec.name + " incoming q prefills the box", stripped.value.indexOf(PHRASE) !== -1, stripped.value);
  check(spec.name + " incoming q is removed from location.search", stripped.search.indexOf("q=") === -1 && stripped.search.indexOf(PHRASE) === -1, stripped.search);
  check(spec.name + " incoming q is not written to the fragment", stripped.hash.indexOf(PHRASE) === -1 && stripped.hash.indexOf("q=") === -1, stripped.hash);
  if (spec.path.indexOf("nist-ai-rmf") === -1 && spec.path.indexOf("attack-inventory") === -1) {
    check(spec.name + " keeps non-typed scope=all", /(?:^|[?&#]|state=)scope=all(?:&|$)/.test(stripped.search + stripped.hash), stripped.search + stripped.hash);
  }

  await page.close();
}

async function testNistJsonPlainText(browser, origin) {
  const page = await browser.newPage();
  await page.setRequestInterception(true);
  page.on("request", function (req) {
    const url = req.url();
    if (isLocal(url, origin)) {
      req.continue();
      return;
    }
    req.abort().catch(function () {});
  });
  const payload = '<img src=x onerror="window.__s71xss=1"><script>window.__s71xss=1</script>';
  const incoming = new URL("/nist-ai-rmf/", origin);
  incoming.search = "q=" + encodeURIComponent(payload) + "&format=json";
  await page.goto(incoming.href, { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForSelector("#rag-json-text", { timeout: 30000 });
  const result = await page.evaluate(function () {
    return {
      imgCount: document.querySelectorAll("img").length,
      scriptCount: document.querySelectorAll("script").length,
      text: document.documentElement.textContent || "",
      xssFlag: window.__s71xss === 1
    };
  });
  check("nist json debug creates no img element", result.imgCount === 0, String(result.imgCount));
  check("nist json debug creates no script element", result.scriptCount === 0, String(result.scriptCount));
  check("nist json debug shows img markup as text", result.text.indexOf("<img") !== -1, result.text.slice(0, 400));
  check("nist json debug shows script markup as text", result.text.indexOf("<script>") !== -1, result.text.slice(0, 400));
  check("nist json debug does not set xss flag", result.xssFlag === false, String(result.xssFlag));
  await page.close();
}

async function main() {
  const chrome = chromePath();
  if (!chrome) {
    console.log("FAIL Chrome not found");
    process.exit(1);
  }
  let puppeteer;
  try {
    puppeteer = require(PUPPETEER);
  } catch (err) {
    console.log("FAIL puppeteer-core is not installed " + err.message);
    process.exit(1);
  }

  const server = await serve();
  const addr = server.address();
  const origin = "http://127.0.0.1:" + addr.port;
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });

  try {
    for (let i = 0; i < PAGES.length; i += 1) {
      await runPage(browser, origin, PAGES[i]);
    }
    await testNistJsonPlainText(browser, origin);
  } finally {
    await browser.close();
    server.close();
  }

  console.log("S71 browser tests passed=" + passed + " failed=" + failed);
  process.exit(failed ? 1 : 0);
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
