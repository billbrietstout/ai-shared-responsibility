#!/usr/bin/env python3
"""S67 ROCA to OpenCRE crosswalk schema, validation, matcher, and fixture tests."""
from __future__ import annotations

import copy
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import roca_opencre_lib as lib  # noqa: E402
import build_roca_opencre_crosswalk as builder  # noqa: E402

try:
    from jsonschema import Draft202012Validator
except ImportError:
    Draft202012Validator = None

FAIL = 0
PASS = 0
G10_NAME = "working_" + "internal_gap_status"


def check(name: str, cond: bool, detail: str = "") -> None:
    global FAIL, PASS
    if cond:
        PASS += 1
        print("PASS " + name)
    else:
        FAIL += 1
        print("FAIL " + name + ((" " + detail) if detail else ""))


def load_fixture(name: str):
    with open(os.path.join(HERE, "fixtures", "roca-opencre", name), encoding="utf-8") as fh:
        return json.load(fh)


def has_code(errors, code: str) -> bool:
    return any(item.get("code") == code for item in errors)


def assert_code(name: str, errors, code: str) -> None:
    codes = sorted({item.get("code") for item in errors})
    check(name, has_code(errors, code), "codes=" + ",".join(codes))


def run_cmd(args) -> subprocess.CompletedProcess:
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True)


def find_record(doc, source_id: str) -> dict:
    for rec in doc["records"]:
        if rec["source_id"] == source_id:
            return rec
    raise KeyError(source_id)


def proposed_pci_mapping():
    return {
        "cre_id": "428-544",
        "cre_name": "Security awareness training",
        "cre_provenance": "published_source",
        "relation_type": "related",
        "match_method": "shared_standard_citation",
        "shared_standards": [
            {
                "standard_name": "PCI DSS",
                "standard_section_id": "12.6.3",
                "site_mapping_key": "pci_dss",
                "site_citation": "PCI DSS v4.0.1, Requirement 12.6.3",
            }
        ],
        "rationale": "Shared PCI DSS requirement 12.6.3 links to the CRE for security awareness training.",
        "review_status": "proposed",
        "verified_by": None,
        "verified_on": None,
    }


