#!/usr/bin/env node
// Fail-closed guard: every installed parse5 must be >= 8.1.1 (CVE-2026-133245 / GHSA-wp8c-jm64-5g84).
// Invoke from tools/threat-model (`node tests/check_parse5_floor.js`) or from
// tools/threat-model/tests (`node check_parse5_floor.js`). Resolution uses this file's directory.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = __dirname;
const NM = path.join(ROOT, "node_modules");
const FLOOR = { major: 8, minor: 1, patch: 1 };

function fail(message) {
  console.error(message);
  process.exit(1);
}

function parseVersion(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const trimmed = raw.trim();
  const plusAt = trimmed.indexOf("+");
  const core = plusAt >= 0 ? trimmed.slice(0, plusAt) : trimmed;
  const m = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(core);
  if (!m) return null;
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease: m[4] || null
  };
}

function isBelowFloor(ver) {
  if (ver.major !== FLOOR.major) return ver.major < FLOOR.major;
  if (ver.minor !== FLOOR.minor) return ver.minor < FLOOR.minor;
  if (ver.patch !== FLOOR.patch) return ver.patch < FLOOR.patch;
  return ver.prerelease != null;
}

function versionLabel(ver) {
  const base = ver.major + "." + ver.minor + "." + ver.patch;
  return ver.prerelease ? base + "-" + ver.prerelease : base;
}

function collectParse5PackageJson(dir, seen, out) {
  let real;
  try {
    real = fs.realpathSync(dir);
  } catch (err) {
    fail("Cannot read directory " + dir + ": " + (err && err.message ? err.message : err));
  }
  if (seen.has(real)) return;
  seen.add(real);
  let ents;
  try {
    ents = fs.readdirSync(real, { withFileTypes: true });
  } catch (err) {
    fail("Cannot list " + real + ": " + (err && err.message ? err.message : err));
  }
  for (let i = 0; i < ents.length; i++) {
    const ent = ents[i];
    if (!ent.isDirectory() && !ent.isSymbolicLink()) continue;
    const full = path.join(real, ent.name);
    let st;
    try {
      st = fs.lstatSync(full);
    } catch (err) {
      fail("Cannot stat " + full + ": " + (err && err.message ? err.message : err));
    }
    if (st.isSymbolicLink()) {
      let targetSt;
      try {
        targetSt = fs.statSync(full);
      } catch (err) {
        if (ent.name === "parse5") {
          fail("Cannot follow parse5 symlink " + full + ": " + (err && err.message ? err.message : err));
        }
        continue;
      }
      if (!targetSt.isDirectory()) continue;
    } else if (!st.isDirectory()) {
      continue;
    }
    if (ent.name === "parse5") {
      out.push(path.join(full, "package.json"));
    }
    collectParse5PackageJson(full, seen, out);
  }
}

function checkInstalledParse5() {
  if (!fs.existsSync(NM)) {
    fail("Fail closed: node_modules is missing at " + NM + " (no parse5 installs found).");
  }
  const pkgPaths = [];
  collectParse5PackageJson(NM, new Set(), pkgPaths);
  if (pkgPaths.length === 0) {
    fail("Fail closed: found zero parse5 installs under " + NM + ".");
  }
  for (let i = 0; i < pkgPaths.length; i++) {
    const pkgPath = pkgPaths[i];
    let raw;
    try {
      raw = fs.readFileSync(pkgPath, "utf8");
    } catch (err) {
      fail("Fail closed: cannot read " + pkgPath + ": " + (err && err.message ? err.message : err));
    }
    let pkg;
    try {
      pkg = JSON.parse(raw);
    } catch (err) {
      fail("Fail closed: cannot parse " + pkgPath + ": " + (err && err.message ? err.message : err));
    }
    const ver = parseVersion(pkg && pkg.version);
    if (!ver) {
      fail("Fail closed: " + pkgPath + " lacks a valid major.minor.patch version (got " + JSON.stringify(pkg && pkg.version) + ").");
    }
    if (isBelowFloor(ver)) {
      fail("Fail closed: parse5 " + versionLabel(ver) + " at " + pkgPath + " is below the 8.1.1 floor (CVE-2026-133245).");
    }
  }
  console.log("parse5 floor: " + pkgPaths.length + " install(s) at or above 8.1.1");
}

function runNpm(args) {
  const result = spawnSync("npm", args, {
    cwd: ROOT,
    encoding: "utf8",
    env: process.env
  });
  return result;
}

function checkNpmLs() {
  const result = runNpm(["ls", "parse5"]);
  const stdout = result.stdout || "";
  const stderr = result.stderr || "";
  const combined = stdout + "\n" + stderr;
  if (result.error) {
    fail("Fail closed: npm ls parse5 could not start: " + result.error.message);
  }
  if (result.status !== 0) {
    fail("Fail closed: npm ls parse5 exited " + result.status + "\n" + combined.trim());
  }
  if (/npm ERR!/i.test(combined) || /npm error/i.test(combined)) {
    fail("Fail closed: npm ls parse5 reported errors\n" + combined.trim());
  }
  console.log("npm ls parse5: ok");
}

function checkJsdomProbe() {
  let JSDOM;
  try {
    const jsdomPath = require.resolve("jsdom", { paths: [ROOT] });
    JSDOM = require(jsdomPath).JSDOM;
  } catch (err) {
    fail("Fail closed: cannot load jsdom from " + ROOT + ": " + (err && err.message ? err.message : err));
  }
  try {
    const dom = new JSDOM("<p>\uDC00\uDC00</p>");
    const body = dom.window.document.body;
    if (!body) {
      fail("Fail closed: JSDOM low-surrogate probe did not produce document.body.");
    }
    const html = String(body.innerHTML || "");
    if (!html) {
      fail("Fail closed: JSDOM low-surrogate probe did not parse document.body content.");
    }
    const dom2 = new JSDOM("<div id='t'></div>");
    const doc = dom2.window.document;
    const el = doc.getElementById("t");
    if (!el) {
      fail("Fail closed: JSDOM innerHTML probe could not find #t.");
    }
    el.innerHTML = "<p>\uDC00\uDC00</p>";
  } catch (err) {
    fail("Fail closed: JSDOM low-surrogate probe threw: " + (err && err.stack ? err.stack : err));
  }
  console.log("JSDOM low-surrogate probe: ok");
}

function checkNpmAudit() {
  const result = runNpm(["audit", "--audit-level=high"]);
  const stdout = result.stdout || "";
  const stderr = result.stderr || "";
  const combined = stdout + "\n" + stderr;
  if (result.error) {
    fail("Fail closed: npm audit --audit-level=high could not start: " + result.error.message);
  }
  if (result.status !== 0) {
    fail("Fail closed: npm audit --audit-level=high exited " + result.status + "\n" + combined.trim());
  }
  console.log("npm audit --audit-level=high: ok");
}

checkInstalledParse5();
checkNpmLs();
checkJsdomProbe();
checkNpmAudit();
console.log("check_parse5_floor.js: pass");
