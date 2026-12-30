#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const HOST = "aisharedresponsibility.com";
const PAGE = path.join(ROOT, "llm/test/index.html");
const MARKER = "fictional";
const BOLD = "<b>" + MARKER + "</b>";

const FIXTURE = {
  concepts: [
    {
      id: "s74.fictional-obligation",
      label: BOLD + " obligation",
      type: "requirement",
      url: "javascript:void(0)"
    },
    {
      id: "s74.http-obligation",
      label: MARKER + " http",
      type: "requirement",
      url: "http://evil.example/x"
    },
    {
      id: "s74.protocol-relative",
      label: MARKER + " proto",
      type: "requirement",
      url: "//evil.example/x"
    },
    {
      id: "s74.https-ok",
      label: MARKER + " https",
      type: "requirement",
      url: "https://aisharedresponsibility.com/regulations/"
    },
    {
      id: "s74.path-ok",
      label: MARKER + " path",
      type: "requirement",
      url: "/regulations/"
    },
    {
      id: "s74.backslash-path",
      label: MARKER + " backslash path",
      type: "requirement",
      url: "/\\evil.example/phish"
    },
    {
      id: "s74.https-without-slashes",
      label: MARKER + " malformed https",
      type: "requirement",
      url: "https:evil"
    }
  ],
  definitions: [
    {
      id: "s74.fictional-obligation",
      term: BOLD + " obligation",
      definition: "A " + BOLD + " obligation used only in tests."
    }
  ]
};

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

function serve(html) {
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
    const raw = decodeURIComponent((req.url || "/").split("?")[0]);
    if (raw === "/export/framework.json") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(FIXTURE));
    }
    if (raw === "/llm/test/" || raw === "/llm/test/index.html") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(html);
    }
    let rel = raw.endsWith("/") ? raw + "index.html" : raw;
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
    server.listen(0, "127.0.0.1", function () { resolve(server); });
  });
}

function isUnsafeHref(href) {
  const s = String(href || "");
  return !(
    /^https:\/\//i.test(s) ||
    (s.charAt(0) === "/" && s.charAt(1) !== "/" && s.charAt(1) !== "\\")
  );
}

async function inspect(page) {
  return page.evaluate(function () {
    const bold = document.querySelectorAll("b, strong b").length;
    const hrefs = Array.from(document.querySelectorAll("a[href]")).map(function (a) {
      return a.getAttribute("href");
    });
    const links = Array.from(document.querySelectorAll("#lt-out a, #lt-out span")).map(function (el) {
      return { text: el.textContent || "", href: el.getAttribute("href") };
    });
    const bodyText = document.body ? document.body.textContent : "";
    const pre = document.querySelector("pre");
    return {
      bold: bold,
      hrefs: hrefs,
      links: links,
      hasFictionalText: bodyText.indexOf("fictional") !== -1,
      preText: pre ? pre.textContent : "",
      search: location.search,
      hash: location.hash
    };
  });
}

function unsafeHrefs(hrefs) {
  return hrefs.filter(isUnsafeHref);
}

function mutatedHtml(src) {
  const term = "term.textContent = r.ch.term;";
  const hrefGuard = "if (isSafeHref(url)) {";
  if (src.indexOf(term) === -1 || src.indexOf(hrefGuard) === -1) {
    throw new Error("safe-render sites are missing");
  }
  return src
    .replace(term, "term.innerHTML = r.ch.term;")
    .replace(hrefGuard, "if (true) {");
}

