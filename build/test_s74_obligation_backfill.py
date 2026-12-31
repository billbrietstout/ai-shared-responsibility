#!/usr/bin/env python3
"""S74: 84 backfilled obligations stay descriptive, and the 15 NIST SP 800-171
Rev 2 records keep a superseded marker on every generated surface.

Run from the repo root:

  python3 build/test_s74_obligation_backfill.py
"""

from __future__ import annotations

import copy
import csv
import json
import os
import re
import sys
from urllib.parse import parse_qsl, urlsplit
import unittest

from jsonschema import Draft202012Validator, FormatChecker

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from obligation_kind import SUPERSEDED_MARKER, requirement_lifecycle_marker  # noqa: E402
from roca_opencre_lib import obligation_display_override  # noqa: E402
import generate_threat_entries as threat_entries  # noqa: E402

# The 84 hierarchy rows that were citation-only (title equaled citation)
# before S74. A later edit that sets any of these titles back to the
# citation must fail.
S74_BACKFILL_IDS = (
    "nist-ai-rmf.govern-1-2",
    "nist-ai-rmf.govern-1-3",
    "nist-ai-rmf.govern-1-4",
    "nist-ai-rmf.govern-1-5",
    "nist-ai-rmf.govern-1-6",
    "nist-ai-rmf.govern-1-7",
    "nist-ai-rmf.govern-2-2",
    "nist-ai-rmf.govern-3-2",
    "nist-ai-rmf.govern-4-1",
    "nist-ai-rmf.govern-5-1",
    "nist-ai-rmf.govern-5-2",
    "nist-ai-rmf.govern-6-1",
    "nist-ai-rmf.govern-6-2",
    "nist-ai-rmf.map-2-2",
    "nist-ai-rmf.map-2-3",
    "nist-ai-rmf.map-3-5",
    "nist-ai-rmf.map-4-1",
    "nist-ai-rmf.map-5-1",
    "nist-ai-rmf.map-5-2",
    "nist-ai-rmf.measure-1-3",
    "nist-ai-rmf.measure-2-1",
    "nist-ai-rmf.measure-2-2",
    "nist-ai-rmf.measure-2-4",
    "nist-ai-rmf.measure-2-5",
    "nist-ai-rmf.measure-2-7",
    "nist-ai-rmf.measure-2-8",
    "nist-ai-rmf.measure-2-9",
    "nist-ai-rmf.measure-2-10",
    "nist-ai-rmf.measure-2-11",
    "nist-ai-rmf.measure-2-13",
    "nist-ai-rmf.manage-1-3",
    "nist-ai-rmf.manage-2-2",
    "nist-ai-rmf.manage-3-1",
    "nist-ai-rmf.manage-3-2",
    "nist-ai-rmf.manage-4-1",
    "nist-ai-rmf.manage-4-3",
    "nist-ai-rmf.govern-2-3",
    "nist-ai-rmf.govern-3-1",
    "nist-ai-rmf.govern-4-2",
    "nist-ai-rmf.map-1-1",
    "nist-ai-rmf.map-1-6",
    "nist-ai-rmf.map-2-1",
    "nist-ai-rmf.map-3-1",
    "nist-ai-rmf.map-3-2",
    "nist-ai-rmf.map-3-4",
    "nist-ai-rmf.measure-1-1",
    "nist-ai-rmf.measure-2-3",
    "nist-ai-rmf.measure-4-2",
    "nist-ai-rmf.manage-4-2",
    "nist-sp-800-171.3-1-1",
    "nist-sp-800-171.3-1-3",
    "nist-sp-800-171.3-2-1",
    "nist-sp-800-171.3-3-1",
    "nist-sp-800-171.3-4-1",
    "nist-sp-800-171.3-5-3",
    "nist-sp-800-171.3-6-1",
    "nist-sp-800-171.3-9-1",
    "nist-sp-800-171.3-11-1",
    "nist-sp-800-171.3-11-2",
    "nist-sp-800-171.3-12-1",
    "nist-sp-800-171.3-13-8",
    "nist-sp-800-171.3-14-1",
    "nist-sp-800-171.3-14-2",
    "nist-sp-800-171.3-14-3",
    "cmmc-2-0.at-l2-3-2-1",
    "cmmc-2-0.at-l2-3-2-2",
    "cmmc-2-0.ca-l2-3-12-1",
    "cmmc-2-0.cm-l2-3-4-1",
    "cmmc-2-0.cm-l2-3-4-2",
    "cmmc-2-0.ia-l2-3-5-3",
    "cmmc-2-0.ir-l2-3-6-1",
    "cmmc-2-0.ir-l2-3-6-2",
    "cmmc-2-0.ps-l2-3-9-1",
    "cmmc-2-0.ps-l2-3-9-2",
    "cmmc-2-0.ra-l2-3-11-1",
    "cmmc-2-0.ra-l2-3-11-2",
    "cmmc-2-0.ra-l2-3-11-3",
    "cmmc-2-0.sc-l2-3-13-1",
    "cmmc-2-0.sc-l2-3-13-5",
    "cmmc-2-0.sc-l2-3-13-8",
    "cmmc-2-0.sc-l2-3-13-10",
    "cmmc-2-0.si-l2-3-14-1",
    "cmmc-2-0.si-l2-3-14-2",
    "cmmc-2-0.si-l2-3-14-3",
)

