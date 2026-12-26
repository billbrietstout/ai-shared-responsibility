#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CLOSED_ACCOUNTABILITY_KEYS,
  RELATIONSHIP_ENUM,
  RELATIONSHIP_LABELS,
  buildAssignmentValues,
  validateMappingResult
} from "../shared/opencre-validator.mjs";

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
const personas = JSON.parse(fs.readFileSync(path.join(ROOT, "data/personas.json"), "utf8"));
const assignmentValues = buildAssignmentValues(personas);
const crosswalk = JSON.parse(fs.readFileSync(path.join(ROOT, "schemas/opencre-relationship-crosswalk.json"), "utf8"));

function loadFixture(name) {
  return fs.readFileSync(path.join(ROOT, "build/fixtures/opencre", name), "utf8");
}

function run(name) {
  return validateMappingResult(loadFixture(name), { catalog, assignmentValues });
}

check("closed key list has 26 keys", CLOSED_ACCOUNTABILITY_KEYS.length === 26, String(CLOSED_ACCOUNTABILITY_KEYS.length));
check("relationship enum has 9 values", RELATIONSHIP_ENUM.length === 9);
check("nearest_available visitor label", RELATIONSHIP_LABELS.nearest_available === "Closest CRE, not equivalent");
check("JS enum matches schema crosswalk", JSON.stringify(RELATIONSHIP_ENUM) === JSON.stringify(crosswalk.opencre_enum));

const pass1 = run("af-pass-1.json");
check("AF-PASS-1 CRE 217-168 passes", pass1.ok, JSON.stringify(pass1.errors));
check("AF-PASS-1 does not raise E_ACCOUNTABILITY_FIELD", !pass1.errors.some((e) => e.code === "E_ACCOUNTABILITY_FIELD"));

const fail1 = run("af-fail-1.json");
check("AF-FAIL-1 fails", fail1.ok === false);
check("AF-FAIL-1 is E_ACCOUNTABILITY_FIELD", fail1.errors.some((e) => e.code === "E_ACCOUNTABILITY_FIELD"), JSON.stringify(fail1.errors));

const fail2 = run("af-fail-2.json");
check("AF-FAIL-2 fails", fail2.ok === false);
check("AF-FAIL-2 is E_ACCOUNTABILITY_FIELD for input_ref", fail2.errors.some((e) => e.code === "E_ACCOUNTABILITY_FIELD" && e.field === "input_ref"), JSON.stringify(fail2.errors));

const empty = run("mapped-empty.json");
check("M11 mapped with empty mappings is E_DECISION_CONFLICT", empty.errors.some((e) => e.code === "E_DECISION_CONFLICT"));

const allNo = run("mapped-all-nomatch.json");
check("M11 mapped with only no_match is E_DECISION_CONFLICT", allNo.errors.some((e) => e.code === "E_DECISION_CONFLICT"));

const unknown = validateMappingResult(JSON.stringify({
  result_schema_version: "0.1.0",
  catalog_version: catalog.catalog_version,
  decision: "mapped",
  obligations: [{
    obligation_id: "o1",
    obligation_text: "Keep session tokens.",
    mappings: [{ cre_id: "000-000", relationship: "related", rationale: "n", evidence: ["Keep"] }]
  }]
}), { catalog, assignmentValues });
check("unknown CRE ID is E_UNKNOWN_CRE_ID", unknown.errors.some((e) => e.code === "E_UNKNOWN_CRE_ID"));

const badEnum = validateMappingResult(JSON.stringify({
  result_schema_version: "0.1.0",
  catalog_version: catalog.catalog_version,
  decision: "mapped",
  obligations: [{
    obligation_id: "o1",
    obligation_text: "Keep session tokens.",
    mappings: [{ cre_id: "217-168", relationship: "exact_definition", rationale: "n", evidence: ["Keep"] }]
  }]
}), { catalog, assignmentValues });
check("bad relationship is E_RELATIONSHIP_ENUM", badEnum.errors.some((e) => e.code === "E_RELATIONSHIP_ENUM"));

const noRat = validateMappingResult(JSON.stringify({
  result_schema_version: "0.1.0",
  catalog_version: catalog.catalog_version,
  decision: "mapped",
  obligations: [{
    obligation_id: "o1",
    obligation_text: "Keep session tokens.",
    mappings: [{ cre_id: "217-168", relationship: "related", rationale: "  ", evidence: ["Keep"] }]
  }]
}), { catalog, assignmentValues });
check("empty rationale is E_MISSING_RATIONALE", noRat.errors.some((e) => e.code === "E_MISSING_RATIONALE"));

const parseFail = validateMappingResult("{not json", { catalog, assignmentValues });
check("malformed JSON is E_JSON_PARSE", parseFail.errors.some((e) => e.code === "E_JSON_PARSE"));

const mismatch = validateMappingResult(JSON.stringify({
  result_schema_version: "0.1.0",
  catalog_version: "9.9.9",
  snapshot_sha256: "deadbeef",
  decision: "mapped",
  obligations: [{
    obligation_id: "o1",
    obligation_text: "Keep session tokens.",
    mappings: [{ cre_id: "217-168", relationship: "related", rationale: "related to audit", evidence: ["Keep"] }]
  }]
}), { catalog, assignmentValues });
check("catalog mismatch is W_CATALOG_MISMATCH", mismatch.warnings.some((w) => w.code === "W_CATALOG_MISMATCH"));

check("assignment values include Application Developer", assignmentValues.includes("Application Developer"));
check("assignment values include clinical-ai-governance", assignmentValues.includes("clinical-ai-governance"));

console.log(`\n${failed ? "FAILED" : "PASSED"}: ${passed} passed, ${failed} failed.`);
process.exit(failed ? 1 : 0);
