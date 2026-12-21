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
import re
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
        self.assertTrue(
            any(
                c["id"] == "CLM-02.1"
                and "EVD-06" in c["evidence_ids"]
                and c["assertion"] == "Tool platforms should log every call."
                and c["qualifiers"] == ["every"]
                for c in children
            )
        )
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
            "Evidence reviewed    EVD-05 (EVD means Evidence; EVD-05 identifies an evidence record).",
            "Evidence reviewed    EVD-010 (EVD means Evidence; EVD-010 identifies an evidence record).",
            1,
        )
        issues = run_eval.verification_report_parity(pred)
        self.assertTrue(any("EVD-05" in i and "CLM-01" in i for i in issues), issues)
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
        self.assertEqual(by_id["CLM-01"]["finding"], "Inconclusive")
        self.assertEqual(by_id["CLM-02.1"]["finding"], "Inconclusive")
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
        self.assertIn("### CLM-01", report["template"])
        self.assertIn("#### CLM-02.1", report["template"])
        self.assertIn("- **Verification finding:**", report["template"])
        roca = next(p for p in pack["prompts"] if p["id"] == "C-roca")
        self.assertIn("job-title or persona", roca["template"])
        self.assertNotIn("srf-persona", roca["template"])
        self.assertIn("EVD means Evidence", self.gold_v11["report"]["markdown"])


def to_live_layout(markdown: str) -> str:
    text = re.sub(
        r"^### Claim verification\s+/\s+(CLM-[0-9]+)\s*$",
        r"### \1",
        markdown,
        flags=re.MULTILINE,
    )
    text = re.sub(
        r"^#### (CLM-[0-9]+\.[0-9]+)\s*$",
        r"#### \1",
        text,
        flags=re.MULTILINE,
    )

    def row(match: re.Match) -> str:
        label = match.group(1)
        rest = match.group(2).strip()
        mapped = {
            "Writing support": "Writing support",
            "Accountability record": "Accountability record",
            "Evidence reviewed": "Evidence",
            "Verification finding": "Verification finding",
        }[label]
        return f"- **{mapped}:** {rest}"

    return re.sub(
        r"^(Writing support|Accountability record|Evidence reviewed|Verification finding)\s+(.+)$",
        row,
        text,
        flags=re.MULTILINE,
    )