SP800_171_SUPERSEDED_IDS = (
    "nist-sp-800-171.3-1-1",
    "nist-sp-800-171.3-1-3",
    "nist-sp-800-171.3-2-1",
    "nist-sp-800-171.3-3-1",
    "nist-sp-800-171.3-4-1",
    "nist-sp-800-171.3-5-3",
    "nist-sp-800-171.3-6-1",
    "nist-sp-800-171.3-9-1",
    "nist-sp-800-171.3-11-1",
    "nist-sp-800-171.3-11-2",
    "nist-sp-800-171.3-12-1",
    "nist-sp-800-171.3-13-8",
    "nist-sp-800-171.3-14-1",
    "nist-sp-800-171.3-14-2",
    "nist-sp-800-171.3-14-3",
)

BRACKET = "[" + SUPERSEDED_MARKER + "]"
ALLOWED_REQUIREMENT_FIELDS = {
    "citation",
    "citation_match",
    "id",
    "instrument",
    "lifecycle_state",
    "moral_profile",
    "source_note",
    "srf_layers",
    "summary",
    "title",
    "url",
    "verified_on",
}
TRACKING_QUERY_KEYS = {"fbclid", "gclid", "mc_cid", "mc_eid"}
HTML_TAG_RE = re.compile(r"<\s*/?\s*[A-Za-z][^>]*>")


def load_json(rel: str):
    with open(os.path.join(ROOT, rel), encoding="utf-8") as fh:
        return json.load(fh)


def load_text(rel: str) -> str:
    with open(os.path.join(ROOT, rel), encoding="utf-8") as fh:
        return fh.read()


def requirement_field_errors(requirements) -> list[str]:
    errors = []
    seen = set()
    if not isinstance(requirements, list):
        return ["requirements:not-list"]
    for index, row in enumerate(requirements):
        label = f"requirements[{index}]"
        if not isinstance(row, dict):
            errors.append(label + ":not-object")
            continue
        extra = sorted(set(row) - ALLOWED_REQUIREMENT_FIELDS)
        if extra:
            errors.append(label + ":extra-fields:" + ",".join(extra))
        rid = row.get("id")
        if not isinstance(rid, str) or not rid.strip():
            errors.append(label + ":empty-id")
        elif rid.strip() in seen:
            errors.append(label + ":duplicate-id:" + rid.strip())
        else:
            seen.add(rid.strip())
        for field in ("title", "summary"):
            value = row.get(field)
            if not isinstance(value, str) or not value.strip():
                errors.append(label + ":empty-" + field)
        url = row.get("url")
        try:
            parsed = urlsplit(url) if isinstance(url, str) else None
        except ValueError:
            parsed = None
        tracking = (
            any(
                key.lower().startswith("utm_")
                or key.lower() in TRACKING_QUERY_KEYS
                for key, _value in parse_qsl(parsed.query, keep_blank_values=True)
            )
            if parsed
            else False
        )
        if (
            not parsed
            or parsed.scheme.lower() != "https"
            or not parsed.netloc
            or parsed.username is not None
            or parsed.password is not None
            or tracking
        ):
            errors.append(label + ":unsafe-url")

        def string_values(value):
            if isinstance(value, str):
                yield value
            elif isinstance(value, dict):
                for child in value.values():
                    yield from string_values(child)
            elif isinstance(value, list):
                for child in value:
                    yield from string_values(child)

        if any(HTML_TAG_RE.search(value) for value in string_values(row)):
            errors.append(label + ":html-markup")
    return errors


