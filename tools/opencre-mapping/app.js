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

function runValidator(raw, replace) {
  if (state.checked && !replace) {
    openReplaceDialog();
    state.pendingPaste = raw;
    return;
  }
  if (state.checked) state.previousChecked = state.checked;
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
  const top = document.createElement("p");
  top.className = "om-help";
  top.textContent = "This check looks at structure, CRE IDs and quotes only. A person must still judge whether the mapping is right. Mapping does not decide accountability.";
  box.appendChild(top);
  const summary = document.createElement("p");
  summary.className = result.ok ? "om-status" : "om-alert";
  summary.setAttribute("role", result.ok ? "status" : "alert");
  summary.textContent = result.summary;
  box.appendChild(summary);
  const quoteNote = document.createElement("p");
  quoteNote.className = "om-help";
  quoteNote.textContent = "Quote checks compare the model's quotes with your requirement text and with the official CRE name and hierarchy path. OpenCRE does not publish CRE descriptions, so no quote is checked against one.";
  box.appendChild(quoteNote);
  if (result.errors.length) {
    const heading = document.createElement("p");
    heading.className = "om-label";
    heading.textContent = result.errors[0].code === "E_UNKNOWN_CRE_ID" ? "Unknown CRE ID: not in this catalog" : "Errors";
    box.appendChild(heading);
    const list = document.createElement("ul");
    list.className = "om-result-list";
    result.errors.forEach((item, index) => {
      const li = document.createElement("li");
      if (index === 0) li.setAttribute("role", "alert");
      li.textContent = item.code + ": " + item.message + (item.cre_id ? " (" + item.cre_id + ")" : "") + (item.field ? " Field: " + item.field : "");
      list.appendChild(li);
    });
    box.appendChild(list);
  }
  if (result.warnings.length) {
    const list = document.createElement("ul");
    list.className = "om-result-list";
    result.warnings.forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item.code + ": " + item.message;
      list.appendChild(li);
    });
    box.appendChild(list);
  }
  if (result.quotes.length) {
    const list = document.createElement("ul");
    list.className = "om-result-list";
    result.quotes.forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item.label + (item.text ? ": " + item.text : "");
      list.appendChild(li);
    });
    box.appendChild(list);
  }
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
  $("om-validate").addEventListener("click", () => runValidator($("om-paste").value, false));
  $("om-load-json").addEventListener("change", (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => runValidator(String(reader.result || ""), false);
    reader.readAsText(file);
    event.target.value = "";
  });
  $("om-download-checked").addEventListener("click", downloadChecked);
  $("om-replace-cancel").addEventListener("click", () => {
    closeReplaceDialog();
    state.pendingPaste = null;
  });
  $("om-replace-now").addEventListener("click", () => {
    closeReplaceDialog();
    const raw = state.pendingPaste;
    state.pendingPaste = null;
    if (raw != null) runValidator(raw, true);
  });
  $("om-replace-download").addEventListener("click", downloadChecked);
  $("om-undo-replace").addEventListener("click", () => {
    if (!state.previousChecked) return;
    const prev = state.previousChecked;
    state.previousChecked = state.checked;
    state.checked = prev;
    renderValidation(prev.result);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && $("om-replace-back").classList.contains("is-open")) {
      closeReplaceDialog();
      state.pendingPaste = null;
    }
  });
}

async function boot() {
  bind();
  refreshModePanels();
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