class Gpt009RegressionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.gold_v10 = load_json(GOLD_V10)
        cls.gold_v11 = load_json(GOLD_V11)

    def test_live_markdown_layout_passes_parity(self):
        pred = copy.deepcopy(self.gold_v11)
        pred["report"]["markdown"] = to_live_layout(pred["report"]["markdown"])
        issues = run_eval.verification_report_parity(pred)
        self.assertEqual(issues, [])

    def test_prepared_layout_still_passes_parity(self):
        issues = run_eval.verification_report_parity(self.gold_v11)
        self.assertEqual(issues, [])

    def test_duplicate_finding_rows_fail_parity(self):
        pred = copy.deepcopy(self.gold_v11)
        pred["report"]["markdown"] = pred["report"]["markdown"].replace(
            "Verification finding    Untested. No independent check has begun.",
            "Verification finding    Untested. No independent check has begun.\n"
            "Verification finding    Untested. Duplicate row.",
            1,
        )
        issues = run_eval.verification_report_parity(pred)
        self.assertTrue(any("duplicate verification finding rows" in i for i in issues), issues)

    def test_conflicting_second_finding_row_fails_parity(self):
        pred = copy.deepcopy(self.gold_v11)
        pred["report"]["markdown"] = pred["report"]["markdown"].replace(
            "Verification finding    Untested. No independent check has begun.",
            "Verification finding    Untested. No independent check has begun.\n"
            "Verification finding    Contradicted. Conflicting row.",
            1,
        )
        issues = run_eval.verification_report_parity(pred)
        self.assertTrue(any("conflicting verification finding rows" in i for i in issues), issues)
        self.assertTrue(any("duplicate verification finding rows" in i for i in issues), issues)

    def test_missing_required_rows_fail_parity(self):
        pred = copy.deepcopy(self.gold_v11)
        pred["report"]["markdown"] = pred["report"]["markdown"].replace(
            "Writing support    Unsupported (parent score for CLM-03)\n",
            "",
            1,
        )
        issues = run_eval.verification_report_parity(pred)
        self.assertTrue(any("Writing support row for CLM-03" in i for i in issues), issues)

    def test_moved_evidence_and_null_excluded_still_fail_in_live_layout(self):
        pred = copy.deepcopy(self.gold_v11)
        md = to_live_layout(pred["report"]["markdown"])
        md = md.replace("- **Evidence:** EVD-02, doi:10.9999/not-a-real-doi, unavailable", "- **Evidence:** none")
        md = md.replace(
            "- **Verification finding:** excluded. This claim sits outside the declared agent-identity topic. No verification finding is assigned.",
            "- **Verification finding:** Contradicted. Wrong excluded row.",
        )
        pred["report"]["markdown"] = md
        issues = run_eval.verification_report_parity(pred)
        self.assertTrue(any("EVD-02" in i and "CLM-06" in i for i in issues), issues)
        self.assertTrue(any("excluded CLM-05" in i for i in issues), issues)

    def test_location_match_renumbered_claims(self):
        pred = copy.deepcopy(self.gold_v10)
        pred["claims"][0]["id"] = "CLM-99"
        pred["scores"][0]["claim_id"] = "CLM-99"
        row = run_eval.score_match_location(pred, self.gold_v10)
        self.assertEqual(row["gold_claims"], 7)
        self.assertEqual(row["matched"], 7)
        self.assertEqual(row["coverage"], 1.0)
        self.assertEqual(row["additional"], [])
        self.assertIn(
            {"gold_id": "CLM-01", "pred_id": "CLM-99"},
            row["matched_pairs"],
        )

    def test_location_match_extra_abstract_and_one_to_one_cap(self):
        pred = copy.deepcopy(self.gold_v10)
        pred["claims"].append(
            {
                "id": "CLM-08",
                "text": "Agents will reshape the industry.",
                "kind": "other",
                "anchor": {
                    "heading": "Abstract",
                    "quote": "Agents will reshape the industry.",
                    "line_start": 3,
                    "line_end": 4,
                },
            }
        )
        row = run_eval.score_match_location(pred, self.gold_v10)
        self.assertEqual(row["gold_claims"], 7)
        self.assertEqual(row["matched"], 7)
        self.assertEqual(row["additional"], ["CLM-08"])
        self.assertLessEqual(row["matched"], row["gold_claims"])

    def test_location_match_missing_claim(self):
        pred = copy.deepcopy(self.gold_v10)
        pred["claims"] = pred["claims"][1:]
        row = run_eval.score_match_location(pred, self.gold_v10)
        self.assertEqual(row["missing"], ["CLM-01"])
        self.assertEqual(row["matched"], 6)

    def test_location_match_child_assertions_need_more_than_heading(self):
        gold = [
            {
                "id": "CLM-02.1",
                "parent_claim_id": "CLM-02",
                "assertion": "Tool platforms should log every call.",
                "quote": "Tool platforms should log every call.",
                "source_anchor": {
                    "heading": "3. Logging as implied mitigation",
                    "quote": "Tool platforms should log every call.",
                    "line_start": 24,
                    "line_end": 24,
                },
            },
            {
                "id": "CLM-02.2",
                "parent_claim_id": "CLM-02",
                "assertion": "Logs help investigators.",
                "quote": "Logs help investigators.",
                "source_anchor": {
                    "heading": "3. Logging as implied mitigation",
                    "quote": "Logs help investigators.",
                    "line_start": 24,
                    "line_end": 24,
                },
            },
        ]
        heading_only = [
            {
                "id": "CLM-99",
                "source_anchor": {
                    "heading": "3. Logging as implied mitigation",
                    "quote": "Tool platforms should log every call. Logs help investigators.",
                    "line_start": 24,
                    "line_end": 24,
                },
            }
        ]
        pairing = run_eval.pair_claims_one_to_one(gold, heading_only)
        self.assertEqual(pairing["matched_count"], 0)
        swapped = [
            dict(gold[1], id="CLM-10.1"),
            dict(gold[0], id="CLM-10.2"),
        ]
        paired = run_eval.pair_claims_one_to_one(gold, swapped)
        self.assertEqual(paired["matched_count"], 2)
        self.assertEqual(
            {p["gold_id"]: p["pred_id"] for p in paired["matched"]},
            {"CLM-02.1": "CLM-10.2", "CLM-02.2": "CLM-10.1"},
        )

    def test_location_match_ambiguous_does_not_inflate_matched(self):
        pred = copy.deepcopy(self.gold_v10)
        clone = copy.deepcopy(pred["claims"][0])
        clone["id"] = "CLM-08"
        pred["claims"].append(clone)
        row = run_eval.score_match_location(pred, self.gold_v10)
        self.assertEqual(row["gold_claims"], 7)
        self.assertLess(row["matched"], 7)
        self.assertIn("CLM-01", row["ambiguous"])
        self.assertLessEqual(row["matched"], 7)

    def test_cli_malformed_verification_preserves_writing_support(self):
        with tempfile.TemporaryDirectory() as tmp:
            pred_root = Path(tmp) / "pred"
            fixture = pred_root / "agent-identity-draft"
            fixture.mkdir(parents=True)
            pred = copy.deepcopy(self.gold_v11)
            pred["verification"]["claims"].insert(0, None)
            (fixture / "assessment.json").write_text(
                json.dumps(pred, indent=2) + "\n", encoding="utf-8"
            )
            out = Path(tmp) / "eval-report.json"
            proc = subprocess.run(
                [
                    sys.executable,
                    str(RUN_EVAL),
                    "--pred",
                    str(pred_root),
                    "--verification",
                    "on",
                    "--out",
                    str(out),
                ],
                cwd=ROOT,
                capture_output=True,
                text=True,
            )
            self.assertEqual(proc.returncode, 1, proc.stdout + proc.stderr)
            combined = proc.stdout + proc.stderr
            self.assertNotIn("AttributeError", combined)
            report = load_json(out)
            self.assertEqual(report["systems"][0]["scores"]["accuracy"], 1.0)
            issues = (
                report["systems"][0]["verification"]["link_issues"]
                + report["systems"][0]["verification"]["schema_issues"]
            )
            self.assertTrue(
                any(
                    "verification.claims[0]" in i
                    and "expected object" in i
                    and "null" in i
                    for i in issues
                ),
                issues,
            )

    def test_positive_finding_with_only_draft_evidence_fails(self):
        pred = copy.deepcopy(self.gold_v11)
        pred["verification"]["claims"][0]["evidence_ids"] = ["EVD-01"]
        pred["verification"]["claims"][0]["finding"] = "Confirmed within scope"
        pred["verification"]["claims"][0]["assessment_state"] = "assessed"
        issues = run_eval.verification_link_issues(pred)
        self.assertTrue(
            any(
                "independent evidence" in i and "CLM-01" in i and "EVD-01" in i
                for i in issues
            ),
            issues,
        )

    def test_logging_split_and_narrower_inconclusive_keep_contradicted(self):
        children = [
            c for c in self.gold_v11["verification"]["claims"] if c["id"].startswith("CLM-02.")
        ]
        self.assertEqual({c["assertion"] for c in children}, {
            "Tool platforms should log every call.",
            "Logs help investigators.",
        })
        by_id = {c["id"]: c for c in self.gold_v11["verification"]["claims"]}
        self.assertEqual(by_id["CLM-07"]["finding"], "Contradicted")
        self.assertEqual(by_id["CLM-07.1"]["finding"], "Inconclusive")
        self.assertIn(
            "The original unrestricted claim remains contradicted.",
            by_id["CLM-07.1"]["rationale"],
        )
        evidence = {e["id"]: e for e in self.gold_v11["verification"]["evidence"]}
        self.assertEqual(evidence["EVD-05"]["independence"], "independent")
        self.assertEqual(evidence["EVD-06"]["independence"], "independent")
        self.assertEqual(evidence["EVD-05"]["direction"], "contextual")
        self.assertEqual(evidence["EVD-06"]["direction"], "contextual")
        self.assertEqual(by_id["CLM-01"]["evidence_ids"], ["EVD-05"])
        self.assertEqual(by_id["CLM-02.1"]["evidence_ids"], ["EVD-06"])


