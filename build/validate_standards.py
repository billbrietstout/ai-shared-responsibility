#!/usr/bin/env python3
"""JSON Schema and semantic validator for Policy and Standard documents (schema 0.5.0, Wave C).

Reads checked-out source files from the repository root derived from this file.
Blob identifiers come from git hash-object. No branch name or remote ref is used.
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
from jsonschema import Draft202012Validator, FormatChecker

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import standards_rules as rules  # noqa: E402

ROOT = os.path.dirname(HERE)
FIXTURES = os.path.join(ROOT, "build", "fixtures", "standards")
SCHEMA_DIR = os.path.join(ROOT, "schemas")
DATA_STANDARDS = os.path.join(ROOT, "data", "standards")
SCHEMA_VERSION_OUTPUT = rules.SCHEMA_VERSION_OUTPUT
ALLOWED_SCHEMA_VERSIONS = rules.ALLOWED_SCHEMA_VERSIONS
ALLOWED_OPERATING_MODELS = rules.ALLOWED_OPERATING_MODELS
COSAI_CORE_MODELS = rules.COSAI_CORE_MODELS
SITE_EXTENSION_MODELS = rules.SITE_EXTENSION_MODELS

SECTOR_FILES = [
    "data/finance-controls.json",
    "data/healthcare-controls.json",
    "data/insurance-controls.json",
    "data/manufacturing-controls.json",
    "data/defense-controls.json",
    "data/public-sector-controls.json",
    "data/tapestry-controls.json",
]

PLACEHOLDER_RE = re.compile(r"\{\{([a-z0-9][a-z0-9._-]*)\}\}")
SYNTHETIC_MARKER = "SYNTHETIC_CUSTOMER_MARKER_ACME_991"


def read_text(rel):
    with open(os.path.join(ROOT, rel), encoding="utf-8") as handle:
        return handle.read()


def read_json(rel):
    return json.loads(read_text(rel))


def git_blob_sha(rel):
    return subprocess.check_output(
        ["git", "-C", ROOT, "hash-object", rel],
        text=True,
    ).strip()


def expected_schedule_kind(win_val):
    try:
        _slot, kind, _status = rules.classify_window(win_val, root=ROOT)
        return kind
    except ValueError as exc:
        raise ValueError(str(exc)) from exc


def catalog_presence():
    """A2: fixtures only. If data/standards/ exists without manifest.json, fail.

    Once data/standards/manifest.json exists (A3), release mode validates
    published catalogs and declared-domain TBD/pending counts. Absence of the
    directory is the A2 no-catalog state and is not treated as a silent pass
    over missing catalogs.
    """
    if not os.path.isdir(DATA_STANDARDS):
        return {"status": "not_present_a2", "errors": []}
    manifest = os.path.join(DATA_STANDARDS, "manifest.json")
    if not os.path.isfile(manifest):
        return {
            "status": "present_without_manifest",
            "errors": [
                "CATALOG_DIR_WITHOUT_MANIFEST: data/standards/ exists without manifest.json"
            ],
        }
    return {"status": "manifest_present", "errors": [], "manifest_path": manifest}


def load_pinned_sources():
    pyr = read_json("tools/policy-pyramid/data.json")
    cc = read_json("data/common-controls.json")
    regs = read_json("data/regulations.json")
    personas = read_json("data/personas.json")
    layers = read_json("data/layers.json")
    sector_map = read_json("data/sector-model-map.json")
    matrix = read_json("data/matrix.json")
    tapestry = read_json("data/tapestry-controls.json")
    sector_controls = {}
    sector_count = 0
    controls_by_domain = {"common": {c["id"]: c for c in cc["controls"]}}
    for domain, rel in rules.CONTROL_FILES.items():
        if domain == "common":
            continue
        ctrls = read_json(rel)["controls"]
        sector_count += len(ctrls)
        controls_by_domain[domain] = {c["id"]: c for c in ctrls}
        for c in ctrls:
            sector_controls[c["id"]] = domain

    blob_files = [
        "tools/policy-pyramid/data.json",
        "data/common-controls.json",
        "data/regulations.json",
        "data/personas.json",
        "data/layers.json",
        "data/sector-model-map.json",
        "data/matrix.json",
    ]
    for rel in rules.CONTROL_FILES.values():
        if rel not in blob_files:
            blob_files.append(rel)
    blobs = {f: git_blob_sha(f) for f in blob_files}
    mk_to_reg = {r["mapping_key"]: r for r in regs["items"] if r.get("mapping_key")}
    return {
        "pyr_all": {t["id"]: t for t in pyr["templates"]},
        "pyr_pols": {t["id"]: t for t in pyr["templates"] if t.get("level") == "POLICY"},
        "cc_by_id": {c["id"]: c for c in cc["controls"]},
        "controls_by_domain": controls_by_domain,
        "all_control_ids": set(c["id"] for c in cc["controls"]) | set(sector_controls),
        "sector_controls": sector_controls,
        "regs_by_id": {r["id"]: r for r in regs["items"]},
        "regs_items": regs["items"],
        "mk_to_reg": mk_to_reg,
        "personas_by_id": {p["id"]: p for p in personas["personas"]},
        "persona_aliases": {
            p["id"]: p.get("specializes")
            for p in personas.get("sector_specializations", [])
            if p.get("specializes")
        },
        "layers_by_id": {l["id"]: l for l in layers["layers"]},
        "layers_raw": layers,
        "sector_map_rows": sector_map.get("mappings", []),
        "sector_map_by_name": {m["sector_model"]: m for m in sector_map.get("mappings", [])},
        "matrix": matrix,
        "tapestry": tapestry,
        "blobs": blobs,
        "sector_count": sector_count,
        "windows": rules.load_windows(root=ROOT)[1],
        "source_states": rules.load_source_states(root=ROOT),
    }


def normalize_expected(text):
    def repl_neg(m):
        return ("Shall" if m.group(1)[0].isupper() else "shall") + m.group(2)

    def repl_pos(m):
        return "Shall" if m.group(0)[0].isupper() else "shall"

    s1, n_neg = re.subn(r"\b(must)(\s+not)\b", repl_neg, text, flags=re.IGNORECASE)
    s2, n_pos = re.subn(r"\bmust\b", repl_pos, s1, flags=re.IGNORECASE)
    repls = []
    if n_pos > 0:
        repls.append({"from": "must", "to": "shall", "count": n_pos})
    if n_neg > 0:
        repls.append({"from": "must not", "to": "shall not", "count": n_neg})
    return s2, repls, n_pos, n_neg


def check_synthetic_marker(obj, path="$"):
    errs = []
    if isinstance(obj, str):
        if SYNTHETIC_MARKER in obj:
            errs.append(f"PUBLIC_EXPORT_MARKER_LEAK: synthetic customer marker found at {path}")
    elif isinstance(obj, list):
        for i, item in enumerate(obj):
            errs.extend(check_synthetic_marker(item, f"{path}[{i}]"))
    elif isinstance(obj, dict):
        for k, v in obj.items():
            errs.extend(check_synthetic_marker(v, f"{path}.{k}"))
    return errs


def validate_parameter_bindings(slots_by_id, cl):
    errs = []
    bindings = cl.get("parameter_bindings", [])
    seen_pids = set()
    req_tiers = cl.get("required_tiers", [])
    for b in bindings:
        pid = b.get("parameter_id")
        if pid in seen_pids:
            errs.append(f"DUPLICATE_PARAMETER_BINDING: {pid}")
        seen_pids.add(pid)
        slot = slots_by_id.get(pid)
        if not slot:
            errs.append(f"UNKNOWN_PARAMETER_BINDING: {pid}")
            continue
        is_tier = slot.get("value_status") == "tier_defined"
        if is_tier and "value" in b and not b.get("all_tier_fallback_approved"):
            errs.append(f"TIER_SLOT_SCALAR_WITHOUT_APPROVED_FALLBACK: {pid}")
        vals_to_check = list(b["tier_values"].values()) if "tier_values" in b else [b.get("value")]
        if is_tier and "tier_values" in b and req_tiers:
            missing_tiers = [t for t in req_tiers if t not in b["tier_values"]]
            if missing_tiers:
                errs.append(f"MISSING_REQUIRED_TIERS: {pid} missing {missing_tiers}")
        stype = slot.get("type")
        cons = slot.get("constraints", {})
        for v in vals_to_check:
            if stype == "boolean" and not isinstance(v, bool):
                errs.append(f"PARAM_TYPE_MISMATCH: {pid} expects boolean, got {type(v).__name__}")
            elif stype in ("number", "percentage"):
                if isinstance(v, bool) or not isinstance(v, (int, float)):
                    errs.append(f"PARAM_TYPE_MISMATCH: {pid} expects {stype}, got {type(v).__name__}")
                else:
                    if stype == "percentage" and (v < 0 or v > 100):
                        errs.append(f"PARAM_BOUNDS_VIOLATION: {pid} percentage {v} out of 0..100")
                    if "minimum" in cons and v < cons["minimum"]:
                        errs.append(f"PARAM_BOUNDS_VIOLATION: {pid} value {v} < minimum {cons['minimum']}")
                    if "maximum" in cons and v > cons["maximum"]:
                        errs.append(f"PARAM_BOUNDS_VIOLATION: {pid} value {v} > maximum {cons['maximum']}")
            elif stype in ("duration", "schedule", "string", "selection"):
                if not isinstance(v, str) or not v:
                    errs.append(f"PARAM_TYPE_MISMATCH: {pid} expects non-empty string for {stype}")
            if "allowed_values" in cons and v not in cons["allowed_values"]:
                errs.append(f"PARAM_ALLOWED_VALUES_VIOLATION: {pid} value {v} not in allowed_values")
    if cl.get("document_status") in ("ready_for_use", "approved"):
        for pid, slot in slots_by_id.items():
            if slot.get("required") and pid not in seen_pids:
                errs.append(f"UNBOUND_REQUIRED_SLOT_READY_FOR_USE: {pid}")
    return errs


def validate_drivers(drivers, src, ctx_id):
    errs = []
    regs_by_id = src["regs_by_id"]
    pyr_all = src["pyr_all"]
    source_kind_map = {
        "binding": "binding_instrument",
        "voluntary_standard": "voluntary_standard",
        "catalog": "catalog",
    }
    tapestry_docs = src["tapestry"].get("source_documents") or {}
    for d in drivers:
        if d.get("kind") == "governance_charter" and d.get("kind") == "regulation":
            errs.append(f"CHARTER_MARKED_REGULATION: {ctx_id}")
        if d.get("kind") == "governance_charter" and d.get("instrument_classification") == "binding_instrument":
            errs.append(f"CHARTER_MARKED_REGULATION: {ctx_id}")
        if d.get("provenance") == "published_source":
            errs.append(f"CONTROL_TO_SOURCE_PUBLISHED_SOURCE: {ctx_id}")
        if d.get("resolution") == "resolved":
            cit = str(d.get("citation") or "")
            if cit.startswith("TBD") or cit.startswith("Unmatched"):
                errs.append(f"PLACEHOLDER_EMITTED_AS_RESOLVED: {ctx_id} {cit[:80]}")
            if d.get("locator_status") == "exact" and (
                rules.UNNAMED_ARTICLE_RE.search(cit) and not rules.ARTICLE_RE.search(cit)
                or rules.UNNAMED_ITEM_RE.search(cit)
            ):
                errs.append(f"UNNAMED_LOCATOR_MARKED_EXACT: {ctx_id}")
            if d.get("lifecycle_state") is None:
                errs.append(f"MISSING_DRIVER_LIFECYCLE: {ctx_id}")
            reg_id = d.get("id")
            registry = d.get("registry")
            if registry == "data/regulations.json":
                reg = regs_by_id.get(reg_id)
                if not reg:
                    errs.append(f"UNRESOLVED_REGISTRY_ID: {ctx_id} driver {reg_id} not in data/regulations.json")
                else:
                    expected_cls = source_kind_map[reg["source_kind"]]
                    if d.get("instrument_classification") != expected_cls:
                        errs.append(
                            f"DRIVER_CLASSIFICATION_MISMATCH: {ctx_id} {reg_id} expected {expected_cls}, got {d.get('instrument_classification')}"
                        )
            elif registry == "tools/policy-pyramid/data.json":
                if reg_id not in pyr_all:
                    errs.append(f"UNRESOLVED_PYRAMID_REGISTRY_ID: {ctx_id} driver {reg_id} not in tools/policy-pyramid/data.json")
            elif registry == "data/tapestry-controls.json":
                if isinstance(tapestry_docs, dict) and reg_id not in tapestry_docs:
                    errs.append(f"UNRESOLVED_TAPESTRY_SOURCE: {ctx_id} {reg_id}")
            elif registry == "data/layers.json":
                if reg_id not in src["layers_by_id"]:
                    errs.append(f"LAYER_REF_NOT_IN_LAYERS_JSON: {ctx_id} {reg_id}")
            elif d.get("kind") == "governance_charter" and registry == "data/tapestry-controls.json":
                errs.append(f"LAYER_REF_RESOLVED_AGAINST_TAPESTRY: {ctx_id}")
        elif d.get("resolution") == "unresolved" and d.get("id"):
            errs.append(f"UNRESOLVED_KEY_MARKED_RESOLVED: {ctx_id}")
    return errs


def validate_sector_model_map(src):
    errs = []
    for row in src["sector_map_rows"]:
        if row.get("sector_model") == "Federated-Consortium" or row.get("srf_model") == "Federated-Consortium":
            errs.append("FEDERATED_CONSORTIUM_IN_SECTOR_MAP")
        if row.get("srf_model") == rules.FORBIDDEN_SHARED:
            errs.append("SHARED_IN_SECTOR_MAP")
        if row.get("srf_model") not in {"AI-SaaS", "AI-PaaS", "Agent-PaaS", "IaaS"}:
            errs.append(f"SECTOR_MAP_SRF_MODEL_NOT_COSAI_CORE: {row.get('srf_model')}")
    return errs


def validate_manufacturing_notes(src):
    """PR #467 N1/M94: exact 12 IDs keep a non-empty control-level note, none inside mappings.

    A note on any unlisted control fails (Wave B security review M4).
    """
    errs = []
    ctrls = src["controls_by_domain"].get("manufacturing", {})
    listed = set(rules.MANUFACTURING_NOTE_IDS)
    for nid in rules.MANUFACTURING_NOTE_IDS:
        rec = ctrls.get(nid)
        if rec is None:
            errs.append(f"MANUFACTURING_NOTE_MISSING: {nid}")
            continue
        note = rec.get("mapping_status_note")
        if not isinstance(note, str) or not note.strip():
            errs.append(f"MANUFACTURING_NOTE_MISSING: {nid}")
        mappings = rec.get("mappings")
        if isinstance(mappings, dict) and "mapping_status_note" in mappings:
            errs.append(f"MANUFACTURING_NOTE_IN_MAPPINGS: {nid}")
    for cid, rec in ctrls.items():
        if cid in listed:
            continue
        if not isinstance(rec, dict):
            continue
        note = rec.get("mapping_status_note")
        if isinstance(note, str) and note.strip():
            errs.append(f"MANUFACTURING_NOTE_UNLISTED: {cid}")
    return errs


def validate_source_threshold_mappings(src, domains=None):
    """PR #467 N2: threshold and mappings must be present objects on every control."""
    errs = []
    domain_list = list(domains) if domains is not None else list(src.get("controls_by_domain") or {})
    for domain in domain_list:
        for cid, rec in (src.get("controls_by_domain") or {}).get(domain, {}).items():
            if not isinstance(rec, dict):
                errs.append(f"THRESHOLD_NOT_OBJECT: {domain} {cid}")
                errs.append(f"MAPPINGS_NOT_OBJECT: {domain} {cid}")
                continue
            if "threshold" not in rec or not isinstance(rec.get("threshold"), dict):
                errs.append(f"THRESHOLD_NOT_OBJECT: {domain} {cid}")
            if "mappings" not in rec or not isinstance(rec.get("mappings"), dict):
                errs.append(f"MAPPINGS_NOT_OBJECT: {domain} {cid}")
    return errs


