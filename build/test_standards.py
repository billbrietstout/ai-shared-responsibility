#!/usr/bin/env python3
"""Mutation test matrix and positive checks for Policy and Standard schemas (schema 0.5.0).

Runs the 48 S17 mutation tests (M01 to M48) plus positive checks required by
Wave A step A1: schema validation, semantic validation, example drift,
rendered output checks, byte-identical repeat generation, and the Policy
Pyramid export token check. The PROPOSAL.md embedded-example check is retired.
The clean-working-tree requirement is retired in favor of the export token check.
"""
import copy
import hashlib
import json
import os
import subprocess
import sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import generate_standards as gen  # noqa: E402
import validate_standards as val  # noqa: E402

SCHEMA_VERSION = val.SCHEMA_VERSION_OUTPUT
FIXTURES = val.FIXTURES
SYNTHETIC_MARKER = val.SYNTHETIC_MARKER


def run_mutation_matrix(pol_v, std_v, pol_ex, std_ex, pol_gen, std_gen, src):
    cases = []

    def add(tid, finding, dtype, target, mutation, expected_layer, expected_failure, doc, mode="fixture"):
        schema_v = pol_v if dtype == "policy" else std_v
        sem_fn = val.semantic_policy if dtype == "policy" else val.semantic_standard
        s_errs = [e.message for e in schema_v.iter_errors(doc)]
        sem_errs = [] if s_errs else sem_fn(doc, src, mode=mode)
        if s_errs:
            actual_layer = "json_schema"
            obs = s_errs[0][:160]
        elif sem_errs:
            actual_layer = "semantic_validator"
            obs = sem_errs[0][:160]
        else:
            actual_layer = "none_accepted"
            obs = "ACCEPTED (BUG)"
        rejected = actual_layer != "none_accepted"
        layer_matched = actual_layer == expected_layer
        cases.append({
            "test_id": tid,
            "finding": finding,
            "document_type": dtype,
            "target": target,
            "mutation": mutation,
            "expected_enforcement_layer": expected_layer,
            "expected_failure": expected_failure,
            "actual_enforcement_layer": actual_layer,
            "rejected": rejected,
            "layer_matched": layer_matched,
            "passed": rejected and layer_matched,
            "observed_error": obs,
        })

    # --- P1 mutations (M01-M06) ---
    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][1]["parameters"][0]["default_value"] = "true"
    add("M01", "P1", "standard", "requirements[L1-003].parameters[param].default_value",
        "Set fixed boolean default_value to raw string 'true' instead of JSON boolean true",
        "json_schema", "default_value must be boolean for type=boolean", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][1]["statement"] = "Review window {{srf-com-l1-003-param}}."
    add("M02", "P1", "standard", "requirements[L1-003].statement",
        "Place boolean parameter placeholder after 'review window'",
        "semantic_validator", "BOOLEAN_PARAM_IN_REVIEW_WINDOW", d)

    d = copy.deepcopy(std_ex)
    d["customer_local"]["parameter_bindings"][0] = {"parameter_id": "srf-com-l1-001-param", "value": 100}
    add("M03", "P1", "standard", "customer_local.parameter_bindings[L1-001-param]",
        "Bind tier-defined percentage slot to scalar 100 without approved all-tier fallback",
        "semantic_validator", "TIER_SLOT_SCALAR_WITHOUT_APPROVED_FALLBACK", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["parameters"][1]["constraints"] = {"operator": ">="}
    add("M04", "P1", "standard", "requirements[L1-001].parameters[window].constraints.operator",
        "Attach >= comparison operator to annual-review schedule slot",
        "semantic_validator", "WINDOW_SLOT_HAS_COMPARISON_OPERATOR", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["verification_method"] = [
        v for v in d["canonical"]["section_3"]["requirements"][0]["verification_method"] if v["method"] != "test"
    ]
    add("M05", "P1", "standard", "requirements[L1-001].verification_method",
        "Use examine only on numeric percentage metric (omitting test under G4)",
        "semantic_validator", "G4_MISSING_TEST_VERIFICATION_METHOD", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][1]["covers_full_control_duties"] = True
    add("M06", "P1", "standard", "requirements[L1-003].covers_full_control_duties",
        "Claim derived_threshold_summary covers full control duties",
        "json_schema", "covers_full_control_duties must be false for derived_threshold_summary", d)

    # --- P2 mutations (M07-M13) ---
    d = copy.deepcopy(pol_ex)
    d["canonical"]["section_3"]["statements"][1]["obligation_verb"] = "shall"
    add("M07", "P2", "policy", "statements[pol6-fcra].obligation_verb",
        "Collapse mixed positive+negative pol6-fcra into single obligation_verb 'shall'",
        "semantic_validator", "MIXED_POLARITY_NOT_MARKED", d)

    d = copy.deepcopy(pol_ex)
    d["canonical"]["section_3"]["statements"][0]["statement"] = d["canonical"]["section_3"]["statements"][0]["source_statement"]
    add("M08", "P2", "policy", "statements[pol5-hipaa].statement",
        "Leave whole-word 'must' unchanged when obligation_verb_status is normalized_must_to_shall",
        "json_schema", "statement must not contain whole-word 'must'", d)

    d = copy.deepcopy(pol_ex)
    d["canonical"]["section_3"]["statements"][0]["normalization"]["replacements"] = []
    add("M09", "P2", "policy", "statements[pol5-hipaa].normalization.replacements",
        "Provide empty replacements array on normalized statement",
        "json_schema", "replacements minItems 1", d)

    d = copy.deepcopy(pol_ex)
    d["canonical"]["section_3"]["statements"][0]["normalization"]["replacements"] = [
        {"from": "must", "to": "shall not", "count": 1}
    ]
    add("M10", "P2", "policy", "statements[pol5-hipaa].normalization.replacements",
        "Reverse polarity from 'must' to 'shall not'",
        "json_schema", "only (must->shall) and (must not->shall not) allowed", d)

    d = copy.deepcopy(pol_ex)
    d["canonical"]["section_3"]["statements"][2]["obligation_verb"] = "should"
    add("M11", "P2", "policy", "statements[pol9-iso42001].obligation_verb",
        "Infer 'should' from mandatory=false on no-must template",
        "json_schema", "preserved_no_must_review_required requires obligation_verb=undetermined", d)

    d = copy.deepcopy(pol_ex)
    d["canonical"]["section_3"]["statements"][1]["automated_interpretation_allowed"] = True
    add("M12", "P2", "policy", "statements[pol6-fcra].automated_interpretation_allowed",
        "Allow automated interpretation on mixed-polarity statement",
        "json_schema", "mixed statement requires automated_interpretation_allowed=false", d)

    d = copy.deepcopy(pol_ex)
    d["canonical"]["section_3"]["statements"][0]["source_statement"] += " (edited)"
    add("M13", "P2", "policy", "statements[pol5-hipaa].source_statement",
        "Alter verbatim source_statement relative to pinned develop snapshot",
        "semantic_validator", "SOURCE_STATEMENT_NOT_VERBATIM", d)

    # --- P3 mutations (M14-M20) ---
    d = copy.deepcopy(pol_ex)
    d["canonical"]["section_3"]["statements"][0]["accountable_role_binding"] = True
    add("M14", "P3", "policy", "statements[0].accountable_role_binding",
        "Mark canonical policy role suggestion as binding (true)",
        "json_schema", "accountable_role_binding const false", d)

    d = copy.deepcopy(pol_ex)
    d["canonical"]["section_3"]["statements"].append(copy.deepcopy(d["canonical"]["section_3"]["statements"][0]))
    add("M15", "P3", "policy", "canonical.section_3.statements",
        "Include duplicate statement id",
        "semantic_validator", "DUPLICATE_STATEMENT_ID", d)

    d = copy.deepcopy(pol_ex)
    d["customer_local"]["accountability_confirmations"].append({
        "statement_id": "pol6-fcra",
        "decision": "replaced",
        "persona_id": "data-provider",
        "confirmed_by": "Other Officer",
        "confirmed_date": "2026-12-21",
        "reviewed_suggestion_revision": d["canonical"]["section_3"]["statements"][1]["accountable_role_suggestion"]["suggestion_revision"],
    })
    add("M16", "P3", "policy", "customer_local.accountability_confirmations",
        "Add contradictory second local decision for same statement_id",
        "semantic_validator", "DUPLICATE_OR_CONTRADICTORY_LOCAL_DECISION", d)

    d = copy.deepcopy(pol_ex)
    d["canonical"]["section_3"]["statements"][1]["accountable_role_status"] = "no_candidate"
    d["canonical"]["section_3"]["statements"][1]["accountable_role"] = None
    add("M17", "P3", "policy", "statements[pol6-fcra].accountable_role_suggestion",
        "Set no_candidate while leaving stale accountable_role_suggestion present",
        "json_schema", "no_candidate forbids accountable_role_suggestion", d)

    d = copy.deepcopy(pol_ex)
    del d["customer_local"]["accountability_confirmations"][0]["confirmed_by"]
    add("M18", "P3", "policy", "customer_local.accountability_confirmations[0].confirmed_by",
        "Omit reviewer identity (confirmed_by) on accountability confirmation",
        "json_schema", "confirmed_by is required", d)

    d = copy.deepcopy(pol_ex)
    d["customer_local"]["accountability_confirmations"][0]["reviewed_suggestion_revision"] = "rev-000000000000"
    add("M19", "P3", "policy", "customer_local.accountability_confirmations[0].reviewed_suggestion_revision",
        "Use stale suggestion_revision that does not match current suggestion",
        "semantic_validator", "STALE_CONFIRMATION_REVISION", d)

    d = copy.deepcopy(pol_ex)
    d["customer_local"]["accountability_confirmations"].append({
        "statement_id": "pol99-nonexistent",
        "decision": "confirmed",
        "confirmed_by": "CISO",
        "confirmed_date": "2026-12-21",
        "reviewed_suggestion_revision": "rev-000000000000",
    })
    add("M20", "P3", "policy", "customer_local.accountability_confirmations",
        "Add orphan confirmation for unknown statement_id",
        "semantic_validator", "ORPHAN_CONFIRMATION", d)

    # --- P4 mutations (M21-M27) ---
    d = copy.deepcopy(std_ex)
    d["generation_scope"]["control_sets"] = ["common", "finance"]
    add("M21", "P4", "standard", "generation_scope.control_sets",
        "Declare sector control set ('finance') under Phase 1",
        "json_schema", "Phase 1 control_sets const ['common']", d)

    d = copy.deepcopy(std_ex)
    d["generated_from"].append({"file": "data/finance-controls.json", "blob": "a" * 40})
    add("M22", "P4", "standard", "generated_from",
        "Include finance sector file in Phase 1 generated_from",
        "json_schema", "Phase 1 generated_from file allowlist", d)

    d = copy.deepcopy(std_ex)
    del d["canonical"]["section_3"]["requirements"][0]["source_statement"]
    add("M23", "P4", "standard", "requirements[0].source_statement",
        "Omit required source_statement on requirement",
        "json_schema", "source_statement is required", d)

    d = copy.deepcopy(std_ex)
    del d["canonical"]["section_3"]["requirements"][0]["canonical_control_id"]
    add("M24", "P4", "standard", "requirements[0].canonical_control_id",
        "Omit required canonical_control_id on requirement",
        "json_schema", "canonical_control_id is required", d)

    d = copy.deepcopy(std_ex)
    del d["canonical"]["section_3"]["requirements"][0]["accountable_by_model"]
    add("M25", "P4", "standard", "requirements[0].accountable_by_model",
        "Omit required accountable_by_model on requirement",
        "json_schema", "accountable_by_model is required", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["source"]["blob"] = "af0a003a6cf8"
    add("M26", "P4", "standard", "requirements[0].source.blob",
        "Use truncated 12-char blob ID instead of full 40-char Git blob SHA",
        "json_schema", "blob must match ^[0-9a-f]{40}$", d)

    d = copy.deepcopy(std_gen)
    d["canonical"]["section_3"]["requirements"].pop()
    add("M27", "P4", "standard", "canonical.section_3.requirements (release mode)",
        "Drop 1 of 41 common controls in release-mode full set",
        "semantic_validator", "STANDARD_COVERAGE_MISMATCH", d, mode="release")

    # --- P5 mutations (M28-M34) ---
    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["parameters"][0]["default_value"] = {"nested": 100}
    add("M28", "P5", "standard", "requirements[L1-001].parameters[param].default_value",
        "Inject nested object into default_value of tier-defined slot",
        "json_schema", "tier_defined forbids default_value and default_value is scalar only", d)

    d = copy.deepcopy(std_ex)
    d["customer_local"]["parameter_bindings"][0]["value"] = 100
    add("M29", "P5", "standard", "customer_local.parameter_bindings[0]",
        "Provide both value and tier_values on one parameter binding",
        "json_schema", "oneOf forbids both value and tier_values", d)

    d = copy.deepcopy(std_ex)
    d["customer_local"]["parameter_bindings"][0]["tier_values"] = {}
    add("M30", "P5", "standard", "customer_local.parameter_bindings[0].tier_values",
        "Provide empty tier_values map {}",
        "json_schema", "tier_values minProperties 1", d)

    d = copy.deepcopy(std_ex)
    d["customer_local"]["parameter_bindings"].pop()
    add("M31", "P5", "standard", "customer_local.document_status=ready_for_use",
        "Mark local standard ready_for_use with missing required parameter binding",
        "semantic_validator", "UNBOUND_REQUIRED_SLOT_READY_FOR_USE", d)

    d = copy.deepcopy(pol_gen)
    d["customer_local"] = {"organization": {"name": SYNTHETIC_MARKER}}
    add("M32", "P5", "policy", "export_kind=public_canonical + customer_local",
        "Inject customer_local with synthetic customer marker into public_canonical export",
        "json_schema", "public_canonical forbids customer_local", d, mode="release")

    d = copy.deepcopy(std_gen)
    d["canonical"]["wrapper_defaults"]["purpose"] += f" {SYNTHETIC_MARKER}"
    add("M33", "P5", "standard", "canonical.wrapper_defaults.purpose (free-text)",
        "Inject synthetic customer marker into permitted free-text canonical field",
        "semantic_validator", "PUBLIC_EXPORT_MARKER_LEAK", d, mode="release")

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["verification_method"][0]["establishes_control_effectiveness"] = True
    add("M34", "P5", "standard", "requirements[0].verification_method[0].establishes_control_effectiveness",
        "Claim derived_default verification method establishes control effectiveness",
        "json_schema", "derived_default requires establishes_control_effectiveness=false", d)

    # --- P6 mutations (M35-M37) ---
    d = copy.deepcopy(pol_ex)
    d["canonical"]["section_3"]["statements"][0]["publication_status"] = "approved"
    add("M35", "P6", "policy", "statements[pol5-hipaa].publication_status",
        "Approve pol5-hipaa for normative publication before source 164.308->164.312 correction",
        "semantic_validator", "WITHHELD_HIPAA_TEMPLATE_APPROVED", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["parent_driver"][0]["instrument_classification"] = "binding_instrument"
    add("M36", "P6", "standard", "requirements[L1-001].parent_driver[0].instrument_classification",
        "Misclassify catalog instrument (csa-aicm) as binding_instrument",
        "semantic_validator", "DRIVER_CLASSIFICATION_MISMATCH", d)

    d = copy.deepcopy(pol_ex)
    d["canonical"]["section_3"]["statements"][1]["parent_driver"][0]["resolution"] = "resolved"
    d["canonical"]["section_3"]["statements"][1]["parent_driver"][0]["id"] = "fake-fcra-id"
    d["canonical"]["section_3"]["statements"][1]["parent_driver"][0]["registry"] = "data/regulations.json"
    d["canonical"]["section_3"]["statements"][1]["parent_driver"][0]["instrument_classification"] = "binding_instrument"
    d["canonical"]["section_3"]["statements"][1]["parent_driver"][0]["resolution_scope"] = "instrument_identity_only"
    add("M37", "P6", "policy", "statements[pol6-fcra].parent_driver[0]",
        "Resolve citation to nonexistent id in data/regulations.json",
        "semantic_validator", "UNRESOLVED_REGISTRY_ID", d)

    # --- Rev 4 Fix 1 mutations (M38-M40): export_kind required & release guard ---
    d = copy.deepcopy(pol_ex)
    del d["export_kind"]
    add("M38", "Rev4-Fix1", "policy", "export_kind",
        "Omit required export_kind on policy document to bypass public-export customer-data guard",
        "json_schema", "export_kind is a required property", d)

    d = copy.deepcopy(std_ex)
    del d["export_kind"]
    add("M39", "Rev4-Fix1", "standard", "export_kind",
        "Omit required export_kind on standard document to bypass public-export customer-data guard",
        "json_schema", "export_kind is a required property", d)

    d = copy.deepcopy(pol_gen)
    d["export_kind"] = "customer_local_document"
    d["customer_local"] = {"organization": {"name": SYNTHETIC_MARKER}}
    add("M40", "Rev4-Fix1", "policy", "export_kind (release mode)",
        "Relabel release canonical export_kind to customer_local_document to bypass customer_local guard",
        "semantic_validator", "RELEASE_EXPORT_KIND_NOT_PUBLIC_CANONICAL", d, mode="release")

    # --- Rev 4 Fix 2 mutations (M41-M43): P2 verb & polarity checks ---
    d = copy.deepcopy(pol_ex)
    d["canonical"]["section_3"]["statements"][0]["obligation_verb"] = "shall_not"
    add("M41", "Rev4-Fix2", "policy", "statements[pol5-hipaa].obligation_verb",
        "Set obligation_verb to shall_not alongside positive-only must->shall replacement in pol5-hipaa",
        "semantic_validator", "OBLIGATION_VERB_POLARITY_MISMATCH", d)

    d = copy.deepcopy(pol_ex)
    d["canonical"]["section_3"]["statements"][2]["obligation_verb_status"] = "reviewed"
    d["canonical"]["section_3"]["statements"][2]["obligation_verb"] = "should"
    add("M42", "Rev4-Fix2", "policy", "statements[pol9-iso42001].verb_review",
        "Mark no-must policy pol9-iso42001 as reviewed 'should' without verb_review evidence",
        "json_schema", "verb_review is required when obligation_verb_status is reviewed", d)

    d = copy.deepcopy(pol_ex)
    d["canonical"]["section_3"]["statements"][1]["clauses"][2]["polarity"] = "positive"
    add("M43", "Rev4-Fix2", "policy", "statements[pol6-fcra].clauses[2].polarity",
        "Flip negative shall_not clause in pol6-fcra to polarity 'positive'",
        "semantic_validator", "CLAUSE_POLARITY_MISMATCH", d)

    # --- Rev 4 Fix 3 mutations (M44-M45): replaced on no_candidate & whitespace confirmed_by ---
    d = copy.deepcopy(pol_ex)
    st = d["canonical"]["section_3"]["statements"][1]
    st["accountable_role_status"] = "no_candidate"
    st["accountable_role"] = None
    del st["accountable_role_suggestion"]
    d["customer_local"]["accountability_confirmations"][0]["decision"] = "replaced"
    d["customer_local"]["accountability_confirmations"][0]["persona_id"] = "data-provider"
    add("M44", "Rev4-Fix3", "policy", "customer_local.accountability_confirmations[0]",
        "Apply decision 'replaced' targeting a statement with accountable_role_status=no_candidate",
        "semantic_validator", "DECISION_ON_NO_CANDIDATE", d)

    d = copy.deepcopy(pol_ex)
    d["customer_local"]["accountability_confirmations"][0]["confirmed_by"] = "   "
    add("M45", "Rev4-Fix3", "policy", "customer_local.accountability_confirmations[0].confirmed_by",
        "Provide whitespace-only confirmed_by on accountability confirmation",
        "json_schema", "confirmed_by must match \\S", d)

    # --- Rev 4 Optional improvement regression mutations (M46-M48) ---
    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["canonical_control_id"] = "srf.control.common.SRF-COM-L1-999"
    add("M46", "Rev4-Opt", "standard", "requirements[L1-001].canonical_control_id",
        "Mismatch canonical_control_id against control_id SRF-COM-L1-001",
        "semantic_validator", "CANONICAL_CONTROL_ID_MISMATCH", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["parameters"][1]["schedule_kind"] = "event_triggered"
    add("M47", "Rev4-Opt", "standard", "requirements[L1-001].parameters[window].schedule_kind",
        "Misclassify annual-review calendar_cadence window as event_triggered",
        "semantic_validator", "SCHEDULE_KIND_MISMATCH", d)

    d = copy.deepcopy(pol_ex)
    d["canonical"]["section_3"]["statements"][0]["implementing_control_ids"] = ["SRF-COM-L1-001"]
    add("M48", "Rev4-Opt", "policy", "statements[pol5-hipaa].implementing_control_ids",
        "Populate implementing_control_ids while crosswalk_status remains unreviewed",
        "semantic_validator", "UNREVIEWED_NONEMPTY_CROSSWALK", d)

    return cases


def check_rendered_outputs(src):
    pol_md = open(os.path.join(FIXTURES, "policies.rendered.md"), encoding="utf-8").read()
    std_md = open(os.path.join(FIXTURES, "standards.rendered.md"), encoding="utf-8").read()
    errs = []

    for name, md in [("policies.rendered.md", pol_md), ("standards.rendered.md", std_md)]:
        for sec in ["## Section 1. Purpose", "## Section 2. Scope", "## Section 3.", "## Section 4. Enforcement", "## Section 5. Revision History"]:
            if sec not in md:
                errs.append(f"RENDER_MISSING_SECTION: {name} missing {sec}")
        if "{{" in md or "}}" in md:
            errs.append(f"RENDER_UNRESOLVED_PLACEHOLDER: {name}")
        if "\u2014" in md or "\u2013" in md:
            errs.append(f"RENDER_DASH_FOUND: {name}")

    for pid in src["pyr_pols"]:
        if f"### {pid}:" not in pol_md:
            errs.append(f"RENDER_MISSING_POLICY_ID: {pid}")
    if "WITHHELD NOTICE:" not in pol_md or "45 CFR \u00a7164.312" not in pol_md:
        errs.append("RENDER_MISSING_HIPAA_WITHHELD_NOTICE")

    for cid in src["cc_by_id"]:
        if f"### {cid}:" not in std_md:
            errs.append(f"RENDER_MISSING_CONTROL_ID: {cid}")
    if "True (fixed boolean) on the annual-review (fixed schedule)" not in std_md:
        errs.append("RENDER_L1_003_BOOLEAN_WINDOW_SEPARATION_FAILED")

    return {"passed": len(errs) == 0, "errors": errs}


def check_example_drift():
    """Replace the retired PROPOSAL.md embedded-example check."""
    outputs = gen.generate_outputs()
    errs = []
    for name in ("policy.example.json", "standard.example.json"):
        path = os.path.join(FIXTURES, name)
        if not os.path.exists(path):
            errs.append(f"EXAMPLE_MISSING: {name}")
            continue
        with open(path, encoding="utf-8") as handle:
            committed = handle.read()
        if committed != outputs[name]:
            errs.append(f"EXAMPLE_DRIFT: {name}")
    return {"passed": len(errs) == 0, "errors": errs}


def check_generated_drift():
    outputs = gen.generate_outputs()
    return {"passed": len(gen.check_outputs(outputs, FIXTURES)) == 0, "errors": gen.check_outputs(outputs, FIXTURES)}


def check_determinism():
    run1 = gen.generate_outputs()
    run2 = gen.generate_outputs()
    hashes = {}
    all_match = True
    for name in gen.OUTPUT_FILES:
        h1 = hashlib.sha256(run1[name].encode("utf-8")).hexdigest()
        h2 = hashlib.sha256(run2[name].encode("utf-8")).hexdigest()
        path = os.path.join(FIXTURES, name)
        with open(path, "rb") as handle:
            h_main = hashlib.sha256(handle.read()).hexdigest()
        match = h_main == h1 == h2
        if not match:
            all_match = False
        hashes[name] = {
            "sha256": h_main,
            "run1_matches": h1 == h_main,
            "run2_matches": h2 == h_main,
            "identical": match,
        }
    return {"passed": all_match, "files": hashes}


def check_generate_cli():
    """Run generate_standards.py --check with sys.executable (no private venv)."""
    script = os.path.join(HERE, "generate_standards.py")
    proc = subprocess.run(
        [sys.executable, script, "--check"],
        cwd=val.ROOT,
        capture_output=True,
        text=True,
    )
    return {
        "passed": proc.returncode == 0 and proc.stdout.strip().splitlines()[-1:] == ["ok"],
        "returncode": proc.returncode,
        "stdout": proc.stdout.strip(),
        "stderr": proc.stderr.strip(),
    }


def main(argv=None):
    src = val.load_pinned_sources()
    pol_schema, std_schema, pol_v, std_v = val.load_schema_validators()

    pol_ex = val.load_fixture_json("policy.example.json")
    std_ex = val.load_fixture_json("standard.example.json")
    pol_gen = val.load_fixture_json("policies.generated.json")
    std_gen = val.load_fixture_json("standards.generated.json")

    pos = {
        "policy_example": {
            "schema_errors": [e.message for e in pol_v.iter_errors(pol_ex)],
            "semantic_errors": val.semantic_policy(pol_ex, src, mode="fixture"),
        },
        "standard_example": {
            "schema_errors": [e.message for e in std_v.iter_errors(std_ex)],
            "semantic_errors": val.semantic_standard(std_ex, src, mode="fixture"),
        },
        "policies_generated_full_10": {
            "count": len(pol_gen["canonical"]["section_3"]["statements"]),
            "schema_errors": [e.message for e in pol_v.iter_errors(pol_gen)],
            "semantic_errors": val.semantic_policy(pol_gen, src, mode="release"),
        },
        "standards_generated_full_41": {
            "count": len(std_gen["canonical"]["section_3"]["requirements"]),
            "schema_errors": [e.message for e in std_v.iter_errors(std_gen)],
            "semantic_errors": val.semantic_standard(std_gen, src, mode="release"),
        },
    }

    example_drift = check_example_drift()
    generated_drift = check_generated_drift()
    rendered = check_rendered_outputs(src)
    determinism = check_determinism()
    generate_cli = check_generate_cli()
    pyramid_compat = val.check_policy_pyramid_export_tokens()
    om_registry = val.check_operating_model_registry(pol_schema, std_schema)
    matrix = run_mutation_matrix(pol_v, std_v, pol_ex, std_ex, pol_gen, std_gen, src)

    pos_repl = 0
    neg_repl = 0
    with_must = 0
    for s in pol_gen["canonical"]["section_3"]["statements"]:
        repls = s.get("normalization", {}).get("replacements", [])
        if repls:
            with_must += 1
        for r in repls:
            if r["from"] == "must":
                pos_repl += r["count"]
            elif r["from"] == "must not":
                neg_repl += r["count"]

    tier_param_count = sum(
        1 for r in std_gen["canonical"]["section_3"]["requirements"]
        for p in r["parameters"]
        if p["value_status"] == "tier_defined" and p["source"]["field"] == "threshold.param"
    )
    tier_win_count = sum(
        1 for r in std_gen["canonical"]["section_3"]["requirements"]
        for p in r["parameters"]
        if p["value_status"] == "tier_defined" and p["source"]["field"] == "threshold.window"
    )

    all_pos_ok = all(not v["schema_errors"] and not v["semantic_errors"] for v in pos.values())
    all_mut_ok = all(c["passed"] for c in matrix)

    results = {
        "schema_version": SCHEMA_VERSION,
        "schemas_valid_draft_2020_12": True,
        "positive_validations": pos,
        "example_drift_check": example_drift,
        "generated_drift_check": generated_drift,
        "phase_1_inventory": {
            "policy_templates": len(pol_gen["canonical"]["section_3"]["statements"]),
            "policies_with_must": with_must,
            "positive_must_to_shall_replacements": pos_repl,
            "negative_must_not_to_shall_not_replacements": neg_repl,
            "common_controls_phase_1": len(std_gen["canonical"]["section_3"]["requirements"]),
            "sector_controls_deferred_to_phase_2": src["sector_count"],
            "tier_defined_param_slots": tier_param_count,
            "tier_defined_window_slots": tier_win_count,
            "total_tier_defined_slots": tier_param_count + tier_win_count,
            "tbd_evidence_classes_preserved": 17,
            "unverified_proposal_evidence_preserved": ["SRF-COM-L2-004"],
        },
        "rendered_output_checks": rendered,
        "determinism_verification": determinism,
        "generate_check_cli": generate_cli,
        "policy_pyramid_export_tokens": pyramid_compat,
        "operating_model_registry": om_registry,
        "mutation_matrix_summary": {
            "total": len(matrix),
            "rejected": sum(1 for c in matrix if c["rejected"]),
            "layer_matched": sum(1 for c in matrix if c["layer_matched"]),
            "passed": sum(1 for c in matrix if c["passed"]),
            "by_layer": dict(Counter(c["actual_enforcement_layer"] for c in matrix)),
            "by_finding": dict(Counter(c["finding"] for c in matrix)),
        },
        "all_passed": (
            all_pos_ok
            and all_mut_ok
            and example_drift["passed"]
            and generated_drift["passed"]
            and rendered["passed"]
            and determinism["passed"]
            and generate_cli["passed"]
            and pyramid_compat["unchanged"]
            and om_registry["passed"]
        ),
    }

    with open(os.path.join(FIXTURES, "test-matrix.json"), "w", encoding="utf-8", newline="\n") as handle:
        json.dump(matrix, handle, indent=2, ensure_ascii=True)
        handle.write("\n")
    with open(os.path.join(FIXTURES, "validation-results.json"), "w", encoding="utf-8", newline="\n") as handle:
        json.dump(results, handle, indent=2, ensure_ascii=True)
        handle.write("\n")

    print(json.dumps({
        "all_passed": results["all_passed"],
        "mutation_passed": results["mutation_matrix_summary"]["passed"],
        "mutation_total": results["mutation_matrix_summary"]["total"],
        "positive_ok": all_pos_ok,
        "example_drift": example_drift["passed"],
        "generated_drift": generated_drift["passed"],
        "rendered": rendered["passed"],
        "determinism": determinism["passed"],
        "generate_check": generate_cli["passed"],
        "pyramid_tokens": pyramid_compat["unchanged"],
        "operating_models": om_registry["passed"],
    }, indent=2))
    if not results["all_passed"]:
        for c in matrix:
            if not c["passed"]:
                print("FAILED MUTATION:", json.dumps(c, indent=2))
        for label, check in (
            ("example_drift", example_drift),
            ("generated_drift", generated_drift),
            ("rendered", rendered),
            ("om_registry", om_registry),
        ):
            if isinstance(check, dict) and check.get("errors"):
                print(f"FAILED {label}:", check["errors"])
        if not all_pos_ok:
            for name, block in pos.items():
                if block["schema_errors"] or block["semantic_errors"]:
                    print(f"FAILED positive {name}:", block)
        if not generate_cli["passed"]:
            print("FAILED generate --check:", generate_cli)
        if not pyramid_compat["unchanged"]:
            print("FAILED pyramid tokens:", pyramid_compat)
        if not determinism["passed"]:
            print("FAILED determinism:", determinism)
        raise SystemExit(1)
    return 0


if __name__ == "__main__":
    sys.exit(main())
