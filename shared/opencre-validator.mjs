// OpenCRE mapping paste-back validator. Runs in the browser and in Node.
// Pasted text is data only. It is never executed or inserted as HTML.

export const RESULT_SCHEMA_VERSION = "0.1.0";
export const REQUIREMENT_CHAR_LIMIT = 8000;
export const PASTE_BYTE_LIMIT = 256 * 1024;
export const MAX_NESTING_DEPTH = 32;
export const W_QUOTE_NOT_FOUND = "W_QUOTE_NOT_FOUND";
export const W_CATALOG_MISMATCH = "W_CATALOG_MISMATCH";

export const RELATIONSHIP_ENUM = [
  "equivalent",
  "source_narrower",
  "source_broader",
  "partial_overlap",
  "related",
  "contradictory",
  "no_match",
  "insufficient_evidence",
  "nearest_available"
];

export const RELATIONSHIP_LABELS = {
  equivalent: "Same obligation",
  source_narrower: "Your requirement is narrower than this CRE",
  source_broader: "Your requirement is broader than this CRE",
  partial_overlap: "Partly overlaps",
  related: "Related topic, not the same obligation",
  contradictory: "Conflicts with this CRE",
  no_match: "No suitable CRE found",
  insufficient_evidence: "Not enough evidence to decide",
  nearest_available: "Closest CRE, not equivalent"
};

export const THREATS_CROSSWALK = {
  equivalent: "exact_definition",
  source_narrower: "partial_overlap",
  source_broader: "partial_overlap",
  partial_overlap: "partial_overlap",
  related: "related",
  contradictory: "no_suitable_match",
  no_match: "no_suitable_match",
  insufficient_evidence: null,
  nearest_available: "nearest_available"
};

export const CLOSED_ACCOUNTABILITY_KEYS = [
  "accountable",
  "accountable_party",
  "accountable_parties",
  "accountable_persona",
  "responsible",
  "responsible_party",
  "responsible_parties",
  "persona",
  "persona_id",
  "persona_ids",
  "personas",
  "srf_persona",
  "srf_personas",
  "srf_role",
  "owner",
  "owners",
  "owned_by",
  "accountability",
  "accountability_assignment",
  "assigned_persona",
  "assigned_personas",
  "roca",
  "roca_owner",
  "roca_role",
  "authorized_by",
  "signs_residual_risk"
];

const CLOSED_KEY_SET = new Set(CLOSED_ACCOUNTABILITY_KEYS);
const FREE_TEXT_KEYS = new Set(["obligation_text", "rationale"]);

export function normalizeKey(key) {
  return String(key || "").trim().toLowerCase().replace(/[-\s]/g, "_");
}

export function buildAssignmentValues(personasDoc) {
  const values = [];
  (personasDoc.personas || []).forEach((persona) => {
    values.push(persona.id);
    values.push("srf.role." + persona.id);
    values.push(persona.name);
  });
  (personasDoc.sector_specializations || []).forEach((spec) => {
    values.push(spec.id);
    values.push(spec.name);
  });
  return values;
}

function error(code, message, extra) {
  const item = { level: "error", code, message };
  if (extra) Object.assign(item, extra);
  return item;
}

function warning(code, message, extra) {
  const item = { level: "warning", code, message };
  if (extra) Object.assign(item, extra);
  return item;
}

function stripFences(text) {
  const trimmed = String(text || "").trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1] : trimmed;
}

function isPlainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function parseJsonWithLocation(text) {
  try {
    return { value: JSON.parse(text) };
  } catch (err) {
    const message = String(err && err.message ? err.message : err);
    const isOverflow = (err && err.name === "RangeError") || /Maximum call stack/i.test(message);
    if (isOverflow) {
      return { error: err, schema: true, message };
    }
    const loc = message.match(/position\s+(\d+)/i);
    let line = null;
    let column = null;
    if (loc) {
      const pos = Number(loc[1]);
      const until = text.slice(0, pos);
      line = until.split("\n").length;
      column = until.length - until.lastIndexOf("\n");
    }
    return { error: err, line, column, message };
  }
}

