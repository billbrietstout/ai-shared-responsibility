#!/usr/bin/env python3
"""Live Office of the National Coordinator for Health Information Technology
(ONC) Health Data, Technology, and Interoperability (HTI-5) checks for the
seven healthcare controls whose mappings.onc_hti1 values cite 45 Code of
Federal Regulations (CFR) 170.315(b)(11)(iv) through (vi), plus the
onc-hti-1 row in data/regulations.json.

The HTI-5 final rule (91 FR 67916, published October 28, 2026) is effective
December 28, 2026 except amendatory instructions 7, 10, and 12, which are
effective January 1, 2027. Instruction 11 takes effect December 28, 2026 and
removes 45 CFR 170.315(b)(11)(ii)(B) and (b)(11)(iv) through (vi). Those
seven mapping strings must keep the historical citation and must mark it as
removed or superseded, so none appear as an unmarked current requirement on
or after December 28, 2026.

Run from the repo root:

  python3 build/test_hti5_live_healthcare.py
"""

from __future__ import annotations

import copy
import json
import os
import re
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")

ONC_HTI1_ID = "onc-hti-1"
FR_CITE = "91 FR 67916"
EFFECTIVE_DATE = "December 28, 2026"
NOT_CONFIRMED = "not confirmed"

# Seven live healthcare controls whose onc_hti1 mapping cites a paragraph
# Instruction 11 removes. Do not include SRF-L2-DEV-001, SRF-L2-DEV-002, or
# SRF-L5-DEV-001 (those cite (b)(11)(i), (ii), or (iii)).
REMOVED_CONTROL_IDS = (
    "SRF-L1-HOR-002",
    "SRF-L2-VV-001",
    "SRF-L2-PMS-001",
    "SRF-L3-DEV-002",
    "SRF-L3-PMS-001",
    "SRF-L5-VV-001",
    "SRF-L5-PMS-001",
)

# Matches (iv), (v), and (vi), including (vi)(A). Does not match (i), (ii),
# or (iii).
REMOVED_PARAGRAPH_RE = re.compile(
    r"170\.315\(b\)\(11\)\((iv|vi|v)\)"
)

# Marker that must appear on every mapping that cites a removed paragraph.
REMOVAL_MARKER_RE = re.compile(
    r"removed/superseded effective December 28, 2026.+91 FR 67916",
    re.DOTALL,
)


def load_json(name: str) -> dict:
    path = os.path.join(DATA, name)
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def onc_hti1_item(regulations: dict) -> dict:
    for item in regulations.get("items") or []:
        if isinstance(item, dict) and item.get("id") == ONC_HTI1_ID:
            return item
    raise AssertionError("data/regulations.json has no onc-hti-1 item")


def item_blob(item: dict) -> str:
    return json.dumps(item, ensure_ascii=True)


def check_onc_hti1_register(item: dict) -> list[str]:
    """Return failure messages if the onc-hti-1 row is stale or incomplete."""
    blob = item_blob(item)
    fails: list[str] = []
    if FR_CITE not in blob:
        fails.append("onc-hti-1 does not record 91 FR 67916")
    if EFFECTIVE_DATE not in blob:
        fails.append("onc-hti-1 does not record December 28, 2026")
    if NOT_CONFIRMED in blob.lower():
        fails.append('onc-hti-1 still says "not confirmed"')
    return fails


def onc_hti1_mapping(control: dict) -> str:
    mappings = control.get("mappings") or {}
    if not isinstance(mappings, dict):
        return ""
    return str(mappings.get("onc_hti1") or "")


def cites_removed_paragraph(value: str) -> bool:
    return bool(REMOVED_PARAGRAPH_RE.search(value or ""))


def has_removal_marker(value: str) -> bool:
    return bool(REMOVAL_MARKER_RE.search(value or ""))


