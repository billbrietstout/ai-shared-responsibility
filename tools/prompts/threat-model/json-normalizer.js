/**
 * Zero-dependency normalizer and referential validator for AI Shared Responsibility
 * system representation JSON inputs.
 *
 * Supports:
 *  - Canonical representation JSON
 *  - OWASP Threat Dragon v2.x (.json)
 *  - Structurizr workspace JSON (workspace.json)
 *  - Excalidraw (.excalidraw)
 *  - Generic node/edge graph JSON (React Flow / JointJS)
 */

const VALID_NODE_KINDS = new Set([
  "actor",
  "process",
  "data_store",
  "ai_component",
  "external_entity"
]);

const AI_KEYWORD_REGEX =
  /\b(llm|large language model|foundation model|gpt|claude|gemini|llama|mistral|agent|rag|vector|embedding|inference|copilot|model api|mcp)\b/i;

function slugId(raw, fallbackPrefix, index) {
  if (typeof raw === "string" && /^[a-zA-Z0-9._:-]+$/.test(raw.trim())) {
    return raw.trim();
  }
  if (typeof raw === "string" && raw.trim().length > 0) {
    const cleaned = raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._:-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (cleaned) return cleaned;
  }
  return `${fallbackPrefix}-${String(index + 1).padStart(2, "0")}`;
}

function inferIsAi(label = "", technology = "", tags = "") {
  return AI_KEYWORD_REGEX.test(`${label} ${technology} ${tags}`);
}

function pointInsideBox(pt, box) {
  if (!pt || !box) return false;
  return (
    pt.x >= box.x &&
    pt.x <= box.x + box.width &&
    pt.y >= box.y &&
    pt.y <= box.y + box.height
  );
}

/**
 * Detects which JSON dialect a parsed object represents.
 */
export function detectDialect(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return "unknown";
  }
  if (raw.representation && typeof raw.representation === "object") {
    return detectDialect(raw.representation);
  }
  if (Array.isArray(raw.nodes) && Array.isArray(raw.flows)) {
    return "canonical";
  }
  if (
    raw.detail &&
    Array.isArray(raw.detail.diagrams) &&
    raw.detail.diagrams.some((d) => Array.isArray(d.cells))
  ) {
    return "threat-dragon-v2";
  }
  if (raw.model && typeof raw.model === "object" && (raw.model.softwareSystems || raw.model.people)) {
    return "structurizr";
  }
  if (raw.type === "excalidraw" && Array.isArray(raw.elements)) {
    return "excalidraw";
  }
  if (Array.isArray(raw.nodes) && Array.isArray(raw.edges)) {
    return "graph-json";
  }
  return "unknown";
}

/**
 * Normalizes OWASP Threat Dragon v2.x JSON into canonical representation JSON.
 * Intentionally strips embedded cell.data.threats[] to prevent biased elicitation.
 */