def regulations_schema_errors(data, schema) -> list[str]:
    validator = Draft202012Validator(schema, format_checker=FormatChecker())
    return [error.message for error in validator.iter_errors(data)]


def citation_only_ids(requirements) -> list[str]:
    found = []
    by_id = {
        row.get("id"): row
        for row in requirements
        if isinstance(row, dict)
    }
    for rid in S74_BACKFILL_IDS:
        row = by_id.get(rid)
        if not row:
            found.append(rid + ":missing")
            continue
        title = (row.get("title") or "").strip()
        citation = (row.get("citation") or "").strip()
        if not title or title == citation:
            found.append(rid)
    return found


def missing_source_superseded(requirements) -> list[str]:
    by_id = {
        row.get("id"): row
        for row in requirements
        if isinstance(row, dict)
    }
    fails = []
    for rid in SP800_171_SUPERSEDED_IDS:
        row = by_id.get(rid)
        if not row:
            fails.append(rid + ":missing")
            continue
        if row.get("lifecycle_state") != "superseded":
            fails.append(rid + ":lifecycle_state")
        if requirement_lifecycle_marker(row) != SUPERSEDED_MARKER:
            fails.append(rid + ":marker_helper")
        override = obligation_display_override(row)
        if not override or override[0] != SUPERSEDED_MARKER:
            fails.append(rid + ":display_override")
        elif override[1] != "superseded" or override[2] is not False:
            fails.append(rid + ":not_current")
    return fails


def find_named(rows, nid: str, name_key: str):
    for row in rows or []:
        if isinstance(row, dict) and row.get("id") == nid:
            return row.get(name_key) or ""
    return ""


def missing_generated_markers(
    requirements,
    nodes,
    ontology_export,
    framework,
    ids_doc,
    inventory_html,
    crosswalk,
    csv_text,
) -> list[str]:
    by_id = {
        row.get("id"): row
        for row in requirements
        if isinstance(row, dict)
    }
    fails = []
    csv_rows = list(csv.DictReader(csv_text.splitlines()))
    csv_by_id = {row.get("source_id"): row for row in csv_rows}
    cross_by_id = {
        rec.get("source_id"): rec
        for rec in (crosswalk.get("records") or [])
        if isinstance(rec, dict)
    }
    for rid in SP800_171_SUPERSEDED_IDS:
        row = by_id.get(rid) or {}
        nid = "ext.requirement." + rid
        node_label = find_named(nodes.get("nodes"), nid, "label")
        ont_label = find_named(ontology_export.get("nodes"), nid, "label")
        fw_label = find_named(framework.get("concepts"), nid, "label")
        id_name = find_named(ids_doc.get("ids"), nid, "name")
        for surface, text in (
            ("ontology/nodes.json", node_label),
            ("export/ontology.json", ont_label),
            ("export/framework.json", fw_label),
            ("ids.json", id_name),
        ):
            if BRACKET not in text:
                fails.append(rid + ":" + surface)
        rec = cross_by_id.get(rid) or {}
        if rec.get("lifecycle_state") != "superseded":
            fails.append(rid + ":crosswalk.lifecycle_state")
        if rec.get("current_obligation") is not False:
            fails.append(rid + ":crosswalk.current_obligation")
        if BRACKET not in (rec.get("source_title") or ""):
            fails.append(rid + ":crosswalk.source_title")
        csv_rec = csv_by_id.get(rid) or {}
        title_cell = csv_rec.get("source_title") or ""
        if BRACKET not in title_cell:
            fails.append(rid + ":crosswalk.csv")
        if csv_rec.get("lifecycle_state") != "superseded":
            fails.append(rid + ":crosswalk.csv.lifecycle_state")
        citation = row.get("citation") or ""
        needle = "NIST 800-171, " + citation + ":"
        for line in inventory_html.splitlines():
            if needle in line and BRACKET not in line:
                fails.append(rid + ":attack-inventory")
                break
    return fails


