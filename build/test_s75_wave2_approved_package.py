#!/usr/bin/env python3
"""Regression: Wave 2 decisions match the six approved candidate packages.

Compares live data/roca-opencre-mappings.json with the approved candidate
SHA-256 values and per-record protected-content digests. Any change to a
Common Requirement Enumeration (CRE) identifier, relation, method, anchor,
rationale, decision note, or verification field must fail.

Usage:
  python3 build/test_s75_wave2_approved_package.py
"""
from __future__ import annotations

import copy
import hashlib
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import roca_opencre_lib as lib  # noqa: E402

FAIL = 0
PASS = 0
FIXTURE_REL = "build/fixtures/s75-wave2/approved-package.json"
MAPPINGS_REL = "data/roca-opencre-mappings.json"
APPROVED_CANDIDATE_SHA256 = {
    "B1": "0da730311598b8f955c5ee3a93305f0f147b361114af80071ce522073f9c1128",
    "B2": "ed0e9b502e10edff6b6e799977fda61a6b9a9623fb8191333a34d406a9d48524",
    "B3": "347f6442cd32b188dc3be53da0615773504706af068552fb494bf064c5a510e7",
    "B4": "e774fd204d8f95188dbed948a4a47aae5cbcf07a9d1769721967e863deb64b8b",
    "B5": "8647ed5ac3d1f37b0687a104407f847c7eab0f8842be97b3b581692494b62189",
    "B6": "9d82b191b16160fefa581d4d6a0f97a085c0351bd21d0877b55e6fda1b55968e",
}
PROTECTED_MAPPING = (
    "cre_id",
    "relation_type",
    "match_method",
    "shared_standards",
    "rationale",
    "review_status",
    "verified_by",
    "verified_on",
)


def check(name: str, cond: bool, detail: str = "") -> None:
    global FAIL, PASS
    if cond:
        PASS += 1
        print("PASS " + name)
    else:
        FAIL += 1
        print("FAIL " + name + ((" " + detail) if detail else ""))


def sha256_file(rel: str) -> str:
    data = open(os.path.join(ROOT, rel), "rb").read()
    return hashlib.sha256(data).hexdigest()


def canonical(obj) -> str:
    return json.dumps(obj, separators=(",", ":"), sort_keys=True, ensure_ascii=True)


def protected_view(decision: dict) -> dict:
    view = {
        "source_type": decision.get("source_type"),
        "source_id": decision.get("source_id"),
        "decision": decision.get("decision"),
        "decision_note": decision.get("decision_note"),
        "mappings": [],
    }
    for mapping in decision.get("mappings") or []:
        view["mappings"].append({key: mapping.get(key) for key in PROTECTED_MAPPING})
    return view


def protected_digest(decision: dict) -> str:
    return hashlib.sha256(canonical(protected_view(decision)).encode("ascii")).hexdigest()


def load_json(rel: str):
    with open(os.path.join(ROOT, rel), encoding="utf-8") as fh:
        return json.load(fh)


def extract_batch_decisions(candidate_rel: str, wave1_ids: set[str]) -> list[dict]:
    """Extraction rule stored in the fixture: candidate decisions minus Wave 1 ids."""
    doc = load_json(candidate_rel)
    out = []
    for decision in doc.get("decisions") or []:
        if decision.get("source_id") in wave1_ids:
            continue
        out.append(decision)
    return out


