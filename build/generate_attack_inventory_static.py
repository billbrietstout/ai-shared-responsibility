#!/usr/bin/env python3
"""Write the Attack Inventory provenance line and catalog table.

Reads data/attack-inventory.json and rewrites two regions in
framework/attack-inventory/index.html:

- <!-- provenance:start --> the version, update date, and catalog retrieval dates
- <!-- catalog-rows:start --> the catalog version rows, including each SHA-256

The HTML is static. This script does not fill those regions with a browser script.
Dates and hashes are read from the JSON. They are not typed into the page.

Usage:
    python3 build/generate_attack_inventory_static.py
    python3 build/generate_attack_inventory_static.py --check
"""

import html
import json
import re
import sys
from pathlib import Path

from s87_external_link_utils import add_external_link_rel

ROOT = Path(__file__).resolve().parents[1]
INVENTORY_PATH = ROOT / "data" / "attack-inventory.json"
PAGE_PATH = ROOT / "framework" / "attack-inventory" / "index.html"

MONTHS = (
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
)


def fail(message):
    print(message, file=sys.stderr)
    raise SystemExit(1)


def esc(value, quote=False):
    return html.escape("" if value is None else str(value), quote=quote)


def long_date(iso, label):
    parts = str(iso).split("-")
    if len(parts) != 3 or not all(part.isdigit() for part in parts):
        fail(f"{label} is not YYYY-MM-DD: {iso}")
    year, month, day = (int(part) for part in parts)
    if month < 1 or month > 12:
        fail(f"{label} month is outside 1 to 12: {iso}")
    return f"{MONTHS[month - 1]} {day}, {year}"


def join_dates(dates):
    shown = [long_date(value, "catalog retrieved_on") for value in dates]
    if len(shown) == 1:
        return shown[0]
    if len(shown) == 2:
        return f"{shown[0]} and {shown[1]}"
    return ", ".join(shown[:-1]) + ", and " + shown[-1]


def replace_region(text, start, end, body):
    pattern = re.compile(
        r"(^[ \t]*)" + re.escape(start) + r"\n.*?\n\1" + re.escape(end),
        re.S | re.M,
    )

    def repl(match):
        pad = match.group(1)
        lines = []
        for line in body.split("\n"):
            lines.append(pad + line if line else "")
        inner = "\n".join(lines)
        return f"{pad}{start}\n{inner}\n{pad}{end}"

    new, count = pattern.subn(repl, text, count=1)
    if count != 1:
        fail(f"{PAGE_PATH.name} is missing the {start} markers")
    return new


def provenance(doc):
    version = doc.get("inventory_version")
    updated = doc.get("updated")
    if not version or not updated:
        fail("inventory_version or updated is missing")
    retrieved = []
    for key, catalog in (doc.get("catalogs") or {}).items():
        value = catalog.get("retrieved_on")
        if not value:
            fail(f"catalogs.{key}.retrieved_on is missing")
        if value not in retrieved:
            retrieved.append(value)
    retrieved.sort()
    sentence = (
        f"Version {version}, updated {long_date(updated, 'updated')}. "
        f"Catalog pins were retrieved on {join_dates(retrieved)}. "
    )
    link = (
        '<a href="/data/attack-inventory.json">'
        "Changelog, versions, and check methods are in the data file</a>."
    )
    return esc(sentence) + link


def pin_text(key, catalog):
    digest = catalog.get("content_sha256")
    if digest:
        return "sha256 " + digest
    commit = catalog.get("source_commit")
    if commit:
        return "commit " + commit
    retrieved = catalog.get("retrieved_on")
    if not retrieved:
        fail(f"catalogs.{key} has no content_sha256, source_commit, or retrieved_on")
    return "page retrieved " + retrieved


def catalog_rows(doc):
    catalogs = doc.get("catalogs") or {}
    if not catalogs:
        fail("catalogs is empty")
    rows = []
    for key, catalog in catalogs.items():
        name = catalog.get("name")
        version = catalog.get("version")
        released = catalog.get("released")
        source = catalog.get("source_url")
        if not name or version in (None, "") or released in (None, "") or not source:
            fail(f"catalogs.{key} is missing name, version, released, or source_url")
        newer = catalog.get("newer_release_seen") or {}
        extra = ""
        if newer:
            extra = (
                "<br />Newer release seen: "
                + esc(newer.get("version"))
                + ", "
                + esc(newer.get("cited_ids_changed"))
                + " cited ids changed."
            )
        rows.append(
            "<tr>"
            f'<td><a href="{esc(source, True)}">{esc(name)}</a></td>'
            f"<td>{esc(version)}</td>"
            f"<td>{esc(released)}</td>"
            f'<td><span class="mono">{esc(pin_text(key, catalog))}</span>{extra}</td>'
            "</tr>"
        )
    return add_external_link_rel("\n".join(rows))


def main():
    check = "--check" in sys.argv
    doc = json.loads(INVENTORY_PATH.read_text(encoding="utf-8"))
    page = PAGE_PATH.read_text(encoding="utf-8")
    page = replace_region(page, "<!-- provenance:start -->", "<!-- provenance:end -->", provenance(doc))
    page = replace_region(
        page, "<!-- catalog-rows:start -->", "<!-- catalog-rows:end -->", catalog_rows(doc)
    )
    current = PAGE_PATH.read_text(encoding="utf-8")
    if check:
        if page != current:
            fail(
                "framework/attack-inventory/index.html provenance or catalog rows are out of date. "
                "Run python3 build/generate_attack_inventory_static.py"
            )
        print("CHECK OK")
        return
    PAGE_PATH.write_text(page, encoding="utf-8")
    print(f"Wrote provenance and catalog rows into {PAGE_PATH.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
