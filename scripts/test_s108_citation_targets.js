#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PAGE = "/agentic-ai-security/";
const ASSESS = "/assess/whitepaper-assessment/";
const EXPECT_CITES = 427;
const SCOPES = ["cited", "all", "org", "research"];

let failed = 0;
let passed = 0;

function check(name, cond, detail) {
  if (cond) {
    passed += 1;
    console.log("PASS " + name);
  } else {
    failed += 1;
    console.log("FAIL " + name + (detail ? " " + String(detail).slice(0, 1200) : ""));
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
    ".png": "application/octet-stream",
    ".woff2": "font/woff2",
    ".txt": "text/plain; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
    ".ico": "image/x-icon"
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

async function waitForInventory(page) {
  await page.waitForFunction(function () {
    var el = document.getElementById("inventory-status");
    var text = el && el.textContent ? el.textContent : "";
    return text && text.indexOf("Loading") === -1;
  }, { timeout: 60000 });
}

async function setScope(page, scope) {
  await page.evaluate(function (value) {
    var input = document.querySelector(
      'input[name="inventory-scope"][value="' + value + '"]'
    );
    if (!input) return;
    input.checked = true;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, scope);
  await waitForInventory(page);
}

async function setEvidence(page, evidence) {
  await page.evaluate(function (value) {
    var input = document.querySelector(
      'input[name="inventory-evidence"][value="' + value + '"]'
    );
    if (!input) return;
    input.checked = true;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, evidence);
  await waitForInventory(page);
}

function rowShownScript() {
  return function (id) {
    function isShown(el) {
      if (!el) return false;
      if (el.hidden) return false;
      var node = el;
      while (node && node !== document.documentElement) {
        if (node.hidden) return false;
        if (node.tagName === "DETAILS" && !node.open) return false;
        var cs = window.getComputedStyle(node);
        if (cs.display === "none" || cs.visibility === "hidden") return false;
        node = node.parentElement;
      }
      return el.getClientRects().length > 0;
    }
    var row = document.getElementById(id);
    var citedBox = document.getElementById("cited-sources");
    var sources = document.getElementById("sources");
    var fold = sources ? sources.closest("details") : null;
    var paperRows = [];
    if (citedBox) {
      paperRows = Array.prototype.slice.call(
        citedBox.querySelectorAll("tbody tr")
      ).filter(function (tr) {
        return !tr.hidden && isShown(tr);
      });
    }
    var nav =
      document.querySelector("site-nav .nav") ||
      document.querySelector(".nav") ||
      document.querySelector("site-nav");
    var navBottom = 0;
    if (nav) {
      var style = window.getComputedStyle(nav);
      if (style.position === "sticky" || style.position === "fixed") {
        navBottom = nav.getBoundingClientRect().bottom;
      }
    }
    var rect = row ? row.getBoundingClientRect() : null;
    var name = row ? row.getAttribute("aria-label") || "" : "";
    var describedBy = row ? row.getAttribute("aria-describedby") || "" : "";
    var note = citedBox ? citedBox.querySelector(".src-cite-note") : null;
    if (!note) note = document.getElementById("src-cite-note");
    var scopeInput = document.querySelector(
      'input[name="inventory-scope"]:checked'
    );
    var evidenceInput = document.querySelector(
      'input[name="inventory-evidence"]:checked'
    );
    var find = document.getElementById("inventory-find");
    var status = document.getElementById("inventory-status");
    var mount = document.getElementById("inventory-mount");
    return {
      shown: isShown(row),
      hidden: !!(row && row.hidden),
      foldOpen: !!(fold && fold.open),
      inCited: !!(citedBox && row && citedBox.contains(row)),
      citedBoxHidden: !!(citedBox && citedBox.hidden),
      visiblePaperRows: paperRows.length,
      visiblePaperId: paperRows[0] ? paperRows[0].id : "",
      highlighted: !!(row && row.classList.contains("src-cite-highlight")),
      tabIndex: row ? row.getAttribute("tabindex") : "",
      aria: name,
      describedBy: describedBy,
      active: document.activeElement ? document.activeElement.id : "",
      activeTag: document.activeElement ? document.activeElement.tagName : "",
      activeHref: document.activeElement && document.activeElement.getAttribute
        ? document.activeElement.getAttribute("href") || ""
        : "",
      activeClass: document.activeElement && document.activeElement.className
        ? String(document.activeElement.className)
        : "",
      noteId: note && !note.hidden ? note.id : "",
      noteText: note && !note.hidden ? note.textContent : "",
      belowNav: !!(rect && rect.top + 0.5 >= navBottom),
      rowTop: rect ? rect.top : null,
      navBottom: navBottom,
      hash: window.location.hash,
      search: window.location.search,
      scope: scopeInput ? scopeInput.value : "",
      evidence: evidenceInput ? evidenceInput.value : "",
      find: find ? find.value : "",
      status: status ? status.textContent : "",
      mountHidden: !!(mount && mount.hidden),
      mountRows: mount ? mount.querySelectorAll("tbody tr").length : 0
    };
  };
}

async function snapshotRow(page, id) {
  return page.evaluate(rowShownScript(), id);
}

async function clickCite(page, href) {
  await page.evaluate(function (target) {
    var link = document.querySelector('a.pa-cite[href="' + target + '"]');
    if (link) link.click();
  }, href);
  await page.waitForTimeout(50);
}

async function runEveryCitation(page) {
  const results = await page.evaluate(function (scopes) {
    function isShown(el) {
      if (!el) return false;
      if (el.hidden) return false;
      var node = el;
      while (node && node !== document.documentElement) {
        if (node.hidden) return false;
        if (node.tagName === "DETAILS" && !node.open) return false;
        var cs = window.getComputedStyle(node);
        if (cs.display === "none" || cs.visibility === "hidden") return false;
        node = node.parentElement;
      }
      return el.getClientRects().length > 0;
    }

    function setScope(scope) {
      var input = document.querySelector(
        'input[name="inventory-scope"][value="' + scope + '"]'
      );
      if (!input) return;
      input.checked = true;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }

    var links = Array.prototype.slice.call(document.querySelectorAll("a.pa-cite"));
    var hrefs = links.map(function (link) {
      return link.getAttribute("href") || "";
    });
    var failures = [];
    var i;
    var s;
    var openState;
    var sources = document.getElementById("sources");
    var fold = sources ? sources.closest("details") : null;
    var citedBox = document.getElementById("cited-sources");

    for (s = 0; s < scopes.length; s += 1) {
      setScope(scopes[s]);
      for (openState = 0; openState < 2; openState += 1) {
        var wantOpen = openState === 1;
        for (i = 0; i < hrefs.length; i += 1) {
          var href = hrefs[i];
          if (!href || href.charAt(0) !== "#") {
            failures.push({ href: href, reason: "not a fragment", scope: scopes[s] });
            continue;
          }
          if (fold) fold.open = wantOpen;
          var link = document.querySelector('a.pa-cite[href="' + href + '"]');
          if (!link) {
            failures.push({ href: href, reason: "missing link", scope: scopes[s] });
            continue;
          }
          link.click();
          var id = href.slice(1);
          var row = document.getElementById(id);
          if (!row) {
            failures.push({ href: href, reason: "missing row", scope: scopes[s] });
            continue;
          }
          if (!isShown(row)) {
            failures.push({
              href: href,
              reason: "row not shown",
              scope: scopes[s],
              startOpen: wantOpen,
              foldOpen: !!(fold && fold.open),
              hidden: !!row.hidden,
              citedHidden: !!(citedBox && citedBox.hidden)
            });
            continue;
          }
          if (fold && !fold.open) {
            failures.push({
              href: href,
              reason: "Source Documents closed",
              scope: scopes[s]
            });
            continue;
          }
          if (citedBox && citedBox.contains(row)) {
            var visible = Array.prototype.slice.call(
              citedBox.querySelectorAll("tbody tr")
            ).filter(function (tr) {
              return !tr.hidden;
            });
            if (visible.indexOf(row) === -1) {
              failures.push({
                href: href,
                reason: "cited row not in visible list",
                scope: scopes[s],
                visible: visible.length
              });
            } else if (scopes[s] === "cited") {
              if (visible.length !== 70) {
                failures.push({
                  href: href,
                  reason: "default view should keep all 70 paper rows",
                  scope: scopes[s],
                  visible: visible.length
                });
              }
              var noteCited = citedBox.querySelector(".src-cite-note");
              if (noteCited && !noteCited.hidden) {
                failures.push({
                  href: href,
                  reason: "default view should not show the reveal note",
                  scope: scopes[s]
                });
              }
            } else if (visible.length !== 1 || visible[0] !== row) {
              failures.push({
                href: href,
                reason: "expected only the cited row",
                scope: scopes[s],
                visible: visible.length
              });
            }
          }
        }
      }
    }
    return {
      linkCount: hrefs.length,
      unique: Array.from(new Set(hrefs)).length,
      failures: failures.slice(0, 12),
      failCount: failures.length
    };
  }, SCOPES);

  check(
    "S108 every citation reaches a visible row in each scope",
    results.linkCount === EXPECT_CITES && results.failCount === 0,
    JSON.stringify(results)
  );
  return results;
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

  const server = await serve();
  const origin = "http://127.0.0.1:" + server.address().port;
  const browser = await playwright.chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: "reduce"
    });
    const page = await context.newPage();
    const extraRequests = [];
    page.on("request", function (req) {
      extraRequests.push(req.url());
    });
    await page.route("**/*", async function (routeObj) {
      const url = routeObj.request().url();
      if (
        url.indexOf("127.0.0.1") !== -1 ||
        url.indexOf("localhost") !== -1 ||
        url.indexOf("data:") === 0
      ) {
        return routeObj.continue();
      }
      return routeObj.abort();
    });

    await page.goto(origin + PAGE, { waitUntil: "domcontentloaded", timeout: 60000 });
    await waitForInventory(page);

    const bulk = await runEveryCitation(page);
    check(
      "S108 citation count is 427",
      bulk.linkCount === EXPECT_CITES,
      String(bulk.linkCount)
    );

    await page.goto(origin + PAGE + "?scope=all", {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    await waitForInventory(page);
    const statusBefore = await page.evaluate(function () {
      return {
        status: document.getElementById("inventory-status").textContent,
        scope: document.querySelector('input[name="inventory-scope"]:checked').value,
        find: document.getElementById("inventory-find").value,
        mount: document.getElementById("inventory-mount").querySelectorAll("tbody tr").length
      };
    });
    await setEvidence(page, "tested");
    await page.fill("#inventory-find", "zzzz-not-a-paper");
    await page.waitForTimeout(50);
    const statusFiltered = await page.evaluate(function () {
      return {
        status: document.getElementById("inventory-status").textContent,
        evidence: document.querySelector('input[name="inventory-evidence"]:checked').value,
        find: document.getElementById("inventory-find").value,
        scope: document.querySelector('input[name="inventory-scope"]:checked').value
      };
    });
    await clickCite(page, "#src-CSA-IAM");
    await page.waitForTimeout(80);
    const afterCite = await snapshotRow(page, "src-CSA-IAM");
    check(
      "S108 citation click preserves selected scope and filters",
      afterCite.shown &&
        afterCite.scope === "all" &&
        afterCite.evidence === "tested" &&
        afterCite.find === "zzzz-not-a-paper" &&
        afterCite.status === statusFiltered.status &&
        afterCite.visiblePaperRows === 1,
      JSON.stringify({ statusBefore: statusBefore, filtered: statusFiltered, after: afterCite })
    );

    const directCases = [
      { name: "query scope all fragment", url: PAGE + "?scope=all#src-CSA-IAM" },
      { name: "state scope all section", url: PAGE + "#state=scope=all&section=src-CSA-IAM" },
      { name: "plain fragment", url: PAGE + "#src-CSA-IAM" }
    ];
    let directOk = true;
    const directDetail = [];
    for (let d = 0; d < directCases.length; d += 1) {
      await page.goto(origin + "/", {
        waitUntil: "domcontentloaded",
        timeout: 60000
      });
      await page.goto(origin + directCases[d].url, {
        waitUntil: "domcontentloaded",
        timeout: 60000
      });
      await waitForInventory(page);
      await page.waitForTimeout(120);
      const snap = await snapshotRow(page, "src-CSA-IAM");
      const isPlain = directCases[d].name === "plain fragment";
      const ok = isPlain
        ? snap.shown &&
          snap.foldOpen &&
          snap.visiblePaperRows === 70 &&
          !snap.noteText
        : snap.shown && snap.foldOpen && snap.visiblePaperRows === 1;
      if (!ok) directOk = false;
      directDetail.push({ name: directCases[d].name, snap: snap });
    }
    const otherViews = ["org", "research"];
    for (let v = 0; v < otherViews.length; v += 1) {
      await page.goto(origin + "/", {
        waitUntil: "domcontentloaded",
        timeout: 60000
      });
      await page.goto(origin + PAGE + "?scope=" + otherViews[v] + "#src-CSA-IAM", {
        waitUntil: "domcontentloaded",
        timeout: 60000
      });
      await waitForInventory(page);
      await page.waitForTimeout(120);
      const snap = await snapshotRow(page, "src-CSA-IAM");
      const ok =
        snap.shown &&
        snap.foldOpen &&
        snap.scope === otherViews[v] &&
        snap.visiblePaperRows === 1 &&
        snap.noteText.indexOf("cited source") !== -1;
      if (!ok) directOk = false;
      directDetail.push({ name: "scope " + otherViews[v], snap: snap });
    }
    check(
      "S108 direct citation link reveals row after inventory load",
      directOk,
      JSON.stringify(directDetail)
    );

    await page.goto(origin + PAGE + "?scope=all", {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    await waitForInventory(page);
    const startHash = await page.evaluate(function () { return location.hash; });
    await page.evaluate(function () {
      var link = document.querySelector('a.pa-cite[href="#src-CSA-IAM"]');
      if (link) link.focus();
    });
    await page.keyboard.press("Enter");
    await page.waitForTimeout(200);
    const focused = await page.evaluate(function () {
      var row = document.getElementById("src-CSA-IAM");
      var active = document.activeElement;
      return {
        activeId: active ? active.id : "",
        isRow: active === row,
        aria: row ? row.getAttribute("aria-label") || "" : "",
        shown: !!(row && !row.hidden && row.getClientRects().length),
        hash: location.hash
      };
    });
    await page.keyboard.press("Tab");
    const afterTab = await page.evaluate(function () {
      var row = document.getElementById("src-CSA-IAM");
      var active = document.activeElement;
      var title = row ? row.querySelector("td a") : null;
      return {
        isTitle: active === title,
        tag: active ? active.tagName : "",
        href: active && active.getAttribute ? active.getAttribute("href") : ""
      };
    });
    await page.goBack();
    await page.waitForTimeout(200);
    const afterBack = await page.evaluate(function (start) {
      var row = document.getElementById("src-CSA-IAM");
      return {
        hash: location.hash,
        start: start,
        activeId: document.activeElement ? document.activeElement.id : "",
        rowIsActive: document.activeElement === row
      };
    }, startHash);
    check(
      "S108 keyboard citation moves focus to the source and returns with Back",
      focused.isRow &&
        focused.aria.indexOf("[3]") !== -1 &&
        focused.aria.toLowerCase().indexOf("identity") !== -1 &&
        afterTab.isTitle &&
        afterBack.hash === startHash &&
        afterBack.rowIsActive === false,
      JSON.stringify({ focused: focused, afterTab: afterTab, afterBack: afterBack })
    );

    await page.goto(origin + PAGE + "?scope=all", {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    await waitForInventory(page);
    await page.evaluate(function () {
      var sources = document.getElementById("sources");
      var fold = sources && sources.closest("details");
      if (fold) fold.open = false;
    });
    await clickCite(page, "#src-UNPROMPTED1-RYCIAK");
    await page.waitForTimeout(80);
    const talk = await snapshotRow(page, "src-UNPROMPTED1-RYCIAK");
    check(
      "S108 talk citations still open Source Documents",
      talk.shown && talk.foldOpen && talk.inCited === false,
      JSON.stringify(talk)
    );

    await page.goto(origin + PAGE, {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    await waitForInventory(page);
    await clickCite(page, "#src-CSA-IAM");
    await page.waitForTimeout(200);
    const citedClick = await snapshotRow(page, "src-CSA-IAM");
    check(
      "S108 default view keeps all 70 paper rows with no note",
      citedClick.shown &&
        citedClick.foldOpen &&
        citedClick.highlighted &&
        citedClick.visiblePaperRows === 70 &&
        citedClick.scope === "cited" &&
        !citedClick.noteText &&
        !citedClick.noteId &&
        !citedClick.describedBy,
      JSON.stringify(citedClick)
    );

    await page.goto(origin + PAGE + "?scope=all", {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    await waitForInventory(page);
    await clickCite(page, "#src-CSA-IAM");
    await page.waitForTimeout(200);
    const described = await page.evaluate(function () {
      var row = document.getElementById("src-CSA-IAM");
      var note = document.getElementById("src-cite-note");
      return {
        noteId: note ? note.id : "",
        noteText: note && !note.hidden ? note.textContent : "",
        describedBy: row ? row.getAttribute("aria-describedby") || "" : "",
        noteInDom: !!note
      };
    });
    check(
      "S108 reveal note is tied to the cited row",
      described.noteId === "src-cite-note" &&
        described.describedBy === "src-cite-note" &&
        described.noteText.indexOf("cited source") !== -1,
      JSON.stringify(described)
    );

    await page.goto(origin + PAGE + "?scope=all", {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    await waitForInventory(page);
    const originHandle = await page.evaluate(function () {
      var link = document.querySelector('a.pa-cite[href="#src-CSA-IAM"]');
      if (link) {
        link.setAttribute("data-s108-origin", "1");
        link.click();
      }
      return !!(link);
    });
    await page.waitForTimeout(200);
    await page.goBack();
    await page.waitForTimeout(250);
    const backToOrigin = await page.evaluate(function () {
      var origin = document.querySelector("a.pa-cite[data-s108-origin]");
      var row = document.getElementById("src-CSA-IAM");
      var note = document.getElementById("src-cite-note");
      var citedBox = document.getElementById("cited-sources");
      var visiblePapers = 0;
      if (citedBox) {
        visiblePapers = Array.prototype.slice.call(
          citedBox.querySelectorAll("tbody tr")
        ).filter(function (tr) {
          return !tr.hidden;
        }).length;
      }
      return {
        marked: !!origin,
        originIsActive: document.activeElement === origin,
        activeHref: document.activeElement && document.activeElement.getAttribute
          ? document.activeElement.getAttribute("href") || ""
          : "",
        rowIsActive: document.activeElement === row,
        notePresent: !!(note && note.parentNode),
        describedBy: row ? row.getAttribute("aria-describedby") || "" : "",
        citedBoxHidden: !!(citedBox && citedBox.hidden),
        visiblePapers: visiblePapers,
        hash: location.hash,
        highlighted: !!(row && row.classList.contains("src-cite-highlight"))
      };
    });
    check(
      "S108 Back in all-papers view returns focus to the citation",
      originHandle &&
        backToOrigin.originIsActive &&
        backToOrigin.activeHref === "#src-CSA-IAM" &&
        backToOrigin.rowIsActive === false &&
        backToOrigin.notePresent === false &&
        backToOrigin.describedBy === "" &&
        backToOrigin.citedBoxHidden === true,
      JSON.stringify(backToOrigin)
    );

    await page.goto(origin + PAGE, {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    await waitForInventory(page);
    const privacyBefore = await page.evaluate(function () {
      return {
        local: window.localStorage.length,
        session: window.sessionStorage.length,
        cookie: document.cookie,
        href: location.href
      };
    });
    const reqMark = extraRequests.length;
    await clickCite(page, "#src-CSA-IAM");
    await page.waitForTimeout(150);
    const privacyAfter = await page.evaluate(function () {
      return {
        local: window.localStorage.length,
        session: window.sessionStorage.length,
        cookie: document.cookie
      };
    });
    const newReqs = extraRequests.slice(reqMark).filter(function (url) {
      return url.indexOf("127.0.0.1") === -1 && url.indexOf("localhost") === -1;
    });
    const extraSameOrigin = extraRequests.slice(reqMark).filter(function (url) {
      return url.indexOf("/data/") !== -1;
    });
    check(
      "S108 citation reveal stores nothing and sends no requests",
      privacyAfter.local === privacyBefore.local &&
        privacyAfter.session === privacyBefore.session &&
        privacyAfter.cookie === privacyBefore.cookie &&
        newReqs.length === 0 &&
        extraSameOrigin.length === 0,
      JSON.stringify({
        before: privacyBefore,
        after: privacyAfter,
        newReqs: newReqs.slice(0, 8),
        extraSameOrigin: extraSameOrigin.slice(0, 8)
      })
    );

    await page.goto(origin + PAGE + "?scope=all", {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    await waitForInventory(page);
    const s107All = await page.evaluate(function () {
      var sources = document.getElementById("sources");
      var fold = sources && sources.closest("details");
      var mount = document.getElementById("inventory-mount");
      var status = document.getElementById("inventory-status");
      return {
        open: !!(fold && fold.open),
        rows: mount ? mount.querySelectorAll("tbody tr").length : 0,
        status: status ? status.textContent : "",
        hash: location.hash
      };
    });
    check(
      "S107 ?scope=all opens Source Documents with the all-papers list",
      s107All.open && s107All.rows >= 553 && s107All.status.indexOf("553") !== -1,
      JSON.stringify(s107All)
    );

    await page.goto(origin + PAGE + "#state=scope=all", {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    await waitForInventory(page);
    const s107State = await page.evaluate(function () {
      var sources = document.getElementById("sources");
      var fold = sources && sources.closest("details");
      var mount = document.getElementById("inventory-mount");
      return {
        open: !!(fold && fold.open),
        rows: mount ? mount.querySelectorAll("tbody tr").length : 0,
        hash: location.hash
      };
    });
    check(
      "S107 #state=scope=all opens Source Documents with the all-papers list",
      s107State.open && s107State.rows >= 553,
      JSON.stringify(s107State)
    );

    const groupFrags = [
      { hash: "#sources", id: "sources" },
      { hash: "#scope-and-method", id: "scope-and-method" },
      { hash: "#terms", id: "terms" },
      { hash: "#claim", id: "claim" }
    ];
    for (let g = 0; g < groupFrags.length; g += 1) {
      await page.goto(origin + PAGE + groupFrags[g].hash, {
        waitUntil: "domcontentloaded",
        timeout: 60000
      });
      const opened = await page.evaluate(function (id) {
        var el = document.getElementById(id);
        var fold = el ? el.closest("details") : null;
        return !!(fold && fold.open);
      }, groupFrags[g].id);
      check(
        "S107 " + groupFrags[g].hash + " opens its group",
        opened,
        groupFrags[g].hash
      );
    }

    await page.goto(origin + "/", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.goto(origin + PAGE + "#agent-identity", {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    const topicClosed = await page.evaluate(function () {
      var folds = Array.prototype.slice.call(
        document.querySelectorAll("details.synth-fold")
      );
      return folds.map(function (d) { return d.open; });
    });
    check(
      "S107 topic anchors leave groups closed",
      topicClosed.every(function (open) { return open === false; }),
      JSON.stringify(topicClosed)
    );

    await page.goto(origin + PAGE + "#src-CSA-IAM", {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    await waitForInventory(page);
    const citeOpens = await snapshotRow(page, "src-CSA-IAM");
    check(
      "S107 citation rows open Source Documents",
      citeOpens.foldOpen && citeOpens.shown,
      JSON.stringify(citeOpens)
    );

    await page.goto(origin + PAGE + "?scope=all", {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    await waitForInventory(page);
    await clickCite(page, "#src-CSA-IAM");
    await page.waitForTimeout(250);
    const sticky = await snapshotRow(page, "src-CSA-IAM");
    check(
      "S108 cited row sits below the sticky navigation",
      sticky.shown && sticky.belowNav,
      JSON.stringify({
        rowTop: sticky.rowTop,
        navBottom: sticky.navBottom,
        belowNav: sticky.belowNav
      })
    );

    const phone = await browser.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce"
    });
    await phone.route("**/*", async function (routeObj) {
      const url = routeObj.request().url();
      if (url.indexOf("127.0.0.1") !== -1 || url.indexOf("data:") === 0) {
        return routeObj.continue();
      }
      return routeObj.abort();
    });
    await phone.goto(origin + PAGE + "?scope=all", {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    await waitForInventory(phone);
    await clickCite(phone, "#src-CSA-IAM");
    await phone.waitForTimeout(200);
    const phoneSnap = await snapshotRow(phone, "src-CSA-IAM");
    check(
      "S108 phone all-papers view shows only the cited row",
      phoneSnap.shown &&
        phoneSnap.visiblePaperRows === 1 &&
        phoneSnap.visiblePaperId === "src-CSA-IAM" &&
        phoneSnap.noteText.indexOf("cited source") !== -1,
      JSON.stringify(phoneSnap)
    );
    await phone.close();

    await page.goto(origin + ASSESS, {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    await waitForInventory(page);
    await setScope(page, "all");
    const assess = await page.evaluate(function () {
      return {
        cited: !!document.getElementById("cited-sources"),
        note: !!document.querySelector(".src-cite-note"),
        mount: document.querySelectorAll("#inventory-mount tbody tr").length,
        status: document.getElementById("inventory-status").textContent,
        errors: window.__s108err || ""
      };
    });
    check(
      "S108 whitepaper assessment still renders the all-papers list",
      assess.cited === false &&
        assess.note === false &&
        assess.mount >= 553 &&
        assess.status.toLowerCase().indexOf("all papers") !== -1,
      JSON.stringify(assess)
    );

    await context.close();
  } finally {
    await browser.close();
    server.close();
  }

  console.log("S108 browser tests passed=" + passed + " failed=" + failed);
  process.exit(failed ? 1 : 0);
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
