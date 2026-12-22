#!/usr/bin/env python3
"""OWNER-007 / GPT-004: Claims Test schema v1.1 compatibility tests.

Runs strict JSON Schema Draft 2020-12 validation alongside
eval/claims-test/run_eval.py. Does not modify schema.json or
gold/agent-identity-draft/expected.json.
"""
from __future__ import annotations

import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

from jsonschema import Draft202012Validator
from jsonschema.exceptions import SchemaError

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SCHEMA_V10 = HERE / "schema.json"
SCHEMA_V11 = HERE / "schema-v1.1.json"
GOLD_EXPECTED = HERE / "gold" / "agent-identity-draft" / "expected.json"
RUN_EVAL = HERE / "run_eval.py"
SOURCE_KIND_SPEC = ROOT / "schemas" / "source-kind.json"
ASSESS_CLAIMS = ROOT / "assess" / "claims-test"
CANONICAL_SOURCE_KINDS = [
    "law-regulation",
    "standard",
    "framework-guidance",
    "paper",
    "talk",
    "secondary-web-summary",
]
UNMATCHED_SOURCE_KINDS = [
    "web-summary",
    "preprint",
    "proceedings",
    "dataset",
    "policy-document",
    "other",
]
CANONICAL_FINDING_ID_PATTERN = (
    r"^fnd\.[A-Za-z0-9](?:[A-Za-z0-9_-]*[A-Za-z0-9])?\.[0-9]+$"
)
CANONICAL_FINDING_IDS = [
    "fnd.src-paper-attacker-moves-second.01",
    "fnd.src-reg-nist-ai-rmf.1",
    "fnd.src-OWASP-AIEXCHANGE.12",
]
NON_CANONICAL_FINDING_IDS = [
    "WA-REF-01",
    "not-a-finding",
    "",
    "fnd.",
]
V10_UNTOUCHED = [
    "eval/claims-test/schema.json",
    "eval/claims-test/gold/agent-identity-draft/expected.json",
]

GOOGLE_DOCS_ITEM = {
    "claim_id": "CLM-02",
    "anchor": {
        "heading": "3. Logging as implied mitigation",
        "quote": "Tool platforms should log every call. Logs help investigators.",
    },
    "comment": "The sentence names a log and no obligation, control id, or owner.",
    "suggested_text": "Record each tool call with the agent identity.",
}
GITHUB_MD_ITEM = {
    "claim_id": "CLM-02",
    "anchor": {
        "heading": "3. Logging as implied mitigation",
        "line_start": 24,
        "line_end": 24,
    },
    "review_comment": "The sentence names a log and no obligation, control id, or owner.",
    "diff": None,
}
PUBLISHED_ITEM = {
    "claim_id": "CLM-02",
    "anchor": {
        "heading": "3. Logging as implied mitigation",
        "quote": "Tool platforms should log every call. Logs help investigators.",
    },
    "comment": "The sentence names a log and no obligation, control id, or owner.",
}


def load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def error_paths(validator: Draft202012Validator, instance) -> list[str]:
    out = []
    for err in validator.iter_errors(instance):
        loc = ".".join(str(p) for p in err.absolute_path) or "$"
        out.append(f"{loc}: {err.message}")
    return out


def suggestion_errors(validator: Draft202012Validator, instance) -> list[str]:
    return [e for e in error_paths(validator, instance) if "suggestions" in e]


