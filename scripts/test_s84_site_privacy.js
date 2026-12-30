#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const HOST = "aisharedresponsibility.com";
const ARTIFACT_DIR = process.env.S84_SCREENSHOT_DIR
  ? path.resolve(process.env.S84_SCREENSHOT_DIR)
  : path.join(os.tmpdir(), "s84-site-privacy");
const MARKER = "s84visitorchoicecanary";

const PAGES = [
  {
    name: "personas",
    path: "/personas/",
    query: "?filter=vendor",
    expectHash: "filter=vendor",
    select: async function (page) {
      await page.click('button[data-filter="customer"]');
    },
    selected: "customer"
  },
  {
    name: "operating-models",
    path: "/operating-models/",
    query: "?model=IaaS",
    expectHash: "model=IaaS",
    select: async function (page) {
      await page.click('button[data-model="AI-PaaS"]');
    },
    selected: "AI-PaaS"
  },
  {
    name: "relationship-map",
    path: "/tools/relationship-map/",
    query: "?type=risk&node=directpromptinjection&view=list",
    expectHash: "node=directpromptinjection",
    ready: '#map-status[data-ready="true"]',
    selected: "directpromptinjection"
  },
  {
    name: "framework",
    path: "/framework/",
    query: "?model=IaaS",
    expectHash: "model=IaaS",
    selected: "IaaS"
  },
  {
    name: "layer-matrix",
    path: "/tools/layer-matrix/",
    query: "?utm_source=" + MARKER,
    expectHash: "",
    selected: MARKER
  },
  {
    name: "llm-test",
    path: "/llm/test/",
    query: `?q=${MARKER}`,
    expectHash: "",
    noAnalytics: true,
    selected: MARKER,
    select: async function (page) {
      await page.click("#lt-q", { clickCount: 3 });
      await page.type("#lt-q", MARKER);
      await page.click("#lt-form button[type=submit]");
    }
  },
  {
    name: "nist-ai-rmf",
    path: "/nist-ai-rmf/",
    query: "?doc=sp800-53-rev5",
    expectHash: "doc=sp800-53-rev5",
    selected: "sp800-53-rev5"
  },
  {
    name: "agentic-ai-security",
    path: "/agentic-ai-security/",
    query: "?scope=all&evidence=tested",
    expectHash: "scope=all",
    ready: "#inventory-status",
    selected: "tested"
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

function serve(overlays) {
  overlays = overlays || {};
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
    let rel = raw;
    if (rel.endsWith("/")) rel = rel + "index.html";
    if (Object.prototype.hasOwnProperty.call(overlays, raw) ||
        Object.prototype.hasOwnProperty.call(overlays, rel)) {
      const body = Object.prototype.hasOwnProperty.call(overlays, raw)
        ? overlays[raw]
        : overlays[rel];
      res.writeHead(200, {
        "Content-Type": types[path.extname(rel)] || "application/octet-stream"
      });
      return res.end(body);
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

function isGoat(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname || "";
    return host === "gc.zgo.at" || host === "goatcounter.com" || host.endsWith(".goatcounter.com") || host.endsWith(".zgo.at");
  } catch (err) {
    return false;
  }
}

const COUNT_HOST = "aisharedresponsibility.goatcounter.com";
// Vendored shared/vendor/goatcounter-count.js get_data() fields: p, r, t, e, s, b, q.
// url() then adds rnd. bind_events may set ns via no_session. This site never
// sends q. Allowlisted keys on a /count request:
const COUNT_KEYS = ["p", "r", "t", "e", "s", "b", "rnd", "ns"];

function isCountUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.hostname === COUNT_HOST && parsed.pathname.replace(/\/+$/, "") === "/count";
  } catch (err) {
    return false;
  }
}

function originOf(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol + "//" + parsed.host;
  } catch (err) {
    return "";
  }
}

