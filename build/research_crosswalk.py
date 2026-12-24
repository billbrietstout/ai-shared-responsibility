#!/usr/bin/env python3
"""Canonical identity and alias helpers for the research provenance registry.

Fixes staged crosswalk defects D-A (alias uniqueness) and D-B (shared URL
talk merge) before the derived registry view is generated. Applies owner
decisions D2, D7, and D8. Does not change data/sources.json.
"""
from __future__ import annotations

import json
import os
import re
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

PROVENANCE_4 = (
    "official-srf",
    "external-source",
    "srf-extension",
    "site-interpretation",
)
SOURCE_KIND_6 = (
    "law-regulation",
    "standard",
    "framework-guidance",
    "paper",
    "talk",
    "secondary-web-summary",
)
SDP_H1 = ("published_source", "site_defined", "site_synthesized")
LIFECYCLE_STATES = (
    "active",
    "pending_effective_date",
    "superseded",
    "deprecated",
)
ACCESS_DEPTHS = (
    "full-text-reviewed",
    "passage-reviewed",
    "abstract-only",
    "inventory-only",
    "not-opened",
)
BOUNDARY_CLASSES = (
    "public-open",
    "restricted-excluded",
    "commercial-excluded",
)
LINK_STATUSES = ("ok", "redirected", "broken", "unchecked")

ARXIV_ABS_RE = re.compile(r"arxiv\.org/abs/(\d{4}\.\d{4,5})", re.I)


def repo_root(explicit=None):
    return os.path.abspath(explicit or ROOT)


