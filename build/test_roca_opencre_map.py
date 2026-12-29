#!/usr/bin/env python3
"""Relationship Map OpenCRE payload generator tests."""
from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import roca_opencre_lib as lib  # noqa: E402
import build_roca_opencre_map as builder  # noqa: E402

FAIL = 0
PASS = 0
G10_NAME = "working_" + "internal_gap_status"
SCRIPT = os.path.join(HERE, "build_roca_opencre_map.py")
OUT_PATH = lib.repo_path(*lib.MAP_OUT_REL.split("/"))


def check(name: str, cond: bool, detail: str = "") -> None:
    global FAIL, PASS
    if cond:
        PASS += 1
        print("PASS " + name)
    else:
        FAIL += 1
        print("FAIL " + name + ((" " + detail) if detail else ""))


def run_cmd(args, env=None) -> subprocess.CompletedProcess:
    merged = os.environ.copy()
    if env:
        merged.update(env)
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, env=merged)


def sample_export():
    return {
        "dataset": "roca-opencre-crosswalk",
        "records": [
            {
                "source_type": "control",
                "source_id": "srf.control.common.SRF-COM-L1-001",
                "source_file": "data/common-controls.json",
                "source_title": "Acceptable Use Policy",
                "lifecycle_state": "active",
                "mapping_status": "verified",
                "decision_note": "must not appear",
                "provenance": "site_synthesized",
                "mappings": [
                    {
                        "cre_id": "428-544",
                        "cre_name": "Security awareness training",
                        "relation_type": "related",
                        "rationale": "hold this note",
                        "review_status": "verified",
                        "verified_by": "Research Lead",
                        "verified_on": "2026-12-26",
                    },
                    {
                        "cre_id": "999-001",
                        "cre_name": "Hidden proposed CRE",
                        "relation_type": "related",
                        "rationale": "candidate",
                        "review_status": "proposed",
                    },
                ],
            },
            {
                "source_type": "obligation",
                "source_id": "nist-ai-rmf.map-1-1",
                "source_file": "data/moral-regulatory-hierarchy.json",
                "source_title": "MAP 1.1",
                "lifecycle_state": "active",
                "current_obligation": True,
                "mapping_status": "unmapped_pending_review",
                "mappings": [],
            },
        ],
    }


def sample_catalog():
    return {
        "records": [
            {"cre_id": "428-544", "title": "Security awareness training"},
            {"cre_id": "307-242", "title": "Security risk assessment"},
            {"cre_id": "999-001", "title": "Hidden proposed CRE"},
        ]
    }