function inspectCountUrl(url) {
  const problems = [];
  let parsed;
  try {
    parsed = new URL(url);
  } catch (err) {
    return ["unparseable"];
  }
  if (parsed.hostname !== COUNT_HOST) problems.push("host");
  if (parsed.pathname.replace(/\/+$/, "") !== "/count") problems.push("path");
  if (parsed.hash) problems.push("hash");
  const p = parsed.searchParams.get("p");
  if (p == null || p.charAt(0) !== "/" || p.indexOf("?") !== -1 || p.indexOf("#") !== -1) {
    problems.push("p=" + String(p));
  }
  const r = parsed.searchParams.get("r") || "";
  if (r && r !== originOf(r)) problems.push("r=" + r);
  if (parsed.searchParams.has("q")) problems.push("q");
  const keys = [];
  parsed.searchParams.forEach(function (_value, key) { keys.push(key); });
  keys.forEach(function (key) {
    if (COUNT_KEYS.indexOf(key) === -1) problems.push("key=" + key);
  });
  return problems;
}

async function runPage(browser, origin, spec) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const requests = [];
  const beacons = [];
  await page.exposeFunction("__s84Beacon", function (url) {
    beacons.push(url);
  });
  await page.addInitScript(function () {
    const orig = navigator.sendBeacon ? navigator.sendBeacon.bind(navigator) : null;
    navigator.sendBeacon = function (url, data) {
      try { window.__s84Beacon(String(url)); } catch (err) { /* ignore */ }
      if (orig) return orig(url, data);
      return true;
    };
  });
  await page.route("**/*", async function (route) {
    const req = route.request();
    const url = req.url();
    requests.push({ url: url, method: req.method(), headers: req.headers() });
    if (isGoat(url) || (!url.startsWith(origin) && url.indexOf("://" + HOST) === -1 && !/^https?:\/\/127\.0\.0\.1/.test(url) && url.indexOf("aisharedresponsibility.com") !== -1)) {
      return route.abort();
    }
    if (isGoat(url)) return route.abort();
    try {
      const parsed = new URL(url);
      if (parsed.hostname !== HOST && parsed.hostname !== "127.0.0.1" && parsed.hostname !== "localhost") {
        return route.abort();
      }
    } catch (err) {
      return route.abort();
    }
    return route.continue();
  });

  const start = origin + spec.path + (spec.query || "");
  // Referrer is required so a broken originOnly() cannot hide behind empty r.
  await page.goto(start, {
    waitUntil: "networkidle",
    timeout: 60000,
    referer: origin + "/about/"
  });
  if (spec.ready) {
    await page.waitForSelector(spec.ready, { timeout: 60000 });
  }
  if (!spec.noAnalytics) {
    await page.waitForFunction(function () {
      return window.goatcounter && typeof window.goatcounter.count === "function";
    }, { timeout: 15000 });
  }
  await page.waitForTimeout(400);

  const afterConvert = await page.evaluate(function () {
    return {
      search: location.search,
      hash: location.hash,
      href: location.href,
      q: typeof window.__srfIncomingQ === "string" ? window.__srfIncomingQ : ""
    };
  });
  check(spec.name + " strips the query string", afterConvert.search === "", afterConvert.search);
  if (spec.expectHash) {
    check(spec.name + " keeps converted state in the fragment", afterConvert.hash.indexOf(spec.expectHash) !== -1, afterConvert.hash);
  }
  if (spec.query && spec.query.indexOf("q=") !== -1) {
    check(spec.name + " captures typed q in memory", afterConvert.q.indexOf(MARKER) !== -1, afterConvert.q);
    check(spec.name + " does not put q in the fragment", afterConvert.hash.indexOf("q=") === -1, afterConvert.hash);
  }

  if (spec.select) await spec.select(page);
  await page.waitForTimeout(300);

  const afterSelect = await page.evaluate(function () {
    return { search: location.search, hash: location.hash, href: location.href };
  });
  check(spec.name + " after selection still has no query string", afterSelect.search === "", afterSelect.search);

  await page.reload({ waitUntil: "networkidle", timeout: 60000 });
  if (spec.ready) await page.waitForSelector(spec.ready, { timeout: 60000 });
  const afterReload = await page.evaluate(function () {
    return { search: location.search, hash: location.hash };
  });
  check(spec.name + " reload keeps the query string empty", afterReload.search === "", afterReload.search);

  const onPageRequests = requests.slice();
  const onPageCounts = onPageRequests.filter(function (req) { return isCountUrl(req.url); });
  const onPageBeacons = beacons.filter(isCountUrl);
  if (spec.noAnalytics) {
    const goat = onPageRequests.filter(function (req) {
      return isGoat(req.url) || req.url.indexOf("/shared/analytics.js") !== -1;
    });
    check(spec.name + " loads no analytics", goat.length === 0, JSON.stringify(goat.slice(0, 5)));
    check(spec.name + " sends no GoatCounter /count", onPageCounts.length === 0 && onPageBeacons.length === 0);
  } else {
    check(
      spec.name + " sends at least 1 GoatCounter /count",
      onPageCounts.length + onPageBeacons.length >= 1,
      "counts=" + onPageCounts.length + " beacons=" + onPageBeacons.length
    );
  }

  await page.evaluate(function () { location.assign("/about/"); });
  await page.waitForURL("**/about/**", { timeout: 60000 });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(300);

  const values = [MARKER, spec.selected].filter(Boolean);
  const leaks = [];
  const countSeen = [];
  requests.concat(beacons.map(function (url) { return { url: url }; })).forEach(function (req) {
    if (!isGoat(req.url) && req.url.indexOf("goatcounter") === -1 && req.url.indexOf("gc.zgo.at") === -1) return;
    if (isCountUrl(req.url)) {
      countSeen.push(req.url);
      const problems = inspectCountUrl(req.url);
      if (problems.length) leaks.push(req.url + " " + problems.join(","));
      values.forEach(function (v) {
        let parsed;
        try { parsed = new URL(req.url); } catch (err) { parsed = null; }
        if (!parsed) return;
        const p = parsed.searchParams.get("p") || "";
        const r = parsed.searchParams.get("r") || "";
        if (p.indexOf(v) !== -1 || r.indexOf(v) !== -1) leaks.push("selected " + v + " in " + req.url);
      });
    } else {
      values.forEach(function (v) {
        if (v && req.url.indexOf(v) !== -1) leaks.push(req.url);
      });
    }
    const referrer = (req.headers && (req.headers.referer || req.headers.referrer)) || "";
    if (values.some(function (v) { return v && referrer.indexOf(v) !== -1; })) {
      leaks.push("referrer " + referrer);
    }
  });
  check(spec.name + " analytics never carries query or selected values", leaks.length === 0, leaks.join(" | "));
  countSeen.forEach(function (url, i) {
    const problems = inspectCountUrl(url);
    check(spec.name + " /count " + i + " fields are sanitized", problems.length === 0, problems.join(",") + " " + url);
  });

  await page.close();
  await ctx.close();
}