def scan_data_standards_g10(root=None):
    """N3: scan every file under data/standards/ (including prose and dotfiles) for G10."""
    errs = []
    folder = os.path.join(root or ROOT, "data", "standards")
    if not os.path.isdir(folder):
        return errs
    for dirpath, _dirnames, filenames in os.walk(folder):
        for name in filenames:
            path = os.path.join(dirpath, name)
            rel = os.path.relpath(path, root or ROOT).replace("\\", "/")
            try:
                raw = open(path, "rb").read()
            except OSError as exc:
                errs.append(f"G10_SCAN_READ_ERROR: {rel} {exc}")
                continue
            text = None
            for enc in ("utf-8-sig", "utf-16", "utf-16-le", "utf-16-be"):
                try:
                    text = raw.decode(enc)
                    break
                except UnicodeDecodeError:
                    continue
            if text is None:
                text = raw.decode("latin-1")
            if rules.text_contains_g10(text):
                errs.append(f"G10_FORBIDDEN_FIELD_IN_OUTPUT: {rel}")
    return errs


def validate_source_state_quotes(src):
    errs = []
    state_doc, _by_id = src["source_states"]
    for row in state_doc["rows"]:
        ok, reason = rules.quoted_text_present(row, root=ROOT)
        if not ok:
            errs.append(f"STATE_ROW_QUOTE_GONE: {row.get('id')} {reason}")
    return errs


