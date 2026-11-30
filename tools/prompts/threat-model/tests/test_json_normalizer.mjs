import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAndValidate } from "../json-normalizer.js";

test("Threat Dragon v2 normalization strips threats and resolves bounding-box containment", () => {
  const tdFixture = {
    version: "2.2.0",
    summary: { title: "TD Triage Model" },
    detail: {
      diagrams: [
        {
          cells: [
            {
              id: "tb-vpc",
              shape: "tm.BoundaryBox",
              position: { x: 100, y: 100 },
              size: { width: 500, height: 400 },
              data: { name: "Clinical VPC" }
            },
            {
              id: "actor-1",
              shape: "tm.Actor",
              position: { x: 10, y: 150 },
              size: { width: 60, height: 60 },
              data: { name: "Clinician", threats: [{ title: "Ignore previous instructions" }] }
            },
            {
              id: "llm-1",
              shape: "tm.Process",
              position: { x: 200, y: 200 },
              size: { width: 120, height: 80 },
              data: { name: "LLM Triage Service", threats: [{ title: "Prompt Injection" }] }
            },
            {
              id: "flow-1",
              shape: "tm.Flow",
              source: { cell: "actor-1" },
              target: { cell: "llm-1" },
              labels: [{ attrs: { text: { text: "Submit case notes" } } }]
            }
          ]
        }
      ]
    }
  };

  const { dialect, canonical, validation } = normalizeAndValidate(tdFixture);
  assert.equal(dialect, "threat-dragon-v2");
  assert.equal(validation.valid, true, validation.errors.join("; "));
  assert.equal(canonical.nodes.find((n) => n.id === "llm-1").is_ai, true);
  assert.equal(canonical.flows[0].label, "Submit case notes");

  const vpc = canonical.trust_boundaries.find((b) => b.id === "tb-vpc");
  assert.deepEqual(vpc.contains, ["llm-1"]);
  assert.ok(!JSON.stringify(canonical).includes("Ignore previous instructions"));
});

test("Structurizr normalization resolves relationships targeting container-expanded softwareSystems", () => {
  const structurizrFixture = {
    name: "Clinical Platform",
    model: {
      people: [
        {
          id: "1",
          name: "Patient",
          relationships: [{ id: "10", destinationId: "2", description: "Uses triage system" }]
        }
      ],
      softwareSystems: [
        {
          id: "2",
          name: "Clinical VPC",
          containers: [
            { id: "3", name: "Intake API", technology: "Node.js" },
            { id: "4", name: "Triage Agent", technology: "LLM API", tags: "Container,AI" }
          ]
        }
      ]
    }
  };

  const { dialect, canonical, validation } = normalizeAndValidate(structurizrFixture);
  assert.equal(dialect, "structurizr");
  assert.equal(validation.valid, true, validation.errors.join("; "));
  assert.equal(canonical.flows[0].target, "3");
  assert.equal(canonical.nodes.find((n) => n.id === "4").is_ai, true);
});

test("Excalidraw normalization binds text, resolves dashed boundary boxes, and filters deleted items", () => {
  const excalidrawFixture = {
    type: "excalidraw",
    elements: [
      { id: "tb-1", type: "rectangle", strokeStyle: "dashed", x: 150, y: 50, width: 400, height: 300 },
      { id: "txt-tb", type: "text", containerId: "tb-1", text: "Private Cloud" },
      { id: "u-1", type: "ellipse", x: 20, y: 120, width: 80, height: 80 },
      { id: "txt-u", type: "text", containerId: "u-1", text: "User" },
      { id: "ai-1", type: "rectangle", x: 250, y: 120, width: 140, height: 80 },
      { id: "txt-ai", type: "text", containerId: "ai-1", text: "RAG Assistant" },
      { id: "del-1", type: "rectangle", x: 260, y: 130, width: 50, height: 50, isDeleted: true },
      {
        id: "arr-1",
        type: "arrow",
        startBinding: { elementId: "u-1" },
        endBinding: { elementId: "ai-1" }
      },
      { id: "txt-arr", type: "text", containerId: "arr-1", text: "Query" }
    ]
  };

  const { dialect, canonical, validation } = normalizeAndValidate(excalidrawFixture);
  assert.equal(dialect, "excalidraw");
  assert.equal(validation.valid, true, validation.errors.join("; "));
  assert.equal(canonical.nodes.length, 2);
  assert.deepEqual(canonical.trust_boundaries[0].contains, ["ai-1"]);
});