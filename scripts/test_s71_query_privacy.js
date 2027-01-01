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
    live: true,
    sharedInventoryScope: true
  },
  {
    name: "whitepaper-assessment",
    path: "/assess/whitepaper-assessment/",
    input: "#inventory-find",
    ready: "#inventory-status",
    live: true,
    sharedInventoryScope: true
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
    const rel = raw.endsWith("/") ? raw + "index.html" : raw;
    if (Object.prototype.hasOwnProperty.call(overlays, raw)) {
      res.writeHead(200, {
        "Content-Type": types[path.extname(rel)] || "application/javascript"
      });
      return res.end(overlays[raw]);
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

function isLocal(url, origin) {
  return url.startsWith(origin) || url.startsWith("data:") || url.startsWith("blob:");
}

async function instrumentHistory(page) {
  await page.evaluateOnNewDocument(function () {
    const calls = [];
    let ready = true;
    ["pushState", "replaceState"].forEach(function (method) {
      const original = window.history[method];
      if (typeof original !== "function") {
        ready = false;
        return;
      }
      try {
        window.history[method] = function (state, title, url) {
          calls.push({
            method: method,
            state: state,
            title: title,
            url: url == null ? null : String(url)
          });
          return original.apply(this, arguments);
        };
        if (window.history[method] === original) ready = false;
      } catch (_err) {
        ready = false;
      }
    });
    window.__s71HistoryCalls = calls;
    window.__s71HistoryHookReady = ready;
  });
}

async function inspectPrivacyState(page, historyStart) {
  const pageState = await page.evaluate(async function (start) {
    const result = {
      hookReady: window.__s71HistoryHookReady === true,
      historyCalls: Array.isArray(window.__s71HistoryCalls)
        ? window.__s71HistoryCalls.slice(start)
        : null,
      localStorage: null,
      sessionStorage: null,
      cookie: null,
      indexedDB: null,
      errors: []
    };
    function storageContents(storage) {
      const out = {};
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        out[key] = storage.getItem(key);
      }
      return out;
    }
    async function indexedDbContents() {
      if (!window.indexedDB || typeof window.indexedDB.databases !== "function") {
        return { supported: false, databases: [] };
      }
      const infos = await window.indexedDB.databases();
      const databases = [];
      for (const info of infos) {
        if (!info || typeof info.name !== "string") continue;
        const db = await new Promise(function (resolve, reject) {
          const request = window.indexedDB.open(info.name);
          request.onsuccess = function () { resolve(request.result); };
          request.onerror = function () {
            reject(request.error || new Error("IndexedDB open failed"));
          };
          request.onblocked = function () {
            reject(new Error("IndexedDB open was blocked"));
          };
        });
        const stores = [];
        try {
          for (const storeName of Array.from(db.objectStoreNames)) {
            const rows = await new Promise(function (resolve, reject) {
              const out = [];
              const tx = db.transaction(storeName, "readonly");
              const request = tx.objectStore(storeName).openCursor();
              request.onsuccess = function () {
                const cursor = request.result;
                if (!cursor) {
                  resolve(out);
                  return;
                }
                out.push({ key: cursor.key, value: cursor.value });
                cursor.continue();
              };
              request.onerror = function () {
                reject(request.error || new Error("IndexedDB cursor failed"));
              };
              tx.onerror = function () {
                reject(tx.error || new Error("IndexedDB transaction failed"));
              };
            });
            stores.push({ name: storeName, rows: rows });
          }
        } finally {
          db.close();
        }
        databases.push({ name: info.name, stores: stores });
      }
      return { supported: true, databases: databases };
    }
    try {
      result.localStorage = storageContents(window.localStorage);
    } catch (err) {
      result.errors.push("localStorage: " + String(err));
    }
    try {
      result.sessionStorage = storageContents(window.sessionStorage);
    } catch (err) {
      result.errors.push("sessionStorage: " + String(err));
    }
    try {
      result.cookie = document.cookie;
    } catch (err) {
      result.errors.push("cookie: " + String(err));
    }
    try {
      result.indexedDB = await indexedDbContents();
    } catch (err) {
      result.errors.push("IndexedDB: " + String(err));
    }
    return result;
  }, historyStart);
  let cookies = null;
  let cookieError = "";
  try {
    cookies = await page.cookies();
  } catch (err) {
    cookieError = String(err);
  }
  return { pageState: pageState, cookies: cookies, cookieError: cookieError };
}

function serialized(value) {
  try {
    return JSON.stringify(value);
  } catch (err) {
    return "serialization-error:" + String(err);
  }
}

function privacyChannelContains(privacy, kind) {
  const state = privacy.pageState;
  if (kind === "localStorage") return serialized(state.localStorage).includes(PHRASE);
  if (kind === "sessionStorage") return serialized(state.sessionStorage).includes(PHRASE);
  if (kind === "history") return serialized(state.historyCalls).includes(PHRASE);
  if (kind === "cookie") {
    return serialized({
      documentCookie: state.cookie,
      browserCookies: privacy.cookies
    }).includes(PHRASE);
  }
  if (kind === "indexedDB") return serialized(state.indexedDB).includes(PHRASE);
  return false;
}

async function plantAndInspect(page, spec, kind, historyStart) {
  await page.evaluate(async function (args) {
    const input = document.querySelector(args.selector);
    const text = input ? input.value : "";
    if (args.kind === "localStorage") {
      window.localStorage.setItem("last", text);
      return;
    }
    if (args.kind === "sessionStorage") {
      window.sessionStorage.setItem("last", text);
      return;
    }
    if (args.kind === "history") {
      window.history.pushState({ last: text }, "", window.location.href);
      return;
    }
    if (args.kind === "cookie") {
      document.cookie = "last=" + encodeURIComponent(text) + "; path=/; SameSite=Strict";
      return;
    }
    if (args.kind === "indexedDB") {
      await new Promise(function (resolve, reject) {
        const request = window.indexedDB.open("s71-privacy-fixture", 1);
        request.onupgradeneeded = function () {
          request.result.createObjectStore("search");
        };
        request.onerror = function () {
          reject(request.error || new Error("IndexedDB fixture open failed"));
        };
        request.onsuccess = function () {
          const db = request.result;
          const tx = db.transaction("search", "readwrite");
          tx.objectStore("search").put(text, "last");
          tx.oncomplete = function () {
            db.close();
            resolve();
          };
          tx.onerror = function () {
            db.close();
            reject(tx.error || new Error("IndexedDB fixture write failed"));
          };
        };
      });
      return;
    }
    throw new Error("unknown privacy fixture " + args.kind);
  }, { kind: kind, selector: spec.input });
  const privacy = await inspectPrivacyState(page, historyStart);
  await page.evaluate(async function (plantedKind) {
    if (plantedKind === "localStorage") window.localStorage.removeItem("last");
    if (plantedKind === "sessionStorage") window.sessionStorage.removeItem("last");
    if (plantedKind === "cookie") {
      document.cookie = "last=; Max-Age=0; path=/; SameSite=Strict";
    }
    if (plantedKind === "indexedDB") {
      await new Promise(function (resolve) {
        const request = window.indexedDB.deleteDatabase("s71-privacy-fixture");
        request.onsuccess = request.onerror = request.onblocked = resolve;
      });
    }
  }, kind);
  return privacy;
}

function sharedScriptMutation(kind, selector, databaseName) {
  const writers = {
    localStorage: 'window.localStorage.setItem("last", text);',
    sessionStorage: 'window.sessionStorage.setItem("last", text);',
    history: 'window.history.pushState({ last: text }, "", window.location.href);',
    cookie: 'document.cookie = "last=" + encodeURIComponent(text) + "; path=/; SameSite=Strict";',
    indexedDB: [
      'const request = window.indexedDB.open("s71-shared-privacy-fixture", 1);',
      'request.onupgradeneeded = function () { request.result.createObjectStore("search"); };',
      "request.onsuccess = function () {",
      "  const db = request.result;",
      '  const tx = db.transaction("search", "readwrite");',
      '  tx.objectStore("search").put(text, "last");',
      "  tx.oncomplete = function () { db.close(); window.__s71MutationComplete = true; };",
      "  tx.onerror = function () { db.close(); window.__s71MutationComplete = true; };",
      "};",
      "request.onerror = function () { window.__s71MutationComplete = true; };"
    ].join("\n")
  };
  const write = writers[kind];
  if (!write) throw new Error("unknown shared-script fixture " + kind);
  const inputSelector = JSON.stringify(selector || "#inventory-find");
  const databaseLiteral = JSON.stringify(
    databaseName || "s71-shared-privacy-fixture"
  );
  return [
    "(function () {",
    "  var input = document.querySelector(" + inputSelector + ");",
    "  if (!input) return;",
    "  window.__s71MutationReady = true;",
    "  var finished = false;",
    '  input.addEventListener("input", function () {',
    "    var text = input.value;",
    "    if (finished) return;",
    '    if (text !== "s71typedprivacycanary") return;',
    "    " + write.replace(
      '"s71-shared-privacy-fixture"',
      databaseLiteral
    ),
    ...(kind === "indexedDB"
      ? []
      : ["    window.__s71MutationComplete = true;"]),
    "    finished = true;",
    "  });",
    "})();"
  ].join("\n");
}

async function runSharedScriptMutation(browser, origin, overlays, kind) {
  const spec = PAGES[0];
  const source = fs.readFileSync(
    path.join(ROOT, "shared/inventory-scope.js"),
    "utf8"
  );
  overlays["/shared/inventory-scope.js"] =
    source + "\n" +
    sharedScriptMutation(
      kind,
      spec.input,
      "s71-shared-privacy-fixture"
    ) + "\n";
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  await instrumentHistory(page);
  await page.setRequestInterception(true);
  page.on("request", function (req) {
    if (isLocal(req.url(), origin)) req.continue();
    else req.abort().catch(function () {});
  });
  try {
    await page.goto(origin + spec.path, {
      waitUntil: "networkidle0",
      timeout: 60000
    });
    await waitReady(page, spec);
    await revealInput(page, spec);
    await page.waitForFunction(
      function () { return window.__s71MutationReady === true; },
      { timeout: 10000 }
    );
    const historyStart = await page.evaluate(function () {
      return window.__s71HistoryCalls.length;
    });
    await page.click(spec.input, { clickCount: 3 });
    await page.type(spec.input, PHRASE, { delay: 10 });
    await page.waitForFunction(
      function () { return window.__s71MutationComplete === true; },
      { timeout: 10000 }
    );
    const privacy = await inspectPrivacyState(page, historyStart);
    check(
      "shared/inventory-scope.js planted " + kind + " write is detected",
      privacyChannelContains(privacy, kind),
      serialized(privacy)
    );
    await page.evaluate(async function (plantedKind) {
      if (plantedKind === "localStorage") window.localStorage.removeItem("last");
      if (plantedKind === "sessionStorage") window.sessionStorage.removeItem("last");
      if (plantedKind === "cookie") {
        document.cookie = "last=; Max-Age=0; path=/; SameSite=Strict";
      }
      if (plantedKind === "indexedDB") {
        await new Promise(function (resolve) {
          const request = window.indexedDB.deleteDatabase(
            "s71-shared-privacy-fixture"
          );
          request.onsuccess = request.onerror = request.onblocked = resolve;
        });
      }
    }, kind);
  } finally {
    delete overlays["/shared/inventory-scope.js"];
    await page.close();
  }
}

async function runPageScriptMutation(browser, origin, overlays, spec, kind) {
  const pageFile = path.join(
    ROOT,
    spec.path.replace(/^\/|\/$/g, ""),
    "index.html"
  );
  const original = fs.readFileSync(pageFile, "utf8");
  const scriptPath = "/s71-fixture-mutation.js";
  const tag = '<script src="' + scriptPath + '"></script>';
  if (!original.includes("</body>")) {
    throw new Error(spec.name + " fixture page has no closing body tag");
  }
  overlays[scriptPath] = sharedScriptMutation(
    kind,
    spec.input,
    "s71-page-" + spec.name + "-fixture"
  );
  overlays[spec.path] = original.replace("</body>", tag + "\n</body>");
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  await instrumentHistory(page);
  await page.setRequestInterception(true);
  page.on("request", function (req) {
    if (isLocal(req.url(), origin)) req.continue();
    else req.abort().catch(function () {});
  });
  try {
    await page.goto(origin + spec.path, {
      waitUntil: "networkidle0",
      timeout: 60000
    });
    await waitReady(page, spec);
    await revealInput(page, spec);
    await page.waitForFunction(
      function () { return window.__s71MutationReady === true; },
      { timeout: 10000 }
    );
    const historyStart = await page.evaluate(function () {
      return window.__s71HistoryCalls.length;
    });
    await page.click(spec.input, { clickCount: 3 });
    await page.type(spec.input, PHRASE, { delay: 10 });
    await page.waitForFunction(
      function () { return window.__s71MutationComplete === true; },
      { timeout: 10000 }
    );
    const privacy = await inspectPrivacyState(page, historyStart);
    check(
      spec.name + " page mutation planting " + kind + " is detected",
      privacyChannelContains(privacy, kind),
      serialized(privacy)
    );
  } finally {
    delete overlays[scriptPath];
    delete overlays[spec.path];
    await page.close();
  }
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

async function revealInput(page, spec) {
  await page.evaluate(function (sel) {
    var el = document.querySelector(sel);
    while (el && el !== document.documentElement) {
      if (el.tagName === "DETAILS" && !el.open) el.open = true;
      el = el.parentElement;
    }
  }, spec.input);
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
  await instrumentHistory(page);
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
  await revealInput(page, spec);
  const historyStart = await page.evaluate(function () {
    return Array.isArray(window.__s71HistoryCalls)
      ? window.__s71HistoryCalls.length
      : -1;
  });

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
  const privacy = await inspectPrivacyState(page, historyStart);

  check(spec.name + " input accepted the phrase", after.value.indexOf(PHRASE) !== -1, after.value);
  check(spec.name + " results or status updated after typing", after.signature !== before.signature, before.signature + " => " + after.signature);
  check(spec.name + " location.search does not contain the phrase", after.search.indexOf(PHRASE) === -1, after.search);
  check(spec.name + " location.hash does not contain the phrase", after.hash.indexOf(PHRASE) === -1, after.hash);
  check(spec.name + " location.href does not contain the phrase", after.href.indexOf(PHRASE) === -1, after.href);
  check(
    spec.name + " history methods were instrumented",
    privacy.pageState.hookReady === true &&
      Array.isArray(privacy.pageState.historyCalls),
    serialized(privacy.pageState)
  );
  check(
    spec.name + " history arguments do not contain typed search text",
    !serialized(privacy.pageState.historyCalls).includes(PHRASE),
    serialized(privacy.pageState.historyCalls)
  );
  check(
    spec.name + " local and session storage were inspected",
    privacy.pageState.localStorage !== null &&
      privacy.pageState.sessionStorage !== null,
    serialized(privacy.pageState.errors)
  );
  check(
    spec.name + " local and session storage do not contain typed search text",
    !serialized({
      localStorage: privacy.pageState.localStorage,
      sessionStorage: privacy.pageState.sessionStorage
    }).includes(PHRASE),
    serialized(privacy.pageState)
  );
  check(
    spec.name + " cookie contents were inspected",
    privacy.pageState.cookie !== null &&
      privacy.cookies !== null &&
      privacy.cookieError === "",
    privacy.cookieError || serialized(privacy.pageState.errors)
  );
  check(
    spec.name + " cookies do not contain typed search text",
    !serialized({
      documentCookie: privacy.pageState.cookie,
      browserCookies: privacy.cookies
    }).includes(PHRASE),
    serialized(privacy.cookies)
  );
  check(
    spec.name + " IndexedDB contents were inspected",
    !!privacy.pageState.indexedDB &&
      privacy.pageState.indexedDB.supported === true,
    serialized(privacy.pageState.errors)
  );
  check(
    spec.name + " IndexedDB does not contain typed search text",
    !serialized(privacy.pageState.indexedDB).includes(PHRASE),
    serialized(privacy.pageState.indexedDB)
  );
  if (spec.sharedInventoryScope) {
    const loaded = await page.evaluate(function () {
      return performance.getEntriesByType("resource").some(function (entry) {
        try {
          return new URL(entry.name).pathname === "/shared/inventory-scope.js";
        } catch (_err) {
          return false;
        }
      });
    });
    check(
      spec.name + " executes shared inventory-scope.js under the privacy probes",
      loaded
    );
  }
  for (const kind of [
    "localStorage",
    "sessionStorage",
    "history",
    "cookie",
    "indexedDB"
  ]) {
    const planted = await plantAndInspect(page, spec, kind, historyStart);
    check(
      spec.name + " planted " + kind + " write is detected",
      privacyChannelContains(planted, kind),
      serialized(planted)
    );
  }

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

  const overlays = {};
  const server = await serve(overlays);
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
    for (const kind of [
      "localStorage",
      "sessionStorage",
      "history",
      "cookie",
      "indexedDB"
    ]) {
      await runSharedScriptMutation(browser, origin, overlays, kind);
    }
    for (const spec of PAGES) {
      for (const kind of [
        "localStorage",
        "sessionStorage",
        "history",
        "cookie",
        "indexedDB"
      ]) {
        await runPageScriptMutation(browser, origin, overlays, spec, kind);
      }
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
