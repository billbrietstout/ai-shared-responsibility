import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../../..");

test("prompts.json and eval/threat-model/schema.json include json representation_kind", () => {
  const prompts = JSON.parse(
    fs.readFileSync(path.join(repoRoot, "tools/prompts/threat-model/prompts.json"), "utf8")
  );
  const evalSchema = JSON.parse(
    fs.readFileSync(path.join(repoRoot, "eval/threat-model/schema.json"), "utf8")
  );

  const repKindInput = prompts.operator_initial_inputs.required.find(
    (i) => i.id === "representation_kind"
  );
  assert.ok(repKindInput.include_in_first_message.includes("json"));
  assert.ok(prompts.shared_rules.includes("representation_kind is json"));

  const schemaEnum = evalSchema.properties?.context?.properties?.representation_kind?.enum;
  if (Array.isArray(schemaEnum)) {
    assert.ok(schemaEnum.includes("json"), "eval/threat-model/schema.json missing 'json' enum");
  }
});

test("threat-model tool page and json-input instruction page exist and stay in sync", () => {
  const instructionHtml = fs.readFileSync(
    path.join(repoRoot, "tools/prompts/threat-model/json-input/index.html"),
    "utf8"
  );
  assert.ok(instructionHtml.includes("/tools/prompts/threat-model/json-normalizer.js"));
  assert.ok(instructionHtml.includes("/tools/prompts/threat-model/representation.schema.json"));
  assert.ok(instructionHtml.includes("OWASP Threat Dragon"));
  assert.ok(instructionHtml.includes("Structurizr"));
  assert.ok(instructionHtml.includes("Excalidraw"));

  const mainCandidates = [
    "tools/prompts/threat-model/index.html",
    "tools/prompts/threat-model/index.md"
  ];
  const existingMain = mainCandidates
    .map((rel) => path.join(repoRoot, rel))
    .find((abs) => fs.existsSync(abs));

  assert.ok(existingMain, "Expected tools/prompts/threat-model/index.html or index.md to exist");
  const mainContent = fs.readFileSync(existingMain, "utf8");
  assert.ok(
    mainContent.includes("image, Mermaid, SVG, or JSON") || mainContent.includes("image, mermaid, svg, or json"),
    "Main threat-model page shortcuts must list json as a supported representation_kind"
  );
  assert.ok(
    mainContent.includes("/tools/prompts/threat-model/json-input/"),
    "Main threat-model page must link to /tools/prompts/threat-model/json-input/"
  );
});