function catalogIds(catalog) {
  const ids = new Set();
  (catalog.records || []).forEach((row) => ids.add(row.cre_id));
  return ids;
}

function catalogMeta(catalog) {
  const snap = catalog.snapshot || {};
  return {
    catalog_version: catalog.catalog_version,
    snapshot_sha256: snap.snapshot_sha256 || snap.canonical_sha256,
    canonical_sha256: snap.canonical_sha256,
    record_count: snap.record_count,
    retrieved_on: snap.retrieved_on
  };
}

function compactById(catalog) {
  const map = Object.create(null);
  (catalog.records || []).forEach((row) => {
    map[row.cre_id] = row;
  });
  return map;
}

export function evidenceParts(item) {
  if (typeof item === "string") return { kind: "quote", text: item };
  if (item && typeof item === "object") {
    if (typeof item.quote === "string") return { kind: "quote", text: item.quote };
    if (typeof item.pointer === "string") return { kind: "pointer", text: item.pointer };
  }
  return { kind: "invalid", text: "" };
}

function normalizeSpace(text) {
  return String(text || "").toLowerCase().replace(/\s+/g, " ").trim();
}

export function matchQuote(quote, haystacks) {
  const exact = haystacks.some((hay) => hay.indexOf(quote) !== -1);
  if (exact) return "exact";
  const folded = normalizeSpace(quote);
  if (!folded) return "missing";
  const loose = haystacks.some((hay) => normalizeSpace(hay).indexOf(folded) !== -1);
  if (loose) return "normalized";
  return "missing";
}

function scanStringValue(value, assignmentSet, path, key, hits) {
  if (typeof value !== "string") return;
  const trimmed = value.trim();
  if (trimmed && assignmentSet.has(trimmed)) {
    hits.push({ path: path, key: key, value: trimmed, reason: "value" });
  }
}

function findAccountability(node, assignmentSet, path, acc, depth) {
  if (acc.tooDeep) return;
  if (depth > MAX_NESTING_DEPTH) {
    acc.tooDeep = true;
    return;
  }
  if (Array.isArray(node)) {
    node.forEach((item, index) => {
      const here = path + "[" + index + "]";
      if (typeof item === "string") {
        scanStringValue(item, assignmentSet, here, "", acc.hits);
        return;
      }
      findAccountability(item, assignmentSet, here, acc, depth + 1);
    });
    return;
  }
  if (!isPlainObject(node)) {
    return;
  }
  Object.keys(node).forEach((key) => {
    if (acc.tooDeep) return;
    const normalized = normalizeKey(key);
    const here = path ? path + "." + key : key;
    if (CLOSED_KEY_SET.has(normalized)) {
      acc.hits.push({ path: here, key, reason: "key" });
    }
    const value = node[key];
    if (FREE_TEXT_KEYS.has(key) && typeof value === "string") {
      return;
    }
    if (key === "evidence") {
      scanEvidenceValue(value, assignmentSet, here, acc, depth + 1);
      return;
    }
    if (typeof value === "string") {
      scanStringValue(value, assignmentSet, here, key, acc.hits);
      return;
    }
    findAccountability(value, assignmentSet, here, acc, depth + 1);
  });
}

function scanEvidenceValue(value, assignmentSet, here, acc, depth) {
  if (acc.tooDeep) return;
  if (depth > MAX_NESTING_DEPTH) {
    acc.tooDeep = true;
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      const itemPath = here + "[" + index + "]";
      if (typeof item === "string") {
        return;
      }
      if (isPlainObject(item)) {
        scanEvidenceItem(item, assignmentSet, itemPath, acc, depth + 1);
        return;
      }
      findAccountability(item, assignmentSet, itemPath, acc, depth + 1);
    });
    return;
  }
  if (isPlainObject(value)) {
    scanEvidenceItem(value, assignmentSet, here, acc, depth);
    return;
  }
  if (typeof value === "string") {
    return;
  }
  findAccountability(value, assignmentSet, here, acc, depth);
}