async function testWrapTransport(browser, origin) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const requests = [];
  await page.route("**/*", async function (route) {
    const url = route.request().url();
    requests.push(url);
    if (isGoat(url)) return route.abort();
    try {
      const parsed = new URL(url);
      if (parsed.hostname !== HOST && parsed.hostname !== "127.0.0.1") return route.abort();
    } catch (err) {
      return route.abort();
    }
    return route.continue();
  });
  await page.goto(origin + "/about/", {
    waitUntil: "networkidle",
    timeout: 60000,
    referer: origin + "/"
  });
  await page.waitForFunction(function () {
    return window.goatcounter && typeof window.goatcounter.count === "function" &&
      navigator.sendBeacon !== undefined;
  }, { timeout: 15000 });
  await page.waitForTimeout(400);
  const before = requests.slice();
  const dirty = "https://" + COUNT_HOST + "/count?p=/about/?secret=1";
  await page.evaluate(function (url) {
    navigator.sendBeacon(url);
  }, dirty);
  await page.waitForTimeout(300);
  const afterDirty = requests.slice(before.length);
  const dirtyHit = afterDirty.filter(function (url) {
    return url.indexOf("secret=1") !== -1 || url.indexOf("p=/about/?secret") !== -1;
  });
  check(
    "wrapTransport blocks sendBeacon of a /count URL with p containing a query",
    dirtyHit.length === 0,
    JSON.stringify(dirtyHit)
  );

  await page.evaluate(function () {
    history.replaceState(null, "", location.pathname + "?secret=1");
    window.goatcounter.count();
  });
  await page.waitForTimeout(400);
  const afterPlant = requests.slice(before.length);
  const plantedCounts = afterPlant.filter(isCountUrl);
  const plantedOk = plantedCounts.filter(function (url) {
    const problems = inspectCountUrl(url);
    let parsed;
    try { parsed = new URL(url); } catch (err) { return false; }
    return problems.length === 0 && parsed.searchParams.get("p") === "/about/";
  });
  const plantedDirty = plantedCounts.filter(function (url) {
    return url.indexOf("secret=1") !== -1;
  });
  check(
    "count after a planted query still sends a bare path",
    plantedOk.length >= 1 && plantedDirty.length === 0,
    JSON.stringify(plantedCounts)
  );
  await page.close();
  await ctx.close();
}

