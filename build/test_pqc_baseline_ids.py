#!/usr/bin/env python3
"""Mutation-style tests for check_ids baseline comparison."""
from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from generate_pqc_tiers import check_ids

ROOT = Path(__file__).resolve().parent.parent


def mini_doc(system_touchpoints: dict[str, list[str]]) -> dict:
    return {
        "systems": {
            sid: {"touchpoints": [{"id": tid} for tid in tids]}
            for sid, tids in system_touchpoints.items()
        }
    }


def minimal_expected(system_touchpoints: dict[str, list[str]]) -> dict:
    return {
        "system_ids": sorted(system_touchpoints),
        "touchpoint_ids": system_touchpoints,
    }


class BaselineIdCheckTests(unittest.TestCase):
    sid = "sys.case-ai-saas"
    base_touchpoints = {
        sid: ["tp.inventory", "tp.f13"],
        "sys.o2c-agentic": ["tp.inventory"],
    }

    def run_check(self, doc, baseline, expected=None):
        if expected is None:
            systems, _ = doc["systems"], None
            tp_map = {s: [t["id"] for t in doc["systems"][s]["touchpoints"]] for s in doc["systems"]}
            expected = minimal_expected(tp_map)
        return check_ids(doc, expected, baseline)

    def test_remove_touchpoint_id_fails_and_names_it(self):
        baseline = mini_doc(self.base_touchpoints)
        current = mini_doc({self.sid: ["tp.inventory"], "sys.o2c-agentic": ["tp.inventory"]})
        errors, info = self.run_check(current, baseline)
        self.assertEqual(info, [])
        self.assertEqual(len(errors), 1)
        self.assertIn("tp.f13", errors[0])
        self.assertIn("removed from baseline", errors[0])

    def test_rename_touchpoint_fails_as_removal(self):
        baseline = mini_doc(self.base_touchpoints)
        renamed = mini_doc({
            self.sid: ["tp.inventory", "tp.f13-renamed"],
            "sys.o2c-agentic": ["tp.inventory"],
        })
        expected = minimal_expected({
            self.sid: ["tp.inventory", "tp.f13-renamed"],
            "sys.o2c-agentic": ["tp.inventory"],
        })
        errors, info = self.run_check(renamed, baseline, expected)
        baseline_only = [e for e in errors if "baseline" in e]
        self.assertEqual(len(baseline_only), 1)
        self.assertIn("tp.f13", baseline_only[0])
        self.assertTrue(any("ids added since baseline" in line for line in info))

    def test_add_id_in_expected_passes_baseline_step(self):
        baseline = mini_doc(self.base_touchpoints)
        extra = mini_doc({
            self.sid: ["tp.inventory", "tp.f13", "tp.new-one"],
            "sys.o2c-agentic": ["tp.inventory"],
        })
        expected = minimal_expected({
            self.sid: ["tp.inventory", "tp.f13", "tp.new-one"],
            "sys.o2c-agentic": ["tp.inventory"],
        })
        errors, info = self.run_check(extra, baseline, expected)
        baseline_errors = [e for e in errors if "baseline" in e]
        self.assertEqual(baseline_errors, [])
        self.assertTrue(any("tp.new-one" in line for line in info))

    def test_add_id_not_in_expected_fails_expected_check(self):
        baseline = mini_doc(self.base_touchpoints)
        extra = mini_doc({
            self.sid: ["tp.inventory", "tp.f13", "tp.undeclared"],
            "sys.o2c-agentic": ["tp.inventory"],
        })
        errors, info = self.run_check(
            extra, baseline, expected=minimal_expected(self.base_touchpoints)
        )
        self.assertTrue(any("pqc-tier-expected.json" in e for e in errors))
        baseline_errors = [e for e in errors if "baseline" in e]
        self.assertEqual(baseline_errors, [])

    def test_remove_system_id_fails_and_names_it(self):
        baseline = mini_doc(self.base_touchpoints)
        current = mini_doc({self.sid: ["tp.inventory", "tp.f13"]})
        errors, _info = self.run_check(current, baseline)
        self.assertTrue(any("sys.o2c-agentic" in e and "system id removed" in e for e in errors))

    def test_d1_branch_passes_baseline_against_develop(self):
        branch = "cursor/pqc-d1-health-store-data-0243"
        subprocess.run(
            ["git", "fetch", "origin", branch, "develop"],
            cwd=ROOT,
            check=True,
            capture_output=True,
        )
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp) / "wt"
            subprocess.run(
                ["git", "worktree", "add", "-B", "d1a-scratch", str(work), "HEAD"],
                cwd=ROOT,
                check=True,
                capture_output=True,
            )
            try:
                subprocess.run(
                    ["git", "merge", "--no-edit", "origin/" + branch],
                    cwd=work,
                    check=True,
                    capture_output=True,
                )
                proc = subprocess.run(
                    [
                        sys.executable,
                        str(ROOT / "build" / "generate_pqc_tiers.py"),
                        "--check",
                        "--baseline-rev",
                        "origin/develop",
                    ],
                    cwd=work,
                    capture_output=True,
                    text=True,
                )
                self.assertEqual(
                    proc.returncode,
                    0,
                    msg=proc.stdout + proc.stderr,
                )
            finally:
                subprocess.run(
                    ["git", "worktree", "remove", "--force", str(work)],
                    cwd=ROOT,
                    check=True,
                    capture_output=True,
                )
                subprocess.run(
                    ["git", "branch", "-D", "d1a-scratch"],
                    cwd=ROOT,
                    capture_output=True,
                )


if __name__ == "__main__":
    unittest.main()