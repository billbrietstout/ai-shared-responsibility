#!/usr/bin/env python3
"""Finding routing reference checks for AIVSS v1.0 (site card S38).

Checks 1-13 match the bounded specification. --mutate runs 22 mutations,
each of which must fail the named check.

Usage:
  python3 build/verify_finding_routing.py
  python3 build/verify_finding_routing.py --mutate
"""
from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
ROUTING_REL = "data/finding-routing.json"
BASELINE_REL = "build/fixtures/finding-routing.baseline.json"
INDEX_REL = "data/index.json"
LIFECYCLE_REL = "framework/security-lifecycle/index.html"
LLMS_REL = "llms.txt"
LLMS_FULL_REL = "llms-full.txt"
CHANGELOG_REL = "changelog/index.html"
PERSONAS_REL = "data/personas.json"

REQUIRED_TOP_KEYS = [
    "$schema_version",
    "srf_version",
    "updated",
    "description",
    "accountability_convention",
    "severity_bands",
    "sources",
    "entries",
    "routing_basis",
]
BAND_IDS = ["critical", "high", "medium", "low"]
LIFECYCLE_STATUSES = {
    "active",
    "pending_effective_date",
    "superseded",
    "deprecated",
}
SCHEMA_VERSION = "0.2.0"
PDF_URL = "https://aivss.owasp.org/assets/OWASP-AIVSS-v1.0.pdf"
AIVSS_NAME = "OWASP Agentic AI Vulnerability Scoring System (AIVSS)"
PUBLISHER = (
    "Jointly published by OWASP AIVSS, AIUC-1, OWASP AI Exchange, "
    "and OWASP Citizen Development Top 10"
)
PREVIOUS_VERSION = {
    "version": "0.8",
    "published": "2026-03-19",
    "lifecycle_status": "superseded",
    "superseded_by": "1.0",
}
AGENTIC_METRICS = ["LC", "CP", "AP", "RH", "ES"]
EFFECT_CLASSES = ["A2", "A1", "AX", "A0"]
LOOKUP_TABLES = ["Lookup Table U (Table 11)", "Lookup Table AIVSS (Table 12)"]
AIVSS_FLOOR = "AIVSS is never lower than cvss_score"
TRIAGE_RULE = (
    "Triage at aivss_max only when provisional_class is true "
    "(AIVSS v1.0 Section 6.9)"
)
SOLE_BASIS_RULE = (
    "A provisional_class result must not be the sole basis for accepting "
    "risk or approving a release (AIVSS v1.0 Section 6.9)"
)
BAND_INPUT = (
    "Site interpretation: the assessing organization assigns a routing "
    "priority band. It is not a FIRST rating and AIVSS does not publish it. "
    "It is never lower than the FIRST band of cvss_score. For provisional "
    "findings, base it on aivss_max. When one vulnerability has several scored "
    "paths, use finding_aivss_max (AIVSS v1.0 Section 3.2). Routing keys on "
    "that routing priority band, supplied with the finding as a "
    "severity_bands id."
)
PROVISIONAL_FINDINGS_D1A = (
    "Site interpretation: when an AIVSS v1.0 finding has provisional_class "
    "true, base the routing priority band on aivss_max, and keep the finding "
    "marked provisional. A provisional result must not be the sole basis for "
    "accepting risk or approving a release."
)
PROVISIONAL_FINDINGS_D1B = (
    "Site interpretation: route on the routing priority band the assessor "
    "supplies, including for provisional findings; the assessor decides which "
    "value in a provisional range to use."
)
SCOPE_LIMIT = (
    "BOD 26-04 binds Federal Civilian Executive Branch agencies for in-scope "
    "systems; outside that scope the table result is an adopted reference "
    "timeline, not BOD compliance (AIVSS v1.0 Section 7.3)"
)
BASELINE_RULE = (
    "Always report the unmodified BOD baseline beside the AIVSS "
    "recommendation (AIVSS v1.0 Section 7.3)"
)
NON_CVE_RULE = (
    "For findings without a CVE identifier, the table is an informative "
    "organizational analogy only, with compliance_applicable=false "
    "(AIVSS v1.0 Section 7.3)"
)

