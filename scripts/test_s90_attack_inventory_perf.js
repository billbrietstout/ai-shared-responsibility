#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const REPO_ROOT = path.resolve(__dirname, "..");
const PAGE_PATH = "/framework/attack-inventory/";
const INVENTORY = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, "data/attack-inventory.json"), "utf8")
);
const THREATS = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "data/threats.json"), "utf8"));
const MIME = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};

function loadPlaywright() {
  const modulePath = process.env.PLAYWRIGHT_CORE_PATH;
  if (!modulePath) throw new Error("PLAYWRIGHT_CORE_PATH is required");
  try {
    return require(modulePath);
  } catch (error) {
    throw new Error(`playwright-core is required at ${modulePath}: ${error.message}`);
  }
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter(Boolean);
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) throw new Error("Chrome is required; set CHROME_PATH");
  return found;
}

function createServer() {
  return http.createServer((req, res) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    } catch {
      res.writeHead(400).end("Bad request");
      return;
    }

    let filePath = path.resolve(REPO_ROOT, `.${pathname}`);
    if (filePath !== REPO_ROOT && !filePath.startsWith(`${REPO_ROOT}${path.sep}`)) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    try {
      if (fs.statSync(filePath).isDirectory()) filePath = path.join(filePath, "index.html");
      const body = fs.readFileSync(filePath);
      res.writeHead(200, {
        "Cache-Control": "no-store",
        "Content-Length": body.length,
        "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(body);
    } catch {
      res.writeHead(404).end("Not found");
    }
  });
}

async function waitForInventory(page) {
  await page.waitForFunction(
    () => document.querySelectorAll("#inv-body tr[id]").length > 0,
    null,
    { timeout: 15000 }
  );
}

async function visibleInventoryRows(page) {
  return page.locator("#inv-body tr[id]").count();
}

