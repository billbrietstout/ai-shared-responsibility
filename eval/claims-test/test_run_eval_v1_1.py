#!/usr/bin/env python3
"""OWNER-007: version 1.1 scoring, schema, and report parity tests.

Covers verification off (legacy export equals version 1.0 gold) and
verification on (Draft 2020-12 schema plus claim, finding, and evidence
parity with the report). These tests use PREPARED fixture examples. They
do not call a live model.
"""
from __future__ import annotations

import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from jsonschema import Draft202012Validator

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
RUN_EVAL = HERE / "run_eval.py"
SCHEMA_V11 = HERE / "schema-v1.1.json"
GOLD_V10 = HERE / "gold" / "agent-identity-draft" / "expected.json"
GOLD_V11 = HERE / "gold" / "agent-identity-draft" / "expected-v1.1.json"
BUILD_PACK = ROOT / "assess" / "claims-test" / "build_pack.py"
BUILD_V11 = HERE / "build_expected_v1_1.py"

sys.path.insert(0, str(HERE))
import run_eval  # noqa: E402


def load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def scan_dashes(paths: list[Path]) -> list[str]:
    hits = []
    for path in paths:
        text = path.read_text(encoding="utf-8")
        if "\u2014" in text or "\u2013" in text:
            hits.append(str(path.relative_to(ROOT)))
    return hits