TAG_RE = re.compile(r"<[^>]+>")
WS_RE = re.compile(r"\s+")
V08_RE = re.compile(r"v0\.8", re.I)
STALE_NAME_RE = re.compile(r"(?<!Agentic )AI Vulnerability Scoring System")
COUNT_LIFECYCLE = "full set of 26 layer-by-operating-model entries"
COUNT_LLMS = "26 layer-by-operating-model entries"
COUNT_LLMS_FULL = "26 entries:"
COUNT_INDEX = "26 layer-by-operating-model entries"
CHANGELOG_ENTRY_SPLIT = re.compile(r'<div class="rel__entry">')
CHANGED_PATHS = [
    ROUTING_REL,
    BASELINE_REL,
    INDEX_REL,
    LIFECYCLE_REL,
    LLMS_REL,
    LLMS_FULL_REL,
    CHANGELOG_REL,
    "build/verify_finding_routing.py",
    ".github/workflows/verify.yml",
]


class Ctx:
    def __init__(self, root: Path, overlays: dict[str, str] | None = None):
        self.root = root
        self.overlays = overlays or {}

    def read_text(self, rel: str) -> str:
        if rel in self.overlays:
            return self.overlays[rel]
        return (self.root / rel).read_text(encoding="utf-8")

    def read_json(self, rel: str) -> Any:
        return json.loads(self.read_text(rel))


def normalize_text(text: str) -> str:
    text = TAG_RE.sub(" ", text)
    text = html.unescape(text)
    return WS_RE.sub(" ", text)


def entry_key(entry: dict) -> tuple:
    return (
        entry.get("srf_layer"),
        entry.get("operating_model"),
        entry.get("l5_variant"),
    )


def iso_date(value: str) -> dt.date | None:
    try:
        return dt.date.fromisoformat(value)
    except (TypeError, ValueError):
        return None


def git(*args: str, cwd: Path) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["git", *args],
        cwd=cwd,
        text=True,
        capture_output=True,
    )


def resolve_base(root: Path) -> str | None:
    env_sha = os.environ.get("FINDING_ROUTING_BASE_SHA") or os.environ.get(
        "GITHUB_BASE_SHA"
    )
    candidates: list[str] = []
    if env_sha:
        candidates.append(env_sha)
    base_ref = os.environ.get("GITHUB_BASE_REF")
    if base_ref:
        candidates.extend([f"origin/{base_ref}", base_ref])
    candidates.extend(["origin/develop", "develop"])
    for cand in candidates:
        probe = git("rev-parse", "--verify", cand, cwd=root)
        if probe.returncode != 0:
            continue
        sha = probe.stdout.strip()
        mb = git("merge-base", sha, "HEAD", cwd=root)
        if mb.returncode != 0 or not mb.stdout.strip():
            continue
        return sha
    return None


def file_at_rev(root: Path, rev: str, rel: str) -> str | None:
    proc = git("show", f"{rev}:{rel}", cwd=root)
    if proc.returncode != 0:
        return None
    return proc.stdout


def added_lines(old: str, new: str) -> list[str]:
    old_lines = old.splitlines()
    new_lines = new.splitlines()
    old_set = set(old_lines)
    # A rewritten line is a new-file line that did not exist in the old file.
    return [line for line in new_lines if line not in old_set]


def changelog_entry_blocks(html: str) -> list[str]:
    parts = CHANGELOG_ENTRY_SPLIT.split(html)
    return parts[1:] if len(parts) > 1 else []


def changelog_entry_names_schema(html: str, schema: str) -> bool:
    for block in changelog_entry_blocks(html):
        if "finding-routing.json" in block and schema in block:
            return True
    return False


def within_window(text: str, needle: str, anchors: list[str], window: int = 200) -> bool:
    lower = text.lower()
    n = needle.lower()
    start = 0
    while True:
        i = lower.find(n, start)
        if i < 0:
            return False
        lo = max(0, i - window)
        hi = min(len(text), i + len(needle) + window)
        chunk = text[lo:hi]
        if any(a.lower() in chunk.lower() for a in anchors):
            return True
        start = i + 1