export function normalizeThreatDragon(raw) {
  const diagrams = raw?.detail?.diagrams || [];
  const nodes = [];
  const flows = [];
  const trust_boundaries = [];
  const seenNodeIds = new Set();

  diagrams.forEach((diagram, dIdx) => {
    const cells = Array.isArray(diagram.cells) ? diagram.cells : [];
    const nodeCenters = new Map();
    const boundaryBoxes = [];

    // First pass: extract non-flow nodes and boundary geometry
    cells.forEach((cell, cIdx) => {
      const shape = cell.shape || cell.data?.type || "";
      const data = cell.data || {};
      const id = slugId(cell.id, `td-cell-${dIdx}`, cIdx);
      const label =
        (typeof data.name === "string" && data.name.trim()) ||
        (typeof cell.attrs?.text?.text === "string" && cell.attrs.text.text.trim()) ||
        id;

      if (shape === "tm.Flow" || cell.source || cell.target) {
        return;
      }

      const pos = cell.position;
      const size = cell.size;
      const hasGeom =
        pos &&
        size &&
        typeof pos.x === "number" &&
        typeof pos.y === "number" &&
        typeof size.width === "number" &&
        typeof size.height === "number";

      if (shape === "tm.Boundary" || shape === "tm.BoundaryBox" || data.isTrustBoundary) {
        const boundaryObj = { id, label, contains: [] };
        trust_boundaries.push(boundaryObj);
        if (hasGeom) {
          boundaryBoxes.push({
            boundary: boundaryObj,
            box: { x: pos.x, y: pos.y, width: size.width, height: size.height }
          });
        }
        return;
      }

      let kind = "process";
      if (shape === "tm.Actor") kind = "actor";
      else if (shape === "tm.Store") kind = "data_store";

      const is_ai = inferIsAi(label, data.description || "");
      if (is_ai && kind === "process") kind = "ai_component";

      if (!seenNodeIds.has(id)) {
        seenNodeIds.add(id);
        nodes.push({
          id,
          label,
          kind,
          is_ai,
          ...(is_ai ? { ai_role: "llm" } : {}),
          ...(data.description ? { notes: String(data.description).trim() } : {})
        });
        if (hasGeom) {
          nodeCenters.set(id, {
            x: pos.x + size.width / 2,
            y: pos.y + size.height / 2
          });
        }
      }
    });

    // Assign nodes to enclosing boundary boxes when geometry is present
    boundaryBoxes.forEach(({ boundary, box }) => {
      nodeCenters.forEach((center, nodeId) => {
        if (pointInsideBox(center, box) && !boundary.contains.includes(nodeId)) {
          boundary.contains.push(nodeId);
        }
      });
    });

    // Second pass: extract directed flows
    cells.forEach((cell, cIdx) => {
      const shape = cell.shape || cell.data?.type || "";
      if (shape !== "tm.Flow" && !cell.source && !cell.target) return;

      const data = cell.data || {};
      const id = slugId(cell.id, `td-flow-${dIdx}`, cIdx);
      const source = slugId(cell.source?.cell || cell.source, "unknown-src", cIdx);
      const target = slugId(cell.target?.cell || cell.target, "unknown-dst", cIdx);
      const label =
        (typeof data.name === "string" && data.name.trim()) ||
        (Array.isArray(cell.labels) && cell.labels[0]?.attrs?.text?.text?.trim()) ||
        (typeof cell.label === "string" && cell.label.trim()) ||
        `Flow ${id}`;

      flows.push({
        id,
        source,
        target,
        label,
        ...(data.protocol ? { protocol: String(data.protocol) } : {}),
        ...(data.description ? { notes: String(data.description).trim() } : {})
      });
    });
  });

  return {
    representation_meta: {
      title: raw?.summary?.title || "Threat Dragon Imported System",
      version: raw?.version || "2.0",
      ...(raw?.summary?.description ? { description: raw.summary.description } : {}),
      source_dialect: "threat-dragon-v2"
    },
    trust_boundaries,
    nodes,
    flows
  };
}

/**
 * Normalizes Structurizr workspace.json into canonical representation JSON.
 */