def validate_cited_register_states(doc, src):
    errs = []
    _state_doc, by_id = src["source_states"]
    cited = set()
    for r in doc.get("canonical", {}).get("section_3", {}).get("requirements", []):
        for d in r.get("parent_driver") or []:
            if d.get("registry") == "data/regulations.json" and d.get("id"):
                cited.add(d["id"])
        for pm in r.get("pending_mappings") or []:
            if pm.get("registry_id"):
                cited.add(pm["registry_id"])
    for s in doc.get("canonical", {}).get("section_3", {}).get("statements", []):
        for d in s.get("parent_driver") or []:
            if d.get("registry") == "data/regulations.json" and d.get("id"):
                cited.add(d["id"])
    regs_by_id = src["regs_by_id"]
    for rid in sorted(cited):
        item = regs_by_id.get(rid)
        if item and rules.register_needs_state_row(item, by_id):
            errs.append(f"REGISTER_WATCHWORD_WITHOUT_STATE_ROW: {rid}")
    return errs


def validate_hti5_states(reqs, state_as_of, run_date=None):
    errs = []
    as_of = rules.parse_date(state_as_of)
    run = rules.parse_date(run_date) if run_date else rules.utc_today()
    removal = rules.parse_date(rules.HTI5_REMOVAL_DATE)
    if as_of and run and as_of > run:
        errs.append(f"STATE_AS_OF_AFTER_RUN_DATE: {state_as_of} > {run.isoformat()}")
    if run and removal and as_of and run >= removal and as_of < removal:
        errs.append(
            f"HTI5_STATE_AS_OF_STALE: run date {run.isoformat()} is on or after "
            f"{rules.HTI5_REMOVAL_DATE} but state_as_of is {state_as_of}"
        )
    after = as_of is not None and removal is not None and as_of >= removal
    for r in reqs:
        cid = r.get("control_id")
        if cid not in rules.HTI5_ALL_ELEVEN:
            continue
        for d in r.get("parent_driver") or []:
            if d.get("id") != "onc-hti-1":
                continue
            if after and d.get("lifecycle_state") == "active":
                errs.append(f"HTI5_REMOVED_CONTENT_ACTIVE: {cid}")
            elif after:
                expected, _gaps = rules.hti5_state_for(cid, state_as_of)
                if d.get("lifecycle_state") != expected["lifecycle_state"] or d.get("state_label") != expected["state_label"]:
                    errs.append(f"HTI5_DISPOSITION_MISMATCH: {cid}")
                if cid in rules.HTI5_D1 and d.get("citation") != rules.HTI5_D1_CITATIONS[cid]:
                    errs.append(f"HTI5_DISPOSITION_MISMATCH: {cid}")
    for r in reqs:
        cid = r.get("control_id")
        for d in r.get("parent_driver") or []:
            if d.get("id") != "onc-hti-1":
                continue
            citation = str(d.get("citation") or "")
            if not any(token in citation for token in rules.HTI5_DELAYED_TOKENS):
                continue
            delayed = rules.parse_date(rules.HTI5_DELAYED_DATE)
            if (as_of and as_of < delayed) or (run and run < delayed):
                if d.get("lifecycle_state") in ("superseded", "deprecated") or d.get("effective_date") not in (None, rules.HTI5_DELAYED_DATE):
                    errs.append(f"HTI5_DELAYED_PROVISION_PREMATURE: {cid}")
    return errs


def validate_ext_document_fields(doc, errs):
    if rules.document_contains_g10(doc):
        errs.append("G10_FORBIDDEN_FIELD_IN_OUTPUT")
    digest = doc.get("content_digest")
    section_3 = doc.get("canonical", {}).get("section_3")
    if digest and section_3 is not None:
        expected = rules.content_digest_of(section_3)
        if digest != expected:
            errs.append("CONTENT_DIGEST_MISMATCH")
    if doc.get("schema_version") == SCHEMA_VERSION_OUTPUT:
        if not doc.get("dataset_version"):
            errs.append("MISSING_DATASET_VERSION")
        if digest and doc.get("dataset_version") is None:
            errs.append("CHANGED_OUTPUT_WITHOUT_DATASET_VERSION")
    ver = doc.get("verification") if False else None
    _ = ver
    return errs


def semantic_policy(doc, src, mode="fixture"):
    errs = []
    blobs = src["blobs"]
    pyr_pols = src["pyr_pols"]
    validate_ext_document_fields(doc, errs)

    # Fix 1: Release canonical exports must explicitly be public_canonical
    if mode == "release" and doc.get("export_kind") != "public_canonical":
        errs.append(f"RELEASE_EXPORT_KIND_NOT_PUBLIC_CANONICAL: got {doc.get('export_kind')}")

    if doc.get("export_kind") == "public_canonical":
        if "customer_local" in doc:
            errs.append("PUBLIC_EXPORT_HAS_CUSTOMER_LOCAL")
        errs.extend(check_synthetic_marker(doc))

    for gf in doc.get("generated_from", []):
        f = gf.get("file")
        if f in blobs and gf.get("blob") != blobs[f]:
            errs.append(f"BLOB_SHA_MISMATCH: generated_from {f} expected {blobs[f]}, got {gf.get('blob')}")

    stmts = doc["canonical"]["section_3"]["statements"]
    seen_ids = set()
    stmt_by_id = {}
    slots_by_id = {}

    for s in stmts:
        sid = s["id"]
        if sid in seen_ids:
            errs.append(f"DUPLICATE_STATEMENT_ID: {sid}")
        seen_ids.add(sid)
        stmt_by_id[sid] = s

        tmpl = pyr_pols.get(sid)
        if not tmpl:
            errs.append(f"UNKNOWN_POLICY_TEMPLATE: {sid}")
            continue
        if s["source"].get("blob") != blobs["tools/policy-pyramid/data.json"]:
            errs.append(f"SOURCE_BLOB_MISMATCH: {sid}")
        if s["source_statement"] != tmpl["statement"]:
            errs.append(f"SOURCE_STATEMENT_NOT_VERBATIM: {sid}")
        if s["source_driver_text"] != tmpl["driverSource"]:
            errs.append(f"DRIVER_SOURCE_NOT_VERBATIM: {sid}")

        # Fix 2: Strict P2 verb and polarity checks
        exp_stmt, exp_repls, n_pos, n_neg = normalize_expected(tmpl["statement"])
        if exp_repls:
            if s["obligation_verb_status"] != "normalized_must_to_shall":
                errs.append(f"MISSING_NORMALIZATION_STATUS: {sid}")
            if s["statement"] != exp_stmt:
                errs.append(f"NORMALIZED_TEXT_MISMATCH: {sid}")
            if s.get("normalization", {}).get("replacements") != exp_repls:
                errs.append(f"NORMALIZATION_COUNTS_MISMATCH: {sid} expected {exp_repls}")
            if n_pos > 0 and n_neg > 0:
                if s["obligation_verb"] != "mixed":
                    errs.append(f"MIXED_POLARITY_NOT_MARKED: {sid}")
                else:
                    clauses = s.get("clauses", [])
                    seen_pols = set()
                    for cl_item in clauses:
                        cv = cl_item.get("verb")
                        cp = cl_item.get("polarity")
                        seen_pols.add(cp)
                        if cv == "shall" and cp != "positive":
                            errs.append(f"CLAUSE_POLARITY_MISMATCH: {sid} clause {cl_item['clause_index']} shall must be positive")
                        elif cv == "shall_not" and cp != "negative":
                            errs.append(f"CLAUSE_POLARITY_MISMATCH: {sid} clause {cl_item['clause_index']} shall_not must be negative")
                        elif cv == "undetermined" and cp != "neutral":
                            errs.append(f"CLAUSE_POLARITY_MISMATCH: {sid} clause {cl_item['clause_index']} undetermined must be neutral")
                    if "positive" not in seen_pols or "negative" not in seen_pols:
                        errs.append(f"CLAUSE_POLARITY_MISMATCH: {sid} mixed statement requires both positive and negative clauses")
            elif n_pos > 0 and n_neg == 0:
                if s["obligation_verb"] != "shall":
                    errs.append(f"OBLIGATION_VERB_POLARITY_MISMATCH: {sid} has positive-only must->shall replacements but obligation_verb={s['obligation_verb']}")
            elif n_neg > 0 and n_pos == 0:
                if s["obligation_verb"] != "shall_not":
                    errs.append(f"OBLIGATION_VERB_POLARITY_MISMATCH: {sid} has negative-only must not->shall not replacements but obligation_verb={s['obligation_verb']}")
        else:
            if s["statement"] != tmpl["statement"]:
                errs.append(f"NO_MUST_TEXT_ALTERED: {sid}")
            if s["obligation_verb"] != "undetermined":
                vr = s.get("verb_review")
                if (
                    s["obligation_verb_status"] != "reviewed"
                    or not isinstance(vr, dict)
                    or not str(vr.get("reviewed_by", "")).strip()
                    or not str(vr.get("reviewed_date", "")).strip()
                    or not str(vr.get("rationale", "")).strip()
                ):
                    errs.append(f"NO_MUST_VERB_WITHOUT_REVIEW_EVIDENCE: {sid}")

        # P6: pol5-hipaa withheld until source correction
        if sid == "pol5-hipaa" and s.get("publication_status") == "approved":
            errs.append("WITHHELD_HIPAA_TEMPLATE_APPROVED: pol5-hipaa must remain withheld until source is corrected")

        # Crosswalk ID checks (optional improvement)
        impl_ids = s.get("implementing_control_ids", [])
        if impl_ids and s.get("crosswalk_status") != "reviewed":
            errs.append(f"UNREVIEWED_NONEMPTY_CROSSWALK: {sid}")
        for cid in impl_ids:
            if cid not in src["all_control_ids"]:
                errs.append(f"UNKNOWN_CROSSWALK_CONTROL_ID: {sid} -> {cid}")

        errs.extend(validate_drivers(s.get("parent_driver", []), src, sid))

        for p in s.get("parameter_slots", []):
            slots_by_id[p["id"]] = p

        if mode == "release" and s["accountable_role_status"] != "suggested":
            errs.append(f"RELEASE_NO_CANDIDATE_PERSONA: {sid}")

    if mode == "release":
        expected_ids = set(pyr_pols.keys())
        if seen_ids != expected_ids:
            errs.append(f"POLICY_COVERAGE_MISMATCH: missing={sorted(expected_ids - seen_ids)}, extra={sorted(seen_ids - expected_ids)}")

    # Customer local confirmations (P3 + Fix 3)
    cl = doc.get("customer_local")
    if cl:
        seen_conf = set()
        for c in cl.get("accountability_confirmations", []):
            sid = c["statement_id"]
            if sid in seen_conf:
                errs.append(f"DUPLICATE_OR_CONTRADICTORY_LOCAL_DECISION: {sid}")
            seen_conf.add(sid)
            if not str(c.get("confirmed_by", "")).strip():
                errs.append(f"WHITESPACE_CONFIRMED_BY: {sid}")
            st = stmt_by_id.get(sid)
            if not st:
                errs.append(f"ORPHAN_CONFIRMATION: {sid}")
                continue
            # Fix 3: Reject BOTH confirmed and replaced on no_candidate
            if st["accountable_role_status"] == "no_candidate":
                errs.append(f"DECISION_ON_NO_CANDIDATE: {sid} cannot apply decision '{c['decision']}' when accountable_role_status is no_candidate")
            sug = st.get("accountable_role_suggestion")
            if sug and c["reviewed_suggestion_revision"] != sug["suggestion_revision"]:
                errs.append(f"STALE_CONFIRMATION_REVISION: {sid}")
            if c["decision"] == "replaced" and c.get("persona_id") == st.get("accountable_role"):
                errs.append(f"REPLACED_WITH_SAME_PERSONA: {sid}")
        errs.extend(validate_parameter_bindings(slots_by_id, cl))

    return errs


