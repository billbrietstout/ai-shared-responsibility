import { buildIndex, rankWithOverflow } from "/shared/opencre-lexical.mjs";
import {
  RELATIONSHIP_ENUM,
  RELATIONSHIP_LABELS,
  REQUIREMENT_CHAR_LIMIT,
  buildAssignmentValues,
  checkedResultExport,
  validateMappingResult
} from "/shared/opencre-validator.mjs";

const EXAMPLES = [
  "Generate a new session token after authentication.",
  "Keep audit records of privileged actions so they can be reviewed.",
  "Protect applications against injection in model output."
];

const state = {
  catalog: null,
  index: null,
  assignmentValues: [],
  included: [],
  extraIds: [],
  lastPrompt: "",
  checked: null,
  previousChecked: null,
  previousPaste: null,
  previousLoadedFile: "",
  pendingPaste: null,
  pendingAction: null,
  pendingFileName: null,
  loadedFileName: "",
  fileBytes: 0
};

const $ = (id) => document.getElementById(id);

function retrievedLabel(iso) {
  if (!iso) return "";
  const day = iso.slice(0, 10);
  const [year, month, date] = day.split("-");
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return months[Number(month) - 1] + " " + Number(date) + ", " + year;
}

function setStatus(el, text, alert) {
  el.textContent = text || "";
  el.setAttribute("role", alert ? "alert" : "status");
}

function currentMode() {
  const checked = document.querySelector("input[name='om-mode']:checked");
  return checked ? checked.value : "A";
}

function candidateCount() {
  const value = Number($("om-count").value || 15);
  return Math.max(10, Math.min(20, value));
}

function requirementText() {
  return $("om-requirement").value.trim();
}

