#!/usr/bin/env python3
"""Report legacy accountability cells whose persona is not on a linked control.

This script is report-only. It informs the future item B-F1. It is not a
build gate, it is not a continuous-integration check, and a mismatch does
not fail the process. Exit status is 0 after the files are read.

A cell counts as outside the site mapping when its persona is not among the
accountable_by_model values of the row's related_controls for that operating
model. The script does not change data.
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "build"))

from accountable_models import CONTROL_SOURCES  # noqa: E402

MODELS = ("AI-SaaS", "AI-PaaS", "Agent-PaaS", "IaaS")
STATUS = "legacy-derived-summary"


def load_controls():
    by_full = {}
    for vertical in CONTROL_SOURCES:
        path = ROOT / "data" / f"{vertical}-controls.json"
        doc = json.loads(path.read_text(encoding="utf-8"))
        for control in doc.get("controls", []):
            by_full[f"srf.control.{vertical}.{control['id']}"] = control
    return by_full


def main():
    threats = json.loads((ROOT / "data" / "threats.json").read_text(encoding="utf-8"))
    controls = load_controls()
    rows = threats.get("threats", [])
    labelled = 0
    cells = 0
    outside = []
    no_mapping = []
    unlabelled = []
    for threat in rows:
        if threat.get("accountability_status") != STATUS or not isinstance(threat.get("accountability"), dict):
            if "accountability" in threat or "accountability_status" in threat:
                unlabelled.append(threat.get("id"))
            continue
        labelled += 1
        acc = threat["accountability"]
        for model in MODELS:
            cell = acc.get(model) or {}
            if not isinstance(cell, dict):
                continue
            persona = cell.get("accountable_persona")
            if not persona:
                continue
            cells += 1
            linked = []
            for control_id in threat.get("related_controls") or []:
                owners = (controls.get(control_id) or {}).get("accountable_by_model") or {}
                if model in owners:
                    linked.append(owners[model])
            if not linked:
                no_mapping.append(f"{threat['id']} {model}")
            elif persona not in linked:
                outside.append(f"{threat['id']} {model} {persona}")

    print("legacy accountability report (report-only, not a build gate)")
    print(f"rows: {len(rows)}")
    print(f"rows labelled {STATUS}: {labelled}")
    print(f"cells checked: {cells}")
    print(f"cells whose persona is not among the site mappings of related_controls: {len(outside)}")
    print(f"cells with no site persona mapping on a linked control in that model: {len(no_mapping)}")
    if unlabelled:
        print("rows with accountability data that is not labelled: " + ", ".join(unlabelled))
    if outside:
        print("outside the site mapping:")
        for line in outside:
            print("  " + line)
    if no_mapping:
        print("no linked site mapping in that model:")
        for line in no_mapping:
            print("  " + line)
    print("B-F1 remains a separate future item. This report does not pass or fail a build.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:  # noqa: BLE001
        print("report could not be read: " + str(exc), file=sys.stderr)
        sys.exit(1)