function scanEvidenceItem(item, assignmentSet, itemPath, acc, depth) {
  if (acc.tooDeep) return;
  if (depth > MAX_NESTING_DEPTH) {
    acc.tooDeep = true;
    return;
  }
  Object.keys(item).forEach((nestedKey) => {
    if (acc.tooDeep) return;
    const nestedNorm = normalizeKey(nestedKey);
    const nestedPath = itemPath + "." + nestedKey;
    if (CLOSED_KEY_SET.has(nestedNorm)) {
      acc.hits.push({ path: nestedPath, key: nestedKey, reason: "key" });
    }
    const nestedVal = item[nestedKey];
    if ((nestedKey === "quote" || nestedKey === "pointer") && typeof nestedVal === "string") {
      return;
    }
    if (typeof nestedVal === "string") {
      scanStringValue(nestedVal, assignmentSet, nestedPath, nestedKey, acc.hits);
      return;
    }
    findAccountability(nestedVal, assignmentSet, nestedPath, acc, depth + 1);
  });
}

function isAcceptedRelationship(rel) {
  return rel !== "no_match" && rel !== "insufficient_evidence";
}

function schemaError(fields) {
  return error(
    "E_SCHEMA",
    "This JSON does not follow the expected answer format. The fields named below are missing or have the wrong type.",
    { fields: fields }
  );
}

function collectMappings(result, errors) {
  const mappings = [];
  if (!isPlainObject(result) || !Array.isArray(result.obligations)) {
    return mappings;
  }
  result.obligations.forEach((obligation, oIndex) => {
    const oPath = "obligations[" + oIndex + "]";
    if (!isPlainObject(obligation)) {
      errors.push(schemaError([oPath]));
      return;
    }
    const missing = [];
    if (typeof obligation.obligation_id !== "string" || !obligation.obligation_id.trim()) {
      missing.push(oPath + ".obligation_id");
    }
    if (typeof obligation.obligation_text !== "string" || !obligation.obligation_text.trim()) {
      missing.push(oPath + ".obligation_text");
    }
    if (!Array.isArray(obligation.mappings)) {
      missing.push(oPath + ".mappings");
    } else if (result.decision === "mapped" && obligation.mappings.length === 0) {
      missing.push(oPath + ".mappings");
    }
    if (missing.length) {
      errors.push(schemaError(missing));
    }
    if (!Array.isArray(obligation.mappings)) {
      return;
    }
    obligation.mappings.forEach((mapping, mIndex) => {
      const mPath = oPath + ".mappings[" + mIndex + "]";
      if (!isPlainObject(mapping)) {
        errors.push(schemaError([mPath]));
        return;
      }
      mappings.push({ mapping: mapping, obligation: obligation, path: mPath });
    });
  });
  return mappings;
}

function failedSchemaResult(warnings, quotes, bytes) {
  return {
    ok: false,
    parsed: null,
    errors: [schemaError(["nested structure"])],
    warnings: warnings || [],
    quotes: quotes || [],
    summary: "This JSON could not be checked.",
    bytes: bytes
  };
}

export function validateMappingResult(rawText, options) {
  try {
    return validateMappingResultInner(rawText, options);
  } catch (err) {
    return failedSchemaResult([], [], new TextEncoder().encode(String(rawText || "")).length);
  }
}