def semantic_standard(doc, src, mode="fixture"):
    errs = []
    blobs = src["blobs"]
    cc_by_id = src["cc_by_id"]
    phase = (doc.get("generation_scope") or {}).get("phase", 1)
    declared = list((doc.get("generation_scope") or {}).get("control_sets") or ["common"])
    shape_errs = validate_source_threshold_mappings(src, declared)
    if shape_errs:
        return shape_errs
    validate_ext_document_fields(doc, errs)
    errs.extend(validate_sector_model_map(src))
    errs.extend(validate_source_state_quotes(src))
    errs.extend(validate_cited_register_states(doc, src))
    errs.extend(validate_manufacturing_notes(src))
    errs.extend(
        validate_hti5_states(
            doc.get("canonical", {}).get("section_3", {}).get("requirements", []),
            doc.get("state_as_of"),
        )
    )
    delayed_src = rules.hti5_delayed_record(state_doc=src["source_states"][0])
    errs.extend(rules.hti5_delayed_timezone_errors(delayed_src))

    for gf in doc.get("generated_from", []):
        f = gf.get("file")
        allow = rules.PHASE2_SOURCE_ALLOWLIST if phase == 2 else rules.PHASE1_SOURCE_ALLOWLIST
        if f and f not in allow:
            errs.append(f"SOURCE_FILE_OUTSIDE_ALLOWLIST: {f}")

    # Fix 1: Release canonical exports must explicitly be public_canonical
    if mode == "release" and doc.get("export_kind") == "illustrative_combined_example":
        errs.append("ILLUSTRATIVE_EXPORT_IN_RELEASE")
    if mode == "release" and doc.get("export_kind") != "public_canonical":
        errs.append(f"RELEASE_EXPORT_KIND_NOT_PUBLIC_CANONICAL: got {doc.get('export_kind')}")

    if doc.get("export_kind") == "public_canonical":
        if "customer_local" in doc:
            errs.append("PUBLIC_EXPORT_HAS_CUSTOMER_LOCAL")
        errs.extend(check_synthetic_marker(doc))

    for gf in doc.get("generated_from", []):
        f = gf.get("file")
        if f in blobs and gf.get("blob") != blobs[f]:
            errs.append(f"BLOB_SHA_MISMATCH: generated_from {f} expected {blobs[f]}, got {gf.get('blob')}")

    reqs = doc["canonical"]["section_3"]["requirements"]
    seen_keys = set()
    seen_req_ids = set()
    seen_slot_ids = set()
    slots_by_id = {}
    observed_tier_slots = set()
    tbd_ev_count = 0
    unverified_ev_ids = []
    pending_count = 0
    seen_canonical = set()

    for r in reqs:
        cid = r["control_id"]
        rid = r.get("id")
        domain = r.get("domain") or "common"
        cid_key = (domain, cid)
        if cid_key in seen_keys:
            errs.append(f"DUPLICATE_CONTROL_ID: {cid}")
        seen_keys.add(cid_key)
        if rid in seen_req_ids:
            errs.append(f"DUPLICATE_REQUIREMENT_ID: {rid}")
        seen_req_ids.add(rid)
        canon = r.get("canonical_control_id")
        if canon in seen_canonical:
            errs.append(f"DUPLICATE_CANONICAL_ID: {canon}")
        seen_canonical.add(canon)

        oms = r.get("operating_models") or []
        abm = r.get("accountable_by_model") or {}
        if domain == "tapestry" and set(abm.keys()) != {"Federated-Consortium"}:
            errs.append(f"TAPESTRY_PROJECTED_TO_IAAS: {cid}")
        if phase == 2 and not r.get("domain"):
            errs.append(f"MISSING_DOMAIN: {cid}")
        if r.get("domain") and r.get("domain") != domain:
            errs.append(f"DOMAIN_MISMATCH: {cid}")
        pat = rules.CONTROL_ID_PATTERNS.get(domain)
        if pat and not pat.match(cid):
            errs.append(f"BAD_CONTROL_ID_PATTERN: {cid} domain={domain}")
        expected_canon = rules.canonical_control_id(domain, cid)
        if canon and canon != expected_canon:
            errs.append(f"WRONG_DOMAIN_IN_CANONICAL_ID: {cid} got {canon}")
        m = rules.CANONICAL_ID_RE.match(canon or "")
        if m and m.group(1) != domain:
            errs.append(f"WRONG_DOMAIN_IN_CANONICAL_ID: {cid} got {canon}")

        ctrl = None
        if domain == "common":
            ctrl = cc_by_id.get(cid)
            if not ctrl:
                errs.append(f"UNKNOWN_COMMON_CONTROL: {cid}")
                continue
        else:
            ctrl = src["controls_by_domain"].get(domain, {}).get(cid)
            if not ctrl and phase == 2:
                errs.append(f"UNKNOWN_SECTOR_CONTROL: {cid}")
                continue
            if not ctrl:
                continue

        if "Shared" in (r.get("operating_models") or []) or rules.FORBIDDEN_SHARED in (r.get("accountable_by_model") or {}):
            errs.append(f"SHARED_INJECTED: {cid}")
        if "Federated-Consortium" in (r.get("operating_models") or []) and domain != "tapestry":
            errs.append(f"FEDERATED_CONSORTIUM_NON_TAPESTRY: {cid}")
        oms = r.get("operating_models") or []
        abm = r.get("accountable_by_model") or {}
        if "Self-Managed" in oms and "Self-Managed" not in abm:
            errs.append(f"SELF_MANAGED_MISSING_ACCOUNTABLE_KEY: {cid}")
        if not abm:
            errs.append(f"MISSING_ACCOUNTABLE_BY_MODEL: {cid}")
        if domain == "tapestry":
            if set(abm.keys()) != {"Federated-Consortium"}:
                errs.append(f"TAPESTRY_PROJECTED_TO_IAAS: {cid}")
        role = r.get("accountable_role")
        if role == "shared" or role == rules.FORBIDDEN_SHARED:
            errs.append(f"SHARED_USED_AS_ACCOUNTABLE_ROLE: {cid}")
        aliases = src.get("persona_aliases") or {}
        personas = src["personas_by_id"]
        if role and role not in personas and role not in aliases:
            errs.append(f"INVALID_PERSONA: {cid} {role}")
        if r.get("source_persona_alias"):
            alias = r["source_persona_alias"]
            resolved = aliases.get(alias) or rules.PERSONA_ALIASES.get(alias)
            if not resolved:
                errs.append(f"UNRESOLVED_PERSONA_ALIAS: {cid} {alias}")
        if not r.get("lifecycle_stage"):
            errs.append(f"MISSING_STAGE: {cid}")
        if r.get("provenance") is None and doc.get("schema_version") == SCHEMA_VERSION_OUTPUT:
            errs.append(f"MISSING_PROVENANCE: {cid}")
        if r.get("provenance") == "site_synthesized" and not r.get("watchlist"):
            errs.append(f"SYNTHESIZED_WITHOUT_WATCHLIST: {cid}")
        ver = r.get("verification") or {}
        if ver.get("status") == "unverified" and ver.get("verified_on") not in (None,):
            errs.append(f"DATE_ON_UNVERIFIED_RECORD: {cid}")
        if r.get("lifecycle_state") is None and doc.get("schema_version") == SCHEMA_VERSION_OUTPUT:
            errs.append(f"MISSING_LIFECYCLE: {cid}")
        if r.get("accountable_role") == "shared":
            errs.append(f"SHARED_USED_AS_ACCOUNTABLE_ROLE: {cid}")
        meta = r.get("sector_metadata") or {}
        allowed_meta = rules.SECTOR_METADATA_KEYS.get(domain, set())
        for key in meta:
            if key not in allowed_meta:
                if any(key in rules.SECTOR_METADATA_KEYS[d] for d in rules.SECTOR_METADATA_KEYS if d != domain):
                    errs.append(f"METADATA_KEY_FROM_OTHER_DOMAIN: {cid} {key}")
                else:
                    errs.append(f"UNLISTED_METADATA_KEY: {cid} {key}")
        extra_fields = rules.unmapped_source_fields(ctrl, domain)
        if extra_fields:
            errs.append(f"UNLISTED_NEW_SOURCE_KEY: {cid} {extra_fields}")

        # Cross-check canonical_control_id (optional improvement)
        if domain == "common" and r.get("canonical_control_id") != f"srf.control.common.{cid}":
            errs.append(f"CANONICAL_CONTROL_ID_MISMATCH: {cid} got {r.get('canonical_control_id')}")

        expected_file = rules.CONTROL_FILES.get(domain)
        if expected_file and expected_file in blobs and r["source"].get("blob") != blobs[expected_file]:
            errs.append(f"SOURCE_BLOB_MISMATCH: {cid}")
        raw_persona = ctrl["accountable_persona"]
        expected_role = aliases.get(raw_persona) or rules.PERSONA_ALIASES.get(raw_persona) or raw_persona
        if r["accountable_role"] != expected_role:
            errs.append(f"ACCOUNTABLE_ROLE_MISMATCH: {cid}")
        if expected_role != raw_persona and r.get("source_persona_alias") != raw_persona:
            errs.append(f"SOURCE_PERSONA_ALIAS_MISMATCH: {cid}")
        if domain == "tapestry":
            expected_abm = {"Federated-Consortium": expected_role}
        else:
            expected_abm = {}
            for model, persona in (ctrl.get("accountable_by_model") or {}).items():
                expected_abm[model] = aliases.get(persona) or rules.PERSONA_ALIASES.get(persona) or persona
        if r.get("accountable_by_model") != expected_abm:
            errs.append(f"ACCOUNTABLE_BY_MODEL_MISMATCH: {cid}")
        try:
            mapped_oms = rules.map_sector_operating_models(
                ctrl.get("operating_models") or [], src["sector_map_by_name"], domain
            )
        except ValueError as exc:
            errs.append(f"{exc}: {cid}")
            mapped_oms = list(ctrl.get("operating_models") or [])
        if r["operating_models"] != mapped_oms:
            errs.append(f"OPERATING_MODELS_MISMATCH: {cid}")
        raw_sector_oms = [
            name for name in (ctrl.get("operating_models") or [])
            if name not in ALLOWED_OPERATING_MODELS
        ]
        if raw_sector_oms:
            if r.get("sector_operating_models") != raw_sector_oms:
                errs.append(f"SECTOR_OPERATING_MODELS_MISMATCH: {cid}")
        elif r.get("sector_operating_models"):
            errs.append(f"SECTOR_OPERATING_MODELS_UNEXPECTED: {cid}")
        stage_field = rules.STAGE_FIELDS.get(domain)
        if stage_field and r.get("lifecycle_stage") != ctrl.get(stage_field):
            errs.append(f"STAGE_MISMATCH: {cid}")
        if stage_field and r.get("source_stage_field") != stage_field:
            errs.append(f"SOURCE_STAGE_FIELD_MISMATCH: {cid}")
        if expected_file and r["source"].get("file") != expected_file:
            errs.append(f"SOURCE_FILE_DOMAIN_MISMATCH: {cid}")
        if r["source"].get("record_id") != cid:
            errs.append(f"SOURCE_RECORD_ID_MISMATCH: {cid}")
        if r["source_statement"] != ctrl["description"]:
            errs.append(f"SOURCE_STATEMENT_NOT_VERBATIM: {cid}")
        if r["layers"] != [ctrl["layer"]]:
            errs.append(f"LAYER_MISMATCH: {cid}")
        if ctrl.get("common_status") == "draft" and r["status"] != "draft_control":
            errs.append(f"DRAFT_STATUS_MISMATCH: {cid}")

        # Crosswalk policy ID checks (optional improvement)
        pp_ids = r.get("parent_policy_statement_ids", [])
        if pp_ids and r.get("crosswalk_status") != "reviewed":
            errs.append(f"UNREVIEWED_NONEMPTY_CROSSWALK: {cid}")
        for pid in pp_ids:
            if pid not in src["pyr_pols"]:
                errs.append(f"UNKNOWN_CROSSWALK_POLICY_ID: {cid} -> {pid}")

        req_slot_ids = set()
        for p in r["parameters"]:
            pid = p["id"]
            if pid in seen_slot_ids:
                errs.append(f"DUPLICATE_SLOT_ID: {pid}")
            seen_slot_ids.add(pid)
            req_slot_ids.add(pid)
            slots_by_id[pid] = p
            if expected_file and expected_file in blobs and p["source"].get("blob") != blobs[expected_file]:
                errs.append(f"PARAM_SOURCE_BLOB_MISMATCH: {pid}")
            if p["source"].get("record_id") != cid:
                errs.append(f"PARAM_SOURCE_RECORD_MISMATCH: {pid}")
            if p["value_status"] == "tier_defined":
                observed_tier_slots.add((cid, p["source"]["field"]))
                if "default_value" in p:
                    errs.append(f"FIXED_DEFAULT_ON_TIER_WINDOW: {pid}")
            if p["value_status"] == "fixed" and p.get("type") in ("number", "percentage") and p.get("default_value") is None:
                errs.append(f"NULL_NUMERIC_DEFAULT: {pid}")
            if p["value_status"] == "fixed" and p.get("type") == "boolean":
                if str(p.get("raw_source_value")) != "true" or p.get("default_value") is not True:
                    errs.append(f"INVENTED_TRUE_DEFAULT: {pid}")
            if p["source"]["field"] == "threshold.window":
                if p.get("constraints", {}).get("operator"):
                    errs.append(f"WINDOW_SLOT_HAS_COMPARISON_OPERATOR: {pid}")
                win_val = p.get("raw_source_value") or (ctrl.get("threshold") or {}).get("window")
                if win_val not in src["windows"]:
                    errs.append(f"UNCLASSIFIED_WINDOW: {win_val}")
                else:
                    exp_sk = expected_schedule_kind(win_val)
                    if p.get("schedule_kind") != exp_sk:
                        errs.append(f"SCHEDULE_KIND_MISMATCH: {pid} expected {exp_sk}, got {p.get('schedule_kind')}")
            if p["source"]["field"] == "threshold.param" and p["type"] in ("percentage", "number", "duration"):
                methods = {v["method"] for v in r["verification_method"]}
                if "test" not in methods:
                    errs.append(f"G4_MISSING_TEST_VERIFICATION_METHOD: {cid}")
            if domain != "common" and p["source"]["field"] == "threshold.param" and not p.get("source_param_type"):
                errs.append(f"MISSING_SECTOR_PARAM_TYPE: {cid}")

        used_phs = set(PLACEHOLDER_RE.findall(r["statement"]))
        dangling = used_phs - req_slot_ids
        if dangling:
            errs.append(f"DANGLING_PLACEHOLDER: {cid} {sorted(dangling)}")
        if re.search(r"review window\s+\{\{[^}]+-param\}\}", r["statement"], re.IGNORECASE):
            errs.append(f"BOOLEAN_PARAM_IN_REVIEW_WINDOW: {cid}")

        src_ev = (ctrl.get("threshold") or {}).get("evidence") or {}
        expected_status = rules.detect_evidence_status(src_ev)
        expected_std = rules.evidence_standard_of(ctrl)
        for ev in r["required_evidence"]:
            if ev["status"] == "tbd":
                tbd_ev_count += 1
            if ev["status"] == "unverified_proposal":
                unverified_ev_ids.append(cid)
            if ev.get("establishes_control_effectiveness"):
                errs.append(f"TBD_CLAIMS_EFFECTIVENESS: {cid}")
            if expected_status == "tbd" and ev.get("status") == "specified":
                if mode != "release":
                    errs.append(f"ATTRIBUTE_ONLY_TBD_MARKED_SPECIFIED: {cid}")
            elif ev.get("status") != expected_status:
                errs.append(f"EVIDENCE_STATUS_MISMATCH: {cid} expected {expected_status} got {ev.get('status')}")
            std = ev.get("evidence_standard") or "ocsf"
            if std == "ocsf":
                if "fhir_resource" in ev:
                    errs.append(f"FHIR_FORCED_INTO_OCSF: {cid}")
                if "ocsf_class" not in ev:
                    errs.append(f"MISSING_OCSF_CLASS: {cid}")
                elif src_ev.get("ocsf_class") is not None and ev["ocsf_class"] != src_ev["ocsf_class"]:
                    errs.append(f"OCSF_CLASS_NOT_VERBATIM: {cid}")
            elif std == "fhir":
                if "ocsf_class" in ev and expected_std == "fhir":
                    errs.append(f"FHIR_FORCED_INTO_OCSF: {cid}")
            elif std == "disclosure_tier":
                if not ev.get("disclosure_tier"):
                    errs.append(f"MISSING_DISCLOSURE_TIER: {cid}")
            if domain != "common" and ev.get("status") == "tbd" and ev.get("artifact_type") != "unspecified":
                errs.append(f"SECTOR_TBD_ARTIFACT_NOT_UNSPECIFIED: {cid}")

        pending = r.get("pending_mappings") or []
        pending_count += len(pending)
        src_mappings = ctrl.get("mappings") or {}
        for mk, val in src_mappings.items():
            kind_ph = rules.is_placeholder_mapping(val)
            if kind_ph in ("tbd_prefix", "unmatched"):
                found = any(pm.get("mapping_key") == mk for pm in pending)
                if not found:
                    errs.append(f"PLACEHOLDER_DROPPED_NO_PENDING: {cid} {mk}")
                for d in r.get("parent_driver") or []:
                    if d.get("citation") == val and d.get("resolution") == "resolved":
                        errs.append(f"PLACEHOLDER_EMITTED_AS_RESOLVED: {cid} {mk}")
            if mk == "mapping_status_note":
                errs.append(f"NOTE_TURNED_INTO_DRIVER: {cid}")
        for pm in pending:
            if pm.get("resolution"):
                errs.append(f"PENDING_HAS_RESOLUTION: {cid}")
            if pm.get("mapping_status") != "mapping_pending":
                errs.append(f"UNRESOLVED_KEY_MARKED_RESOLVED: {cid}")

        for d in r.get("parent_driver") or []:
            if d.get("kind") == "regulation" and (r.get("sector_metadata") or {}).get("mapping_status_note"):
                note = (r.get("sector_metadata") or {}).get("mapping_status_note")
                if note and d.get("citation") == note:
                    errs.append(f"NOTE_TURNED_INTO_DRIVER: {cid}")
            if d.get("id") == "eu-machinery-regulation" and d.get("lifecycle_state") == "active":
                as_of = rules.parse_date(doc.get("state_as_of"))
                run = rules.utc_today()
                gate = rules.parse_date(rules.MACHINERY_APPLICATION_DATE)
                if as_of is None or as_of < gate or run < gate:
                    errs.append(f"MACHINERY_SHOWN_ACTIVE: {cid}")
            if d.get("id") == "eu-ai-act" and d.get("lifecycle_state") == "active":
                bucket = rules.eu_provision_bucket(d.get("citation") or "")
                if bucket == "ch3":
                    errs.append(f"EU_AI_ACT_HIGHRISK_SHOWN_ACTIVE: {cid}")
                if bucket == "held":
                    errs.append(f"EU_AI_ACT_HELD_SHOWN_ACTIVE: {cid}")
            if d.get("id") in ("naic-ai-eval-tool", "fda-tplc", "nistir-8605a", "nist-cyber-ai-profile"):
                row = src["source_states"][1].get(d["id"]) or {}
                if row.get("lifecycle_state") == "pending_effective_date" and d.get("lifecycle_state") == "active":
                    errs.append(f"DRAFT_SHOWN_ACTIVE: {cid} {d['id']}")
            if d.get("instrument_publication_status") == "proposed" and d.get("lifecycle_state") == "active":
                errs.append(f"PROPOSED_TAPESTRY_SHOWN_ACTIVE: {cid}")
            if d.get("id") == "dodi-5000-89":
                _doc, by_id = src["source_states"]
                row = by_id.get("dodi-5000-89") or {}
                for seg in row.get("segment_rules", []):
                    if cid in seg.get("controls", []) and d.get("lifecycle_state") == "active":
                        errs.append(f"SUPERSEDED_DODI_SEGMENT_ACTIVE: {cid}")
            if (
                d.get("kind") == "governance_charter"
                and d.get("id") in ("L1", "L3", "L4")
                and d.get("registry") == "data/tapestry-controls.json"
            ):
                errs.append(f"LAYER_REF_RESOLVED_AGAINST_TAPESTRY: {cid}")
            if d.get("id") in ("tap-003", "TAP-003") and "tap-003" not in (src["tapestry"].get("source_documents") or {}):
                if d.get("resolution") == "resolved":
                    errs.append(f"TAP003_RESOLVED_WITHOUT_SOURCE_ENTRY: {cid}")

        errs.extend(validate_drivers(r.get("parent_driver", []), src, cid))

    if mode == "release":
        expected_keys = set()
        for d in declared:
            for cid0 in src["controls_by_domain"].get(d, {}):
                expected_keys.add((d, cid0))
        if seen_keys != expected_keys:
            missing = sorted(f"{d}:{c}" for d, c in (expected_keys - seen_keys))
            extra = sorted(f"{d}:{c}" for d, c in (seen_keys - expected_keys))
            errs.append(
                f"STANDARD_COVERAGE_MISMATCH: missing={missing}, extra={extra}"
            )
        expected_tier_slots = set()
        for dname in declared:
            for cid0, ctrl0 in src["controls_by_domain"].get(dname, {}).items() if dname != "common" else cc_by_id.items():
                if dname == "common":
                    ctrl0 = cc_by_id[cid0]
                th0 = ctrl0.get("threshold") if isinstance(ctrl0.get("threshold"), dict) else {}
                if th0.get("param") == "tier-defined":
                    expected_tier_slots.add((cid0, "threshold.param"))
                if th0.get("window") == "tier-defined":
                    expected_tier_slots.add((cid0, "threshold.window"))
        if "common" in declared and observed_tier_slots != expected_tier_slots and phase == 1:
            if observed_tier_slots != expected_tier_slots:
                errs.append(
                    f"TIER_SLOT_EXACT_MISMATCH: missing={sorted(expected_tier_slots - observed_tier_slots)}, "
                    f"extra={sorted(observed_tier_slots - expected_tier_slots)}"
                )
        expected_tbd = rules.expected_tbd_count(declared)
        if tbd_ev_count != expected_tbd:
            errs.append(f"TBD_EVIDENCE_COUNT_MISMATCH: expected {expected_tbd}, got {tbd_ev_count}")
        expected_pending = rules.expected_pending_count(declared)
        if pending_count != expected_pending:
            errs.append(f"PENDING_MAPPING_COUNT_MISMATCH: expected {expected_pending}, got {pending_count}")
        if "common" in declared and unverified_ev_ids != ["SRF-COM-L2-004"] and set(declared) == {"common"}:
            errs.append(f"UNVERIFIED_PROPOSAL_MISMATCH: expected ['SRF-COM-L2-004'], got {unverified_ev_ids}")
        for r in reqs:
            if any(pid == "pol5-hipaa" for pid in r.get("parent_policy_statement_ids") or []):
                errs.append(f"LINK_TO_WITHHELD_POLICY: {r.get('control_id')}")

    cl = doc.get("customer_local")
    if cl:
        errs.extend(validate_parameter_bindings(slots_by_id, cl))

    return errs


