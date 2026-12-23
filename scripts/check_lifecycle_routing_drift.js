#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const DEFAULT_APP = path.join(ROOT, "tools/prompts/lifecycle/app.js");
const DATA_PATH = path.join(ROOT, "data/finding-routing.json");
const MODELS = ["AI-SaaS", "AI-PaaS", "Agent-PaaS", "IaaS"];

function fail(lines) {
  lines.forEach((line) => console.error(line));
  console.error("Fix tools/prompts/lifecycle/app.js ROUTING to match data/finding-routing.json.");
  process.exit(1);
}

function skipString(src, i) {
  const q = src[i];
  i += 1;
  while (i < src.length) {
    if (src[i] === "\\") {
      i += 2;
      continue;
    }
    if (src[i] === q) return i + 1;
    i += 1;
  }
  return i;
}

function extractRoutingSource(src) {
  const marker = "var ROUTING = {";
  const start = src.indexOf(marker);
  if (start === -1) return null;
  let i = start + marker.length - 1;
  if (src[i] !== "{") return null;
  let depth = 0;
  const from = i;
  while (i < src.length) {
    const c = src[i];
    if (c === "\"" || c === "'") {
      i = skipString(src, i);
      continue;
    }
    if (c === "{") depth += 1;
    else if (c === "}") {
      depth -= 1;
      if (depth === 0) {
        const end = i + 1;
        if (src[end] === ";") {
          return src.slice(from, end);
        }
        return src.slice(from, end);
      }
    }
    i += 1;
  }
  return null;
}

function parseKey(src, i) {
  while (i < src.length && /\s/.test(src[i])) i += 1;
  if (i >= src.length || src[i] === "}") return { key: null, i };
  if (src[i] === "\"" || src[i] === "'") {
    const q = src[i];
    i += 1;
    let key = "";
    while (i < src.length && src[i] !== q) {
      if (src[i] === "\\") {
        key += src[i + 1];
        i += 2;
        continue;
      }
      key += src[i];
      i += 1;
    }
    i += 1;
    while (i < src.length && /\s/.test(src[i])) i += 1;
    if (src[i] === ":") i += 1;
    return { key, i };
  }
  let key = "";
  while (i < src.length && /[A-Za-z0-9_$]/.test(src[i])) {
    key += src[i];
    i += 1;
  }
  while (i < src.length && /\s/.test(src[i])) i += 1;
  if (src[i] === ":") i += 1;
  return { key, i };
}

function skipValue(src, i) {
  while (i < src.length && /\s/.test(src[i])) i += 1;
  if (src[i] === "{") {
    let depth = 0;
    while (i < src.length) {
      const c = src[i];
      if (c === "\"" || c === "'") {
        i = skipString(src, i);
        continue;
      }
      if (c === "{") depth += 1;
      else if (c === "}") {
        depth -= 1;
        i += 1;
        if (depth === 0) return i;
        continue;
      }
      i += 1;
    }
    return i;
  }
  if (src[i] === "\"" || src[i] === "'") return skipString(src, i);
  while (i < src.length && src[i] !== "," && src[i] !== "}") i += 1;
  return i;
}

function scanObjectKeys(src) {
  const keys = [];
  let i = 0;
  while (i < src.length && src[i] !== "{") i += 1;
  if (src[i] !== "{") return keys;
  i += 1;
  while (i < src.length) {
    while (i < src.length && /\s/.test(src[i])) i += 1;
    if (src[i] === "}") break;
    const parsed = parseKey(src, i);
    if (!parsed.key) break;
    keys.push(parsed.key);
    i = skipValue(src, parsed.i);
    while (i < src.length && /\s/.test(src[i])) i += 1;
    if (src[i] === ",") i += 1;
  }
  return keys;
}

function objectBody(src) {
  const start = src.indexOf("{");
  const end = src.lastIndexOf("}");
  return src.slice(start + 1, end);
}

