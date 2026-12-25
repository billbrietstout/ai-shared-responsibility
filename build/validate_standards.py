#!/usr/bin/env python3
"""JSON Schema and semantic validator for Policy and Standard documents (schema 0.5.0).

Reads checked-out source files from the repository root derived from this file.
Blob identifiers come from git hash-object. No branch name or remote ref is used.
"""
import argparse
import json
import os
import re
import subprocess
import sys
from jsonschema import Draft202012Validator, FormatChecker

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIXTURES = os.path.join(ROOT, "build", "fixtures", "standards")
SCHEMA_DIR = os.path.join(ROOT, "schemas")
SCHEMA_VERSION_OUTPUT = "0.5.0"
ALLOWED_SCHEMA_VERSIONS = ("0.4.0", "0.5.0")
ALLOWED_OPERATING_MODELS = [
    "AI-SaaS",
    "AI-PaaS",
    "Agent-PaaS",
    "IaaS",
    "Self-Managed",
    "Federated-Consortium",
]
COSAI_CORE_MODELS = {"AI-SaaS", "AI-PaaS", "Agent-PaaS", "IaaS"}
SITE_EXTENSION_MODELS = {"Self-Managed", "Federated-Consortium"}

SECTOR_FILES = [
    "data/finance-controls.json",
    "data/healthcare-controls.json",
    "data/insurance-controls.json",
    "data/manufacturing-controls.json",
    "data/defense-controls.json",
    "data/public-sector-controls.json",
    "data/tapestry-controls.json",
]

CALENDAR_WINDOWS = {"annual", "annual-review", "quarterly", "monthly"}
EVENT_WINDOWS = {
    "per-deployment",
    "per-load",
    "per-release",
    "per-rollout",
    "per-system",
    "per-vulnerability",
}
CONTINUOUS_WINDOWS = {"continuous"}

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
    if win_val == "tier-defined":
        return "elapsed_duration"
    if win_val in CALENDAR_WINDOWS:
        return "calendar_cadence"
    if win_val in EVENT_WINDOWS:
        return "event_triggered"
    if win_val in CONTINUOUS_WINDOWS:
        return "continuous"
    return "calendar_cadence"