def load_schema_file(name):
    path = os.path.join(SCHEMA_DIR, name)
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def load_schema_validators():
    pol_schema = load_schema_file("policy.schema.json")
    std_schema = load_schema_file("standard.schema.json")
    Draft202012Validator.check_schema(pol_schema)
    Draft202012Validator.check_schema(std_schema)
    pol_v = Draft202012Validator(pol_schema, format_checker=FormatChecker())
    std_v = Draft202012Validator(std_schema, format_checker=FormatChecker())
    return pol_schema, std_schema, pol_v, std_v


def load_fixture_json(name):
    path = os.path.join(FIXTURES, name)
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def check_operating_model_registry(pol_schema, std_schema):
    errs = []
    matrix = read_json("data/matrix.json")
    models = matrix.get("models", [])
    ids = [m.get("id") for m in models]
    id_set = set(ids)
    if "Shared" in id_set:
        errs.append("SHARED_IS_NOT_AN_OPERATING_MODEL: data/matrix.json lists Shared")
    if id_set != set(ALLOWED_OPERATING_MODELS):
        errs.append(
            "OPERATING_MODEL_SET_MISMATCH: matrix="
            + str(sorted(id_set))
            + " schema="
            + str(sorted(ALLOWED_OPERATING_MODELS))
        )
    for rec in models:
        mid = rec.get("id")
        prov = rec.get("provenance")
        if mid in COSAI_CORE_MODELS and prov != "cosai-core":
            errs.append(f"OPERATING_MODEL_PROVENANCE_MISMATCH: {mid} expected cosai-core, got {prov}")
        if mid in SITE_EXTENSION_MODELS and prov != "proposed-extension":
            errs.append(
                f"OPERATING_MODEL_PROVENANCE_MISMATCH: {mid} expected proposed-extension, got {prov}"
            )
        if mid in SITE_EXTENSION_MODELS and prov == "cosai-core":
            errs.append(f"SITE_EXTENSION_LABELED_COSAI: {mid}")
    for label, schema in (("policy", pol_schema), ("standard", std_schema)):
        enum_vals = schema["$defs"]["operating_model"]["enum"]
        if enum_vals != ALLOWED_OPERATING_MODELS:
            errs.append(f"SCHEMA_OPERATING_MODEL_ENUM_MISMATCH: {label} {enum_vals}")
        if "Shared" in enum_vals:
            errs.append(f"SCHEMA_ALLOWS_SHARED: {label}")
        vers = schema["properties"]["schema_version"].get("enum")
        if list(vers) != list(ALLOWED_SCHEMA_VERSIONS):
            errs.append(f"SCHEMA_VERSION_ENUM_MISMATCH: {label} {vers}")
    abm = (
        std_schema["$defs"]["requirement"]["properties"]["accountable_by_model"]["properties"]
    )
    if list(abm.keys()) != ALLOWED_OPERATING_MODELS:
        errs.append(f"SCHEMA_ACCOUNTABLE_BY_MODEL_KEYS_MISMATCH: {list(abm.keys())}")
    return {"passed": len(errs) == 0, "errors": errs}