async function runMode(browser, origin, spec) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.route("**/*", async function (route) {
    const url = route.request().url();
    try {
      const parsed = new URL(url);
      if (parsed.hostname !== HOST && parsed.hostname !== "127.0.0.1") return route.abort();
    } catch (err) {
      return route.abort();
    }
    return route.continue();
  });
  await page.goto(origin + spec.path, { waitUntil: "networkidle", timeout: 45000 });
  if (spec.type) {
    await page.fill(
      "#lt-q",
      typeof spec.query === "string" ? spec.query : MARKER
    );
    await page.click("#lt-form button[type=submit]");
    await page.waitForTimeout(400);
  } else {
    await page.waitForTimeout(400);
  }
  const snap = await inspect(page);
  return { page: page, ctx: ctx, snap: snap };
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

  const src = fs.readFileSync(PAGE, "utf8");
  check("s74_llm_renders_obligation_as_text page script does not assign innerHTML", !/innerHTML\s*=/.test(src));

  const browser = await playwright.chromium.launch({
    executablePath: chrome,
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--host-resolver-rules=MAP " + HOST + " 127.0.0.1"
    ]
  });

  const live = await serve(src);
  const origin = "http://" + HOST + ":" + live.address().port;
  try {
    const normal = await runMode(browser, origin, { path: "/llm/test/", type: true });
    check(
      "s74_llm_renders_obligation_as_text normal mode keeps the query string empty",
      normal.snap.search === "",
      normal.snap.search
    );
    check(
      "s74_llm_renders_obligation_as_text normal mode shows the fixture text",
      normal.snap.hasFictionalText
    );
    check(
      "s74_llm_renders_obligation_as_text normal mode does not create a bold element",
      normal.snap.bold === 0,
      "bold=" + normal.snap.bold
    );
    const outputHrefs = normal.snap.links
      .map(function (link) { return link.href; })
      .filter(function (href) { return href !== null; });
    check(
      "s74_llm_renders_obligation_as_text normal mode does not give unsafe links an href",
      unsafeHrefs(outputHrefs).length === 0,
      JSON.stringify(unsafeHrefs(outputHrefs))
    );
    check(
      "s74_llm_renders_obligation_as_text normal mode keeps https and same-site hrefs",
      outputHrefs.indexOf("https://aisharedresponsibility.com/regulations/") !== -1 &&
        outputHrefs.indexOf("/regulations/") !== -1,
      JSON.stringify(outputHrefs)
    );
    ["fictional backslash path"].forEach(function (label) {
      const matches = normal.snap.links.filter(function (link) {
        return link.text === label;
      });
      check(
        "s74_llm_renders_obligation_as_text omits an href for " + label,
        matches.length === 1 && matches[0].href === null,
        JSON.stringify(matches)
      );
    });
    await normal.ctx.close();

    const malformed = await runMode(browser, origin, {
      path: "/llm/test/",
      type: true,
      query: "malformed"
    });
    const malformedLinks = malformed.snap.links.filter(function (link) {
      return link.text === "https:evil";
    });
    check(
      "s74_llm_renders_obligation_as_text omits an href for malformed https",
      malformedLinks.length === 1 && malformedLinks[0].href === null,
      JSON.stringify(malformedLinks)
    );
    await malformed.ctx.close();

    const json = await runMode(browser, origin, {
      path: "/llm/test/?q=" + encodeURIComponent(MARKER) + "&format=json",
      type: false
    });
    check(
      "s74_llm_renders_obligation_as_text JSON mode strips q from the query string",
      json.snap.search === "",
      json.snap.search
    );
    check(
      "s74_llm_renders_obligation_as_text JSON mode keeps format in the fragment",
      json.snap.hash.indexOf("format=json") !== -1,
      json.snap.hash
    );
    check(
      "s74_llm_renders_obligation_as_text JSON mode renders JSON as text in a pre element",
      json.snap.preText.indexOf(BOLD) !== -1 || json.snap.preText.indexOf(MARKER) !== -1
    );
    check(
      "s74_llm_renders_obligation_as_text JSON mode does not create a bold element",
      json.snap.bold === 0,
      "bold=" + json.snap.bold
    );
    check(
      "s74_llm_renders_obligation_as_text JSON mode does not give unsafe links an href",
      unsafeHrefs(json.snap.hrefs).length === 0,
      JSON.stringify(unsafeHrefs(json.snap.hrefs))
    );
    await json.ctx.close();

    const noMatch = await runMode(browser, origin, { path: "/llm/test/", type: true });
    await noMatch.page.fill("#lt-q", "zzznomatchzz");
    await noMatch.page.click("#lt-form button[type=submit]");
    await noMatch.page.waitForTimeout(300);
    const empty = await inspect(noMatch.page);
    const emptyBold = await noMatch.page.evaluate(function () {
      return document.querySelectorAll("#lt-out b").length;
    });
    check(
      "s74_llm_renders_obligation_as_text no-match message echoes the query as text",
      empty.hasFictionalText === false && empty.bold === 0 && emptyBold === 0
    );
    const echoed = await noMatch.page.evaluate(function () {
      const strong = document.querySelector("#lt-out strong");
      return strong ? strong.textContent : "";
    });
    check(
      "s74_llm_renders_obligation_as_text no-match echoes the visitor search",
      echoed === "zzznomatchzz",
      echoed
    );
    await noMatch.ctx.close();
  } finally {
    live.close();
  }

  const mutated = mutatedHtml(src);
  check("s74_llm_renders_obligation_as_text mutation restores an innerHTML assignment", /innerHTML\s*=/.test(mutated));
  const mutServer = await serve(mutated);
  const mutOrigin = "http://" + HOST + ":" + mutServer.address().port;
  try {
    const bad = await runMode(browser, mutOrigin, { path: "/llm/test/", type: true });
    const mutUnsafe = unsafeHrefs(bad.snap.hrefs);
    check(
      "s74_llm_renders_obligation_as_text mutation fails when innerHTML is restored",
      bad.snap.bold > 0 || mutUnsafe.length > 0,
      JSON.stringify({ bold: bad.snap.bold, hrefs: bad.snap.hrefs })
    );
    await bad.ctx.close();
  } finally {
    mutServer.close();
    await browser.close();
  }

  console.log("S74 llm render tests passed=" + passed + " failed=" + failed);
  process.exit(failed ? 1 : 0);
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
