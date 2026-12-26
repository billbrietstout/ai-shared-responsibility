#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { buildIndex, rank, rankWithOverflow, LEXICAL_CONFIG, tokenize } from "../shared/opencre-lexical.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let failed = 0;
let passed = 0;

function check(name, cond, detail) {
  if (cond) {
    passed += 1;
    console.log("PASS " + name);
  } else {
    failed += 1;
    console.log("FAIL " + name + (detail ? " " + detail : ""));
  }
}

const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "export/opencre-compact.json"), "utf8"));
const index = buildIndex(catalog.records);

check("Mode A fields are published id, name, path", LEXICAL_CONFIG.mode_a_fields.join(",") === "cre_id,title,scope");
check("stopwords drop 'the'", tokenize("the session token").join(" ") === "session token");
check("zero-score rows are dropped", rank("zzzzzxqnotaterm", index, 15).length === 0);

const session = rank("Generate a new session token after authentication", index, 15);
check("session query returns up to 15", session.length <= 15 && session.length > 0, String(session.length));
const ids = session.map((row) => row.cre_id);
const sortedTie = session.slice().sort((a, b) => {
  if (b.score !== a.score) return b.score - a.score;
  return a.cre_id < b.cre_id ? -1 : a.cre_id > b.cre_id ? 1 : 0;
});
check("tie-break is score desc then cre_id asc", JSON.stringify(session) === JSON.stringify(sortedTie));
check("scores are rounded to 6 decimals", session.every((row) => {
  const text = row.score.toString();
  const dot = text.indexOf(".");
  return dot === -1 || text.length - dot - 1 <= 6;
}));

const overflow = rankWithOverflow("session token", index, 15);
check("rank-only overflow computes a 16th when present", overflow.included.length === 15);
check("does not publish a 0.25 cutoff", !JSON.stringify(LEXICAL_CONFIG).includes("0.25"));

const cli = spawnSync(process.execPath, [
  path.join(ROOT, "shared/opencre-lexical.mjs"),
  "--query", "session token",
  "--catalog", path.join(ROOT, "export/opencre-compact.json"),
  "--limit", "5"
], { encoding: "utf8" });
check("CLI engine uses the same module", cli.status === 0, cli.stderr);
if (cli.status === 0) {
  const payload = JSON.parse(cli.stdout);
  check("CLI returns ranked CRE IDs", Array.isArray(payload.results) && payload.results.length > 0);
  check("CLI names the shared module config", payload.config.name === "bm25");
}

const second = rank("Generate a new session token after authentication", index, 15);
check("ranking is deterministic across two runs", JSON.stringify(session) === JSON.stringify(second));

console.log(`\n${failed ? "FAILED" : "PASSED"}: ${passed} passed, ${failed} failed.`);
process.exit(failed ? 1 : 0);
