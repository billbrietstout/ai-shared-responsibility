#!/usr/bin/env python3
"""Validate canonical decisions and the generated ROCA to OpenCRE crosswalk."""
from __future__ import annotations

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import roca_opencre_lib as lib  # noqa: E402

try:
    from jsonschema import Draft202012Validator
except ImportError:
    Draft202012Validator = None


def load_schema(rel: str):
    return lib.load_json(rel)


def main() -> int:
    if Draft202012Validator is None:
        print("FAIL: jsonschema is not installed")
        return 1
    mappings_schema = load_schema("schemas/roca-opencre-mappings.schema.json")
    crosswalk_schema = load_schema("schemas/roca-opencre-crosswalk.schema.json")
    Draft202012Validator.check_schema(mappings_schema)
    Draft202012Validator.check_schema(crosswalk_schema)
    mappings_validator = Draft202012Validator(mappings_schema)
    crosswalk_validator = Draft202012Validator(crosswalk_schema)
    sources = lib.load_sources()
    pointer_index = lib.cre_pointer_index(sources["enriched"])
    decision_errors = lib.validate_decisions(sources["decisions_doc"], sources, mappings_validator)
    crosswalk = lib.load_json("export/roca-opencre-crosswalk.json")
    crosswalk_errors = lib.validate_crosswalk(crosswalk, sources, pointer_index, crosswalk_validator)
    for decision in sources["decisions_doc"].get("decisions") or []:
        crosswalk_errors.extend(lib.retired_live_errors(decision, sources))
    errors = decision_errors + crosswalk_errors
    if errors:
        for item in errors:
            loc = f" ({item['path']})" if item.get("path") else ""
            print(f"{item['code']}: {item['message']}{loc}")
        print(f"FAIL: {len(errors)} validation error(s)")
        return 1
    print(
        f"OK: decisions and crosswalk valid, {len(crosswalk['records'])} records, "
        f"coverage={crosswalk['coverage_summary']['by_status']}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
