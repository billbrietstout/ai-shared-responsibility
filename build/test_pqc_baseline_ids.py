#!/usr/bin/env python3
"""Mutation-style tests for check_ids baseline comparison."""
from __future__ import annotations

import subprocess
import sys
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

    def test_added_id_is_reported_against_fixed_baseline(self):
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

    def test_already_present_id_is_not_reported_as_added(self):
        baseline = mini_doc(self.base_touchpoints)
        current = mini_doc(self.base_touchpoints)
        errors, info = self.run_check(current, baseline)
        self.assertEqual(errors, [])
        self.assertEqual(info, [])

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

    def test_missing_required_baseline_fails_in_generator(self):
        generator = ROOT / "build" / "generate_pqc_tiers.py"
        proc = subprocess.run(
            [
                sys.executable,
                str(generator),
                "--check",
                "--baseline-rev",
                "refs/s88-test/missing-baseline",
            ],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        combined = proc.stdout + proc.stderr
        self.assertNotEqual(proc.returncode, 0, combined)
        self.assertIn("baseline revision not available", combined)


if __name__ == "__main__":
    unittest.main()
