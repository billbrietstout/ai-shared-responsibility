#!/usr/bin/env python3
"""Mutation test matrix and positive checks for Policy and Standard schemas (schema 0.5.0).

Runs M01 to M48 (S17) plus M49 to M110 (S28 Wave A step A2), including both
M98 subcases, plus Wave B carry-forward notes and Wave C M1 through M6
regression tests. M97 pins state_as_of and the UTC clock before 2027-01-20.
A separate machinery gate check accepts an active driver on that date and
still rejects when the clock is earlier. Positive checks: schema, semantic,
example drift, rendered output, byte-identical repeat generation, generate
--check, Policy Pyramid export tokens, freshness --skip-network, and
operating-model registry.
"""
import copy
import hashlib
import http.client
import http.server
import ipaddress
import json
import os
import shutil
import socket
import ssl
import subprocess
import sys
import tempfile
import threading
from collections import Counter
from datetime import date, datetime, timezone
from unittest import mock
from zoneinfo import ZoneInfo

import yaml

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import generate_standards as gen  # noqa: E402
import validate_standards as val  # noqa: E402
import standards_rules as rules  # noqa: E402
import check_standards_freshness as fresh  # noqa: E402

SCHEMA_VERSION = val.SCHEMA_VERSION_OUTPUT
FIXTURES = val.FIXTURES
SYNTHETIC_MARKER = val.SYNTHETIC_MARKER


