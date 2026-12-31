#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const ARTIFACT_DIR = process.env.S96_SCREENSHOT_DIR
  ? path.resolve(process.env.S96_SCREENSHOT_DIR)
  : path.join(os.tmpdir(), "s96-live-ux");

let failed = 0;
let passed = 0;

function check(name, cond, detail) {
  if (cond) {
    passed += 1;
    console.log("PASS " + name);
  } else {
    failed += 1;
    console.log("FAIL " + name + (detail ? " " + String(detail).slice(0, 900) : ""));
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
      res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
      res.end(data);
    });
  });
  return new Promise(function (resolve) {
    server.listen(0, "127.0.0.1", function () { resolve(server); });
  });
}

async function openPage(browser, origin, route, width, colorScheme) {
  const page = await browser.newPage();
  await page.setViewportSize({ width: width, height: 900 });
  await page.emulateMedia({ colorScheme: colorScheme || "light" });
  await page.addInitScript(function () {
    const style = document.createElement("style");
    style.textContent = "html::-webkit-scrollbar,body::-webkit-scrollbar{display:none} html{scrollbar-width:none}";
    document.documentElement.appendChild(style);
  });
  await page.route("**/*", async function (routeObj) {
    const url = routeObj.request().url();
    if (url.indexOf("127.0.0.1") !== -1 || url.indexOf("localhost") !== -1 || url.indexOf("data:") === 0) {
      return routeObj.continue();
    }
    return routeObj.abort();
  });
  await page.goto(origin + route, { waitUntil: "domcontentloaded", timeout: 60000 });
  return page;
}

async function pageMetrics(page) {
  return page.evaluate(function () {
    const doc = document.documentElement;
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      innerWidth: window.innerWidth
    };
  });
}

function noOverflow(metrics, width, label) {
  check(
    label + " page width equals window (" + width + "px)",
    metrics.scrollWidth <= width + 1 && metrics.innerWidth === width,
    JSON.stringify(metrics)
  );
}

