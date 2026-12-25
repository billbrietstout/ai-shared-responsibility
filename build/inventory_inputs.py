#!/usr/bin/env python3
"""Current inventory input identity (N-23a / N-23b) and corpus coverage (N-23c).

The 12-path manifest covers every repository data file read by
build/generate_whitepaper_inventory.py, build/build_research_index.py, and
build/build_research_provenance_registry.py. Generator scripts are code, not
data inputs. Stamp targets and intermediate generated JSON files are outputs:

  agentic-ai-security/index.html
  assess/whitepaper-assessment/index.html
  .github/research-index/research-index.json
  .github/research-index/public-summary.json
  .github/research-index/research-index.delta.json
  data/research-provenance-registry.json

data/whitepaper-inventory.slim.json is written by the inventory generator and
then read by the index generator, so it is a manifest input (candidate state).
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import research_crosswalk as cx  # noqa: E402

# Approved historical provenance baseline (Section 3.1). Changing it needs
# Bill Stout's approval. Not a current-checkout commit.
PINNED_BASELINE_COMMIT = "97b5f621017f8004f2a187a2a6c69b4b9cd0d898"
SNAPSHOT_DATE = "2026-12-15"
SNAPSHOT_DATE_MEANING = "baseline-review-date"

# Reviewed boundary constants (Section 9.4). These are owner-approved
# expectations for the Version 0.4 gap map, not inventory paper counts.
# Changing them needs Bill Stout's approval.
REVIEWED_GAP_KEY_COUNT = 23
REVIEWED_GAP_QUESTION_COUNT = 25

PAPER_ID_RE = re.compile(r"^WP-[0-9]{4}$")
COMMIT_RE = re.compile(r"^[0-9a-f]{40}$")
SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
D7_DROPPED = ("src-2", "src-3", "src-4")

ALLOWED_ROLES = (
    "inventory-source",
    "inventory-projection",
    "catalog",
    "provenance-control",
    "gap-mapping",
    "pointer-source",
)

# Sorted by path. Roles follow Section 3.2.
INPUT_SPECS = (
    ("build/fixtures/whitepapers.json", "inventory-source"),
    ("data/ai-agentic-principles.json", "catalog"),
    ("data/attack-inventory.json", "pointer-source"),
    ("data/research-provenance-overlay.json", "provenance-control"),
    ("data/research-provenance-schedule.json", "provenance-control"),
    ("data/security-principles.json", "catalog"),
    ("data/sources.json", "catalog"),
    ("data/threats.json", "pointer-source"),
    ("data/whitepaper-inventory.slim.json", "inventory-projection"),
    ("data/whitepapers.json", "inventory-projection"),
    ("data/whitepapers.slim.json", "inventory-projection"),
    (".github/research/03-gap-mapping.md", "gap-mapping"),
)

GENERATOR_OUTPUT_PATHS = (
    "agentic-ai-security/index.html",
    "assess/whitepaper-assessment/index.html",
    ".github/research-index/research-index.json",
    ".github/research-index/public-summary.json",
    ".github/research-index/research-index.delta.json",
    "data/research-provenance-registry.json",
)

PROVENANCE_OUTPUT_PATHS = (
    ".github/research-index/research-index.json",
    ".github/research-index/public-summary.json",
    ".github/research-index/research-index.delta.json",
    "data/research-provenance-registry.json",
)


class ManifestError(Exception):
    """Raised when a manifest input cannot be hashed or does not meet Section 8."""

    def __init__(self, category, message):
        super().__init__(message)
        self.category = category
        self.message = message


class IdentityError(Exception):
    """Raised at the first failing Section 4 stage."""

    def __init__(self, stage, message):
        super().__init__(message)
        self.stage = stage
        self.message = message


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: str) -> str:
    with open(path, "rb") as fh:
        return sha256_bytes(fh.read())


def enforce_text_hygiene(path: str, data: bytes) -> None:
    """Fail if a manifest input has CR, a BOM, or not exactly one trailing LF."""
    rel = path.replace("\\", "/")
    if data.startswith(b"\xef\xbb\xbf"):
        raise ManifestError("N23B_INPUTS", f"{rel} has a UTF-8 byte order mark")
    if b"\r" in data:
        raise ManifestError("N23B_INPUTS", f"{rel} contains a carriage return byte")
    if not data.endswith(b"\n"):
        raise ManifestError("N23B_INPUTS", f"{rel} is missing a trailing line feed")
    if data.endswith(b"\n\n"):
        raise ManifestError("N23B_INPUTS", f"{rel} has more than one trailing line feed")


def resolve_baseline_commit(overlay) -> str:
    """Return the overlay pin, or fail. Never falls back to the checkout commit."""
    value = None
    if isinstance(overlay, dict):
        value = overlay.get("source_snapshot_commit")
    if not isinstance(value, str) or not COMMIT_RE.fullmatch(value):
        raise SystemExit(
            "N23A_BASELINE: overlay source_snapshot_commit is missing or is not "
            "40 lowercase hexadecimal characters"
        )
    if value != PINNED_BASELINE_COMMIT:
        raise SystemExit(
            "N23A_BASELINE: overlay source_snapshot_commit "
            f"{value} does not equal the pinned baseline {PINNED_BASELINE_COMMIT}"
        )
    return value


def load_overlay_or_fail(repo: str):
    path = os.path.join(repo, "data", "research-provenance-overlay.json")
    if not os.path.isfile(path):
        raise SystemExit(
            "N23A_BASELINE: data/research-provenance-overlay.json is missing; "
            "refusing to substitute the current checkout commit"
        )
    overlay = cx.load_overlay(repo)
    resolve_baseline_commit(overlay)
    return overlay


def _inventory_updated(repo: str) -> str:
    path = os.path.join(repo, "data", "whitepapers.json")
    with open(path, encoding="utf-8") as fh:
        doc = json.load(fh)
    updated = doc.get("updated")
    if not isinstance(updated, str) or not updated.strip():
        raise ManifestError("N23B_INPUTS", "data/whitepapers.json has no updated date")
    return updated.strip()


def _head_blob(repo: str, rel: str):
    """Return the HEAD blob bytes for rel, or None when Git is unavailable."""
    import subprocess

    result = subprocess.run(
        ["git", "-C", repo, "show", f"HEAD:{rel}"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    if result.returncode != 0:
        return None
    return result.stdout


def build_current_inventory_inputs(repo: str) -> dict:
    """Build the 12-entry manifest from raw working-tree bytes (Section 3.3)."""
    repo = os.path.abspath(repo)
    seen = set()
    entries = []
    for rel, role in INPUT_SPECS:
        if rel in seen:
            raise ManifestError("N23B_INPUTS", f"duplicate manifest path {rel}")
        seen.add(rel)
        if role not in ALLOWED_ROLES:
            raise ManifestError("N23B_INPUTS", f"disallowed role {role} for {rel}")
        path = os.path.join(repo, *rel.split("/"))
        try:
            with open(path, "rb") as fh:
                data = fh.read()
        except OSError as exc:
            raise ManifestError("N23B_INPUTS", f"cannot read {rel}: {exc}") from exc
        enforce_text_hygiene(rel, data)
        blob = _head_blob(repo, rel)
        if blob is not None and blob != data:
            raise ManifestError(
                "N23B_INPUTS",
                f"{rel} working tree differs from the HEAD blob",
            )
        entries.append({"path": rel, "role": role, "sha256": sha256_bytes(data)})
    entries.sort(key=lambda e: e["path"])
    if len(entries) != 12:
        raise ManifestError("N23B_INPUTS", f"expected 12 inputs, got {len(entries)}")
    return {
        "inventory_updated": _inventory_updated(repo),
        "source_commit": None,
        "inputs": entries,
    }


def manifests_equal(stored, recomputed) -> bool:
    return stored == recomputed


def _as_id_list(name, values):
    if not isinstance(values, list):
        raise IdentityError("type", f"{name} is not a list")
    return values


def _check_paper_ids(name, values):
    values = _as_id_list(name, values)
    for i, item in enumerate(values):
        if not isinstance(item, str):
            raise IdentityError("type", f"{name}[{i}] is not a string")
        if not PAPER_ID_RE.fullmatch(item):
            raise IdentityError("format", f"{name}[{i}] {item!r} is not a paper ID")
    if len(values) != len(set(values)):
        dupes = sorted({v for v in values if values.count(v) > 1})
        raise IdentityError("uniqueness", f"{name} has duplicate IDs: {dupes[:8]}")
    return list(values)


def _check_canonical_ids(name, values):
    values = _as_id_list(name, values)
    for i, item in enumerate(values):
        if not isinstance(item, str):
            raise IdentityError("type", f"{name}[{i}] is not a string")
        if not item or item != item.strip():
            raise IdentityError("format", f"{name}[{i}] is empty or padded")
    if len(values) != len(set(values)):
        dupes = sorted({v for v in values if values.count(v) > 1})
        raise IdentityError("uniqueness", f"{name} has duplicate IDs: {dupes[:8]}")
    return list(values)


def included_fixture_ids(fixture) -> list:
    papers = fixture.get("papers")
    if not isinstance(papers, list):
        raise IdentityError("type", "fixture papers is not a list")
    ids = []
    for i, row in enumerate(papers):
        if not isinstance(row, dict):
            raise IdentityError("type", f"fixture papers[{i}] is not an object")
        wp_id = row.get("wp_id")
        decision = row.get("decision")
        state = row.get("state")
        if decision == "include" and state == "open":
            ids.append(wp_id)
    return _check_paper_ids("fixture included wp_id", ids)


def _json_ids(path, key="papers", id_field="wp_id"):
    with open(path, encoding="utf-8") as fh:
        doc = json.load(fh)
    rows = doc.get(key)
    if not isinstance(rows, list):
        raise IdentityError("type", f"{path} {key} is not a list")
    return [row.get(id_field) for row in rows]


def check_corpus_identity(repo: str) -> dict:
    """Section 4: type, format, uniqueness, then set equality. Fail at first stage."""
    repo = os.path.abspath(repo)
    def load(rel):
        with open(os.path.join(repo, *rel.split("/")), encoding="utf-8") as fh:
            return json.load(fh)

    fixture = load("build/fixtures/whitepapers.json")
    wp = load("data/whitepapers.json")
    slim = load("data/whitepapers.slim.json")
    inv = load("data/whitepaper-inventory.slim.json")
    with open(cx.research_index_path("research-index.json", repo), encoding="utf-8") as fh:
        ri = json.load(fh)
    reg = load("data/research-provenance-registry.json")

    fixture_ids = included_fixture_ids(fixture)
    wp_ids = _check_paper_ids("data/whitepapers.json wp_id", [p.get("wp_id") for p in wp.get("papers") or []])
    slim_ids = _check_paper_ids("data/whitepapers.slim.json wp_id", [p.get("wp_id") for p in slim.get("papers") or []])
    inv_ids = _check_paper_ids("data/whitepaper-inventory.slim.json i", [p.get("i") for p in inv.get("papers") or []])
    index_ids = _check_paper_ids("research-index papers wp_id", [p.get("wp_id") for p in ri.get("papers") or []])

    sets = {
        "fixture": set(fixture_ids),
        "whitepapers": set(wp_ids),
        "whitepapers.slim": set(slim_ids),
        "inventory.slim": set(inv_ids),
        "index": set(index_ids),
    }
    names = list(sets)
    base = sets[names[0]]
    for name in names[1:]:
        if sets[name] != base:
            raise IdentityError(
                "equality",
                f"included ID set {name} differs from fixture "
                f"(only_in_{name}={sorted(sets[name] - base)[:8]} "
                f"only_in_fixture={sorted(base - sets[name])[:8]})",
            )

    if wp.get("count") != len(wp.get("papers") or []):
        raise IdentityError("equality", "data/whitepapers.json count does not equal its row count")
    if slim.get("count") != len(slim.get("papers") or []):
        raise IdentityError("equality", "data/whitepapers.slim.json count does not equal its row count")
    if (inv.get("counts") or {}).get("all") != len(inv.get("papers") or []):
        raise IdentityError("equality", "data/whitepaper-inventory.slim.json counts.all does not equal its row count")
    if (ri.get("header") or {}).get("counts", {}).get("monitored_papers") != len(ri.get("papers") or []):
        raise IdentityError("equality", "index counts.monitored_papers does not equal index papers rows")
    if (reg.get("header") or {}).get("counts", {}).get("papers_read") != len(inv.get("papers") or []):
        raise IdentityError("equality", "registry counts.papers_read does not equal the included inventory count")

    org = [row for row in inv.get("papers") or [] if row.get("k") == "org"]
    research = [row for row in inv.get("papers") or [] if row.get("k") == "research"]
    counts = inv.get("counts") or {}
    if counts.get("org") != len(org) or counts.get("research") != len(research):
        raise IdentityError("equality", "counts.org and counts.research are not derived from k values")
    if counts.get("org", 0) + counts.get("research", 0) != counts.get("all"):
        raise IdentityError("equality", "counts.org + counts.research does not equal counts.all")

    canonical = _check_canonical_ids(
        "registry canonical_source_id",
        [r.get("canonical_source_id") for r in reg.get("records") or []],
    )
    if len(canonical) != len(set(canonical)):
        raise IdentityError("uniqueness", "registry canonical_source_id is not unique")

    alias_owner = {}
    for rec in reg.get("records") or []:
        cid = rec.get("canonical_source_id")
        aliases = list(rec.get("aliases") or [])
        if cid not in aliases:
            aliases.append(cid)
        for alias in aliases:
            if not isinstance(alias, str) or not alias:
                raise IdentityError("format", f"empty alias on {cid}")
            if alias in alias_owner and alias_owner[alias] != cid:
                raise IdentityError(
                    "uniqueness",
                    f"alias {alias} resolves to {alias_owner[alias]} and {cid}",
                )
            alias_owner[alias] = cid

    included = set(inv_ids)
    missing_in_registry = []
    for wp_id in included:
        cid = alias_owner.get(wp_id)
        if not cid:
            missing_in_registry.append(wp_id)
    if missing_in_registry:
        raise IdentityError(
            "equality",
            f"included papers missing from registry aliases: {missing_in_registry[:8]}",
        )

    public_ids = [r.get("canonical_source_id") for r in reg.get("public_records") or []]
    for dropped in D7_DROPPED:
        if dropped in public_ids:
            raise IdentityError("equality", f"D7 exclusion {dropped} is present in public_records")

    return {
        "included_count": len(included),
        "included_ids": sorted(included),
    }


def check_n23a_headers(ri_header, reg_header, overlay) -> list:
    """Return a list of N-23a failure strings. Empty means pass."""
    fails = []
    commit = None
    try:
        commit = resolve_baseline_commit(overlay)
    except SystemExit as exc:
        fails.append(str(exc))
        commit = overlay.get("source_snapshot_commit") if isinstance(overlay, dict) else None
    for label, header in (("research-index", ri_header), ("registry", reg_header)):
        if not isinstance(header, dict):
            fails.append(f"{label} header is missing")
            continue
        if header.get("repo_commit") != PINNED_BASELINE_COMMIT:
            fails.append(
                f"N23A_BASELINE: {label} repo_commit {header.get('repo_commit')!r} does not equal "
                f"{PINNED_BASELINE_COMMIT}"
            )
        if commit is not None and header.get("repo_commit") != commit:
            fails.append(f"N23A_BASELINE: {label} repo_commit does not equal the overlay pin")
        if header.get("snapshot_date") != SNAPSHOT_DATE:
            fails.append(
                f"N23A_BASELINE: {label} snapshot_date {header.get('snapshot_date')!r} does not equal {SNAPSHOT_DATE}"
            )
        if header.get("snapshot_date_meaning") != SNAPSHOT_DATE_MEANING:
            fails.append(
                f"N23A_BASELINE: {label} snapshot_date_meaning {header.get('snapshot_date_meaning')!r} "
                f"does not equal {SNAPSHOT_DATE_MEANING!r}"
            )
    return fails


def check_n23b_headers(ri_header, reg_header, expected_manifest) -> list:
    fails = []
    expected_inputs = {
        e["path"]: e for e in (expected_manifest or {}).get("inputs") or []
    }
    for label, header in (("research-index", ri_header), ("registry", reg_header)):
        stored = None if not isinstance(header, dict) else header.get("current_inventory_inputs")
        if stored is None:
            fails.append(f"N23B_INPUTS: {label} is missing current_inventory_inputs")
            continue
        stored_inputs = {e["path"]: e for e in (stored.get("inputs") or []) if isinstance(e, dict) and "path" in e}
        if len(stored.get("inputs") or []) != 12:
            fails.append(f"N23B_INPUTS: {label} does not list exactly 12 inputs")
        for path, entry in expected_inputs.items():
            if path not in stored_inputs:
                fails.append(f"N23B_INPUTS: {path} is missing from {label}")
            elif stored_inputs[path] != entry:
                fails.append(f"N23B_INPUTS: {path} digest or role in {label} does not match the working tree")
        extra = sorted(set(stored_inputs) - set(expected_inputs))
        for path in extra:
            fails.append(f"N23B_INPUTS: extra manifest path {path} in {label}")
        if not fails and stored != expected_manifest:
            fails.append(f"N23B_INPUTS: {label} current_inventory_inputs does not equal the recomputed manifest")
    return fails
