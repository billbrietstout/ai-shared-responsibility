#!/usr/bin/env python3
"""Deterministic OpenCRE catalog generator.

Reads the held snapshot under .github/opencre-snapshots/ and
data/opencre-enrichment.json, then writes:

  export/opencre-enriched.json
  export/opencre-compact.json

Same input gives byte-identical output. Dates come from the snapshot
manifest, never from the local clock or timezone.

Usage:
    python3 build/generate_opencre_catalog.py
    python3 build/generate_opencre_catalog.py --check
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SNAPSHOTS = os.path.join(ROOT, ".github", "opencre-snapshots")
CURRENT_PATH = os.path.join(SNAPSHOTS, "current.json")
ENRICHMENT_PATH = os.path.join(ROOT, "data", "opencre-enrichment.json")
PERSONAS_PATH = os.path.join(ROOT, "data", "personas.json")
CROSSWALK_PATH = os.path.join(ROOT, "schemas", "opencre-relationship-crosswalk.json")
ENRICHED_OUT = os.path.join(ROOT, "export", "opencre-enriched.json")
COMPACT_OUT = os.path.join(ROOT, "export", "opencre-compact.json")
MANIFEST_NAME = "manifest.json"

CATALOG_VERSION = "0.1.0"
SCHEMA_VERSION = "0.1.0"
LICENSE_SPDX = "CC0-1.0"
LICENSE_SHA256 = "a2010f343487d3f7618affe54f789f5487602331c0a8d03f49e9a7c547cf0499"
OPENCRE_CODE_TAG = "v3.0.4"
OPENCRE_CODE_COMMIT = "95ace6b9c8fa06a2aa3681924274bb93b61963f7"
SOURCE_URL = "https://opencre.org/rest/v1/all_cres"
CSV_URL = "https://opencre.org/rest/v1/cre_csv"
CRE_ID_RE = re.compile(r"^(\d{3}-\d{3})$")
CRE_CELL_RE = re.compile(r"^(\d{3}-\d{3})\|")
PAGE_FILES = [
    "all_cres_page_01.json",
    "all_cres_page_02.json",
    "all_cres_page_03.json",
    "all_cres_page_04.json",
    "all_cres_page_05.json",
    "all_cres_page_06.json",
]
FORBIDDEN_LINK_FIELDS = ("section", "description")
ACCOUNTABILITY_KEY_STEMS = (
    "persona",
    "accountable",
    "responsible",
    "roca",
    "owner",
    "owned_by",
    "accountability",
    "authorized_by",
    "signs_residual_risk",
)

CHANGELOG = [
    {
        "date": "2026-12-26",
        "version": CATALOG_VERSION,
        "change_type": "minor",
        "summary": "Initial Open Common Requirement Enumeration (OpenCRE) catalog from the 26 December 2026 snapshot (pin pagination per_page=100, 6 pages).",
    }
]

SCOPE_NOTE = (
    "Mapping only; no accountability. This catalog lists Open Common Requirement "
    "Enumeration (OpenCRE) Common Requirement Enumeration (CRE) identifiers, official "
    "names, hierarchy paths, tags, and pointers to standards. It does not assign a "
    "Risk, Obligation, Control, Accountable (ROCA) role or a persona. Linked standard "
    "section text and linked document descriptions are omitted under the Creative "
    "Commons Zero (CC0) 1.0 field allowlist. 518 of 522 records in this snapshot "
    "carry tags. Four CREs have none: 077-235, 780-757, 173-554, 217-163."
)

COMPACT_SCOPE_NOTE = (
    "Each scope line is the published OpenCRE hierarchy path from the root, built "
    "from Contains and Is Part Of links. It is From OpenCRE, not Added by this site. "
    "This snapshot used pin pagination per_page=100 (6 pages). The live API default "
    "pagination is per_page=20 (27 pages)."
)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def read_bytes(path: str) -> bytes:
    with open(path, "rb") as fh:
        return fh.read()


def dump_pretty(obj) -> str:
    return json.dumps(obj, indent=2, ensure_ascii=False) + "\n"


def dump_minified(obj) -> str:
    return json.dumps(obj, separators=(",", ":"), ensure_ascii=False) + "\n"


def load_json(path: str):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def current_pointer() -> dict:
    return load_json(CURRENT_PATH)


def snapshot_dir() -> str:
    pointer = current_pointer()
    path = os.path.join(SNAPSHOTS, pointer["path"])
    if not os.path.isdir(path):
        raise SystemExit(f"snapshot folder missing: {path}")
    return path


def load_raw_pages(snap: str) -> list[dict]:
    pages = []
    for name in PAGE_FILES:
        path = os.path.join(snap, name)
        raw = read_bytes(path)
        pages.append({"name": name, "raw": raw, "sha256": sha256_bytes(raw), "body": json.loads(raw)})
    return pages


def extract_cre_records(pages: list[dict]) -> list[dict]:
    records = []
    seen = set()
    for page in pages:
        body = page["body"]
        if not isinstance(body, dict) or "data" not in body:
            raise SystemExit(f"{page['name']} is not an all_cres page object")
        for rec in body["data"]:
            cre_id = rec.get("id")
            if not CRE_ID_RE.match(cre_id or ""):
                raise SystemExit(f"invalid CRE id {cre_id!r} in {page['name']}")
            if cre_id in seen:
                raise SystemExit(f"duplicate CRE id {cre_id}")
            seen.add(cre_id)
            records.append(rec)
    records.sort(key=lambda rec: rec["id"])
    return records


def csv_cre_ids(snap: str) -> set[str]:
    text = read_bytes(os.path.join(snap, "cre_csv.csv")).decode("utf-8")
    ids = set()
    reader = csv.reader(io.StringIO(text))
    header = True
    for row in reader:
        if header:
            header = False
            continue
        for cell in row[:5]:
            match = CRE_CELL_RE.match(cell or "")
            if match:
                ids.add(match.group(1))
    return ids


def canonical_records_payload(records: list[dict]) -> bytes:
    return json.dumps(records, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def build_manifest(snap: str, pages: list[dict], records: list[dict], retrieved_on: str) -> dict:
    license_raw = read_bytes(os.path.join(snap, "LICENSE"))
    csv_raw = read_bytes(os.path.join(snap, "cre_csv.csv"))
    canonical = canonical_records_payload(records)
    json_ids = {rec["id"] for rec in records}
    csv_ids = csv_cre_ids(snap)
    pointer = current_pointer()
    return {
        "snapshot_id": pointer["snapshot_id"],
        "retrieved_on": retrieved_on,
        "source_urls": {
            "all_cres": SOURCE_URL,
            "cre_csv": CSV_URL,
            "license": "https://raw.githubusercontent.com/OWASP/OpenCRE/v3.0.4/LICENSE",
        },
        "pagination_pin": {"per_page": 100, "pages": 6},
        "pagination_api_default": {"per_page": 20, "pages": 27},
        "page_count": len(pages),
        "record_count": len(records),
        "json_cre_id_count": len(json_ids),
        "csv_cre_id_count": len(csv_ids),
        "cre_id_sets_match": json_ids == csv_ids,
        "pages": [
            {
                "file": page["name"],
                "source_url": f"{SOURCE_URL}?page={index}&per_page=100",
                "sha256": page["sha256"],
                "bytes": len(page["raw"]),
                "record_count": len(page["body"]["data"]),
            }
            for index, page in enumerate(pages, start=1)
        ],
        "cre_csv": {
            "file": "cre_csv.csv",
            "source_url": CSV_URL,
            "sha256": sha256_bytes(csv_raw),
            "bytes": len(csv_raw),
        },
        "canonical_sorted_serialization_sha256": sha256_bytes(canonical),
        "opencre_code_tag": OPENCRE_CODE_TAG,
        "opencre_code_commit": OPENCRE_CODE_COMMIT,
        "license_spdx": LICENSE_SPDX,
        "license_file": "LICENSE",
        "license_sha256": sha256_bytes(license_raw),
        "tags_present": sum(1 for rec in records if rec.get("tags")),
        "tags_absent_cre_ids": sorted(rec["id"] for rec in records if not rec.get("tags")),
        "h1_risk_acceptance": (
            "Bill Stout overrode review finding H1 on 25 December 2026 (t304u) "
            "and risk-accepted raw OpenCRE API snapshot storage in this public repository."
        ),
    }


def write_manifest(snap: str, manifest: dict) -> None:
    path = os.path.join(snap, MANIFEST_NAME)
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(dump_pretty(manifest))


def load_or_write_manifest(snap: str, pages: list[dict], records: list[dict], write: bool) -> dict:
    path = os.path.join(snap, MANIFEST_NAME)
    pointer = current_pointer()
    expected = build_manifest(snap, pages, records, pointer["retrieved_on"])
    if os.path.exists(path):
        existing = load_json(path)
        if existing != expected:
            if write:
                write_manifest(snap, expected)
            else:
                raise SystemExit("snapshot manifest does not match recomputed manifest")
        return expected
    if write:
        write_manifest(snap, expected)
        return expected
    raise SystemExit("snapshot manifest missing")


def validate_manifest(snap: str, pages: list[dict], records: list[dict], manifest: dict) -> None:
    if manifest.get("license_spdx") != LICENSE_SPDX:
        raise SystemExit("manifest license_spdx is not CC0-1.0")
    license_raw = read_bytes(os.path.join(snap, "LICENSE"))
    if sha256_bytes(license_raw) != LICENSE_SHA256:
        raise SystemExit("upstream LICENSE bytes changed")
    if manifest.get("license_sha256") != LICENSE_SHA256:
        raise SystemExit("manifest license_sha256 does not match known CC0-1.0 LICENSE")
    json_ids = {rec["id"] for rec in records}
    csv_ids = csv_cre_ids(snap)
    if json_ids != csv_ids:
        raise SystemExit(
            f"CRE ID set mismatch: json={len(json_ids)} csv={len(csv_ids)} "
            f"only_json={sorted(json_ids - csv_ids)[:8]} only_csv={sorted(csv_ids - json_ids)[:8]}"
        )
    if manifest["record_count"] != len(records):
        raise SystemExit("manifest record_count does not match loaded records")
    for page, entry in zip(pages, manifest["pages"]):
        if page["sha256"] != entry["sha256"]:
            raise SystemExit(f"SHA-256 mismatch for {page['name']}")
    canonical = sha256_bytes(canonical_records_payload(records))
    if manifest["canonical_sorted_serialization_sha256"] != canonical:
        raise SystemExit("canonical SHA-256 mismatch")


def cre_ref(doc: dict) -> dict:
    return {"cre_id": doc["id"], "official_name": doc["name"]}


def links_of(rec: dict, ltype: str, doctype: str | None = None) -> list[dict]:
    out = []
    seen = set()
    for link in rec.get("links") or []:
        if link.get("ltype") != ltype:
            continue
        doc = link.get("document") or {}
        if doctype and doc.get("doctype") != doctype:
            continue
        key = doc.get("id") or json.dumps(doc, sort_keys=True)
        if key in seen:
            continue
        seen.add(key)
        out.append(link)
    return out


def parent_map(records: list[dict]) -> dict[str, list[str]]:
    names = {rec["id"]: rec["name"] for rec in records}
    parents: dict[str, list[str]] = {rec["id"]: [] for rec in records}
    for rec in records:
        for link in links_of(rec, "Is Part Of", "CRE"):
            parent_id = link["document"]["id"]
            if parent_id in names:
                parents[rec["id"]].append(parent_id)
    for cre_id, items in parents.items():
        items.sort()
        if len(items) > 1:
            raise SystemExit(f"CRE {cre_id} has multiple Is Part Of parents: {items}")
    return parents


def hierarchy_path(cre_id: str, names: dict[str, str], parents: dict[str, list[str]]) -> str:
    chain = [cre_id]
    guard = set()
    current = cre_id
    while True:
        if current in guard:
            raise SystemExit(f"hierarchy cycle at {cre_id}")
        guard.add(current)
        plist = parents.get(current) or []
        if not plist:
            break
        current = plist[0]
        chain.append(current)
    chain.reverse()
    return " > ".join(names[item] for item in chain)


def upstream_links(rec: dict) -> list[dict]:
    out = []
    for link in rec.get("links") or []:
        doc = link.get("document") or {}
        if doc.get("doctype") == "CRE":
            continue
        item = {
            "name": doc.get("name") or "",
            "link_type": link.get("ltype") or "",
        }
        if doc.get("sectionID"):
            item["sectionID"] = doc["sectionID"]
        if doc.get("hyperlink"):
            item["hyperlink"] = doc["hyperlink"]
        if doc.get("doctype"):
            item["doctype"] = doc["doctype"]
        for forbidden in FORBIDDEN_LINK_FIELDS:
            if forbidden in item:
                raise SystemExit(f"forbidden field {forbidden} leaked into upstream_links")
        out.append(item)
    out.sort(key=lambda row: (row.get("name", ""), row.get("sectionID", ""), row.get("link_type", ""), row.get("hyperlink", "")))
    return out


def enrichment_by_id() -> dict[str, dict]:
    if not os.path.exists(ENRICHMENT_PATH):
        return {}
    payload = load_json(ENRICHMENT_PATH)
    return {row["cre_id"]: row for row in payload.get("records") or [] if row.get("cre_id")}


def build_site_synthesized(cre_id: str, extra: dict | None) -> dict:
    body = {
        "actions": [],
        "objects": [],
        "synonyms": [],
        "applicability": [],
        "exclusions": [],
        "generated_by": "build/generate_opencre_catalog.py",
    }
    if extra:
        for key in ("actions", "objects", "synonyms", "applicability", "exclusions", "scope_line", "generated_by", "reviewed_on", "watchlist"):
            if key in extra:
                body[key] = extra[key]
    return body


def build_enriched(records: list[dict], manifest: dict) -> dict:
    names = {rec["id"]: rec["name"] for rec in records}
    parents = parent_map(records)
    extra = enrichment_by_id()
    crosswalk = load_json(CROSSWALK_PATH)
    out_records = []
    for rec in records:
        cre_id = rec["id"]
        published = {
            "cre_id": cre_id,
            "official_name": rec["name"],
            "parents": [cre_ref(link["document"]) for link in links_of(rec, "Is Part Of", "CRE")],
            "children": sorted(
                (cre_ref(link["document"]) for link in links_of(rec, "Contains", "CRE")),
                key=lambda row: row["cre_id"],
            ),
            "related_cres": sorted(
                (cre_ref(link["document"]) for link in links_of(rec, "Related", "CRE")),
                key=lambda row: row["cre_id"],
            ),
            "upstream_links": upstream_links(rec),
            "opencre_url": f"https://opencre.org/cre/{cre_id}",
            "hierarchy_path": hierarchy_path(cre_id, names, parents),
        }
        if rec.get("tags"):
            published["tags"] = list(rec["tags"])
        # verified_on is omitted until a person or bot confirms the stored value.
        item = {
            "cre_id": cre_id,
            "lifecycle": "active",
            "published_source": published,
            "site_synthesized": build_site_synthesized(cre_id, extra.get(cre_id)),
        }
        out_records.append(item)
    return {
        "catalog_version": CATALOG_VERSION,
        "schema_version": SCHEMA_VERSION,
        "snapshot": {
            "source_url": SOURCE_URL,
            "retrieved_on": manifest["retrieved_on"],
            "record_count": manifest["record_count"],
            "canonical_sha256": manifest["canonical_sorted_serialization_sha256"],
            "opencre_code_tag": OPENCRE_CODE_TAG,
            "opencre_code_commit": OPENCRE_CODE_COMMIT,
            "license_spdx": LICENSE_SPDX,
            "tags_present": manifest["tags_present"],
            "tags_absent_cre_ids": manifest["tags_absent_cre_ids"],
            "pagination_pin": manifest["pagination_pin"],
            "pagination_api_default": manifest["pagination_api_default"],
        },
        "scope_note": SCOPE_NOTE,
        "relationship_vocabulary": {
            "option": "B",
            "visitor_label_pair": {
                "published_source": "From OpenCRE",
                "site_synthesized": "Added by this site",
            },
            "enum": crosswalk["opencre_enum"],
            "visitor_labels": crosswalk["visitor_labels"],
            "map_to_threats": crosswalk["map_to_threats"],
        },
        "changelog": CHANGELOG,
        "records": out_records,
    }


def build_compact(enriched: dict) -> dict:
    records = []
    for rec in enriched["records"]:
        published = rec["published_source"]
        records.append({
            "cre_id": published["cre_id"],
            "title": published["official_name"],
            "scope": published["hierarchy_path"],
        })
    snap = enriched["snapshot"]
    return {
        "catalog": "opencre-compact",
        "catalog_version": enriched["catalog_version"],
        "schema_version": SCHEMA_VERSION,
        "snapshot": {
            "source_url": snap["source_url"],
            "retrieved_on": snap["retrieved_on"],
            "canonical_sha256": snap["canonical_sha256"],
            "snapshot_sha256": snap["canonical_sha256"],
            "record_count": snap["record_count"],
            "license_spdx": LICENSE_SPDX,
            "opencre_code_tag": snap["opencre_code_tag"],
            "pagination_pin": snap["pagination_pin"],
            "pagination_api_default": snap["pagination_api_default"],
        },
        "scope_provenance": "published_hierarchy_path",
        "scope_note": COMPACT_SCOPE_NOTE,
        "changelog": CHANGELOG,
        "records": records,
    }


def walk_keys(obj, path=""):
    if isinstance(obj, dict):
        for key, value in obj.items():
            yield path + "/" + key, key, value
            yield from walk_keys(value, path + "/" + key)
    elif isinstance(obj, list):
        for index, value in enumerate(obj):
            yield from walk_keys(value, f"{path}[{index}]")


def license_gate(enriched: dict, compact: dict, raw_records: list[dict]) -> None:
    for rec in enriched["records"]:
        for link in rec["published_source"]["upstream_links"]:
            for forbidden in FORBIDDEN_LINK_FIELDS:
                if forbidden in link:
                    raise SystemExit(f"public enriched upstream_links contain {forbidden}")
        for path, key, _value in walk_keys(rec):
            if key in FORBIDDEN_LINK_FIELDS and "upstream_links" in path:
                raise SystemExit(f"forbidden field {key} at {path}")
            lowered = key.replace("-", "_").replace(" ", "_").lower()
            if any(stem == lowered or lowered.startswith(stem + "_") for stem in ACCOUNTABILITY_KEY_STEMS):
                if key not in ("official_name",):
                    raise SystemExit(f"accountability field {key} in public enriched catalog at {path}")
    for rec in compact["records"]:
        for forbidden in FORBIDDEN_LINK_FIELDS:
            if forbidden in rec:
                raise SystemExit(f"compact record contains {forbidden}")
    long_prose = []
    for rec in raw_records:
        for link in rec.get("links") or []:
            doc = link.get("document") or {}
            for field in ("section", "description"):
                text = doc.get(field)
                if isinstance(text, str) and len(text) >= 80:
                    long_prose.append(text)
    public_text = dump_pretty(enriched) + dump_minified(compact)
    for text in long_prose:
        if text in public_text:
            raise SystemExit("public derived file contains linked standard prose")


def assignment_values(personas: dict) -> list[str]:
    values = []
    for persona in personas.get("personas") or []:
        values.append(persona["id"])
        values.append(f"srf.role.{persona['id']}")
        values.append(persona["name"])
    for spec in personas.get("sector_specializations") or []:
        values.append(spec["id"])
        values.append(spec["name"])
    return values


def compare_or_write(path: str, text: str, check: bool) -> bool:
    existing = ""
    if os.path.exists(path):
        existing = open(path, encoding="utf-8", newline="").read()
    if existing == text:
        return False
    if check:
        return True
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)
    return False


def build_all(write_manifest: bool = True):
    snap = snapshot_dir()
    pages = load_raw_pages(snap)
    records = extract_cre_records(pages)
    manifest = load_or_write_manifest(snap, pages, records, write=write_manifest)
    validate_manifest(snap, pages, records, manifest)
    enriched = build_enriched(records, manifest)
    compact = build_compact(enriched)
    license_gate(enriched, compact, records)
    personas = load_json(PERSONAS_PATH)
    # Touch the closed assignment-value list so persona edits fail closed in tests.
    if len(assignment_values(personas)) < 20:
        raise SystemExit("persona assignment-value list is too small")
    return {
        "manifest": manifest,
        "enriched": enriched,
        "compact": compact,
        "enriched_text": dump_pretty(enriched),
        "compact_text": dump_minified(compact),
        "record_count": len(records),
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="compare generated output with committed files")
    args = parser.parse_args()
    built = build_all(write_manifest=not args.check)
    drifted = []
    if compare_or_write(ENRICHED_OUT, built["enriched_text"], args.check):
        drifted.append("export/opencre-enriched.json")
    if compare_or_write(COMPACT_OUT, built["compact_text"], args.check):
        drifted.append("export/opencre-compact.json")
    snap = snapshot_dir()
    expected_manifest = dump_pretty(built["manifest"])
    if compare_or_write(os.path.join(snap, MANIFEST_NAME), expected_manifest, args.check):
        drifted.append(".github/opencre-snapshots/" + current_pointer()["path"] + "/manifest.json")
    if args.check and drifted:
        print("FAIL: generated OpenCRE files drifted: " + ", ".join(drifted))
        return 1
    if args.check:
        print(
            f"OK: OpenCRE catalog {built['record_count']} records, "
            f"canonical_sha256={built['manifest']['canonical_sorted_serialization_sha256']}"
        )
        return 0
    print(
        f"Wrote export/opencre-enriched.json and export/opencre-compact.json "
        f"({built['record_count']} records)."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