class SchemaV11Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.gold = load_json(GOLD_EXPECTED)
        cls.schema_v10 = load_json(SCHEMA_V10)
        cls.schema_v11 = load_json(SCHEMA_V11)
        Draft202012Validator.check_schema(cls.schema_v11)
        cls.v11 = Draft202012Validator(cls.schema_v11)
        cls.v10 = Draft202012Validator(cls.schema_v10)

    def assessment(self, **suggestion_overrides) -> dict:
        doc = copy.deepcopy(self.gold)
        doc["suggestions"].update(suggestion_overrides)
        return doc

    def assert_v11_ok(self, doc, msg=""):
        errors = error_paths(self.v11, doc)
        self.assertFalse(errors, msg or "; ".join(errors[:8]))

    def assert_v11_fail_on_suggestions(self, doc, msg=""):
        errors = suggestion_errors(self.v11, doc)
        self.assertTrue(errors, msg or "expected suggestions to fail Draft 2020-12")

    def test_v11_schema_is_draft_2020_12(self):
        self.assertEqual(
            self.schema_v11["$schema"],
            "https://json-schema.org/draft/2020-12/schema",
        )
        try:
            Draft202012Validator.check_schema(self.schema_v11)
        except SchemaError as exc:
            self.fail(str(exc))

    def test_v11_has_no_shared_suggestion_item_oneof(self):
        defs = self.schema_v11["$defs"]
        self.assertNotIn("suggestion_item", defs)
        items = defs["suggestions"]["properties"]["items"]
        self.assertNotIn("oneOf", items)
        self.assertNotEqual(items.get("$ref"), "#/$defs/suggestion_item")

    def test_v10_schema_and_gold_fixture_are_unmodified(self):
        v10_text = SCHEMA_V10.read_text(encoding="utf-8")
        gold_text = GOLD_EXPECTED.read_text(encoding="utf-8")
        self.assertIn('"suggestion_item"', v10_text)
        self.assertIn('"oneOf"', v10_text)
        proc = subprocess.run(
            ["git", "diff", "--exit-code", "--", *V10_UNTOUCHED],
            cwd=ROOT,
            capture_output=True,
            text=True,
        )
        self.assertEqual(
            proc.returncode,
            0,
            "version 1.0 schema.json and expected.json must stay unchanged:\n"
            + proc.stdout
            + proc.stderr,
        )
        self.assertEqual(json.loads(gold_text), self.gold)

    def test_google_docs_with_required_suggested_text_passes(self):
        doc = self.assessment(
            status="complete",
            channel="google-docs",
            items=[copy.deepcopy(GOOGLE_DOCS_ITEM)],
        )
        self.assert_v11_ok(doc)

    def test_google_docs_without_required_suggested_text_fails(self):
        item = copy.deepcopy(GOOGLE_DOCS_ITEM)
        del item["suggested_text"]
        doc = self.assessment(status="complete", channel="google-docs", items=[item])
        self.assert_v11_fail_on_suggestions(doc)

    def test_published_without_optional_suggested_text_passes(self):
        doc = self.assessment(
            status="complete",
            channel="published",
            items=[copy.deepcopy(PUBLISHED_ITEM)],
        )
        self.assert_v11_ok(doc)

    def test_published_with_optional_suggested_text_passes(self):
        item = copy.deepcopy(PUBLISHED_ITEM)
        item["suggested_text"] = "A reviewer note, not a required replacement."
        doc = self.assessment(status="complete", channel="published", items=[item])
        self.assert_v11_ok(doc)

    def test_published_invalid_missing_comment_fails(self):
        item = copy.deepcopy(PUBLISHED_ITEM)
        del item["comment"]
        doc = self.assessment(status="complete", channel="published", items=[item])
        self.assert_v11_fail_on_suggestions(doc)

    def test_published_invalid_github_fields_fail(self):
        item = copy.deepcopy(PUBLISHED_ITEM)
        item["review_comment"] = "wrong channel field"
        doc = self.assessment(status="complete", channel="published", items=[item])
        self.assert_v11_fail_on_suggestions(doc)

    def test_github_md_valid_item_passes(self):
        doc = self.assessment(
            status="complete",
            channel="github-md",
            items=[copy.deepcopy(GITHUB_MD_ITEM)],
        )
        self.assert_v11_ok(doc)

    def test_github_md_invalid_docs_fields_fail(self):
        item = copy.deepcopy(GITHUB_MD_ITEM)
        item["comment"] = "Docs field"
        item["suggested_text"] = "Docs replacement"
        doc = self.assessment(status="complete", channel="github-md", items=[item])
        self.assert_v11_fail_on_suggestions(doc)

    def test_github_md_missing_review_comment_fails(self):
        item = copy.deepcopy(GITHUB_MD_ITEM)
        del item["review_comment"]
        doc = self.assessment(status="complete", channel="github-md", items=[item])
        self.assert_v11_fail_on_suggestions(doc)

    def test_wrong_channel_google_docs_item_on_github_md_fails(self):
        doc = self.assessment(
            status="complete",
            channel="github-md",
            items=[copy.deepcopy(GOOGLE_DOCS_ITEM)],
        )
        self.assert_v11_fail_on_suggestions(doc)

    def test_wrong_channel_github_md_item_on_google_docs_fails(self):
        doc = self.assessment(
            status="complete",
            channel="google-docs",
            items=[copy.deepcopy(GITHUB_MD_ITEM)],
        )
        self.assert_v11_fail_on_suggestions(doc)

    def test_wrong_channel_published_item_on_google_docs_fails_without_suggested_text(self):
        doc = self.assessment(
            status="complete",
            channel="google-docs",
            items=[copy.deepcopy(PUBLISHED_ITEM)],
        )
        self.assert_v11_fail_on_suggestions(doc)

    def test_skipped_map_only_empty_items_preserved(self):
        doc = self.assessment(
            status="skipped_map_only",
            channel="google-docs",
            items=[],
        )
        self.assert_v11_ok(doc)

    def test_skipped_suggest_only_empty_items_preserved(self):
        doc = self.assessment(
            status="skipped_suggest_only",
            channel="published",
            items=[],
        )
        self.assert_v11_ok(doc)

    def test_skipped_status_rejects_populated_items(self):
        doc = self.assessment(
            status="skipped_map_only",
            channel="google-docs",
            items=[copy.deepcopy(GOOGLE_DOCS_ITEM)],
        )
        self.assert_v11_fail_on_suggestions(doc)

    def test_legacy_gold_passes_strict_v11(self):
        errors = error_paths(self.v11, self.gold)
        self.assertFalse(errors, "; ".join(errors[:12]))

    def test_legacy_gold_fails_strict_v10_on_six_suggestion_items(self):
        """Known version 1.0 defect: keep it visible; do not mask it."""
        item_failures = []
        for err in self.v10.iter_errors(self.gold):
            path = list(err.absolute_path)
            if (
                len(path) >= 3
                and path[0] == "suggestions"
                and path[1] == "items"
                and err.validator == "oneOf"
            ):
                item_failures.append(path[2])
        self.assertEqual(
            sorted(item_failures),
            [0, 1, 2, 3, 4, 5],
            f"expected unchanged schema.json oneOf overlap on items 0-5, got {item_failures}",
        )

    def test_unmodified_run_eval_passes_legacy_gold_echo_exact_match(self):
        echo_dir = HERE / "runs" / "gold-echo"
        write = subprocess.run(
            [sys.executable, str(RUN_EVAL), "--write-gold-echo"],
            cwd=ROOT,
            capture_output=True,
            text=True,
        )
        self.assertEqual(
            write.returncode,
            0,
            "run_eval.py failed:\n" + write.stdout + write.stderr,
        )
        report_path = echo_dir / "eval-report.json"
        self.assertTrue(report_path.is_file(), write.stdout + write.stderr)
        report = json.loads(report_path.read_text(encoding="utf-8"))
        self.assertEqual(report["summary"]["schema_fail"], 0)
        self.assertEqual(report["summary"]["roca_fail"], 0)
        self.assertEqual(report["summary"]["suggestion_fail"], 0)
        self.assertEqual(report["summary"]["score_accuracy_mean"], 1.0)
        self.assertFalse(report["closure"])
        echo = load_json(echo_dir / "agent-identity-draft" / "assessment.json")
        self.assertEqual(echo, self.gold)

    def test_verification_off_rejects_verification_object(self):
        doc = copy.deepcopy(self.gold)
        doc["chain_meta"]["schema_version"] = "1.1"
        doc["chain_meta"]["verification_enabled"] = False
        doc["verification"] = _minimal_verification()
        errors = error_paths(self.v11, doc)
        self.assertTrue(any("verification" in e for e in errors), errors)

    def test_verification_on_requires_verification_object(self):
        doc = copy.deepcopy(self.gold)
        doc["chain_meta"]["schema_version"] = "1.1"
        doc["chain_meta"]["verification_enabled"] = True
        errors = error_paths(self.v11, doc)
        self.assertTrue(errors)

    def test_verification_on_with_locked_fields_passes(self):
        doc = copy.deepcopy(self.gold)
        doc["chain_meta"]["schema_version"] = "1.1"
        doc["chain_meta"]["verification_enabled"] = True
        doc["verification"] = _minimal_verification()
        self.assert_v11_ok(doc)

    def test_evidence_id_rejects_e_prefix(self):
        doc = copy.deepcopy(self.gold)
        doc["chain_meta"]["schema_version"] = "1.1"
        doc["chain_meta"]["verification_enabled"] = True
        doc["verification"] = _minimal_verification()
        doc["verification"]["evidence"][0]["id"] = "E-01"
        errors = error_paths(self.v11, doc)
        self.assertTrue(any("EVD" in e or "E-01" in e or "pattern" in e for e in errors), errors)

    def test_parent_claim_id_null_required_for_unsplit(self):
        doc = copy.deepcopy(self.gold)
        doc["chain_meta"]["schema_version"] = "1.1"
        doc["chain_meta"]["verification_enabled"] = True
        doc["verification"] = _minimal_verification()
        doc["verification"]["claims"][0]["id"] = "CLM-01"
        doc["verification"]["claims"][0]["parent_claim_id"] = "CLM-01"
        errors = error_paths(self.v11, doc)
        self.assertTrue(errors)

    def test_child_claim_requires_parent_string(self):
        doc = copy.deepcopy(self.gold)
        doc["chain_meta"]["schema_version"] = "1.1"
        doc["chain_meta"]["verification_enabled"] = True
        doc["verification"] = _minimal_verification()
        doc["verification"]["claims"][0]["id"] = "CLM-01.1"
        doc["verification"]["claims"][0]["parent_claim_id"] = None
        errors = error_paths(self.v11, doc)
        self.assertTrue(errors)

    def test_origin_id_rejects_arxiv_version_suffix(self):
        doc = copy.deepcopy(self.gold)
        doc["chain_meta"]["schema_version"] = "1.1"
        doc["chain_meta"]["verification_enabled"] = True
        doc["verification"] = _minimal_verification()
        doc["verification"]["evidence"][0]["origin_id"] = "arxiv:2510.09023v1"
        errors = error_paths(self.v11, doc)
        self.assertTrue(errors)

    def test_canonical_source_id_rejects_placeholder_string(self):
        doc = copy.deepcopy(self.gold)
        doc["chain_meta"]["schema_version"] = "1.1"
        doc["chain_meta"]["verification_enabled"] = True
        doc["verification"] = _minimal_verification()
        doc["verification"]["evidence"][0]["canonical_source_id"] = "pending reconciliation"
        errors = error_paths(self.v11, doc)
        self.assertTrue(errors)

    def test_canonical_source_id_null_passes(self):
        doc = copy.deepcopy(self.gold)
        doc["chain_meta"]["schema_version"] = "1.1"
        doc["chain_meta"]["verification_enabled"] = True
        doc["verification"] = _minimal_verification()
        doc["verification"]["evidence"][0]["canonical_source_id"] = None
        doc["verification"]["evidence"][0]["canonical_source_reconciliation_note"] = (
            "Unmatched pending canonical crosswalk naming."
        )
        self.assert_v11_ok(doc)

    def test_independence_fields_required(self):
        doc = copy.deepcopy(self.gold)
        doc["chain_meta"]["schema_version"] = "1.1"
        doc["chain_meta"]["verification_enabled"] = True
        doc["verification"] = _minimal_verification()
        del doc["verification"]["evidence"][0]["independence_basis"]
        errors = error_paths(self.v11, doc)
        self.assertTrue(errors)

    def test_shared_source_kind_enum_matches_site_catalog(self):
        spec = load_json(SOURCE_KIND_SPEC)
        self.assertEqual(spec["enum"], CANONICAL_SOURCE_KINDS)
        self.assertEqual(
            self.schema_v11["$defs"]["verification_evidence"]["properties"]["source_kind"]["enum"],
            CANONICAL_SOURCE_KINDS,
        )
        self.assertNotIn(
            "web-summary",
            self.schema_v11["$defs"]["verification_evidence"]["properties"]["source_kind"]["enum"],
        )
        self.assertEqual(spec["input_aliases"]["web-summary"]["maps_to"], "secondary-web-summary")

    def test_all_six_canonical_source_kinds_pass(self):
        for kind in CANONICAL_SOURCE_KINDS:
            extra = {}
            if kind == "secondary-web-summary":
                extra = {
                    "role": "secondary",
                    "independence": "not-independent",
                    "derived_from": ["EVD-02"],
                    "origin_id": "arxiv:2510.09023",
                }
            elif kind == "paper":
                extra = {
                    "role": "primary",
                    "independence": "independent",
                    "origin_id": "arxiv:2510.09023",
                    "inspected_revision": "2510.09023v1",
                }
            else:
                extra = {
                    "role": "primary",
                    "independence": "independent",
                    "origin_id": f"site:{kind}",
                }
            doc = _verification_doc(source_kind=kind, **extra)
            self.assert_v11_ok(doc, msg=f"canonical source_kind {kind} should pass")

    def test_secondary_web_summary_rejects_non_secondary_role(self):
        doc = _verification_doc(
            source_kind="secondary-web-summary",
            role="primary",
            independence="not-independent",
            derived_from=["EVD-02"],
            origin_id="arxiv:2510.09023",
        )
        errors = error_paths(self.v11, doc)
        self.assertTrue(errors)

    def test_secondary_web_summary_rejects_independent_flag(self):
        doc = _verification_doc(
            source_kind="secondary-web-summary",
            role="secondary",
            independence="independent",
            derived_from=["EVD-02"],
            origin_id="arxiv:2510.09023",
        )
        errors = error_paths(self.v11, doc)
        self.assertTrue(errors)

    def test_secondary_web_summary_rejects_missing_lineage(self):
        doc = _verification_doc(
            source_kind="secondary-web-summary",
            role="secondary",
            independence="not-independent",
            derived_from=[],
            origin_id="",
        )
        errors = error_paths(self.v11, doc)
        self.assertTrue(errors)

    def test_secondary_web_summary_accepts_origin_id_without_derived_from(self):
        doc = _verification_doc(
            source_kind="secondary-web-summary",
            role="secondary",
            independence="not-independent",
            derived_from=[],
            origin_id="arxiv:2510.09023",
        )
        self.assert_v11_ok(doc)

    def test_underlying_works_counted_once_by_origin_id(self):
        preprint = _evidence(
            id="EVD-01",
            source_kind="paper",
            role="primary",
            independence="independent",
            origin_id="arxiv:2510.09023",
            inspected_revision="2510.09023v1",
            canonical_source_id="src-paper-attacker-moves-second",
            canonical_source_reconciliation_note=None,
        )
        proceedings = _evidence(
            id="EVD-02",
            source_kind="paper",
            role="primary",
            independence="independent",
            origin_id="arxiv:2510.09023",
            inspected_revision="USENIX-2026",
            canonical_source_id="src-paper-attacker-moves-second",
            canonical_source_reconciliation_note=None,
        )
        summary = _evidence(
            id="EVD-03",
            source_kind="secondary-web-summary",
            role="secondary",
            independence="not-independent",
            derived_from=["EVD-01"],
            origin_id="arxiv:2510.09023",
        )
        other = _evidence(
            id="EVD-04",
            source_kind="talk",
            role="primary",
            independence="independent",
            origin_id="talk:unprompted-2026",
            canonical_source_id="src-talk-unprompted",
            canonical_source_reconciliation_note=None,
        )
        self.assertEqual(count_underlying_works([preprint, proceedings]), 1)
        self.assertEqual(count_underlying_works([preprint, proceedings, summary]), 1)
        self.assertEqual(count_underlying_works([preprint, other]), 2)
        doc = _verification_doc()
        doc["verification"]["evidence"] = [preprint, proceedings, summary]
        self.assert_v11_ok(doc)

    def test_unmatched_source_kinds_are_rejected(self):
        for kind in UNMATCHED_SOURCE_KINDS:
            doc = _verification_doc(source_kind=kind, origin_id="keep-original-lineage")
            errors = error_paths(self.v11, doc)
            self.assertTrue(
                errors,
                msg=f"unmatched source_kind {kind} must fail the canonical enum",
            )

    def test_null_canonical_source_id_rejects_missing_note(self):
        doc = _verification_doc(canonical_source_id=None)
        del doc["verification"]["evidence"][0]["canonical_source_reconciliation_note"]
        errors = error_paths(self.v11, doc)
        self.assertTrue(errors)

    def test_null_canonical_source_id_rejects_null_note(self):
        doc = _verification_doc(
            canonical_source_id=None,
            canonical_source_reconciliation_note=None,
        )
        errors = error_paths(self.v11, doc)
        self.assertTrue(errors)

    def test_null_canonical_source_id_rejects_empty_note(self):
        doc = _verification_doc(
            canonical_source_id=None,
            canonical_source_reconciliation_note="",
        )
        errors = error_paths(self.v11, doc)
        self.assertTrue(errors)

    def test_null_canonical_source_id_rejects_whitespace_only_note(self):
        for note in ("   ", "   \t\n"):
            doc = _verification_doc(
                canonical_source_id=None,
                canonical_source_reconciliation_note=note,
            )
            errors = error_paths(self.v11, doc)
            self.assertTrue(errors, msg=repr(note))

    def test_null_canonical_source_id_accepts_nonblank_note(self):
        doc = _verification_doc(
            canonical_source_id=None,
            canonical_source_reconciliation_note="Unmatched against build/source-wp-ids.json.",
        )
        self.assert_v11_ok(doc)

    def test_whitespace_rejected_on_origin_id_derived_from_and_canonical_source_id(self):
        blanks = ("", "   ", "\t", "\u00a0")
        evidence_props = self.schema_v11["$defs"]["verification_evidence"]["properties"]
        self.assertEqual(evidence_props["origin_id"]["pattern"], "\\S")
        self.assertEqual(evidence_props["derived_from"]["items"]["pattern"], "\\S")
        self.assertEqual(evidence_props["canonical_source_id"]["pattern"], "\\S")
        self.assertEqual(
            evidence_props["source_kind"]["enum"],
            CANONICAL_SOURCE_KINDS,
        )
        for blank in blanks:
            doc = _verification_doc(origin_id=blank)
            errors = error_paths(self.v11, doc)
            self.assertTrue(errors, msg=f"origin_id {blank!r} must fail")
            doc = _verification_doc(
                origin_id="arxiv:2510.09023",
                derived_from=[blank],
            )
            errors = error_paths(self.v11, doc)
            self.assertTrue(errors, msg=f"derived_from entry {blank!r} must fail")
            doc = _verification_doc(
                canonical_source_id=blank,
                canonical_source_reconciliation_note=None,
            )
            errors = error_paths(self.v11, doc)
            self.assertTrue(errors, msg=f"canonical_source_id {blank!r} must fail")

    def test_empty_derived_from_valid_when_origin_id_is_nonblank(self):
        doc = _verification_doc(
            origin_id="arxiv:2510.09023",
            derived_from=[],
        )
        self.assert_v11_ok(doc)

    def test_prepared_expected_v11_passes_strict_schema(self):
        path = HERE / "gold" / "agent-identity-draft" / "expected-v1.1.json"
        self.assertTrue(path.is_file())
        doc = load_json(path)
        self.assert_v11_ok(doc)
        self.assertTrue(doc["chain_meta"]["verification_enabled"])
        self.assertEqual(doc["scores"], self.gold["scores"])

    def test_existing_finding_ids_schema_requires_canonical_fnd_pattern(self):
        items = self.schema_v11["$defs"]["wa_referral"]["properties"][
            "existing_finding_ids"
        ]["items"]
        self.assertEqual(items["pattern"], CANONICAL_FINDING_ID_PATTERN)
        self.assertNotIn("not", items)

    def test_existing_finding_ids_accepts_canonical_fnd_values(self):
        for finding_id in CANONICAL_FINDING_IDS:
            doc = _referral_doc([finding_id])
            self.assert_v11_ok(
                doc, msg=f"canonical existing_finding_ids value {finding_id!r} must pass"
            )

    def test_existing_finding_ids_rejects_non_canonical_values(self):
        for finding_id in NON_CANONICAL_FINDING_IDS:
            doc = _referral_doc([finding_id])
            errors = error_paths(self.v11, doc)
            self.assertTrue(
                errors,
                msg=f"non-canonical existing_finding_ids value {finding_id!r} must fail",
            )
            self.assertTrue(
                any("existing_finding_ids" in e or "pattern" in e for e in errors),
                msg="; ".join(errors[:8]),
            )


