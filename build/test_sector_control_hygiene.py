#!/usr/bin/env python3
"""Zero-token hygiene checks for S28 D5 sector control source JSON.

Kanban card S28 Owner Decision D5(b): finance thresholds must carry
param_type, and manufacturing mapping_status_note must not sit inside
mappings as if it were a regulation driver.

Run from the repo root:

  python3 build/test_sector_control_hygiene.py
"""

from __future__ import annotations

import json
import os
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")

# Observed param_type values across sector control files and S28 Rev 2.
ALLOWED_PARAM_TYPES = frozenset({
    "verification",
    "zero-tolerance",
    "tier-configurable",
    "tier-defined",
    "fixed",
})


def load_controls(name: str) -> list[dict]:
    path = os.path.join(DATA, name)
    with open(path, encoding="utf-8") as fh:
        doc = json.load(fh)
    controls = doc.get("controls")
    if not isinstance(controls, list):
        raise AssertionError(f"{name} has no controls array")
    return controls


class SectorControlHygieneTest(unittest.TestCase):
    def test_finance_thresholds_have_param_type(self):
        missing = []
        invalid = []
        for control in load_controls("finance-controls.json"):
            cid = control.get("id")
            threshold = control.get("threshold")
            if not isinstance(threshold, dict):
                continue
            param_type = threshold.get("param_type")
            if not param_type:
                missing.append(cid)
                continue
            if param_type not in ALLOWED_PARAM_TYPES:
                invalid.append((cid, param_type))
        self.assertEqual(
            missing,
            [],
            "finance controls with a threshold object missing "
            "threshold.param_type: " + ", ".join(str(x) for x in missing),
        )
        self.assertEqual(
            invalid,
            [],
            "finance threshold.param_type values outside the S28 enum: "
            + ", ".join(f"{cid}={ptype}" for cid, ptype in invalid),
        )

    def test_manufacturing_mapping_status_note_not_in_mappings(self):
        inside = []
        empty = []
        for control in load_controls("manufacturing-controls.json"):
            cid = control.get("id")
            mappings = control.get("mappings") or {}
            if isinstance(mappings, dict) and "mapping_status_note" in mappings:
                inside.append(cid)
            note = control.get("mapping_status_note")
            if note is not None and (not isinstance(note, str) or not note.strip()):
                empty.append(cid)
        self.assertEqual(
            inside,
            [],
            "manufacturing controls with mapping_status_note inside mappings: "
            + ", ".join(str(x) for x in inside),
        )
        self.assertEqual(
            empty,
            [],
            "manufacturing controls with empty control-level "
            "mapping_status_note: " + ", ".join(str(x) for x in empty),
        )


if __name__ == "__main__":
    unittest.main()