function layerBlocks(routingSrc) {
  const body = objectBody(routingSrc);
  const blocks = [];
  let i = 0;
  while (i < body.length) {
    while (i < body.length && /\s/.test(body[i])) i += 1;
    if (i >= body.length) break;
    const parsed = parseKey(body, i);
    if (!parsed.key) break;
    i = parsed.i;
    while (i < body.length && /\s/.test(body[i])) i += 1;
    if (body[i] !== "{") break;
    const start = i;
    i = skipValue(body, i);
    blocks.push({ key: parsed.key, src: body.slice(start, i) });
    while (i < body.length && /\s/.test(body[i])) i += 1;
    if (body[i] === ",") i += 1;
  }
  return blocks;
}

function duplicateProblems(routingSrc) {
  const problems = [];
  const layerKeys = [];
  layerBlocks(routingSrc).forEach((block) => {
    if (layerKeys.indexOf(block.key) !== -1) {
      problems.push("Lifecycle routing drift: duplicate layer key " + block.key);
    }
    layerKeys.push(block.key);
    const modelKeys = [];
    scanObjectKeys(block.src).forEach((key) => {
      if (modelKeys.indexOf(key) !== -1) {
        problems.push("Lifecycle routing drift: duplicate model key " + key);
      }
      modelKeys.push(key);
    });
  });
  return problems;
}

function expectedPairs(data) {
  const seen = {};
  const pairs = [];
  const problems = [];
  (data.entries || []).forEach((entry) => {
    if (MODELS.indexOf(entry.operating_model) === -1) return;
    const key = entry.srf_layer + "\0" + entry.operating_model;
    if (seen[key]) {
      problems.push(
        "Lifecycle routing drift: " + entry.srf_layer + " / " + entry.operating_model +
        " appears twice in the data file"
      );
      return;
    }
    seen[key] = true;
    pairs.push(entry);
  });
  return { pairs, problems };
}

function compare(routing, pairs) {
  const problems = [];
  const expectedKeys = {};
  pairs.forEach((entry) => {
    expectedKeys[entry.srf_layer + "/" + entry.operating_model] = true;
    const layer = routing[entry.srf_layer];
    if (!layer || !layer[entry.operating_model]) {
      problems.push(
        "Lifecycle routing drift: " + entry.srf_layer + " / " + entry.operating_model +
        " field copy is missing"
      );
      return;
    }
    const copy = layer[entry.operating_model];
    [["p", "accountable_persona"], ["party", "accountable_party"], ["note", "note"]].forEach((pair) => {
      const copyVal = copy[pair[0]];
      const dataVal = entry[pair[1]];
      if (copyVal !== dataVal) {
        problems.push(
          "Lifecycle routing drift: " + entry.srf_layer + " / " + entry.operating_model +
          " field " + pair[0] + " differs"
        );
        problems.push("data: " + JSON.stringify(dataVal));
        problems.push("copy: " + JSON.stringify(copyVal));
      }
    });
  });
  Object.keys(routing).forEach((layer) => {
    Object.keys(routing[layer] || {}).forEach((model) => {
      if (!expectedKeys[layer + "/" + model]) {
        problems.push(
          "Lifecycle routing drift: " + layer + " / " + model +
          " is not expected (including any Self-Managed entry)"
        );
      }
    });
  });
  return problems;
}

function main() {
  const appPath = process.argv[2] || DEFAULT_APP;
  const src = fs.readFileSync(appPath, "utf8");
  const routingSrc = extractRoutingSource(src);
  if (!routingSrc) {
    fail(["Lifecycle routing drift: ROUTING object could not be found or parsed"]);
  }
  const dupes = duplicateProblems(routingSrc);
  let routing;
  try {
    routing = Function("return (" + routingSrc + ")")();
  } catch (err) {
    fail(["Lifecycle routing drift: ROUTING object could not be found or parsed"]);
  }
  const data = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
  const expected = expectedPairs(data);
  const problems = dupes.concat(expected.problems, compare(routing, expected.pairs));
  if (problems.length) fail(problems);
  const n = expected.pairs.length;
  console.log("Lifecycle routing copy matches data/finding-routing.json (" + n + " of " + n + ").");
}

main();