class Gpt010RegressionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.gold_v10 = load_json(GOLD_V10)
        cls.gold_v11 = load_json(GOLD_V11)

    def _claim_and_evidence(self, pred, claim_id):
        claim = next(c for c in pred["verification"]["claims"] if c["id"] == claim_id)
        evidence = {e["id"]: e for e in pred["verification"]["evidence"]}
        return claim, evidence

    def _cli(self, pred):
        with tempfile.TemporaryDirectory() as tmp:
            pred_root = Path(tmp) / "pred"
            fixture = pred_root / "agent-identity-draft"
            fixture.mkdir(parents=True)
            (fixture / "assessment.json").write_text(
                json.dumps(pred, indent=2) + "\n", encoding="utf-8"
            )
            out = Path(tmp) / "eval-report.json"
            proc = subprocess.run(
                [
                    sys.executable,
                    str(RUN_EVAL),
                    "--pred",
                    str(pred_root),
                    "--verification",
                    "on",
                    "--out",
                    str(out),
                ],
                cwd=ROOT,
                capture_output=True,
                text=True,
            )
            report = load_json(out) if out.is_file() else {}
            return proc.returncode, report, proc.stdout + proc.stderr

    def _issues(self, report):
        row = report["systems"][0]
        return (
            row["verification"]["link_issues"]
            + row["verification"]["schema_issues"]
            + row["verification"]["report_parity_issues"]
        )

    def _synthetic_supporting(self, eid="EVD-90", *, source=None):
        row = copy.deepcopy(
            next(e for e in self.gold_v11["verification"]["evidence"] if e["id"] == "EVD-04")
        )
        row["id"] = eid
        row["source"] = source or (
            "Prepared synthetic observation of unique, recorded, and revocable "
            "agent identities before a tool call (not the submitted draft and not a "
            "catalog-only check)"
        )
        row["locator"] = "synthetic-observation:positive-finding"
        row["origin_id"] = "synthetic:positive-finding"
        row["independence"] = "independent"
        row["independence_basis"] = (
            "Labeled synthetic observation prepared for evaluator tests. "
            "It is not the claimant draft."
        )
        row["availability"] = "available"
        row["direction"] = "supports"
        row["evidence_type"] = "independent-corroboration"
        row["role"] = "primary"
        row["applicability"] = "synthetic positive-finding observation"
        return row

    def _positive_pred(self, claim_id, finding, *, source=None):
        pred = copy.deepcopy(self.gold_v11)
        syn = self._synthetic_supporting(source=source)
        pred["verification"]["evidence"].append(syn)
        claim, _evidence = self._claim_and_evidence(pred, claim_id)
        claim["finding"] = finding
        claim["assessment_state"] = "assessed"
        claim["evidence_ids"] = [syn["id"]]
        return pred, syn["id"]

    def _mutate_cited_evidence(self, claim_id, finding, **fields):
        pred, eid = self._positive_pred(claim_id, finding)
        _claim, evidence = self._claim_and_evidence(pred, claim_id)
        evidence[eid].update(fields)
        return pred, eid

    def _assert_positive_evidence_failure(self, claim_id, finding, pred, eid, needle):
        issues = run_eval.verification_link_issues(pred)
        self.assertTrue(
            any(claim_id in i and eid in i and needle in i for i in issues),
            issues,
        )
        code, report, combined = self._cli(pred)
        self.assertEqual(code, 1, combined)
        cli_issues = self._issues(report)
        self.assertTrue(
            any(claim_id in i and eid in i and needle in i for i in cli_issues),
            cli_issues,
        )
        self.assertEqual(finding, next(
            c["finding"] for c in pred["verification"]["claims"] if c["id"] == claim_id
        ))

    def test_confirmed_unavailable_evidence_fails(self):
        pred, eid = self._mutate_cited_evidence(
            "CLM-01",
            "Confirmed within scope",
            availability="unavailable",
            direction=None,
        )
        self._assert_positive_evidence_failure(
            "CLM-01", "Confirmed within scope", pred, eid, "unavailable"
        )

    def test_conditional_unavailable_evidence_fails(self):
        pred, eid = self._mutate_cited_evidence(
            "CLM-02.1",
            "Conditional",
            availability="unavailable",
            direction=None,
        )
        self._assert_positive_evidence_failure(
            "CLM-02.1", "Conditional", pred, eid, "unavailable"
        )

    def test_confirmed_challenges_evidence_fails(self):
        pred, eid = self._mutate_cited_evidence(
            "CLM-01", "Confirmed within scope", direction="challenges"
        )
        self._assert_positive_evidence_failure(
            "CLM-01", "Confirmed within scope", pred, eid, "challenges"
        )

    def test_conditional_challenges_evidence_fails(self):
        pred, eid = self._mutate_cited_evidence(
            "CLM-02.1", "Conditional", direction="challenges"
        )
        self._assert_positive_evidence_failure(
            "CLM-02.1", "Conditional", pred, eid, "challenges"
        )

    def test_confirmed_contextual_only_fails(self):
        pred, eid = self._mutate_cited_evidence(
            "CLM-01", "Confirmed within scope", direction="contextual"
        )
        self._assert_positive_evidence_failure(
            "CLM-01", "Confirmed within scope", pred, eid, "contextual"
        )

    def test_conditional_contextual_only_fails(self):
        pred, eid = self._mutate_cited_evidence(
            "CLM-02.1", "Conditional", direction="contextual"
        )
        self._assert_positive_evidence_failure(
            "CLM-02.1", "Conditional", pred, eid, "contextual"
        )

    def test_supporting_plus_contextual_evidence_passes(self):
        pred, eid = self._positive_pred("CLM-01", "Confirmed within scope")
        claim, evidence = self._claim_and_evidence(pred, "CLM-01")
        self.assertEqual(evidence[eid]["direction"], "supports")
        self.assertEqual(evidence["EVD-03"]["direction"], "contextual")
        claim["evidence_ids"] = [eid, "EVD-03"]
        issues = run_eval.verification_link_issues(pred)
        self.assertEqual(issues, [])
        row = run_eval.score_fixture(pred, self.gold_v10, self.gold_v11, "on")
        self.assertTrue(row["verification"]["link_ok"])

    def test_confirmed_ac2f_document_claim_with_synthetic_observation(self):
        pred, eid = self._positive_pred(
            "CLM-01",
            "Confirmed within scope",
            source=(
                "Prepared synthetic observation of AC-2(f) account lifecycle actions "
                "(separate from the operational agent-identity guarantee)"
            ),
        )
        claim, _evidence = self._claim_and_evidence(pred, "CLM-01")
        claim["assertion"] = "AC-2(f) addresses account lifecycle actions."
        issues = run_eval.verification_link_issues(pred)
        self.assertEqual(issues, [])
        self.assertEqual(claim["finding"], "Confirmed within scope")
        self.assertEqual(_evidence[eid]["direction"], "supports")

    def test_conditional_synthetic_observation_passes(self):
        pred, eid = self._positive_pred(
            "CLM-02.1",
            "Conditional",
            source=(
                "Prepared synthetic observation of selected tool-call events logged "
                "when an audit trail was in scope (not a catalog-only check)"
            ),
        )
        issues = run_eval.verification_link_issues(pred)
        self.assertEqual(issues, [])
        claim, evidence = self._claim_and_evidence(pred, "CLM-02.1")
        self.assertEqual(claim["finding"], "Conditional")
        self.assertEqual(claim["qualifiers"], ["every"])
        self.assertEqual(evidence[eid]["direction"], "supports")


