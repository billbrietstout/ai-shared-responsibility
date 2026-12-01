import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../../..");

test("prompts.json and eval/threat-model/schema.json include json representation kind", () => {
  const prompts = JSON.parse(
    fs.readFileSync(path.join(repoRoot, "tools/prompts/threat-model/prompts.json"), "utf8")
  );
  const evalSchema = JSON.parse(
    fs.readFileSync(path.join(repoRoot, "eval/threat-model/schema.json"), "utf8")
  );
  const metrics = fs.readFileSync(
    path.join(repoRoot, "eval/threat-model/metrics.py"),
    "utf8"
  );

  const requiredKind = prompts.operator_initial_inputs.required.find(
    (i) => i.id === "representation_kind"
  );
  assert.equal(requiredKind, undefined);
  const repKindInput = prompts.operator_initial_inputs.optional.find(
    (i) => i.id === "representation_kind"
  );
  assert.ok(repKindInput, "representation_kind must stay an optional operator input");
  assert.equal(repKindInput.default, "detect");
  assert.ok(repKindInput.include_in_first_message.includes("json"));
  assert.ok(prompts.shared_rules.includes("representation_kind is json"));
  assert.ok(prompts.shared_rules.includes("If representation_kind is absent, detect it."));

  const schemaEnum = evalSchema.properties.representation.properties.kind.enum;
  assert.ok(Array.isArray(schemaEnum), "representation.kind enum missing");
  assert.ok(schemaEnum.includes("json"), "eval/threat-model/schema.json missing 'json' enum");
  assert.deepEqual(evalSchema.properties.representation.properties.kind_source.enum, [
    "operator",
    "detected"
  ]);

  const pnorm = prompts.prompts.find((item) => item.id === "P-norm");
  assert.ok(pnorm.template.includes("image|mermaid|svg|json"));
  assert.ok(pnorm.template.includes("If kind is json,"));

  const versionPattern = new RegExp(
    evalSchema.properties.chain_meta.properties.prompt_pack_version.pattern
  );
  assert.equal(
    evalSchema.properties.chain_meta.properties.prompt_pack_version.pattern,
    "^3\\.[0-9]+$"
  );
  assert.match(prompts.version, versionPattern);
  const report = prompts.prompts.find((item) => item.id === "P-report");
  const written = report.template.match(/"prompt_pack_version": "([^"]+)"/);
  assert.ok(written, "P-report must write chain_meta.prompt_pack_version");
  assert.equal(
    written[1],
    prompts.version,
    "P-report prompt_pack_version drifted from the root prompts.json version"
  );
  assert.match(written[1], versionPattern);
  assert.match(metrics, /prompt_pack_version is not a 3\.x version/);
  assert.ok(
    metrics.includes(`"prompt_pack_version": "${prompts.version}"`),
    "gold-echo prompt_pack_version drifted from the root prompts.json version"
  );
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