export function normalizeStructurizr(raw) {
  const model = raw?.model || {};
  const nodes = [];
  const rawFlows = [];
  const trust_boundaries = [];
  const boundaryMap = new Map();
  const seenNodeIds = new Set();
  // Maps container-expanded softwareSystem IDs to their primary/first container ID
  const expandedSystemPrimaryTarget = new Map();

  const registerBoundaryMember = (boundaryName, memberId) => {
    if (!boundaryName) return;
    const bId = slugId(`tb-${boundaryName}`, "tb", boundaryMap.size);
    if (!boundaryMap.has(bId)) {
      boundaryMap.set(bId, { id: bId, label: boundaryName, contains: [] });
    }
    const entry = boundaryMap.get(bId);
    if (!entry.contains.includes(memberId)) {
      entry.contains.push(memberId);
    }
  };

  const collectRelationships = (rels = [], fallbackSourceId = null) => {
    rels.forEach((rel, idx) => {
      const srcRaw = rel.sourceId || fallbackSourceId;
      const dstRaw = rel.destinationId;
      if (!srcRaw || !dstRaw) return;
      const id = slugId(rel.id, `rel-${srcRaw}`, idx);
      rawFlows.push({
        id,
        source: slugId(srcRaw, "src", idx),
        target: slugId(dstRaw, "dst", idx),
        label: rel.description || `Connection to ${dstRaw}`,
        ...(rel.technology ? { protocol: rel.technology } : {})
      });
    });
  };

  // People -> Actors
  (model.people || []).forEach((person, idx) => {
    const id = slugId(person.id, "person", idx);
    if (!seenNodeIds.has(id)) {
      seenNodeIds.add(id);
      nodes.push({
        id,
        label: person.name || id,
        kind: "actor",
        is_ai: false,
        ...(person.description ? { notes: person.description } : {})
      });
    }
    if (person.location === "External") {
      registerBoundaryMember("External Boundary", id);
    }
    collectRelationships(person.relationships, id);
  });

  // Software Systems, Containers & Components
  (model.softwareSystems || []).forEach((sys, sIdx) => {
    const sysId = slugId(sys.id, "sys", sIdx);
    const containers = Array.isArray(sys.containers) ? sys.containers : [];

    if (containers.length === 0) {
      const is_ai = inferIsAi(sys.name, sys.description || "", sys.tags || "");
      const kind =
        sys.location === "External"
          ? "external_entity"
          : is_ai
            ? "ai_component"
            : "process";

      if (!seenNodeIds.has(sysId)) {
        seenNodeIds.add(sysId);
        nodes.push({
          id: sysId,
          label: sys.name || sysId,
          kind,
          is_ai,
          ...(is_ai ? { ai_role: "llm" } : {}),
          ...(sys.description ? { notes: sys.description } : {})
        });
      }
      if (sys.location === "External") {
        registerBoundaryMember("External Boundary", sysId);
      }
      collectRelationships(sys.relationships, sysId);
    } else {
      containers.forEach((cont, cIdx) => {
        const cId = slugId(cont.id, `cont-${sysId}`, cIdx);
        if (cIdx === 0) {
          expandedSystemPrimaryTarget.set(sysId, cId);
        }
        const tags = String(cont.tags || "");
        const tech = String(cont.technology || "");
        const is_ai = inferIsAi(cont.name, tech, tags);
        const isStore = /\b(database|db|store|storage|bucket|queue|cache|redis|postgres|s3)\b/i.test(
          `${cont.name} ${tech} ${tags}`
        );

        let kind = "process";
        if (is_ai) kind = "ai_component";
        else if (isStore) kind = "data_store";

        if (!seenNodeIds.has(cId)) {
          seenNodeIds.add(cId);
          nodes.push({
            id: cId,
            label: cont.name || cId,
            kind,
            is_ai,
            ...(is_ai ? { ai_role: "llm" } : {}),
            ...(tech ? { technology: tech } : {}),
            ...(cont.description ? { notes: cont.description } : {})
          });
        }
        registerBoundaryMember(sys.name || sysId, cId);
        collectRelationships(cont.relationships, cId);
      });
      collectRelationships(sys.relationships, expandedSystemPrimaryTarget.get(sysId));
    }
  });

  // Top-level model.relationships[] (newer Structurizr exports)
  collectRelationships(model.relationships || []);

  // Re-route relationships that targeted a container-expanded softwareSystem ID
  const flows = rawFlows.map((f) => ({
    ...f,
    source: expandedSystemPrimaryTarget.get(f.source) || f.source,
    target: expandedSystemPrimaryTarget.get(f.target) || f.target
  }));

  boundaryMap.forEach((b) => trust_boundaries.push(b));

  return {
    representation_meta: {
      title: raw?.name || "Structurizr Imported System",
      version: raw?.version || "1.0",
      ...(raw?.description ? { description: raw.description } : {}),
      source_dialect: "structurizr"
    },
    trust_boundaries,
    nodes,
    flows
  };
}