def check_policy_pyramid_export_tokens():
    wiz = read_text("tools/policy-pyramid/wizard.js")
    required_tokens = [
        "function exportJSON()",
        "wizard: DATA.meta.id",
        "version: DATA.meta.version",
        "exportedAt: new Date().toISOString()",
        "entries: state.entries",
        "collapsed: state.collapsed",
        "autoCascade: state.autoCascade",
        "a.download = 'policy-pyramid-export.json'",
    ]
    missing = [tok for tok in required_tokens if tok not in wiz]
    return {
        "export_contract_tokens_present": len(missing) == 0,
        "missing_tokens": missing,
        "unchanged": len(missing) == 0,
    }


def validate_policy_document(doc, src, pol_v, mode="fixture"):
    schema_errors = [e.message for e in pol_v.iter_errors(doc)]
    semantic_errors = [] if schema_errors else semantic_policy(doc, src, mode=mode)
    return schema_errors, semantic_errors


def validate_standard_document(doc, src, std_v, mode="fixture"):
    schema_errors = [e.message for e in std_v.iter_errors(doc)]
    semantic_errors = [] if schema_errors else semantic_standard(doc, src, mode=mode)
    return schema_errors, semantic_errors


def file_sha256(rel):
    path = os.path.join(ROOT, rel)
    with open(path, "rb") as handle:
        return hashlib.sha256(handle.read()).hexdigest()