async function shoot(page, filename) {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(ARTIFACT_DIR, filename), fullPage: false });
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
    for (const width of [320, 390]) {
      const howTo = await openPage(browser, origin, "/healthcare/how-to/", width, "light");
      await howTo.waitForSelector(".decision-table", { timeout: 15000 });
      noOverflow(await pageMetrics(howTo), width, "/healthcare/how-to/ " + width + " light");

      const tables = await howTo.evaluate(function () {
        const cards = Array.from(document.querySelectorAll(".step-card .decision-table"));
        return cards.map(function (table) {
          const scroller = table.closest(".step-table-scroll");
          const card = table.closest(".step-card");
          const last = table.querySelector("tbody tr:last-child td:last-child") || table.querySelector("th:last-child");
          const t = table.getBoundingClientRect();
          const s = scroller ? scroller.getBoundingClientRect() : null;
          const c = card ? card.getBoundingClientRect() : null;
          const cell = last ? last.getBoundingClientRect() : null;
          const canScroll = scroller ? scroller.scrollWidth > scroller.clientWidth + 1 : false;
          if (scroller && canScroll) scroller.scrollLeft = scroller.scrollWidth;
          const cellAfter = last ? last.getBoundingClientRect() : null;
          const sAfter = scroller ? scroller.getBoundingClientRect() : null;
          return {
            caption: (table.querySelector("caption") || {}).textContent || "",
            hasScroller: !!scroller,
            tabIndex: scroller ? scroller.tabIndex : null,
            role: scroller ? scroller.getAttribute("role") : null,
            name: scroller ? (scroller.getAttribute("aria-label") || scroller.getAttribute("aria-labelledby") || "") : "",
            overflowHiddenClips: !!(card && last && cell && c && cell.right > c.right + 2 && (!scroller || scroller.scrollWidth <= scroller.clientWidth + 1)),
            lastCellInScroller: !!(sAfter && cellAfter && cellAfter.right <= sAfter.right + 2),
            scrollerWiderThanCard: !!(s && c && s.width <= c.width + 1),
            tableWidth: t.width,
            cardWidth: c ? c.width : 0
          };
        });
      });
      check(
        "/healthcare/how-to/ " + width + " has four step-card tables",
        tables.length === 4,
        String(tables.length)
      );
      tables.forEach(function (row, i) {
        check(
          "/healthcare/how-to/ " + width + " table " + (i + 1) + " has a labeled scroll box",
          row.hasScroller && row.tabIndex === 0 && row.role === "region" && String(row.name).length > 0,
          JSON.stringify(row)
        );
        check(
          "/healthcare/how-to/ " + width + " table " + (i + 1) + " is not clipped by the card",
          !row.overflowHiddenClips && row.lastCellInScroller,
          JSON.stringify(row)
        );
      });

      const code = await howTo.evaluate(function () {
        const el = document.querySelector(".code-block");
        if (!el) return null;
        return {
          tabIndex: el.tabIndex,
          role: el.getAttribute("role"),
          name: el.getAttribute("aria-label") || "",
          overflowX: getComputedStyle(el).overflowX
        };
      });
      check(
        "/healthcare/how-to/ " + width + " code block is keyboard reachable",
        code && code.tabIndex === 0 && code.role === "region" && code.name.length > 0,
        JSON.stringify(code)
      );
      await howTo.locator(".code-block").focus();
      const codeFocused = await howTo.evaluate(function () {
        return document.activeElement && document.activeElement.classList.contains("code-block");
      });
      check("/healthcare/how-to/ " + width + " code block accepts focus", codeFocused);

      if (width === 390 || width === 320) {
        await shoot(howTo, "healthcare-how-to-table_" + width + "_light.png");
      }
      await howTo.close();

      const howToDark = await openPage(browser, origin, "/healthcare/how-to/", width, "dark");
      await howToDark.waitForSelector(".code-block", { timeout: 15000 });
      const codeTab = await howToDark.locator(".code-block").getAttribute("tabindex");
      check("/healthcare/how-to/ " + width + " dark code block tabindex", codeTab === "0");
      await howToDark.close();

      const howToPhone = await openPage(browser, origin, "/healthcare/how-to/", width, "light");
      await howToPhone.waitForSelector(".decision-table", { timeout: 15000 });
      const phoneTables = await howToPhone.evaluate(function () {
        return Array.from(document.querySelectorAll(".decision-table")).map(function (table) {
          const card = table.closest(".step-card") || table.closest(".step-table-scroll") || table.parentElement;
          const row = table.querySelector("tbody tr");
          const last = table.querySelector("tbody tr:last-child td:last-child");
          const cap = table.querySelector("caption");
          const hint = table.querySelector(".s70-scroll-hint");
          const stacked = !!(row && getComputedStyle(row).display === "block");
          const hintVisible = !!(hint && getComputedStyle(hint).display !== "none" && !hint.hidden);
          const lastBox = last ? last.getBoundingClientRect() : null;
          const host = card ? card.getBoundingClientRect() : null;
          const capBox = cap ? cap.getBoundingClientRect() : null;
          const tableBox = table.getBoundingClientRect();
          const overflowCells = Array.from(table.querySelectorAll("tbody td")).filter(function (td) {
            return td.scrollWidth > td.clientWidth + 1;
          }).map(function (td) {
            return (td.getAttribute("data-label") || "") + ":" + td.scrollWidth + ">" + td.clientWidth;
          });
          const cellsOutside = Array.from(table.querySelectorAll("tbody td")).filter(function (td) {
            if (!host) return false;
            const b = td.getBoundingClientRect();
            return b.right > host.right + 2 || b.left < host.left - 2;
          }).length;
          const capWidth = capBox ? capBox.width : 0;
          const tableWidth = tableBox.width;
          const capNearTable = !stacked || !cap || tableWidth < 8
            ? true
            : capWidth >= tableWidth * 0.85 && Math.abs(capWidth - tableWidth) <= 40;
          return {
            stacked: stacked,
            hintVisible: hintVisible,
            lastInside: !!(lastBox && host && lastBox.right <= host.right + 2),
            capInside: !!(capBox && host && capBox.right <= host.right + 2),
            overflowCells: overflowCells,
            cellsOutside: cellsOutside,
            capWidth: Math.round(capWidth),
            tableWidth: Math.round(tableWidth),
            capNearTable: capNearTable
          };
        });
      });
      phoneTables.forEach(function (row, i) {
        check(
          "/healthcare/how-to/ " + width + " table " + (i + 1) + " is stacked or has a visible scroll hint",
          row.stacked || row.hintVisible,
          JSON.stringify(row)
        );
        check(
          "/healthcare/how-to/ " + width + " table " + (i + 1) + " and caption stay in view",
          row.lastInside && row.capInside && row.cellsOutside === 0,
          JSON.stringify(row)
        );
        check(
          "/healthcare/how-to/ " + width + " table " + (i + 1) + " stacked cells fit their boxes",
          row.overflowCells.length === 0,
          JSON.stringify(row.overflowCells)
        );
        check(
          "/healthcare/how-to/ " + width + " table " + (i + 1) + " stacked caption spans the table",
          row.capNearTable,
          JSON.stringify({ capWidth: row.capWidth, tableWidth: row.tableWidth })
        );
      });
      await howToPhone.close();
    }

    for (const width of [481, 560, 640, 641, 768, 960]) {
      const howToMid = await openPage(browser, origin, "/healthcare/how-to/", width, "light");
      await howToMid.waitForSelector(".decision-table", { timeout: 15000 });
      noOverflow(await pageMetrics(howToMid), width, "/healthcare/how-to/ " + width + " light");
      const midTables = await howToMid.evaluate(function () {
        return Array.from(document.querySelectorAll(".decision-table")).map(function (table) {
          const hostEl = table.closest(".step-card") || table.closest(".step-table-scroll") || table.parentElement;
          const host = hostEl ? hostEl.getBoundingClientRect() : null;
          const cap = table.querySelector("caption");
          const capBox = cap ? cap.getBoundingClientRect() : null;
          const row = table.querySelector("tbody tr");
          const stacked = !!(row && getComputedStyle(row).display === "block");
          const overflowCells = Array.from(table.querySelectorAll("tbody td")).filter(function (td) {
            return td.scrollWidth > td.clientWidth + 1;
          }).map(function (td) {
            return (td.getAttribute("data-label") || "") + ":" + td.scrollWidth + ">" + td.clientWidth;
          });
          const cutOff = Array.from(table.querySelectorAll("tbody td")).concat(cap ? [cap] : []).some(function (el) {
            if (!host) return false;
            const b = el.getBoundingClientRect();
            return b.right > host.right + 2 || b.left < host.left - 2;
          });
          const tableCut = !!(host && (table.getBoundingClientRect().right > host.right + 2));
          return {
            stacked: stacked,
            overflowCells: overflowCells,
            cutOff: cutOff || tableCut,
            capInside: !!(capBox && host && capBox.right <= host.right + 2),
            tableFits: table.scrollWidth <= table.clientWidth + 1,
            capWidth: capBox ? Math.round(capBox.width) : 0,
            tableWidth: Math.round(table.getBoundingClientRect().width)
          };
        });
      });
      midTables.forEach(function (row, i) {
        if (width <= 640) {
          check(
            "/healthcare/how-to/ " + width + " table " + (i + 1) + " stacks through 640px",
            row.stacked,
            JSON.stringify(row)
          );
        }
        check(
          "/healthcare/how-to/ " + width + " table " + (i + 1) + " and caption are not cut off",
          !row.cutOff && row.capInside && row.tableFits && row.overflowCells.length === 0,
          JSON.stringify(row)
        );
      });
      if (width === 481 || width === 640) {
        await shoot(howToMid, "healthcare-how-to-table_" + width + "_light.png");
      }
      await howToMid.close();
    }

    {
      const howToWide = await openPage(browser, origin, "/healthcare/how-to/", 1280, "light");
      await howToWide.waitForSelector(".decision-table", { timeout: 15000 });
      noOverflow(await pageMetrics(howToWide), 1280, "/healthcare/how-to/ 1280 light");
      const wideTables = await howToWide.evaluate(function () {
        return Array.from(document.querySelectorAll(".decision-table")).map(function (table) {
          const scroller = table.closest(".step-table-scroll") || table;
          const cap = table.querySelector("caption");
          const last = table.querySelector("tbody tr:last-child td:last-child");
          const host = (table.closest(".step-card") || scroller).getBoundingClientRect();
          const capBox = cap ? cap.getBoundingClientRect() : null;
          const lastBox = last ? last.getBoundingClientRect() : null;
          return {
            tableFits: table.scrollWidth <= table.clientWidth + 1,
            scrollerFits: scroller.scrollWidth <= scroller.clientWidth + 1,
            capFits: !!(cap && cap.scrollWidth <= cap.clientWidth + 1),
            capInside: !!(capBox && capBox.right <= host.right + 2),
            lastInside: !!(lastBox && lastBox.right <= host.right + 2),
            caption: ((cap && cap.textContent) || "").trim().slice(0, 80)
          };
        });
      });
      check("/healthcare/how-to/ 1280 has five tables", wideTables.length === 5, String(wideTables.length));
      wideTables.forEach(function (row, i) {
        check(
          "/healthcare/how-to/ 1280 table " + (i + 1) + " and caption fit without sideways scroll",
          row.tableFits && row.scrollerFits && row.capFits && row.capInside && row.lastInside,
          JSON.stringify(row)
        );
      });
      await shoot(howToWide, "healthcare-how-to-table_1280_light.png");
      await howToWide.close();
    }

    for (const width of [320, 390]) {
      const llm = await openPage(browser, origin, "/llm/test/", width, "light");
      await llm.waitForSelector("#lt-form", { timeout: 15000 });
      await llm.fill("#lt-q", "prompt injection");
      await llm.click('#lt-form button[type="submit"]');
      await llm.waitForTimeout(800);
      await llm.evaluate(function () {
        const out = document.getElementById("lt-out");
        const card = document.createElement("div");
        card.className = "lt-result";
        const a = document.createElement("a");
        a.className = "lt-result__link";
        a.href = "https://example.com/" + Array(80).join("very-long-path-segment/");
        a.textContent = a.href;
        a.rel = "noopener noreferrer";
        card.appendChild(a);
        out.appendChild(card);
      });
      noOverflow(await pageMetrics(llm), width, "/llm/test/ after long-link search " + width);
      const linkLayout = await llm.evaluate(function () {
        const links = Array.from(document.querySelectorAll(".lt-result__link"));
        const vw = window.innerWidth;
        return links.map(function (el) {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return {
            right: r.right,
            wrap: cs.overflowWrap,
            href: el.getAttribute("href") || "",
            rel: el.getAttribute("rel") || ""
          };
        }).concat([{ vw: vw }]);
      });
      const longLinks = linkLayout.filter(function (row) { return row.href && row.href.length > 40; });
      check(
        "/llm/test/ " + width + " long result links stay inside the window",
        longLinks.length > 0 && longLinks.every(function (row) { return row.right <= width + 1; }),
        JSON.stringify(longLinks.slice(0, 3))
      );
      const btn = await llm.evaluate(function () {
        const b = document.querySelector('#lt-form button[type="submit"]');
        const r = b.getBoundingClientRect();
        return { height: r.height, width: r.width };
      });
      check("/llm/test/ " + width + " Test button is at least 44px tall", btn.height >= 44, JSON.stringify(btn));
      const scores = await llm.evaluate(function () {
        return Array.from(document.querySelectorAll(".lt-result__score")).map(function (el) {
          const cs = getComputedStyle(el);
          const text = el.textContent || "";
          return {
            text: text,
            wrap: cs.overflowWrap,
            whiteSpace: cs.whiteSpace,
            rects: el.getClientRects().length,
            hasScoreWord: /\bscore\b/i.test(text)
          };
        });
      });
      check(
        "/llm/test/ " + width + " score labels stay whole",
        scores.length > 0 && scores.every(function (s) {
          return s.whiteSpace === "nowrap" && s.wrap !== "anywhere" && s.rects === 1 && (s.hasScoreWord || !/sco/i.test(s.text));
        }),
        JSON.stringify(scores)
      );
      if (width === 320) await shoot(llm, "llm-longlink_320_light.png");
      await llm.close();
    }

    for (const width of [320, 390]) {
      const controls = await openPage(browser, origin, "/healthcare/controls/", width, "light");
      await controls.waitForSelector(".control-card", { timeout: 20000 });
      noOverflow(await pageMetrics(controls), width, "/healthcare/controls/ " + width);
      const cards = await controls.evaluate(function () {
        function linesFor(el) {
          const cs = getComputedStyle(el);
          const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
          return Math.round(el.getBoundingClientRect().height / lh);
        }
        return Array.from(document.querySelectorAll(".control-card")).slice(0, 12).map(function (card) {
          const badges = card.querySelector(".control-card__badges");
          const title = card.querySelector(".control-card__title");
          const details = card.querySelector(".card-expand");
          const permalink = card.querySelector(".control-card__permalink");
          const id = card.querySelector(".control-card__id");
          const br = badges.getBoundingClientRect();
          const tr = title.getBoundingClientRect();
          const dr = details.getBoundingClientRect();
          const pr = permalink.getBoundingClientRect();
          const ir = id.getBoundingClientRect();
          const sameRowBadgesTitle = Math.abs(br.top - tr.top) < 8 && br.right < tr.left + 4;
          const detailsBeside = dr.left > tr.right - 8 && Math.abs(dr.top - tr.top) < 24;
          return {
            titleLines: linesFor(title),
            title: title.textContent,
            badgesOwnRow: br.bottom <= tr.top + 2 || br.width >= card.getBoundingClientRect().width * 0.8,
            detailsOwnRow: dr.top >= tr.bottom - 2 || dr.width >= card.getBoundingClientRect().width * 0.8,
            squeezed: sameRowBadgesTitle && detailsBeside,
            hashWraps: pr.top > ir.top + ir.height * 0.6,
            detailsHeight: dr.height
          };
        });
      });
      const worstLines = Math.max.apply(null, cards.map(function (c) { return c.titleLines; }));
      check(
        "/healthcare/controls/ " + width + " badges and Details sit on their own rows",
        cards.every(function (c) { return c.badgesOwnRow && c.detailsOwnRow && !c.squeezed; }),
        JSON.stringify(cards.slice(0, 3))
      );
      if (width === 390) {
        check("/healthcare/controls/ 390 titles are 3 lines or fewer", worstLines <= 3, "worst=" + worstLines);
      }
      check(
        "/healthcare/controls/ " + width + " # button does not wrap under its ID",
        cards.every(function (c) { return !c.hashWraps; }),
        JSON.stringify(cards.filter(function (c) { return c.hashWraps; }).slice(0, 2))
      );
      check(
        "/healthcare/controls/ " + width + " Details button is at least 44px tall",
        cards.every(function (c) { return c.detailsHeight >= 44; }),
        JSON.stringify(cards.map(function (c) { return c.detailsHeight; }).slice(0, 4))
      );
      if (width === 390) await shoot(controls, "healthcare-controls_390_card.png");
      await controls.close();
    }

    const controls1280 = await openPage(browser, origin, "/healthcare/controls/", 1280, "light");
    await controls1280.waitForSelector(".control-card", { timeout: 20000 });
    const notices = await controls1280.evaluate(function () {
      const notes = Array.from(document.querySelectorAll('main [role="note"]'));
      if (notes.length < 2) return { count: notes.length };
      const a = notes[0].getBoundingClientRect();
      const b = notes[1].getBoundingClientRect();
      return { count: notes.length, gap: b.top - a.bottom };
    });
    check("/healthcare/controls/ 1280 notice boxes have at least 12px gap", notices.gap >= 12, JSON.stringify(notices));
    await shoot(controls1280, "healthcare-controls_1280_light.png");
    await controls1280.close();

    for (const scheme of ["light", "dark"]) {
      const page = await openPage(browser, origin, "/healthcare/controls/", 390, scheme);
      await page.waitForSelector(".filter-btn .count", { timeout: 20000 });
      const ratios = await page.evaluate(function () {
        function srgbToLin(c) {
          c = c / 255;
          return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        }
        function lum(rgb) {
          return 0.2126 * srgbToLin(rgb[0]) + 0.7152 * srgbToLin(rgb[1]) + 0.0722 * srgbToLin(rgb[2]);
        }
        function parseRgb(str) {
          const m = String(str).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?/);
          if (!m) return null;
          return { rgb: [Number(m[1]), Number(m[2]), Number(m[3])], a: m[4] === undefined ? 1 : Number(m[4]) };
        }
        function bgOf(el) {
          let cur = el;
          while (cur && cur !== document.documentElement) {
            const cs = getComputedStyle(cur);
            const p = parseRgb(cs.backgroundColor);
            if (p && p.a > 0 && !(p.rgb[0] === 0 && p.rgb[1] === 0 && p.rgb[2] === 0 && cs.backgroundColor.indexOf("rgba(0") === 0)) {
              if (p.a === 1 && (p.rgb[0] + p.rgb[1] + p.rgb[2] > 0 || cs.backgroundColor.indexOf("rgb(") === 0)) return p.rgb;
              if (p.a === 1) return p.rgb;
            }
            if (p && p.a === 1) return p.rgb;
            cur = cur.parentElement;
          }
          const body = parseRgb(getComputedStyle(document.body).backgroundColor);
          return body ? body.rgb : [255, 255, 255];
        }
        function contrast(fg, bg) {
          const L1 = lum(fg);
          const L2 = lum(bg);
          const light = Math.max(L1, L2);
          const dark = Math.min(L1, L2);
          return (light + 0.05) / (dark + 0.05);
        }
        function blend(fg, bg, op) {
          return [
            fg[0] * op + bg[0] * (1 - op),
            fg[1] * op + bg[1] * (1 - op),
            fg[2] * op + bg[2] * (1 - op)
          ];
        }
        return Array.from(document.querySelectorAll(".filter-btn .count")).map(function (el) {
          const cs = getComputedStyle(el);
          const parsed = parseRgb(cs.color);
          const bg = bgOf(el);
          const op = parseFloat(cs.opacity);
          const fg = blend(parsed.rgb, bg, isNaN(op) ? 1 : op);
          return {
            text: el.textContent,
            ratio: Math.round(contrast(fg, bg) * 100) / 100,
            color: cs.color,
            bg: bg
          };
        });
      });
      const minRatio = Math.min.apply(null, ratios.map(function (r) { return r.ratio; }));
      check(
        "/healthcare/controls/ filter counts contrast " + scheme + " >= 4.5",
        minRatio >= 4.5,
        "min=" + minRatio + " " + JSON.stringify(ratios.slice(0, 3))
      );
      await page.close();
    }

    for (const scheme of ["light", "dark"]) {
      const page = await openPage(browser, origin, "/healthcare/how-to/", 390, scheme);
      await page.waitForSelector(".code-block .comment", { timeout: 15000 });
      const comment = await page.evaluate(function () {
        function srgbToLin(c) {
          c = c / 255;
          return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        }
        function lum(rgb) {
          return 0.2126 * srgbToLin(rgb[0]) + 0.7152 * srgbToLin(rgb[1]) + 0.0722 * srgbToLin(rgb[2]);
        }
        function parseRgb(str) {
          const m = String(str).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
          return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
        }
        function contrast(fg, bg) {
          const L1 = lum(fg);
          const L2 = lum(bg);
          const light = Math.max(L1, L2);
          const dark = Math.min(L1, L2);
          return (light + 0.05) / (dark + 0.05);
        }
        const el = document.querySelector(".code-block .comment");
        const block = document.querySelector(".code-block");
        const fg = parseRgb(getComputedStyle(el).color);
        const bg = parseRgb(getComputedStyle(block).backgroundColor);
        return { ratio: Math.round(contrast(fg, bg) * 100) / 100, fg: fg, bg: bg };
      });
      check(
        "/healthcare/how-to/ code comment contrast " + scheme + " >= 4.5",
        comment.ratio >= 4.5,
        JSON.stringify(comment)
      );
      await page.close();
    }

    const mapDark = await openPage(browser, origin, "/tools/relationship-map/?type=control&node=healthcare:SRF-L1-DEV-001&view=list", 1280, "dark");
    await mapDark.waitForSelector('#map-status[data-ready="true"]', { timeout: 60000 });
    await mapDark.waitForSelector(".details-related", { timeout: 30000 });
    const related = await mapDark.evaluate(function () {
      function srgbToLin(c) {
        c = c / 255;
        return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      }
      function lum(rgb) {
        return 0.2126 * srgbToLin(rgb[0]) + 0.7152 * srgbToLin(rgb[1]) + 0.0722 * srgbToLin(rgb[2]);
      }
      function parseRgb(str) {
        const m = String(str).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
      }
      function contrast(fg, bg) {
        const L1 = lum(fg);
        const L2 = lum(bg);
        const light = Math.max(L1, L2);
        const dark = Math.min(L1, L2);
        return (light + 0.05) / (dark + 0.05);
      }
      function bgOf(el) {
        let cur = el;
        while (cur) {
          const p = parseRgb(getComputedStyle(cur).backgroundColor);
          if (p && !(p[0] === 0 && p[1] === 0 && p[2] === 0 && getComputedStyle(cur).backgroundColor.indexOf("rgba(0") === 0)) {
            if (getComputedStyle(cur).backgroundColor !== "rgba(0, 0, 0, 0)" && getComputedStyle(cur).backgroundColor !== "transparent") return p;
          }
          cur = cur.parentElement;
        }
        return [15, 23, 42];
      }
      return Array.from(document.querySelectorAll(".details-related")).slice(0, 8).map(function (el) {
        const fg = parseRgb(getComputedStyle(el).color);
        const bg = bgOf(el);
        return {
          text: (el.textContent || "").slice(0, 40),
          color: getComputedStyle(el).color,
          ratio: Math.round(contrast(fg, bg) * 100) / 100
        };
      });
    });
    const relatedMin = related.length ? Math.min.apply(null, related.map(function (r) { return r.ratio; })) : 0;
    check(
      "Relationship Map dark details-related contrast >= 4.5",
      related.length > 0 && relatedMin >= 4.5,
      "min=" + relatedMin + " " + JSON.stringify(related.slice(0, 4))
    );
    const relatedColorOk = related.every(function (r) {
      return /rgb\(\s*197,\s*216,\s*248\s*\)/.test(r.color);
    });
    check("Relationship Map dark details-related use rgb(197, 216, 248)", relatedColorOk, JSON.stringify(related.slice(0, 3)));
    await mapDark.locator(".details-related").first().focus();
    const ring = await mapDark.evaluate(function () {
      const el = document.querySelector(".details-related");
      const cs = getComputedStyle(el);
      return { shadow: cs.boxShadow, outline: cs.outline };
    });
    check(
      "Relationship Map details-related has a visible focus ring",
      (ring.shadow && ring.shadow !== "none") || (ring.outline && ring.outline.indexOf("none") === -1),
      JSON.stringify(ring)
    );
    await shoot(mapDark, "map-persona_1280_dark.png");
    await mapDark.close();

    const mapDark390 = await openPage(browser, origin, "/tools/relationship-map/?type=control&node=healthcare:SRF-L1-DEV-001&view=list", 390, "dark");
    await mapDark390.waitForSelector('#map-status[data-ready="true"]', { timeout: 60000 });
    await mapDark390.waitForTimeout(400);
    await shoot(mapDark390, "map-persona_390_dark.png");
    await mapDark390.close();

    const mapLight = await openPage(browser, origin, "/tools/relationship-map/?type=control&node=healthcare:SRF-L1-DEV-001&view=list", 1280, "light");
    await mapLight.waitForSelector('#map-status[data-ready="true"]', { timeout: 60000 });
    await mapLight.waitForSelector(".details-related", { timeout: 30000 });
    const lightRelated = await mapLight.evaluate(function () {
      return getComputedStyle(document.querySelector(".details-related")).color;
    });
    check(
      "Relationship Map light details-related is not the dark-mode blue",
      !/rgb\(\s*197,\s*216,\s*248\s*\)/.test(lightRelated),
      lightRelated
    );
    await mapLight.close();

    for (const width of [390, 1280]) {
      const log = await openPage(browser, origin, "/tools/relationship-map/changelog/", width, "light");
      const spacing = await log.evaluate(function () {
        const titles = Array.from(document.querySelectorAll(".rel__title"));
        const gaps = [];
        for (let i = 0; i < titles.length; i += 1) {
          const title = titles[i];
          const titleTop = title.getBoundingClientRect().top + window.scrollY;
          const entry = title.closest(".rel__entry");
          const prev = entry && entry.previousElementSibling;
          let above = null;
          if (prev) {
            const pb = prev.getBoundingClientRect().bottom + window.scrollY;
            above = titleTop - pb;
          } else {
            const rel = title.closest(".rel");
            const prevRel = rel && rel.previousElementSibling;
            if (prevRel) {
              above = titleTop - (prevRel.getBoundingClientRect().bottom + window.scrollY);
            } else {
              const hero = document.querySelector(".page-hero");
              if (hero) above = titleTop - (hero.getBoundingClientRect().bottom + window.scrollY);
            }
          }
          gaps.push({ text: title.textContent, above: Math.round(above) });
        }
        const lede = document.querySelector(".page-hero__lede");
        const firstRel = document.querySelector("main .rel");
        const introGap = lede && firstRel
          ? Math.round((firstRel.getBoundingClientRect().top + window.scrollY) - (lede.getBoundingClientRect().bottom + window.scrollY))
          : 0;
        return { gaps: gaps, introGap: introGap };
      });
      spacing.gaps.forEach(function (g) {
        check(
          "map changelog " + width + " heading has >= 24px above: " + g.text.slice(0, 40),
          g.above >= 24,
          JSON.stringify(g)
        );
      });
      check("map changelog " + width + " intro has >= 16px below", spacing.introGap >= 16, JSON.stringify(spacing.introGap));
      await shoot(log, "map-changelog_" + width + "_light.png");
      await log.close();
    }

    const eval480 = await openPage(browser, origin, "/eval/opencre-crosswalk/", 480, "light");
    const evalCols = await eval480.evaluate(function () {
      const cards = Array.from(document.querySelectorAll("#download-cards > li"));
      if (cards.length < 2) return { count: cards.length, stacked: false };
      const a = cards[0].getBoundingClientRect();
      const b = cards[1].getBoundingClientRect();
      return { count: cards.length, stacked: b.top >= a.bottom - 2 };
    });
    check("crosswalk download cards stack to one column through 480px", evalCols.stacked, JSON.stringify(evalCols));
    await eval480.close();

    const eval390 = await openPage(browser, origin, "/eval/opencre-crosswalk/", 390, "light");
    const evalLayout = await eval390.evaluate(function () {
      function gap(a, b) {
        return Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
      }
      const limits = Array.from(document.querySelectorAll("#evidence-limits p"));
      const bodies = Array.from(document.querySelectorAll("#download-cards .s70-download .card__body"));
      const jsonBtn = document.querySelector("#download-cards a.btn--primary");
      const schema = document.querySelector('#download-cards a[href="/schemas/roca-opencre-crosswalk.schema.json"]');
      const hints = Array.from(document.querySelectorAll(".s70-scroll-hint")).map(function (h) {
        const cap = h.closest("caption");
        const region = h.closest(".s70-scroll") || (cap && cap.closest(".s70-scroll"));
        const title = cap ? cap.querySelector("[id$='-title']") : null;
        const labelledby = region ? region.getAttribute("aria-labelledby") || "" : "";
        const describedby = region ? region.getAttribute("aria-describedby") || "" : "";
        const afterTitle = !!(cap && title && title.nextElementSibling === h);
        const titleFirst = cap ? cap.textContent.trim().indexOf("Scroll sideways") > 0 : false;
        const namedOnce = labelledby.indexOf("-title") !== -1 && describedby === h.id && labelledby !== describedby && (title ? title.textContent.indexOf("Scroll sideways") === -1 : false);
        return { afterTitle: afterTitle && titleFirst, parent: cap ? "caption" : h.parentElement.tagName, namedOnce: namedOnce, labelledby: labelledby, describedby: describedby };
      });
      const schemaBox = schema.getBoundingClientRect();
      const btnBox = jsonBtn.getBoundingClientRect();
      const squeezed = Math.abs(schemaBox.top - btnBox.top) < 8 && schemaBox.left > btnBox.right - 4 && schemaBox.left < btnBox.right + 80;
      return {
        limitGap: limits.length >= 3 ? gap(limits[1], limits[2]) : -1,
        bodyGap: bodies.length >= 2 ? gap(bodies[0], bodies[1]) : -1,
        squeezed: squeezed,
        schemaTop: schemaBox.top,
        btnBottom: btnBox.bottom,
        hints: hints
      };
    });
    check("crosswalk evidence limits paragraph gap >= 12px", evalLayout.limitGap >= 12, JSON.stringify(evalLayout));
    check("crosswalk download card paragraph gap >= 12px", evalLayout.bodyGap >= 12, JSON.stringify(evalLayout));
    check("crosswalk JSON schema is not squeezed beside Download JSON at 390", !evalLayout.squeezed && evalLayout.schemaTop >= evalLayout.btnBottom - 2, JSON.stringify(evalLayout));
    check(
      "crosswalk scroll hints sit after table titles",
      evalLayout.hints.length === 10 && evalLayout.hints.every(function (h) { return h.afterTitle; }),
      JSON.stringify(evalLayout.hints)
    );
    check(
      "crosswalk scroll hints are named once",
      evalLayout.hints.every(function (h) { return h.namedOnce; }),
      JSON.stringify(evalLayout.hints)
    );
    noOverflow(await pageMetrics(eval390), 390, "/eval/opencre-crosswalk/ 390");
    await shoot(eval390, "eval_390_light.png");
    await eval390.close();

    const eval1280 = await openPage(browser, origin, "/eval/opencre-crosswalk/", 1280, "light");
    noOverflow(await pageMetrics(eval1280), 1280, "/eval/opencre-crosswalk/ 1280");
    await shoot(eval1280, "eval_1280_light.png");
    await eval1280.close();

    const hc = await openPage(browser, origin, "/healthcare/", 390, "light");
    const sourceGap = await hc.evaluate(function () {
      const link = Array.from(document.querySelectorAll(".context-block a")).filter(function (a) {
        return /FDA/.test(a.textContent || "");
      })[0];
      const p = link ? link.closest("p") : null;
      const next = p && p.nextElementSibling;
      if (!p || !next) return { ok: false };
      return { ok: true, gap: Math.round(next.getBoundingClientRect().top - p.getBoundingClientRect().bottom) };
    });
    check("healthcare index source links have >= 12px before the next paragraph at 390", sourceGap.ok && sourceGap.gap >= 12, JSON.stringify(sourceGap));
    noOverflow(await pageMetrics(hc), 390, "/healthcare/ 390");
    await hc.close();

    for (const width of [320, 390]) {
      const personas = await openPage(browser, origin, "/personas/", width, "light");
      await personas.waitForSelector(".persona-card", { timeout: 20000 });
      const layout = await personas.evaluate(function () {
        return Array.from(document.querySelectorAll(".persona-card")).map(function (card) {
          const cr = card.getBoundingClientRect();
          const name = card.querySelector(".persona-card__name");
          const layers = card.querySelector(".persona-card__layers");
          const nr = name.getBoundingClientRect();
          const lr = layers ? layers.getBoundingClientRect() : { width: 0, left: cr.right };
          const sideColumn = layers && lr.width > 8 && lr.left > nr.right - 4 && Math.abs(lr.top - nr.top) < 20;
          return {
            nameWidth: nr.width,
            cardWidth: cr.width,
            fullWidth: nr.width >= cr.width * 0.7,
            sideColumn: sideColumn
          };
        });
      });
      check(
        "/personas/ " + width + " cards use full width without a side badge column",
        layout.every(function (c) { return c.fullWidth && !c.sideColumn; }),
        JSON.stringify(layout.slice(0, 3))
      );
      noOverflow(await pageMetrics(personas), width, "/personas/ " + width);
      if (width === 320) await shoot(personas, "personas-origin_320_light.png");
      await personas.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (failed) {
    console.log("\nFAILED: " + failed + " check(s), " + passed + " passed");
    process.exit(1);
  }
  console.log("\nPASSED: " + passed + " checks");
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