function validateMappingResultInner(rawText, options) {
  const opts = options || {};
  const catalog = opts.catalog;
  const assignmentValues = opts.assignmentValues || [];
  const requirementText = opts.requirementText || "";
  const errors = [];
  const warnings = [];
  const quotes = [];
  const bytes = new TextEncoder().encode(String(rawText || "")).length;
  if (bytes > PASTE_BYTE_LIMIT) {
    return {
      ok: false,
      parsed: null,
      errors: [error("E_JSON_PARSE", "This JSON is larger than the " + PASTE_BYTE_LIMIT + " byte limit.")],
      warnings,
      quotes,
      summary: "Paste exceeds size limit."
    };
  }
  const parsedAttempt = parseJsonWithLocation(stripFences(rawText));
  if (parsedAttempt.error) {
    if (parsedAttempt.schema) {
      return failedSchemaResult(warnings, quotes, bytes);
    }
    let message = "This is not valid JSON. If the model added code fences or notes, remove them and try again.";
    if (parsedAttempt.line) {
      message = "This is not valid JSON. Check line " + parsedAttempt.line + ", column " + parsedAttempt.column + ". If the model added code fences or notes, remove them and try again.";
    }
    return {
      ok: false,
      parsed: null,
      errors: [error("E_JSON_PARSE", message, { line: parsedAttempt.line, column: parsedAttempt.column })],
      warnings,
      quotes,
      summary: "JSON parse failed."
    };
  }
  const result = parsedAttempt.value;
  if (!isPlainObject(result)) {
    errors.push(schemaError(["object root"]));
  } else {
    const missing = [];
    if (typeof result.result_schema_version !== "string" || !result.result_schema_version) missing.push("result_schema_version");
    if (typeof result.catalog_version !== "string" || !result.catalog_version) missing.push("catalog_version");
    if (!["mapped", "no_match", "insufficient_evidence"].includes(result.decision)) missing.push("decision");
    if (!Array.isArray(result.obligations)) missing.push("obligations");
    if (missing.length) {
      errors.push(schemaError(missing));
    }
  }
  const assignmentSet = new Set(assignmentValues);
  const acc = { hits: [], tooDeep: false };
  if (isPlainObject(result) || Array.isArray(result)) {
    findAccountability(result, assignmentSet, "", acc, 0);
  }
  if (acc.tooDeep) {
    errors.push(schemaError(["nested structure"]));
  }
  if (acc.hits.length) {
    errors.push(error(
      "E_ACCOUNTABILITY_FIELD",
      "This answer includes an accountability assignment in the field named below, such as a persona, an accountable party or a ROCA role. A CRE mapping says what applies. It does not say who is accountable. Remove that field and check again.",
      { field: acc.hits[0].path, hits: acc.hits }
    ));
  }
  const meta = catalog ? catalogMeta(catalog) : {};
  if (isPlainObject(result) && catalog) {
    const namedHash = result.snapshot_sha256;
    const versionMismatch = result.catalog_version && result.catalog_version !== meta.catalog_version;
    const hashMismatch = namedHash && namedHash !== meta.snapshot_sha256 && namedHash !== meta.canonical_sha256;
    if (versionMismatch || hashMismatch) {
      warnings.push(warning(
        W_CATALOG_MISMATCH,
        "This answer names a different catalog version or snapshot than the one loaded here. Results may not match. Check the catalog version and snapshot hash."
      ));
    }
  }
  const ids = catalog ? catalogIds(catalog) : new Set();
  const byId = catalog ? compactById(catalog) : {};
  const mappings = isPlainObject(result) ? collectMappings(result, errors) : [];
  if (isPlainObject(result) && result.decision === "mapped" && mappings.length === 0) {
    errors.push(error("E_DECISION_CONFLICT", "This answer says mapped, but it lists no CRE mappings. Ask the model to correct it."));
  }
  if (isPlainObject(result) && result.decision === "mapped" && mappings.length && mappings.every((row) => row.mapping && !isAcceptedRelationship(row.mapping.relationship))) {
    errors.push(error("E_DECISION_CONFLICT", "This answer says mapped, but every relationship is no match or not enough evidence. Ask the model to correct it."));
  }
  if (isPlainObject(result) && (result.decision === "no_match" || result.decision === "insufficient_evidence")) {
    const accepted = mappings.filter((row) => row.mapping && isAcceptedRelationship(row.mapping.relationship));
    if (accepted.length) {
      errors.push(error("E_DECISION_CONFLICT", "This answer says no match or not enough evidence, but it also lists a CRE as mapped. Ask the model to correct it."));
    }
  }
  mappings.forEach((row) => {
    const mapping = row.mapping;
    if (!mapping || typeof mapping !== "object") {
      errors.push(error("E_SCHEMA", "This JSON does not follow the expected answer format. The fields named below are missing or have the wrong type.", { fields: [row.path] }));
      return;
    }
    if (typeof mapping.cre_id !== "string" || !/^[0-9]{3}-[0-9]{3}$/.test(mapping.cre_id) || (ids.size && !ids.has(mapping.cre_id))) {
      errors.push(error("E_UNKNOWN_CRE_ID", "Unknown CRE ID: not in this catalog. The model named a CRE ID that this snapshot does not contain.", { cre_id: mapping.cre_id, path: row.path }));
    }
    if (!RELATIONSHIP_ENUM.includes(mapping.relationship)) {
      errors.push(error("E_RELATIONSHIP_ENUM", "This relationship label is not one of the allowed labels. Allowed labels are listed below.", { path: row.path, allowed: RELATIONSHIP_ENUM }));
    }
    if (typeof mapping.rationale !== "string" || !mapping.rationale.trim()) {
      errors.push(error("E_MISSING_RATIONALE", "This mapping has no rationale. Ask the model to explain why it chose this CRE.", { path: row.path }));
    }
    if (!Array.isArray(mapping.evidence) || mapping.evidence.length === 0) {
      errors.push(error("E_MISSING_EVIDENCE", "This mapping has no evidence. Ask the model to quote the words from your requirement that support it.", { path: row.path }));
    } else {
      const obligationText = row.obligation && row.obligation.obligation_text ? row.obligation.obligation_text : "";
      const cre = byId[mapping.cre_id] || {};
      const haystacks = [obligationText, requirementText, cre.title || "", cre.scope || ""].filter(Boolean);
      mapping.evidence.forEach((item, eIndex) => {
        const part = evidenceParts(item);
        if (part.kind === "invalid" || !part.text.trim()) {
          errors.push(error("E_MISSING_EVIDENCE", "This mapping has no evidence. Ask the model to quote the words from your requirement that support it.", { path: row.path + ".evidence[" + eIndex + "]" }));
          return;
        }
        if (part.kind === "pointer") {
          quotes.push({
            path: row.path + ".evidence[" + eIndex + "]",
            kind: "pointer",
            text: part.text,
            label: "Pointer evidence, not a quote"
          });
          return;
        }
        const match = matchQuote(part.text, haystacks);
        let label = "Quote not found in your requirement text or the CRE name or path";
        if (match === "exact") label = haystacks.slice(0, 1).some((hay) => hay.indexOf(part.text) !== -1) && (obligationText.indexOf(part.text) !== -1 || requirementText.indexOf(part.text) !== -1)
          ? "Quote found in your requirement text"
          : "Quote found in the CRE name or hierarchy path";
        if (match === "exact" && obligationText.indexOf(part.text) === -1 && requirementText.indexOf(part.text) === -1) {
          label = "Quote found in the CRE name or hierarchy path";
        }
        if (match === "normalized") label = "Quote found after spacing and letter case were ignored";
        if (match === "missing") {
          warnings.push(warning(W_QUOTE_NOT_FOUND, label, { path: row.path + ".evidence[" + eIndex + "]", quote: part.text }));
        }
        quotes.push({ path: row.path + ".evidence[" + eIndex + "]", kind: "quote", text: part.text, match, label });
      });
    }
  });
  const ok = errors.length === 0;
  const unknown = errors.filter((item) => item.code === "E_UNKNOWN_CRE_ID").length;
  const quoteMissing = warnings.filter((item) => item.code === W_QUOTE_NOT_FOUND).length;
  const passed = mappings.length - unknown;
  const summary = "Checked " + mappings.length + " mapping" + (mappings.length === 1 ? "" : "s") + ": " +
    Math.max(0, passed) + " passed" +
    (unknown ? ", " + unknown + " unknown CRE ID" : "") +
    (quoteMissing ? ", " + quoteMissing + " quote not found" : "") +
    (errors.length ? ", " + errors.length + " error" + (errors.length === 1 ? "" : "s") : "") + ".";
  return { ok, parsed: result, errors, warnings, quotes, summary, bytes };
}

export function checkedResultExport(payload) {
  return {
    export_kind: "opencre-mapping-checked-result",
    export_schema_version: "0.1.0",
    checked_at: payload.checked_at,
    snapshot: payload.snapshot,
    pasted_result: payload.pasted_result,
    check: {
      ok: payload.check.ok,
      errors: payload.check.errors,
      warnings: payload.check.warnings,
      quotes: payload.check.quotes,
      summary: payload.check.summary
    }
  };
}