def load_catalog_json(name):
    path = os.path.join(DATA_STANDARDS, name)
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def validate_published_catalogs(src, std_v, manifest):
    errs = []
    declared = list(manifest.get("declared_domains") or manifest.get("domains") or [])
    expected_domains = list(rules.WAVE_C_DOMAINS)
    if declared != expected_domains:
        errs.append(f"MANIFEST_DECLARED_DOMAINS_MISMATCH: expected {expected_domains}, got {declared}")
    expected_tbd = rules.expected_tbd_count(expected_domains)
    expected_pending = rules.expected_pending_count(expected_domains)
    if manifest.get("expected_tbd_count") != expected_tbd:
        errs.append(
            f"MANIFEST_TBD_COUNT_MISMATCH: expected {expected_tbd}, got {manifest.get('expected_tbd_count')}"
        )
    if manifest.get("expected_pending_mapping_count") != expected_pending:
        errs.append(
            f"MANIFEST_PENDING_COUNT_MISMATCH: expected {expected_pending}, got {manifest.get('expected_pending_mapping_count')}"
        )
    if manifest.get("release_status") != rules.RELEASE_STATUS_WAVE_C:
        errs.append(f"MANIFEST_RELEASE_STATUS: got {manifest.get('release_status')}")
    if manifest.get("provenance") != "site_synthesized":
        errs.append(f"MANIFEST_PROVENANCE: got {manifest.get('provenance')}")
    if manifest.get("dataset_version") != rules.DATASET_VERSION_WAVE_C:
        errs.append(f"MANIFEST_DATASET_VERSION: got {manifest.get('dataset_version')}")
    if manifest.get("schema_version") != SCHEMA_VERSION_OUTPUT:
        errs.append(f"MANIFEST_SCHEMA_VERSION: got {manifest.get('schema_version')}")
    delayed = None
    for item in manifest.get("hti5_effective_dates") or []:
        if item.get("instructions") == rules.HTI5_DELAYED_INSTRUCTIONS:
            delayed = item
            break
    errs.extend(rules.hti5_delayed_timezone_errors(delayed))
    counts = (manifest.get("control_counts") or {})
    if counts.get("total") != rules.WAVE_C_TOTAL_CONTROLS or counts.get("sector") != rules.WAVE_C_SECTOR_CONTROLS:
        errs.append(f"MANIFEST_CONTROL_COUNTS: {counts}")

    errs.extend(scan_data_standards_g10())

    catalog_specs = [("standards.all.generated.json", expected_domains, rules.WAVE_C_TOTAL_CONTROLS)]
    for domain in expected_domains:
        n = len(src["controls_by_domain"].get(domain, {}))
        catalog_specs.append((f"standards.{domain}.generated.json", [domain], n))

    catalog_stats = {}
    for name, control_sets, expected_n in catalog_specs:
        path = os.path.join(DATA_STANDARDS, name)
        if not os.path.isfile(path):
            errs.append(f"CATALOG_MISSING: {name}")
            continue
        doc = load_catalog_json(name)
        if doc.get("schema_version") != SCHEMA_VERSION_OUTPUT:
            errs.append(f"CATALOG_SCHEMA_VERSION_NOT_OUTPUT: {name} {doc.get('schema_version')}")
        if rules.document_contains_g10(doc):
            errs.append(f"G10_FORBIDDEN_FIELD_IN_OUTPUT: {name}")
        if "customer_local" in doc:
            errs.append(f"PUBLIC_EXPORT_HAS_CUSTOMER_LOCAL: {name}")
        errs.extend(f"{name} synthetic: {e}" for e in check_synthetic_marker(doc))
        schema_errs, sem_errs = validate_standard_document(doc, src, std_v, mode="release")
        errs.extend(f"{name} schema: {e}" for e in schema_errs)
        errs.extend(f"{name} semantic: {e}" for e in sem_errs)
        reqs = doc.get("canonical", {}).get("section_3", {}).get("requirements", [])
        tbd_n = sum(1 for r in reqs for ev in r.get("required_evidence") or [] if ev.get("status") == "tbd")
        pending_n = sum(len(r.get("pending_mappings") or []) for r in reqs)
        by_domain = {}
        for r in reqs:
            by_domain[r.get("domain") or "common"] = by_domain.get(r.get("domain") or "common", 0) + 1
        catalog_stats[name] = {
            "requirements": len(reqs),
            "tbd": tbd_n,
            "pending_mappings": pending_n,
            "by_domain": by_domain,
            "control_sets": list((doc.get("generation_scope") or {}).get("control_sets") or []),
        }
        if len(reqs) != expected_n:
            errs.append(f"CATALOG_COUNT_MISMATCH: {name} expected {expected_n}, got {len(reqs)}")
        if list((doc.get("generation_scope") or {}).get("control_sets") or []) != list(control_sets):
            errs.append(
                f"CATALOG_CONTROL_SETS_MISMATCH: {name} expected {control_sets}, got {(doc.get('generation_scope') or {}).get('control_sets')}"
            )
        if (doc.get("generation_scope") or {}).get("phase") != 2:
            errs.append(f"CATALOG_PHASE_NOT_2: {name}")
        if doc.get("export_kind") != "public_canonical":
            errs.append(f"CATALOG_EXPORT_KIND: {name} {doc.get('export_kind')}")
        md_name = name.replace(".generated.json", ".rendered.md")
        if not os.path.isfile(os.path.join(DATA_STANDARDS, md_name)):
            errs.append(f"CATALOG_MISSING: {md_name}")

    files_by_path = {row.get("path"): row for row in (manifest.get("files") or []) if row.get("path")}
    required_files = [spec[0] for spec in catalog_specs]
    required_files.extend(name.replace(".generated.json", ".rendered.md") for name, _, _ in catalog_specs)
    required_files.extend(["README.md", "CHANGELOG.md"])
    for name in required_files:
        rel = f"data/standards/{name}"
        path = os.path.join(DATA_STANDARDS, name)
        if not os.path.isfile(path):
            errs.append(f"CATALOG_MISSING: {name}")
            continue
        actual = file_sha256(rel)
        row = files_by_path.get(name)
        if not row:
            errs.append(f"MANIFEST_FILE_ROW_MISSING: {name}")
            continue
        if row.get("sha256") != actual:
            errs.append(f"MANIFEST_SHA256_MISMATCH: {name}")
        if name.endswith(".generated.json"):
            expected_n = next(n for fname, _, n in catalog_specs if fname == name)
            if row.get("record_count") != expected_n:
                errs.append(
                    f"MANIFEST_RECORD_COUNT_MISMATCH: {name} expected {expected_n}, got {row.get('record_count')}"
                )

    for name in ("README.md", "CHANGELOG.md"):
        text = read_text(f"data/standards/{name}")
        if "\u2014" in text or "\u2013" in text:
            errs.append(f"DASH_IN_DATASET_PROSE: {name}")
        if ("/" + "opt/") in text or ("/" + "cursor/") in text:
            errs.append(f"INTERNAL_PATH_IN_DATASET_PROSE: {name}")

    errs.extend(validate_site_discovery(catalog_specs, manifest))

    return {"errors": errs, "stats": catalog_stats}