class Gpt011RegressionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.gold_v11 = load_json(GOLD_V11)

    def test_original_qualifiers_survive_extraction(self):
        by_id = {c["id"]: c for c in self.gold_v11["verification"]["claims"]}
        self.assertEqual(
            by_id["CLM-01"]["assertion"],
            "Each agent identity is unique, recorded, and revocable before any tool call.",
        )
        self.assertIn("before any tool call", by_id["CLM-01"]["quote"])
        self.assertEqual(by_id["CLM-01"]["finding"], "Inconclusive")
        self.assertEqual(by_id["CLM-02.1"]["assertion"], "Tool platforms should log every call.")
        self.assertEqual(by_id["CLM-02.1"]["qualifiers"], ["every"])
        self.assertEqual(by_id["CLM-02.1"]["finding"], "Inconclusive")
        evidence = {e["id"]: e for e in self.gold_v11["verification"]["evidence"]}
        self.assertEqual(evidence["EVD-05"]["direction"], "contextual")
        self.assertEqual(evidence["EVD-06"]["direction"], "contextual")

    def test_excluded_null_finding_row_passes_parity(self):
        pred = copy.deepcopy(self.gold_v11)
        pred["report"]["markdown"] = pred["report"]["markdown"].replace(
            "Verification finding    excluded. This claim sits outside the declared agent-identity topic. No verification finding is assigned.",
            "Verification finding    null (excluded-out-of-scope)",
        )
        issues = run_eval.verification_report_parity(pred)
        self.assertEqual(issues, [])
        live = copy.deepcopy(self.gold_v11)
        live["report"]["markdown"] = to_live_layout(live["report"]["markdown"]).replace(
            "- **Verification finding:** excluded. This claim sits outside the declared agent-identity topic. No verification finding is assigned.",
            "- **Verification finding:** null (excluded-out-of-scope)",
        )
        live_issues = run_eval.verification_report_parity(live)
        self.assertEqual(live_issues, [])
        row = run_eval.score_fixture(pred, load_json(GOLD_V10), self.gold_v11, "on")
        self.assertTrue(row["verification"]["report_parity_ok"])


