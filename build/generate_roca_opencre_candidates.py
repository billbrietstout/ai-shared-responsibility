#!/usr/bin/env python3
"""Deterministic offline candidate generation for the S67 crosswalk.

Writes .github/opencre-crosswalk/candidates.json (held, not web served).
Lexical rank is a review aid only and never sets mapping_status.

Usage:
    python3 build/generate_roca_opencre_candidates.py
    python3 build/generate_roca_opencre_candidates.py --check
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import roca_opencre_lib as lib  # noqa: E402

OUT_REL = ".github/opencre-crosswalk/candidates.json"
LEXICAL_JS = os.path.join(HERE, "roca_opencre_lexical.mjs")


def compare_or_write(rel: str, text: str, check: bool) -> bool:
    path = lib.repo_path(*rel.split("/"))
    existing = ""
    if os.path.exists(path):
        existing = open(path, encoding="utf-8", newline="").read()
    if existing == text:
        return False
    if check:
        return True
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)
    return False


def lexical_queries(records_without_anchors, sources) -> list[dict]:
    queries = []
    for source_type, source_id in records_without_anchors:
        if source_type == "control":
            row = sources["controls"][source_id]["record"]
            query = " ".join(filter(None, [row.get("title"), row.get("description")]))
        else:
            row = sources["obligations"][source_id]
            query = " ".join(filter(None, [row.get("title"), row.get("summary")]))
        queries.append({"id": f"{source_type}:{source_id}", "query": query})
    return queries


def run_lexical(queries: list[dict], limit: int = 5) -> dict[str, list]:
    if not queries:
        return {}
    payload = json.dumps({"limit": limit, "queries": queries})
    result = subprocess.run(
        [
            "node",
            LEXICAL_JS,
            "--catalog",
            lib.repo_path("export", "opencre-compact.json"),
            "--limit",
            str(limit),
            "--batch",
        ],
        input=payload,
        capture_output=True,
        text=True,
        cwd=lib.ROOT,
        check=False,
    )
    if result.returncode != 0:
        raise SystemExit("lexical ranker failed: " + (result.stderr or result.stdout))
    body = json.loads(result.stdout)
    out = {}
    for row in body.get("results") or []:
        out[row["id"]] = row.get("results") or []
    return out


def build_candidates() -> dict:
    sources = lib.load_sources()
    pointer_index = lib.cre_pointer_index(sources["enriched"])
    candidates = []
    without_anchors = []
    obl_links = lib.obligation_control_links(sources)
    for source_type, source_id, _source_file, _title in lib.expected_source_ids(sources):
        if source_type == "control":
            entry = sources["controls"][source_id]
            anchors = lib.control_anchor_hits(entry, pointer_index)
            aicm = lib.aicm_candidate_hits(entry, pointer_index)
            if anchors:
                for hit in anchors:
                    for rank, cre_id in enumerate(hit["cre_ids"], start=1):
                        candidates.append(
                            {
                                "source_type": source_type,
                                "source_id": source_id,
                                "cre_id": cre_id,
                                "candidate_method": "shared_standard_citation",
                                "standard_name": hit["standard_name"],
                                "standard_section_id": hit["standard_section_id"],
                                "site_mapping_key": hit["site_mapping_key"],
                                "site_citation": hit["site_citation"],
                                "lexical_score": None,
                                "rank": rank,
                            }
                        )
            else:
                without_anchors.append((source_type, source_id))
            for hit in aicm:
                for rank, cre_id in enumerate(hit["cre_ids"], start=1):
                    candidates.append(
                        {
                            "source_type": source_type,
                            "source_id": source_id,
                            "cre_id": cre_id,
                            "candidate_method": "aicm_ccm_candidate",
                            "standard_name": hit["standard_name"],
                            "standard_section_id": hit["standard_section_id"],
                            "site_mapping_key": hit["site_mapping_key"],
                            "site_citation": hit["site_citation"],
                            "lexical_score": None,
                            "rank": rank,
                        }
                    )
        else:
            citing = obl_links.get(source_id) or set()
            anchored = False
            for cid in sorted(citing):
                entry = sources["controls"].get(cid)
                if not entry:
                    continue
                hits = lib.control_anchor_hits(entry, pointer_index)
                if not hits:
                    continue
                anchored = True
                for hit in hits:
                    for rank, cre_id in enumerate(hit["cre_ids"], start=1):
                        candidates.append(
                            {
                                "source_type": source_type,
                                "source_id": source_id,
                                "cre_id": cre_id,
                                "candidate_method": "obligation_via_control",
                                "standard_name": hit["standard_name"],
                                "standard_section_id": hit["standard_section_id"],
                                "site_mapping_key": hit["site_mapping_key"],
                                "site_citation": hit["site_citation"],
                                "via_control": cid,
                                "lexical_score": None,
                                "rank": rank,
                            }
                        )
            if not anchored:
                without_anchors.append((source_type, source_id))
    lexical = run_lexical(lexical_queries(without_anchors, sources), limit=5)
    for source_type, source_id in without_anchors:
        rows = lexical.get(f"{source_type}:{source_id}") or []
        for rank, row in enumerate(rows, start=1):
            candidates.append(
                {
                    "source_type": source_type,
                    "source_id": source_id,
                    "cre_id": row["cre_id"],
                    "candidate_method": "lexical",
                    "standard_name": None,
                    "standard_section_id": None,
                    "site_mapping_key": None,
                    "site_citation": None,
                    "lexical_score": row["score"],
                    "rank": rank,
                }
            )
    candidates.sort(
        key=lambda row: (
            row["source_type"],
            row["source_id"],
            row["candidate_method"],
            row.get("standard_name") or "",
            row.get("standard_section_id") or "",
            row["cre_id"],
            row["rank"],
        )
    )
    return {
        "dataset": "roca-opencre-candidates",
        "dataset_version": lib.DATASET_VERSION,
        "schema_version": lib.SCHEMA_VERSION,
        "opencre_snapshot_id": lib.OPENCRE_SNAPSHOT_ID,
        "opencre_canonical_sha256": lib.OPENCRE_CANONICAL_SHA256,
        "note": (
            "Held review queue. Not web served. Lexical rank is a review aid "
            "and never sets mapping_status. AI Controls Matrix (AICM) to Cloud "
            "Controls Matrix hits are candidates until reviewed equivalence."
        ),
        "candidate_count": len(candidates),
        "source_records": lib.SOURCE_RECORD_COUNT,
        "candidates": candidates,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    doc = build_candidates()
    text = lib.dump_pretty(doc)
    drifted = compare_or_write(OUT_REL, text, args.check)
    if args.check and drifted:
        print("FAIL: generated candidate queue drifted: " + OUT_REL)
        return 1
    if args.check:
        print(f"OK: candidate queue {doc['candidate_count']} rows")
        return 0
    print(f"Wrote {OUT_REL} ({doc['candidate_count']} rows).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