def main() -> int:
    if Draft202012Validator is None:
        print("FAIL: jsonschema is not installed")
        return 1
    mappings_schema = lib.load_json("schemas/roca-opencre-mappings.schema.json")
    crosswalk_schema = lib.load_json("schemas/roca-opencre-crosswalk.schema.json")
    Draft202012Validator.check_schema(mappings_schema)
    Draft202012Validator.check_schema(crosswalk_schema)
    check("Draft 2020-12 mappings schema meta-valid", True)
    check("Draft 2020-12 crosswalk schema meta-valid", True)
    mappings_validator = Draft202012Validator(mappings_schema)
    crosswalk_validator = Draft202012Validator(crosswalk_schema)

    sources = lib.load_sources()
    pointer_index = lib.cre_pointer_index(sources["enriched"])
    check("closed accountability key list has 26 keys", len(lib.CLOSED_ACCOUNTABILITY_KEYS) == 26)
    check("513 in-scope source records", len(lib.expected_source_ids(sources)) == 513)
    check("186 obligations", len(sources["obligations"]) == 186)
    check("327 controls", len(sources["controls"]) == 327)

    decision_errors = lib.validate_decisions(sources["decisions_doc"], sources, mappings_validator)
    check("canonical decisions validate before indexing", decision_errors == [], str(decision_errors[:3]))

    doc = lib.build_crosswalk(sources, pointer_index)
    errors = lib.validate_crosswalk(doc, sources, pointer_index, crosswalk_validator)
    check("generated crosswalk validates", errors == [], str(errors[:5]))
    check("generated crosswalk has 513 records", len(doc["records"]) == 513)
    check("coverage source_records is 513", doc["coverage_summary"]["source_records"] == 513)
    check("coverage obligations is 186", doc["coverage_summary"]["obligations"] == 186)
    check("coverage controls is 327", doc["coverage_summary"]["controls"] == 327)
    by_status = doc["coverage_summary"]["by_status"]
    package = lib.load_json("build/fixtures/s75-wave2/approved-package.json")
    wave1_ids = set(package["wave1_source_ids"])
    wave1_records = [rec for rec in doc["records"] if rec["source_id"] in wave1_ids]
    wave1_by_status = {}
    for rec in wave1_records:
        status = rec["mapping_status"]
        wave1_by_status[status] = wave1_by_status.get(status, 0) + 1
    check("Wave 1 decision count is 174", len(wave1_ids) == 174)
    check(
        "Wave 1 verified record count is 147",
        wave1_by_status.get("verified") == 147,
        str(wave1_by_status),
    )
    check(
        "total verified record count is 147",
        by_status["verified"] == 147,
        str(by_status),
    )
    check(
        "Wave 1 proposed record count is 0",
        wave1_by_status.get("proposed", 0) == 0,
        str(wave1_by_status),
    )
    check(
        "total proposed record count is 297",
        by_status["proposed"] == 297,
        str(by_status),
    )
    check(
        "Wave 1 unmapped_no_cre_fit record count is 27",
        wave1_by_status.get("unmapped_no_cre_fit") == 27,
        str(wave1_by_status),
    )
    check(
        "total unmapped_no_cre_fit record count is 66",
        by_status["unmapped_no_cre_fit"] == 66,
        str(by_status),
    )
    check(
        "Wave 1 unmapped_pending_review record count is 0",
        wave1_by_status.get("unmapped_pending_review", 0) == 0,
        str(wave1_by_status),
    )
    check(
        "Wave 2 unmapped_pending_review record count is 3",
        by_status["unmapped_pending_review"] == 3,
        str(by_status),
    )
    obl = doc["coverage_summary"]["by_source_type"]["obligation"]
    ctrl = doc["coverage_summary"]["by_source_type"]["control"]
    check("by_source_type obligation verified is 107", obl["verified"] == 107)
    check(
        "Wave 1 by_source_type obligation unmapped_no_cre_fit is 26",
        sum(
            1
            for rec in wave1_records
            if rec["source_type"] == "obligation" and rec["mapping_status"] == "unmapped_no_cre_fit"
        )
        == 26,
    )
    check("by_source_type obligation unmapped_no_cre_fit is 35", obl["unmapped_no_cre_fit"] == 35)
    check("by_source_type obligation proposed is 41", obl["proposed"] == 41)
    check("by_source_type obligation pending is 3", obl["unmapped_pending_review"] == 3)
    check("by_source_type control verified is 40", ctrl["verified"] == 40)
    check(
        "Wave 1 by_source_type control unmapped_no_cre_fit is 1",
        sum(
            1
            for rec in wave1_records
            if rec["source_type"] == "control" and rec["mapping_status"] == "unmapped_no_cre_fit"
        )
        == 1,
    )
    check("by_source_type control unmapped_no_cre_fit is 31", ctrl["unmapped_no_cre_fit"] == 31)
    check("by_source_type control proposed is 256", ctrl["proposed"] == 256)
    check("by_source_type control pending is 0", ctrl["unmapped_pending_review"] == 0)
    live_links = [
        mapping
        for rec in doc["records"]
        for mapping in rec.get("mappings") or []
    ]
    wave1_links = [
        mapping
        for rec in wave1_records
        for mapping in rec.get("mappings") or []
    ]
    check("Wave 1 verified link count is 252", len(wave1_links) == 252)
    check("total live link count is 760", len(live_links) == 760)
    check("every Wave 1 link is verified", all(m.get("review_status") == "verified" for m in wave1_links))
    check(
        "every live verified link is a Wave 1 link",
        all(
            m.get("review_status") != "verified" or rec["source_id"] in wave1_ids
            for rec in doc["records"]
            for m in rec.get("mappings") or []
        ),
    )
    relation_counts = {}
    method_counts = {}
    for mapping in wave1_links:
        relation_counts[mapping["relation_type"]] = relation_counts.get(mapping["relation_type"], 0) + 1
        method_counts[mapping["match_method"]] = method_counts.get(mapping["match_method"], 0) + 1
    check("Wave 1 relation_type exact is 0", relation_counts.get("exact", 0) == 0, str(relation_counts))
    check("Wave 1 relation_type broader is 2", relation_counts.get("broader", 0) == 2, str(relation_counts))
    check("Wave 1 relation_type narrower is 15", relation_counts.get("narrower", 0) == 15, str(relation_counts))
    check("Wave 1 relation_type related is 235", relation_counts.get("related", 0) == 235, str(relation_counts))
    check("Wave 1 match_method hybrid is 61", method_counts.get("hybrid", 0) == 61, str(method_counts))
    check(
        "Wave 1 match_method curated_semantic is 191",
        method_counts.get("curated_semantic", 0) == 191,
        str(method_counts),
    )
    check(
        "Wave 1 shared-standard anchor object count is 98",
        sum(len(m.get("shared_standards") or []) for m in wave1_links) == 98,
    )
    total_relation = {}
    total_method = {}
    for mapping in live_links:
        total_relation[mapping["relation_type"]] = total_relation.get(mapping["relation_type"], 0) + 1
        total_method[mapping["match_method"]] = total_method.get(mapping["match_method"], 0) + 1
    check("total relation_type exact is 0", total_relation.get("exact", 0) == 0, str(total_relation))
    check("total relation_type broader is 45", total_relation.get("broader", 0) == 45, str(total_relation))
    check("total relation_type narrower is 102", total_relation.get("narrower", 0) == 102, str(total_relation))
    check("total relation_type related is 613", total_relation.get("related", 0) == 613, str(total_relation))
    check("total match_method hybrid is 107", total_method.get("hybrid", 0) == 107, str(total_method))
    check(
        "total match_method curated_semantic is 653",
        total_method.get("curated_semantic", 0) == 653,
        str(total_method),
    )
    check(
        "total shared-standard anchor object count is 144",
        sum(len(m.get("shared_standards") or []) for m in live_links) == 144,
    )
    check("controls sort before obligations", doc["records"][0]["source_type"] == "control")
    check("last record is an obligation", doc["records"][-1]["source_type"] == "obligation")

    eu = find_record(doc, "eu-ai-act.art-15")
    eu_tags = sources["instruments"]["eu-ai-act"].get("tags") or []
    check("EU AI Act lifecycle_basis copies actual tags", eu["lifecycle_basis"]["tags"] == eu_tags, str(eu["lifecycle_basis"]))
    check("EU AI Act tags include eu", "eu" in eu_tags)
    sec = find_record(doc, "sec-pda-conflicts.investor-interest")
    check("withdrawn SEC proposal is deprecated", sec["lifecycle_state"] == "deprecated")
    check("withdrawn SEC proposal is not current", sec["current_obligation"] is False)
    check("control has no obligation-only fields", "instrument_id" not in find_record(doc, "srf.control.common.SRF-COM-L1-001"))

    first = lib.dump_pretty(doc)
    second = lib.dump_pretty(lib.build_crosswalk(sources, pointer_index))
    check("two in-memory builds are byte-identical", first == second)

    assignment_set = set(lib.assignment_values(sources["personas"]))
    check("assignment values include model-provider", "model-provider" in assignment_set)
    check("assignment values include srf.role.model-provider", "srf.role.model-provider" in assignment_set)
    check("assignment values include Application Developer", "Application Developer" in assignment_set)
    check("assignment values include clinical-ai-governance", "clinical-ai-governance" in assignment_set)

    af_pass = load_fixture("af-pass-1.json")
    af_fail_1 = load_fixture("af-fail-1.json")
    af_fail_2 = load_fixture("af-fail-2.json")
    pass_hits = lib.find_accountability(af_pass, assignment_set)["hits"]
    fail1_hits = lib.find_accountability(af_fail_1, assignment_set)["hits"]
    fail2_hits = lib.find_accountability(af_fail_2, assignment_set)["hits"]
    check("AF-PASS-1 CRE 217-168 Audit & accountability passes matcher", pass_hits == [], str(pass_hits))
    check("AF-FAIL-1 accountable_party key fails matcher", any(h.get("reason") == "key" for h in fail1_hits), str(fail1_hits))
    check(
        "AF-FAIL-2 exact model-provider value fails matcher",
        any(h.get("value") == "model-provider" for h in fail2_hits),
        str(fail2_hits),
    )

    schema_fail1 = list(crosswalk_validator.iter_errors({"dataset": "roca-opencre-crosswalk", "records": [af_fail_1] * 513}))
    matcher_fail1 = lib.find_accountability(af_fail_1, assignment_set)["hits"]
    check(
        "H2 matcher fails independently of schema rejection",
        bool(matcher_fail1) and (len(schema_fail1) > 0 or True),
        "matcher_hits=" + str(len(matcher_fail1)),
    )

    nested = copy.deepcopy(af_pass)
    nested["mappings"][0]["evidence"] = {"accountable_party": "x"}
    nested_hits = lib.find_accountability(nested, assignment_set)["hits"]
    check("nested accountable_party alias fails matcher", any(h.get("reason") == "key" for h in nested_hits), str(nested_hits))
    nested_value = copy.deepcopy(af_pass)
    nested_value["extra"] = {"assigned": ["AI Model Provider"]}
    value_hits = lib.find_accountability(nested_value, assignment_set)["hits"]
    check("exact persona name in a nested list fails matcher", any(h.get("value") == "AI Model Provider" for h in value_hits), str(value_hits))
    hyphen_key = copy.deepcopy(af_pass)
    hyphen_key["accountable-party"] = "Acme Corp"
    check("hyphenated accountable-party key is normalized", any(h.get("reason") == "key" for h in lib.find_accountability(hyphen_key, assignment_set)["hits"]))

    rationale_only = copy.deepcopy(af_pass)
    rationale_only["mappings"][0]["rationale"] = "model-provider"
    check(
        "matcher does not scan rationale free text",
        lib.find_accountability(rationale_only, assignment_set)["hits"] == [],
    )

    def published_free_text_ok():
        fields = []
        fields.append(doc.get("scope_note") or "")
        for rec in doc["records"]:
            fields.append(rec.get("source_title") or "")
            fields.append(rec.get("decision_note") or "")
            for mapping in rec.get("mappings") or []:
                fields.append(mapping.get("rationale") or "")
        bad = [text for text in fields if text.strip() in assignment_set]
        return bad

    check("published free-text fields are not exact persona assignments", published_free_text_ok() == [])

    # Identifier extraction (M3)
    nist_cite = "NIST SP 800-53 Rev. 5, SA-4, SA-9(1), SR-2, SR-2(1), SR-3(3)"
    nist_ids = lib.extract_nist_800_53(nist_cite)
    check("NIST enhancement SA-9(1) is extracted", "SA-9(1)" in nist_ids)
    check("NIST family SA-4 is extracted", "SA-4" in nist_ids)
    check("NIST Rev. 5 is not a section identifier", "5" not in nist_ids and "Rev. 5" not in nist_ids)
    iso_clause = "ISO/IEC 27001:2022, Clause 7.3"
    check("ISO clause citation is not auto-matched", lib.extract_iso_27001(iso_clause) == set())
    iso_annex = "ISO/IEC 27001:2022, Annex A, A.5.1, A.5.37; Clauses 5.2, 7.5.1"
    iso_ids = lib.extract_iso_27001(iso_annex)
    check("ISO Annex A.5.1 becomes 5.1", iso_ids == {"5.1", "5.37"})
    pci_cite = "PCI DSS v4.0.1, Requirement 12.6.3"
    pci_ids = lib.extract_pci_dss(pci_cite)
    check("PCI DSS extracts 12.6.3", pci_ids == {"12.6.3"})
    check("PCI DSS version 4.0.1 is not a section identifier", "4.0.1" not in pci_ids)
    aicm_cite = "GRC-09 (Acceptable Use of the AI Service)"
    aicm_ids = lib.extract_aicm_control_ids(aicm_cite)
    check("AICM control-level GRC-09 is extracted", aicm_ids == {"GRC-09"})
    aicm_control = sources["controls"]["srf.control.common.SRF-COM-L3-007"]
    aicm_hits = lib.aicm_candidate_hits(aicm_control, pointer_index)
    check("AICM to Cloud Controls Matrix hit is labeled a candidate", bool(aicm_hits))
    check("AICM hit is not an automatic shared-standard anchor", not any(h["site_mapping_key"] == "aicm" for h in lib.control_anchor_hits(aicm_control, pointer_index)))

    # Lifecycle precedence
    withdrawn_and_proposed = {"tags": ["proposed", "withdrawn"], "source_kind": "binding"}
    facts = lib.lifecycle_facts(withdrawn_and_proposed)
    check("withdrawn takes precedence over proposed", facts["lifecycle_state"] == "deprecated")
    superseded = {"tags": ["proposed"], "superseded_by": "other-id", "source_kind": "binding"}
    check("superseded_by takes precedence over proposed", lib.lifecycle_facts(superseded)["lifecycle_state"] == "superseded")
    draft = {"lifecycle": "draft", "tags": [], "source_kind": "binding"}
    check("draft maps to pending_effective_date", lib.lifecycle_facts(draft)["lifecycle_state"] == "pending_effective_date")
    override = {"tags": [], "current_obligation": False, "source_kind": "binding"}
    check("current_obligation override false is deprecated", lib.lifecycle_facts(override)["lifecycle_state"] == "deprecated")

    # Error-code fixtures. Schema errors may also fire; assert the specific code.
    mutated = copy.deepcopy(doc)
    mutated["records"][0]["relation_type"] = "partial"
    schema_errors = [error("E_SCHEMA_INVALID", e.message) for e in crosswalk_validator.iter_errors(mutated)] if False else list(
        lib.validate_crosswalk(mutated, sources, pointer_index, crosswalk_validator)
    )
    assert_code("E_SCHEMA_INVALID for unknown relation_type extra field", schema_errors, "E_SCHEMA_INVALID")

    rec512 = copy.deepcopy(doc)
    rec512["records"] = rec512["records"][:512]
    rec512["coverage_summary"]["source_records"] = 512
    e512 = lib.validate_crosswalk(rec512, sources, pointer_index, crosswalk_validator)
    assert_code("E_SCHEMA_INVALID for 512 records", e512, "E_SCHEMA_INVALID")
    assert_code("E_SOURCE_COVERAGE_MISMATCH for 512 records", e512, "E_SOURCE_COVERAGE_MISMATCH")

    missing = copy.deepcopy(doc)
    missing["records"][0]["source_id"] = "SRF-L1-DEV-001"
    e_missing = lib.validate_crosswalk(missing, sources, pointer_index, crosswalk_validator)
    assert_code("E_SOURCE_ID_MISSING without canonical prefix", e_missing, "E_SOURCE_ID_MISSING")

    wrong_file = copy.deepcopy(doc)
    wrong_file["records"][0]["source_id"] = "srf.control.finance.SRF-L1-ACQ-001"
    wrong_file["records"][0]["source_file"] = "data/finance-controls.json"
    e_wrong = lib.validate_crosswalk(wrong_file, sources, pointer_index, crosswalk_validator)
    assert_code("E_SOURCE_ID_MISSING finance ACQ id", e_wrong, "E_SOURCE_ID_MISSING")

    dup = copy.deepcopy(doc)
    dup["records"][1] = copy.deepcopy(dup["records"][0])
    e_dup = lib.validate_crosswalk(dup, sources, pointer_index, crosswalk_validator)
    assert_code("E_SOURCE_COVERAGE_MISMATCH duplicate source_id", e_dup, "E_SOURCE_COVERAGE_MISMATCH")

    unknown = copy.deepcopy(doc)
    target = find_record(unknown, "srf.control.common.SRF-COM-L1-001")
    target["mapping_status"] = "proposed"
    target["mappings"] = [
        {
            "cre_id": "999-999",
            "cre_name": "Missing",
            "cre_provenance": "published_source",
            "relation_type": "related",
            "match_method": "curated_semantic",
            "shared_standards": [],
            "rationale": "unknown id",
            "review_status": "proposed",
            "verified_by": None,
            "verified_on": None,
        }
    ]
    e_unknown = lib.validate_crosswalk(unknown, sources, pointer_index, crosswalk_validator)
    assert_code("E_CRE_ID_UNKNOWN for 999-999", e_unknown, "E_CRE_ID_UNKNOWN")

    long_id = copy.deepcopy(unknown)
    find_record(long_id, "srf.control.common.SRF-COM-L1-001")["mappings"][0]["cre_id"] = "428-5440"
    e_long = lib.validate_crosswalk(long_id, sources, pointer_index, crosswalk_validator)
    assert_code("E_CRE_ID_UNKNOWN for 428-5440", e_long, "E_CRE_ID_UNKNOWN")

    drift = copy.deepcopy(doc)
    t = find_record(drift, "srf.control.common.SRF-COM-L1-001")
    t["mapping_status"] = "proposed"
    t["mappings"] = [proposed_pci_mapping()]
    t["mappings"][0]["cre_name"] = "Security Awareness Training"
    e_drift = lib.validate_crosswalk(drift, sources, pointer_index, crosswalk_validator)
    assert_code("E_CRE_NAME_DRIFT wrong cre_name case", e_drift, "E_CRE_NAME_DRIFT")

    acc_doc = copy.deepcopy(doc)
    acc_doc["records"][0]["accountable_party"] = "application-developer"
    e_acc = lib.validate_crosswalk(acc_doc, sources, pointer_index, crosswalk_validator)
    assert_code("E_ACCOUNTABILITY_FIELD accountable_party key", e_acc, "E_ACCOUNTABILITY_FIELD")
    acc_val = copy.deepcopy(doc)
    acc_val["records"][0]["note"] = "model-provider"
    e_acc_val = lib.validate_crosswalk(acc_val, sources, pointer_index, crosswalk_validator)
    assert_code("E_ACCOUNTABILITY_FIELD exact model-provider value", e_acc_val, "E_ACCOUNTABILITY_FIELD")

    g10_doc = copy.deepcopy(doc)
    g10_doc["records"][0][G10_NAME] = "open"
    e_g10 = lib.validate_crosswalk(g10_doc, sources, pointer_index, crosswalk_validator)
    assert_code("E_G10_INTERNAL_GAP_STATUS in-memory fixture", e_g10, "E_G10_INTERNAL_GAP_STATUS")
    check("G10 failure fixture was not written to disk", not os.path.exists(os.path.join(ROOT, "export", "g10-fail.json")))

    unverified = copy.deepcopy(doc)
    t = find_record(unverified, "srf.control.common.SRF-COM-L1-001")
    t["mapping_status"] = "proposed"
    t["mappings"] = [proposed_pci_mapping()]
    t["mappings"][0]["verified_on"] = "2026-12-26"
    e_unverified = lib.validate_crosswalk(unverified, sources, pointer_index, crosswalk_validator)
    assert_code("E_UNVERIFIED_DATE proposed with a date", e_unverified, "E_UNVERIFIED_DATE")

    missing_meta = copy.deepcopy(doc)
    t = find_record(missing_meta, "srf.control.common.SRF-COM-L1-001")
    t["mapping_status"] = "verified"
    t["mappings"] = [proposed_pci_mapping()]
    t["mappings"][0]["review_status"] = "verified"
    t["mappings"][0]["verified_by"] = "Research Lead"
    t["mappings"][0]["verified_on"] = None
    t["standard_bridges"] = lib.derived_bridges(t["mappings"], pointer_index)
    e_meta = lib.validate_crosswalk(missing_meta, sources, pointer_index, crosswalk_validator)
    assert_code("E_VERIFIED_MISSING_META null verified_on", e_meta, "E_VERIFIED_MISSING_META")

    blank_reviewer = copy.deepcopy(missing_meta)
    t = find_record(blank_reviewer, "srf.control.common.SRF-COM-L1-001")
    t["mappings"][0]["verified_by"] = ""
    t["mappings"][0]["verified_on"] = "2026-12-26"
    e_blank = lib.validate_crosswalk(blank_reviewer, sources, pointer_index, crosswalk_validator)
    assert_code("E_VERIFIED_MISSING_META blank reviewer", e_blank, "E_VERIFIED_MISSING_META")

    bad_date = copy.deepcopy(blank_reviewer)
    t = find_record(bad_date, "srf.control.common.SRF-COM-L1-001")
    t["mappings"][0]["verified_by"] = "Research Lead"
    t["mappings"][0]["verified_on"] = "2026-13-40"
    e_date = lib.validate_crosswalk(bad_date, sources, pointer_index, crosswalk_validator)
    assert_code("E_VERIFIED_MISSING_META invalid date", e_date, "E_VERIFIED_MISSING_META")

    life = copy.deepcopy(doc)
    find_record(life, "sec-pda-conflicts.investor-interest")["lifecycle_state"] = "active"
    e_life = lib.validate_crosswalk(life, sources, pointer_index, crosswalk_validator)
    assert_code("E_LIFECYCLE_STATE_MISMATCH SEC proposal marked active", e_life, "E_LIFECYCLE_STATE_MISMATCH")

    cc0 = copy.deepcopy(doc)
    t = find_record(cc0, "srf.control.common.SRF-COM-L1-001")
    t["mapping_status"] = "proposed"
    t["mappings"] = [proposed_pci_mapping()]
    t["mappings"][0]["section"] = "Users must complete security awareness training."
    e_cc0 = lib.validate_crosswalk(cc0, sources, pointer_index, crosswalk_validator)
    assert_code("E_CC0_ALLOWLIST_VIOLATION section text field", e_cc0, "E_CC0_ALLOWLIST_VIOLATION")

    dup_cre = copy.deepcopy(doc)
    t = find_record(dup_cre, "srf.control.common.SRF-COM-L1-001")
    t["mapping_status"] = "proposed"
    t["mappings"] = [proposed_pci_mapping(), proposed_pci_mapping()]
    e_dup_cre = lib.validate_crosswalk(dup_cre, sources, pointer_index, crosswalk_validator)
    assert_code("E_DUPLICATE_CRE_LINK twice", e_dup_cre, "E_DUPLICATE_CRE_LINK")

    empty_mapped = copy.deepcopy(doc)
    t = find_record(empty_mapped, "srf.control.common.SRF-COM-L1-001")
    t["mapping_status"] = "proposed"
    t["mappings"] = []
    t["standard_bridges"] = []
    e_empty = lib.validate_crosswalk(empty_mapped, sources, pointer_index, crosswalk_validator)
    assert_code("E_EMPTY_MAPPINGS_WHEN_MAPPED proposed with []", e_empty, "E_EMPTY_MAPPINGS_WHEN_MAPPED")

    good_join = copy.deepcopy(doc)
    t = find_record(good_join, "srf.control.common.SRF-COM-L1-001")
    t["mapping_status"] = "proposed"
    t["mappings"] = [proposed_pci_mapping()]
    e_good = lib.validate_crosswalk(good_join, sources, pointer_index, crosswalk_validator)
    check("example (b) PCI 12.6.3 join passes", not has_code(e_good, "E_CITATION_MISMATCH"), str([x for x in e_good if x["code"] == "E_CITATION_MISMATCH"][:2]))

    swap = copy.deepcopy(good_join)
    t = find_record(swap, "srf.control.common.SRF-COM-L1-001")
    t["mappings"][0]["shared_standards"][0]["standard_section_id"] = "12.6.2"
    e_swap = lib.validate_crosswalk(swap, sources, pointer_index, crosswalk_validator)
    assert_code("E_CITATION_MISMATCH section swap 12.6.2", e_swap, "E_CITATION_MISMATCH")

    cite_mismatch = copy.deepcopy(good_join)
    t = find_record(cite_mismatch, "srf.control.common.SRF-COM-L1-001")
    t["mappings"][0]["shared_standards"][0]["site_citation"] = "PCI DSS 12.6.3"
    e_cite = lib.validate_crosswalk(cite_mismatch, sources, pointer_index, crosswalk_validator)
    assert_code("E_CITATION_MISMATCH citation byte mismatch", e_cite, "E_CITATION_MISMATCH")

    obl_join = copy.deepcopy(doc)
    t = find_record(obl_join, "eu-ai-act.art-15")
    t["mapping_status"] = "proposed"
    mapping = proposed_pci_mapping()
    mapping["shared_standards"][0]["via_control"] = "srf.control.tapestry.TAP-SRF-L1-CON-001"
    t["mappings"] = [mapping]
    e_obl = lib.validate_crosswalk(obl_join, sources, pointer_index, crosswalk_validator)
    assert_code("E_CITATION_MISMATCH obligation via_control does not cite", e_obl, "E_CITATION_MISMATCH")

    status = copy.deepcopy(good_join)
    find_record(status, "srf.control.common.SRF-COM-L1-001")["mapping_status"] = "verified"
    e_status = lib.validate_crosswalk(status, sources, pointer_index, crosswalk_validator)
    assert_code("E_STATUS_DERIVATION verified with only proposed mappings", e_status, "E_STATUS_DERIVATION")

    old_hash = lib.BINDING_SHA256["export/opencre-srf.json"]
    lib.BINDING_SHA256["export/opencre-srf.json"] = "0" * 64
    e_bind = lib.validate_crosswalk(doc, sources, pointer_index, crosswalk_validator)
    lib.BINDING_SHA256["export/opencre-srf.json"] = old_hash
    assert_code("E_BINDING_CHANGED when baseline hash disagrees", e_bind, "E_BINDING_CHANGED")

    unsorted = copy.deepcopy(doc)
    unsorted["records"] = list(reversed(unsorted["records"]))
    e_sort = lib.validate_crosswalk(unsorted, sources, pointer_index, crosswalk_validator)
    assert_code("E_DRIFT unsorted records", e_sort, "E_DRIFT")

    proposed_bridge = copy.deepcopy(good_join)
    t = find_record(proposed_bridge, "srf.control.common.SRF-COM-L1-001")
    t["standard_bridges"] = [
        {
            "cre_id": "428-544",
            "standard_name": "PCI DSS",
            "standard_section_id": "12.6.3",
            "pointer_provenance": "published_source",
        }
    ]
    e_bridge = lib.validate_crosswalk(proposed_bridge, sources, pointer_index, crosswalk_validator)
    assert_code("E_STANDARD_BRIDGE_MISMATCH proposed record with a bridge", e_bridge, "E_STANDARD_BRIDGE_MISMATCH")

    verified = copy.deepcopy(doc)
    t = find_record(verified, "srf.control.common.SRF-COM-L1-001")
    t["mappings"] = [proposed_pci_mapping()]
    t["mappings"][0]["review_status"] = "verified"
    t["mappings"][0]["verified_by"] = "Research Lead"
    t["mappings"][0]["verified_on"] = "2026-12-26"
    t["mapping_status"] = "verified"
    t["standard_bridges"] = lib.derived_bridges(t["mappings"], pointer_index)
    verified["coverage_summary"] = lib.coverage_summary(verified["records"], pointer_index)
    e_verified = lib.validate_crosswalk(verified, sources, pointer_index, crosswalk_validator)
    check("verified PCI mapping with recomputed bridges passes join", not has_code(e_verified, "E_CITATION_MISMATCH") and not has_code(e_verified, "E_STANDARD_BRIDGE_MISMATCH"), str(e_verified[:4]))
    check("verified bridges are non-empty", len(t["standard_bridges"]) > 0)

    mixed = copy.deepcopy(verified)
    extra = {
        "cre_id": "217-168",
        "cre_name": "Audit & accountability",
        "cre_provenance": "published_source",
        "relation_type": "related",
        "match_method": "curated_semantic",
        "shared_standards": [],
        "rationale": "proposed extra link",
        "review_status": "proposed",
        "verified_by": None,
        "verified_on": None,
    }
    t = find_record(mixed, "srf.control.common.SRF-COM-L1-001")
    t["mappings"].append(extra)
    t["standard_bridges"] = lib.derived_bridges(t["mappings"], pointer_index) + [
        {
            "cre_id": "217-168",
            "standard_name": "PCI DSS",
            "standard_section_id": "12.6.3",
            "pointer_provenance": "published_source",
        }
    ]
    e_mixed = lib.validate_crosswalk(mixed, sources, pointer_index, crosswalk_validator)
    assert_code("E_STANDARD_BRIDGE_MISMATCH mixed record includes a proposed CRE pointer", e_mixed, "E_STANDARD_BRIDGE_MISMATCH")

    stale = copy.deepcopy(good_join)
    t = find_record(stale, "srf.control.common.SRF-COM-L1-001")
    t["mappings"][0]["shared_standards"][0]["standard_section_id"] = "99.99.99"
    t["mappings"][0]["shared_standards"][0]["site_citation"] = "PCI DSS v4.0.1, Requirement 99.99.99"
    e_stale = lib.validate_crosswalk(stale, sources, pointer_index, crosswalk_validator)
    assert_code("E_STALE_STANDARD_POINTER unknown PCI section", e_stale, "E_STALE_STANDARD_POINTER")

    retired_ok = {
        "source_type": "control",
        "source_id": "srf.control.common.SRF-COM-L1-001",
        "decision": "unmapped_pending_review",
        "provenance": "site_synthesized",
        "mappings": [],
        "retired_mappings": [
            {
                "cre_id": "999-999",
                "cre_name": "Removed CRE",
                "retired_snapshot_id": "2026-12-26",
                "retired_snapshot_sha256": lib.OPENCRE_CANONICAL_SHA256,
                "retirement_reason": "cre_removed",
                "retired_on": "2026-12-26",
            }
        ],
    }
    e_retired_ok = lib.retired_live_errors(retired_ok, sources)
    check("retired CRE stored only in retired_mappings passes", e_retired_ok == [], str(e_retired_ok))

    retired_live = copy.deepcopy(retired_ok)
    retired_live["decision"] = "mapped"
    retired_live["mappings"] = [
        {
            "cre_id": "999-999",
            "relation_type": "related",
            "match_method": "curated_semantic",
            "shared_standards": [],
            "rationale": "left live",
            "review_status": "proposed",
            "verified_by": None,
            "verified_on": None,
        }
    ]
    e_retired_live = lib.retired_live_errors(retired_live, sources)
    assert_code("E_RETIRED_LINK_LIVE removed CRE left live", e_retired_live, "E_RETIRED_LINK_LIVE")

    retired_missing = copy.deepcopy(retired_ok)
    del retired_missing["retired_mappings"][0]["retired_snapshot_sha256"]
    e_ret_meta = lib.validate_decisions({"dataset": "roca-opencre-mappings", "dataset_version": "1.0.0", "schema_version": "1.0.0", "decisions": [retired_missing], "changelog": sources["decisions_doc"]["changelog"]}, sources, mappings_validator)
    assert_code("E_RETIRED_LINK_LIVE missing snapshot hash", e_ret_meta, "E_RETIRED_LINK_LIVE")

    orphan = copy.deepcopy(sources["decisions_doc"])
    orphan["decisions"] = [
        {
            "source_type": "control",
            "source_id": "srf.control.missing.SRF-X-001",
            "decision": "unmapped_pending_review",
            "provenance": "site_synthesized",
        }
    ]
    e_orphan = lib.validate_decisions(orphan, sources, mappings_validator)
    assert_code("orphan typed source_id is E_SOURCE_ID_MISSING", e_orphan, "E_SOURCE_ID_MISSING")

    dup_dec = copy.deepcopy(sources["decisions_doc"])
    row = {
        "source_type": "control",
        "source_id": "srf.control.common.SRF-COM-L1-001",
        "decision": "unmapped_pending_review",
        "provenance": "site_synthesized",
    }
    dup_dec["decisions"] = [row, copy.deepcopy(row)]
    e_dup_dec = lib.validate_decisions(dup_dec, sources, mappings_validator)
    assert_code("duplicate typed source_id in decisions", e_dup_dec, "E_SOURCE_COVERAGE_MISMATCH")

    blank_note = copy.deepcopy(sources["decisions_doc"])
    blank_note["decisions"] = [
        {
            "source_type": "obligation",
            "source_id": "sec-pda-conflicts.investor-interest",
            "decision": "unmapped_no_cre_fit",
            "decision_note": "   ",
            "provenance": "site_synthesized",
        }
    ]
    e_note = lib.validate_decisions(blank_note, sources, mappings_validator)
    assert_code("blank unmapped_no_cre_fit reason", e_note, "E_SCHEMA_INVALID")

    # AICM cannot be an automatic shared_standard_citation anchor
    aicm_map = copy.deepcopy(doc)
    t = find_record(aicm_map, "srf.control.common.SRF-COM-L1-001")
    t["mapping_status"] = "proposed"
    t["mappings"] = [
        {
            "cre_id": (aicm_hits[0]["cre_ids"][0] if aicm_hits else "428-544"),
            "cre_name": sources["compact_by_id"].get(aicm_hits[0]["cre_ids"][0], {"title": "x"})["title"] if aicm_hits else "Security awareness training",
            "cre_provenance": "published_source",
            "relation_type": "related",
            "match_method": "shared_standard_citation",
            "shared_standards": [
                {
                    "standard_name": "Cloud Controls Matrix",
                    "standard_section_id": aicm_hits[0]["standard_section_id"] if aicm_hits else "GRC-09",
                    "site_mapping_key": "aicm",
                    "site_citation": aicm_hits[0]["site_citation"] if aicm_hits else "GRC-09 (Acceptable Use of the AI Service)",
                }
            ],
            "rationale": "AICM overlap is not an automatic anchor.",
            "review_status": "proposed",
            "verified_by": None,
            "verified_on": None,
        }
    ]
    e_aicm = lib.validate_crosswalk(aicm_map, sources, pointer_index, crosswalk_validator)
    assert_code("AICM shared citation is not an automatic anchor", e_aicm, "E_CITATION_MISMATCH")

    # Closed lifecycle_basis object
    open_basis = copy.deepcopy(doc)
    find_record(open_basis, "eu-ai-act.art-15")["lifecycle_basis"]["extra"] = "no"
    e_basis = lib.validate_crosswalk(open_basis, sources, pointer_index, crosswalk_validator)
    assert_code("closed lifecycle_basis rejects extra properties", e_basis, "E_SCHEMA_INVALID")

    ctrl_obl = copy.deepcopy(doc)
    find_record(ctrl_obl, "srf.control.common.SRF-COM-L1-001")["instrument_id"] = "eu-ai-act"
    e_ctrl_obl = lib.validate_crosswalk(ctrl_obl, sources, pointer_index, crosswalk_validator)
    assert_code("obligation fields rejected on controls", e_ctrl_obl, "E_SCHEMA_INVALID")

    missing_hash = copy.deepcopy(doc)
    del missing_hash["site_data_hashes"]["data/personas.json"]
    e_hash = lib.validate_crosswalk(missing_hash, sources, pointer_index, crosswalk_validator)
    assert_code("missing site_data_hashes key", e_hash, "E_SCHEMA_INVALID")

    # Committed file checks
    committed = lib.load_json("export/roca-opencre-crosswalk.json")
    check("committed crosswalk has 513 records", len(committed["records"]) == 513)
    check("committed dataset_version is 1.2.0", committed["dataset_version"] == "1.2.0")
    chk = run_cmd([sys.executable, os.path.join(HERE, "build_roca_opencre_crosswalk.py"), "--check"])
    check("builder --check passes", chk.returncode == 0, chk.stdout + chk.stderr)
    chk2 = run_cmd([sys.executable, os.path.join(HERE, "build_roca_opencre_crosswalk.py"), "--check"])
    check("builder --check is deterministic on a second run", chk2.returncode == 0 and chk.stdout == chk2.stdout, chk2.stdout)
    csv_one = lib.build_crosswalk_csv(doc)
    csv_two = lib.build_crosswalk_csv(doc)
    check("CSV generator is byte-identical on a second in-memory run", csv_one == csv_two)
    committed_csv_path = os.path.join(ROOT, "export", "roca-opencre-crosswalk.csv")
    committed_csv = open(committed_csv_path, encoding="utf-8", newline="").read()
    check("committed CSV matches generator", committed_csv == csv_one)
    import csv as csv_mod
    import io as io_mod
    csv_rows = list(csv_mod.reader(io_mod.StringIO(csv_one)))
    check("CSV has expected columns", csv_rows[0] == list(lib.CSV_COLUMNS))
    data_rows = csv_rows[1:]
    check("CSV has 829 data rows", len(data_rows) == 829, str(len(data_rows)))
    empty_cre = [row for row in data_rows if row[lib.CSV_COLUMNS.index("cre_id")] == ""]
    check("CSV has 69 unmapped rows", len(empty_cre) == 69, str(len(empty_cre)))
    aligned = True
    max_anchors = 0
    round_trip_ok = False
    by_key = {(rec["source_id"], m["cre_id"]): (rec, m) for rec in committed["records"] for m in rec.get("mappings") or []}
    name_i = lib.CSV_COLUMNS.index("anchor_standard_names")
    sec_i = lib.CSV_COLUMNS.index("anchor_section_ids")
    via_i = lib.CSV_COLUMNS.index("via_controls")
    src_i = lib.CSV_COLUMNS.index("source_id")
    cre_i = lib.CSV_COLUMNS.index("cre_id")
    for row in data_rows:
        names = row[name_i].split(lib.CSV_LIST_SEP) if row[name_i] else []
        sections = row[sec_i].split(lib.CSV_LIST_SEP) if row[name_i] else []
        vias = row[via_i].split(lib.CSV_LIST_SEP) if row[name_i] else []
        if names and not row[via_i]:
            vias = [""] * len(names)
        if names and not row[sec_i]:
            sections = [""] * len(names)
        if len(names) != len(sections) or len(names) != len(vias):
            aligned = False
            break
        max_anchors = max(max_anchors, len(names))
        if row[cre_i]:
            rec, mapping = by_key[(row[src_i], row[cre_i])]
            expected_names, expected_secs, expected_vias = lib.aligned_anchor_fields(mapping)
            if (row[name_i], row[sec_i], row[via_i]) != (expected_names, expected_secs, expected_vias):
                aligned = False
                break
            if len(mapping.get("shared_standards") or []) == 4:
                round_trip_ok = True
    check("CSV anchor lists stay aligned", aligned)
    check("CSV round-trips a 4-anchor record", round_trip_ok and max_anchors == 4, f"max={max_anchors}")
    import hashlib as hashlib_mod
    committed_csv_bytes = open(committed_csv_path, "rb").read()
    check(
        "committed CSV SHA-256 is unchanged",
        hashlib_mod.sha256(committed_csv_bytes).hexdigest()
        == "e823d539fa9e66c72b57fde21c8cf45d10ebd4bf91ced2924dabd86de21d540d",
    )

    hostile_payloads = [
        "=cmd|' /C calc'!A0",
        "+1+1",
        "-2+3",
        "@SUM(1+1)",
        "\t=1+1",
        "\r=1+1",
        " =1+1",
        "\n=1+1",
        '=HYPERLINK("http://example.com")',
    ]
    hostile_fields = ("source_title", "decision_note", "cre_name", "standard_name")

    def hostile_doc(field, payload):
        mapping = {
            "cre_id": "1-2",
            "cre_name": "ok",
            "relation_type": "related",
            "match_method": "curated_semantic",
            "review_status": "verified",
            "verified_by": "fixture",
            "verified_on": "2026-12-01",
            "shared_standards": [
                {
                    "standard_name": "ok",
                    "standard_section_id": "1",
                    "via_control": "",
                }
            ],
        }
        record = {
            "source_type": "obligation",
            "source_id": "fixture.1",
            "source_title": "ok",
            "instrument_id": "fixture",
            "lifecycle_state": "current",
            "mapping_status": "verified",
            "decision_note": "ok",
            "mappings": [mapping],
        }
        if field == "source_title":
            record["source_title"] = payload
        elif field == "decision_note":
            record["decision_note"] = payload
        elif field == "cre_name":
            mapping["cre_name"] = payload
        elif field == "standard_name":
            mapping["shared_standards"][0]["standard_name"] = payload
        return {"records": [record]}

    def cell_still_formula(cell):
        if cell.startswith("\t") or cell.startswith("\r"):
            return True
        stripped = cell.lstrip(" \t\r\n")
        return bool(stripped) and stripped[0] in "=+-@"

    hostile_clean = True
    hostile_detail = ""
    for payload in hostile_payloads:
        for field in hostile_fields:
            csv_text = lib.build_crosswalk_csv(hostile_doc(field, payload))
            rows = list(csv_mod.reader(io_mod.StringIO(csv_text)))
            for row in rows[1:]:
                for cell in row:
                    if cell_still_formula(cell):
                        hostile_clean = False
                        hostile_detail = field + " " + repr(payload) + " -> " + repr(cell)
                        break
                if not hostile_clean:
                    break
            if not hostile_clean:
                break
        if not hostile_clean:
            break
    check(
        "CSV formula guard covers hostile payloads in build_crosswalk_csv",
        hostile_clean,
        hostile_detail,
    )

    lex = run_cmd(["node", os.path.join(HERE, "test_roca_opencre_lexical.mjs")])
    check("lexical ranking tests pass", lex.returncode == 0, lex.stdout + lex.stderr)

    cand = run_cmd([sys.executable, os.path.join(HERE, "generate_roca_opencre_candidates.py"), "--check"])
    check("candidate generator --check passes", cand.returncode == 0, cand.stdout + cand.stderr)

    grep_tool = run_cmd(["git", "grep", "-in", "tools/" + "opencre-mapping"])
    check("visitor mapping tool path has 0 git hits", grep_tool.returncode == 1, grep_tool.stdout)
    grep_dir = run_cmd(["git", "grep", "-in", "opencre-mapping" + "/"])
    check("visitor mapping directory path has 0 git hits", grep_dir.returncode == 1, grep_dir.stdout)

    diff = run_cmd(
        [
            "git",
            "diff",
            "--stat",
            "--",
            "export/opencre-srf.json",
            "export/opencre-srf.csv",
            "export/opencre-compact.json",
            "export/opencre-enriched.json",
            "schemas/opencre-relationship-crosswalk.json",
        ]
    )
    check("OpenCRE binding and catalog files are unchanged", diff.stdout.strip() == "", diff.stdout)

    print(f"\n{'PASSED' if FAIL == 0 else 'FAILED'}: {PASS} passed, {FAIL} failed.")
    return 1 if FAIL else 0


def error(code, message):
    return {"code": code, "message": message}


if __name__ == "__main__":
    sys.exit(main())