def load_json(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def norm_url(u):
    return (u or "").strip().rstrip("/").lower()


def shortest_canonical(anchors):
    return sorted(anchors, key=lambda a: (len(a), a))[0]


# Held research index lives under .github/ so GitHub Pages (repo-root + .nojekyll)
# does not publish it. Pages serves the branch root, including data/ and _* paths.
RESEARCH_INDEX_REL = os.path.join(".github", "research-index")
WORKING_INTERNAL_GAP_STATUS_KEY = "working_" + "internal_gap_status"
PAGES_SKIP_DIR_NAMES = {".git", ".github", "__pycache__", "node_modules"}


def research_index_dir(root=None):
    return os.path.join(repo_root(root), RESEARCH_INDEX_REL)


def research_index_path(name, root=None):
    return os.path.join(research_index_dir(root), name)


def web_served_internal_gap_status_hits(root=None):
    """Return relative paths under Pages-served trees that contain the held status key.

    Compatibility scanner used by existing G10 checks. It skips dot-prefixed
    files, replaces UTF-8 decode errors, and ignores read errors. Section 7.1
    forbids that for the publication gate; build/check_g10_served.py is the
    fail-closed scanner. Keep this function unchanged so existing callers and
    tests stay green.
    """
    repo = repo_root(root)
    needle = WORKING_INTERNAL_GAP_STATUS_KEY
    hits = []
    for dirpath, dirnames, filenames in os.walk(repo):
        dirnames[:] = [
            d for d in dirnames if d not in PAGES_SKIP_DIR_NAMES and not d.startswith(".")
        ]
        rel_dir = os.path.relpath(dirpath, repo)
        parts = [] if rel_dir == "." else rel_dir.split(os.sep)
        if parts and (parts[0] in PAGES_SKIP_DIR_NAMES or parts[0].startswith(".")):
            dirnames[:] = []
            continue
        for name in filenames:
            if name.startswith("."):
                continue
            path = os.path.join(dirpath, name)
            try:
                with open(path, encoding="utf-8", errors="replace") as fh:
                    text = fh.read()
            except OSError:
                continue
            if needle in text:
                hits.append(os.path.relpath(path, repo).replace("\\", "/"))
    return sorted(hits)


def load_overlay(root=None):
    root = repo_root(root)
    return load_json(os.path.join(root, "data", "research-provenance-overlay.json"))


def load_schedule(root=None):
    root = repo_root(root)
    return load_json(os.path.join(root, "data", "research-provenance-schedule.json"))


def alias_to_canonical_map(overlay):
    """Return alias -> canonical for D2 merges and D8."""
    out = {}
    for group in overlay.get("d2_merge_shared_url_groups") or []:
        cid = group["canonical_source_id"]
        out[cid] = cid
        for alias in group.get("aliases") or []:
            out[alias] = cid
    for alias, cid in (overlay.get("d8_aliases") or {}).items():
        out[alias] = cid
        out[cid] = cid
    return out


def distinct_shared_url_anchor_sets(overlay):
    sets = []
    for group in overlay.get("d2_keep_distinct_shared_url_groups") or []:
        sets.append(frozenset(group["anchors"]))
    return sets


def canonical_for_anchor(anchor, overlay):
    mapping = alias_to_canonical_map(overlay)
    return mapping.get(anchor, anchor)


def d7_dropped(overlay):
    return set(overlay.get("d7_dropped_from_public_registry") or [])


SOURCE_LINEAGE_FIELDS = ("source_kind", "origin_id", "derived_from")


class SourceLineageError(ValueError):
    """Raised when overlay source_lineage cannot be applied."""


def kind_resolution_for(cid, overlay):
    d8k = overlay.get("d8_kind_resolution") or {}
    if cid in d8k:
        return d8k[cid]
    for group in overlay.get("d2_merge_shared_url_groups") or []:
        if group["canonical_source_id"] == cid and group.get("kind_resolution"):
            return group["kind_resolution"]
    return None


def _nonempty_text(value, label):
    if not isinstance(value, str) or not re.search(r"\S", value):
        raise SourceLineageError(f"{label} is empty or whitespace-only")
    return value


def validate_source_lineage(overlay, canonical_ids, alias_to_canonical=None):
    """Fail closed on dangling, non-canonical, unknown, empty, or D8-conflict keys."""
    rows = overlay.get("source_lineage")
    if rows is None:
        return
    if not isinstance(rows, dict):
        raise SourceLineageError("source_lineage must be an object keyed by canonical_source_id")
    canonical_ids = set(canonical_ids or [])
    alias_to_canonical = alias_to_canonical or {}
    d8k = overlay.get("d8_kind_resolution") or {}
    for cid, row in rows.items():
        if not isinstance(cid, str) or not re.search(r"\S", cid):
            raise SourceLineageError("source_lineage has an empty or whitespace-only key")
        mapped = alias_to_canonical.get(cid, cid)
        if mapped != cid:
            raise SourceLineageError(f"source_lineage key {cid} is not canonical (maps to {mapped})")
        if cid not in canonical_ids:
            raise SourceLineageError(f"dangling source_lineage key {cid} is not a canonical_source_id")
        if cid in d8k:
            raise SourceLineageError(f"source_lineage key {cid} conflicts with d8_kind_resolution")
        if not isinstance(row, dict):
            raise SourceLineageError(f"source_lineage.{cid} must be an object")
        unknown = sorted(set(row) - set(SOURCE_LINEAGE_FIELDS))
        if unknown:
            raise SourceLineageError(
                f"source_lineage.{cid} has unknown nested field(s): {', '.join(unknown)}"
            )
        missing = [f for f in SOURCE_LINEAGE_FIELDS if f not in row]
        if missing:
            raise SourceLineageError(
                f"source_lineage.{cid} missing field(s): {', '.join(missing)}"
            )
        kind = _nonempty_text(row.get("source_kind"), f"source_lineage.{cid}.source_kind")
        if kind not in SOURCE_KIND_6:
            raise SourceLineageError(f"source_lineage.{cid}.source_kind {kind} is not a shared source_kind")
        _nonempty_text(row.get("origin_id"), f"source_lineage.{cid}.origin_id")
        derived = row.get("derived_from")
        if not isinstance(derived, list) or not derived:
            raise SourceLineageError(f"source_lineage.{cid}.derived_from must be a non-empty array")
        seen = set()
        for i, item in enumerate(derived):
            text = _nonempty_text(item, f"source_lineage.{cid}.derived_from[{i}]")
            if text in seen:
                raise SourceLineageError(f"source_lineage.{cid}.derived_from has duplicate {text}")
            seen.add(text)


def lineage_for(cid, overlay):
    """Return source_kind, origin_id, and derived_from from source_lineage when present."""
    rows = overlay.get("source_lineage") or {}
    row = rows.get(cid)
    if not row:
        return None
    return {
        "source_kind": row["source_kind"],
        "origin_id": row["origin_id"],
        "derived_from": list(row["derived_from"]),
    }


def apply_kind_then_lineage(rec, cid, overlay):
    """Apply D8/D2 kind_resolution first, then overlay source_lineage."""
    resolved_kind = kind_resolution_for(cid, overlay)
    if resolved_kind:
        rec["source_kind"] = resolved_kind
    lineage = lineage_for(cid, overlay)
    if lineage:
        rec.update(lineage)
    return rec


def url_groups_from_catalog(entries):
    by_url = {}
    for e in entries:
        nu = norm_url(e.get("url"))
        if not nu:
            continue
        by_url.setdefault(nu, []).append(e["anchor"])
    return {u: anchors for u, anchors in by_url.items() if len(anchors) > 1}


def is_distinct_shared_group(anchors, overlay):
    s = frozenset(anchors)
    for dset in distinct_shared_url_anchor_sets(overlay):
        if s == dset or s <= dset:
            return True
    return False


def arxiv_id_from_text(text):
    if not text:
        return None
    m = ARXIV_ABS_RE.search(text)
    if m:
        return m.group(1)
    m = re.search(r"arxiv:(\d{4}\.\d{4,5})", text, re.I)
    if m:
        return m.group(1)
    return None


def d9_inspection_by_arxiv_id(overlay):
    out = {}
    for row in overlay.get("d9_arxiv_revision_inspections") or []:
        out[row["arxiv_id"]] = row
    return out


def apply_d9_source_version(raw_sid, current_version, overlay):
    arxiv_id = arxiv_id_from_text(raw_sid) or arxiv_id_from_text(current_version or "")
    if not arxiv_id:
        return current_version, None
    row = d9_inspection_by_arxiv_id(overlay).get(arxiv_id)
    if not row:
        return current_version, None
    return row["inspected_revision"], row


def catalog_anchors(entries):
    return {e["anchor"] for e in entries}


def prefer_own_src_anchor(code, src_by_anchor):
    """D-B: a synthesis code resolves to src-{code} when that catalog anchor exists."""
    own = f"src-{code}"
    if own in src_by_anchor:
        return own
    return None


def unique_catalog_match_for_url(nu, entries_by_url, overlay):
    """Return one catalog anchor for a URL, or None when the URL names distinct works."""
    matches = entries_by_url.get(nu) or []
    if not matches:
        return None
    anchors = [e["anchor"] for e in matches]
    if len(anchors) == 1:
        return anchors[0]
    if is_distinct_shared_group(anchors, overlay):
        return None
    return canonical_for_anchor(shortest_canonical(anchors), overlay)


def derive_sdp_provenance(provenance_class, basis=None, cites_sources=False):
    """One-way mapping from locked provenance_class to Site Data Principles H1."""
    if provenance_class in ("official-srf", "external-source"):
        return "published_source"
    if provenance_class == "srf-extension":
        return "site_defined"
    if provenance_class == "site-interpretation":
        if basis == "editorial-position":
            return "site_defined"
        if basis == "documented-finding":
            return "site_synthesized"
        if cites_sources:
            return "site_synthesized"
        return "site_defined"
    raise ValueError(f"unknown provenance_class {provenance_class}")


def last_match_alias_map(crosswalk):
    """Same lookup as the staged Milestone 2 validator: last alias write wins."""
    alias_map = {}
    for c in crosswalk:
        cid = c["canonical_source_id"]
        for a in c["aliases"]:
            alias_map[a] = cid
    return alias_map


def unique_alias_violations(crosswalk):
    return global_alias_violations(crosswalk)


def global_alias_violations(records):
    """Every non-empty alias resolves to exactly one canonical identity."""
    seen = {}
    dupes = []
    for c in records:
        cid = c["canonical_source_id"]
        aliases = list(c.get("aliases") or [])
        if cid not in aliases:
            aliases.append(cid)
        for a in aliases:
            if not a:
                continue
            if a in seen and seen[a] != cid:
                dupes.append((a, seen[a], cid))
            else:
                seen[a] = cid
    return dupes


def d2_shortest_violations(overlay):
    """D2: merged catalog groups use the shortest stable canonical anchor."""
    fails = []
    for group in overlay.get("d2_merge_shared_url_groups") or []:
        cid = group["canonical_source_id"]
        members = [cid, *(group.get("aliases") or [])]
        expected = shortest_canonical(members)
        if cid != expected:
            fails.append((cid, expected, members))
    return fails


HTTP_URL_RE = re.compile(r"https?://[^\s)\]>\"']+", re.I)
MONTH_LOOKUP = {
    "jan": 1, "january": 1,
    "feb": 2, "february": 2,
    "mar": 3, "march": 3,
    "apr": 4, "april": 4,
    "may": 5,
    "jun": 6, "june": 6,
    "jul": 7, "july": 7,
    "aug": 8, "august": 8,
    "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10,
    "nov": 11, "november": 11,
    "dec": 12, "december": 12,
}


def first_http_url(text):
    if not text:
        return ""
    m = HTTP_URL_RE.search(text)
    return m.group(0).rstrip(".,;") if m else ""


def arxiv_abs_url(text):
    aid = arxiv_id_from_text(text or "")
    if not aid:
        return ""
    return f"https://arxiv.org/abs/{aid}"


def parse_publication_date(year, date_text):
    """Return (publication_date, date_precision) without inventing unknown dates.

    Recognizes ISO day, month-day-year, month-year, and year-only forms used in
    the catalog and the research register. Unknown text stays unknown.
    """
    text = (date_text or "").strip()
    year_s = str(year).strip() if year not in (None, "") else ""

    iso = re.search(r"\b(\d{4})-(\d{2})-(\d{2})\b", text)
    if iso:
        return f"{iso.group(1)}-{iso.group(2)}-{iso.group(3)}", "day"

    mdy = re.search(r"\b([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})\b", text)
    if mdy and mdy.group(1).lower() in MONTH_LOOKUP:
        return mdy.group(0), "day"

    my = re.search(r"\b([A-Za-z]+)\s+(\d{4})\b", text)
    if my and my.group(1).lower() in MONTH_LOOKUP:
        return my.group(0), "month"

    yonly = re.search(r"\b((?:19|20)\d{2})\b", text)
    if yonly:
        return yonly.group(1), "year"

    if re.fullmatch(r"(?:19|20)\d{2}", year_s):
        return year_s, "year"

    if not text and not year_s:
        return "", "unknown"
    return text or year_s, "unknown"


def sdp_expected_from_record(rec):
    """N-8: derive SDP H1 from stored provenance_class and basis, never from sdp_provenance."""
    cites = bool(rec.get("basis") == "documented-finding") or bool(
        rec.get("record_role") == "site-synthesized-gap" and rec.get("claim_type") == "research-question" and rec.get("basis") != "editorial-position"
    )
    return derive_sdp_provenance(
        rec.get("provenance_class"),
        basis=rec.get("basis"),
        cites_sources=cites,
    )


def is_primary_verified(rec, overlay):
    """True when a stored value was confirmed against a primary source."""
    depth = rec.get("access_depth")
    if depth in ("passage-reviewed", "full-text-reviewed", "abstract-only") and rec.get("reviewed_on"):
        return True
    aid = arxiv_id_from_text(rec.get("canonical_source_id") or "") or arxiv_id_from_text(
        " ".join(rec.get("aliases") or [])
    )
    row = d9_inspection_by_arxiv_id(overlay).get(aid or "")
    if row and row.get("status") == "confirmed":
        return True
    return False


def verified_on_value(rec, overlay):
    if not is_primary_verified(rec, overlay):
        return None
    aid = arxiv_id_from_text(rec.get("canonical_source_id") or "") or arxiv_id_from_text(
        " ".join(rec.get("aliases") or [])
    )
    row = d9_inspection_by_arxiv_id(overlay).get(aid or "")
    if row and row.get("status") == "confirmed" and row.get("inspected_on"):
        return row["inspected_on"]
    return rec.get("reviewed_on") or None


def host_of(url):
    try:
        return urlparse(url or "").netloc.lower()
    except Exception:
        return ""