def run_checks(ctx: Ctx) -> dict[int, list[str]]:
    fails: dict[int, list[str]] = {i: [] for i in range(1, 14)}

    def fail(n: int, msg: str) -> None:
        fails[n].append(msg)

    # Check 1
    try:
        routing = ctx.read_json(ROUTING_REL)
    except (OSError, json.JSONDecodeError) as exc:
        fail(1, f"finding-routing.json did not parse as JSON: {exc}")
        return fails
    if not isinstance(routing, dict):
        fail(1, "finding-routing.json root is not an object")
        return fails
    missing = [k for k in REQUIRED_TOP_KEYS if k not in routing]
    if missing:
        fail(1, f"missing top-level keys: {missing}")

    try:
        baseline = ctx.read_json(BASELINE_REL)
    except (OSError, json.JSONDecodeError) as exc:
        fail(2, f"baseline did not parse: {exc}")
        baseline = {"severity_bands": [], "entries": []}

    # Check 2
    bands = routing.get("severity_bands")
    if not isinstance(bands, list) or [b.get("id") for b in bands] != BAND_IDS:
        fail(2, f"severity_bands ids are not {BAND_IDS} in order")
    base_ranges = {
        b["id"]: b.get("cvss_style_range")
        for b in baseline.get("severity_bands", [])
        if isinstance(b, dict) and "id" in b
    }
    if isinstance(bands, list):
        for band in bands:
            bid = band.get("id")
            if bid in base_ranges and band.get("cvss_style_range") != base_ranges[bid]:
                fail(2, f"cvss_style_range changed for {bid}")

    # Check 3
    entries = routing.get("entries")
    base_entries = baseline.get("entries") if isinstance(baseline, dict) else []
    if not isinstance(entries, list) or len(entries) != 26:
        fail(3, f"entries has {0 if not isinstance(entries, list) else len(entries)} items, expected 26")
    else:
        cur_map = {entry_key(e): e for e in entries}
        base_map = {entry_key(e): e for e in base_entries}
        if set(cur_map) != set(base_map):
            fail(3, "entry key set (srf_layer, operating_model, l5_variant) differs from baseline")
        for key, base_e in base_map.items():
            if key in cur_map and cur_map[key] != base_e:
                fail(3, f"entry {key} is not equal to the baseline entry")
        for e in entries:
            ba = e.get("breach_action")
            if not isinstance(ba, dict) or any(k not in ba for k in BAND_IDS):
                fail(3, f"entry {entry_key(e)} missing breach_action keys")

    # Check 4
    raw_routing = ctx.read_text(ROUTING_REL)
    prev = json.dumps(routing.get("sources", {}).get("aivss", {}).get("previous_version", {}))
    for m in V08_RE.finditer(raw_routing):
        snippet = raw_routing[max(0, m.start() - 80): m.end() + 80]
        if '"version": "0.8"' not in snippet and "previous_version" not in snippet:
            fail(4, "v0.8 appears outside sources.aivss.previous_version")
            break
        # Allow only inside previous_version object text.
        if prev.find("0.8") == -1 and "previous_version" not in snippet:
            fail(4, "v0.8 appears outside previous_version")
            break
    if "risk-amplification" in raw_routing:
        fail(4, "risk-amplification appears in finding-routing.json")
    if "TBD" in raw_routing:
        fail(4, "TBD appears in finding-routing.json")

    # Check 5
    aivss = (routing.get("sources") or {}).get("aivss") or {}
    if aivss.get("version") != "1.0":
        fail(5, f"sources.aivss.version is {aivss.get('version')!r}, expected '1.0'")
    if aivss.get("name") != AIVSS_NAME:
        fail(5, "sources.aivss.name mismatch")
    if aivss.get("url") != "https://aivss.owasp.org/":
        fail(5, "sources.aivss.url mismatch")
    if aivss.get("document_url") != PDF_URL:
        fail(5, "sources.aivss.document_url mismatch")
    if aivss.get("published") != "2026-12-22":
        fail(5, "sources.aivss.published mismatch")
    if aivss.get("publisher") != PUBLISHER:
        fail(5, "sources.aivss.publisher mismatch")
    if aivss.get("reference_calculator") != "aivss-calc 1.5.0":
        fail(5, "sources.aivss.reference_calculator mismatch")
    if aivss.get("lifecycle_status") not in LIFECYCLE_STATUSES:
        fail(5, f"lifecycle_status {aivss.get('lifecycle_status')!r} is not in the F4 list")
    verified = iso_date(str(aivss.get("verified_on") or ""))
    if verified is None or verified < dt.date(2026, 12, 22):
        fail(5, f"verified_on {aivss.get('verified_on')!r} is not an ISO date on or after 2026-12-22")
    if aivss.get("previous_version") != PREVIOUS_VERSION:
        fail(5, "sources.aivss.previous_version mismatch")

    # Check 6
    sm = aivss.get("scoring_model") or {}
    if sm.get("arithmetic") is not False:
        fail(6, "scoring_model.arithmetic is not false")
    if sm.get("agentic_metrics") != AGENTIC_METRICS:
        fail(6, "scoring_model.agentic_metrics mismatch")
    if sm.get("effect_classes") != EFFECT_CLASSES:
        fail(6, "scoring_model.effect_classes mismatch")
    if sm.get("lookup_tables") != LOOKUP_TABLES:
        fail(6, "scoring_model.lookup_tables mismatch")
    if sm.get("aivss_floor") != AIVSS_FLOOR:
        fail(6, "scoring_model.aivss_floor mismatch")
    base = str(sm.get("base") or "")
    if "CVSS v4.0" not in base or "unmodified FIRST algorithm" not in base:
        fail(6, "scoring_model.base must name CVSS v4.0 and the unmodified FIRST algorithm")

    # Check 7
    me = aivss.get("missing_evidence") or {}
    if me.get("marker") != "X":
        fail(7, "missing_evidence.marker mismatch")
    if me.get("reported_range") != ["aivss_min", "aivss_max"]:
        fail(7, "missing_evidence.reported_range mismatch")
    if me.get("triage_rule") != TRIAGE_RULE:
        fail(7, "missing_evidence.triage_rule mismatch")
    if me.get("sole_basis_rule") != SOLE_BASIS_RULE:
        fail(7, "missing_evidence.sole_basis_rule mismatch")

    # Check 8
    rb = routing.get("routing_basis") or {}
    if rb.get("provenance") != "site_defined":
        fail(8, "routing_basis.provenance mismatch")
    if rb.get("band_input") != BAND_INPUT:
        fail(8, "routing_basis.band_input mismatch")
    if rb.get("provisional_findings") != PROVISIONAL_FINDINGS_D1A:
        fail(8, "routing_basis.provisional_findings mismatch (expected D1 option a)")

    # Check 9 (D2 option b: conformance_level_2 present)
    cl2 = aivss.get("conformance_level_2")
    if not isinstance(cl2, dict):
        fail(9, "sources.aivss.conformance_level_2 is missing")
    else:
        if cl2.get("scope_limit") != SCOPE_LIMIT:
            fail(9, "conformance_level_2.scope_limit mismatch")
        if cl2.get("baseline_rule") != BASELINE_RULE:
            fail(9, "conformance_level_2.baseline_rule mismatch")
        if cl2.get("non_cve_rule") != NON_CVE_RULE:
            fail(9, "conformance_level_2.non_cve_rule mismatch")

    # Check 10
    ver = str(routing.get("$schema_version") or "")
    parts = ver.split(".")
    if ver != SCHEMA_VERSION:
        fail(10, f"$schema_version is {ver!r}, expected {SCHEMA_VERSION!r}")
    if len(parts) != 3 or any(p == "" for p in parts):
        fail(10, f"$schema_version {ver!r} does not have three dot-separated parts")
    try:
        changelog = ctx.read_text(CHANGELOG_REL)
    except OSError as exc:
        fail(10, f"cannot read changelog: {exc}")
        changelog = ""
    if not changelog_entry_names_schema(changelog, SCHEMA_VERSION):
        fail(
            10,
            "changelog/index.html has no dated entry that names both "
            "finding-routing.json and $schema_version "
            f"{SCHEMA_VERSION}",
        )

    # Check 11
    try:
        lifecycle = normalize_text(ctx.read_text(LIFECYCLE_REL))
        llms = normalize_text(ctx.read_text(LLMS_REL))
        llms_full = normalize_text(ctx.read_text(LLMS_FULL_REL))
        index_raw = ctx.read_text(INDEX_REL)
        index = json.loads(index_raw)
    except (OSError, json.JSONDecodeError) as exc:
        fail(11, f"text parity inputs failed: {exc}")
    else:
        texts = {
            "lifecycle": lifecycle,
            "llms.txt": llms,
            "llms-full.txt": llms_full,
            "index.json": normalize_text(index_raw),
        }
        for name, text in texts.items():
            if within_window(text, "v0.8", ["AIVSS", "Scoring System"]):
                fail(11, f"{name}: v0.8 within 200 characters of AIVSS or Scoring System")
            if STALE_NAME_RE.search(text):
                fail(11, f"{name}: AI Vulnerability Scoring System without Agentic prefix")
            if "risk-amplification" in text:
                fail(11, f"{name}: risk-amplification")
            if within_window(text, "TBD", ["AIVSS"]):
                fail(11, f"{name}: TBD within 200 characters of AIVSS")
            for stale in (
                "Twenty layer-by-operating-model",
                "full twenty",
                "Twenty entries",
            ):
                if stale.lower() in text.lower():
                    fail(11, f"{name}: stale count phrase {stale!r}")

        def has_v10(text: str) -> bool:
            return (
                "AIVSS v1.0" in text
                or "Agentic AI Vulnerability Scoring System, v1.0" in text
            )

        for name, text in (
            ("lifecycle", lifecycle),
            ("llms.txt", llms),
            ("llms-full.txt", llms_full),
        ):
            if not has_v10(text):
                fail(11, f"{name}: missing AIVSS v1.0")
            if "never lower than" not in text:
                fail(11, f"{name}: missing phrase 'never lower than'")
        if "Site interpretation" not in lifecycle:
            fail(11, "lifecycle page missing Site interpretation")
        if "Site interpretation" not in llms_full:
            fail(11, "llms-full.txt missing Site interpretation")

        files = index.get("files") if isinstance(index, dict) else None
        rec = None
        if isinstance(files, list):
            rec = next((f for f in files if f.get("file") == "finding-routing.json"), None)
        if not rec:
            fail(11, "data/index.json has no finding-routing.json record")
        else:
            if rec.get("record_count") != len(routing.get("entries") or []):
                fail(11, "data/index.json record_count does not equal len(entries)")
            if rec.get("record_count") != 26:
                fail(11, f"data/index.json record_count is {rec.get('record_count')}, expected 26")
            if COUNT_INDEX not in str(rec.get("description") or ""):
                fail(11, "data/index.json finding-routing description missing exact count phrase")

        if COUNT_LIFECYCLE not in lifecycle:
            fail(11, "lifecycle routing paragraph missing exact count phrase")
        llms_raw = ctx.read_text(LLMS_REL)
        routing_lines = [
            line for line in llms_raw.splitlines()
            if line.startswith("- [Finding Routing Reference]")
        ]
        if not routing_lines:
            fail(11, "llms.txt missing Finding Routing Reference line")
        elif COUNT_LLMS not in routing_lines[0]:
            fail(11, "llms.txt Finding Routing Reference line missing exact count phrase")
        marker = "### Finding Routing Reference"
        chunk = ctx.read_text(LLMS_FULL_REL)
        if marker in chunk:
            after = chunk.split(marker, 1)[1]
            next_head = after.find("\n### ")
            chunk = after if next_head < 0 else after[:next_head]
        if COUNT_LLMS_FULL not in chunk:
            fail(11, "llms-full.txt finding routing entry missing exact count phrase")

    # Check 12
    base = resolve_base(ctx.root)
    if not base:
        fail(12, "comparison base could not be fetched; refusing to pass")
    else:
        em = "\u2014"
        en = "\u2013"
        range_en = 0
        if isinstance(bands, list):
            for band in bands:
                rng = str(band.get("cvss_style_range") or "")
                range_en += rng.count(en)
        if range_en != 4:
            fail(12, f"cvss_style_range U+2013 count is {range_en}, expected 4")
        for rel in CHANGED_PATHS:
            old = file_at_rev(ctx.root, base, rel)
            try:
                new = ctx.read_text(rel)
            except OSError:
                if rel in ctx.overlays:
                    new = ctx.overlays[rel]
                elif old is None and not (ctx.root / rel).exists():
                    continue
                else:
                    fail(12, f"cannot read {rel} for dash check")
                    continue
            if old is None:
                old = ""
            for line in added_lines(old, new):
                if em in line:
                    fail(12, f"U+2014 in added or rewritten line of {rel}")
                if en in line:
                    if "cvss_style_range" in line:
                        continue
                    fail(12, f"U+2013 in added or rewritten line of {rel}")

    # Check 13: persona binding for finding-routing (same rule as
    # build/verify_knowledge_layer.py).
    try:
        personas_doc = ctx.read_json(PERSONAS_REL)
        allowed = {p["id"] for p in personas_doc.get("personas", [])}
        allowed |= {s["id"] for s in personas_doc.get("sector_specializations", [])}
        found: list[Any] = []

        def collect(obj: Any) -> None:
            if isinstance(obj, dict):
                if "accountable_persona" in obj:
                    found.append(obj["accountable_persona"])
                for v in obj.values():
                    collect(v)
            elif isinstance(obj, list):
                for v in obj:
                    collect(v)

        collect(routing)
        bad_bind = sorted(
            {p for p in found if not isinstance(p, str) or p not in allowed}
        )
        if bad_bind:
            fail(13, f"finding-routing accountable_persona values do not resolve: {bad_bind[:5]}")
        if not found:
            fail(13, "finding-routing.json declares no accountable_persona values")
    except (OSError, json.JSONDecodeError, KeyError) as exc:
        fail(13, f"persona binding check failed: {exc}")

    return fails