def count_underlying_works(evidence: list[dict]) -> int:
    """Count each underlying work once by origin_id."""
    keys = set()
    for item in evidence:
        oid = (item.get("origin_id") or "").strip()
        keys.add(oid or item["id"])
    return len(keys)


def _evidence(**overrides) -> dict:
    row = {
        "id": "EVD-01",
        "source": "The Attacker Moves Second",
        "locator": "arXiv:2510.09023v1 §5.4",
        "producer": "paper authors",
        "date": "2025-10-10",
        "inspected_revision": "2510.09023v1",
        "evidence_type": "citation",
        "role": "secondary",
        "origin_id": "arxiv:2510.09023",
        "derived_from": [],
        "independence": "not-independent",
        "independence_basis": "Secondary summary of a single origin; inspected revision stored separately.",
        "availability": "available",
        "access_note": None,
        "applicability": "in-scope citation",
        "direction": "contextual",
        "provenance_class": "external-source",
        "source_kind": "secondary-web-summary",
        "canonical_source_id": None,
        "canonical_source_reconciliation_note": "Canonical crosswalk not yet named.",
    }
    row.update(overrides)
    return row


def _verification_doc(**evidence_overrides) -> dict:
    gold = load_json(GOLD_EXPECTED)
    gold["chain_meta"]["schema_version"] = "1.1"
    gold["chain_meta"]["verification_enabled"] = True
    gold["verification"] = _minimal_verification()
    gold["verification"]["evidence"][0].update(evidence_overrides)
    return gold