async function testClaimsContradiction(browser, origin) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const requests = [];
  await page.route("**/*", async function (route) {
    const url = route.request().url();
    requests.push(url);
    try {
      const parsed = new URL(url);
      if (parsed.hostname !== HOST && parsed.hostname !== "127.0.0.1") return route.abort();
    } catch (err) {
      return route.abort();
    }
    return route.continue();
  });
  await page.goto(origin + "/about/", {
    waitUntil: "networkidle",
    timeout: 60000,
    referer: origin + "/"
  });
  const text = await page.evaluate(function () { return document.body.innerText; });
  const loadedAnalytics = requests.some(function (url) {
    return url.indexOf("/shared/analytics.js") !== -1 || url.indexOf("goatcounter") !== -1;
  });
  check("about page loads analytics", loadedAnalytics);
  const aboutCounts = requests.filter(isCountUrl);
  check("about page sends at least 1 GoatCounter /count", aboutCounts.length >= 1, JSON.stringify(aboutCounts.slice(0, 3)));
  aboutCounts.forEach(function (url, i) {
    const problems = inspectCountUrl(url);
    check("about /count " + i + " fields are sanitized", problems.length === 0, problems.join(",") + " " + url);
  });
  check("about page does not claim it collects no visitor data", text.indexOf("This page collects no visitor data.") === -1);
  await page.close();
  await ctx.close();
}

async function testPrefixExclusion(browser, origin) {
  const about = fs.readFileSync(path.join(ROOT, "about/index.html"), "utf8");
  const types = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript",
    ".mjs": "application/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".woff2": "font/woff2",
    ".txt": "text/plain; charset=utf-8",
    ".ico": "image/x-icon"
  };
  const server = http.createServer(function (req, res) {
    const raw = decodeURIComponent((req.url || "/").split("?")[0]);
    const fixtures = {
      "/eval/opencre-crosswalk-other/": about,
      "/eval/opencre-crosswalk-other/index.html": about,
      "/eval/claims-test/": about,
      "/eval/claims-test/index.html": about,
      "/eval/": about,
      "/eval/index.html": about
    };
    if (fixtures[raw]) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(fixtures[raw]);
    }
    let rel = raw.endsWith("/") ? raw + "index.html" : raw;
    const file = path.join(ROOT, rel);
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
  await new Promise(function (resolve) { server.listen(0, "127.0.0.1", resolve); });
  const port = server.address().port;
  const fixtureOrigin = "http://" + HOST + ":" + port;
  const paths = ["/eval/opencre-crosswalk-other/", "/eval/claims-test/", "/eval/"];
  for (let i = 0; i < paths.length; i += 1) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const hits = [];
    await page.route("**/*", async function (route) {
      const url = route.request().url();
      if (url.indexOf("/shared/analytics.js") !== -1) hits.push(url);
      if (isGoat(url)) {
        hits.push(url);
        return route.abort();
      }
      try {
        const parsed = new URL(url);
        if (parsed.hostname !== HOST && parsed.hostname !== "127.0.0.1") return route.abort();
      } catch (err) {
        return route.abort();
      }
      return route.continue();
    });
    await page.goto(fixtureOrigin + paths[i], { waitUntil: "networkidle", timeout: 45000 });
    check("prefix sibling " + paths[i] + " still loads analytics", hits.length > 0, JSON.stringify(hits));
    await page.close();
    await ctx.close();
  }
  server.close();
}