def main() -> int:
    export_doc = lib.load_json("export/roca-opencre-crosswalk.json")
    compact_doc = lib.load_json("export/opencre-compact.json")
    live = lib.build_relationship_map(export_doc, compact_doc)
    live_text = lib.dump_compact(live)
    live_text_again = lib.dump_compact(lib.build_relationship_map(export_doc, compact_doc))
    check("in-memory generation is byte-identical on a second run", live_text == live_text_again)
    utc = run_cmd([sys.executable, SCRIPT, "--check"], env={"TZ": "UTC"})
    pacific = run_cmd([sys.executable, SCRIPT, "--check"], env={"TZ": "America/Los_Angeles"})
    check("generator --check passes in TZ=UTC", utc.returncode == 0, utc.stdout + utc.stderr)
    check("generator --check passes in TZ=America/Los_Angeles", pacific.returncode == 0, pacific.stdout + pacific.stderr)
    check("UTC and Pacific --check output match", utc.stdout == pacific.stdout, utc.stdout + " vs " + pacific.stdout)

    committed = open(OUT_PATH, encoding="utf-8", newline="").read()
    check("committed map matches generator", committed == live_text)

    used = set()
    verified_count = 0
    proposed_in_links = 0
    notes = 0
    for rec in live["records"]:
        if "decision_note" in rec or "rationale" in rec or "mappings" in rec:
            notes += 1
        for link in rec.get("verified") or []:
            verified_count += 1
            used.add(link["cre_id"])
            if "review_status" in link or "rationale" in link or "cre_name" in link:
                proposed_in_links += 1
    export_verified = 0
    export_proposed = 0
    for rec in export_doc["records"]:
        for mapping in rec.get("mappings") or []:
            if mapping.get("review_status") == "verified":
                export_verified += 1
            elif mapping.get("review_status") == "proposed":
                export_proposed += 1
    check("map keeps one row per export record", len(live["records"]) == len(export_doc["records"]))
    check("verified link count matches the export", verified_count == export_verified, str(verified_count))
    check("proposed export links are omitted from the map", export_proposed >= 0 and proposed_in_links == 0)
    check("notes, rationales, and full mappings are omitted", notes == 0)

    title_ids = [row["cre_id"] for row in live["titles"]]
    check("titles are sorted by CRE id", title_ids == sorted(title_ids))
    check("titles cover used verified CRE ids only", set(title_ids) == used)
    compact_titles = {row["cre_id"]: row["title"] for row in compact_doc["records"]}
    unused = [row["cre_id"] for row in compact_doc["records"] if row["cre_id"] not in used]
    check("unused catalog titles are omitted", unused and not any(cid in title_ids for cid in unused))
    title_ok = all(compact_titles[row["cre_id"]] == row["title"] for row in live["titles"])
    check("used titles match the compact catalog", title_ok)

    blob = json.dumps(live)
    check("map omits the held G10 field name", G10_NAME not in blob and G10_NAME not in live_text)
    check("map omits held research-index paths", lib.RESEARCH_INDEX_PREFIX not in live_text)
    check("assert_map_public accepts the live map", lib.map_hold_errors(live, live_text) == [])

    g10_doc = lib.build_relationship_map(sample_export(), sample_catalog())
    g10_doc["titles"][0]["title"] = G10_NAME
    g10_text = lib.dump_compact(g10_doc)
    g10_errors = lib.map_hold_errors(g10_doc, g10_text)
    check("G10 assertion catches the held field", "held G10 field" in g10_errors, str(g10_errors))
    raised = False
    try:
        lib.assert_map_public(g10_doc, g10_text)
    except SystemExit:
        raised = True
    check("assert_map_public exits when the held field is present", raised)

    held_doc = lib.build_relationship_map(sample_export(), sample_catalog())
    held_doc["titles"][0]["title"] = lib.RESEARCH_INDEX_PREFIX + "research-index.json"
    held_text = lib.dump_compact(held_doc)
    held_errors = lib.map_hold_errors(held_doc, held_text)
    check("G10 assertion catches a research-index path", "held research-index path" in held_errors, str(held_errors))

    projected = lib.build_relationship_map(sample_export(), sample_catalog())
    check("sample omits the proposed CRE from verified links", projected["records"][0]["verified"] == [
        {"cre_id": "428-544", "relation_type": "related"}
    ])
    check("sample titles include only the verified CRE", [row["cre_id"] for row in projected["titles"]] == ["428-544"])
    check("sample pending record has an empty verified list", projected["records"][1]["verified"] == [])
    sample_blob = lib.dump_compact(projected)
    check("sample omits decision notes and candidate titles", "must not appear" not in sample_blob and "Hidden proposed CRE" not in sample_blob and "hold this note" not in sample_blob)

    original = committed
    try:
        with open(OUT_PATH, "w", encoding="utf-8", newline="\n") as fh:
            fh.write('{"dataset":"stale"}\n')
        stale = run_cmd([sys.executable, SCRIPT, "--check"])
        check("generator --check fails on a stale file", stale.returncode == 1, stale.stdout + stale.stderr)
        check("stale --check names the map file", lib.MAP_OUT_REL in stale.stdout, stale.stdout)
    finally:
        with open(OUT_PATH, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(original)
    restored = run_cmd([sys.executable, SCRIPT, "--check"])
    check("generator --check passes after restore", restored.returncode == 0, restored.stdout + restored.stderr)

    with tempfile.TemporaryDirectory() as tmp:
        copy_path = os.path.join(tmp, "roca-opencre-map.json")
        with open(copy_path, "w", encoding="utf-8") as fh:
            fh.write(live_text)
        again = lib.dump_compact(lib.build_relationship_map(export_doc, compact_doc))
        check("writing a copy does not change generated bytes", open(copy_path, encoding="utf-8").read() == again)

    print(("PASSED" if FAIL == 0 else "FAILED") + ": " + str(PASS) + " passed, " + str(FAIL) + " failed.")
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
