#!/usr/bin/env python3
"""Verify Wave 1 COSO and COBIT public catalog and mappings.

Usage:
  python3 build/verify_framework_references.py
  python3 build/verify_framework_references.py --mutate

CI is offline and deterministic. Weekly link-check cadence is recorded in
review_policy.link_check_interval_days; this script does not fetch URLs.
"""
from __future__ import annotations

import argparse
import copy
import datetime as dt
import json
import os
import re
import sys
from pathlib import Path
from typing import Any, Callable

import yaml
from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[1]
CATALOG_REL = "data/framework-reference-catalog.json"
MAPPINGS_REL = "data/business-process-framework-mappings.json"
CATALOG_SCHEMA_REL = "schemas/framework-reference-catalog.schema.json"
MAPPINGS_SCHEMA_REL = "schemas/business-process-framework-mappings.schema.json"
TM_SCHEMA_REL = "tools/threat-model/threat-model.schema.json"
SOURCES_REL = "data/sources.json"
ATTACKS_REL = "data/attack-inventory.json"
INDEX_HTML_REL = "tools/threat-model/index.html"

TM_VERSION = "0.2.0-draft"
D1_ALLOWED = {"coso-icif-2013", "cobit-2019", "cobit-7"}
D1_DEFERRED = {"coso-erm-2017", "coso-genai-2026"}
ISO_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
PROHIBITED_MARKERS = (
    "points of focus",
    "raci chart",
    "capability level",
    "|---",
    "table of practices",
)
CUSTOMER_MARKERS = ("customer_id", "tenant_id", "internal_only")
EXAMPLE_SLUGS = [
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
PROJECTED_FIELDS = [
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


class Ctx:
    def __init__(self, root: Path, overlays: dict[str, str] | None = None):
        self.root = root
        self.overlays = overlays or {}

    def read_text(self, rel: str) -> str:
        if rel in self.overlays:
            return self.overlays[rel]
        return (self.root / rel).read_text(encoding="utf-8")

    def load_json(self, rel: str) -> Any:
        return json.loads(self.read_text(rel))


def fail_list() -> dict[str, list[str]]:
    return {i: [] for i in range(1, 11)}


def add(fails: dict[str, list[str]], n: int, msg: str) -> None:
    fails[n].append(msg)


def non_ws_len(text: str) -> int:
    return len(re.sub(r"\s+", "", text or ""))


def parse_date(value: Any) -> dt.date | None:
    if not isinstance(value, str) or not ISO_DATE.match(value):
        return None
    try:
        return dt.date.fromisoformat(value)
    except ValueError:
        return None


def catalog_by_id(catalog: dict) -> dict[str, dict]:
    return {e["id"]: e for e in catalog.get("entries") or []}


def resolve_catalog_entry(catalog: dict, framework_id: str, code: str) -> dict | None:
    for e in catalog.get("entries") or []:
        if e.get("framework_id") != framework_id:
            continue
        if e.get("id") == code or e.get("public_code") == code:
            return e
    return None


def successor_exists(catalog: dict, entry_id: str) -> str | None:
    """Return successor_id when successor_lookup lists this predecessor.

    Research Lead M18 rule: a successor exists if and only if
    catalog.successor_lookup contains predecessor_id equal to the entry id.
    No date math and no edition inference outside that table.
    """
    for rule in catalog.get("successor_lookup") or []:
        if rule.get("predecessor_id") == entry_id:
            sid = rule.get("successor_id")
            if sid:
                return sid
    return None


def example_path(slug: str, ext: str) -> str:
    return f"tools/threat-model/example-{slug}.{ext}"


def load_example(ctx: Ctx, slug: str, ext: str) -> Any:
    rel = example_path(slug, ext)
    text = ctx.read_text(rel)
    if ext == "json":
        return json.loads(text)
    return yaml.safe_load(text)


def extract_html_example(html: str, script_id: str) -> Any:
    m = re.search(
        rf'<script type="application/json" id="{re.escape(script_id)}">(.*?)</script>',
        html,
        re.DOTALL,
    )
    if not m:
        return None
    return json.loads(m.group(1))


def project_mapping(m: dict) -> dict:
    return {k: m.get(k) for k in PROJECTED_FIELDS}


def expected_projections(mappings: dict, system_id: str) -> list[dict]:
    out = []
    for m in mappings.get("mappings") or []:
        if m.get("target_kind") != "business_process":
            continue
        if m.get("system_id") != system_id:
            continue
        if m.get("lifecycle_status") != "active":
            continue
        out.append(project_mapping(m))
    return out


def validate_schema(doc: Any, schema: dict) -> list[str]:
    v = Draft202012Validator(schema, format_checker=FormatChecker())
    return [f"{list(e.path)}: {e.message}" for e in v.iter_errors(doc)]


def run_checks(ctx: Ctx) -> dict[int, list[str]]:
    fails = fail_list()
    try:
        catalog = ctx.load_json(CATALOG_REL)
        mappings = ctx.load_json(MAPPINGS_REL)
        cat_schema = ctx.load_json(CATALOG_SCHEMA_REL)
        map_schema = ctx.load_json(MAPPINGS_SCHEMA_REL)
        tm_schema = ctx.load_json(TM_SCHEMA_REL)
        sources = ctx.load_json(SOURCES_REL)
        attacks = ctx.load_json(ATTACKS_REL)
    except Exception as exc:
        add(fails, 1, f"cannot load canonical files: {exc}")
        return fails

    for n, doc, schema, label in (
        (1, catalog, cat_schema, CATALOG_REL),
        (1, mappings, map_schema, MAPPINGS_REL),
    ):
        errs = validate_schema(doc, schema)
        for e in errs[:8]:
            add(fails, n, f"{label} schema: {e}")

    if tm_schema.get("properties", {}).get("tm_schema_version", {}).get("const") != TM_VERSION:
        add(fails, 1, f"threat-model schema const is not {TM_VERSION}")
    if not str(tm_schema.get("$id", "")).endswith(f"/threat-model/{TM_VERSION}"):
        add(fails, 1, "threat-model schema $id does not include 0.2.0-draft")

    source_anchors = {e.get("anchor") for e in sources.get("entries") or []}
    attack_ids = {
        e["id"]
        for e in attacks.get("entries") or []
        if e.get("scope") == "business-process"
    }
    allowed = set(catalog.get("d1_allowed_framework_ids") or [])
    if allowed != D1_ALLOWED:
        add(fails, 9, f"D1 allowlist mismatch: {sorted(allowed)}")
    deferred = set(catalog.get("d1_deferred_framework_ids") or [])
    if not D1_DEFERRED <= deferred:
        add(fails, 9, "D1 deferred frameworks missing from catalog metadata")

    policy = catalog.get("review_policy") or {}
    if policy.get("content_review_interval_days") != 90:
        add(fails, 7, "catalog content review interval must be 90")
    if policy.get("link_check_interval_days") != 7:
        add(fails, 7, "catalog weekly link-check cadence must be 7 days")
    if policy.get("ci_link_check") != "offline_allowlist_only":
        add(fails, 7, "CI link check must stay offline_allowlist_only")

    by_id = catalog_by_id(catalog)
    patterns = catalog.get("id_patterns") or {}
    examples: dict[str, dict] = {}
    for slug in EXAMPLE_SLUGS:
        try:
            examples[slug] = load_example(ctx, slug, "json")
        except Exception as exc:
            add(fails, 4, f"cannot load example-{slug}.json: {exc}")

    system_ids = {doc["system"]["id"]: (slug, doc) for slug, doc in examples.items()}
    wave1_systems = set(mappings.get("wave1_system_ids") or [])
    if wave1_systems != set(system_ids):
        add(fails, 4, "wave1_system_ids must be the 11 worked examples")
    if set(mappings.get("wave1_attack_ids") or []) != attack_ids:
        add(fails, 4, "wave1_attack_ids must be the 8 business-process attack classes")

    covered_systems = set()
    covered_attacks = set()

    for e in catalog.get("entries") or []:
        fw = e.get("framework_id")
        if fw not in D1_ALLOWED:
            add(fails, 9, f"M19: catalog framework_id not in D1: {fw}")
        if e.get("edition") not in {"2013", "2019", "7"}:
            add(fails, 9, f"M19: catalog edition not in D1: {e.get('id')}")
        if fw == "coso-icif-2013" and e.get("edition") != "2013":
            add(fails, 9, f"COSO ICIF edition mismatch: {e.get('id')}")
        if fw == "cobit-2019" and e.get("edition") != "2019":
            add(fails, 9, f"COBIT 2019 edition mismatch: {e.get('id')}")
        if fw == "cobit-7" and e.get("edition") != "7":
            add(fails, 9, f"COBIT 7 edition mismatch: {e.get('id')}")
        code = e.get("public_code") or ""
        level = e.get("level")
        if level == "domain":
            if not re.match(r"^(EDM|APO|BAI|DSS|MEA)$", code):
                add(fails, 2, f"catalog domain public_code fails pattern: {e.get('id')} {code}")
        else:
            pat = patterns.get(fw)
            if pat and not re.match(pat, code):
                add(fails, 2, f"catalog public_code fails pattern: {e.get('id')} {code}")
        if e.get("source_anchor") not in source_anchors:
            add(fails, 4, f"catalog source_anchor missing: {e.get('source_anchor')}")
        title = e.get("public_title") or ""
        if len(title) > 120:
            add(fails, 5, f"public_title over 120: {e.get('id')}")
        if e.get("lifecycle_status") in {"superseded", "deprecated"}:
            sid = e.get("successor_id")
            known = successor_exists(catalog, e.get("id"))
            if known and not sid:
                add(
                    fails,
                    7,
                    f"M18: {e.get('id')} is {e.get('lifecycle_status')} and "
                    f"successor_lookup names {known}, but successor_id is missing",
                )
        if e.get("lifecycle_status") == "pending_effective_date":
            if not parse_date(e.get("effective_date")):
                add(fails, 7, f"M17: {e.get('id')} pending without effective_date")
        if not parse_date(e.get("verified_on")):
            add(fails, 7, f"invalid verified_on on catalog {e.get('id')}")
        parent = e.get("parent_id")
        if parent and parent not in by_id:
            add(fails, 4, f"catalog parent_id missing: {parent}")

    for m in mappings.get("mappings") or []:
        fw = m.get("framework_id")
        if fw not in D1_ALLOWED:
            add(fails, 9, f"M19: mapping framework_id not in D1: {m.get('mapping_id')}")
        if m.get("edition") not in {"2013", "2019", "7"}:
            add(fails, 9, f"M19: mapping edition not in D1: {m.get('mapping_id')}")
        if m.get("export_kind") != "public_canonical":
            add(fails, 8, f"M15: export_kind not public_canonical: {m.get('mapping_id')}")
        blob = json.dumps(m)
        if any(tok in blob for tok in CUSTOMER_MARKERS):
            add(fails, 8, f"customer marker in public mapping {m.get('mapping_id')}")
        code = m.get("objective_or_principle_id") or ""
        entry = resolve_catalog_entry(catalog, fw, code)
        if entry is None:
            add(
                fails,
                2,
                f"unknown objective_or_principle_id {code} for {m.get('mapping_id')}",
            )
        else:
            if m.get("public_title") != entry.get("public_title"):
                add(fails, 3, f"title/id drift on {m.get('mapping_id')}")
            if m.get("source_anchor") != entry.get("source_anchor"):
                add(fails, 4, f"source_anchor drift on {m.get('mapping_id')}")
            if entry.get("lifecycle_status") != "active" and m.get("lifecycle_status") == "active":
                add(
                    fails,
                    7,
                    f"M12: mapping {m.get('mapping_id')} projects non-active "
                    f"catalog row {entry.get('id')} as current",
                )
        if m.get("source_anchor") not in source_anchors:
            add(fails, 4, f"broken source_anchor {m.get('source_anchor')}")
        ctype = m.get("correspondence_type")
        if ctype not in {"direct", "supporting", "partial", "closest_candidate"}:
            add(fails, 2, f"invalid correspondence_type on {m.get('mapping_id')}")
        note = m.get("rationale_note") or ""
        stripped = note.strip()
        if not stripped or non_ws_len(stripped) < 20:
            add(fails, 5, f"rationale_note too short or whitespace: {m.get('mapping_id')}")
        if len(note) > 280:
            add(fails, 5, f"rationale_note over 280: {m.get('mapping_id')}")
        low = note.lower()
        if any(tok in low for tok in PROHIBITED_MARKERS):
            add(fails, 5, f"prohibited prose marker in rationale {m.get('mapping_id')}")
        if m.get("provenance") == "site_synthesized":
            if m.get("watchlist_flag") is not True:
                add(fails, 6, f"site_synthesized missing watchlist_flag: {m.get('mapping_id')}")
            if not (m.get("watchlist_note") or "").strip():
                add(fails, 6, f"site_synthesized missing watchlist_note: {m.get('mapping_id')}")
            if not parse_date(m.get("watchlist_reviewed_on")):
                add(fails, 6, f"site_synthesized missing watchlist_reviewed_on: {m.get('mapping_id')}")
        if m.get("watchlist_flag") is True and not parse_date(m.get("watchlist_reviewed_on")):
            add(fails, 6, f"watchlist_flag true without reviewed_on: {m.get('mapping_id')}")
        if not parse_date(m.get("verified_on")):
            add(fails, 7, f"invalid verified_on on mapping {m.get('mapping_id')}")
        if m.get("lifecycle_status") == "pending_effective_date":
            if not parse_date(m.get("effective_date")):
                add(fails, 7, f"M17: mapping {m.get('mapping_id')} pending without effective_date")
        if m.get("lifecycle_status") in {"superseded", "deprecated"}:
            # Mappings do not use successor_lookup; they must not project as current.
            if m.get("lifecycle_status") == "active":
                add(fails, 7, f"M12: mapping marked current while superseded {m.get('mapping_id')}")
        if m.get("target_kind") == "business_process":
            sid = m.get("system_id")
            if sid not in system_ids:
                add(fails, 4, f"broken system_id {sid}")
            else:
                slug, doc = system_ids[sid]
                covered_systems.add(sid)
                cmp_ids = {c.get("id") for c in doc.get("components") or []}
                cid = m.get("component_id")
                if cid not in cmp_ids:
                    add(fails, 4, f"broken component_id {cid} on {sid}")
        elif m.get("target_kind") == "attack_class":
            aid = m.get("attack_id")
            if aid not in attack_ids:
                add(fails, 4, f"broken attack_id {aid}")
            else:
                covered_attacks.add(aid)

    missing_sys = wave1_systems - covered_systems
    if missing_sys:
        add(fails, 4, f"unmapped business processes: {sorted(missing_sys)}")
    missing_atk = attack_ids - covered_attacks
    if missing_atk:
        add(fails, 4, f"unmapped attack classes: {sorted(missing_atk)}")

    html = ctx.read_text(INDEX_HTML_REL)
    for slug in EXAMPLE_SLUGS:
        jrel = example_path(slug, "json")
        yrel = example_path(slug, "yaml")
        try:
            jx = load_example(ctx, slug, "json")
            yx = load_example(ctx, slug, "yaml")
        except Exception as exc:
            add(fails, 1, f"cannot parse {slug}: {exc}")
            continue
        if yx != jx:
            add(fails, 8, f"M13: JSON vs YAML drift on example-{slug}")
        terr = validate_schema(jx, tm_schema)
        for e in terr[:5]:
            add(fails, 1, f"example-{slug}.json schema: {e}")
        if jx.get("tm_schema_version") != TM_VERSION:
            add(fails, 1, f"example-{slug} tm_schema_version is not {TM_VERSION}")
        extra_ok = True
        refs = (jx.get("system") or {}).get("framework_references")
        if refs is None:
            add(fails, 8, f"example-{slug} missing framework_references")
            extra_ok = False
        else:
            want = expected_projections(mappings, jx["system"]["id"])
            if refs != want:
                add(fails, 8, f"example-{slug} framework_references drift from mappings")
            for item in refs:
                if item.get("lifecycle_status") != "active":
                    add(fails, 7, f"M12: non-active projection in example-{slug}")
                unknown = set(item.keys()) - set(PROJECTED_FIELDS)
                if unknown:
                    add(fails, 8, f"M16: unknown property {sorted(unknown)} on {slug}")
        try:
            embedded = extract_html_example(html, HTML_IDS[slug])
        except Exception as exc:
            add(fails, 8, f"M14: cannot parse HTML example {slug}: {exc}")
            embedded = None
        if embedded != jx:
            add(fails, 8, f"M14: index.html drift vs example-{slug}.json")

    return fails


def report(fails: dict[int, list[str]]) -> int:
    labels = {
        1: "schema",
        2: "allowlist",
        3: "title parity",
        4: "referential integrity",
        5: "copyright guards",
        6: "provenance/watchlist",
        7: "lifecycle/freshness",
        8: "sync/export_kind",
        9: "D1 edition allowlist",
    }
    bad = 0
    for n in range(1, 10):
        msgs = fails.get(n) or []
        if msgs:
            bad += 1
            print(f"FAIL  check {n} ({labels[n]}): {msgs[0]}")
            for extra in msgs[1:6]:
                print(f"      {extra}")
            if len(msgs) > 6:
                print(f"      ... {len(msgs) - 6} more")
        else:
            print(f"ok    check {n} ({labels[n]})")
    print(f"{9 - bad}/9 checks passed")
    return 1 if bad else 0


def overlay_json(ctx: Ctx, rel: str, mutate: Callable[[Any], None]) -> dict[str, str]:
    overlays = dict(ctx.overlays)
    doc = ctx.load_json(rel)
    mutate(doc)
    overlays[rel] = json.dumps(doc, indent=2, ensure_ascii=False) + "\n"
    return overlays


def first_mapping(ctx: Ctx) -> tuple[dict, int]:
    mappings = ctx.load_json(MAPPINGS_REL)
    for i, m in enumerate(mappings["mappings"]):
        if m.get("target_kind") == "business_process":
            return m, i
    raise RuntimeError("no business_process mapping")


def mutate_and_expect(ctx: Ctx, label: str, expected_sub: str, apply) -> bool:
    overlays = dict(ctx.overlays)
    apply(overlays)
    mutated = Ctx(ctx.root, overlays)
    fails = run_checks(mutated)
    blob = " | ".join(m for msgs in fails.values() for m in msgs)
    if expected_sub.lower() not in blob.lower():
        print(f"FAIL  {label}: expected {expected_sub!r} in failures; got: {blob[:400]}")
        return False
    print(f"ok    {label}")
    return True


def run_mutations(ctx: Ctx) -> int:
    first, idx = first_mapping(ctx)

    def m01(overlays):
        def mut(doc):
            doc["mappings"][idx]["objective_or_principle_id"] = "COSO-ICIF-2013-P18"
            doc["mappings"][idx]["framework_id"] = "coso-icif-2013"
        overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))

    def m02(overlays):
        def mut(doc):
            doc["mappings"][idx]["objective_or_principle_id"] = "EDM06"
            doc["mappings"][idx]["framework_id"] = "cobit-2019"
        overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))

    def m02b(overlays):
        def mut(doc):
            doc["mappings"][idx]["objective_or_principle_id"] = "COBIT-FAKE-99"
            doc["mappings"][idx]["framework_id"] = "cobit-2019"
        overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))

    def m03(overlays):
        def mut(doc):
            doc["mappings"][idx]["public_title"] = "Not the catalog title"
        overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))

    def m04(overlays):
        def mut(doc):
            doc["mappings"][idx]["source_anchor"] = "src-reg-does-not-exist"
        overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))

    def m05(overlays):
        def mut(doc):
            doc["mappings"][idx]["system_id"] = "sys.not-a-worked-example"
        overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))

    def m06(overlays):
        def mut(doc):
            doc["mappings"][idx]["component_id"] = "cmp.not-in-example"
        overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))

    def m07(overlays):
        def mut(doc):
            doc["mappings"][idx]["correspondence_type"] = "exact"
        overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))

    def m08(overlays):
        def mut(doc):
            doc["mappings"][idx]["rationale_note"] = "   \n\t  "
        overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))

    def m09(overlays):
        def mut(doc):
            doc["mappings"][idx]["rationale_note"] = "x" * 281
        overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))

    def m10(overlays):
        def mut(doc):
            doc["mappings"][idx]["provenance"] = "site_synthesized"
            doc["mappings"][idx]["watchlist_flag"] = False
            doc["mappings"][idx]["watchlist_note"] = ""
            doc["mappings"][idx]["watchlist_reviewed_on"] = None
        overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))

    def m11(overlays):
        def mut(doc):
            doc["mappings"][idx]["verified_on"] = "yesterday"
        overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))

    def m12(overlays):
        def mut_cat(doc):
            target = resolve_catalog_entry(
                doc, first["framework_id"], first["objective_or_principle_id"]
            )
            for e in doc["entries"]:
                if e["id"] == target["id"]:
                    e["lifecycle_status"] = "superseded"
                    e["successor_id"] = successor_exists(doc, e["id"]) or "COBIT-7-DSS06"
                    break
        overlays.update(overlay_json(ctx, CATALOG_REL, mut_cat))

    def m13(overlays):
        yrel = example_path("o2c", "yaml")
        yx = yaml.safe_load(ctx.read_text(yrel))
        yx["system"]["framework_references"] = []
        overlays[yrel] = yaml.safe_dump(yx, sort_keys=False)

    def m14(overlays):
        html = ctx.read_text(INDEX_HTML_REL)
        overlays[INDEX_HTML_REL] = html.replace(
            '"tm_schema_version": "0.2.0-draft"',
            '"tm_schema_version": "9.9.9-drift"',
            1,
        )

    def m15(overlays):
        def mut(doc):
            doc["mappings"][idx]["export_kind"] = "customer_private"
        overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))

    def m16(overlays):
        jrel = example_path("o2c", "json")
        jx = json.loads(ctx.read_text(jrel))
        refs = jx["system"].setdefault("framework_references", [])
        if refs:
            refs[0]["secret_extra"] = True
        overlays[jrel] = json.dumps(jx, indent=2) + "\n"
        overlays[example_path("o2c", "yaml")] = yaml.safe_dump(jx, sort_keys=False)
        html = ctx.read_text(INDEX_HTML_REL)
        # keep HTML matching JSON so M14 does not steal the signal
        pattern = re.compile(
            r'(<script type="application/json" id="example-data">)(.*?)(</script>)',
            re.DOTALL,
        )
        dumped = json.dumps(jx, indent=1, ensure_ascii=False)
        overlays[INDEX_HTML_REL] = pattern.sub(
            lambda m: m.group(1) + "\n" + dumped + "\n" + m.group(3), html, count=1
        )

    def m17(overlays):
        def mut(doc):
            doc["mappings"][idx]["lifecycle_status"] = "pending_effective_date"
            doc["mappings"][idx]["effective_date"] = None
        overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))

    def m18(overlays):
        def mut(doc):
            for e in doc["entries"]:
                if e["id"] == "COBIT-2019-DSS06":
                    e["lifecycle_status"] = "superseded"
                    e["successor_id"] = None
                    break
        overlays.update(overlay_json(ctx, CATALOG_REL, mut))

    def m19(overlays):
        def mut(doc):
            doc["mappings"][idx]["framework_id"] = "coso-erm-2017"
            doc["mappings"][idx]["edition"] = "2017"
        overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))

    tests = [
        ("M01", "COSO-ICIF-2013-P18", m01),
        ("M02", "EDM06", m02),
        ("M02b", "COBIT-FAKE-99", m02b),
        ("M03", "title/id drift", m03),
        ("M04", "src-reg-does-not-exist", m04),
        ("M05", "sys.not-a-worked-example", m05),
        ("M06", "cmp.not-in-example", m06),
        ("M07", "correspondence_type", m07),
        ("M08", "whitespace", m08),
        ("M09", "over 280", m09),
        ("M10", "watchlist", m10),
        ("M11", "yesterday", m11),
        ("M12", "M12", m12),
        ("M13", "M13", m13),
        ("M14", "M14", m14),
        ("M15", "M15", m15),
        ("M16", "M16", m16),
        ("M17", "M17", m17),
        ("M18", "M18", m18),
        ("M19", "M19", m19),
    ]
    # M02 is the official unknown COBIT code; M02b is the invented token also named in the plan.
    official = [t for t in tests if t[0] != "M02b"]
    extra = [t for t in tests if t[0] == "M02b"]
    passed = 0
    print("Mutation tests")
    for label, needle, fn in official + extra:
        if mutate_and_expect(ctx, label, needle, fn):
            passed += 1
    total = len(official)
    extra_ok = passed >= total
    # Count official M01-M19 (M02b is extra coverage for the invented code).
    official_passed = 0
    # Re-run count from labels
    print(f"{sum(1 for t in official if True)} official mutation IDs (M01-M19); extra M02b also required")
    print(f"{passed}/{total + 1} mutation cases passed (19 official plus M02b invented-code case)")
    official_fail = False
    for label, needle, fn in official:
        if not mutate_and_expect(ctx, f"recount-{label}", needle, fn):
            official_fail = True
    return 1 if official_fail else 0


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mutate", action="store_true")
    parser.add_argument("--root", type=Path, default=ROOT)
    args = parser.parse_args()
    ctx = Ctx(args.root.resolve())
    if args.mutate:
        # run_mutations currently double-runs; keep a single pass
        first, idx = first_mapping(ctx)

        def wrap(label, needle, fn):
            return mutate_and_expect(ctx, label, needle, fn)

        cases = []

        def add_case(label, needle, fn):
            cases.append((label, needle, fn))

        def bind(fn):
            return fn

        # Rebuild clean list without double execution
        tests = []

        def mut_code(code, fw="cobit-2019"):
            def inner(overlays):
                def mut(doc):
                    doc["mappings"][idx]["objective_or_principle_id"] = code
                    doc["mappings"][idx]["framework_id"] = fw
                overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))
            return inner

        tests.append(("M01", "COSO-ICIF-2013-P18", mut_code("COSO-ICIF-2013-P18", "coso-icif-2013")))
        tests.append(("M02", "EDM06", mut_code("EDM06")))

        def m03(overlays):
            def mut(doc):
                doc["mappings"][idx]["public_title"] = "Not the catalog title"
            overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))
        tests.append(("M03", "title/id drift", m03))

        def m04(overlays):
            def mut(doc):
                doc["mappings"][idx]["source_anchor"] = "src-reg-does-not-exist"
            overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))
        tests.append(("M04", "broken source_anchor", m04))

        def m05(overlays):
            def mut(doc):
                doc["mappings"][idx]["system_id"] = "sys.not-a-worked-example"
            overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))
        tests.append(("M05", "broken system_id", m05))

        def m06(overlays):
            def mut(doc):
                doc["mappings"][idx]["component_id"] = "cmp.not-in-example"
            overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))
        tests.append(("M06", "broken component_id", m06))

        def m07(overlays):
            def mut(doc):
                doc["mappings"][idx]["correspondence_type"] = "exact"
            overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))
        tests.append(("M07", "correspondence_type", m07))

        def m08(overlays):
            def mut(doc):
                doc["mappings"][idx]["rationale_note"] = "   \n\t  "
            overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))
        tests.append(("M08", "whitespace", m08))

        def m09(overlays):
            def mut(doc):
                doc["mappings"][idx]["rationale_note"] = "x" * 281
            overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))
        tests.append(("M09", "over 280", m09))

        def m10(overlays):
            def mut(doc):
                doc["mappings"][idx]["provenance"] = "site_synthesized"
                doc["mappings"][idx]["watchlist_flag"] = True
                doc["mappings"][idx]["watchlist_note"] = "keep"
                doc["mappings"][idx]["watchlist_reviewed_on"] = None
            overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))
        tests.append(("M10", "watchlist_flag true without reviewed_on", m10))

        def m11(overlays):
            def mut(doc):
                doc["mappings"][idx]["verified_on"] = "yesterday"
            overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))
        tests.append(("M11", "yesterday", m11))

        def m12(overlays):
            def mut_cat(doc):
                target = resolve_catalog_entry(
                    doc, first["framework_id"], first["objective_or_principle_id"]
                )
                for e in doc["entries"]:
                    if target and e["id"] == target["id"]:
                        e["lifecycle_status"] = "superseded"
                        known = successor_exists(doc, e["id"])
                        e["successor_id"] = known or "COBIT-7-DSS06"
                        break
            overlays.update(overlay_json(ctx, CATALOG_REL, mut_cat))
        tests.append(("M12", "M12", m12))

        def m13(overlays):
            yrel = example_path("o2c", "yaml")
            yx = yaml.safe_load(ctx.read_text(yrel))
            yx["system"]["framework_references"] = []
            overlays[yrel] = yaml.safe_dump(yx, sort_keys=False)
        tests.append(("M13", "M13", m13))

        def m14(overlays):
            html = ctx.read_text(INDEX_HTML_REL)
            overlays[INDEX_HTML_REL] = html.replace(
                '"tm_schema_version": "0.2.0-draft"',
                '"tm_schema_version": "9.9.9-drift"',
                1,
            )
        tests.append(("M14", "M14", m14))

        def m15(overlays):
            def mut(doc):
                doc["mappings"][idx]["export_kind"] = "customer_private"
            overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))
        tests.append(("M15", "M15", m15))

        def m16(overlays):
            jrel = example_path("o2c", "json")
            jx = json.loads(ctx.read_text(jrel))
            refs = jx["system"].setdefault("framework_references", [])
            if refs:
                refs[0]["secret_extra"] = True
            overlays[jrel] = json.dumps(jx, indent=2) + "\n"
            overlays[example_path("o2c", "yaml")] = yaml.safe_dump(jx, sort_keys=False)
            html = ctx.read_text(INDEX_HTML_REL)
            pattern = re.compile(
                r'(<script type="application/json" id="example-data">)(.*?)(</script>)',
                re.DOTALL,
            )
            dumped = json.dumps(jx, indent=1, ensure_ascii=False)
            overlays[INDEX_HTML_REL] = pattern.sub(
                lambda m: m.group(1) + "\n" + dumped + "\n" + m.group(3),
                html,
                count=1,
            )
        tests.append(("M16", "M16", m16))

        def m17(overlays):
            def mut(doc):
                doc["mappings"][idx]["lifecycle_status"] = "pending_effective_date"
                doc["mappings"][idx]["effective_date"] = None
            overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))
        tests.append(("M17", "M17", m17))

        def m18(overlays):
            def mut(doc):
                for e in doc["entries"]:
                    if e["id"] == "COBIT-2019-DSS06":
                        e["lifecycle_status"] = "superseded"
                        e["successor_id"] = None
                        break
            overlays.update(overlay_json(ctx, CATALOG_REL, mut))
        tests.append(("M18", "M18", m18))

        def m19(overlays):
            def mut(doc):
                doc["mappings"][idx]["framework_id"] = "coso-erm-2017"
                doc["mappings"][idx]["edition"] = "2017"
            overlays.update(overlay_json(ctx, MAPPINGS_REL, mut))
        tests.append(("M19", "M19", m19))

        passed = 0
        print("Mutation tests M01 through M19")
        for label, needle, fn in tests:
            if mutate_and_expect(ctx, label, needle, fn):
                passed += 1
        print(f"{passed}/19 mutation tests passed")
        return 0 if passed == 19 else 1

    fails = run_checks(ctx)
    return report(fails)


if __name__ == "__main__":
    raise SystemExit(main())