async function testLlmSearchStoresNoVisitorData(browser, origin) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.route("**/*", async function (route) {
    const url = route.request().url();
    try {
      const parsed = new URL(url);
      if (parsed.hostname !== HOST && parsed.hostname !== "127.0.0.1") {
        return route.abort();
      }
    } catch (_err) {
      return route.abort();
    }
    return route.continue();
  });
  await page.goto(origin + "/llm/test/", {
    waitUntil: "networkidle",
    timeout: 60000
  });
  await page.fill("#lt-q", MARKER);
  await page.click("#lt-form button[type=submit]");
  await page.waitForTimeout(300);
  const storage = await page.evaluate(function () {
    return {
      localStorageLength: window.localStorage.length,
      sessionStorageLength: window.sessionStorage.length,
      cookie: document.cookie
    };
  });
  check(
    "/llm/test search leaves localStorage empty",
    storage.localStorageLength === 0,
    String(storage.localStorageLength)
  );
  check(
    "/llm/test search leaves sessionStorage empty",
    storage.sessionStorageLength === 0,
    String(storage.sessionStorageLength)
  );
  check(
    "/llm/test search leaves document.cookie empty",
    storage.cookie === "",
    storage.cookie
  );
  await context.close();
}

async function testPersonaPrototypePollution(browser, origin) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.route("**/*", async function (route) {
    const url = route.request().url();
    try {
      const parsed = new URL(url);
      if (parsed.hostname !== HOST && parsed.hostname !== "127.0.0.1") {
        return route.abort();
      }
    } catch (_err) {
      return route.abort();
    }
    return route.continue();
  });
  await page.goto(
    origin + "/personas/#state=__proto__=polluted&constructor=polluted&filter=vendor",
    { waitUntil: "networkidle", timeout: 60000 }
  );
  await page.waitForSelector("#personas-grid, .persona-grid, [data-filter]", {
    timeout: 30000
  });
  const state = await page.evaluate(function () {
    const parsed = window.SrfUrlState && window.SrfUrlState.read();
    return {
      polluted: ({}).polluted,
      hasPrototypeKey: !!parsed && typeof parsed.has === "function" &&
        parsed.has("__proto__"),
      hasConstructorKey: !!parsed && typeof parsed.has === "function" &&
        parsed.has("constructor"),
      keys: parsed && typeof parsed.keys === "function"
        ? Array.from(parsed.keys())
        : null
    };
  });
  check(
    "/personas hostile fragment does not pollute object prototypes",
    state.polluted === undefined,
    JSON.stringify(state)
  );
  check(
    "/personas hostile fragment does not create a __proto__ state key",
    state.hasPrototypeKey === false && Array.isArray(state.keys) &&
      state.keys.indexOf("__proto__") === -1,
    JSON.stringify(state)
  );
  await context.close();
}

async function testOversizedSameDocumentHash(browser, origin) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.route("**/*", async function (route) {
    const url = route.request().url();
    try {
      const parsed = new URL(url);
      if (parsed.hostname !== HOST && parsed.hostname !== "127.0.0.1") {
        return route.abort();
      }
    } catch (_err) {
      return route.abort();
    }
    return route.continue();
  });
  await page.goto(origin + "/personas/", {
    waitUntil: "networkidle",
    timeout: 60000
  });
  await page.waitForSelector("[data-filter]", { timeout: 30000 });
  const result = await page.evaluate(async function () {
    await new Promise(function (resolve) {
      window.addEventListener("hashchange", resolve, { once: true });
      window.location.hash = "#state=filter=vendor&" + "x".repeat(10000);
    });
    const parsed = window.SrfUrlState && window.SrfUrlState.read();
    return {
      size: parsed && typeof parsed.size === "number" ? parsed.size : -1,
      length: window.location.hash.length
    };
  });
  check(
    "same-document oversized state fragment is rejected",
    result.size === 0 && result.length > 8192,
    JSON.stringify(result)
  );
  await context.close();
}

async function testLlmStorageMutation(browser, origin, overlays) {
  console.log("\n## LLM search storage mutation is detected");
  const original = fs.readFileSync(path.join(ROOT, "llm/test/index.html"), "utf8");
  const marker = "window.__srfIncomingQ = v;";
  const mutated = original.replace(
    marker,
    marker + '\n        window.localStorage.setItem("llm_q", v);'
  );
  check("S84 storage mutation fixture changed runTyped", mutated !== original);
  overlays["/llm/test/index.html"] = mutated;
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await page.goto(origin + "/llm/test/", {
      waitUntil: "networkidle",
      timeout: 60000
    });
    await page.fill("#lt-q", MARKER);
    await page.click("#lt-form button[type=submit]");
    await page.waitForTimeout(300);
    const stored = await page.evaluate(function () {
      return window.localStorage.getItem("llm_q");
    });
    check(
      "S84 storage mutation makes the empty-storage assertion fail",
      stored === MARKER,
      String(stored)
    );
  } finally {
    delete overlays["/llm/test/index.html"];
    await context.close();
  }
}