/**
 * Normalizes Excalidraw (.excalidraw) JSON into canonical representation JSON.
 */
export function normalizeExcalidraw(raw) {
  const elements = (raw?.elements || []).filter((el) => el && el.isDeleted !== true);
  const textByContainer = new Map();

  elements.forEach((el) => {
    if (el.type === "text" && el.containerId && typeof el.text === "string") {
      const existing = textByContainer.get(el.containerId);
      textByContainer.set(
        el.containerId,
        existing ? `${existing} ${el.text.trim()}` : el.text.trim()
      );
    }
  });

  const nodes = [];
  const flows = [];
  const trust_boundaries = [];
  const nodeCenters = new Map();
  const boundaryBoxes = [];

  elements.forEach((el, idx) => {
    if (!["rectangle", "ellipse", "diamond"].includes(el.type)) return;

    const id = slugId(el.id, "exc-node", idx);
    const label = textByContainer.get(el.id) || id;
    const hasGeom =
      typeof el.x === "number" &&
      typeof el.y === "number" &&
      typeof el.width === "number" &&
      typeof el.height === "number";

    if (el.type === "rectangle" && el.strokeStyle === "dashed" && el.width >= 300) {
      const boundaryObj = { id, label, contains: [] };
      trust_boundaries.push(boundaryObj);
      if (hasGeom) {
        boundaryBoxes.push({
          boundary: boundaryObj,
          box: { x: el.x, y: el.y, width: el.width, height: el.height }
        });
      }
      return;
    }

    let kind = "process";
    if (el.type === "ellipse") kind = "actor";
    else if (el.type === "diamond") kind = "data_store";

    const is_ai = inferIsAi(label);
    if (is_ai && kind === "process") kind = "ai_component";

    nodes.push({
      id,
      label,
      kind,
      is_ai,
      ...(is_ai ? { ai_role: "llm" } : {})
    });

    if (hasGeom) {
      nodeCenters.set(id, {
        x: el.x + el.width / 2,
        y: el.y + el.height / 2
      });
    }
  });

  boundaryBoxes.forEach(({ boundary, box }) => {
    nodeCenters.forEach((center, nodeId) => {
      if (pointInsideBox(center, box) && !boundary.contains.includes(nodeId)) {
        boundary.contains.push(nodeId);
      }
    });
  });

  elements.forEach((el, idx) => {
    if (el.type !== "arrow") return;
    const srcRaw = el.startBinding?.elementId;
    const dstRaw = el.endBinding?.elementId;
    if (!srcRaw || !dstRaw) return;

    const id = slugId(el.id, "exc-flow", idx);
    const source = slugId(srcRaw, "exc-src", idx);
    const target = slugId(dstRaw, "exc-dst", idx);
    const label = textByContainer.get(el.id) || `Flow ${idx + 1}`;

    flows.push({
      id,
      source,
      target,
      label
    });
  });

  return {
    representation_meta: {
      title: "Excalidraw Imported System",
      version: "1.0",
      source_dialect: "excalidraw"
    },
    trust_boundaries,
    nodes,
    flows
  };
}

/**
 * Normalizes generic { nodes, edges } graph JSON (e.g., React Flow).
 */