def main() -> int:
    fixture = load_json(FIXTURE_REL)
    live = load_json(MAPPINGS_REL)
    wave1_ids = fixture["wave1_source_ids"]
    wave1_set = set(wave1_ids)
    check("fixture names extraction rule", bool(fixture.get("extraction_rule")))
    check("live dataset_version is 1.3.0", live.get("dataset_version") == "1.3.0")
    check("lib DATASET_VERSION is 1.3.0", lib.DATASET_VERSION == "1.3.0")
    check("Wave 1 decision count is 174", len(wave1_ids) == 174)
    check(
        "first 174 live rows are the Wave 1 ids in order",
        [d["source_id"] for d in live["decisions"][:174]] == wave1_ids,
    )

    live_by_id = {d["source_id"]: d for d in live["decisions"]}
    check("no duplicate live source_id", len(live_by_id) == len(live["decisions"]))

    wave1_mismatch = []
    for item in fixture["wave1_protected_digests"]:
        row = live_by_id.get(item["source_id"])
        if row is None or protected_digest(row) != item["digest"]:
            wave1_mismatch.append(item["source_id"])
    check("all 174 Wave 1 protected digests match", wave1_mismatch == [], str(wave1_mismatch[:5]))

    approved_wave2 = []
    for cand in fixture["candidates"]:
        rel = "build/fixtures/s75-wave2/" + cand["file"]
        got = sha256_file(rel)
        expected_sha = APPROVED_CANDIDATE_SHA256.get(cand["batch"])
        check(
            "candidate file SHA-256 " + cand["batch"],
            expected_sha is not None and got == expected_sha,
            got,
        )
        check(
            "stored candidate SHA-256 " + cand["batch"],
            expected_sha is not None and cand.get("sha256") == expected_sha,
            str(cand.get("sha256")),
        )
        batch_rows = extract_batch_decisions(rel, wave1_set)
        check(
            "candidate " + cand["batch"] + " decision count",
            len(batch_rows) == fixture["batch_counts"][cand["batch"]]["added"],
            str(len(batch_rows)),
        )
        approved_wave2.extend(batch_rows)

    check("approved Wave 2 decision count is 336", len(approved_wave2) == 336)
    live_wave2 = live["decisions"][174:]
    check("live Wave 2 decision count is 336", len(live_wave2) == 336)
    check(
        "live Wave 2 ids match approved order",
        [d["source_id"] for d in live_wave2] == [d["source_id"] for d in approved_wave2],
    )

    digest_by_id = {item["source_id"]: item["digest"] for item in fixture["wave2_protected_digests"]}
    check("fixture has 336 Wave 2 digests", len(digest_by_id) == 336)

    wave2_links = 0
    wave2_mismatch = []
    verification_mismatch = []
    for row in live_wave2:
        expected = digest_by_id.get(row["source_id"])
        if expected is None or protected_digest(row) != expected:
            wave2_mismatch.append(row["source_id"])
        for mapping in row.get("mappings") or []:
            wave2_links += 1
            if not (
                mapping.get("review_status") == "verified"
                and mapping.get("verified_by") == "Research Lead"
                and mapping.get("verified_on") == "2026-12-31"
            ):
                verification_mismatch.append(row["source_id"] + " " + str(mapping.get("cre_id")))

    check("all 336 Wave 2 protected digests match", wave2_mismatch == [], str(wave2_mismatch[:5]))
    check("every Wave 2 link is verified on 2026-12-31", verification_mismatch == [], str(verification_mismatch[:5]))
    check("Wave 2 verified link count is 506", wave2_links == 506)

    for held_id in fixture["held_hti5_source_ids"]:
        check("held HTI-5 has no live decision " + held_id, held_id not in live_by_id)

    # Mutations must fail the digest comparison.
    sample = copy.deepcopy(live_wave2[0])
    mutations = []
    if sample.get("mappings"):
        cre_mut = copy.deepcopy(sample)
        cre_mut["mappings"][0]["cre_id"] = "000-000"
        mutations.append(("CRE id", cre_mut))
        rel_mut = copy.deepcopy(sample)
        rel_mut["mappings"][0]["relation_type"] = "exact"
        mutations.append(("relation", rel_mut))
        meth_mut = copy.deepcopy(sample)
        meth_mut["mappings"][0]["match_method"] = "shared_standard_citation"
        mutations.append(("method", meth_mut))
        rat_mut = copy.deepcopy(sample)
        rat_mut["mappings"][0]["rationale"] = "mutated rationale"
        mutations.append(("rationale", rat_mut))
        ver_mut = copy.deepcopy(sample)
        ver_mut["mappings"][0]["review_status"] = "verified"
        ver_mut["mappings"][0]["verified_by"] = "mutation"
        ver_mut["mappings"][0]["verified_on"] = "2026-12-29"
        mutations.append(("verification", ver_mut))
        if sample["mappings"][0].get("shared_standards"):
            anc_mut = copy.deepcopy(sample)
            anc_mut["mappings"][0]["shared_standards"][0]["standard_section_id"] = "MUTATED"
            mutations.append(("anchor", anc_mut))
        else:
            anc_mut = copy.deepcopy(sample)
            anc_mut["mappings"][0]["shared_standards"] = [
                {
                    "standard_name": "MUTATED",
                    "standard_section_id": "1",
                    "site_mapping_key": "owasp_llm",
                    "site_citation": "mutated",
                }
            ]
            mutations.append(("anchor", anc_mut))
    note_src = next(
        (row for row in live_wave2 if row.get("decision") == "unmapped_no_cre_fit"),
        None,
    )
    if note_src is not None:
        note_mut = copy.deepcopy(note_src)
        note_mut["decision_note"] = "mutated decision note"
        mutations.append(("decision note", note_mut))

    for label, mutated in mutations:
        original = digest_by_id[mutated["source_id"]]
        check(
            "mutation " + label + " changes protected digest",
            protected_digest(mutated) != original,
        )

    print(f"\n{'PASSED' if FAIL == 0 else 'FAILED'}: {PASS} passed, {FAIL} failed.")
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