async function main() {
  const { chromium } = loadPlaywright();
  if (!chromium) throw new Error("playwright-core does not expose Chromium");
  const chromePath = findChrome();
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  const origin = `http://127.0.0.1:${address.port}`;
  const url = `${origin}${PAGE_PATH}`;
  let browser;

  try {
    browser = await chromium.launch({
      executablePath: chromePath,
      headless: true,
      args: ["--no-sandbox"],
    });
    const context = await browser.newContext({
      viewport: { width: 412, height: 915 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const pageErrors = [];
    const consoleErrors = [];
    const blockedExternal = [];
    const externalRequestUrls = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    await page.route("**/*", async (route) => {
      const requestUrl = new URL(route.request().url());
      if (requestUrl.origin === origin) return route.continue();
      blockedExternal.push(requestUrl.href);
      externalRequestUrls.push(requestUrl.href);
      return route.abort();
    });

    await page.goto(url, { waitUntil: "load" });
    await waitForInventory(page);
    const initialRows = await visibleInventoryRows(page);
    assert.equal(initialRows, INVENTORY.entries.length, "all active inventory rows render");
    const threatEntries = await page.locator(".threat-entry").count();
    assert.equal(threatEntries, THREATS.threats.length, "all static threat entries render");
    const deferred = await page.evaluate(() => ({
      enabled: document.documentElement.classList.contains("inventory-defer"),
      threat: getComputedStyle(document.querySelector(".threat-entry")).contentVisibility,
      row: getComputedStyle(document.querySelector("#inv-body tr[id]")).contentVisibility,
    }));
    assert.equal(deferred.enabled, true, "normal mobile page enables deferred rendering");
    assert.equal(deferred.threat, "auto", "offscreen threat entries defer rendering");
    assert.equal(deferred.row, "auto", "mobile inventory rows defer rendering");
    console.log("PASS normal mobile page enables deferred rendering");

    const directLinkIds = [
      "ailiteracy",
      "stopnoncompliance",
      "atk-indirect-prompt-injection",
      "atk-untrusted-media-decode-in-model-server",
      "threat-layer-l3",
      "catalogs",
    ];
    for (const width of [412, 1280]) {
      await page.setViewportSize({ width, height: 915 });
      for (const id of directLinkIds) {
        await page.goto(`${url}#${id}`, { waitUntil: "load" });
        await waitForInventory(page);
        const target = page.locator(`#${id}`);
        await target.waitFor({ state: "attached" });
        const state = await page.evaluate((targetId) => {
          const element = document.getElementById(targetId);
          return {
            top: element.getBoundingClientRect().top,
            deferred: document.documentElement.classList.contains("inventory-defer"),
            detailsOpen: Boolean(element.querySelector("details")?.open),
            focused: document.activeElement === element,
          };
        }, id);
        assert.equal(
          state.deferred,
          false,
          `${width}px direct link #${id} restores normal rendering`
        );
        assert.ok(
          state.top >= 80 && state.top <= 180,
          `${width}px direct link #${id} reaches its target`
        );
        if (id === "atk-untrusted-media-decode-in-model-server") {
          assert.equal(state.detailsOpen, true, "attack row link opens its evidence details");
          assert.equal(state.focused, true, "attack row link moves focus to the row");
        }
      }
    }
    console.log("PASS direct links at mobile and desktop widths; attack row details remain accessible");

    await page.goto(url, { waitUntil: "load" });
    await waitForInventory(page);
    await page.locator('a[href="#threat-ids"]').first().click();
    await page.waitForFunction(() => location.hash === "#threat-ids");
    const sectionState = await page.evaluate(() => ({
      top: document.getElementById("threat-ids").getBoundingClientRect().top,
      deferred: document.documentElement.classList.contains("inventory-defer"),
    }));
    assert.equal(sectionState.deferred, false, "section-link click restores normal rendering");
    assert.ok(sectionState.top >= 80 && sectionState.top <= 180, "section link reaches its target");
    await page.locator('a[href="#catalogs"]').first().click();
    await page.waitForFunction(() => location.hash === "#catalogs");
    await page.goBack();
    await page.waitForFunction(() => location.hash === "#threat-ids");
    const backState = await page.evaluate(() => ({
      top: document.getElementById("threat-ids").getBoundingClientRect().top,
      deferred: document.documentElement.classList.contains("inventory-defer"),
    }));
    assert.equal(backState.deferred, false, "Back keeps normal rendering");
    assert.ok(backState.top >= 80 && backState.top <= 180, "Back restores section position");
    await page.goForward();
    await page.waitForFunction(() => location.hash === "#catalogs");
    const forwardTop = await page.locator("#catalogs").evaluate((element) =>
      element.getBoundingClientRect().top
    );
    assert.ok(forwardTop >= 80 && forwardTop <= 180, "Forward restores section position");

    await page.goto(url, { waitUntil: "load" });
    await waitForInventory(page);
    await page.locator('a[href="#threat-ids"]').first().focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => location.hash === "#threat-ids");
    assert.equal(
      await page.locator("#threat-ids").evaluate((element) =>
        Math.round(element.getBoundingClientRect().top)
      ),
      120,
      "keyboard section link reaches the target with reduced motion"
    );
    console.log("PASS section links, keyboard focus, Back and Forward, and reduced motion");

    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto(url, { waitUntil: "load" });
    await waitForInventory(page);
    const allRows = await visibleInventoryRows(page);
    await page.locator("#f-text").fill("prompt injection");
    await page.waitForFunction(
      (previous) => {
        const count = document.querySelectorAll("#inv-body tr[id]").length;
        return count > 0 && count < previous;
      },
      allRows
    );
    await page.locator("#f-text").fill("");
    await page.locator("#f-scope").selectOption("agentic");
    await page.waitForFunction(
      (previous) => {
        const count = document.querySelectorAll("#inv-body tr[id]").length;
        return count > 0 && count < previous;
      },
      allRows
    );
    await page.locator("#f-scope").selectOption("");
    const topic = await page.locator("#f-topic option").evaluateAll((options) =>
      options.map((option) => option.value).find(Boolean)
    );
    assert.ok(topic, "topic options load");
    await page.locator("#f-topic").selectOption(topic);
    await page.waitForFunction(
      (previous) => {
        const count = document.querySelectorAll("#inv-body tr[id]").length;
        return count > 0 && count < previous;
      },
      allRows
    );
    await page.locator("#f-clear").click();
    await page.waitForFunction(
      (expected) => document.querySelectorAll("#inv-body tr[id]").length === expected,
      allRows
    );
    const details = page.locator("#inv-body tr[id] details").first();
    await details.locator("summary").click();
    assert.equal(await details.evaluate((element) => element.open), true);
    await details.locator("summary").click();
    assert.equal(await details.evaluate((element) => element.open), false);
    console.log("PASS search, Scope, Topic, Clear, and Evidence and crosswalk");

    for (const width of [320, 412, 1280]) {
      await page.setViewportSize({ width, height: 915 });
      await page.waitForTimeout(100);
      const layout = await page.evaluate(() => ({
        viewport: window.innerWidth,
        page: document.documentElement.scrollWidth,
        rows: document.querySelectorAll("#inv-body tr[id]").length,
      }));
      assert.ok(layout.rows > 0, `${width}px retains inventory rows`);
      assert.ok(layout.page <= layout.viewport + 1, `${width}px has no horizontal overflow`);
    }
    console.log("PASS mobile and desktop widths have no new horizontal overflow");

    await page.emulateMedia({ media: "print" });
    const printState = await page.evaluate(() => ({
      threat: getComputedStyle(document.querySelector(".threat-entry")).contentVisibility,
      row: getComputedStyle(document.querySelector("#inv-body tr[id]")).contentVisibility,
      rows: document.querySelectorAll("#inv-body tr[id]").length,
      threats: document.querySelectorAll(".threat-entry").length,
    }));
    assert.equal(printState.threat, "visible", "print does not defer threat entries");
    assert.equal(printState.row, "visible", "print does not defer inventory rows");
    assert.equal(printState.rows, INVENTORY.entries.length, "print retains all inventory rows");
    assert.equal(printState.threats, THREATS.threats.length, "print retains all threat entries");
    await page.emulateMedia({ media: "screen" });
    console.log("PASS print media keeps all entries and does not defer rendering");

    await page.goto(`${url}?q=prompt`, { waitUntil: "load" });
    await waitForInventory(page);
    const queryState = await page.evaluate(async () => ({
      search: location.search,
      hash: location.hash,
      input: document.getElementById("f-text").value,
      local: JSON.stringify(localStorage),
      session: JSON.stringify(sessionStorage),
      cookie: document.cookie,
      databases: await indexedDB.databases(),
    }));
    assert.equal(queryState.search, "", "incoming search is removed from the address");
    assert.equal(queryState.input, "prompt", "incoming search remains in the field");
    assert.equal(queryState.hash, "", "incoming search is not copied to a fragment");
    assert.equal(queryState.local, "{}", "search is not written to local storage");
    assert.equal(queryState.session, "{}", "search is not written to session storage");
    assert.equal(queryState.cookie, "", "search is not written to cookies");
    assert.equal(queryState.databases.length, 0, "search is not written to IndexedDB");
    const promptRows = await visibleInventoryRows(page);
    assert.ok(
      promptRows > 0 && promptRows < INVENTORY.entries.length,
      "incoming search filters the inventory"
    );
    await page.goto(`${url}?q=atk-untrusted-media-decode-in-model-server`, {
      waitUntil: "load",
    });
    await waitForInventory(page);
    assert.equal(
      await page.locator("#f-text").inputValue(),
      "atk-untrusted-media-decode-in-model-server",
      "single-attack incoming search fills the search field"
    );
    assert.equal(
      await visibleInventoryRows(page),
      1,
      "single-attack incoming search filters to one row"
    );
    await page.locator("#f-text").fill("s90-private-query-check");
    const typedState = await page.evaluate(async () => ({
      address: location.href,
      local: JSON.stringify(localStorage),
      session: JSON.stringify(sessionStorage),
      cookie: document.cookie,
      databases: await indexedDB.databases(),
    }));
    assert.ok(!typedState.address.includes("s90-private-query-check"));
    assert.equal(typedState.local, "{}");
    assert.equal(typedState.session, "{}");
    assert.equal(typedState.cookie, "");
    assert.equal(typedState.databases.length, 0);
    assert.ok(
      externalRequestUrls.every(
        (requestUrl) =>
          !requestUrl.includes("prompt") &&
          !requestUrl.includes("atk-untrusted-media-decode-in-model-server") &&
          !requestUrl.includes("s90-private-query-check")
      ),
      "search text is not sent in external requests"
    );
    console.log("PASS incoming searches, memory-only privacy, and blocked analytics requests");

    assert.deepEqual(pageErrors, [], `no page errors: ${pageErrors.join("; ")}`);
    assert.deepEqual(consoleErrors, [], `no console errors: ${consoleErrors.join("; ")}`);
    console.log(
      `PASS no page or console errors; intercepted ${blockedExternal.length} external request(s)`
    );

    const noScriptContext = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 412, height: 915 },
    });
    const noScriptPage = await noScriptContext.newPage();
    await noScriptPage.route("**/*", async (route) => {
      const requestUrl = new URL(route.request().url());
      if (requestUrl.origin === origin) return route.continue();
      return route.abort();
    });
    await noScriptPage.goto(url, { waitUntil: "load" });
    assert.equal(
      await noScriptPage.locator(".threat-entry").count(),
      THREATS.threats.length,
      "static threat entries and links remain available without JavaScript"
    );
    assert.ok(
      (await noScriptPage.locator(".threat-entry a[href]").count()) > 0,
      "static threat-entry links remain available without JavaScript"
    );
    await noScriptContext.close();
    console.log("PASS static threat entries and links remain available without JavaScript");
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((error) => {
  console.error(`FAIL ${error.stack || error}`);
  process.exitCode = 1;
});