export function normalizeGenericGraph(raw) {
  const nodes = (raw.nodes || []).map((n, idx) => {
    const id = slugId(n.id, "node", idx);
    const label = n.label || n.data?.label || id;
    const rawKind = n.kind || n.type;
    const is_ai = typeof n.is_ai === "boolean" ? n.is_ai : inferIsAi(label, n.technology || "");
    const kind = VALID_NODE_KINDS.has(rawKind)
      ? rawKind
      : is_ai
        ? "ai_component"
        : "process";

    return {
      id,
      label,
      kind,
      is_ai,
      ...(is_ai ? { ai_role: n.ai_role || "llm" } : {})
    };
  });

  const flows = (raw.edges || []).map((e, idx) => ({
    id: slugId(e.id, "flow", idx),
    source: slugId(e.source, "src", idx),
    target: slugId(e.target, "dst", idx),
    label: e.label || e.data?.label || `Flow ${idx + 1}`
  }));

  return {
    representation_meta: {
      title: raw?.title || "Imported Graph System",
      version: "1.0",
      source_dialect: "graph-json"
    },
    trust_boundaries: Array.isArray(raw.trust_boundaries) ? raw.trust_boundaries : [],
    nodes,
    flows
  };
}

/**
 * Validates referential integrity, boundary cycles, and structural rules on canonical JSON.
 */
