#!/usr/bin/env python3
"""Regression tests for Wave 1 catalog labels and YAML comment preservation."""
from __future__ import annotations

import json
import os
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "build"))

from sync_business_process_framework_refs import (  # noqa: E402
    LEGAL_DISCLAIMER_COMMENT,
    SLUGS,
    comment_lines,
    splice_framework_refs,
)

TM_DIR = os.path.join(ROOT, "tools", "threat-model")
CATALOG = os.path.join(ROOT, "data", "framework-reference-catalog.json")
MAPPINGS = os.path.join(ROOT, "data", "business-process-framework-mappings.json")
VERIFY = os.path.join(ROOT, "build", "verify_framework_references.py")


class CatalogProvenanceTests(unittest.TestCase):
    def test_no_published_source_or_verified_titles(self) -> None:
        catalog = json.loads(Path(CATALOG).read_text(encoding="utf-8"))
        titles_2019 = {
            e["public_code"]: e["public_title"]
            for e in catalog["entries"]
            if e["framework_id"] == "cobit-2019"
        }
        for entry in catalog["entries"]:
            self.assertEqual(entry["provenance"], "site_synthesized")
            self.assertTrue(entry["watchlist_flag"])
            self.assertEqual(entry["review_interval_days"], 90)
            self.assertIsNone(entry["verified_on"])
            if entry["framework_id"] == "cobit-7":
                self.assertNotEqual(
                    entry["public_title"],
                    titles_2019.get(entry["public_code"]),
                )
                self.assertIn("title pending COBIT 7 Basic Access check", entry["public_title"])


class YamlCommentPreservationTests(unittest.TestCase):
    def test_all_example_yaml_keep_comments_including_legal_disclaimer(self) -> None:
        total = 0
        for slug in SLUGS:
            path = os.path.join(TM_DIR, f"example-{slug}.yaml")
            text = Path(path).read_text(encoding="utf-8")
            comments = comment_lines(text)
            self.assertGreater(
                len(comments),
                0,
                f"example-{slug}.yaml has no comment lines",
            )
            total += len(comments)
            spliced = splice_framework_refs(text, [])
            self.assertEqual(comment_lines(spliced), comments)
        self.assertEqual(total, 99)

    def test_o2c_legal_disclaimer_comment(self) -> None:
        path = os.path.join(TM_DIR, "example-o2c.yaml")
        text = Path(path).read_text(encoding="utf-8")
        self.assertIn(LEGAL_DISCLAIMER_COMMENT, text)

    def test_sync_script_does_not_safe_dump_whole_yaml_files(self) -> None:
        src = Path(ROOT, "build", "sync_business_process_framework_refs.py").read_text(
            encoding="utf-8"
        )
        self.assertIn("splice_framework_refs", src)
        self.assertNotIn("yaml.safe_dump(updated", src)
        self.assertNotIn("yaml.dump(updated", src)


class UnverifiedStampAndCobit7NoteTests(unittest.TestCase):
    def test_mappings_verified_on_null_and_cobit7_notes_omit_2019_titles(self) -> None:
        catalog = json.loads(Path(CATALOG).read_text(encoding="utf-8"))
        mappings = json.loads(Path(MAPPINGS).read_text(encoding="utf-8"))
        titles_2019 = {
            e["public_code"]: e["public_title"]
            for e in catalog["entries"]
            if e["framework_id"] == "cobit-2019"
        }
        cobit7 = [
            m for m in mappings["mappings"] if m["framework_id"] == "cobit-7"
        ]
        self.assertEqual(len(cobit7), 19)
        for mapping in mappings["mappings"]:
            self.assertIsNone(mapping["verified_on"])
        for mapping in cobit7:
            note = mapping["rationale_note"]
            self.assertLessEqual(len(note), 280)
            title = titles_2019.get(mapping["objective_or_principle_id"])
            if title:
                self.assertNotIn(title, note)
            self.assertNotIn("public COBIT objective", note)


class ReviewIntervalMutationTests(unittest.TestCase):
    def test_stale_verified_on_and_invalid_interval_fail_mutate(self) -> None:
        proc = subprocess.run(
            [sys.executable, VERIFY, "--mutate"],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        out = proc.stdout + proc.stderr
        self.assertEqual(proc.returncode, 0, out)
        self.assertIn("ok    M20", out)
        self.assertIn("ok    M21", out)
        self.assertIn("21/21 mutation tests passed", out)


if __name__ == "__main__":
    unittest.main()