def _referral_doc(finding_ids: list[str]) -> dict:
    doc = _verification_doc()
    doc["verification"]["handoff"] = {
        "referrals": [
            {
                "id": "WA-REF-01",
                "quote": "Tool platforms should log every call. Logs help investigators.",
                "locator": "3. Logging as implied mitigation",
                "resolving_question": "Who owns the log retention obligation?",
                "existing_finding_ids": finding_ids,
            }
        ]
    }
    return doc


def _minimal_verification() -> dict:
    return {
        "claims": [
            {
                "id": "CLM-01",
                "parent_claim_id": None,
                "quote": "The Application Developer implements NIST SP 800-53 AC-2.",
                "source_anchor": {"heading": "2. Binding obligation and control"},
                "assertion": "Each agent identity is unique, recorded, and revocable before any tool call.",
                "qualifiers": [],
                "claim_type": "recommendation",
                "scope": "declared agent-identity draft",
                "assumptions": {"stated": [], "inferred": []},
                "foundation_ids": [],
                "disconfirming_observation": None,
                "roca_ids": ["ROCA-01"],
                "evidence_ids": ["EVD-01"],
                "exceptions": [],
                "assessment_state": "not-yet-assessed",
                "finding": "Untested",
                "rationale": "No independent check has begun.",
                "reviewed_at": "2026-12-21",
                "review_version": "1.1",
            }
        ],
        "evidence": [
            {
                "id": "EVD-01",
                "source": "The Attacker Moves Second",
                "locator": "arXiv:2510.09023v1 §5.4",
                "producer": "paper authors",
                "date": "2025-10-10",
                "inspected_revision": "2510.09023v1",
                "evidence_type": "citation",
                "role": "secondary",
                "origin_id": "arxiv:2510.09023",
                "derived_from": [],
                "independence": "not-independent",
                "independence_basis": "Secondary summary of a single origin; inspected revision stored separately.",
                "availability": "available",
                "access_note": None,
                "applicability": "in-scope citation",
                "direction": "contextual",
                "provenance_class": "external-source",
                "source_kind": "secondary-web-summary",
                "canonical_source_id": None,
                "canonical_source_reconciliation_note": "Canonical crosswalk not yet named.",
            }
        ],
        "corpus_checked": {
            "sources": ["arXiv:2510.09023v1"],
            "versions": ["v1"],
            "search_limits": "title and named sections only",
            "date": "2026-12-21",
        },
    }


if __name__ == "__main__":
    raise SystemExit(unittest.main(verbosity=2))
