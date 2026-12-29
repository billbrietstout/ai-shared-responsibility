#!/usr/bin/env python3
"""Hold test for three HTI-5 removed ONC obligations.

onc-hti-1.b11-iv, onc-hti-1.b11-v, and onc-hti-1.b11-vi must have no
decision row and stay unmapped_pending_review, superseded, and not current.
Adding a decision for any of them, or setting one back to active, must fail
the validator.

Usage:
  python3 build/test_s75_hti5_hold.py
  python3 build/test_s75_hti5_hold.py --mutate
"""
from __future__ import annotations

import argparse
import copy
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import roca_opencre_lib as lib  # noqa: E402

try:
    from jsonschema import Draft202012Validator
except ImportError:
    Draft202012Validator = None

FAIL = 0
PASS = 0
HELD_IDS = (
    "onc-hti-1.b11-iv",
    "onc-hti-1.b11-v",
    "onc-hti-1.b11-vi",
)


def check(name: str, cond: bool, detail: str = "") -> bool:
    global FAIL, PASS
    if cond:
        PASS += 1
        print("PASS " + name)
        return True
    FAIL += 1
    print("FAIL " + name + ((" " + detail) if detail else ""))
    return False


def find_record(doc, source_id: str) -> dict:
    for rec in doc["records"]:
        if rec["source_id"] == source_id:
            return rec
    raise KeyError(source_id)


def has_code(errors, code: str) -> bool:
    return any(item.get("code") == code for item in errors)


def load_validators():
    if Draft202012Validator is None:
        raise SystemExit("FAIL: jsonschema is not installed")
    mappings_schema = lib.load_json("schemas/roca-opencre-mappings.schema.json")
    crosswalk_schema = lib.load_json("schemas/roca-opencre-crosswalk.schema.json")
    return (
        Draft202012Validator(mappings_schema),
        Draft202012Validator(crosswalk_schema),
    )


def run_live_checks() -> int:
    mappings_validator, crosswalk_validator = load_validators()
    sources = lib.load_sources()
    pointer_index = lib.cre_pointer_index(sources["enriched"])
    decisions = sources["decisions_doc"]
    live_ids = {row.get("source_id") for row in decisions.get("decisions") or []}
    crosswalk = lib.load_json("export/roca-opencre-crosswalk.json")
    built = lib.build_crosswalk(sources, pointer_index)

    for source_id in HELD_IDS:
        check("no decision row for " + source_id, source_id not in live_ids)
        rec = find_record(crosswalk, source_id)
        built_rec = find_record(built, source_id)
        check(
            source_id + " mapping_status unmapped_pending_review",
            rec.get("mapping_status") == "unmapped_pending_review"
            and built_rec.get("mapping_status") == "unmapped_pending_review",
        )
        check(
            source_id + " lifecycle_state superseded",
            rec.get("lifecycle_state") == "superseded"
            and built_rec.get("lifecycle_state") == "superseded",
        )
        check(
            source_id + " current_obligation is false",
            rec.get("current_obligation") is False
            and built_rec.get("current_obligation") is False,
        )
        check(
            source_id + " has no mappings",
            not rec.get("mappings") and not built_rec.get("mappings"),
        )

    decision_errors = lib.validate_decisions(decisions, sources, mappings_validator)
    crosswalk_errors = lib.validate_crosswalk(
        crosswalk, sources, pointer_index, crosswalk_validator
    )
    check("live decisions have no HTI-5 hold error", not has_code(decision_errors, "E_HTI5_HOLD"))
    check("live crosswalk has no HTI-5 hold error", not has_code(crosswalk_errors, "E_HTI5_HOLD"))
    check("live decisions validate", decision_errors == [], str(decision_errors[:3]))
    check("live crosswalk validates", crosswalk_errors == [], str(crosswalk_errors[:3]))
    return 0 if FAIL == 0 else 1


def mutate_and_expect(name: str, errors, expected_code: str = "E_HTI5_HOLD") -> None:
    check(
        "mutation " + name + " fails with " + expected_code,
        has_code(errors, expected_code),
        "codes=" + ",".join(sorted({item.get("code") or "" for item in errors})),
    )


def run_mutations() -> int:
    mappings_validator, crosswalk_validator = load_validators()
    sources = lib.load_sources()
    pointer_index = lib.cre_pointer_index(sources["enriched"])
    decisions = copy.deepcopy(sources["decisions_doc"])
    crosswalk = copy.deepcopy(lib.build_crosswalk(sources, pointer_index))

    held_decision = {
        "source_type": "obligation",
        "source_id": "onc-hti-1.b11-iv",
        "decision": "unmapped_no_cre_fit",
        "decision_note": "mutation: must not accept a decision for a held HTI-5 obligation.",
        "provenance": "site_synthesized",
    }
    mutated_decisions = copy.deepcopy(decisions)
    mutated_decisions["decisions"] = list(mutated_decisions["decisions"]) + [held_decision]
    e_decision = lib.validate_decisions(mutated_decisions, sources, mappings_validator)
    mutate_and_expect("add decision for onc-hti-1.b11-iv", e_decision)

    mapped_decision = {
        "source_type": "obligation",
        "source_id": "onc-hti-1.b11-v",
        "decision": "mapped",
        "provenance": "site_synthesized",
        "mappings": [
            {
                "cre_id": "701-654",
                "relation_type": "related",
                "match_method": "curated_semantic",
                "shared_standards": [],
                "rationale": "mutation: held HTI-5 obligation must not receive a CRE link.",
                "review_status": "proposed",
                "verified_by": None,
                "verified_on": None,
            }
        ],
    }
    mutated_mapped = copy.deepcopy(decisions)
    mutated_mapped["decisions"] = list(mutated_mapped["decisions"]) + [mapped_decision]
    e_mapped = lib.validate_decisions(mutated_mapped, sources, mappings_validator)
    mutate_and_expect("add mapped decision for onc-hti-1.b11-v", e_mapped)

    active = copy.deepcopy(crosswalk)
    find_record(active, "onc-hti-1.b11-iv")["lifecycle_state"] = "active"
    e_active = lib.validate_crosswalk(active, sources, pointer_index, crosswalk_validator)
    mutate_and_expect("set onc-hti-1.b11-iv lifecycle_state active", e_active)

    current = copy.deepcopy(crosswalk)
    find_record(current, "onc-hti-1.b11-v")["current_obligation"] = True
    e_current = lib.validate_crosswalk(current, sources, pointer_index, crosswalk_validator)
    mutate_and_expect("set onc-hti-1.b11-v current_obligation true", e_current)

    vi_active = copy.deepcopy(crosswalk)
    rec_vi = find_record(vi_active, "onc-hti-1.b11-vi")
    rec_vi["lifecycle_state"] = "active"
    rec_vi["current_obligation"] = True
    e_vi = lib.validate_crosswalk(vi_active, sources, pointer_index, crosswalk_validator)
    mutate_and_expect("set onc-hti-1.b11-vi back to active", e_vi)

    return 0 if FAIL == 0 else 1


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mutate", action="store_true")
    args = parser.parse_args()
    if args.mutate:
        code = run_mutations()
    else:
        code = run_live_checks()
    print(f"\n{'PASSED' if FAIL == 0 else 'FAILED'}: {PASS} passed, {FAIL} failed.")
    return code


if __name__ == "__main__":
    sys.exit(main())
