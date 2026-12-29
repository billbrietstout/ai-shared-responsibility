#!/usr/bin/env python3
"""Generate data/roca-opencre-map.json from the live crosswalk and catalog.

The Relationship Map fetches this map-only file instead of the full ROCA to
OpenCRE export plus the compact catalog. Same inputs give byte-identical
output. Dates come from the committed export and catalog, never from the
local clock.

Usage:
    python3 build/build_roca_opencre_map.py
    python3 build/build_roca_opencre_map.py --check
"""
from __future__ import annotations

import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import roca_opencre_lib as lib  # noqa: E402

EXPORT_REL = "export/roca-opencre-crosswalk.json"
CATALOG_REL = "export/opencre-compact.json"
OUT_REL = lib.MAP_OUT_REL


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


def build() -> tuple[dict, str]:
    export_doc = lib.load_json(EXPORT_REL)
    compact_doc = lib.load_json(CATALOG_REL)
    doc = lib.build_relationship_map(export_doc, compact_doc)
    text = lib.dump_compact(doc)
    lib.assert_map_public(doc, text)
    return doc, text


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--check",
        action="store_true",
        help="compare generated output with the committed file",
    )
    args = parser.parse_args()
    doc, text = build()
    if compare_or_write(OUT_REL, text, args.check):
        if args.check:
            print("FAIL: generated ROCA to OpenCRE map drifted: " + OUT_REL)
            return 1
    verified = sum(len(row.get("verified") or []) for row in doc["records"])
    titles = len(doc["titles"])
    if args.check:
        print(
            "OK: ROCA to OpenCRE map "
            + str(len(doc["records"]))
            + " records, "
            + str(verified)
            + " verified links, "
            + str(titles)
            + " titles"
        )
        return 0
    print(
        "Wrote "
        + OUT_REL
        + " ("
        + str(len(doc["records"]))
        + " records, "
        + str(verified)
        + " verified links, "
        + str(titles)
        + " titles)."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