export function validateCanonicalRepresentation(doc) {
  const errors = [];
  const warnings = [];

  if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
    return { valid: false, errors: ["Root JSON value must be an object."], warnings };
  }

  if (!Array.isArray(doc.nodes) || doc.nodes.length === 0) {
    errors.push("'nodes' must be a non-empty array.");
  }
  if (!Array.isArray(doc.flows)) {
    errors.push("'flows' must be an array.");
  }

  const nodeIds = new Set();
  const duplicateIds = new Set();

  if (Array.isArray(doc.nodes)) {
    doc.nodes.forEach((node, idx) => {
      if (!node || typeof node !== "object") {
        errors.push(`nodes[${idx}] must be an object.`);
        return;
      }
      if (!node.id || typeof node.id !== "string") {
        errors.push(`nodes[${idx}] is missing a valid string 'id'.`);
      } else if (nodeIds.has(node.id)) {
        duplicateIds.add(node.id);
      } else {
        nodeIds.add(node.id);
      }

      if (!node.label || typeof node.label !== "string") {
        errors.push(`nodes[${idx}] (${node.id || "unnamed"}) is missing 'label'.`);
      }
      if (!VALID_NODE_KINDS.has(node.kind)) {
        errors.push(
          `nodes[${idx}] (${node.id}) has invalid kind '${node.kind}'. Expected one of: ${[
            ...VALID_NODE_KINDS
          ].join(", ")}.`
        );
      }
      if (typeof node.is_ai !== "boolean") {
        errors.push(`nodes[${idx}] (${node.id}) must declare boolean 'is_ai'.`);
      }
    });
  }

  duplicateIds.forEach((id) => errors.push(`Duplicate node id detected: '${id}'.`));

  const boundaryIds = new Set();
  const boundaryChildren = new Map();

  if (Array.isArray(doc.trust_boundaries)) {
    doc.trust_boundaries.forEach((tb, idx) => {
      if (!tb.id || typeof tb.id !== "string") {
        errors.push(`trust_boundaries[${idx}] is missing string 'id'.`);
      } else if (boundaryIds.has(tb.id)) {
        errors.push(`Duplicate trust_boundary id detected: '${tb.id}'.`);
      } else {
        boundaryIds.add(tb.id);
        boundaryChildren.set(tb.id, Array.isArray(tb.contains) ? tb.contains : []);
      }
    });

    doc.trust_boundaries.forEach((tb, idx) => {
      if (!Array.isArray(tb.contains)) {
        errors.push(`trust_boundaries[${idx}] (${tb.id}) must have a 'contains' array.`);
      } else {
        tb.contains.forEach((memberId) => {
          if (!nodeIds.has(memberId) && !boundaryIds.has(memberId)) {
            errors.push(
              `trust_boundaries[${idx}] (${tb.id}) references unknown node or boundary id '${memberId}' in 'contains'.`
            );
          }
        });
      }
    });

    // Cycle check for nested trust boundaries
    const visiting = new Set();
    const visited = new Set();
    const hasCycle = (bId) => {
      if (visiting.has(bId)) return true;
      if (visited.has(bId)) return false;
      visiting.add(bId);
      for (const child of boundaryChildren.get(bId) || []) {
        if (boundaryIds.has(child) && hasCycle(child)) return true;
      }
      visiting.delete(bId);
      visited.add(bId);
      return false;
    };
    for (const bId of boundaryIds) {
      if (hasCycle(bId)) {
        errors.push(`Nested trust_boundaries cycle detected involving '${bId}'.`);
        break;
      }
    }
  }

  if (!Array.isArray(doc.trust_boundaries) || doc.trust_boundaries.length === 0) {
    warnings.push(
      "No trust_boundaries defined; P-inventory will set inventory.missing_trust_boundaries = true."
    );
  }

  const flowIds = new Set();
  if (Array.isArray(doc.flows)) {
    doc.flows.forEach((flow, idx) => {
      if (!flow.id || typeof flow.id !== "string") {
        errors.push(`flows[${idx}] is missing string 'id'.`);
      } else if (flowIds.has(flow.id)) {
        errors.push(`Duplicate flow id detected: '${flow.id}'.`);
      } else {
        flowIds.add(flow.id);
      }

      if (!nodeIds.has(flow.source)) {
        errors.push(`flows[${idx}] (${flow.id}) source '${flow.source}' does not match any node id.`);
      }
      if (!nodeIds.has(flow.target)) {
        errors.push(`flows[${idx}] (${flow.id}) target '${flow.target}' does not match any node id.`);
      }
      if (!flow.label || typeof flow.label !== "string") {
        errors.push(`flows[${idx}] (${flow.id}) is missing string 'label'.`);
      }

      // Always validate crosses_boundary references, even when trust_boundaries is empty
      if (flow.crosses_boundary) {
        const parts = String(flow.crosses_boundary)
          .split("->")
          .map((s) => s.trim())
          .filter(Boolean);
        parts.forEach((bRef) => {
          if (!boundaryIds.has(bRef)) {
            errors.push(
              `flows[${idx}] (${flow.id}) crosses_boundary references unknown boundary '${bRef}'.`
            );
          }
        });
      }
    });
  }

  if (Array.isArray(doc.nodes) && !doc.nodes.some((n) => n && n.is_ai === true)) {
    warnings.push(
      "No nodes have is_ai: true; PHANTOM-B will be marked not_applicable under default if_no_ai_nodes."
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Entry point: accepts a JSON string or parsed object, auto-detects dialect,
 * normalizes to canonical format, and runs validation.
 */
export function normalizeAndValidate(input) {
  let parsed = input;
  if (typeof input === "string") {
    try {
      parsed = JSON.parse(input);
    } catch (err) {
      return {
        dialect: "invalid-json",
        canonical: null,
        validation: { valid: false, errors: [`JSON syntax error: ${err.message}`], warnings: [] }
      };
    }
  }

  const target =
    parsed && typeof parsed === "object" && parsed.representation && typeof parsed.representation === "object"
      ? parsed.representation
      : parsed;

  const dialect = detectDialect(target);
  let canonical;

  switch (dialect) {
    case "canonical":
      canonical = target;
      break;
    case "threat-dragon-v2":
      canonical = normalizeThreatDragon(target);
      break;
    case "structurizr":
      canonical = normalizeStructurizr(target);
      break;
    case "excalidraw":
      canonical = normalizeExcalidraw(target);
      break;
    case "graph-json":
      canonical = normalizeGenericGraph(target);
      break;
    default:
      return {
        dialect: "unknown",
        canonical: null,
        validation: {
          valid: false,
          errors: [
            "Unrecognized JSON representation structure. Expected canonical { nodes, flows }, OWASP Threat Dragon v2, Structurizr workspace.json, Excalidraw, or { nodes, edges }."
          ],
          warnings: []
        }
      };
  }

  const validation = validateCanonicalRepresentation(canonical);
  return { dialect, canonical, validation };
}