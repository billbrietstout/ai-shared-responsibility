#!/usr/bin/env python3
"""Live Office of the National Coordinator for Health Information Technology
(ONC) Health Data, Technology, and Interoperability (HTI-5) checks for the
eleven healthcare controls affected by Instruction 11 of 91 FR 67916, plus
the onc-hti-1 row in data/regulations.json.

The HTI-5 final rule (91 FR 67916, published October 28, 2026) is effective
December 28, 2026 except amendatory instructions 7, 10, and 12, which are
effective January 1, 2027. Instruction 11 takes effect December 28, 2026 and
removes 45 Code of Federal Regulations (CFR) 170.315(b)(11)(ii)(B) and
(b)(11)(iv) through (vi). Seven mapping strings cite those removed paragraphs
and must keep the historical citation with a removed or superseded marker.
Four more mappings cite (i), (ii), or (iii) for training data, bias, fairness,
or source attributes; those paragraphs do not contain that content, and
Instruction 11 does not add it back. Those four must flag the mislocated
paragraph and mark the described content removed or superseded.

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
# Instruction 11 removes.
REMOVED_CONTROL_IDS = (
    "SRF-L1-HOR-002",
    "SRF-L2-VV-001",
    "SRF-L2-PMS-001",
    "SRF-L3-DEV-002",
    "SRF-L3-PMS-001",
    "SRF-L5-VV-001",
    "SRF-L5-PMS-001",
)

# Four live healthcare controls that cite (i), (ii), or (iii) for content
# that lived in (iv) through (vi). Defect D1 (Research Lead Revision 5).
MISLOCATED_CONTROL_IDS = (
    "SRF-L2-DEV-001",
    "SRF-L2-DEV-002",
    "SRF-L2-VV-002",
    "SRF-L5-DEV-001",
)

ALL_MARKED_CONTROL_IDS = REMOVED_CONTROL_IDS + MISLOCATED_CONTROL_IDS

MISLOCATED_MAPPINGS = {
    "SRF-L2-DEV-001": (
        "§170.315(b)(11)(iii): Training data description "
        "[mislocated paragraph: (iii) covers selecting interventions; "
        "described content removed/superseded effective December 28, 2026 "
        "by ONC HTI-5, 91 FR 67916, Instruction 11]"
    ),
    "SRF-L2-DEV-002": (
        "§170.315(b)(11)(ii): Inclusivity and bias description "
        "[mislocated paragraph: (ii) covers configuration and user feedback; "
        "described content removed/superseded effective December 28, 2026 "
        "by ONC HTI-5, 91 FR 67916, Instruction 11]"
    ),
    "SRF-L2-VV-002": (
        "§170.315(b)(11)(ii): Bias description and fairness "
        "[mislocated paragraph: (ii) covers configuration and user feedback; "
        "described content removed/superseded effective December 28, 2026 "
        "by ONC HTI-5, 91 FR 67916, Instruction 11]"
    ),
    "SRF-L5-DEV-001": (
        "§170.315(b)(11)(i): DSI source attributes disclosure "
        "[mislocated paragraph: (i) covers when an intervention appears to a user; "
        "described content removed/superseded effective December 28, 2026 "
        "by ONC HTI-5, 91 FR 67916, Instruction 11]"
    ),
}

# Matches (iv), (v), and (vi), including (vi)(A). Does not match (i), (ii),
# or (iii).
REMOVED_PARAGRAPH_RE = re.compile(
    r"170\.315\(b\)\(11\)\((iv|vi|v)\)"
)

# Marker that must appear on every mapping that cites a removed paragraph
# or mislocated described content.
REMOVAL_MARKER_RE = re.compile(
    r"removed/superseded effective December 28, 2026.+91 FR 67916",
    re.DOTALL,
)

MISLOCATED_MARKER_RE = re.compile(r"mislocated paragraph")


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


def has_mislocated_marker(value: str) -> bool:
    return bool(MISLOCATED_MARKER_RE.search(value or ""))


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


def check_healthcare_mislocated_mappings(controls: list) -> list[str]:
    """Return failure messages for the four Defect D1 mislocated mappings."""
    by_id = {c.get("id"): c for c in controls if isinstance(c, dict)}
    fails: list[str] = []
    missing = [cid for cid in MISLOCATED_CONTROL_IDS if cid not in by_id]
    if missing:
        fails.append(
            "missing expected mislocated healthcare controls: "
            + ", ".join(missing)
        )
    for cid in MISLOCATED_CONTROL_IDS:
        control = by_id.get(cid)
        if not control:
            continue
        value = onc_hti1_mapping(control)
        expected = MISLOCATED_MAPPINGS[cid]
        if not has_mislocated_marker(value):
            fails.append(
                f"{cid} does not flag the mislocated paragraph in mappings.onc_hti1"
            )
        if not has_removal_marker(value):
            fails.append(
                f"{cid} does not mark described content removed/superseded "
                "effective December 28, 2026 (91 FR 67916, Instruction 11)"
            )
        if value != expected:
            fails.append(
                f"{cid} mappings.onc_hti1 does not match the approved "
                "mislocated-paragraph citation"
            )
    return fails


def check_healthcare_hti5_mappings(controls: list) -> list[str]:
    """Return failure messages for all eleven HTI-5 live healthcare mappings."""
    return (
        check_healthcare_removed_mappings(controls)
        + check_healthcare_mislocated_mappings(controls)
    )


def strip_removal_marker(value: str) -> str:
    """Drop the HTI-5 annotation while keeping the historical cite."""
    return re.sub(
        r"\s*\[[^\]]*\]\s*$",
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
        cls.hierarchy = load_json("moral-regulatory-hierarchy.json")
        reqs = cls.hierarchy.get("requirements")
        if not isinstance(reqs, list):
            raise AssertionError(
                "moral-regulatory-hierarchy.json has no requirements array"
            )
        cls.reqs = {
            row.get("id"): row for row in reqs if isinstance(row, dict)
        }

    def test_onc_hti1_records_hti5_final_rule(self):
        self.assertEqual(self.onc.get("id"), ONC_HTI1_ID)
        self.assertEqual(self.onc.get("mapping_key"), "onc_hti1")
        self.assertEqual(self.onc.get("source_kind"), "binding")
        self.assertEqual(self.onc.get("applicable_verticals"), ["healthcare"])
        self.assertEqual(self.onc.get("last_verified"), "2026-12-24")
        fails = check_onc_hti1_register(self.onc)
        self.assertEqual(fails, [], "; ".join(fails))

    def test_seven_removed_paragraph_mappings_are_marked(self):
        fails = check_healthcare_removed_mappings(self.controls)
        self.assertEqual(fails, [], "; ".join(fails))

    def test_four_mislocated_mappings_are_marked(self):
        fails = check_healthcare_mislocated_mappings(self.controls)
        self.assertEqual(fails, [], "; ".join(fails))

    def test_eleven_hti5_mappings_are_marked(self):
        fails = check_healthcare_hti5_mappings(self.controls)
        self.assertEqual(fails, [], "; ".join(fails))
        self.assertEqual(len(ALL_MARKED_CONTROL_IDS), 11)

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

    def test_mutation_each_of_eleven_mappings_losing_marker_fails(self):
        by_id = {c.get("id"): c for c in self.controls}
        for cid in ALL_MARKED_CONTROL_IDS:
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
            fails = check_healthcare_hti5_mappings(mutated_controls)
            self.assertTrue(
                fails,
                f"stripping the removal marker from {cid} must fail the check",
            )

    def test_b11_requirement_records_keep_ids_and_citations(self):
        expected = {
            "onc-hti-1.b11": "45 CFR 170.315(b)(11)",
            "onc-hti-1.b11-i": "45 CFR 170.315(b)(11)(i)",
            "onc-hti-1.b11-ii": "45 CFR 170.315(b)(11)(ii)",
            "onc-hti-1.b11-iii": "45 CFR 170.315(b)(11)(iii)",
            "onc-hti-1.b11-iv": "45 CFR 170.315(b)(11)(iv)",
            "onc-hti-1.b11-v": "45 CFR 170.315(b)(11)(v)",
            "onc-hti-1.b11-vi": "45 CFR 170.315(b)(11)(vi)",
            "onc-hti-1.d2": "45 CFR 170.315(d)(2)",
            "onc-hti-1.g10": "45 CFR 170.315(g)(10)",
        }
        for rid, citation in expected.items():
            row = self.reqs.get(rid)
            self.assertIsNotNone(row, f"missing requirement {rid}")
            self.assertEqual(row.get("id"), rid)
            self.assertEqual(row.get("citation"), citation)
            self.assertNotIn("effective_from", row)
            self.assertNotIn("effective_until", row)
            self.assertNotIn("superseded_by", row)
            self.assertNotIn("lifecycle_status", row)

    def test_b11_parent_and_removed_paragraphs_record_dec28_notes(self):
        parent = self.reqs["onc-hti-1.b11"]
        self.assertIn(
            "45 CFR 170.315(b)(11) is the decision support interventions",
            parent.get("summary") or "",
        )
        for rid in (
            "onc-hti-1.b11",
            "onc-hti-1.b11-iv",
            "onc-hti-1.b11-v",
            "onc-hti-1.b11-vi",
        ):
            blob = item_blob(self.reqs[rid])
            self.assertIn("Instruction 11", blob)
            self.assertIn(FR_CITE, blob)
            self.assertIn(EFFECTIVE_DATE, blob)
            self.assertIn("December 27, 2026", blob)
            self.assertIn("removes paragraphs", blob.lower())
            self.assertIn("91 FR 81404", blob)
            self.assertIn("does not alter 45 CFR 170.315(b)(11)", blob)

    def test_b11_ii_and_iii_record_instruction_11_revisions(self):
        ii = self.reqs["onc-hti-1.b11-ii"]
        iii = self.reqs["onc-hti-1.b11-iii"]
        self.assertIn(
            "transition-of-care or referral summary",
            ii.get("summary") or "",
        )
        self.assertIn("(b)(11)(ii)(B)", item_blob(ii))
        self.assertIn("redesignates paragraph (b)(11)(ii)(C)", item_blob(ii))
        self.assertIn(EFFECTIVE_DATE, item_blob(ii))
        self.assertIn("drug-drug and drug-allergy", iii.get("summary") or "")
        self.assertIn("(b)(11)(iii) introductory text", item_blob(iii))
        self.assertIn("(b)(11)(iii)(B)", item_blob(iii))
        self.assertIn(EFFECTIVE_DATE, item_blob(iii))

    def test_unchanged_b11_i_d2_g10_are_not_retired(self):
        i = self.reqs["onc-hti-1.b11-i"]
        d2 = self.reqs["onc-hti-1.d2"]
        g10 = self.reqs["onc-hti-1.g10"]
        self.assertEqual(i.get("title"), "Decision support intervention interaction")
        self.assertEqual(d2.get("title"), "Auditable events and tamper-resistance")
        self.assertEqual(
            g10.get("title"),
            "Standardized API for patient and population services",
        )
        for row in (i, d2, g10):
            blob = item_blob(row)
            self.assertNotIn("Instruction 11", blob)
            self.assertNotIn("retired", (row.get("summary") or "").lower())

    def test_onc_hti1_scope_records_correction_notice_without_rewriting_b11(self):
        scope = self.onc.get("scope") or ""
        self.assertIn("91 FR 81404", scope)
        self.assertIn("170.405", scope)
        self.assertIn("does not alter 45 CFR 170.315(b)(11)", scope)
        self.assertIn("December 27, 2026", scope)
        self.assertIn("(d)(2), or (g)(10)", scope)


if __name__ == "__main__":
    unittest.main()
