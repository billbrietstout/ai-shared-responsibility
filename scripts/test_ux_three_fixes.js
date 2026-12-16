#!/usr/bin/env node
"use strict";
/**
 * Regression: home/framework 320px overflow, home ARIA roles, framework relation-table wrap.
 */
const fs = require("fs");
const http = require("http");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const HOME = path.join(ROOT, "index.html");
const FRAMEWORK = path.join(ROOT, "framework", "index.html");

function staticChecks() {
  let failed = 0;
  const home = fs.readFileSync(HOME, "utf8");
  const fw = fs.readFileSync(FRAMEWORK, "utf8");

  if (/role="listitem"/.test(home)) {
    console.error("FAIL index.html still has role=listitem on anchors");
    failed += 1;
  } else {
    console.log("ok   index.html has no role=listitem");
  }
  if (!/<ul class="layer-stack">/.test(home)) {
    console.error("FAIL index.html layer-stack should be a ul");
    failed += 1;
  } else {
    console.log("ok   index.html layer-stack is ul");
  }
  if (!/\.hero__primary\s*\{[^}]*max-width:\s*100%/.test(home)) {
    console.error("FAIL index.html .hero__primary missing max-width:100%");
    failed += 1;
  } else {
    console.log("ok   index.html .hero__primary max-width");
  }
  const wraps = (fw.match(/class="relation-table-wrap"/g) || []).length;
  if (wraps < 2) {
    console.error("FAIL framework/index.html needs relation-table-wrap around both tables");
    failed += 1;
  } else {
    console.log("ok   framework relation-table-wrap present (" + wraps + ")");
  }
  if (!/prefers-color-scheme:\s*dark\)[\s\S]*\.cascade-box--l1\s*\{\s*color:\s*#052e16/.test(fw)) {
    console.error("FAIL framework dark cascade-box contrast colors");
    failed += 1;
  } else {
    console.log("ok   framework dark cascade-box text colors");
  }
  const wrapAttrs = fw.match(
    /class="relation-table-wrap"[^>]*tabindex="0"[^>]*role="region"[^>]*aria-label="[^"]+"/g
  );
  if (!wrapAttrs || wrapAttrs.length !== 2) {
    console.error("FAIL framework relation-table-wrap keyboard region attrs (expected 2)");
    failed += 1;
  } else {
    console.log("ok   framework relation-table-wrap tabindex role region");
  }
  const labels = [...fw.matchAll(/class="relation-table-wrap"[^>]*aria-label="([^"]+)"/g)].map(
    (m) => m[1]
  );
  if (
    labels.length !== 2 ||
    labels[0] === labels[1] ||
    !labels.every((l) => /scrolls sideways/i.test(l))
  ) {
    console.error("FAIL framework relation-table-wrap distinct aria-labels");
    failed += 1;
  } else {
    console.log("ok   framework relation-table-wrap distinct aria-labels");
  }
  if (!/\.relation-table-wrap:focus-visible\s*\{[^}]*box-shadow:\s*var\(--focus-ring\)/.test(fw)) {
    console.error("FAIL framework .relation-table-wrap:focus-visible outline");
    failed += 1;
  } else {
    console.log("ok   framework relation-table-wrap :focus-visible style");
  }
  return failed;
}

const PUPPETEER = path.join(ROOT, "tools/relationship-map/tests/node_modules/puppeteer-core");
const CHROME = [
  process.env.CHROME_PATH,
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/local/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean).find((p) => fs.existsSync(p));

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript",
  ".css": "text/css",
};

function serve() {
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
      res.writeHead(200, {
        "Content-Type": types[path.extname(file)] || "application/octet-stream",
      });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

async function browserChecks() {
  if (!fs.existsSync(PUPPETEER) || !CHROME) {
    console.log("skip browser checks (puppeteer or Chrome unavailable)");
    return 0;
  }
  const puppeteer = require(PUPPETEER);
  const server = await serve();
  const port = server.address().port;
  const base = "http://127.0.0.1:" + port;
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  let failed = 0;
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 320, height: 812, deviceScaleFactor: 1 });
    for (const route of ["/", "/framework/"]) {
      await page.goto(base + route, { waitUntil: "networkidle0", timeout: 30000 });
      const m = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      if (m.scrollWidth > 320) {
        console.error(
          "FAIL " + route + " scrollWidth=" + m.scrollWidth + " at 320px viewport"
        );
        failed += 1;
      } else {
        console.log(
          "ok   " + route + " scrollWidth=" + m.scrollWidth + " at 320px"
        );
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  return failed;
}

async function main() {
  let failed = staticChecks();
  failed += await browserChecks();
  console.log(failed ? failed + " failed" : "all checks passed");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});