class RunEvalV11Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.gold_v10 = load_json(GOLD_V10)
        cls.gold_v11 = load_json(GOLD_V11)
        cls.schema_v11 = load_json(SCHEMA_V11)
        Draft202012Validator.check_schema(cls.schema_v11)
        cls.v11 = Draft202012Validator(cls.schema_v11)

    def test_v10_gold_files_untouched_by_this_suite(self):
        proc = subprocess.run(
            [
                "git",
                "diff",
                "--exit-code",
                "--",
                "eval/claims-test/schema.json",
                "eval/claims-test/gold/agent-identity-draft/expected.json",
            ],
            cwd=ROOT,
            capture_output=True,
            text=True,
        )
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)

    def test_prepared_v11_export_passes_draft_2020_12(self):
        errors = list(self.v11.iter_errors(self.gold_v11))
        self.assertFalse(errors, "; ".join(e.message for e in errors[:8]))

    def test_writing_support_scores_unchanged_when_verification_on(self):
        self.assertEqual(self.gold_v11["scores"], self.gold_v10["scores"])
        self.assertEqual(self.gold_v11["claims"], self.gold_v10["claims"])
        self.assertEqual(self.gold_v11["roca"], self.gold_v10["roca"])

    def test_verification_off_gold_echo_matches_v10_and_historical_summary(self):
        echo_dir = HERE / "runs" / "gold-echo"
        write = subprocess.run(
            [sys.executable, str(RUN_EVAL), "--write-gold-echo", "--verification", "off"],
            cwd=ROOT,
            capture_output=True,
            text=True,
        )
        self.assertEqual(write.returncode, 0, write.stdout + write.stderr)
        echo = load_json(echo_dir / "agent-identity-draft" / "assessment.json")
        self.assertEqual(echo, self.gold_v10)
        self.assertNotIn("verification", echo)
        self.assertNotIn("schema_version", echo.get("chain_meta") or {})
        self.assertNotIn("verification_enabled", echo.get("chain_meta") or {})
        report = load_json(echo_dir / "eval-report.json")
        self.assertEqual(
            set(report["summary"]),
            {
                "fixtures",
                "score_accuracy_mean",
                "schema_fail",
                "roca_fail",
                "suggestion_fail",
            },
        )
        self.assertEqual(report["summary"]["score_accuracy_mean"], 1.0)
        self.assertEqual(report["summary"]["schema_fail"], 0)
        self.assertNotIn("verification_fail", report["summary"])
        self.assertFalse(report["systems"][0]["verification"]["enabled"])

    def test_verification_on_echo_scores_findings_separately(self):
        echo_dir = HERE / "runs" / "v11-echo"
        write = subprocess.run(
            [sys.executable, str(RUN_EVAL), "--write-v11-echo", "--verification", "on"],
            cwd=ROOT,
            capture_output=True,
            text=True,
        )
        self.assertEqual(write.returncode, 0, write.stdout + write.stderr)
        echo = load_json(echo_dir / "agent-identity-draft" / "assessment.json")
        self.assertEqual(echo, self.gold_v11)
        report = load_json(echo_dir / "eval-report.json")
        self.assertEqual(report["summary"]["score_accuracy_mean"], 1.0)
        self.assertEqual(report["summary"]["verification_accuracy_mean"], 1.0)
        self.assertEqual(report["summary"]["verification_fail"], 0)
        self.assertTrue(report["systems"][0]["verification"]["schema_ok"])
        self.assertTrue(report["systems"][0]["verification"]["report_parity_ok"])
        self.assertTrue(report["systems"][0]["verification"]["link_ok"])

    def test_finding_mismatch_does_not_change_writing_support_accuracy(self):
        pred = copy.deepcopy(self.gold_v11)
        pred["verification"]["claims"][0]["finding"] = "Contradicted"
        pred["verification"]["claims"][0]["assessment_state"] = "assessed"
        row = run_eval.score_fixture(pred, self.gold_v10, self.gold_v11, "on")
        self.assertEqual(row["scores"]["accuracy"], 1.0)
        self.assertLess(row["verification"]["findings"]["accuracy"], 1.0)
        self.assertEqual(
            row["verification"]["findings"]["mismatched"][0]["claim_id"],
            "CLM-01",
        )

    def test_report_parity_fails_when_evidence_id_dropped_from_markdown(self):
        pred = copy.deepcopy(self.gold_v11)
        pred["report"]["markdown"] = pred["report"]["markdown"].replace("EVD-02", "MISSING")
        issues = run_eval.verification_report_parity(pred)
        self.assertTrue(any("EVD-02" in i for i in issues), issues)

    def test_child_claim_alignment_and_parent_score_preserved(self):
        children = [
            c for c in self.gold_v11["verification"]["claims"] if c["id"].startswith("CLM-02.")
        ]
        self.assertEqual({c["id"] for c in children}, {"CLM-02.1", "CLM-02.2"})
        self.assertTrue(all(c["parent_claim_id"] == "CLM-02" for c in children))
        writing = {s["claim_id"]: s["score"] for s in self.gold_v11["scores"]}
        self.assertEqual(writing["CLM-02"], "Partial")
        self.assertEqual(writing["CLM-02"], self.gold_v10["scores"][1]["score"])
        self.assertTrue(any(c["id"] == "CLM-02.1" and "EVD-03" in c["evidence_ids"] for c in children))
        self.assertTrue(any(c["id"] == "CLM-02.2" and c["evidence_ids"] == [] for c in children))
        md = self.gold_v11["report"]["markdown"]
        child_one = md.split("#### CLM-02.1", 1)[1].split("#### CLM-02.2", 1)[0]
        child_two = md.split("#### CLM-02.2", 1)[1].split("#### Exceptions considered", 1)[0]
        self.assertIn("Writing support", child_one)
        self.assertIn("Accountability record", child_one)
        self.assertIn("parent score for CLM-02", child_one)
        self.assertIn("Writing support", child_two)
        self.assertIn("Accountability record", child_two)

    def test_excluded_claim_has_null_finding(self):
        row = next(c for c in self.gold_v11["verification"]["claims"] if c["id"] == "CLM-05")
        self.assertEqual(row["assessment_state"], "excluded-out-of-scope")
        self.assertIsNone(row["finding"])

    def test_unavailable_citation_is_inconclusive(self):
        row = next(c for c in self.gold_v11["verification"]["claims"] if c["id"] == "CLM-06")
        self.assertEqual(row["finding"], "Inconclusive")
        evd = next(e for e in self.gold_v11["verification"]["evidence"] if e["id"] == "EVD-02")
        self.assertEqual(evd["availability"], "unavailable")
        self.assertIsNone(evd["direction"])

    def test_no_em_or_en_dashes_in_v11_authoring_files(self):
        paths = [
            BUILD_PACK,
            BUILD_V11,
            RUN_EVAL,
            HERE / "test_run_eval_v1_1.py",
            HERE / "README.md",
            GOLD_V11,
            ROOT / "assess" / "claims-test" / "prompts.json",
            ROOT / "assess" / "claims-test" / "build_page.py",
            ROOT / "assess" / "claims-test" / "index.html",
        ]
        hits = scan_dashes(paths)
        self.assertFalse(hits, "em dash or en dash found in " + ", ".join(hits))

    def test_legacy_compare_helper_on_temp_copy(self):
        with tempfile.TemporaryDirectory() as tmp:
            dest = Path(tmp) / "off"
            run_eval.write_gold_echo(HERE / "gold", dest)
            pred = load_json(dest / "agent-identity-draft" / "assessment.json")
            self.assertEqual(pred, self.gold_v10)