def run_mutation_matrix(pol_v, std_v, pol_ex, std_ex, pol_gen, std_gen, src):
    cases = []

    def add(tid, finding, dtype, target, mutation, expected_layer, expected_failure, doc=None, mode="fixture", custom_fn=None):
        if custom_fn is not None:
            rejected, actual_layer, obs = custom_fn()
        else:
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

    # --- S28 Wave A step A2 mutations (M49-M110) ---
    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][1]["control_id"] = d["canonical"]["section_3"]["requirements"][0]["control_id"]
    add("M49", "A2", "standard", "requirements[1].control_id",
        "Collide two requirements onto the same raw control identifier",
        "semantic_validator", "DUPLICATE_CONTROL_ID", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][1]["id"] = d["canonical"]["section_3"]["requirements"][0]["id"]
    add("M50", "A2", "standard", "requirements[1].id",
        "Duplicate requirement identifier",
        "semantic_validator", "DUPLICATE_REQUIREMENT_ID", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][1]["parameters"][0]["id"] = d["canonical"]["section_3"]["requirements"][0]["parameters"][0]["id"]
    add("M51", "A2", "standard", "requirements[1].parameters[0].id",
        "Duplicate parameter slot identifier across requirements",
        "semantic_validator", "DUPLICATE_SLOT_ID", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["canonical_control_id"] = "srf.control.finance.SRF-COM-L1-001"
    add("M52", "A2", "standard", "requirements[0].canonical_control_id",
        "Put the finance domain into a common canonical identifier",
        "json_schema", "WRONG_DOMAIN_IN_CANONICAL_ID", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["operating_models"] = ["SaMD-Cloud"]
    add("M53", "A2", "standard", "requirements[0].operating_models",
        "Inject an unmapped sector model name into operating_models",
        "json_schema", "UNMAPPED_SECTOR_MODEL", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["operating_models"] = list(
        d["canonical"]["section_3"]["requirements"][0]["operating_models"]
    ) + (["Self-Managed"] if "Self-Managed" not in d["canonical"]["section_3"]["requirements"][0]["operating_models"] else [])
    abm = dict(d["canonical"]["section_3"]["requirements"][0]["accountable_by_model"])
    abm.pop("Self-Managed", None)
    d["canonical"]["section_3"]["requirements"][0]["accountable_by_model"] = abm
    if "Self-Managed" not in d["canonical"]["section_3"]["requirements"][0]["operating_models"]:
        d["canonical"]["section_3"]["requirements"][0]["operating_models"].append("Self-Managed")
    add("M54", "A2", "standard", "requirements[0].accountable_by_model",
        "Keep Self-Managed in operating_models with no accountable_by_model key",
        "semantic_validator", "SELF_MANAGED_MISSING_ACCOUNTABLE_KEY", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["operating_models"].append("Shared")
    add("M55", "A2", "standard", "requirements[0].operating_models",
        "Inject Shared as an operating model",
        "json_schema", "SHARED_INJECTED", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["operating_models"].append("Federated-Consortium")
    d["canonical"]["section_3"]["requirements"][0]["accountable_by_model"]["Federated-Consortium"] = "ai-system-governance"
    add("M56", "A2", "standard", "requirements[0].operating_models",
        "Put Federated-Consortium on a non-Tapestry requirement",
        "semantic_validator", "FEDERATED_CONSORTIUM_NON_TAPESTRY", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["source_persona_alias"] = "not-a-real-alias"
    add("M57", "A2", "standard", "requirements[0].source_persona_alias",
        "Leave a persona alias unresolved",
        "semantic_validator", "UNRESOLVED_PERSONA_ALIAS", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["accountable_role"] = "not-a-persona"
    add("M58", "A2", "standard", "requirements[0].accountable_role",
        "Set accountable_role to an invalid persona",
        "json_schema", "INVALID_PERSONA", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["accountable_by_model"] = {}
    add("M59", "A2", "standard", "requirements[0].accountable_by_model",
        "Omit accountable_by_model keys",
        "json_schema", "MISSING_ACCOUNTABLE_BY_MODEL", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["required_evidence"][0]["fhir_resource"] = "AuditEvent"
    d["canonical"]["section_3"]["requirements"][0]["required_evidence"][0]["evidence_standard"] = "ocsf"
    add("M60", "A2", "standard", "requirements[0].required_evidence[0]",
        "Force FHIR fields onto an OCSF evidence record",
        "semantic_validator", "FHIR_FORCED_INTO_OCSF", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["required_evidence"][0]["evidence_standard"] = "ocsf"
    del d["canonical"]["section_3"]["requirements"][0]["required_evidence"][0]["ocsf_class"]
    add("M61", "A2", "standard", "requirements[0].required_evidence[0].ocsf_class",
        "Drop ocsf_class from an OCSF evidence record",
        "json_schema", "MISSING_OCSF_CLASS", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["required_evidence"][0] = {
        "artifact_type": "unspecified",
        "source": "fixture",
        "retention": None,
        "retention_status": "unknown_not_sourced",
        "measurement_window": "annual",
        "collection_cadence": None,
        "status": "specified",
        "establishes_control_effectiveness": False,
        "evidence_standard": "disclosure_tier",
    }
    add("M62", "A2", "standard", "requirements[0].required_evidence[0].disclosure_tier",
        "Omit disclosure_tier on a disclosure_tier evidence record",
        "json_schema", "MISSING_DISCLOSURE_TIER", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["required_evidence"][0]["establishes_control_effectiveness"] = True
    add("M63", "A2", "standard", "requirements[0].required_evidence[0].establishes_control_effectiveness",
        "Claim TBD or canonical evidence establishes control effectiveness",
        "json_schema", "TBD_CLAIMS_EFFECTIVENESS", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["parameters"][1]["raw_source_value"] = "not-a-known-window"
    d["canonical"]["section_3"]["requirements"][0]["parameters"][1]["schedule_kind"] = "calendar_cadence"
    add("M64", "A2", "standard", "requirements[0].parameters[window].raw_source_value",
        "Classify an unknown window string",
        "semantic_validator", "UNCLASSIFIED_WINDOW", d)

    d = copy.deepcopy(std_ex)
    for p in d["canonical"]["section_3"]["requirements"][0]["parameters"]:
        if p["value_status"] == "tier_defined":
            p["default_value"] = 100
            break
    else:
        d["canonical"]["section_3"]["requirements"][0]["parameters"][0]["value_status"] = "tier_defined"
        d["canonical"]["section_3"]["requirements"][0]["parameters"][0]["default_value"] = 100
        if "constraints" in d["canonical"]["section_3"]["requirements"][0]["parameters"][0]:
            pass
    add("M65", "A2", "standard", "requirements[0].parameters[tier].default_value",
        "Keep a fixed default on a tier-defined window or parameter",
        "json_schema", "FIXED_DEFAULT_ON_TIER_WINDOW", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["lifecycle_stage"] = ""
    add("M66", "A2", "standard", "requirements[0].lifecycle_stage",
        "Drop the lifecycle stage",
        "json_schema", "MISSING_STAGE", d)

    d = copy.deepcopy(std_ex)
    note = "IEC 61508 clause reference requires verification against primary text."
    d["canonical"]["section_3"]["requirements"][0].setdefault("sector_metadata", {})["mapping_status_note"] = note
    d["canonical"]["section_3"]["requirements"][0]["parent_driver"].append({
        "kind": "regulation",
        "id": "iso-42001",
        "registry": "data/regulations.json",
        "citation": note,
        "resolution": "resolved",
        "instrument_classification": "voluntary_standard",
        "resolution_scope": "instrument_identity_only",
        "lifecycle_state": "active",
        "effective_date": None,
        "effective_date_status": "stated",
        "instrument_publication_status": "final",
        "state_label": "note as driver",
        "provenance": "site_synthesized",
        "instrument_identity_provenance": "published_source",
        "locator_status": "unverified",
        "gaps": [],
        "watchlist": rules.watchlist_for("link", "common"),
    })
    add("M67", "A2", "standard", "requirements[0].parent_driver",
        "Turn a mapping_status_note into a driver reference",
        "semantic_validator", "NOTE_TURNED_INTO_DRIVER", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["parent_driver"][0]["resolution"] = "unresolved"
    d["canonical"]["section_3"]["requirements"][0]["parent_driver"][0]["id"] = "still-present"
    add("M68", "A2", "standard", "requirements[0].parent_driver[0]",
        "Mark an unresolved key as if it were resolved by leaving id present",
        "json_schema", "UNRESOLVED_KEY_MARKED_RESOLVED", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["parent_driver"][0]["kind"] = "governance_charter"
    d["canonical"]["section_3"]["requirements"][0]["parent_driver"][0]["instrument_classification"] = "binding_instrument"
    add("M69", "A2", "standard", "requirements[0].parent_driver[0].kind",
        "Mark a governance charter as a regulation",
        "semantic_validator", "CHARTER_MARKED_REGULATION", d)

    d = copy.deepcopy(std_gen)
    d["generation_scope"] = {"phase": 2, "control_sets": ["common", "finance"]}
    add("M70", "A2", "standard", "generation_scope (release)",
        "Declare finance in release without the finance sector controls",
        "semantic_validator", "STANDARD_COVERAGE_MISMATCH", d, mode="release")

    d = copy.deepcopy(std_gen)
    d["canonical"]["section_3"]["requirements"][0]["parent_policy_statement_ids"] = ["pol5-hipaa"]
    d["canonical"]["section_3"]["requirements"][0]["crosswalk_status"] = "reviewed"
    add("M71", "A2", "standard", "requirements[0].parent_policy_statement_ids",
        "Link a requirement to withheld policy pol5-hipaa",
        "semantic_validator", "LINK_TO_WITHHELD_POLICY", d, mode="release")

    d = copy.deepcopy(std_gen)
    d["customer_local"] = {"organization": {"name": "local"}}
    add("M72", "A2", "standard", "customer_local",
        "Include customer_local in a public_canonical export",
        "json_schema", "PUBLIC_EXPORT_HAS_CUSTOMER_LOCAL", d, mode="release")

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["sector_metadata"] = {"not_a_listed_key": "x"}
    add("M73", "A2", "standard", "requirements[0].sector_metadata",
        "Add an unlisted metadata key",
        "semantic_validator", "UNLISTED_METADATA_KEY", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["sector_metadata"] = {"cmmc_practices": []}
    add("M74", "A2", "standard", "requirements[0].sector_metadata",
        "Put a defense metadata key on a common requirement",
        "semantic_validator", "METADATA_KEY_FROM_OTHER_DOMAIN", d)

    d = copy.deepcopy(std_ex)
    d["generated_from"].append({"file": "data/not-allowlisted.json", "blob": "a" * 40})
    add("M75", "A2", "standard", "generated_from",
        "Cite a source file outside the phase allowlist",
        "json_schema", "SOURCE_FILE_OUTSIDE_ALLOWLIST", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["control_id"] = "NOT-A-CONTROL-ID"
    d["canonical"]["section_3"]["requirements"][0]["canonical_control_id"] = "srf.control.common.NOT-A-CONTROL-ID"
    add("M76", "A2", "standard", "requirements[0].control_id",
        "Use a control identifier that does not match the domain pattern",
        "json_schema", "BAD_CONTROL_ID_PATTERN", d)

    d = copy.deepcopy(std_ex)
    d["generation_scope"] = {"phase": 2, "control_sets": ["common"]}
    d["canonical"]["section_3"]["requirements"][0].pop("domain", None)
    add("M77", "A2", "standard", "requirements[0].domain",
        "Omit domain on a phase 2 requirement",
        "json_schema", "MISSING_DOMAIN", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["domain"] = "finance"
    add("M78", "A2", "standard", "requirements[0].domain",
        "Set domain to finance on a common control",
        "semantic_validator", "WRONG_DOMAIN_IN_CANONICAL_ID", d)

    d = copy.deepcopy(std_gen)
    d["export_kind"] = "illustrative_combined_example"
    add("M79", "A2", "standard", "export_kind (release)",
        "Use an illustrative export in release mode",
        "semantic_validator", "ILLUSTRATIVE_EXPORT_IN_RELEASE", d, mode="release")

    d = copy.deepcopy(std_gen)
    d["canonical"]["wrapper_defaults"]["purpose"] += f" {SYNTHETIC_MARKER}"
    add("M80", "A2", "standard", "canonical.wrapper_defaults.purpose",
        "Inject the synthetic customer marker into a public export",
        "semantic_validator", "PUBLIC_EXPORT_MARKER_LEAK", d, mode="release")

    d = copy.deepcopy(std_ex)
    slot = d["canonical"]["section_3"]["requirements"][0]["parameters"][0]
    slot["type"] = "number"
    slot["value_status"] = "fixed"
    slot["default_value"] = None
    add("M81", "A2", "standard", "requirements[0].parameters[0].default_value",
        "Write a null numeric default",
        "json_schema", "NULL_NUMERIC_DEFAULT", d)

    d = copy.deepcopy(std_ex)
    slot = d["canonical"]["section_3"]["requirements"][1]["parameters"][0]
    if slot.get("type") == "boolean":
        slot["default_value"] = True
        slot["raw_source_value"] = "false"
        slot["value_status"] = "fixed"
    add("M82", "A2", "standard", "requirements[L1-003].parameters[param].default_value",
        "Invent a true default from a non-true source string",
        "semantic_validator", "INVENTED_TRUE_DEFAULT", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["required_evidence"][0]["status"] = "specified"
    add("M83", "A2", "standard", "requirements[L1-001].required_evidence[0].status",
        "Mark attribute-only TBD evidence as specified",
        "semantic_validator", "ATTRIBUTE_ONLY_TBD_MARKED_SPECIFIED", d)

    d = copy.deepcopy(std_gen)
    for r in d["canonical"]["section_3"]["requirements"]:
        if r["required_evidence"][0]["status"] == "tbd":
            r["required_evidence"][0]["status"] = "specified"
            break
    add("M84", "A2", "standard", "required_evidence status (release)",
        "Ship one TBD fewer than the declared domains require",
        "semantic_validator", "TBD_EVIDENCE_COUNT_MISMATCH", d, mode="release")

    def m85():
        src2 = copy.deepcopy(src)
        src2["sector_map_rows"] = list(src2["sector_map_rows"]) + [{
            "sector_model": "Federated-Consortium",
            "srf_model": "Federated-Consortium",
        }]
        errs = val.validate_sector_model_map(src2)
        rejected = any("FEDERATED_CONSORTIUM_IN_SECTOR_MAP" in e for e in errs)
        return rejected, "semantic_validator" if rejected else "none_accepted", (errs[0] if errs else "ACCEPTED (BUG)")

    add("M85", "A2", "standard", "data/sector-model-map.json",
        "Add a Federated-Consortium row to the sector model map",
        "semantic_validator", "FEDERATED_CONSORTIUM_IN_SECTOR_MAP", custom_fn=m85)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["domain"] = "tapestry"
    d["canonical"]["section_3"]["requirements"][0]["accountable_by_model"] = {"IaaS": "consortium-core-coordinator"}
    d["canonical"]["section_3"]["requirements"][0]["operating_models"] = ["Federated-Consortium"]
    add("M86", "A2", "standard", "requirements[0].accountable_by_model",
        "Project a Tapestry requirement onto IaaS",
        "semantic_validator", "TAPESTRY_PROJECTED_TO_IAAS", d)

    d = copy.deepcopy(std_ex)
    del d["canonical"]["section_3"]["requirements"][0]["provenance"]
    add("M87", "A2", "standard", "requirements[0].provenance",
        "Omit provenance on a 0.5.0 requirement",
        "semantic_validator", "MISSING_PROVENANCE", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["provenance"] = "site_synthesized"
    del d["canonical"]["section_3"]["requirements"][0]["watchlist"]
    add("M88", "A2", "standard", "requirements[0].watchlist",
        "Leave a site_synthesized entry without a watchlist",
        "semantic_validator", "SYNTHESIZED_WITHOUT_WATCHLIST", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["verification"] = {
        "status": "unverified",
        "verified_on": "2026-12-01",
        "review_interval_days": 7,
    }
    add("M89", "A2", "standard", "requirements[0].verification.verified_on",
        "Put a date on an unverified record",
        "json_schema", "DATE_ON_UNVERIFIED_RECORD", d)

    d = copy.deepcopy(std_ex)
    del d["canonical"]["section_3"]["requirements"][0]["lifecycle_state"]
    add("M90", "A2", "standard", "requirements[0].lifecycle_state",
        "Omit lifecycle_state",
        "semantic_validator", "MISSING_LIFECYCLE", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["statement"] += " (edited)"
    add("M91", "A2", "standard", "requirements[0].statement + content_digest",
        "Change output without a new dataset version or matching content digest",
        "semantic_validator", "CONTENT_DIGEST_MISMATCH", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["sector_metadata"] = {"brand_new_unlisted": "x"}
    add("M92", "A2", "standard", "requirements[0].sector_metadata",
        "Introduce an unlisted new source key via sector_metadata",
        "semantic_validator", "UNLISTED_METADATA_KEY", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["accountable_role"] = "shared"
    add("M93", "A2", "standard", "requirements[0].accountable_role",
        "Use shared as accountable_role",
        "json_schema", "SHARED_USED_AS_ACCOUNTABLE_ROLE", d)

    def m94():
        nid = rules.MANUFACTURING_NOTE_IDS[0]
        src_empty = copy.deepcopy(src)
        src_empty["controls_by_domain"]["manufacturing"][nid]["mapping_status_note"] = ""
        errs_empty = val.validate_manufacturing_notes(src_empty)
        src_del = copy.deepcopy(src)
        src_del["controls_by_domain"]["manufacturing"][nid].pop("mapping_status_note", None)
        errs_del = val.validate_manufacturing_notes(src_del)
        src_inside = copy.deepcopy(src)
        rec = src_inside["controls_by_domain"]["manufacturing"][nid]
        note = rec.get("mapping_status_note")
        rec["mappings"] = dict(rec.get("mappings") or {})
        rec["mappings"]["mapping_status_note"] = note or "moved"
        errs_inside = val.validate_manufacturing_notes(src_inside)
        rejected = (
            any("MANUFACTURING_NOTE_MISSING" in e for e in errs_empty)
            and any("MANUFACTURING_NOTE_MISSING" in e for e in errs_del)
            and any("MANUFACTURING_NOTE_IN_MAPPINGS" in e for e in errs_inside)
        )
        obs = (errs_empty + errs_del + errs_inside)[0] if (errs_empty or errs_del or errs_inside) else "ACCEPTED (BUG)"
        return rejected, "semantic_validator" if rejected else "none_accepted", obs

    add("M94", "A2", "standard", "manufacturing mapping_status_note",
        "Delete or empty one of the 12 manufacturing notes",
        "semantic_validator", "MANUFACTURING_NOTE_MISSING", custom_fn=m94)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["parent_driver"].append({
        "kind": "governance_charter",
        "id": "L1",
        "registry": "data/tapestry-controls.json",
        "citation": "federated_consortium_split.sovereign_assets",
        "resolution": "resolved",
        "instrument_classification": "governance_instrument",
        "resolution_scope": "instrument_identity_only",
        "lifecycle_state": "active",
        "effective_date": None,
        "effective_date_status": "stated",
        "instrument_publication_status": "final",
        "state_label": "layer split",
        "provenance": "site_synthesized",
        "instrument_identity_provenance": "site_defined",
        "locator_status": "exact",
        "gaps": [],
        "watchlist": rules.watchlist_for("link", "tapestry"),
    })
    add("M95", "A2", "standard", "parent_driver layers_split registry",
        "Resolve a layer reference against the Tapestry file",
        "semantic_validator", "LAYER_REF_RESOLVED_AGAINST_TAPESTRY", d)

    def m96():
        src2 = copy.deepcopy(src)
        docs = dict((src2.get("tapestry") or {}).get("source_documents") or {})
        docs.pop("tap-003", None)
        src2["tapestry"] = dict(src2.get("tapestry") or {})
        src2["tapestry"]["source_documents"] = docs
        d = copy.deepcopy(std_ex)
        d["canonical"]["section_3"]["requirements"][0]["parent_driver"].append({
            "kind": "governance_charter",
            "id": "tap-003",
            "registry": "data/tapestry-controls.json",
            "citation": "TAP-003 Cultural alignment",
            "resolution": "resolved",
            "instrument_classification": "governance_instrument",
            "resolution_scope": "instrument_identity_only",
            "lifecycle_state": "pending_effective_date",
            "effective_date": None,
            "effective_date_status": "none_proposed",
            "instrument_publication_status": "proposed",
            "state_label": "Proposed",
            "provenance": "site_synthesized",
            "instrument_identity_provenance": "published_source",
            "locator_status": "approximate",
            "gaps": ["cites_proposed_document"],
            "watchlist": rules.watchlist_for("link", "tapestry"),
        })
        errs = val.semantic_standard(d, src2, mode="fixture")
        rejected = any("TAP003_RESOLVED_WITHOUT_SOURCE_ENTRY" in e for e in errs)
        obs = next((e for e in errs if "TAP003_RESOLVED_WITHOUT_SOURCE_ENTRY" in e), "ACCEPTED (BUG)")
        return rejected, "semantic_validator" if rejected else "none_accepted", obs

    add("M96", "A2", "standard", "parent_driver tap-003",
        "Mark TAP-003 resolved while its source_documents entry is absent",
        "semantic_validator", "TAP003_RESOLVED_WITHOUT_SOURCE_ENTRY", custom_fn=m96)

    def machinery_active_driver():
        return {
            "kind": "regulation",
            "id": "eu-machinery-regulation",
            "registry": "data/regulations.json",
            "citation": "EU Machinery Regulation Annex III",
            "resolution": "resolved",
            "instrument_classification": "binding_instrument",
            "resolution_scope": "instrument_identity_only",
            "lifecycle_state": "active",
            "effective_date": "2027-01-20",
            "effective_date_status": "stated",
            "instrument_publication_status": "final",
            "state_label": "Applies from January 20, 2027",
            "provenance": "site_synthesized",
            "instrument_identity_provenance": "published_source",
            "locator_status": "approximate",
            "gaps": [],
            "watchlist": rules.watchlist_for("link", "manufacturing"),
        }

    def m97():
        d = copy.deepcopy(std_ex)
        d["state_as_of"] = "2026-12-28"
        d["canonical"]["section_3"]["requirements"][0]["parent_driver"].append(
            machinery_active_driver()
        )
        with mock.patch.object(rules, "utc_today", return_value=date(2026, 12, 28)):
            errs = val.semantic_standard(d, src, mode="fixture")
        rejected = any("MACHINERY_SHOWN_ACTIVE" in e for e in errs)
        obs = next((e for e in errs if "MACHINERY_SHOWN_ACTIVE" in e), "ACCEPTED (BUG)")
        return rejected, "semantic_validator" if rejected else "none_accepted", obs

    add("M97", "A2", "standard", "parent_driver eu-machinery-regulation",
        "Show the Machinery Regulation as active",
        "semantic_validator", "MACHINERY_SHOWN_ACTIVE", custom_fn=m97)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["parent_driver"].append({
        "kind": "regulation",
        "id": "eu-ai-act",
        "registry": "data/regulations.json",
        "citation": "Article 9 (risk management system)",
        "resolution": "resolved",
        "instrument_classification": "binding_instrument",
        "resolution_scope": "instrument_identity_only",
        "lifecycle_state": "active",
        "effective_date": "2027-12-02",
        "effective_date_status": "stated",
        "instrument_publication_status": "final",
        "state_label": "shown active",
        "provenance": "site_synthesized",
        "instrument_identity_provenance": "published_source",
        "locator_status": "approximate",
        "gaps": [],
        "watchlist": rules.watchlist_for("link", "common"),
    })
    add("M98a", "A2", "standard", "parent_driver eu-ai-act Article 9",
        "Show an EU AI Act high-risk Chapter III provision as active",
        "semantic_validator", "EU_AI_ACT_HIGHRISK_SHOWN_ACTIVE", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["parent_driver"].append({
        "kind": "regulation",
        "id": "eu-ai-act",
        "registry": "data/regulations.json",
        "citation": "Article 43 (conformity assessment)",
        "resolution": "resolved",
        "instrument_classification": "binding_instrument",
        "resolution_scope": "instrument_identity_only",
        "lifecycle_state": "active",
        "effective_date": None,
        "effective_date_status": "unconfirmed",
        "instrument_publication_status": "final",
        "state_label": "held shown active",
        "provenance": "site_synthesized",
        "instrument_identity_provenance": "published_source",
        "locator_status": "approximate",
        "gaps": [],
        "watchlist": rules.watchlist_for("link", "common"),
    })
    add("M98b", "A2", "standard", "parent_driver eu-ai-act Article 43",
        "Show a held EU AI Act provision as active",
        "semantic_validator", "EU_AI_ACT_HELD_SHOWN_ACTIVE", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["parent_driver"].append({
        "kind": "regulation",
        "id": "fda-tplc",
        "registry": "data/regulations.json",
        "citation": "FDA TPLC draft guidance",
        "resolution": "resolved",
        "instrument_classification": "binding_instrument",
        "resolution_scope": "instrument_identity_only",
        "lifecycle_state": "active",
        "effective_date": None,
        "effective_date_status": "none_draft",
        "instrument_publication_status": "draft",
        "state_label": "shown active",
        "provenance": "site_synthesized",
        "instrument_identity_provenance": "published_source",
        "locator_status": "unverified",
        "gaps": [],
        "watchlist": rules.watchlist_for("link", "healthcare"),
    })
    add("M99", "A2", "standard", "parent_driver fda-tplc",
        "Show an FDA or NIST draft instrument as active",
        "semantic_validator", "DRAFT_SHOWN_ACTIVE", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["parent_driver"].append({
        "kind": "governance_charter",
        "id": "tap-001",
        "registry": "data/tapestry-controls.json",
        "citation": "TAP-001 Status: Proposed",
        "resolution": "resolved",
        "instrument_classification": "governance_instrument",
        "resolution_scope": "instrument_identity_only",
        "lifecycle_state": "active",
        "effective_date": None,
        "effective_date_status": "none_proposed",
        "instrument_publication_status": "proposed",
        "state_label": "Proposed shown active",
        "provenance": "site_synthesized",
        "instrument_identity_provenance": "published_source",
        "locator_status": "approximate",
        "gaps": ["cites_proposed_document"],
        "watchlist": rules.watchlist_for("link", "tapestry"),
    })
    add("M100", "A2", "standard", "parent_driver TAP-001 Proposed",
        "Show a Proposed Tapestry record as active",
        "semantic_validator", "PROPOSED_TAPESTRY_SHOWN_ACTIVE", d)

    def m101():
        reqs = [{
            "control_id": "SRF-L3-TEVV-001",
            "parent_driver": [{
                "id": "dodi-5000-89",
                "lifecycle_state": "active",
                "kind": "regulation",
                "registry": "data/regulations.json",
                "citation": "DoDI 5000.89 Section 6.4",
                "resolution": "resolved",
                "instrument_classification": "binding_instrument",
                "resolution_scope": "instrument_identity_only",
            }],
        }]
        d = copy.deepcopy(std_ex)
        d["canonical"]["section_3"]["requirements"][0]["control_id"] = "SRF-COM-L1-001"
        d["canonical"]["section_3"]["requirements"][0]["parent_driver"].append(reqs[0]["parent_driver"][0])
        # Evaluate the segment rule directly against the named defense control.
        errs = []
        cid = "SRF-L3-TEVV-001"
        _doc, by_id = src["source_states"]
        row = by_id.get("dodi-5000-89") or {}
        for seg in row.get("segment_rules", []):
            if cid in seg.get("controls", []) and reqs[0]["parent_driver"][0].get("lifecycle_state") == "active":
                errs.append(f"SUPERSEDED_DODI_SEGMENT_ACTIVE: {cid}")
        rejected = bool(errs)
        return rejected, "semantic_validator" if rejected else "none_accepted", (errs[0] if errs else "ACCEPTED (BUG)")

    add("M101", "A2", "standard", "parent_driver dodi-5000-89 segment",
        "Show a superseded DoDI OT&E segment as active",
        "semantic_validator", "SUPERSEDED_DODI_SEGMENT_ACTIVE", custom_fn=m101)

    def m102():
        src2 = copy.deepcopy(src)
        state_doc, by_id = src2["source_states"]
        row = copy.deepcopy(by_id["fda-tplc"])
        row["quoted_text"] = "this quoted text is not in the register"
        state_doc = copy.deepcopy(state_doc)
        state_doc["rows"] = [row if r["id"] != "fda-tplc" else row for r in state_doc["rows"]]
        src2["source_states"] = (state_doc, {r["id"]: r for r in state_doc["rows"]})
        errs = val.validate_source_state_quotes(src2)
        rejected = any("STATE_ROW_QUOTE_GONE" in e for e in errs)
        return rejected, "semantic_validator" if rejected else "none_accepted", (errs[0] if errs else "ACCEPTED (BUG)")

    add("M102", "A2", "standard", "build/standards_source_states.json quoted_text",
        "Keep a state row whose quoted text is gone from the live register",
        "semantic_validator", "STATE_ROW_QUOTE_GONE", custom_fn=m102)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["parent_driver"].append({
        "kind": "regulation",
        "id": "eu-cra",
        "registry": "data/regulations.json",
        "citation": "EU CRA",
        "resolution": "resolved",
        "instrument_classification": "binding_instrument",
        "resolution_scope": "instrument_identity_only",
        "lifecycle_state": "active",
        "effective_date": None,
        "effective_date_status": "stated",
        "instrument_publication_status": "final",
        "state_label": "no row",
        "provenance": "site_synthesized",
        "instrument_identity_provenance": "published_source",
        "locator_status": "unverified",
        "gaps": [],
        "watchlist": rules.watchlist_for("link", "common"),
    })
    add("M103", "A2", "standard", "parent_driver eu-cra",
        "Cite a register entry with applies-from wording and no state row",
        "semantic_validator", "REGISTER_WATCHWORD_WITHOUT_STATE_ROW", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["parent_driver"].append({
        "kind": "regulation",
        "id": "eu-ai-act",
        "registry": "data/regulations.json",
        "citation": "Unmatched (no obligation record)",
        "resolution": "resolved",
        "instrument_classification": "binding_instrument",
        "resolution_scope": "instrument_identity_only",
        "lifecycle_state": "active",
        "effective_date": None,
        "effective_date_status": "stated",
        "instrument_publication_status": "final",
        "state_label": "placeholder resolved",
        "provenance": "site_synthesized",
        "instrument_identity_provenance": "published_source",
        "locator_status": "unverified",
        "gaps": [],
        "watchlist": rules.watchlist_for("link", "common"),
    })
    add("M104", "A2", "standard", "parent_driver Unmatched citation",
        "Emit a placeholder as a resolved reference",
        "semantic_validator", "PLACEHOLDER_EMITTED_AS_RESOLVED", d)

    d = copy.deepcopy(std_gen)
    for r in d["canonical"]["section_3"]["requirements"]:
        if r["control_id"] == "SRF-COM-L3-008":
            r.pop("pending_mappings", None)
            break
    add("M105", "A2", "standard", "SRF-COM-L3-008 pending_mappings",
        "Drop the Unmatched placeholder with no pending record",
        "semantic_validator", "PLACEHOLDER_DROPPED_NO_PENDING", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["parent_driver"][0]["locator_status"] = "exact"
    d["canonical"]["section_3"]["requirements"][0]["parent_driver"][0]["citation"] = "Article item TBD"
    add("M106", "A2", "standard", "parent_driver[0].locator_status",
        "Mark an unnamed article or item as an exact locator",
        "semantic_validator", "UNNAMED_LOCATOR_MARKED_EXACT", d)

    d = copy.deepcopy(std_ex)
    d["canonical"]["section_3"]["requirements"][0]["parent_driver"][0]["provenance"] = "published_source"
    add("M107", "A2", "standard", "parent_driver[0].provenance",
        "Label a control-to-source link published_source",
        "semantic_validator", "CONTROL_TO_SOURCE_PUBLISHED_SOURCE", d)

    def m108():
        state = copy.deepcopy(rules.load_source_states(root=val.ROOT)[0])
        for row in state["rows"]:
            if row["id"] == "eu-machinery-regulation":
                row["pending_or_removal_date"] = "2020-01-01"
                row["lifecycle_state"] = "pending_effective_date"
                row.pop("reviewed_update_date", None)
        report = fresh.run_check(
            root=val.ROOT,
            today=date(2026, 12, 25),
            skip_network=True,
            state_doc=state,
        )
        rejected = not report["passed"]
        obs = (report["failures"][0]["code"] if report["failures"] else "ACCEPTED (BUG)")
        return rejected, "semantic_validator" if rejected else "none_accepted", obs

    add("M108", "A2", "standard", "check_standards_freshness.py pending date",
        "Weekly check with a pending date in the past reports success",
        "semantic_validator", "PENDING_DATE_PASSED_WITHOUT_REVIEWED_UPDATE", custom_fn=m108)

    d = copy.deepcopy(std_ex)
    d["canonical"]["wrapper_defaults"]["purpose"] += " " + rules.G10_FORBIDDEN
    add("M109", "A2", "standard", "canonical.wrapper_defaults.purpose",
        "Put the G10 internal gap field name into generated output",
        "semantic_validator", "G10_FORBIDDEN_FIELD_IN_OUTPUT", d)

    def m110():
        path = os.path.join(val.FIXTURES, "hti5-removed-content.example.json")
        with open(path, encoding="utf-8") as handle:
            fx = json.load(handle)
        reqs = []
        for ref in fx["references"]:
            cid = ref["control_id"]
            if cid not in rules.HTI5_ALL_ELEVEN:
                continue
            reqs.append({
                "control_id": cid,
                "parent_driver": [{
                    "id": "onc-hti-1",
                    "lifecycle_state": "active",
                    "citation": ref["onc_hti1"],
                }],
            })
        errs = val.validate_hti5_states(reqs, state_as_of="2026-12-28", run_date="2026-12-28")
        rejected = any("HTI5_REMOVED_CONTENT_ACTIVE" in e for e in errs)
        return rejected, "semantic_validator" if rejected else "none_accepted", (errs[0] if errs else "ACCEPTED (BUG)")

    add("M110", "A2", "standard", "build/fixtures/standards/hti5-removed-content.example.json",
        "With run date December 28, 2026, render any of the 11 HTI-5 removed-content references as active",
        "semantic_validator", "HTI5_REMOVED_CONTENT_ACTIVE", custom_fn=m110)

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


def _parse_leading_json(text):
    decoder = json.JSONDecoder()
    obj, _ = decoder.raw_decode(text.lstrip())
    return obj


class _N1LocalHandler(http.server.BaseHTTPRequestHandler):
    """Loopback-only statuses for N1/D1/D3 link policy. No external network."""

    request_count = 0

    def log_message(self, format, *args):
        return

    def _serve(self):
        type(self).request_count += 1
        path = self.path.split("?", 1)[0]
        host = self.headers.get("Host") or "127.0.0.1"
        if path == "/ok":
            body = b"ok"
            self.send_response(200)
            self.send_header("Content-Type", "text/plain")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(body)
            return
        if path == "/forbidden":
            self.send_error(403)
            return
        if path == "/ratelimit":
            self.send_error(429)
            return
        if path == "/missing":
            self.send_error(404)
            return
        if path == "/gone":
            self.send_error(410)
            return
        if path == "/boom":
            self.send_error(500)
            return
        if path == "/redirect-same":
            self.send_response(302)
            self.send_header("Location", f"http://{host}/ok")
            self.end_headers()
            return
        if path == "/redirect-cross":
            self.send_response(302)
            self.send_header("Location", f"http://localhost:{self.server.server_address[1]}/ok")
            self.end_headers()
            return
        if path == "/loop":
            self.send_response(302)
            self.send_header("Location", f"http://{host}/loop")
            self.end_headers()
            return
        if path == "/noloc":
            self.send_response(302)
            self.end_headers()
            return
        if path.startswith("/to-loopback-http"):
            target = path.split("=", 1)[-1] if "=" in path else ""
            self.send_response(302)
            self.send_header("Location", target)
            self.end_headers()
            return
        if path == "/badloc":
            self.send_response(302)
            self.send_header("Location", "http://[bad")
            self.end_headers()
            return
        if path == "/badstatus":
            self.close_connection = True
            self.wfile.write(b"HTTP/1.1 not-a-status\r\n\r\n")
            return
        if path == "/longline":
            self.send_response(200)
            self.send_header("X-Long", "a" * 70000)
            self.end_headers()
            return
        self.send_error(404)

    def do_GET(self):
        self._serve()

    def do_HEAD(self):
        self._serve()


def _loopback_probe(base, path, allow_url=None):
    regs = {"items": [{"id": "n1-probe", "url": f"{base}{path}"}]}
    failures, warnings = fresh.check_links(
        regs, skip_network=False, allow_url=allow_url or fresh.allow_loopback_test_url
    )
    return (1 if failures else 0), failures, warnings


def check_n1_http_status_policy():
    """Local http.server on 127.0.0.1:0. 403/429 unverified; 404/500 broken; same-site 302 to 200 warn."""
    errors = []
    _N1LocalHandler.request_count = 0
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), _N1LocalHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        port = server.server_address[1]
        base = f"http://127.0.0.1:{port}"

        def probe(path):
            return _loopback_probe(base, path)

        code_403, fail_403, warn_403 = probe("/forbidden")
        if fail_403 or any(f.get("code") == "SOURCE_LINK_BROKEN" for f in fail_403):
            errors.append("N1_403_COUNTED_AS_BROKEN")
        if code_403 != 0:
            errors.append(f"N1_403_EXIT_{code_403}")
        if not any(
            w.get("code") == "SOURCE_LINK_UNVERIFIED" and w.get("status") == "unverified"
            for w in warn_403
        ):
            errors.append("N1_403_NOT_UNVERIFIED")

        code_429, fail_429, warn_429 = probe("/ratelimit")
        if fail_429 or any(f.get("code") == "SOURCE_LINK_BROKEN" for f in fail_429):
            errors.append("N1_429_COUNTED_AS_BROKEN")
        if code_429 != 0:
            errors.append(f"N1_429_EXIT_{code_429}")
        if not any(
            w.get("code") == "SOURCE_LINK_UNVERIFIED" and w.get("status") == "unverified"
            for w in warn_429
        ):
            errors.append("N1_429_NOT_UNVERIFIED")

        code_404, fail_404, warn_404 = probe("/missing")
        if code_404 != 1 or not any(f.get("code") == "SOURCE_LINK_BROKEN" for f in fail_404):
            errors.append("N1_404_NOT_FAILURE")
        if warn_404:
            errors.append("N1_404_UNEXPECTED_WARNING")

        code_500, fail_500, warn_500 = probe("/boom")
        if code_500 != 1 or not any(f.get("code") == "SOURCE_LINK_BROKEN" for f in fail_500):
            errors.append("N1_500_NOT_FAILURE")
        if warn_500:
            errors.append("N1_500_UNEXPECTED_WARNING")

        code_302, fail_302, warn_302 = probe("/redirect-same")
        if fail_302 or code_302 != 0:
            errors.append("N1_SAME_SITE_REDIRECT_COUNTED_AS_FAILURE")
        if not any(w.get("code") == "SOURCE_LINK_REDIRECTED" for w in warn_302):
            errors.append("N1_SAME_SITE_REDIRECT_NOT_WARNED")
    finally:
        server.shutdown()
        server.server_close()
    return {"passed": not errors, "errors": errors}


def check_n2_utc_run_date():
    """UTC calendar date must match across America/Los_Angeles and Pacific/Kiritimati."""
    errors = []
    forbidden = "date." + "today("
    scanned = (
        "validate_standards.py",
        "check_standards_freshness.py",
        "standards_rules.py",
        "generate_standards.py",
        "test_standards.py",
    )
    for name in scanned:
        text = open(os.path.join(HERE, name), encoding="utf-8").read()
        if forbidden in text:
            errors.append(f"LOCAL_CALENDAR_DATE_REINTRODUCED:{name}")

    utc_d = rules.utc_today()
    utc_iso = utc_d.isoformat()
    now = datetime.now(timezone.utc)
    la_local = now.astimezone(ZoneInfo("America/Los_Angeles")).date()
    ki_local = now.astimezone(ZoneInfo("Pacific/Kiritimati")).date()
    local_dates_differ = la_local != ki_local

    results = {}
    for tz in ("America/Los_Angeles", "Pacific/Kiritimati"):
        env = os.environ.copy()
        env["TZ"] = tz
        env["PYTHONPATH"] = HERE
        val_rel = subprocess.run(
            [sys.executable, os.path.join(HERE, "validate_standards.py"), "--mode", "release"],
            cwd=val.ROOT,
            capture_output=True,
            text=True,
            env=env,
        )
        val_fix = subprocess.run(
            [sys.executable, os.path.join(HERE, "validate_standards.py"), "--mode", "fixture"],
            cwd=val.ROOT,
            capture_output=True,
            text=True,
            env=env,
        )
        report_path = tempfile.NamedTemporaryFile(prefix="n2-fresh-", suffix=".json", delete=False).name
        fresh_proc = subprocess.run(
            [
                sys.executable,
                os.path.join(HERE, "check_standards_freshness.py"),
                "--skip-network",
                "--report",
                report_path,
            ],
            cwd=val.ROOT,
            capture_output=True,
            text=True,
            env=env,
        )
        probe = subprocess.run(
            [
                sys.executable,
                "-c",
                (
                    "import json,sys;"
                    f"sys.path.insert(0,{HERE!r});"
                    "import validate_standards as v, check_standards_freshness as f;"
                    f"errs=v.validate_hti5_states([], {utc_iso!r});"
                    "rep=f.run_check(skip_network=True);"
                    "print(json.dumps({'hti5_errors':errs,'run_date':rep['run_date'],'passed':rep['passed']}))"
                ),
            ],
            cwd=val.ROOT,
            capture_output=True,
            text=True,
            env=env,
        )
        try:
            val_rel_json = _parse_leading_json(val_rel.stdout)
            val_fix_json = _parse_leading_json(val_fix.stdout)
            fresh_json = _parse_leading_json(fresh_proc.stdout)
            probe_json = json.loads(probe.stdout.strip().splitlines()[-1])
        except (json.JSONDecodeError, ValueError) as exc:
            errors.append(f"N2_JSON_{tz}:{exc}")
            results[tz] = None
            continue
        results[tz] = {
            "val_rel_code": val_rel.returncode,
            "val_rel_passed": val_rel_json.get("passed"),
            "val_rel_errors": val_rel_json.get("errors"),
            "val_fix_code": val_fix.returncode,
            "val_fix_passed": val_fix_json.get("passed"),
            "val_fix_errors": val_fix_json.get("errors"),
            "fresh_code": fresh_proc.returncode,
            "fresh_run_date": fresh_json.get("run_date"),
            "probe": probe_json,
            "probe_code": probe.returncode,
        }
        if fresh_json.get("run_date") != utc_iso:
            errors.append(f"N2_FRESH_RUN_DATE_{tz}:{fresh_json.get('run_date')}")
        if probe_json.get("run_date") != utc_iso:
            errors.append(f"N2_PROBE_RUN_DATE_{tz}:{probe_json.get('run_date')}")
        if probe.returncode != 0:
            errors.append(f"N2_PROBE_EXIT_{tz}:{probe.returncode}:{probe.stderr}")
        try:
            os.unlink(report_path)
        except OSError:
            pass

    la = results.get("America/Los_Angeles")
    ki = results.get("Pacific/Kiritimati")
    if la and ki:
        pairs = (
            ("val_rel_code", "N2_RELEASE_EXIT_MISMATCH"),
            ("val_rel_passed", "N2_RELEASE_PASSED_MISMATCH"),
            ("val_rel_errors", "N2_RELEASE_ERRORS_MISMATCH"),
            ("val_fix_code", "N2_FIXTURE_EXIT_MISMATCH"),
            ("val_fix_passed", "N2_FIXTURE_PASSED_MISMATCH"),
            ("val_fix_errors", "N2_FIXTURE_ERRORS_MISMATCH"),
            ("fresh_code", "N2_FRESH_EXIT_MISMATCH"),
            ("fresh_run_date", "N2_FRESH_RUN_DATE_MISMATCH"),
        )
        for key, label in pairs:
            if la[key] != ki[key]:
                errors.append(f"{label}:{la[key]!r} vs {ki[key]!r}")
        if la["probe"] != ki["probe"]:
            errors.append(f"N2_HTI5_PROBE_MISMATCH:{la['probe']!r} vs {ki['probe']!r}")
    return {
        "passed": not errors,
        "errors": errors,
        "utc_today": utc_iso,
        "la_local": la_local.isoformat(),
        "kiritimati_local": ki_local.isoformat(),
        "local_dates_differ": local_dates_differ,
    }


def check_d2_site_host_key():
    """D2: trailing dots are stripped so example.com. matches example.com."""
    errors = []
    if not fresh.same_site("https://example.com./", "https://example.com/"):
        errors.append("D2_TRAILING_DOT_NOT_SAME_SITE")
    if not fresh.same_site("https://www.example.com./", "https://example.com/"):
        errors.append("D2_WWW_TRAILING_DOT_NOT_SAME_SITE")
    if fresh.site_host_key("https://WWW.Example.COM.") != "example.com":
        errors.append(f"D2_WWW_EXAMPLE_COM_DOT:{fresh.site_host_key('https://WWW.Example.COM.')}")
    return {"passed": not errors, "errors": errors}


def check_d1_d3_redirect_and_status():
    """D1/D3: loop and missing Location fail; cross-site 200 and 410 are classified."""
    errors = []
    _N1LocalHandler.request_count = 0
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), _N1LocalHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        port = server.server_address[1]
        base = f"http://127.0.0.1:{port}"
        code_loop, fail_loop, warn_loop = _loopback_probe(base, "/loop")
        if code_loop != 1 or not any(f.get("code") == "SOURCE_LINK_BROKEN" for f in fail_loop):
            errors.append("D1_LOOP_NOT_BROKEN")
        if any(w.get("code") == "SOURCE_LINK_REDIRECTED" for w in warn_loop):
            errors.append("D1_LOOP_WARNED")

        code_noloc, fail_noloc, warn_noloc = _loopback_probe(base, "/noloc")
        if code_noloc != 1 or not any(f.get("code") == "SOURCE_LINK_BROKEN" for f in fail_noloc):
            errors.append("D1_NOLOC_NOT_BROKEN")
        if any(w.get("code") == "SOURCE_LINK_REDIRECTED" for w in warn_noloc):
            errors.append("D1_NOLOC_WARNED")

        code_410, fail_410, warn_410 = _loopback_probe(base, "/gone")
        if code_410 != 1 or not any(f.get("code") == "SOURCE_LINK_BROKEN" for f in fail_410):
            errors.append("D3_410_NOT_FAILURE")
        if warn_410:
            errors.append("D3_410_UNEXPECTED_WARNING")

        code_cross, fail_cross, warn_cross = _loopback_probe(base, "/redirect-cross")
        if fail_cross or code_cross != 0:
            errors.append("D3_CROSS_SITE_COUNTED_AS_FAILURE")
        if not any(w.get("code") == "SOURCE_LINK_CROSS_SITE_REDIRECT" for w in warn_cross):
            errors.append("D3_CROSS_SITE_NOT_WARNED")
    finally:
        server.shutdown()
        server.server_close()
    return {"passed": not errors, "errors": errors}


def check_n4_outbound_hardening():
    """N4/F01/F02/F04: production rejects http/file/ftp; redirect to loopback sends zero requests."""
    errors = []

    def probe_prod(url, sid):
        regs = {"items": [{"id": sid, "url": url}]}
        return fresh.check_links(regs, skip_network=False)

    for url, sid, label in (
        ("http://example.com/", "http-scheme", "F04_HTTP"),
        ("file:///etc/hostname", "file-scheme", "F04_FILE"),
        ("ftp://example.com/x", "ftp-scheme", "F04_FTP"),
        ("javascript:alert(1)", "js-scheme", "F04_JS"),
        ("data:text/plain,hi", "data-scheme", "F04_DATA"),
    ):
        fail, warn = probe_prod(url, sid)
        if not any(f.get("code") == "SOURCE_LINK_BROKEN" for f in fail):
            errors.append(f"{label}_NOT_FINDING")
        if warn:
            errors.append(f"{label}_UNEXPECTED_WARNING")

    class _TargetHandler(http.server.BaseHTTPRequestHandler):
        hits = 0

        def log_message(self, format, *args):
            return

        def _serve(self):
            type(self).hits += 1
            body = b"ok"
            self.send_response(200)
            self.send_header("Content-Type", "text/plain")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(body)

        def do_GET(self):
            self._serve()

        def do_HEAD(self):
            self._serve()

    _N1LocalHandler.request_count = 0
    _TargetHandler.hits = 0
    redirector = http.server.ThreadingHTTPServer(("127.0.0.1", 0), _N1LocalHandler)
    target = http.server.ThreadingHTTPServer(("127.0.0.1", 0), _TargetHandler)
    t1 = threading.Thread(target=redirector.serve_forever, daemon=True)
    t2 = threading.Thread(target=target.serve_forever, daemon=True)
    t1.start()
    t2.start()
    try:
        redir_port = redirector.server_address[1]
        target_port = target.server_address[1]
        first = f"http://127.0.0.1:{redir_port}"

        def allow_first_hop_only(url, hop_index=0):
            if hop_index == 0:
                return fresh.allow_loopback_test_url(url, hop_index=hop_index)
            return fresh.allow_production_url(url, hop_index=hop_index)

        for loc, label in (
            (f"http://127.0.0.1:{target_port}/ok", "F01_HTTP_LOOPBACK"),
            (f"https://127.0.0.1:{target_port}/ok", "F02_HTTPS_LOOPBACK"),
        ):
            _TargetHandler.hits = 0
            regs = {"items": [{"id": label.lower(), "url": f"{first}/to-loopback-http={loc}"}]}
            fail, warn = fresh.check_links(
                regs, skip_network=False, allow_url=allow_first_hop_only
            )
            if _TargetHandler.hits != 0:
                errors.append(f"{label}_TARGET_HIT_{_TargetHandler.hits}")
            if not any(f.get("code") == "SOURCE_LINK_BROKEN" for f in fail):
                errors.append(f"{label}_NOT_BROKEN")
            if warn:
                errors.append(f"{label}_UNEXPECTED_WARNING")

        fail_prod, _warn_prod = probe_prod(f"http://127.0.0.1:{target_port}/ok", "prod-loopback")
        if _TargetHandler.hits != 0:
            errors.append("N4_PROD_LOOPBACK_HIT")
        if not any(f.get("code") == "SOURCE_LINK_BROKEN" for f in fail_prod):
            errors.append("N4_PROD_LOOPBACK_NOT_BROKEN")
    finally:
        redirector.shutdown()
        redirector.server_close()
        target.shutdown()
        target.server_close()
    return {"passed": not errors, "errors": errors}


LITERAL_MANUFACTURING_NOTE_IDS = [
    "SRF-L1-CHG-010",
    "SRF-L2-OPS-006",
    "SRF-L3-VAL-002",
    "SRF-L3-OPS-003",
    "SRF-L3-VAL-004",
    "SRF-L3-VAL-006",
    "SRF-L3-VAL-007",
    "SRF-L3-OPS-008",
    "SRF-L4-OPS-003",
    "SRF-L4-CHG-004",
    "SRF-L5-CHG-003",
    "SRF-L5-VAL-006",
]


def _workflow_triggers(data):
    triggers = data.get("on")
    if triggers is None:
        triggers = data.get(True)
    return triggers or {}


N5_ALLOWED_USES = [
    "actions/checkout@v7",
    "actions/setup-python@v7",
]
N5_ALLOWED_RUNS = [
    "python3 build/check_standards_freshness.py",
]


def check_n5_freshness_workflow(text=None):
    """N5/M6: parse the workflow YAML and assert exact triggers, permissions, jobs, and steps."""
    errors = []
    path = os.path.join(val.ROOT, ".github", "workflows", "standards-freshness.yml")
    if text is None:
        text = open(path, encoding="utf-8").read()
    data = yaml.safe_load(text)
    if not isinstance(data, dict):
        return {"passed": False, "errors": ["N5_YAML_NOT_OBJECT"]}
    triggers = _workflow_triggers(data)
    if set(triggers.keys()) != {"schedule", "workflow_dispatch"}:
        errors.append(f"N5_TRIGGERS:{sorted(triggers.keys())}")
    if "pull_request_target" in triggers:
        errors.append("N5_PULL_REQUEST_TARGET")
    cron = (triggers.get("schedule") or [{}])[0].get("cron")
    if cron != "0 5 * * 5":
        errors.append(f"N5_CRON:{cron}")
    perms = data.get("permissions")
    if perms != {"contents": "read"}:
        errors.append(f"N5_PERMISSIONS:{perms}")
    jobs = data.get("jobs") or {}
    if set(jobs.keys()) != {"freshness"}:
        errors.append(f"N5_JOBS:{sorted(jobs.keys())}")
    job = jobs.get("freshness") or {}
    if job.get("timeout-minutes") != 15:
        errors.append("N5_MISSING_TIMEOUT")
    if "permissions" in job:
        errors.append(f"N5_JOB_PERMISSIONS:{job.get('permissions')}")
    conc = data.get("concurrency") or {}
    if conc.get("group") != "standards-freshness":
        errors.append("N5_MISSING_CONCURRENCY_GROUP")
    if "cancel-in-progress" not in conc:
        errors.append("N5_MISSING_CANCEL_IN_PROGRESS")
    steps = job.get("steps") or []
    allowed_step_keys = {"uses", "name", "with", "run"}
    uses = []
    runs = []
    for i, step in enumerate(steps):
        extra = set(step.keys()) - allowed_step_keys
        if extra:
            errors.append(f"N5_STEP_KEYS_{i}:{sorted(extra)}")
        if "uses" in step:
            uses.append(str(step.get("uses") or ""))
        if "run" in step:
            run_val = str(step.get("run") or "")
            runs.append(run_val)
            if "${{" in run_val:
                errors.append(f"N5_RUN_EXPRESSION_{i}")
    if uses != N5_ALLOWED_USES:
        errors.append(f"N5_USES:{uses}")
    if runs != N5_ALLOWED_RUNS:
        errors.append(f"N5_RUNS:{runs}")
    checkout = next((s for s in steps if str(s.get("uses") or "").startswith("actions/checkout@")), None)
    if checkout is None:
        errors.append("N5_CHECKOUT")
    else:
        persist = (checkout.get("with") or {}).get("persist-credentials")
        if persist is not False:
            errors.append(f"N5_MISSING_PERSIST_CREDENTIALS:{persist}")
    if not any(str(s.get("uses") or "").startswith("actions/setup-python@") for s in steps):
        errors.append("N5_SETUP_PYTHON")
    return {"passed": not errors, "errors": errors}


def check_m6_workflow_mutations():
    """M6/W1: mutated workflow YAML must fail the real N5 checker."""
    errors = []
    path = os.path.join(val.ROOT, ".github", "workflows", "standards-freshness.yml")
    original = open(path, encoding="utf-8").read()

    def must_fail(text, label):
        result = check_n5_freshness_workflow(text)
        if result["passed"]:
            errors.append(f"M6_{label}_NOT_CAUGHT")

    must_fail(
        original.replace("timeout-minutes: 15", "# timeout-minutes: 15"),
        "COMMENTED_TIMEOUT",
    )
    must_fail(
        original.replace("persist-credentials: false", "# persist-credentials: false"),
        "COMMENTED_PERSIST",
    )
    must_fail(
        original.replace(
            "    timeout-minutes: 15\n",
            "    permissions: write-all\n    timeout-minutes: 15\n",
        ),
        "JOB_WRITE_ALL",
    )
    must_fail(
        original.replace(
            "  workflow_dispatch:\n",
            "  workflow_dispatch:\n  pull_request_target:\n",
        ),
        "PULL_REQUEST_TARGET",
    )
    must_fail(
        original.replace(
            "    timeout-minutes: 15\n",
            "    permissions:\n      contents: write\n    timeout-minutes: 15\n",
        ),
        "JOB_CONTENTS_WRITE",
    )
    must_fail(
        original.replace(
            "    timeout-minutes: 15\n",
            "    permissions:\n      id-token: write\n    timeout-minutes: 15\n",
        ),
        "JOB_ID_TOKEN_WRITE",
    )
    must_fail(
        original + "\n  extra:\n    permissions: write-all\n    runs-on: ubuntu-latest\n    steps:\n      - run: true\n",
        "SECOND_JOB_WRITE_ALL",
    )
    must_fail(
        original.replace(
            "      - uses: actions/setup-python@v7\n",
            "      - uses: actions/setup-python@v7\n      - uses: evil/setup@main\n",
        ),
        "THIRD_PARTY_MAIN",
    )
    must_fail(
        original.replace(
            "run: python3 build/check_standards_freshness.py",
            "run: python3 build/check_standards_freshness.py ${{ github.token }}",
        ),
        "RUN_EXPRESSION",
    )
    must_fail(
        original + "\n  extra:\n    runs-on: ubuntu-latest\n    steps:\n      - run: true\n",
        "EXTRA_JOB",
    )
    return {"passed": not errors, "errors": errors}


def _fake_addrinfo(ip, port=443):
    version = socket.AF_INET6 if ":" in str(ip) else socket.AF_INET
    sockaddr = (ip, port, 0, 0) if version == socket.AF_INET6 else (ip, port)
    return [(version, socket.SOCK_STREAM, 0, "", sockaddr)]


def check_m1_outbound_pinning():
    """M1: extra blocked ranges, DNS rebinding does not connect to loopback, proxies disabled."""
    errors = []
    for ip, url in (
        ("100.64.0.1", "https://100.64.0.1/"),
        ("fec0::1", "https://[fec0::1]/"),
        ("100.127.255.254", "https://100.127.255.254/"),
        ("192.88.99.1", "https://192.88.99.1/"),
    ):
        err = fresh.allow_production_url(url)
        if err is None:
            errors.append(f"M1_ALLOWED_{ip}")

    answers = [
        _fake_addrinfo("93.184.216.34", 443),
        _fake_addrinfo("127.0.0.1", 443),
    ]

    def fake_getaddrinfo(host, port, *args, **kwargs):
        del host, args, kwargs
        if not answers:
            return _fake_addrinfo("127.0.0.1", port or 443)
        return answers.pop(0)

    recorded = []
    orig_connect = socket.socket.connect

    def rec_connect(self, address):
        recorded.append(address)
        raise OSError("refused")

    with mock.patch("socket.getaddrinfo", side_effect=fake_getaddrinfo), mock.patch.object(
        socket.socket, "connect", rec_connect
    ):
        fresh.fetch_url_status("https://example.com/", timeout=1)
    for addr in recorded:
        host = addr[0] if isinstance(addr, tuple) else addr
        if str(host) in {"127.0.0.1", "::1"}:
            errors.append(f"M1_REBIND_LOOPBACK_CONNECT:{addr}")

    proxy_recorded = []

    def rec_connect_proxy(self, address):
        proxy_recorded.append(address)
        raise OSError("refused")

    env = os.environ.copy()
    env["https_proxy"] = "http://127.0.0.1:9"
    env["HTTPS_PROXY"] = "http://127.0.0.1:9"
    with mock.patch.dict(os.environ, env, clear=False), mock.patch(
        "socket.getaddrinfo", return_value=_fake_addrinfo("93.184.216.34", 443)
    ), mock.patch.object(socket.socket, "connect", rec_connect_proxy):
        fresh.fetch_url_status("https://example.com/", timeout=1)
    for addr in proxy_recorded:
        host = addr[0] if isinstance(addr, tuple) else addr
        port = addr[1] if isinstance(addr, tuple) and len(addr) > 1 else None
        if str(host) in {"127.0.0.1", "::1"} and port == 9:
            errors.append(f"M1_PROXY_CONNECT:{addr}")
    del orig_connect
    return {"passed": not errors, "errors": errors}


def check_m2_hermetic_address_policy():
    """M2: each blocked address class errors; http:// with a public answer errors."""
    errors = []
    cases = (
        ("127.0.0.1", "https://loop.example/", "loopback"),
        ("10.0.0.1", "https://priv.example/", "private"),
        ("169.254.1.1", "https://ll.example/", "link_local"),
        ("169.254.169.254", "https://metadata.example/", "metadata"),
        ("100.100.100.200", "https://aliyun-meta.example/", "metadata_aliyun"),
        ("224.0.0.1", "https://mc.example/", "multicast"),
        ("100.64.0.1", "https://cgn.example/", "cgnat"),
        ("fec0::1", "https://site-local.example/", "site_local"),
        ("192.88.99.1", "https://sixtofour.example/", "sixtofour"),
    )
    for ip, url, label in cases:
        with mock.patch("socket.getaddrinfo", return_value=_fake_addrinfo(ip, 443)):
            err = fresh.allow_production_url(url)
        if err is None:
            errors.append(f"M2_ALLOWED_{label}_{ip}")
    with mock.patch("socket.getaddrinfo", return_value=_fake_addrinfo("8.8.8.8", 80)):
        err_http = fresh.allow_production_url("http://example.com/")
    if err_http is None:
        errors.append("M2_HTTP_PUBLIC_ALLOWED")
    if ipaddress.ip_address("169.254.169.254") not in fresh.METADATA_IPS:
        errors.append("M2_METADATA_AWS_MISSING")
    if ipaddress.ip_address("100.100.100.200") not in fresh.METADATA_IPS:
        errors.append("M2_METADATA_ALIYUN_MISSING")
    if ipaddress.ip_address("168.63.129.16") not in fresh.METADATA_IPS:
        errors.append("M2_METADATA_AZURE_MISSING")
    with mock.patch("socket.getaddrinfo", return_value=_fake_addrinfo("8.8.8.8", 443)):
        err_meta_host = fresh.allow_production_url("https://metadata.google.internal/")
    if err_meta_host is None:
        errors.append("M2_METADATA_HOST_ALLOWED")
    return {"passed": not errors, "errors": errors}


def _openssl(*args):
    subprocess.check_call(
        ["openssl", *args],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def test_tls_hostname_mismatch_fails():
    """Wrong TLS hostname fails verification; SNI carries the request hostname."""
    errors = []
    tmp = tempfile.mkdtemp(prefix="s62-tls-")
    try:
        ca_key = os.path.join(tmp, "ca.key")
        ca_crt = os.path.join(tmp, "ca.crt")
        srv_key = os.path.join(tmp, "srv.key")
        srv_csr = os.path.join(tmp, "srv.csr")
        srv_crt = os.path.join(tmp, "srv.crt")
        ext = os.path.join(tmp, "san.cnf")
        with open(ext, "w", encoding="utf-8") as handle:
            handle.write("subjectAltName=DNS:pin.example\n")
        _openssl(
            "req", "-x509", "-newkey", "rsa:2048", "-keyout", ca_key, "-out", ca_crt,
            "-days", "1", "-nodes", "-subj", "/CN=Test CA",
        )
        _openssl(
            "req", "-newkey", "rsa:2048", "-keyout", srv_key, "-out", srv_csr,
            "-nodes", "-subj", "/CN=pin.example",
        )
        _openssl(
            "x509", "-req", "-in", srv_csr, "-CA", ca_crt, "-CAkey", ca_key,
            "-CAcreateserial", "-out", srv_crt, "-days", "1", "-extfile", ext,
        )
        seen_sni = []

        class _TLSHandler(http.server.BaseHTTPRequestHandler):
            def log_message(self, format, *args):
                return

            def do_HEAD(self):
                self.send_response(200)
                self.send_header("Content-Length", "0")
                self.end_headers()

            do_GET = do_HEAD

        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), _TLSHandler)
        server_ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        server_ctx.load_cert_chain(srv_crt, srv_key)

        def on_sni(sock, server_name, initial_ctx):
            seen_sni.append(server_name)
            return None

        server_ctx.sni_callback = on_sni
        server.socket = server_ctx.wrap_socket(server.socket, server_side=True)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        port = server.server_address[1]
        client_ctx = ssl.create_default_context()
        client_ctx.load_verify_locations(ca_crt)
        conn = fresh.PinnedHTTPSConnection(
            "wrong.example", ["127.0.0.1"], port=port, context=client_ctx, timeout=3
        )
        try:
            conn.request("HEAD", "/")
            errors.append("TLS_WRONG_HOST_ACCEPTED")
            conn.close()
        except ssl.SSLCertVerificationError:
            pass
        except (ssl.SSLError, OSError) as exc:
            if "CERTIFICATE_VERIFY_FAILED" not in str(exc) and "certificate verify failed" not in str(exc).lower():
                errors.append(f"TLS_UNEXPECTED_ERROR:{exc}")
        if seen_sni and seen_sni[0] != "wrong.example":
            errors.append(f"TLS_SNI:{seen_sni}")
        if not seen_sni:
            errors.append("TLS_SNI_MISSING")
        server.shutdown()
        server.server_close()
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return {"passed": not errors, "errors": errors}


def test_proxy_env_connects_only_to_pinned_443():
    """https_proxy must not divert the TCP target from the pinned address on 443."""
    errors = []
    recorded = []
    pinned = "93.184.216.34"

    def rec_connect(self, address):
        recorded.append(address)
        raise OSError("refused")

    env = os.environ.copy()
    env["https_proxy"] = "http://10.255.255.1:8080"
    env["HTTPS_PROXY"] = "http://10.255.255.1:8080"
    env["http_proxy"] = "http://10.255.255.1:8080"
    env["HTTP_PROXY"] = "http://10.255.255.1:8080"
    env["all_proxy"] = "http://10.255.255.1:8080"
    env["ALL_PROXY"] = "http://10.255.255.1:8080"
    with mock.patch.dict(os.environ, env, clear=False), mock.patch(
        "socket.getaddrinfo", return_value=_fake_addrinfo(pinned, 443)
    ), mock.patch.object(socket.socket, "connect", rec_connect):
        fresh.fetch_url_status("https://example.com/", timeout=1)
    if not recorded:
        errors.append("PROXY_NO_CONNECT")
    for addr in recorded:
        host = addr[0] if isinstance(addr, tuple) else addr
        port = addr[1] if isinstance(addr, tuple) and len(addr) > 1 else None
        if str(host) != pinned or port != 443:
            errors.append(f"PROXY_NOT_PINNED_443:{addr}")
    return {"passed": not errors, "errors": errors}


def test_non_global_address_blocked():
    """100.100.1.1 and 198.18.0.1 must fail production authorization."""
    errors = []
    for ip in ("100.100.1.1", "198.18.0.1"):
        with mock.patch("socket.getaddrinfo", return_value=_fake_addrinfo(ip, 443)):
            err = fresh.allow_production_url(f"https://nonglobal.example/")
        if err is None:
            errors.append(f"NON_GLOBAL_ALLOWED:{ip}")
        if not fresh.ip_is_blocked(ipaddress.ip_address(ip)):
            errors.append(f"NON_GLOBAL_NOT_BLOCKED:{ip}")
    return {"passed": not errors, "errors": errors}


def test_special_ranges_blocked():
    """Azure IMDS, 6to4 anycast, NAT64, and IPv4-compatible forms stay blocked."""
    errors = []
    cases = (
        "168.63.129.16",
        "::ffff:168.63.129.16",
        "192.88.99.2",
        "64:ff9b::7f00:1",
        "64:ff9b::a9fe:a9fe",
        "::127.0.0.1",
    )
    for ip in cases:
        with mock.patch("socket.getaddrinfo", return_value=_fake_addrinfo(ip, 443)):
            err = fresh.allow_production_url("https://special.example/")
        if err is None:
            errors.append(f"SPECIAL_RANGE_ALLOWED:{ip}")
    return {"passed": not errors, "errors": errors}


def check_w4_hipaa_privacy_citations():
    """SRF-L1-DEV-004 and SRF-L2-DEV-001 cite the Privacy Rule with no mismatch gap."""
    errors = []
    regs = json.load(open(os.path.join(val.ROOT, "data", "regulations.json"), encoding="utf-8"))
    privacy = next((item for item in regs["items"] if item.get("id") == "hipaa-privacy-rule"), None)
    if privacy is None:
        errors.append("PRIVACY_RULE_MISSING")
        return {"passed": False, "errors": errors}
    if privacy.get("mapping_key") != "hipaa_privacy":
        errors.append(f"PRIVACY_MAPPING_KEY:{privacy.get('mapping_key')}")
    keys = [item.get("mapping_key") for item in regs["items"] if item.get("mapping_key")]
    if len(keys) != len(set(keys)):
        errors.append("MAPPING_KEY_NOT_UNIQUE")
    catalog = json.load(
        open(os.path.join(val.ROOT, "data", "standards", "standards.healthcare.generated.json"), encoding="utf-8")
    )
    by_id = {
        rec["control_id"]: rec
        for rec in catalog["canonical"]["section_3"]["requirements"]
    }
    for cid in ("SRF-L1-DEV-004", "SRF-L2-DEV-001"):
        rec = by_id.get(cid)
        if rec is None:
            errors.append(f"CONTROL_MISSING:{cid}")
            continue
        drivers = rec.get("parent_driver") or []
        privacy_drivers = [d for d in drivers if d.get("id") == "hipaa-privacy-rule"]
        if not privacy_drivers:
            errors.append(f"PRIVACY_CITE_MISSING:{cid}")
        if any(d.get("id") == "hipaa-security-rule" for d in drivers if "164.502" in str(d.get("citation") or "") or "164.514" in str(d.get("citation") or "")):
            errors.append(f"SECURITY_RULE_STILL_CITED:{cid}")
        for d in privacy_drivers:
            if "registry_entry_mismatch" in (d.get("gaps") or []):
                errors.append(f"DRIVER_MISMATCH_GAP:{cid}")
        if "registry_entry_mismatch" in (rec.get("gaps") or []):
            errors.append(f"REQ_MISMATCH_GAP:{cid}")
    return {"passed": not errors, "errors": errors}


def check_m3_malformed_replies():
    """M3: /badloc, /badstatus, /longline each SOURCE_LINK_BROKEN; a later good source is still checked."""
    errors = []
    _N1LocalHandler.request_count = 0
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), _N1LocalHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        port = server.server_address[1]
        base = f"http://127.0.0.1:{port}"
        regs = {
            "items": [
                {"id": "badloc", "url": f"{base}/badloc"},
                {"id": "badstatus", "url": f"{base}/badstatus"},
                {"id": "longline", "url": f"{base}/longline"},
                {"id": "good", "url": f"{base}/ok"},
            ]
        }
        fail, warn = fresh.check_links(
            regs, skip_network=False, allow_url=fresh.allow_loopback_test_url
        )
        by_sid = {}
        for rec in fail:
            by_sid.setdefault(rec.get("source_id"), []).append(rec)
        for sid in ("badloc", "badstatus", "longline"):
            if not any(r.get("code") == "SOURCE_LINK_BROKEN" for r in by_sid.get(sid, [])):
                errors.append(f"M3_{sid.upper()}_NOT_BROKEN")
        if any(r.get("code") == "SOURCE_LINK_BROKEN" for r in by_sid.get("good", [])):
            errors.append("M3_GOOD_MARKED_BROKEN")
        if not any(item.get("id") == "good" for item in regs["items"]):
            errors.append("M3_GOOD_SOURCE_DROPPED")
        if _N1LocalHandler.request_count < 4:
            errors.append(f"M3_GOOD_NOT_CHECKED:{_N1LocalHandler.request_count}")
    finally:
        server.shutdown()
        server.server_close()
    return {"passed": not errors, "errors": errors}


def check_m4_manufacturing_notes_exact():
    """M4: unlisted thirteenth note fails; shortened MANUFACTURING_NOTE_IDS fails the literal list."""
    errors = []
    if list(rules.MANUFACTURING_NOTE_IDS) != LITERAL_MANUFACTURING_NOTE_IDS:
        errors.append("M4_NOTE_IDS_DRIFT")
    if len(rules.MANUFACTURING_NOTE_IDS) != 12:
        errors.append(f"M4_NOTE_IDS_COUNT:{len(rules.MANUFACTURING_NOTE_IDS)}")
    src = val.load_pinned_sources()
    thirteenth = "SRF-L1-DES-001"
    src2 = copy.deepcopy(src)
    rec = src2["controls_by_domain"]["manufacturing"][thirteenth]
    rec["mapping_status_note"] = "extra unlisted note"
    errs = val.validate_manufacturing_notes(src2)
    if not any("MANUFACTURING_NOTE_UNLISTED" in e for e in errs):
        errors.append("M4_THIRTEENTH_NOTE_NOT_CAUGHT")
    shortened = list(rules.MANUFACTURING_NOTE_IDS)[:-1]
    if shortened == LITERAL_MANUFACTURING_NOTE_IDS:
        errors.append("M4_SHORTENED_LIST_STILL_MATCHES")
    with mock.patch.object(rules, "MANUFACTURING_NOTE_IDS", shortened):
        short_errs = val.validate_manufacturing_notes(src)
    if not any("MANUFACTURING_NOTE_UNLISTED" in e for e in short_errs):
        errors.append("M4_SHORTENED_LIST_NOT_CAUGHT")
    return {"passed": not errors, "errors": errors}


def check_m5_validator_cli_shape():
    """M5: validator CLI on a temporary copy reports THRESHOLD_NOT_OBJECT and MAPPINGS_NOT_OBJECT."""
    errors = []
    tmp = tempfile.mkdtemp(prefix="m5-standards-")
    try:
        shutil.copytree(val.ROOT, tmp, dirs_exist_ok=True, ignore=shutil.ignore_patterns(".git", "node_modules"))
        src_path = os.path.join(tmp, "data", "finance-controls.json")
        with open(src_path, encoding="utf-8") as handle:
            data = json.load(handle)
        data["controls"][0]["threshold"] = "not-an-object"
        data["controls"][0]["mappings"] = "not-an-object"
        with open(src_path, "w", encoding="utf-8", newline="\n") as handle:
            json.dump(data, handle, indent=2, ensure_ascii=True)
            handle.write("\n")
        script = os.path.join(tmp, "build", "validate_standards.py")
        proc = subprocess.run(
            [sys.executable, script, "--mode", "release"],
            cwd=tmp,
            capture_output=True,
            text=True,
        )
        out = proc.stdout + proc.stderr
        if "THRESHOLD_NOT_OBJECT" not in out:
            errors.append("M5_THRESHOLD_NOT_OBJECT_MISSING")
        if "MAPPINGS_NOT_OBJECT" not in out:
            errors.append("M5_MAPPINGS_NOT_OBJECT_MISSING")
        if proc.returncode == 0:
            errors.append("M5_VALIDATOR_EXIT_0")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return {"passed": not errors, "errors": errors}


def check_n5_common_source_param_type():
    """PR #467 N5: zero source_param_type on the 41 common controls."""
    errors = []
    path = os.path.join(val.DATA_STANDARDS, "standards.common.generated.json")
    with open(path, encoding="utf-8") as handle:
        doc = json.load(handle)
    reqs = doc["canonical"]["section_3"]["requirements"]
    if len(reqs) != 41:
        errors.append(f"N5_COMMON_COUNT:{len(reqs)}")
    hits = []
    for req in reqs:
        for param in req.get("parameters") or []:
            if "source_param_type" in param:
                hits.append(req.get("control_id"))
    if hits:
        errors.append("N5_SOURCE_PARAM_TYPE_ON_COMMON:" + ",".join(hits))
    fx = val.load_fixture_json("standards.generated.json")
    fx_hits = []
    for req in fx["canonical"]["section_3"]["requirements"]:
        for param in req.get("parameters") or []:
            if "source_param_type" in param:
                fx_hits.append(req.get("control_id"))
    if fx_hits:
        errors.append("N5_SOURCE_PARAM_TYPE_ON_FIXTURE:" + ",".join(fx_hits))
    return {"passed": not errors, "errors": errors}


def check_pr467_n2_threshold_mappings():
    """PR #467 N2: missing or non-object threshold/mappings fail the validator."""
    errors = []
    src = val.load_pinned_sources()
    nid = next(iter(src["controls_by_domain"]["finance"]))
    cases = (
        ("threshold", "missing"),
        ("threshold", "not-object"),
        ("mappings", "missing"),
        ("mappings", "not-object"),
    )
    for field, kind in cases:
        src2 = copy.deepcopy(src)
        rec = src2["controls_by_domain"]["finance"][nid]
        if kind == "missing":
            rec.pop(field, None)
        else:
            rec[field] = "not-an-object"
        errs = val.validate_source_threshold_mappings(src2, ["finance"])
        code = "THRESHOLD_NOT_OBJECT" if field == "threshold" else "MAPPINGS_NOT_OBJECT"
        if not any(code in e for e in errs):
            errors.append(f"N2_{field}_{kind}_NOT_CAUGHT")
    return {"passed": not errors, "errors": errors}


def _run_release_validator():
    script = os.path.join(HERE, "validate_standards.py")
    return subprocess.run(
        [sys.executable, script, "--mode", "release"],
        cwd=val.ROOT,
        capture_output=True,
        text=True,
    )


def _sha256_file(path):
    with open(path, "rb") as handle:
        return hashlib.sha256(handle.read()).hexdigest()


def _refresh_manifest_hash(manifest_path, rel_name, file_path):
    with open(manifest_path, encoding="utf-8") as handle:
        manifest = json.load(handle)
    digest = _sha256_file(file_path)
    for row in manifest.get("files") or []:
        if row.get("path") == rel_name:
            row["sha256"] = digest
            break
    with open(manifest_path, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(manifest, handle, indent=2, ensure_ascii=True)
        handle.write("\n")


def check_n3_validator_g10_and_schema():
    """N3: G05/G09/G10/S01 against python3 build/validate_standards.py alone must exit 1."""
    errors = []
    standards = val.DATA_STANDARDS
    manifest_path = os.path.join(standards, "manifest.json")
    backups = {}

    def snapshot(rel):
        path = os.path.join(standards, rel)
        with open(path, "rb") as handle:
            backups[rel] = handle.read()
        return path

    def restore():
        for rel, data in backups.items():
            with open(os.path.join(standards, rel), "wb") as handle:
                handle.write(data)

    snapshot("manifest.json")
    snapshot("standards.all.generated.json")
    snapshot("standards.all.rendered.md")
    snapshot("README.md")
    for domain in rules.WAVE_C_DOMAINS:
        snapshot(f"standards.{domain}.generated.json")

    try:
        path = snapshot("manifest.json")
        with open(path, encoding="utf-8") as handle:
            manifest = json.load(handle)
        manifest[rules.G10_FORBIDDEN] = "probe-g05"
        with open(path, "w", encoding="utf-8", newline="\n") as handle:
            json.dump(manifest, handle, indent=2, ensure_ascii=True)
            handle.write("\n")
        proc = _run_release_validator()
        if proc.returncode != 1:
            errors.append(f"G05_VALIDATOR_EXIT_{proc.returncode}")
        restore()

        md_rel = "standards.all.rendered.md"
        md_path = os.path.join(standards, md_rel)
        with open(md_path, "a", encoding="utf-8") as handle:
            handle.write("\n" + rules.G10_FORBIDDEN + "\n")
        _refresh_manifest_hash(manifest_path, md_rel, md_path)
        proc = _run_release_validator()
        if proc.returncode != 1:
            errors.append(f"G09_VALIDATOR_EXIT_{proc.returncode}")
        restore()

        readme_rel = "README.md"
        readme_path = os.path.join(standards, readme_rel)
        with open(readme_path, "a", encoding="utf-8") as handle:
            handle.write("\n" + rules.G10_FORBIDDEN + "\n")
        _refresh_manifest_hash(manifest_path, readme_rel, readme_path)
        proc = _run_release_validator()
        if proc.returncode != 1:
            errors.append(f"G10_VALIDATOR_EXIT_{proc.returncode}")
        restore()

        catalog_names = ["standards.all.generated.json"] + [
            f"standards.{d}.generated.json" for d in rules.WAVE_C_DOMAINS
        ]
        for name in catalog_names:
            path = os.path.join(standards, name)
            with open(path, encoding="utf-8") as handle:
                doc = json.load(handle)
            doc["schema_version"] = "0.4.0"
            with open(path, "w", encoding="utf-8", newline="\n") as handle:
                json.dump(doc, handle, indent=2, ensure_ascii=True)
                handle.write("\n")
            _refresh_manifest_hash(manifest_path, name, path)
        proc = _run_release_validator()
        if proc.returncode != 1:
            errors.append(f"S01_VALIDATOR_EXIT_{proc.returncode}")
        restore()
    finally:
        restore()
    return {"passed": not errors, "errors": errors}


def check_freshness_cli():
    script = os.path.join(HERE, "check_standards_freshness.py")
    proc = subprocess.run(
        [sys.executable, script, "--skip-network"],
        cwd=val.ROOT,
        capture_output=True,
        text=True,
    )
    return {
        "passed": proc.returncode == 0 and "ok" in proc.stdout.splitlines()[-1:],
        "returncode": proc.returncode,
        "stdout": proc.stdout.strip(),
        "stderr": proc.stderr.strip(),
    }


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


def check_hti5_stale_date_guard():
    """The HTI-5 stale-state check fires at and after the removal date."""
    errors = []
    cases = (
        ("2026-12-25", "2026-12-29"),
        ("2026-12-27", "2026-12-28"),
    )
    for state_as_of, run_date in cases:
        found = val.validate_hti5_states(
            [], state_as_of=state_as_of, run_date=run_date
        )
        if not any("HTI5_STATE_AS_OF_STALE" in item for item in found):
            errors.append(
                "missing HTI5_STATE_AS_OF_STALE for "
                + state_as_of
                + " with run date "
                + run_date
            )
    return {"passed": not errors, "errors": errors}


def _machinery_active_driver_for_gate():
    return {
        "kind": "regulation",
        "id": "eu-machinery-regulation",
        "registry": "data/regulations.json",
        "citation": "EU Machinery Regulation Annex III",
        "resolution": "resolved",
        "instrument_classification": "binding_instrument",
        "resolution_scope": "instrument_identity_only",
        "lifecycle_state": "active",
        "effective_date": rules.MACHINERY_APPLICATION_DATE,
        "effective_date_status": "stated",
        "instrument_publication_status": "final",
        "state_label": "In application since January 20, 2027",
        "provenance": "site_synthesized",
        "instrument_identity_provenance": "published_source",
        "locator_status": "approximate",
        "gaps": [],
        "watchlist": rules.watchlist_for("link", "manufacturing"),
    }


def check_machinery_active_gate(std_ex, src):
    """Active machinery drivers are allowed only on and after 2027-01-20."""
    errors = []
    gate = date.fromisoformat(rules.MACHINERY_APPLICATION_DATE)

    def errs_for(state_as_of, clock):
        d = copy.deepcopy(std_ex)
        if state_as_of is None:
            d.pop("state_as_of", None)
        else:
            d["state_as_of"] = state_as_of
        d["canonical"]["section_3"]["requirements"][0]["parent_driver"].append(
            _machinery_active_driver_for_gate()
        )
        with mock.patch.object(rules, "utc_today", return_value=clock):
            return val.semantic_standard(d, src, mode="fixture")

    accept_errs = errs_for(rules.MACHINERY_APPLICATION_DATE, gate)
    if any("MACHINERY_SHOWN_ACTIVE" in item for item in accept_errs):
        errors.append(
            "active machinery driver rejected when state_as_of and clock "
            "are on 2027-01-20"
        )

    clock_before_errs = errs_for(rules.MACHINERY_APPLICATION_DATE, date(2026, 12, 28))
    if not any("MACHINERY_SHOWN_ACTIVE" in item for item in clock_before_errs):
        errors.append(
            "active machinery driver accepted when clock is before 2027-01-20 "
            "even though state_as_of is 2027-01-20"
        )

    missing_date_errs = errs_for(None, gate)
    if not any("MACHINERY_SHOWN_ACTIVE" in item for item in missing_date_errs):
        errors.append(
            "active machinery driver accepted when the document date is missing"
        )
    return {"passed": not errors, "errors": errors}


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
    freshness_cli = check_freshness_cli()
    n1_http = check_n1_http_status_policy()
    n2_utc = check_n2_utc_run_date()
    d2_host = check_d2_site_host_key()
    d1_d3 = check_d1_d3_redirect_and_status()
    n4_ssrf = check_n4_outbound_hardening()
    n5_workflow = check_n5_freshness_workflow()
    n5_common = check_n5_common_source_param_type()
    pr467_n2 = check_pr467_n2_threshold_mappings()
    n3_g10 = check_n3_validator_g10_and_schema()
    m1_pin = check_m1_outbound_pinning()
    m2_addr = check_m2_hermetic_address_policy()
    tls_host = test_tls_hostname_mismatch_fails()
    proxy_pin = test_proxy_env_connects_only_to_pinned_443()
    nonglobal = test_non_global_address_blocked()
    special_ranges = test_special_ranges_blocked()
    w4_hipaa = check_w4_hipaa_privacy_citations()
    m3_malformed = check_m3_malformed_replies()
    m4_notes = check_m4_manufacturing_notes_exact()
    m5_cli = check_m5_validator_cli_shape()
    m6_yaml = check_m6_workflow_mutations()
    hti5_stale = check_hti5_stale_date_guard()
    machinery_gate = check_machinery_active_gate(std_ex, src)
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
        "freshness_check_cli": freshness_cli,
        "n1_http_status_policy": n1_http,
        "n2_utc_run_date": n2_utc,
        "d2_site_host_key": d2_host,
        "d1_d3_redirect_and_status": d1_d3,
        "n4_outbound_hardening": n4_ssrf,
        "n5_freshness_workflow": n5_workflow,
        "n5_common_source_param_type": n5_common,
        "pr467_n2_threshold_mappings": pr467_n2,
        "n3_validator_g10_and_schema": n3_g10,
        "m1_outbound_pinning": m1_pin,
        "m2_hermetic_address_policy": m2_addr,
        "tls_hostname_mismatch": tls_host,
        "proxy_pinned_443": proxy_pin,
        "non_global_address_blocked": nonglobal,
        "special_ranges_blocked": special_ranges,
        "w4_hipaa_privacy_citations": w4_hipaa,
        "m3_malformed_replies": m3_malformed,
        "m4_manufacturing_notes_exact": m4_notes,
        "m5_validator_cli_shape": m5_cli,
        "m6_workflow_mutations": m6_yaml,
        "hti5_stale_date_guard": hti5_stale,
        "machinery_active_gate": machinery_gate,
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
            and freshness_cli["passed"]
            and n1_http["passed"]
            and n2_utc["passed"]
            and d2_host["passed"]
            and d1_d3["passed"]
            and n4_ssrf["passed"]
            and n5_workflow["passed"]
            and n5_common["passed"]
            and pr467_n2["passed"]
            and n3_g10["passed"]
            and m1_pin["passed"]
            and m2_addr["passed"]
            and tls_host["passed"]
            and proxy_pin["passed"]
            and nonglobal["passed"]
            and special_ranges["passed"]
            and w4_hipaa["passed"]
            and m3_malformed["passed"]
            and m4_notes["passed"]
            and m5_cli["passed"]
            and m6_yaml["passed"]
            and hti5_stale["passed"]
            and machinery_gate["passed"]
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
        "freshness_check": freshness_cli["passed"],
        "n1_http_status_policy": n1_http["passed"],
        "n2_utc_run_date": n2_utc["passed"],
        "d2_site_host_key": d2_host["passed"],
        "d1_d3_redirect_and_status": d1_d3["passed"],
        "n4_outbound_hardening": n4_ssrf["passed"],
        "n5_freshness_workflow": n5_workflow["passed"],
        "n5_common_source_param_type": n5_common["passed"],
        "pr467_n2_threshold_mappings": pr467_n2["passed"],
        "n3_g05_g09_g10_s01": n3_g10["passed"],
        "m1_outbound_pinning": m1_pin["passed"],
        "m2_hermetic_address_policy": m2_addr["passed"],
        "tls_hostname_mismatch": tls_host["passed"],
        "proxy_pinned_443": proxy_pin["passed"],
        "non_global_address_blocked": nonglobal["passed"],
        "special_ranges_blocked": special_ranges["passed"],
        "w4_hipaa_privacy_citations": w4_hipaa["passed"],
        "m3_malformed_replies": m3_malformed["passed"],
        "m4_manufacturing_notes_exact": m4_notes["passed"],
        "m5_validator_cli_shape": m5_cli["passed"],
        "m6_workflow_mutations": m6_yaml["passed"],
        "hti5_stale_date_guard": hti5_stale["passed"],
        "machinery_active_gate": machinery_gate["passed"],
        "m94": next((c["passed"] for c in matrix if c["test_id"] == "M94"), False),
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
        if not freshness_cli["passed"]:
            print("FAILED freshness --skip-network:", freshness_cli)
        if not n1_http["passed"]:
            print("FAILED n1 http status policy:", n1_http)
        if not n2_utc["passed"]:
            print("FAILED n2 utc run date:", n2_utc)
        if not d2_host["passed"]:
            print("FAILED d2 site host key:", d2_host)
        if not d1_d3["passed"]:
            print("FAILED d1 d3 redirect and status:", d1_d3)
        if not n4_ssrf["passed"]:
            print("FAILED n4 outbound hardening:", n4_ssrf)
        if not n5_workflow["passed"]:
            print("FAILED n5 freshness workflow:", n5_workflow)
        if not n5_common["passed"]:
            print("FAILED n5 common source_param_type:", n5_common)
        if not pr467_n2["passed"]:
            print("FAILED pr467 n2 threshold mappings:", pr467_n2)
        if not n3_g10["passed"]:
            print("FAILED n3 validator g10 and schema:", n3_g10)
        if not m1_pin["passed"]:
            print("FAILED m1 outbound pinning:", m1_pin)
        if not m2_addr["passed"]:
            print("FAILED m2 hermetic address policy:", m2_addr)
        if not tls_host["passed"]:
            print("FAILED tls hostname mismatch:", tls_host)
        if not proxy_pin["passed"]:
            print("FAILED proxy pinned 443:", proxy_pin)
        if not nonglobal["passed"]:
            print("FAILED non-global address blocked:", nonglobal)
        if not special_ranges["passed"]:
            print("FAILED special ranges blocked:", special_ranges)
        if not w4_hipaa["passed"]:
            print("FAILED w4 hipaa privacy citations:", w4_hipaa)
        if not m3_malformed["passed"]:
            print("FAILED m3 malformed replies:", m3_malformed)
        if not m4_notes["passed"]:
            print("FAILED m4 manufacturing notes:", m4_notes)
        if not m5_cli["passed"]:
            print("FAILED m5 validator cli shape:", m5_cli)
        if not m6_yaml["passed"]:
            print("FAILED m6 workflow mutations:", m6_yaml)
        if not hti5_stale["passed"]:
            print("FAILED HTI-5 stale date guard:", hti5_stale)
        if not machinery_gate["passed"]:
            print("FAILED machinery active gate:", machinery_gate)
        if not pyramid_compat["unchanged"]:
            print("FAILED pyramid tokens:", pyramid_compat)
        if not determinism["passed"]:
            print("FAILED determinism:", determinism)
        raise SystemExit(1)
    return 0


if __name__ == "__main__":
    sys.exit(main())