function catalogRecord(creId) {
  return (state.catalog.records || []).find((row) => row.cre_id === creId) || null;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function resetPending() {
  state.pendingPaste = null;
  state.pendingAction = null;
  state.pendingFileName = null;
}

function setDownloadEnabled(on) {
  const btn = $("om-download-checked");
  if (btn) btn.disabled = !on;
  const help = $("om-download-help");
  if (help) help.hidden = !!on;
}

function setLoadedFileLabel(name) {
  state.loadedFileName = name || "";
  const label = $("om-loaded-file");
  if (!label) return;
  if (state.loadedFileName) {
    label.hidden = false;
    label.textContent = state.loadedFileName;
  } else {
    label.hidden = true;
    label.textContent = "";
  }
}

function mappingBasePath(oIndex, mIndex) {
  return "obligations[" + oIndex + "].mappings[" + mIndex + "]";
}

function pathBelongsTo(itemPath, basePath) {
  if (!itemPath || !basePath) return false;
  return itemPath === basePath || itemPath.indexOf(basePath + ".") === 0;
}

function isPlainMapping(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isDocumentLevelIssue(item, cards) {
  if (!item) return true;
  if (item.code === "E_ACCOUNTABILITY_FIELD" || item.code === "E_DECISION_CONFLICT" || item.code === "E_JSON_PARSE") {
    return true;
  }
  if ((cards || []).some((card) => issueBelongsToMapping(item, card.path))) return false;
  return true;
}

function issueBelongsToMapping(item, basePath) {
  if (!item || item.code === "E_ACCOUNTABILITY_FIELD" || item.code === "E_DECISION_CONFLICT") return false;
  if (pathBelongsTo(item.path, basePath)) return true;
  if (Array.isArray(item.fields) && item.fields.some((field) => pathBelongsTo(field, basePath))) return true;
  return false;
}

function quoteTag(item) {
  if (!item) return "";
  if (item.kind === "pointer") return "Pointer, not a quote (not checked)";
  if (item.match === "missing") return "Not found in your requirement or the CRE name or path";
  if (item.match === "normalized") return "Found after ignoring spacing and letter case";
  if (item.match === "exact") {
    if (item.label === "Quote found in the CRE name or hierarchy path") {
      return "Found in official CRE name or path";
    }
    return "Found in your requirement";
  }
  return item.label || "";
}

function cardStatusFor(basePath, errors, warnings) {
  if ((errors || []).some((item) => issueBelongsToMapping(item, basePath))) return "Failed";
  const hasQuoteWarn = (warnings || []).some((item) => item.code === "W_QUOTE_NOT_FOUND" && pathBelongsTo(item.path, basePath));
  if (hasQuoteWarn) return "Warning";
  return "Passed";
}

function statusBadgeText(status) {
  if (status === "Failed") return "x Failed";
  if (status === "Warning") return "! Warning";
  return "OK Passed";
}

function appendBadge(parent, status) {
  const kind = String(status || "Passed").toLowerCase();
  parent.appendChild(el("span", "om-status-badge om-status-badge--" + kind, statusBadgeText(status)));
}

function mappingHeaderText(passed, failed, total, quoteMissing) {
  let text = passed + " of " + total + " mappings passed.";
  if (failed) {
    text += " " + failed + " mapping" + (failed === 1 ? "" : "s") + " failed.";
  }
  if (quoteMissing) {
    text += " " + quoteMissing + " quote" + (quoteMissing === 1 ? "" : "s") + " not found.";
  }
  return text;
}

function documentIssueText(item) {
  let text = item.message || "";
  if (item.field) text += " Field: " + item.field;
  if (item.code) text += " (" + item.code + ")";
  return text;
}

function detailIssueText(item) {
  return item.code + ": " + item.message + (item.cre_id ? " (" + item.cre_id + ")" : "") + (item.field ? " Field: " + item.field : "");
}

function collectResultCards(parsed, errors, warnings) {
  const cards = [];
  if (!parsed || !Array.isArray(parsed.obligations)) return cards;
  parsed.obligations.forEach((obligation, oIndex) => {
    if (!obligation || typeof obligation !== "object" || Array.isArray(obligation)) return;
    if (!Array.isArray(obligation.mappings)) return;
    obligation.mappings.forEach((mapping, mIndex) => {
      const basePath = mappingBasePath(oIndex, mIndex);
      const valid = isPlainMapping(mapping);
      cards.push({
        obligation: obligation,
        mapping: valid ? mapping : null,
        oIndex: oIndex,
        number: cards.length + 1,
        path: basePath,
        status: valid ? cardStatusFor(basePath, errors, warnings) : "Failed"
      });
    });
  });
  return cards;
}

function renderMappingCard(card, errors, warnings, quotes) {
  const mapping = card.mapping;
  const article = el("article", "om-result-card");
  const head = el("h4", "om-result-card__head");
  appendBadge(head, card.status);
  head.appendChild(el("span", "om-result-card__title-text", "Mapping " + card.number + ", " + card.status));
  article.appendChild(head);

  if (!isPlainMapping(mapping)) {
    const mappingErrors = (errors || []).filter((item) => issueBelongsToMapping(item, card.path));
    const list = el("ul", "om-problem-list");
    if (mappingErrors.length) {
      mappingErrors.forEach((item) => {
        list.appendChild(el("li", "om-problem", "Problem: " + (item.message || "") + " (" + item.code + ")"));
      });
    } else {
      list.appendChild(el("li", "om-problem", "Problem: This JSON does not follow the expected answer format. The fields named below are missing or have the wrong type. (E_SCHEMA)"));
    }
    article.appendChild(list);
    return article;
  }

  const creId = mapping.cre_id == null ? "" : String(mapping.cre_id);
  const rec = creId && state.catalog ? catalogRecord(creId) : null;
  const creRow = el("div", "om-result-card__cre");
  creRow.appendChild(el("span", "om-result-card__id", creId));
  if (rec) {
    creRow.appendChild(el("span", "om-result-card__name", rec.title || ""));
    creRow.appendChild(el("span", "om-tag", "From OpenCRE"));
  } else {
    creRow.appendChild(el("span", "om-result-card__name", "Unknown CRE ID: not in this catalog"));
  }
  article.appendChild(creRow);

  if (rec && rec.scope) {
    article.appendChild(el("p", "om-result-card__path", "Hierarchy path: " + rec.scope));
  }

  const rel = mapping.relationship;
  const relKnown = !!(rel && RELATIONSHIP_LABELS[rel]);
  const relText = relKnown
    ? "Relationship: " + RELATIONSHIP_LABELS[rel] + " (" + rel + ")"
    : "Relationship: " + String(rel == null ? "" : rel) + "  [not an allowed label]";
  article.appendChild(el("p", "om-result-card__rel", relText));

  const rationale = typeof mapping.rationale === "string" && mapping.rationale.trim()
    ? mapping.rationale
    : "(missing)";
  article.appendChild(el("p", "om-result-card__rationale", "Model's rationale: " + rationale));

  const mappingQuotes = (quotes || []).filter((item) => pathBelongsTo(item.path, card.path));
  if (mappingQuotes.length) {
    article.appendChild(el("p", "om-label", "Evidence quotes:"));
    const list = el("ul", "om-quote-list");
    mappingQuotes.forEach((item) => {
      const tag = quoteTag(item);
      const text = item.text ? '"' + item.text + '"' : "";
      list.appendChild(el("li", "om-quote", text + (tag ? "  [" + tag + "]" : "")));
    });
    article.appendChild(list);
  }

  const mappingErrors = (errors || []).filter((item) => issueBelongsToMapping(item, card.path));
  const mappingWarnings = (warnings || []).filter((item) => {
    if (item.code === "W_CATALOG_MISMATCH") return false;
    return issueBelongsToMapping(item, card.path) || pathBelongsTo(item.path, card.path);
  });
  if (mappingErrors.length || mappingWarnings.length) {
    const list = el("ul", "om-problem-list");
    mappingErrors.concat(mappingWarnings).forEach((item) => {
      list.appendChild(el("li", "om-problem", "Problem: " + (item.message || "") + " (" + item.code + ")"));
    });
    article.appendChild(list);
  }
  return article;
}

function snapshotMeta() {
  const snap = state.catalog.snapshot || {};
  return {
    catalog_version: state.catalog.catalog_version,
    snapshot_sha256: snap.snapshot_sha256 || snap.canonical_sha256,
    canonical_sha256: snap.canonical_sha256,
    record_count: snap.record_count,
    retrieved_on: snap.retrieved_on
  };
}

function jsonAnswerSpec() {
  const labels = RELATIONSHIP_ENUM.map((value) => value + " (" + RELATIONSHIP_LABELS[value] + ")").join(", ");
  return [
    "Return only JSON that follows this format:",
    "{",
    '  "result_schema_version": "0.1.0",',
    '  "catalog_version": "' + (state.catalog.catalog_version || "") + '",',
    '  "snapshot_sha256": "' + (snapshotMeta().snapshot_sha256 || "") + '",',
    '  "decision": "mapped" | "no_match" | "insufficient_evidence",',
    '  "obligations": [',
    "    {",
    '      "obligation_id": "o1",',
    '      "obligation_text": "the requirement or the part you mapped",',
    '      "mappings": [',
    "        {",
    '          "cre_id": "NNN-NNN",',
    '          "relationship": "<one of: ' + labels + '>",',
    '          "rationale": "why this CRE",',
    '          "evidence": ["short quote from the requirement"]',
    "        }",
    "      ]",
    "    }",
    "  ]",
    "}",
    "You may answer no_match or insufficient_evidence. Do not invent CRE IDs. Do not assign a persona, accountable party, or ROCA role. Mapping says what applies, not who is accountable."
  ].join("\n");
}

function modeAPrompt(records) {
  const lines = [
    "Map this security requirement to Open Common Requirement Enumeration (OpenCRE) Common Requirement Enumeration (CRE) records.",
    "",
    "Requirement:",
    requirementText(),
    "",
    "Candidate CRE records (From OpenCRE; ranked by matching words on CRE ID, official name, and hierarchy path):"
  ];
  records.forEach((row, index) => {
    lines.push((index + 1) + ". " + row.cre_id + " | " + row.title);
    lines.push("   Hierarchy path: " + row.scope);
  });
  lines.push("");
  lines.push("If none of these fit, record no_match. If you cannot tell, record insufficient_evidence.");
  lines.push(jsonAnswerSpec());
  return lines.join("\n");
}

function modeBStep1() {
  return [
    "Attach the downloaded catalog file export/opencre-compact.json.",
    "Read catalog_version, snapshot_sha256 or canonical_sha256, and record_count from the attached file and echo those three values back.",
    "Do not compute a hash. If you cannot read an attached file, say so and stop; the visitor should use Mode A."
  ].join(" ");
}

function modeBStep2() {
  const meta = snapshotMeta();
  return [
    "Compare this security requirement with every Common Requirement Enumeration (CRE) in the attached catalog.",
    "",
    "Requirement:",
    requirementText(),
    "",
    "The attached file should report catalog_version " + meta.catalog_version + ", snapshot_sha256 " + meta.snapshot_sha256 + ", and record_count " + meta.record_count + ". Echo those fields from the file.",
    "You may answer no_match or insufficient_evidence. Quote evidence from the requirement text. Do not invent CRE IDs. Do not assign accountability.",
    jsonAnswerSpec()
  ].join("\n");
}

async function copyText(text, statusEl) {
  try {
    await navigator.clipboard.writeText(text);
    setStatus(statusEl, "Prompt copied.", false);
  } catch (err) {
    setStatus(statusEl, "Copy failed. Select the prompt text and copy manually.", true);
  }
}

function renderCandidates(pack) {
  const list = $("om-candidates");
  list.textContent = "";
  const note = $("om-limit-note");
  note.hidden = false;
  const edge = $("om-edge-note");
  if (pack.next) {
    edge.hidden = false;
    edge.textContent = "Close to the cutoff. A small change in wording could move this CRE in or out of the list. Review it before you copy.";
  } else {
    edge.hidden = true;
  }
  pack.included.forEach((row, index) => {
    const item = document.createElement("div");
    item.className = "om-candidate";
    const head = document.createElement("div");
    head.className = "om-candidate__head";
    const label = document.createElement("label");
    label.className = "om-radio-row";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.className = "om-check";
    box.checked = true;
    box.dataset.creId = row.cre_id;
    box.setAttribute("aria-label", "Include " + row.cre_id + " in prompt");
    label.appendChild(box);
    const body = document.createElement("div");
    const id = document.createElement("div");
    id.className = "om-candidate__id";
    id.textContent = (index + 1) + ". " + row.cre_id;
    const name = document.createElement("div");
    name.className = "om-candidate__name";
    name.textContent = row.title;
    const path = document.createElement("div");
    path.className = "om-candidate__path";
    path.textContent = row.scope;
    const tags = document.createElement("div");
    const from = document.createElement("span");
    from.className = "om-tag";
    from.textContent = "From OpenCRE";
    const unverified = document.createElement("span");
    unverified.className = "om-tag";
    unverified.textContent = "Not verified";
    const score = document.createElement("span");
    score.className = "om-tag";
    score.textContent = "BM25 " + row.score;
    tags.appendChild(from);
    tags.appendChild(unverified);
    tags.appendChild(score);
    body.appendChild(id);
    body.appendChild(name);
    body.appendChild(path);
    body.appendChild(tags);
    if (pack.next && index === pack.included.length - 1) {
      const warn = document.createElement("div");
      warn.className = "om-warn";
      warn.textContent = "Close to the cutoff. A small change in wording could move this CRE in or out of the list. Review it before you copy.";
      body.appendChild(warn);
    }
    head.appendChild(label);
    head.appendChild(body);
    item.appendChild(head);
    list.appendChild(item);
  });
  $("om-candidate-status").textContent = pack.included.length + " candidates shown. Ranked by matching words.";
}

function selectedCandidates() {
  const selected = [];
  document.querySelectorAll("#om-candidates input[type='checkbox']").forEach((box) => {
    if (box.checked) {
      const row = catalogRecord(box.dataset.creId);
      if (row) selected.push(row);
    }
  });
  state.extraIds.forEach((creId) => {
    if (selected.some((row) => row.cre_id === creId)) return;
    const row = catalogRecord(creId);
    if (row) selected.push(row);
  });
  return selected;
}

function runModeA() {
  const text = requirementText();
  if (!text) {
    setStatus($("om-req-alert"), "Enter a requirement before ranking candidates.", true);
    $("om-requirement").focus();
    return;
  }
  if (text.length > REQUIREMENT_CHAR_LIMIT) {
    setStatus($("om-req-alert"), "This requirement is longer than " + REQUIREMENT_CHAR_LIMIT + " characters.", true);
    return;
  }
  setStatus($("om-req-alert"), "", false);
  const pack = rankWithOverflow(text, state.index, candidateCount());
  state.included = pack.included;
  renderCandidates(pack);
  $("om-mode-a-panel").hidden = false;
}

function refreshModePanels() {
  const mode = currentMode();
  $("om-mode-a-panel").hidden = mode !== "A";
  $("om-mode-b-panel").hidden = mode !== "B";
}

function downloadCatalog() {
  if (!state.catalog) {
    setStatus($("om-b-status"), "The catalog file is not loaded.", true);
    return;
  }
  const blob = new Blob([JSON.stringify(state.catalog)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "opencre-compact.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  setStatus($("om-b-status"), "Catalog downloaded.", false);
}

function openReplaceDialog() {
  const back = $("om-replace-back");
  back.classList.add("is-open");
  $("om-replace-cancel").focus();
}

function closeReplaceDialog() {
  $("om-replace-back").classList.remove("is-open");
}

function failedValidation(message) {
  return {
    ok: false,
    parsed: null,
    errors: [{
      level: "error",
      code: "E_SCHEMA",
      message: message
    }],
    warnings: [],
    quotes: [],
    summary: message
  };
}

function clearCheckedResult() {
  const box = $("om-validate-out");
  if (box) box.textContent = "";
  state.checked = {
    raw: "",
    result: failedValidation("This JSON could not be checked."),
    at: new Date().toISOString()
  };
}

function applyClear() {
  if (state.checked) {
    state.previousChecked = state.checked;
    state.previousPaste = $("om-paste").value;
    state.previousLoadedFile = state.loadedFileName;
  }
  $("om-paste").value = "";
  setLoadedFileLabel("");
  state.checked = null;
  const box = $("om-validate-out");
  if (box) box.textContent = "";
  setDownloadEnabled(false);
  $("om-undo-replace").hidden = !state.previousChecked;
}

function runValidator(raw, replace, nextFileName) {
  if (state.checked && !replace) {
    if (!state.pendingAction) state.pendingAction = "check";
    state.pendingPaste = raw;
    openReplaceDialog();
    return;
  }
  if (state.checked) {
    state.previousChecked = state.checked;
    state.previousPaste = state.checked.raw;
    state.previousLoadedFile = state.loadedFileName;
  }
  if (nextFileName !== undefined) {
    setLoadedFileLabel(nextFileName || "");
  }
  clearCheckedResult();
  try {
    const result = validateMappingResult(raw, {
      catalog: state.catalog,
      assignmentValues: state.assignmentValues,
      requirementText: requirementText()
    });
    state.checked = { raw: raw, result: result, at: new Date().toISOString() };
    renderValidation(result);
  } catch (err) {
    const result = failedValidation("This JSON could not be checked. The answer is not a valid mapping result.");
    state.checked = { raw: raw, result: result, at: new Date().toISOString() };
    renderValidation(result);
  }
}

function renderValidation(result) {
  const box = $("om-validate-out");
  box.textContent = "";
  setDownloadEnabled(true);
  const errors = result.errors || [];
  const warnings = result.warnings || [];
  const quotes = result.quotes || [];
  const quoteMissing = warnings.filter((item) => item.code === "W_QUOTE_NOT_FOUND").length;
  const catalogMismatch = warnings.find((item) => item.code === "W_CATALOG_MISMATCH");
  const cards = collectResultCards(result.parsed, errors, warnings);
  const documentErrors = errors.filter((item) => isDocumentLevelIssue(item, cards));
  const passedCount = cards.filter((card) => card.status === "Passed").length;
  const failedCount = cards.filter((card) => card.status === "Failed").length;
  const headerFailed = !result.ok || failedCount > 0 || documentErrors.length > 0;
  const headerWarn = !headerFailed && (cards.some((card) => card.status === "Warning") || quoteMissing > 0 || !!catalogMismatch);
  const headerStatus = headerFailed ? "Failed" : (headerWarn ? "Warning" : "Passed");

  const header = el("div", "om-result-header");
  appendBadge(header, headerStatus);
  const summary = el("p", "om-result-summary");
  summary.setAttribute("role", headerFailed ? "alert" : "status");
  if (cards.length) {
    summary.textContent = mappingHeaderText(passedCount, failedCount, cards.length, quoteMissing);
  } else {
    summary.textContent = result.summary || "This JSON could not be checked.";
  }
  header.appendChild(summary);
  box.appendChild(header);

  documentErrors.forEach((item) => {
    box.appendChild(el("p", "om-result-doc-error", documentIssueText(item)));
  });
  if (catalogMismatch) {
    box.appendChild(el("p", "om-result-catalog-warn", catalogMismatch.message));
  }
  if (state.loadedFileName) {
    box.appendChild(el("p", "om-help", "Checked file: " + state.loadedFileName));
  }
  box.appendChild(el(
    "p",
    "om-help",
    "This check looks at structure, CRE IDs and quotes only. A person must still judge whether the mapping is right. Mapping does not decide accountability."
  ));
  box.appendChild(el(
    "p",
    "om-help",
    "Quote checks compare the model's quotes with your requirement text and with the official CRE name and hierarchy path. OpenCRE does not publish CRE descriptions, so no quote is checked against one."
  ));

  if (cards.length) {
    let lastGroup = null;
    cards.forEach((card) => {
      const groupKey = String(card.oIndex);
      if (groupKey !== lastGroup) {
        lastGroup = groupKey;
        const group = el("div", "om-obligation");
        const ob = card.obligation;
        const idText = ob.obligation_id ? ob.obligation_id : "obligation";
        const obText = ob.obligation_text ? ob.obligation_text : "";
        group.appendChild(el("h3", "om-obligation__title", "Obligation " + idText + (obText ? ": " + obText : "")));
        box.appendChild(group);
      }
      box.appendChild(renderMappingCard(card, errors, warnings, quotes));
    });
  }

  const details = el("details", "om-check-details");
  details.appendChild(el("summary", "", "Check details (validator summary and codes)"));
  details.appendChild(el("p", "om-help", result.summary || ""));
  if (errors.length) {
    const list = el("ul", "om-result-list");
    errors.forEach((item) => {
      list.appendChild(el("li", "", detailIssueText(item)));
    });
    details.appendChild(list);
  }
  if (warnings.length) {
    const list = el("ul", "om-result-list");
    warnings.forEach((item) => {
      list.appendChild(el("li", "", item.code + ": " + item.message));
    });
    details.appendChild(list);
  }
  box.appendChild(details);
  $("om-undo-replace").hidden = !state.previousChecked;
}

function downloadChecked() {
  if (!state.checked) return;
  const payload = checkedResultExport({
    checked_at: state.checked.at,
    snapshot: snapshotMeta(),
    pasted_result: state.checked.result.parsed,
    check: state.checked.result
  });
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "opencre-mapping-checked-result.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function fillExamples() {
  const wrap = $("om-examples");
  EXAMPLES.forEach((text) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "om-example";
    btn.textContent = text;
    btn.addEventListener("click", () => {
      $("om-requirement").value = text;
      $("om-charcount").textContent = text.length + " / " + REQUIREMENT_CHAR_LIMIT;
    });
    wrap.appendChild(btn);
  });
}

function bind() {
  fillExamples();
  $("om-requirement").addEventListener("input", () => {
    $("om-charcount").textContent = $("om-requirement").value.length + " / " + REQUIREMENT_CHAR_LIMIT;
  });
  document.querySelectorAll("input[name='om-mode']").forEach((input) => {
    input.addEventListener("change", refreshModePanels);
  });
  $("om-rank").addEventListener("click", runModeA);
  $("om-count").addEventListener("change", () => {
    if (requirementText() && currentMode() === "A") runModeA();
  });
  $("om-add-cre").addEventListener("click", () => {
    const value = $("om-extra-id").value.trim();
    const rec = catalogRecord(value);
    if (!rec) {
      setStatus($("om-add-status"), "Unknown CRE ID: not in this catalog.", true);
      return;
    }
    state.extraIds.push(value);
    setStatus($("om-add-status"), "Added " + value + " " + rec.title + ".", false);
  });
  $("om-build-a").addEventListener("click", () => {
    const records = selectedCandidates();
    if (!records.length) {
      setStatus($("om-copy-a-status"), "Select at least one CRE, or use Mode B.", true);
      return;
    }
    const prompt = modeAPrompt(records);
    state.lastPrompt = prompt;
    $("om-prompt-a").value = prompt;
    $("om-prompt-a-wrap").hidden = false;
  });
  $("om-copy-a").addEventListener("click", () => copyText($("om-prompt-a").value, $("om-copy-a-status")));
  $("om-download-b").addEventListener("click", downloadCatalog);
  $("om-copy-b1").addEventListener("click", () => copyText(modeBStep1(), $("om-b1-status")));
  $("om-copy-b2").addEventListener("click", () => {
    if (!requirementText()) {
      setStatus($("om-b2-status"), "Enter a requirement before copying step 2.", true);
      return;
    }
    copyText(modeBStep2(), $("om-b2-status"));
  });
  $("om-validate").addEventListener("click", () => {
    state.pendingAction = "check";
    runValidator($("om-paste").value, false);
  });
  $("om-load-json-btn").addEventListener("click", () => $("om-load-json").click());
  $("om-load-json").addEventListener("change", (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const name = file.name || "";
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || "");
      if (state.checked) {
        state.pendingAction = "load";
        state.pendingPaste = raw;
        state.pendingFileName = name;
        openReplaceDialog();
        return;
      }
      $("om-paste").value = raw;
      runValidator(raw, true, name);
    };
    reader.readAsText(file);
    event.target.value = "";
  });
  $("om-clear").addEventListener("click", () => {
    if (state.checked) {
      state.pendingAction = "clear";
      openReplaceDialog();
      return;
    }
    $("om-paste").value = "";
    setLoadedFileLabel("");
  });
  $("om-download-checked").addEventListener("click", downloadChecked);
  $("om-replace-cancel").addEventListener("click", () => {
    closeReplaceDialog();
    resetPending();
  });
  $("om-replace-now").addEventListener("click", () => {
    closeReplaceDialog();
    const action = state.pendingAction || "check";
    const raw = state.pendingPaste;
    const fileName = state.pendingFileName;
    resetPending();
    if (action === "clear") {
      applyClear();
      return;
    }
    if (action === "load") {
      $("om-paste").value = raw;
      runValidator(raw, true, fileName);
      return;
    }
    if (raw != null) {
      runValidator(raw, true, "");
    }
  });
  $("om-replace-download").addEventListener("click", downloadChecked);
  $("om-undo-replace").addEventListener("click", () => {
    if (!state.previousChecked && state.previousPaste == null) return;
    const prev = state.previousChecked;
    const prevPaste = state.previousPaste;
    const prevFile = state.previousLoadedFile;
    state.previousChecked = state.checked;
    state.previousPaste = $("om-paste").value;
    state.previousLoadedFile = state.loadedFileName;
    state.checked = prev;
    if (prevPaste != null) $("om-paste").value = prevPaste;
    setLoadedFileLabel(prevFile || "");
    if (prev && prev.result) {
      renderValidation(prev.result);
    } else {
      const box = $("om-validate-out");
      if (box) box.textContent = "";
      setDownloadEnabled(false);
      $("om-undo-replace").hidden = !state.previousChecked;
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && $("om-replace-back").classList.contains("is-open")) {
      closeReplaceDialog();
      resetPending();
    }
  });
}

async function boot() {
  bind();
  refreshModePanels();
  setDownloadEnabled(false);
  try {
    const [catalogRes, personasRes] = await Promise.all([
      fetch("/export/opencre-compact.json", { cache: "no-store" }),
      fetch("/data/personas.json", { cache: "no-store" })
    ]);
    if (!catalogRes.ok) throw new Error("catalog");
    state.catalog = await catalogRes.json();
    state.fileBytes = Number(catalogRes.headers.get("content-length")) || JSON.stringify(state.catalog).length;
    state.index = buildIndex(state.catalog.records);
    const personas = personasRes.ok ? await personasRes.json() : { personas: [], sector_specializations: [] };
    state.assignmentValues = buildAssignmentValues(personas);
    const meta = snapshotMeta();
    $("om-snapshot-badge").textContent = "Snapshot retrieved " + retrievedLabel(meta.retrieved_on);
    $("om-catalog-meta").textContent =
      "Catalog version " + meta.catalog_version +
      ". Snapshot hash " + meta.snapshot_sha256 +
      ". " + meta.record_count + " CRE records. File size " + state.fileBytes +
      " bytes. About " + Math.round(state.fileBytes / 4) +
      " estimated tokens (4 characters per token; this is an estimate, not a tokenizer measurement).";
  } catch (err) {
    setStatus($("om-req-alert"), "The catalog file could not be loaded. Try Mode A after reload, or download failed for Mode B.", true);
  }
}

boot();