def report(fails: dict[int, list[str]], heading: str) -> int:
    bad = 0
    print(heading)
    for n in range(1, 14):
        msgs = fails[n]
        if msgs:
            bad += 1
            print(f"FAIL  check {n}: {msgs[0]}")
            for extra in msgs[1:]:
                print(f"      {extra}")
        else:
            print(f"ok    check {n}")
    passed = 13 - bad
    print(f"{passed}/13 checks passed")
    return bad


def mutate_and_expect(ctx: Ctx, n: int, expected: set[int], apply) -> bool:
    overlays = dict(ctx.overlays)
    routing = json.loads(ctx.read_text(ROUTING_REL))
    apply(overlays, routing)
    if ROUTING_REL not in overlays:
        overlays[ROUTING_REL] = json.dumps(routing, indent=2, ensure_ascii=False) + "\n"
    mutated = Ctx(ctx.root, overlays)
    fails = run_checks(mutated)
    failed = {i for i, msgs in fails.items() if msgs}
    if not expected.issubset(failed):
        print(
            f"FAIL  mutation {n}: expected checks {sorted(expected)} to fail; "
            f"failed {sorted(failed)}"
        )
        for i in sorted(expected - failed):
            print(f"      check {i} did not fail")
        return False
    print(f"ok    mutation {n} failed check(s) {sorted(expected)}")
    return True


