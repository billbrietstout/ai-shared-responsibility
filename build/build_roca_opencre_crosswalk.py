#!/usr/bin/env python3
"""Generate export/roca-opencre-crosswalk.json from reviewed decisions.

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

OUT_REL = "export/roca-opencre-crosswalk.json"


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
    text = lib.dump_pretty(doc)
    drifted = compare_or_write(OUT_REL, text, args.check)
    if args.check and drifted:
        print("FAIL: generated ROCA to OpenCRE crosswalk drifted: " + OUT_REL)
        return 1
    if args.check:
        print(
            f"OK: ROCA to OpenCRE crosswalk {len(doc['records'])} records, "
            f"dataset_version={doc['dataset_version']}"
        )
        return 0
    print(f"Wrote {OUT_REL} ({len(doc['records'])} records).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
