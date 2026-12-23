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


def kind_resolution_for(cid, overlay):
    d8k = overlay.get("d8_kind_resolution") or {}
    if cid in d8k:
        return d8k[cid]
    for group in overlay.get("d2_merge_shared_url_groups") or []:
        if group["canonical_source_id"] == cid and group.get("kind_resolution"):
            return group["kind_resolution"]
    return None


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
    seen = {}
    dupes = []
    for c in crosswalk:
        cid = c["canonical_source_id"]
        for a in c["aliases"]:
            if a in seen and seen[a] != cid:
                dupes.append((a, seen[a], cid))
            else:
                seen[a] = cid
    return dupes


def host_of(url):
    try:
        return urlparse(url or "").netloc.lower()
    except Exception:
        return ""