def load_pinned_sources():
    pyr = read_json("tools/policy-pyramid/data.json")
    cc = read_json("data/common-controls.json")
    regs = read_json("data/regulations.json")
    personas = read_json("data/personas.json")
    layers = read_json("data/layers.json")
    sector_controls = set()
    sector_count = 0
    for f in SECTOR_FILES:
        ctrls = read_json(f)["controls"]
        sector_count += len(ctrls)
        for c in ctrls:
            sector_controls.add(c["id"])

    blobs = {
        f: git_blob_sha(f)
        for f in [
            "tools/policy-pyramid/data.json",
            "data/common-controls.json",
            "data/regulations.json",
            "data/personas.json",
            "data/layers.json",
        ]
    }
    return {
        "pyr_all": {t["id"]: t for t in pyr["templates"]},
        "pyr_pols": {t["id"]: t for t in pyr["templates"] if t.get("level") == "POLICY"},
        "cc_by_id": {c["id"]: c for c in cc["controls"]},
        "all_control_ids": set(c["id"] for c in cc["controls"]) | sector_controls,
        "regs_by_id": {r["id"]: r for r in regs["items"]},
        "personas_by_id": {p["id"]: p for p in personas["personas"]},
        "layers_by_id": {l["id"]: l for l in layers["layers"]},
        "blobs": blobs,
        "sector_count": sector_count,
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
    for d in drivers:
        if d.get("resolution") == "resolved":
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
    return errs


def semantic_policy(doc, src, mode="fixture"):
    errs = []
    blobs = src["blobs"]
    pyr_pols = src["pyr_pols"]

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

    reqs = doc["canonical"]["section_3"]["requirements"]
    seen_cids = set()
    slots_by_id = {}
    observed_tier_slots = set()
    tbd_ev_count = 0
    unverified_ev_ids = []

    for r in reqs:
        cid = r["control_id"]
        if cid in seen_cids:
            errs.append(f"DUPLICATE_CONTROL_ID: {cid}")
        seen_cids.add(cid)

        ctrl = cc_by_id.get(cid)
        if not ctrl:
            errs.append(f"UNKNOWN_COMMON_CONTROL: {cid}")
            continue

        # Cross-check canonical_control_id (optional improvement)
        if r.get("canonical_control_id") != f"srf.control.common.{cid}":
            errs.append(f"CANONICAL_CONTROL_ID_MISMATCH: {cid} got {r.get('canonical_control_id')}")

        if r["source"].get("blob") != blobs["data/common-controls.json"]:
            errs.append(f"SOURCE_BLOB_MISMATCH: {cid}")
        if r["source"].get("record_id") != cid:
            errs.append(f"SOURCE_RECORD_ID_MISMATCH: {cid}")
        if r["source_statement"] != ctrl["description"]:
            errs.append(f"SOURCE_STATEMENT_NOT_VERBATIM: {cid}")
        if r["layers"] != [ctrl["layer"]]:
            errs.append(f"LAYER_MISMATCH: {cid}")
        if r["accountable_role"] != ctrl["accountable_persona"]:
            errs.append(f"ACCOUNTABLE_ROLE_MISMATCH: {cid}")
        if r["accountable_by_model"] != ctrl["accountable_by_model"]:
            errs.append(f"ACCOUNTABLE_BY_MODEL_MISMATCH: {cid}")
        if r["operating_models"] != ctrl["operating_models"]:
            errs.append(f"OPERATING_MODELS_MISMATCH: {cid}")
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
            req_slot_ids.add(pid)
            slots_by_id[pid] = p
            if p["source"].get("blob") != blobs["data/common-controls.json"]:
                errs.append(f"PARAM_SOURCE_BLOB_MISMATCH: {pid}")
            if p["source"].get("record_id") != cid:
                errs.append(f"PARAM_SOURCE_RECORD_MISMATCH: {pid}")
            if p["value_status"] == "tier_defined":
                observed_tier_slots.add((cid, p["source"]["field"]))
            if p["source"]["field"] == "threshold.window":
                if p.get("constraints", {}).get("operator"):
                    errs.append(f"WINDOW_SLOT_HAS_COMPARISON_OPERATOR: {pid}")
                exp_sk = expected_schedule_kind(ctrl["threshold"]["window"])
                if p.get("schedule_kind") != exp_sk:
                    errs.append(f"SCHEDULE_KIND_MISMATCH: {pid} expected {exp_sk}, got {p.get('schedule_kind')}")
            if p["source"]["field"] == "threshold.param" and p["type"] in ("percentage", "number", "duration"):
                methods = {v["method"] for v in r["verification_method"]}
                if "test" not in methods:
                    errs.append(f"G4_MISSING_TEST_VERIFICATION_METHOD: {cid}")

        used_phs = set(PLACEHOLDER_RE.findall(r["statement"]))
        dangling = used_phs - req_slot_ids
        if dangling:
            errs.append(f"DANGLING_PLACEHOLDER: {cid} {sorted(dangling)}")
        if re.search(r"review window\s+\{\{[^}]+-param\}\}", r["statement"], re.IGNORECASE):
            errs.append(f"BOOLEAN_PARAM_IN_REVIEW_WINDOW: {cid}")

        for ev in r["required_evidence"]:
            if ev["status"] == "tbd":
                tbd_ev_count += 1
            if ev["status"] == "unverified_proposal":
                unverified_ev_ids.append(cid)
            if ev["ocsf_class"] != ctrl["threshold"]["evidence"]["ocsf_class"]:
                errs.append(f"OCSF_CLASS_NOT_VERBATIM: {cid}")

        errs.extend(validate_drivers(r.get("parent_driver", []), src, cid))

    if mode == "release":
        expected_cids = set(cc_by_id.keys())
        if seen_cids != expected_cids:
            errs.append(f"STANDARD_COVERAGE_MISMATCH: missing={sorted(expected_cids - seen_cids)}, extra={sorted(seen_cids - expected_cids)}")
        expected_tier_slots = set()
        for cid, ctrl in cc_by_id.items():
            if ctrl["threshold"]["param"] == "tier-defined":
                expected_tier_slots.add((cid, "threshold.param"))
            if ctrl["threshold"]["window"] == "tier-defined":
                expected_tier_slots.add((cid, "threshold.window"))
        if observed_tier_slots != expected_tier_slots:
            errs.append(
                f"TIER_SLOT_EXACT_MISMATCH: missing={sorted(expected_tier_slots - observed_tier_slots)}, "
                f"extra={sorted(observed_tier_slots - expected_tier_slots)}"
            )
        if tbd_ev_count != 17:
            errs.append(f"TBD_EVIDENCE_COUNT_MISMATCH: expected 17, got {tbd_ev_count}")
        if unverified_ev_ids != ["SRF-COM-L2-004"]:
            errs.append(f"UNVERIFIED_PROPOSAL_MISMATCH: expected ['SRF-COM-L2-004'], got {unverified_ev_ids}")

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
    release = validate_release_fixtures(src, pol_v, std_v)
    errors = []
    if not om_check["passed"]:
        errors.extend(om_check["errors"])
    if not pyramid["unchanged"]:
        errors.extend("PYRAMID_TOKEN_MISSING: " + t for t in pyramid["missing_tokens"])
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