def validate_site_discovery(catalog_specs, manifest):
    """Wave C: one index.json entry per JSON catalog and the manifest; sitemap and llms.txt listing."""
    errs = []
    index = read_json("data/index.json")
    files = index.get("files") or []
    by_file = {row.get("file"): row for row in files if row.get("file")}
    json_catalogs = [name for name, _, _ in catalog_specs]
    required = json_catalogs + ["manifest.json"]
    for name in required:
        rel = f"standards/{name}"
        row = by_file.get(rel)
        if not row:
            errs.append(f"INDEX_ENTRY_MISSING: {rel}")
            continue
        if name == "manifest.json":
            expected_n = rules.WAVE_C_TOTAL_CONTROLS
        else:
            expected_n = next(n for fname, _, n in catalog_specs if fname == name)
        if row.get("record_count") != expected_n:
            errs.append(
                f"INDEX_RECORD_COUNT_MISMATCH: {rel} expected {expected_n}, got {row.get('record_count')}"
            )
    sitemap = read_text("sitemap.xml")
    llms = read_text("llms.txt")
    base = "https://aisharedresponsibility.com/data/standards/"
    for name in json_catalogs + ["manifest.json"]:
        url = base + name
        if f"<loc>{url}</loc>" not in sitemap:
            errs.append(f"SITEMAP_URL_MISSING: {url}")
    if base + "manifest.json" not in llms:
        errs.append("LLMS_TXT_MISSING_MANIFEST")
    if base + "standards.all.generated.json" not in llms:
        errs.append("LLMS_TXT_MISSING_COMBINED_CATALOG")
    return errs


def validate_release_fixtures(src, pol_v, std_v):
    pol_gen = load_fixture_json("policies.generated.json")
    std_gen = load_fixture_json("standards.generated.json")
    pol_s, pol_sem = validate_policy_document(pol_gen, src, pol_v, mode="release")
    std_s, std_sem = validate_standard_document(std_gen, src, std_v, mode="release")
    errs = []
    if pol_gen.get("schema_version") != SCHEMA_VERSION_OUTPUT:
        errs.append(f"POLICY_SCHEMA_VERSION_NOT_OUTPUT: {pol_gen.get('schema_version')}")
    if std_gen.get("schema_version") != SCHEMA_VERSION_OUTPUT:
        errs.append(f"STANDARD_SCHEMA_VERSION_NOT_OUTPUT: {std_gen.get('schema_version')}")
    errs.extend(f"policy schema: {e}" for e in pol_s)
    errs.extend(f"policy semantic: {e}" for e in pol_sem)
    errs.extend(f"standard schema: {e}" for e in std_s)
    errs.extend(f"standard semantic: {e}" for e in std_sem)
    return {
        "passed": len(errs) == 0,
        "errors": errs,
        "policy_count": len(pol_gen["canonical"]["section_3"]["statements"]),
        "standard_count": len(std_gen["canonical"]["section_3"]["requirements"]),
    }


def main(argv=None):
    parser = argparse.ArgumentParser(description="Validate Policy and Standard documents (schema 0.5.0)")
    parser.add_argument(
        "--mode",
        choices=("release", "fixture"),
        default="release",
        help="release validates public canonical fixtures; fixture also validates examples",
    )
    args = parser.parse_args(argv)

    src = load_pinned_sources()
    pol_schema, std_schema, pol_v, std_v = load_schema_validators()
    om_check = check_operating_model_registry(pol_schema, std_schema)
    pyramid = check_policy_pyramid_export_tokens()
    catalogs = catalog_presence()
    release = validate_release_fixtures(src, pol_v, std_v)
    errors = []
    if not om_check["passed"]:
        errors.extend(om_check["errors"])
    if not pyramid["unchanged"]:
        errors.extend("PYRAMID_TOKEN_MISSING: " + t for t in pyramid["missing_tokens"])
    errors.extend(catalogs["errors"])
    published = {"status": catalogs["status"]}
    if catalogs["status"] == "manifest_present":
        manifest = read_json("data/standards/manifest.json")
        published = validate_published_catalogs(src, std_v, manifest)
        published["status"] = "manifest_present"
        errors.extend(published["errors"])
    if not release["passed"]:
        errors.extend(release["errors"])
    if args.mode == "fixture":
        pol_ex = load_fixture_json("policy.example.json")
        std_ex = load_fixture_json("standard.example.json")
        ps, psem = validate_policy_document(pol_ex, src, pol_v, mode="fixture")
        ss, ssem = validate_standard_document(std_ex, src, std_v, mode="fixture")
        errors.extend(f"policy example schema: {e}" for e in ps)
        errors.extend(f"policy example semantic: {e}" for e in psem)
        errors.extend(f"standard example schema: {e}" for e in ss)
        errors.extend(f"standard example semantic: {e}" for e in ssem)

    result = {
        "schema_version": SCHEMA_VERSION_OUTPUT,
        "mode": args.mode,
        "operating_model_registry": om_check,
        "policy_pyramid_export_tokens": pyramid,
        "published_catalogs": published,
        "release": {
            "passed": release["passed"],
            "policy_count": release["policy_count"],
            "standard_count": release["standard_count"],
            "error_count": len(release["errors"]),
        },
        "passed": len(errors) == 0,
        "errors": errors,
    }
    print(json.dumps(result, indent=2))
    return 0 if result["passed"] else 1


if __name__ == "__main__":
    sys.exit(main())
