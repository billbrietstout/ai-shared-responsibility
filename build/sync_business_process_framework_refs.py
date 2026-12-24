#!/usr/bin/env python3
"""Project business-process mappings into threat-model examples.

Writes system.framework_references on tools/threat-model/example-*.json,
updates YAML without stripping comments, and keeps inline JSON in
tools/threat-model/index.html in sync.

  python3 build/sync_business_process_framework_refs.py
  python3 build/sync_business_process_framework_refs.py --check
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TM_DIR = os.path.join(ROOT, "tools", "threat-model")
MAPPINGS = os.path.join(ROOT, "data", "business-process-framework-mappings.json")
INDEX = os.path.join(TM_DIR, "index.html")
TM_VERSION = "0.2.0-draft"
LEGAL_DISCLAIMER_COMMENT = "no legal source was checked. Not legal advice."

SLUGS = [
    "case",
    "case-saas",
    "h2r",
    "i2r",
    "l2o",
    "o2c",
    "p2f",
    "p2p",
    "q2a",
    "r2f",
    "r2r",
]
HTML_IDS = {
    "o2c": "example-data",
    "p2p": "example-data-p2p",
    "h2r": "example-data-h2r",
    "r2r": "example-data-r2r",
    "case": "example-data-case",
    "case-saas": "example-data-case-saas",
    "l2o": "example-data-l2o",
    "i2r": "example-data-i2r",
    "q2a": "example-data-q2a",
    "r2f": "example-data-r2f",
    "p2f": "example-data-p2f",
}
FIELDS = [
    "framework_id",
    "edition",
    "objective_or_principle_id",
    "public_title",
    "source_anchor",
    "correspondence_type",
    "rationale_note",
    "provenance",
    "watchlist_flag",
    "watchlist_note",
    "watchlist_reviewed_on",
    "lifecycle_status",
    "effective_date",
    "verified_on",
]


def detect_indent(text: str) -> int:
    if text.startswith("{\n  "):
        return 2
    return 1


def dump_json(path: str, data: dict) -> None:
    indent = 1
    if os.path.isfile(path):
        indent = detect_indent(open(path, encoding="utf-8").read())
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(data, fh, indent=indent, ensure_ascii=False)
        fh.write("\n")


def project(mappings: list[dict], system_id: str) -> list[dict]:
    out = []
    for m in mappings:
        if m.get("target_kind") != "business_process":
            continue
        if m.get("system_id") != system_id:
            continue
        if m.get("lifecycle_status") != "active":
            continue
        out.append({k: m.get(k) for k in FIELDS})
    return out


def apply_to_model(model: dict, refs: list[dict]) -> dict:
    model["tm_schema_version"] = TM_VERSION
    model.setdefault("system", {})["framework_references"] = refs
    return model


def dump_framework_block(refs: list[dict]) -> str:
    dumped = yaml.safe_dump(
        {"framework_references": refs},
        sort_keys=False,
        allow_unicode=True,
        default_flow_style=False,
        width=10000,
    ).rstrip() + "\n"
    return "".join("  " + line if line.strip() else line for line in dumped.splitlines(True))


def comment_lines(text: str) -> list[str]:
    return [ln for ln in text.splitlines() if ln.lstrip().startswith("#")]


def splice_framework_refs(text: str, refs: list[dict]) -> str:
    """Insert or replace system.framework_references without rewriting comments."""
    block = dump_framework_block(refs)
    if not block.endswith("\n"):
        block += "\n"
    lines = text.splitlines(keepends=True)
    start = None
    end = None
    for i, line in enumerate(lines):
        if line.startswith("  framework_references:"):
            start = i
            continue
        if start is not None and end is None:
            if line.startswith("  -") or line.startswith("    ") or not line.strip():
                continue
            end = i
            break
    if start is not None:
        if end is None:
            end = len(lines)
        lines[start:end] = [block]
        out = "".join(lines)
    else:
        inserted = False
        out_lines = []
        for line in lines:
            out_lines.append(line)
            if not inserted and line.startswith("  overlays_enabled:"):
                out_lines.append(block)
                inserted = True
        if not inserted:
            raise SystemExit("could not find overlays_enabled to insert framework_references")
        out = "".join(out_lines)
    out = re.sub(
        r"^tm_schema_version:.*$",
        f"tm_schema_version: {TM_VERSION}",
        out,
        count=1,
        flags=re.M,
    )
    return out


def replace_script(html: str, script_id: str, data: dict) -> str:
    dumped = json.dumps(data, indent=1, ensure_ascii=False)
    pattern = re.compile(
        rf'(<script type="application/json" id="{re.escape(script_id)}">)(.*?)(</script>)',
        re.DOTALL,
    )
    new_html, n = pattern.subn(
        lambda m: m.group(1) + "\n" + dumped + "\n" + m.group(3),
        html,
        count=1,
    )
    if n != 1:
        raise SystemExit(f"could not replace script id={script_id}")
    return new_html


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    mappings = json.load(open(MAPPINGS, encoding="utf-8"))["mappings"]
    html = open(INDEX, encoding="utf-8").read()
    drift = []
    for slug in SLUGS:
        jpath = os.path.join(TM_DIR, f"example-{slug}.json")
        ypath = os.path.join(TM_DIR, f"example-{slug}.yaml")
        current = json.load(open(jpath, encoding="utf-8"))
        refs = project(mappings, current["system"]["id"])
        updated = apply_to_model(json.loads(json.dumps(current)), refs)
        y_text = open(ypath, encoding="utf-8").read()
        if args.check:
            if current != updated:
                drift.append(f"example-{slug}.json")
            yx = yaml.safe_load(y_text)
            if yx != updated:
                drift.append(f"example-{slug}.yaml")
            if slug == "o2c" and LEGAL_DISCLAIMER_COMMENT not in y_text:
                drift.append("example-o2c.yaml missing legal disclaimer comment")
            continue
        dump_json(jpath, updated)
        before_comments = comment_lines(y_text)
        new_yaml = splice_framework_refs(y_text, refs)
        after_comments = comment_lines(new_yaml)
        if before_comments != after_comments:
            raise SystemExit(
                f"example-{slug}.yaml comments changed during sync "
                f"({len(before_comments)} -> {len(after_comments)})"
            )
        if yaml.safe_load(new_yaml) != updated:
            raise SystemExit(f"example-{slug}.yaml parse no longer matches JSON")
        with open(ypath, "w", encoding="utf-8") as fh:
            fh.write(new_yaml if new_yaml.endswith("\n") else new_yaml + "\n")
        html = replace_script(html, HTML_IDS[slug], updated)

    if args.check:
        if drift:
            print("ERROR: framework_references drift:", ", ".join(drift))
            return 1
        print("OK: example JSON/YAML match canonical mappings")
        return 0

    html = html.replace(
        'tm_schema_version: "0.1.0-draft"',
        'tm_schema_version: "0.2.0-draft"',
    )
    html = html.replace(
        "/* Threat model engine. Pure functions, no DOM. DRAFT 0.1.0, Nov 16, 2026 (PT). */",
        "/* Threat model engine. Pure functions, no DOM. DRAFT 0.2.0, Nov 16, 2026 (PT). */",
    )
    open(INDEX, "w", encoding="utf-8").write(html)
    print("wrote example JSON, YAML, and index.html projections")
    return 0


if __name__ == "__main__":
    sys.exit(main())
