#!/usr/bin/env python3
"""Generate export/roca-opencre-crosswalk.json and .csv from reviewed decisions.

Same inputs give byte-identical output. Dates come from the pinned snapshot
and reviewed decision records, never from the local clock.

Usage:
    python3 build/build_roca_opencre_crosswalk.py
    python3 build/build_roca_opencre_crosswalk.py --check
"""
from __future__ import annotations

import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import roca_opencre_lib as lib  # noqa: E402

OUT_JSON_REL = "export/roca-opencre-crosswalk.json"
OUT_CSV_REL = "export/roca-opencre-crosswalk.csv"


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


def build() -> dict:
    sources = lib.load_sources()
    pointer_index = lib.cre_pointer_index(sources["enriched"])
    decision_errors = lib.validate_decisions(sources["decisions_doc"], sources)
    if decision_errors:
        for item in decision_errors:
            print(f"{item['code']}: {item['message']}" + (f" ({item['path']})" if item.get("path") else ""))
        raise SystemExit("decisions file failed validation before indexing")
    return lib.build_crosswalk(sources, pointer_index)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="compare generated output with the committed file")
    args = parser.parse_args()
    doc = build()
    json_text = lib.dump_pretty(doc)
    csv_text = lib.build_crosswalk_csv(doc)
    drifted = []
    if compare_or_write(OUT_JSON_REL, json_text, args.check):
        drifted.append(OUT_JSON_REL)
    if compare_or_write(OUT_CSV_REL, csv_text, args.check):
        drifted.append(OUT_CSV_REL)
    csv_rows = csv_text.count("\n") - 1
    if args.check and drifted:
        print("FAIL: generated ROCA to OpenCRE crosswalk drifted: " + ", ".join(drifted))
        return 1
    if args.check:
        print(
            f"OK: ROCA to OpenCRE crosswalk {len(doc['records'])} records, "
            f"dataset_version={doc['dataset_version']}, csv_rows={csv_rows}"
        )
        return 0
    print(f"Wrote {OUT_JSON_REL} ({len(doc['records'])} records).")
    print(f"Wrote {OUT_CSV_REL} ({csv_rows} data rows).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