def run_mutations(ctx: Ctx) -> int:
    def m1(overlays, routing):
        routing.pop("accountability_convention", None)

    def m2(overlays, routing):
        routing["severity_bands"][3]["id"] = "Low"

    def m3(overlays, routing):
        routing["entries"] = [
            e for e in routing["entries"]
            if e.get("operating_model") != "Self-Managed" or e.get("srf_layer") != "L1"
        ]

    def m4(overlays, routing):
        routing["entries"][0]["accountable_persona"] = "not-the-original-persona"

    def m5(overlays, routing):
        routing["entries"][0]["layer_name"] = "Renamed layer"

    def m6(overlays, routing):
        routing["sources"]["aivss"]["version"] = "v0.8 (released March 2026)"

    def m7(overlays, routing):
        routing["severity_bands"][0]["note"] = "TBD pending the full v0.8 scoring calculator"

    def m8(overlays, routing):
        routing["sources"]["aivss"]["lifecycle_status"] = "retired"

    def m9(overlays, routing):
        routing["sources"]["aivss"]["verified_on"] = "2026-12-01"

    def m10(overlays, routing):
        routing["sources"]["aivss"]["name"] = "OWASP AI Vulnerability Scoring System (AIVSS)"

    def m11(overlays, routing):
        routing["sources"]["aivss"]["scoring_model"]["arithmetic"] = True

    def m12(overlays, routing):
        routing["sources"]["aivss"]["scoring_model"]["aivss_floor"] = "no floor"

    def m13(overlays, routing):
        routing["sources"]["aivss"]["missing_evidence"]["triage_rule"] = (
            "Triage at aivss_min only when provisional_class is true"
        )

    def m14(overlays, routing):
        routing["routing_basis"]["provisional_findings"] = PROVISIONAL_FINDINGS_D1B

    def m15(overlays, routing):
        routing["sources"]["aivss"].pop("conformance_level_2", None)

    def m16(overlays, routing):
        routing["$schema_version"] = "0.1"

    def m17(overlays, routing):
        overlays[LLMS_FULL_REL] = ctx.read_text(LLMS_FULL_REL).replace(
            "26 entries:", "Twenty entries, leftover plus"
        )

    def m18(overlays, routing):
        overlays[LLMS_FULL_REL] = ctx.read_text(LLMS_FULL_REL).replace(
            "OWASP Agentic AI Vulnerability Scoring System, v1.0",
            "OWASP Agentic AI Scoring System, v0.8",
        )

    def m19(overlays, routing):
        overlays[LIFECYCLE_REL] = ctx.read_text(LIFECYCLE_REL).replace(
            "OWASP Agentic AI Vulnerability Scoring System",
            "OWASP AI Vulnerability Scoring System",
            1,
        )

    def m20(overlays, routing):
        index = json.loads(ctx.read_text(INDEX_REL))
        for rec in index["files"]:
            if rec.get("file") == "finding-routing.json":
                rec["record_count"] = 20
        overlays[INDEX_REL] = json.dumps(index, indent=1, ensure_ascii=False) + "\n"

    def m21(overlays, routing):
        overlays[LIFECYCLE_REL] = ctx.read_text(LIFECYCLE_REL).replace(
            "AIVSS v1.0 (published December 22, 2026)",
            "AIVSS v1.0 (published December 22, 2026)\u2014",
            1,
        )

    def m22(overlays, routing):
        personas = json.loads(ctx.read_text(PERSONAS_REL))
        target = routing["entries"][0]["accountable_persona"]
        for p in personas.get("personas", []):
            if p.get("id") == target:
                p["id"] = target + "-renamed"
                break
        overlays[PERSONAS_REL] = json.dumps(personas, indent=2, ensure_ascii=False) + "\n"

    def m23(overlays, routing):
        overlays[LIFECYCLE_REL] = ctx.read_text(LIFECYCLE_REL).replace(
            "The full set of 26",
            "The full set of 24",
            1,
        )

    def m24(overlays, routing):
        overlays[LLMS_REL] = ctx.read_text(LLMS_REL).replace(
            COUNT_LLMS,
            "24 layer-by-operating-model entries",
            1,
        )

    def m25(overlays, routing):
        overlays[LLMS_FULL_REL] = ctx.read_text(LLMS_FULL_REL).replace(
            COUNT_LLMS_FULL,
            "24 entries:",
            1,
        )

    def m26(overlays, routing):
        index = json.loads(ctx.read_text(INDEX_REL))
        for rec in index["files"]:
            if rec.get("file") == "finding-routing.json":
                rec["description"] = rec["description"].replace(
                    COUNT_INDEX,
                    "24 layer-by-operating-model entries",
                    1,
                )
        overlays[INDEX_REL] = json.dumps(index, indent=1, ensure_ascii=False) + "\n"

    def m27(overlays, routing):
        html = ctx.read_text(CHANGELOG_REL)
        rebuilt = [CHANGELOG_ENTRY_SPLIT.split(html)[0]]
        for block in changelog_entry_blocks(html):
            if "finding-routing.json" in block:
                block = block.replace(SCHEMA_VERSION, "9.9.9")
            rebuilt.append(block)
        overlays[CHANGELOG_REL] = '<div class="rel__entry">'.join(rebuilt)

    sequence = [
        (1, {1}, m1),
        (2, {2}, m2),
        (3, {3}, m3),
        (4, {3}, m4),
        (5, {3}, m5),
        (6, {4, 5}, m6),
        (7, {4}, m7),
        (8, {5}, m8),
        (9, {5}, m9),
        (10, {5}, m10),
        (11, {6}, m11),
        (12, {6}, m12),
        (13, {7}, m13),
        (14, {8}, m14),
        (15, {9}, m15),
        (16, {10}, m16),
        (17, {11}, m17),
        (18, {11}, m18),
        (19, {11}, m19),
        (20, {11}, m20),
        (21, {12}, m21),
        (22, {13}, m22),
        (23, {11}, m23),
        (24, {11}, m24),
        (25, {11}, m25),
        (26, {11}, m26),
        (27, {10}, m27),
    ]

    passed = 0
    print("Mutation tests")
    for n, expected, fn in sequence:
        if mutate_and_expect(ctx, n, expected, fn):
            passed += 1
    total = len(sequence)
    print(f"{passed}/{total} mutation tests passed")
    return total - passed


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mutate", action="store_true")
    parser.add_argument("--root", type=Path, default=ROOT)
    args = parser.parse_args()
    ctx = Ctx(args.root.resolve())
    if args.mutate:
        return 1 if run_mutations(ctx) else 0
    fails = run_checks(ctx)
    return 1 if report(fails, "Finding routing reference checks") else 0


if __name__ == "__main__":
    sys.exit(main())