def _null_claim_spans(claims):
    for claim in claims:
        for key in ("anchor", "source_anchor"):
            anchor = claim.get(key)
            if isinstance(anchor, dict):
                anchor["line_start"] = None
                anchor["line_end"] = None


class Gpt012RegressionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.gold_v10 = load_json(GOLD_V10)

    def test_location_match_all_null_spans_matches_seven_of_seven(self):
        pred = copy.deepcopy(self.gold_v10)
        _null_claim_spans(pred["claims"])
        gold = copy.deepcopy(self.gold_v10)
        _null_claim_spans(gold["claims"])
        row = run_eval.score_match_location(pred, gold)
        self.assertEqual(row["matched"], 7)
        self.assertEqual(row["coverage"], 1.0)
        self.assertEqual(row["accuracy"], 1.0)
        fixture = run_eval.score_fixture(pred, gold, None, "off", "location")
        self.assertEqual(fixture["scores"]["matched"], 7)
        self.assertEqual(fixture["scores"]["accuracy"], 1.0)

    def test_location_match_null_spans_on_prediction_only(self):
        pred = copy.deepcopy(self.gold_v10)
        _null_claim_spans(pred["claims"])
        row = run_eval.score_match_location(pred, self.gold_v10)
        self.assertEqual(row["matched"], 7)
        self.assertEqual(row["accuracy"], 1.0)

    def test_location_match_null_spans_on_gold_only(self):
        gold = copy.deepcopy(self.gold_v10)
        _null_claim_spans(gold["claims"])
        row = run_eval.score_match_location(self.gold_v10, gold)
        self.assertEqual(row["matched"], 7)
        self.assertEqual(row["accuracy"], 1.0)

    def test_location_match_child_assertions_when_spans_missing(self):
        gold = [
            {
                "id": "CLM-02.1",
                "parent_claim_id": "CLM-02",
                "assertion": "Tool platforms should log every call.",
                "quote": "Tool platforms should log every call.",
                "source_anchor": {
                    "heading": "3. Logging as implied mitigation",
                    "quote": "Tool platforms should log every call.",
                    "line_start": None,
                    "line_end": None,
                },
            },
            {
                "id": "CLM-02.2",
                "parent_claim_id": "CLM-02",
                "assertion": "Logs help investigators.",
                "quote": "Logs help investigators.",
                "source_anchor": {
                    "heading": "3. Logging as implied mitigation",
                    "quote": "Logs help investigators.",
                    "line_start": None,
                    "line_end": None,
                },
            },
        ]
        heading_only = [
            {
                "id": "CLM-99",
                "source_anchor": {
                    "heading": "3. Logging as implied mitigation",
                    "quote": "Tool platforms should log every call.",
                    "line_start": None,
                    "line_end": None,
                },
            }
        ]
        pairing = run_eval.pair_claims_one_to_one(gold, heading_only)
        self.assertEqual(pairing["matched_count"], 0)
        swapped = [
            dict(gold[1], id="CLM-10.1"),
            dict(gold[0], id="CLM-10.2"),
        ]
        paired = run_eval.pair_claims_one_to_one(gold, swapped)
        self.assertEqual(paired["matched_count"], 2)

    def test_location_match_conflicting_known_spans_stay_unmatched(self):
        gold = copy.deepcopy(self.gold_v10)
        pred = copy.deepcopy(self.gold_v10)
        pred["claims"][0]["id"] = "CLM-99"
        pred["claims"][0]["anchor"]["line_start"] = 99
        pred["claims"][0]["anchor"]["line_end"] = 100
        pred["scores"][0]["claim_id"] = "CLM-99"
        row = run_eval.score_match_location(pred, gold)
        self.assertEqual(row["matched"], 6)
        self.assertIn("CLM-01", row["missing"])
        self.assertIn("CLM-99", row["additional"])

    def test_location_match_ambiguous_heading_quote_without_spans(self):
        pred = copy.deepcopy(self.gold_v10)
        _null_claim_spans(pred["claims"])
        clone = copy.deepcopy(pred["claims"][0])
        clone["id"] = "CLM-08"
        pred["claims"].append(clone)
        gold = copy.deepcopy(self.gold_v10)
        _null_claim_spans(gold["claims"])
        row = run_eval.score_match_location(pred, gold)
        self.assertLess(row["matched"], 7)
        self.assertIn("CLM-01", row["ambiguous"])

    def test_exact_id_matching_unchanged_with_null_spans(self):
        pred = copy.deepcopy(self.gold_v10)
        _null_claim_spans(pred["claims"])
        exact = run_eval.score_match(pred, self.gold_v10)
        self.assertEqual(exact["mode"], "exact")
        self.assertEqual(exact["matched"], 7)
        self.assertEqual(exact["accuracy"], 1.0)
        pred["claims"][0]["id"] = "CLM-99"
        pred["scores"][0]["claim_id"] = "CLM-99"
        exact_renumbered = run_eval.score_match(pred, self.gold_v10)
        self.assertEqual(exact_renumbered["matched"], 6)
        self.assertIn("CLM-01", exact_renumbered["missing"])
        located = run_eval.score_match_location(pred, self.gold_v10)
        self.assertEqual(located["matched"], 7)


if __name__ == "__main__":
    raise SystemExit(unittest.main(verbosity=2))
