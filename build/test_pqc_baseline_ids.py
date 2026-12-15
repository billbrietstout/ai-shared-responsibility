#!/usr/bin/env python3
"""Mutation-style tests for check_ids baseline comparison."""
from __future__ import annotations

import subprocess
import sys
import tempfile
import unittest
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from generate_pqc_tiers import check_ids

ROOT = Path(__file__).resolve().parent.parent
D1_BRANCH = "cursor/pqc-d1-health-store-data-0243"
D1_TOUCHPOINT_ID = "tp.health-plan-records"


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


def ref_exists(ref: str) -> bool:
    return (
        subprocess.run(
            ["git", "rev-parse", "--verify", ref],
            cwd=ROOT,
            capture_output=True,
        ).returncode
        == 0
    )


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
        develop_ref = "origin/develop"
        if not ref_exists(develop_ref):
            self.skipTest(develop_ref + " is not available locally")

        d1_remote = "origin/" + D1_BRANCH
        tmp_d1_ref = "refs/tmp/d1a-test-" + uuid.uuid4().hex
        if ref_exists(d1_remote):
            merge_ref = d1_remote
        else:
            fetch = subprocess.run(
                ["git", "fetch", "origin", D1_BRANCH + ":" + tmp_d1_ref],
                cwd=ROOT,
                capture_output=True,
                text=True,
            )
            if fetch.returncode != 0:
                self.skipTest(
                    D1_BRANCH + " is not available (no local ref and fetch failed)"
                )
            merge_ref = tmp_d1_ref

        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp) / "wt"
            subprocess.run(
                ["git", "worktree", "add", "--detach", str(work), "HEAD"],
                cwd=ROOT,
                check=True,
                capture_output=True,
            )
            try:
                subprocess.run(
                    [
                        "git",
                        "-c",
                        "user.name=test",
                        "-c",
                        "user.email=test@example.invalid",
                        "merge",
                        "--no-edit",
                        merge_ref,
                    ],
                    cwd=work,
                    check=True,
                    capture_output=True,
                )
                generator = work / "build" / "generate_pqc_tiers.py"
                proc = subprocess.run(
                    [
                        sys.executable,
                        str(generator),
                        "--check",
                        "--baseline-rev",
                        develop_ref,
                    ],
                    cwd=work,
                    capture_output=True,
                    text=True,
                )
                combined = proc.stdout + proc.stderr
                self.assertEqual(proc.returncode, 0, msg=combined)
                self.assertIn("ids added since baseline", proc.stdout)
                self.assertIn(D1_TOUCHPOINT_ID, proc.stdout)
                self.assertIn("ok", proc.stdout)
            finally:
                subprocess.run(
                    ["git", "worktree", "remove", "--force", str(work)],
                    cwd=ROOT,
                    check=True,
                    capture_output=True,
                )
                if merge_ref == tmp_d1_ref:
                    subprocess.run(
                        ["git", "update-ref", "-d", tmp_d1_ref],
                        cwd=ROOT,
                        capture_output=True,
                    )


if __name__ == "__main__":
    unittest.main()