async function testPrototypeAllowlistMutation(browser, origin, overlays) {
  console.log("\n## Prototype-key allowlist mutation is detected");
  const original = fs.readFileSync(
    path.join(ROOT, "shared/url-state.js"),
    "utf8"
  );
  const marker = '"/personas/": ["filter", "section"],';
  const mutated = original.replace(
    marker,
    '"/personas/": ["filter", "section", "__proto__"],'
  );
  check(
    "S84 prototype mutation fixture adds __proto__ to PAGE_KEYS",
    mutated !== original
  );
  overlays["/shared/url-state.js"] = mutated;
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await page.goto(
      origin + "/personas/#state=__proto__=polluted&constructor=polluted&filter=vendor",
      { waitUntil: "networkidle", timeout: 60000 }
    );
    await page.waitForSelector("[data-filter]", { timeout: 30000 });
    const state = await page.evaluate(function () {
      const parsed = window.SrfUrlState && window.SrfUrlState.read();
      return {
        polluted: ({}).polluted,
        hasPrototypeKey: !!parsed && parsed.has("__proto__")
      };
    });
    check(
      "S84 prototype mutation makes the no-__proto__ assertion fail",
      state.hasPrototypeKey === true && state.polluted === undefined,
      JSON.stringify(state)
    );
  } finally {
    delete overlays["/shared/url-state.js"];
    await context.close();
  }
}

async function testOversizedHashMutation(browser, origin, overlays) {
  console.log("\n## Oversized-fragment mutation is detected");
  const original = fs.readFileSync(
    path.join(ROOT, "shared/url-state.js"),
    "utf8"
  );
  const marker = "if (String(raw).length > MAX_FRAGMENT) return out;";
  const mutated = original.replace(
    marker,
    "if (String(raw).length > MAX_FRAGMENT && present) return out;"
  );
  check(
    "S84 hash-limit mutation fixture restores the present-only check",
    mutated !== original
  );
  overlays["/shared/url-state.js"] = mutated;
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await page.goto(origin + "/personas/", {
      waitUntil: "networkidle",
      timeout: 60000
    });
    await page.waitForSelector("[data-filter]", { timeout: 30000 });
    const state = await page.evaluate(async function () {
      await new Promise(function (resolve) {
        window.addEventListener("hashchange", resolve, { once: true });
        window.location.hash = "#state=filter=vendor&" + "x".repeat(10000);
      });
      const parsed = window.SrfUrlState && window.SrfUrlState.read();
      return {
        size: parsed && typeof parsed.size === "number" ? parsed.size : -1
      };
    });
    check(
      "S84 hash-limit mutation makes the zero-state assertion fail",
      state.size > 0,
      JSON.stringify(state)
    );
  } finally {
    delete overlays["/shared/url-state.js"];
    await context.close();
  }
}

async function main() {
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
  const overlays = {};
  const server = await serve(overlays);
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
    for (let i = 0; i < PAGES.length; i += 1) {
      await runPage(browser, origin, PAGES[i]);
    }
    await testWrapTransport(browser, origin);
    await testClaimsContradiction(browser, origin);
    await testPrefixExclusion(browser, origin);
    await testLlmSearchStoresNoVisitorData(browser, origin);
    await testLlmStorageMutation(browser, origin, overlays);
    await testPersonaPrototypePollution(browser, origin);
    await testPrototypeAllowlistMutation(browser, origin, overlays);
    await testOversizedSameDocumentHash(browser, origin);
    await testOversizedHashMutation(browser, origin, overlays);
  } finally {
    await browser.close();
    server.close();
  }

  console.log("S84 browser tests passed=" + passed + " failed=" + failed);
  process.exit(failed ? 1 : 0);
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