def _swap_finding_rows(markdown: str, first_id: str, second_id: str) -> str:
    def finding_line(block: str) -> str:
        for line in block.splitlines():
            if line.startswith("Verification finding"):
                return line
        raise AssertionError("missing finding row")

    blocks, _ = run_eval._parse_claim_blocks(
        run_eval._claim_verification_section(markdown)
    )
    a = finding_line(blocks[first_id])
    b = finding_line(blocks[second_id])
    return markdown.replace(a, "@@TMP_FINDING@@", 1).replace(b, a, 1).replace("@@TMP_FINDING@@", b, 1)


class Gpt008RegressionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.gold_v10 = load_json(GOLD_V10)
        cls.gold_v11 = load_json(GOLD_V11)

    def test_swapped_findings_between_claim_blocks_fail_parity(self):
        pred = copy.deepcopy(self.gold_v11)
        pred["report"]["markdown"] = _swap_finding_rows(
            pred["report"]["markdown"], "CLM-01", "CLM-03"
        )
        issues = run_eval.verification_report_parity(pred)
        self.assertTrue(any("CLM-01" in i and "does not match" in i for i in issues), issues)
        self.assertTrue(any("CLM-03" in i and "does not match" in i for i in issues), issues)

    def test_evidence_moved_to_another_claim_fails_parity(self):
        pred = copy.deepcopy(self.gold_v11)
        md = pred["report"]["markdown"]
        md = md.replace(
            "Evidence reviewed    EVD-02, doi:10.9999/not-a-real-doi, unavailable",
            "Evidence reviewed    none",
            1,
        )
        md = md.replace(
            "Evidence reviewed    none\nVerification finding    Untested. No independent check has begun.",
            "Evidence reviewed    EVD-02\nVerification finding    Untested. No independent check has begun.",
            1,
        )
        pred["report"]["markdown"] = md
        issues = run_eval.verification_report_parity(pred)
        self.assertTrue(any("EVD-02" in i and "CLM-06" in i for i in issues), issues)
        self.assertTrue(any("EVD-02" in i and "CLM-03" in i for i in issues), issues)

    def test_evidence_moved_to_footnote_does_not_satisfy_claim_block(self):
        pred = copy.deepcopy(self.gold_v11)
        md = pred["report"]["markdown"]
        md = md.replace(
            "Evidence reviewed    EVD-02, doi:10.9999/not-a-real-doi, unavailable",
            "Evidence reviewed    none",
            1,
        )
        md = md + "\n\nFootnote: EVD-02 remains cited only here.\n"
        pred["report"]["markdown"] = md
        issues = run_eval.verification_report_parity(pred)
        self.assertTrue(any("EVD-02" in i and "CLM-06" in i for i in issues), issues)

    def test_longer_evidence_id_does_not_match_shorter_id(self):
        pred = copy.deepcopy(self.gold_v11)
        pred["report"]["markdown"] = pred["report"]["markdown"].replace(
            "Evidence reviewed    EVD-01, fixture draft Section 2.",
            "Evidence reviewed    EVD-010, fixture draft Section 2.",
            1,
        )
        issues = run_eval.verification_report_parity(pred)
        self.assertTrue(any("EVD-01" in i and "CLM-01" in i for i in issues), issues)
        self.assertTrue(any("EVD-010" in i and "CLM-01" in i for i in issues), issues)

    def test_missing_and_extra_claim_blocks_fail_parity(self):
        pred = copy.deepcopy(self.gold_v11)
        md = pred["report"]["markdown"]
        start = md.index("### Claim verification   /   CLM-05")
        end = md.index("### Claim verification   /   CLM-06")
        md = md[:start] + md[end:]
        md = md.replace(
            "## Foundations",
            "### Claim verification   /   CLM-99\n\nVerification finding    Untested.\n\n## Foundations",
            1,
        )
        pred["report"]["markdown"] = md
        issues = run_eval.verification_report_parity(pred)
        self.assertTrue(any("missing verification claim block CLM-05" in i for i in issues), issues)
        self.assertTrue(any("extra verification claim block CLM-99" in i for i in issues), issues)

    def test_repeated_claim_heading_fails_parity(self):
        pred = copy.deepcopy(self.gold_v11)
        pred["report"]["markdown"] = pred["report"]["markdown"].replace(
            "### Claim verification   /   CLM-03",
            "### Claim verification   /   CLM-01",
            1,
        )
        issues = run_eval.verification_report_parity(pred)
        self.assertTrue(any("repeats claim block CLM-01" in i for i in issues), issues)

    def test_null_excluded_finding_is_checked_in_block(self):
        pred = copy.deepcopy(self.gold_v11)
        pred["report"]["markdown"] = pred["report"]["markdown"].replace(
            "Verification finding    excluded. This claim sits outside the declared agent-identity topic. No verification finding is assigned.",
            "Verification finding    Contradicted. This claim sits outside the declared agent-identity topic.",
            1,
        )
        issues = run_eval.verification_report_parity(pred)
        self.assertTrue(any("excluded CLM-05" in i for i in issues), issues)

    def test_duplicate_claim_ids_rejected_before_sets(self):
        pred = copy.deepcopy(self.gold_v11)
        pred["verification"]["claims"].append(
            copy.deepcopy(pred["verification"]["claims"][0])
        )
        issues = run_eval.verification_link_issues(pred)
        self.assertTrue(any("duplicate verification claim id" in i for i in issues), issues)

    def test_duplicate_evidence_ids_rejected_before_sets(self):
        pred = copy.deepcopy(self.gold_v11)
        pred["verification"]["evidence"].append(
            copy.deepcopy(pred["verification"]["evidence"][0])
        )
        issues = run_eval.verification_link_issues(pred)
        self.assertTrue(any("duplicate verification evidence id" in i for i in issues), issues)

    def test_null_claim_row_is_validation_failure_not_attribute_error(self):
        pred = copy.deepcopy(self.gold_v11)
        pred["verification"]["claims"].insert(0, None)
        issues = run_eval.verification_link_issues(pred)
        self.assertTrue(any("not an object" in i for i in issues), issues)
        other = copy.deepcopy(self.gold_v10)
        other["claims"] = [None, other["claims"][0]]
        row = run_eval.score_fixture(other, self.gold_v10, None, "off")
        self.assertFalse(row["schema_ok"])
        self.assertTrue(any("not an object" in i for i in row["schema_issues"]), row["schema_issues"])
        self.assertEqual(row["scores"]["accuracy"], 1.0)

    def test_enabled_export_with_verification_off_fails(self):
        row = run_eval.score_fixture(self.gold_v11, self.gold_v10, self.gold_v11, "off")
        self.assertTrue(row["verification"]["inconsistent_payload"])
        self.assertFalse(row["verification"]["schema_ok"])
        self.assertTrue(
            any("verification off" in i for i in row["verification"]["schema_issues"])
        )

    def test_flag_false_with_verification_object_fails_auto(self):
        pred = copy.deepcopy(self.gold_v11)
        pred["chain_meta"]["verification_enabled"] = False
        row = run_eval.score_fixture(pred, self.gold_v10, self.gold_v11, "auto")
        self.assertTrue(row["verification"]["inconsistent_payload"])
        self.assertTrue(
            any("verification object is present" in i for i in row["verification"]["schema_issues"])
        )

    def test_disabled_path_proves_legacy_against_v10_reference(self):
        row = run_eval.score_fixture(self.gold_v10, self.gold_v10, None, "off")
        self.assertTrue(row["verification"]["scoring_skipped"])
        self.assertTrue(row["verification"]["legacy_valid"])
        self.assertTrue(row["verification"]["matches_v10_reference"])
        self.assertFalse(row["verification"]["inconsistent_payload"])
        self.assertEqual(row["verification"]["legacy_issues"], [])
        self.assertIsNone(row["verification"]["findings"]["accuracy"])

    def test_skipping_is_not_the_same_as_proving_legacy(self):
        skipped = run_eval.skipped_verification()
        proved = run_eval.score_fixture(self.gold_v10, self.gold_v10, None, "off")["verification"]
        self.assertIsNone(skipped["legacy_valid"])
        self.assertTrue(proved["legacy_valid"])
        self.assertTrue(proved["matches_v10_reference"])

    def test_prepared_findings_cover_conditional_confirmed_contradicted_and_paired_inconclusive(self):
        by_id = {c["id"]: c for c in self.gold_v11["verification"]["claims"]}
        self.assertEqual(by_id["CLM-01"]["finding"], "Confirmed within scope")
        self.assertEqual(by_id["CLM-02.1"]["finding"], "Conditional")
        self.assertEqual(by_id["CLM-07"]["finding"], "Contradicted")
        self.assertEqual(by_id["CLM-07.1"]["finding"], "Inconclusive")
        self.assertEqual(by_id["CLM-07.1"]["parent_claim_id"], "CLM-07")
        self.assertIn(
            "The original unrestricted claim remains contradicted.",
            by_id["CLM-07.1"]["rationale"],
        )
        md = self.gold_v11["report"]["markdown"]
        child = md.split("#### CLM-07.1", 1)[1]
        self.assertIn("The original unrestricted claim remains contradicted.", child)
        self.assertIn(
            "Writing support describes the draft and Accountability record shows who owns the control. Neither proves that the control works.",
            md,
        )
        self.assertIn(
            "These questions show claims that need more evidence. They do not prove that a control failed. You can run Claims Test with verification using the quote and location below.",
            md,
        )
        self.assertNotIn("\u00a7", md)

    def test_c_score_optional_route_is_c_verify(self):
        pack = load_json(ROOT / "assess" / "claims-test" / "prompts.json")
        score = next(c for c in pack["chain"] if c["id"] == "C-score")
        self.assertEqual(score["next"], "C-qa")
        self.assertEqual(score["optional_next"], "C-verify")
        self.assertEqual(pack["schema_url"], "/eval/claims-test/schema.json")
        self.assertEqual(pack["schema_url_v1_1"], "/eval/claims-test/schema-v1.1.json")
        export = next(p for p in pack["prompts"] if p["id"] == "C-export-json")
        self.assertIn("/eval/claims-test/schema.json", export["template"])
        self.assertIn("/eval/claims-test/schema-v1.1.json", export["template"])
        self.assertIn("Select the schema by mode", export["template"])
        verify = next(p for p in pack["prompts"] if p["id"] == "C-verify")
        self.assertIn("Evidence (EVD)", verify["template"])
        self.assertIn(
            "The original unrestricted claim remains contradicted.",
            verify["template"],
        )
        report = next(p for p in pack["prompts"] if p["id"] == "C-report")
        self.assertIn(
            "Accountability record shows who owns the control. Neither proves that the control works.",
            report["template"],
        )
        self.assertIn(
            "These questions show claims that need more evidence. They do not prove that a control failed. You can run Claims Test with verification using the quote and location below.",
            report["template"],
        )


if __name__ == "__main__":
    raise SystemExit(unittest.main(verbosity=2))
