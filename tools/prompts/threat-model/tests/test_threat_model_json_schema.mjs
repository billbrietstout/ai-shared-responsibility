import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateCanonicalRepresentation } from "../json-normalizer.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../../..");

const schemaPath = path.join(repoRoot, "tools/prompts/threat-model/representation.schema.json");
const examplePath = path.join(repoRoot, "tools/prompts/threat-model/examples/canonical-triage.json");

test("representation.schema.json is valid Draft 2020-12 with required definitions", () => {
  const schema = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.deepEqual(schema.required, ["nodes", "flows"]);
  assert.deepEqual(schema.properties.nodes.items.properties.kind.enum, [
    "actor",
    "process",
    "data_store",
    "ai_component",
    "external_entity"
  ]);
});

test("examples/canonical-triage.json passes structural and referential validation", () => {
  const example = JSON.parse(fs.readFileSync(examplePath, "utf8"));
  const result = validateCanonicalRepresentation(example);
  assert.equal(result.valid, true, result.errors.join("; "));
  assert.equal(result.warnings.length, 0);
});

test("rejects flows with crosses_boundary when trust_boundaries is empty", () => {
  const broken = {
    trust_boundaries: [],
    nodes: [
      { id: "n1", label: "User", kind: "actor", is_ai: false },
      { id: "n2", label: "API", kind: "process", is_ai: false }
    ],
    flows: [
      { id: "f1", source: "n1", target: "n2", label: "Call", crosses_boundary: "tb-a -> tb-b" }
    ]
  };
  const result = validateCanonicalRepresentation(broken);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("tb-a")));
});

test("supports nested trust boundaries and rejects boundary containment cycles", () => {
  const validNested = {
    trust_boundaries: [
      { id: "tb-outer", label: "VPC", contains: ["tb-inner"] },
      { id: "tb-inner", label: "Enclave", contains: ["n1"] }
    ],
    nodes: [{ id: "n1", label: "Model", kind: "ai_component", is_ai: true }],
    flows: []
  };
  assert.equal(validateCanonicalRepresentation(validNested).valid, true);

  const cyclicNested = {
    trust_boundaries: [
      { id: "tb-a", label: "A", contains: ["tb-b"] },
      { id: "tb-b", label: "B", contains: ["tb-a", "n1"] }
    ],
    nodes: [{ id: "n1", label: "Model", kind: "ai_component", is_ai: true }],
    flows: []
  };
  const cyclicResult = validateCanonicalRepresentation(cyclicNested);
  assert.equal(cyclicResult.valid, false);
  assert.ok(cyclicResult.errors.some((e) => e.includes("cycle")));
});