class S74ObligationBackfillTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.hierarchy = load_json("data/moral-regulatory-hierarchy.json")
        cls.requirements = cls.hierarchy.get("requirements") or []
        cls.nodes = load_json("ontology/nodes.json")
        cls.ontology_export = load_json("export/ontology.json")
        cls.framework = load_json("export/framework.json")
        cls.ids_doc = load_json("ids.json")
        cls.inventory_html = load_text("framework/attack-inventory/index.html")
        cls.crosswalk = load_json("export/roca-opencre-crosswalk.json")
        cls.csv_text = load_text("export/roca-opencre-crosswalk.csv")

    def test_eighty_four_ids_are_populated(self):
        self.assertEqual(len(S74_BACKFILL_IDS), 84)
        self.assertEqual(len(set(S74_BACKFILL_IDS)), 84)
        fails = citation_only_ids(self.requirements)
        self.assertEqual(fails, [], "citation-only again: " + ", ".join(fails[:8]))

    def test_mutation_title_back_to_citation_fails(self):
        mutated = copy.deepcopy(self.requirements)
        hit = False
        for row in mutated:
            if row.get("id") == "nist-ai-rmf.map-1-1":
                row["title"] = row.get("citation")
                hit = True
                break
        self.assertTrue(hit, "nist-ai-rmf.map-1-1 missing from hierarchy")
        fails = citation_only_ids(mutated)
        self.assertIn(
            "nist-ai-rmf.map-1-1",
            fails,
            "setting title equal to citation must fail the 84-id check",
        )
        self.assertEqual(
            citation_only_ids(self.requirements),
            [],
            "live hierarchy must still pass after the mutation copy",
        )

    def test_fifteen_source_records_are_superseded(self):
        self.assertEqual(len(SP800_171_SUPERSEDED_IDS), 15)
        fails = missing_source_superseded(self.requirements)
        self.assertEqual(fails, [], "source marker gaps: " + ", ".join(fails[:8]))

    def test_fifteen_markers_on_generated_surfaces(self):
        fails = missing_generated_markers(
            self.requirements,
            self.nodes,
            self.ontology_export,
            self.framework,
            self.ids_doc,
            self.inventory_html,
            self.crosswalk,
            self.csv_text,
        )
        self.assertEqual(
            fails,
            [],
            "generated marker gaps: " + ", ".join(fails[:12]),
        )

    def test_mutation_dropping_lifecycle_state_fails(self):
        mutated = copy.deepcopy(self.requirements)
        target = "nist-sp-800-171.3-1-1"
        hit = False
        for row in mutated:
            if row.get("id") == target:
                row["lifecycle_state"] = "active"
                hit = True
                break
        self.assertTrue(hit, target + " missing from hierarchy")
        fails = missing_source_superseded(mutated)
        self.assertTrue(
            any(item.startswith(target) for item in fails),
            "clearing lifecycle_state must fail the 15-id check: " + str(fails),
        )

    def test_mutation_stripping_generated_marker_fails(self):
        nodes = copy.deepcopy(self.nodes)
        target = "ext.requirement.nist-sp-800-171.3-1-1"
        hit = False
        for row in nodes.get("nodes") or []:
            if row.get("id") == target:
                row["label"] = (row.get("label") or "").replace(BRACKET, "").rstrip()
                hit = True
                break
        self.assertTrue(hit, target + " missing from ontology/nodes.json")
        fails = missing_generated_markers(
            self.requirements,
            nodes,
            self.ontology_export,
            self.framework,
            self.ids_doc,
            self.inventory_html,
            self.crosswalk,
            self.csv_text,
        )
        self.assertTrue(
            any(item.endswith("ontology/nodes.json") for item in fails),
            "stripping the ontology marker must fail: " + str(fails),
        )

    def test_marker_has_no_em_or_en_dash(self):
        self.assertNotIn("\u2014", SUPERSEDED_MARKER)
        self.assertNotIn("\u2013", SUPERSEDED_MARKER)
        self.assertNotIn("\u2014", BRACKET)
        self.assertNotIn("\u2013", BRACKET)

    def test_s74_requirement_fields_are_safe(self):
        path = os.path.join(ROOT, "data", "moral-regulatory-hierarchy.json")
        self.assertTrue(os.path.isfile(path), "data/moral-regulatory-hierarchy.json is missing")
        with open(path, encoding="utf-8") as handle:
            data = json.load(handle)
        errors = requirement_field_errors(data.get("requirements"))
        self.assertEqual(errors, [], "unsafe requirement fields: " + ", ".join(errors[:12]))

    def test_s74_requirement_field_mutations_are_rejected(self):
        original = copy.deepcopy(self.requirements)
        mutations = []
        for name, mutation in (
            ("javascript", lambda row: row.__setitem__("url", "javascript:void(0)")),
            ("http", lambda row: row.__setitem__("url", "http://example.test/a")),
            ("credentials", lambda row: row.__setitem__("url", "https://user:pass@example.test/a")),
            ("tracking", lambda row: row.__setitem__("url", "https://example.test/a?utm_source=fixture")),
            ("html", lambda row: row.__setitem__("title", "<b>unsafe</b>")),
            ("html-summary", lambda row: row.__setitem__("summary", "unsafe <script>alert(1)</script>")),
            ("extra", lambda row: row.__setitem__("extra_field", "unexpected")),
            ("empty-title", lambda row: row.__setitem__("title", "  ")),
            ("empty-summary", lambda row: row.__setitem__("summary", "  ")),
        ):
            changed = copy.deepcopy(original)
            mutation(changed[0])
            mutations.append((name, changed))
        duplicate = copy.deepcopy(original)
        duplicate[1]["id"] = duplicate[0]["id"]
        mutations.append(("duplicate", duplicate))
        for name, changed in mutations:
            with self.subTest(name=name):
                self.assertTrue(requirement_field_errors(changed), name)

    def test_s74_link_generators_reject_non_https_external_urls(self):
        self.assertTrue(threat_entries.is_safe_href("https://example.test/source"))
        self.assertTrue(threat_entries.is_safe_href("/regulations/"))
        self.assertFalse(threat_entries.is_safe_href("http://example.test/source"))
        self.assertFalse(threat_entries.is_safe_href("javascript:void(0)"))
        self.assertFalse(threat_entries.is_safe_href("//example.test/source"))
        self.assertFalse(threat_entries.is_safe_href("https://user:pass@example.test/source"))

    def test_s74_threat_generator_rejects_unsafe_obligation_urls(self):
        context = {
            "requirements": {
                "fixture-requirement": {
                    "id": "fixture-requirement",
                    "url": "https://example.test/obligation",
                    "instrument": "fixture-instrument",
                    "citation": "Section 1",
                    "title": "Fixture obligation",
                }
            },
            "regulations": {
                "fixture-instrument": {
                    "short": "Fixture law",
                    "source_kind": "binding",
                }
            },
        }
        record = {"id": "fixture-risk"}
        link = {
            "requirement": "fixture-requirement",
            "basis": "official_text",
        }
        self.assertIn(
            "https://example.test/obligation",
            threat_entries.obligation_line(record, link, context),
        )
        for unsafe in (
            "javascript:void(0)",
            "http://example.test/obligation",
            "//example.test/obligation",
            "https://user:pass@example.test/obligation",
        ):
            with self.subTest(url=unsafe):
                context["requirements"]["fixture-requirement"]["url"] = unsafe
                with self.assertRaises(SystemExit):
                    threat_entries.obligation_line(record, link, context)

    def test_regulations_dataset_version_and_fields_validate(self):
        data = load_json("data/regulations.json")
        schema = load_json("schemas/regulations.schema.json")
        Draft202012Validator.check_schema(schema)
        self.assertEqual(regulations_schema_errors(data, schema), [])

        bad_version = copy.deepcopy(data)
        bad_version["dataset_version"] = "one"
        self.assertTrue(regulations_schema_errors(bad_version, schema))

        for field, value in (
            ("published", "2018/11"),
            ("verification_status", "maybe"),
            ("last_verified", "Dec 29"),
        ):
            changed = copy.deepcopy(data)
            changed["items"][0][field] = value
            with self.subTest(field=field):
                self.assertTrue(regulations_schema_errors(changed, schema))

    def test_regulations_changelog_records_machinery_verifier(self):
        data = load_json("data/regulations.json")
        matches = [
            row.get("summary", "")
            for row in data.get("changelog", [])
            if row.get("date") == "2026-12-29"
            and "eu-machinery-regulation" in row.get("summary", "")
        ]
        self.assertTrue(matches)
        self.assertTrue(any("verified by Research Lead" in row for row in matches))


if __name__ == "__main__":
    unittest.main()