def check_healthcare_removed_mappings(controls: list) -> list[str]:
    """Return failure messages for unmarked (iv) through (vi) mappings."""
    by_id = {c.get("id"): c for c in controls if isinstance(c, dict)}
    fails: list[str] = []
    cited: list[str] = []
    for control in controls:
        if not isinstance(control, dict):
            continue
        cid = control.get("id")
        value = onc_hti1_mapping(control)
        if not cites_removed_paragraph(value):
            continue
        cited.append(str(cid))
        if not has_removal_marker(value):
            fails.append(
                f"{cid} cites 45 CFR 170.315(b)(11)(iv), (v), or (vi) "
                "without a removed/superseded effective-date marker "
                "(December 28, 2026, 91 FR 67916)"
            )
    missing = [cid for cid in REMOVED_CONTROL_IDS if cid not in by_id]
    if missing:
        fails.append(
            "missing expected healthcare controls: " + ", ".join(missing)
        )
    for cid in REMOVED_CONTROL_IDS:
        control = by_id.get(cid)
        if not control:
            continue
        value = onc_hti1_mapping(control)
        if not cites_removed_paragraph(value):
            fails.append(
                f"{cid} no longer cites 45 CFR 170.315(b)(11)(iv), (v), or (vi)"
            )
        elif not has_removal_marker(value):
            # Already recorded in the scan above; keep a named-id line if the
            # scan missed it.
            named = f"{cid} cites"
            if not any(msg.startswith(named) for msg in fails):
                fails.append(
                    f"{cid} lost the removed/superseded effective-date marker"
                )
    extra = sorted(set(cited) - set(REMOVED_CONTROL_IDS))
    if extra:
        fails.append(
            "unexpected controls cite removed paragraphs (iv) through (vi): "
            + ", ".join(extra)
        )
    if len(set(cited)) != len(REMOVED_CONTROL_IDS) and not extra and not missing:
        fails.append(
            "expected exactly seven healthcare controls citing removed "
            "paragraphs (iv) through (vi); found "
            + ", ".join(cited)
        )
    return fails


def strip_removal_marker(value: str) -> str:
    """Drop the HTI-5 removal annotation while keeping the historical cite."""
    return re.sub(
        r"\s*\[removed/superseded[^\]]*\]\s*$",
        "",
        value or "",
    ).rstrip()


class Hti5LiveHealthcareTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.regulations = load_json("regulations.json")
        cls.healthcare = load_json("healthcare-controls.json")
        cls.controls = cls.healthcare.get("controls")
        if not isinstance(cls.controls, list):
            raise AssertionError("healthcare-controls.json has no controls array")
        cls.onc = onc_hti1_item(cls.regulations)

    def test_onc_hti1_records_hti5_final_rule(self):
        self.assertEqual(self.onc.get("id"), ONC_HTI1_ID)
        self.assertEqual(self.onc.get("mapping_key"), "onc_hti1")
        self.assertEqual(self.onc.get("source_kind"), "binding")
        self.assertEqual(self.onc.get("applicable_verticals"), ["healthcare"])
        self.assertEqual(self.onc.get("last_verified"), "2026-12-23")
        fails = check_onc_hti1_register(self.onc)
        self.assertEqual(fails, [], "; ".join(fails))

    def test_seven_removed_paragraph_mappings_are_marked(self):
        fails = check_healthcare_removed_mappings(self.controls)
        self.assertEqual(fails, [], "; ".join(fails))

    def test_mutation_register_not_confirmed_fails(self):
        mutated = copy.deepcopy(self.onc)
        mutated["scope"] = (
            "Federal Register effective timing for HTI-5 was not confirmed "
            "from the primary text in the December 2026 verification pass."
        )
        fails = check_onc_hti1_register(mutated)
        self.assertTrue(
            fails,
            "mutation of onc-hti-1 back to 'not confirmed' must fail the check",
        )
        self.assertTrue(
            any("not confirmed" in msg.lower() for msg in fails),
            fails,
        )

    def test_mutation_missing_fr_cite_fails(self):
        mutated = copy.deepcopy(self.onc)
        mutated["scope"] = mutated.get("scope", "").replace(FR_CITE, "FR cite omitted")
        fails = check_onc_hti1_register(mutated)
        self.assertTrue(fails, "dropping 91 FR 67916 must fail the check")

    def test_mutation_missing_effective_date_fails(self):
        mutated = copy.deepcopy(self.onc)
        mutated["scope"] = mutated.get("scope", "").replace(
            EFFECTIVE_DATE, "date omitted"
        )
        fails = check_onc_hti1_register(mutated)
        self.assertTrue(
            fails,
            "dropping December 28, 2026 must fail the check",
        )

    def test_mutation_each_of_seven_mappings_losing_marker_fails(self):
        by_id = {c.get("id"): c for c in self.controls}
        for cid in REMOVED_CONTROL_IDS:
            mutated_controls = copy.deepcopy(self.controls)
            target = None
            for control in mutated_controls:
                if control.get("id") == cid:
                    target = control
                    break
            self.assertIsNotNone(target, f"{cid} missing from healthcare controls")
            original = onc_hti1_mapping(by_id[cid])
            stripped = strip_removal_marker(original)
            self.assertNotEqual(
                stripped,
                original,
                f"{cid} mapping has no removal marker to strip",
            )
            target["mappings"]["onc_hti1"] = stripped
            fails = check_healthcare_removed_mappings(mutated_controls)
            self.assertTrue(
                fails,
                f"stripping the removal marker from {cid} must fail the check",
            )


if __name__ == "__main__":
    unittest.main()
