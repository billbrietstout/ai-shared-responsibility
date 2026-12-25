#!/usr/bin/env python3
"""Deterministic builder for the working research index (research layer).

Reads repository data files and .github/research/03-gap-mapping.md. Writes held
artifacts under .github/research-index/ (not published by GitHub Pages).
Does not change live site pages or data/sources.json. Gate G10 publication
hold stays in force.

Run: python3 build/build_research_index.py
"""
import argparse
import collections
import json
import os
import re
import sys
from urllib.parse import urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_REPO = os.path.dirname(HERE)
GAP_MD = os.path.join(DEFAULT_REPO, ".github", "research", "03-gap-mapping.md")
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import inventory_inputs  # noqa: E402
import research_crosswalk as cx  # noqa: E402

SCHEMA_VERSION = "research-index/0.4"
INDEX_VERSION = "ri-2026.12.23.1"
BUILT_ON = "2026-12-23"
REVIEWED_ON = "2026-12-15"
CORPUS_CUTOFF = "2026-12-08"
INVENTORY_DATE = "2026-12-08"
PAPER_SNAPSHOT_DATE = inventory_inputs.SNAPSHOT_DATE
LATEST_CITED_SOURCE_DATE = "2026-11-19"
STAGED_FROM_VERSION = "ri-2026.12.20.1"

PROVENANCE_VALUES = list(cx.PROVENANCE_4)
SOURCE_KIND_VALUES = list(cx.SOURCE_KIND_6)
ASSESSMENT_STATUS_VALUES = [
    "assessed",
    "pending",
    "excluded-out-of-scope",
    "not-yet-assessed",
    "lacks-evidence",
]
PUBLIC_STATE_VALUES = [
    "established principle",
    "source-specific finding",
    "emerging research",
    "unresolved gap",
    "proposed control",
    "proposed SRF interpretation",
]
OFFICIAL_SRF_CODES = {"COSAI-SRF"}
T1_ORGS = {"National Institute of Standards and Technology", "ETSI"}

AREA_DEFS = [
    ("A1", "area-A1", "Decommissioning and availability"),
    ("A2", "area-A2", "Human factors and technical control limits"),
    ("A3", "area-A3", "Operational security friction and control bypass"),
    ("A4", "area-A4", "Security metrics and effectiveness measurement"),
    ("A5", "area-A5", "Autonomy and risk-model limitations"),
    ("A6", "area-A6", "Cryptographic agility and Post-Quantum Cryptography (PQC)"),
    ("A7", "area-A7", "Accountability across provider and customer trust boundaries"),
]

CANDIDATE_R6_CONTROLS = {
    "gap-decommissioning-availability.q1": [
        {
            "control_id": "SRF-COM-L1-010",
            "rationale": "Candidate R6 test example: AI Change Management, Monitoring Plan, and Decommission.",
            "review_status": "unreviewed",
            "candidate_only": True,
        },
        {
            "control_id": "SRF-COM-L3-004",
            "rationale": "Candidate R6 test example: Operator Override and Stop Capability.",
            "review_status": "unreviewed",
            "candidate_only": True,
        },
    ],
    "gap-human-factors.q2": [
        {
            "control_id": "SRF-COM-L3-003",
            "rationale": "Candidate R6 control for human oversight / approval gate friction.",
            "review_status": "unreviewed",
            "candidate_only": True,
        },
        {
            "control_id": "SRF-COM-L3-004",
            "rationale": "Candidate R6 control for operator override and stop capability.",
            "review_status": "unreviewed",
            "candidate_only": True,
        },
    ],
}

CATEGORY_TO_SOURCE_KIND = {
    "Standard": "standard",
    "Framework": "framework-guidance",
    "Framework / Controls Matrix": "framework-guidance",
    "Guidelines / Framework": "framework-guidance",
    "Top 10 Framework": "framework-guidance",
    "Whitepaper / Framework": "framework-guidance",
    "Profile": "framework-guidance",
    "Companion Guide": "framework-guidance",
    "Guide": "framework-guidance",
    "Guide (Living Document)": "framework-guidance",
    "Playbook": "framework-guidance",
    "Cheat Sheet": "framework-guidance",
    "Advisory": "framework-guidance",
    "Principles": "framework-guidance",
    "Taxonomy": "framework-guidance",
    "Whitepaper": "paper",
    "Report": "paper",
    "Survey Report": "paper",
    "Article": "paper",
    "": "paper",
}


def norm_url(u):
    return (u or "").strip().rstrip("/").lower()


def clean_md(s):
    return re.sub(r"\x60([^\x60]+)\x60", r"\1", s).strip()


def ascii_punct(value):
    """Keep generated artifacts free of em and en dashes."""
    if isinstance(value, str):
        return value.replace("\u2014", "-").replace("\u2013", "-")
    if isinstance(value, list):
        return [ascii_punct(v) for v in value]
    if isinstance(value, dict):
        return {ascii_punct(k): ascii_punct(v) for k, v in value.items()}
    return value


def slug_id(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def parse_md_table(lines):
    tlines = [l for l in lines if l.startswith("|")]
    headers = [c.strip() for c in tlines[0].split("|")[1:-1]]
    out = []
    for l in tlines[2:]:
        cols = [c.strip() for c in l.split("|")[1:-1]]
        row = {headers[i]: (cols[i] if i < len(cols) else "") for i in range(len(headers))}
        out.append(row)
    return out


def parse_research_v04():
    txt = open(GAP_MD, encoding="utf-8").read()
    lines = txt.splitlines()
    s5_start = next(i for i, l in enumerate(lines) if l.startswith("## 5. Master Gap Table"))
    s6_start = next(i for i, l in enumerate(lines) if l.startswith("## 6. Directly Inspected Primary Evidence Register"))
    s7_start = next(i for i, l in enumerate(lines) if l.startswith("## 7. Editorial-Only Keys"))

    sec5_rows = parse_md_table(lines[s5_start:s6_start])
    sec6_rows = parse_md_table(lines[s6_start:s7_start])
    return sec5_rows, sec6_rows


def derive_paper_fields(full_row, official_wp_ids, src_by_url):
    url = full_row.get("url", "")
    nu = norm_url(url)
    cat = (full_row.get("category") or "").strip()
    host = urlparse(url).netloc.lower()

    if nu in src_by_url:
        kind = src_by_url[nu]["kind"]
        basis = "sources.json-url-match"
    elif host == "arxiv.org" or host.endswith(".arxiv.org"):
        kind = "paper"
        basis = "url-host:arxiv.org"
    else:
        kind = CATEGORY_TO_SOURCE_KIND.get(cat, "paper")
        basis = f"whitepapers.json-category:{cat or 'empty'}"

    prov = "official-srf" if full_row["wp_id"] in official_wp_ids else "external-source"
    prov_basis = "official-srf-code-match" if prov == "official-srf" else "default-external-source"
    return {
        "source_kind": kind,
        "source_kind_basis": basis,
        "whitepapers_category": cat,
        "provenance_class": prov,
        "provenance_basis": prov_basis,
    }


def compute_area_rollup(child_gaps):
    """Deterministic area rollup per Research v0.4 Section 4.1 (adopted by GPT-002)."""
    dist = {"open": 0, "partially_addressed": 0, "pending": 0, "closed": 0}
    assessed = []
    for g in child_gaps:
        if g["assessment_status"] == "pending":
            dist["pending"] += 1
        else:
            assessed.append(g)
            if g["status"] == "open":
                dist["open"] += 1
            elif g["status"] == "partially-addressed":
                dist["partially_addressed"] += 1
            elif g["status"] == "closed":
                dist["closed"] += 1

    if not assessed:
        rollup = "pending"
    elif all(g["status"] == "closed" for g in assessed):
        rollup = "closed"
    elif all(g["status"] == "open" for g in assessed):
        rollup = "open"
    else:
        rollup = "partially-addressed"

    return rollup, dist


def parse_args(argv=None):
    p = argparse.ArgumentParser(description="Build the held research index from repository data.")
    p.add_argument("--repo-root", default=DEFAULT_REPO)
    p.add_argument("--gap-md", default=None)
    p.add_argument("--out-dir", default=None)
    return p.parse_args(argv)


def main(argv=None):
    args = parse_args(argv)
    repo = os.path.abspath(args.repo_root)
    data_dir = os.path.join(repo, "data")
    gap_md = args.gap_md or os.path.join(repo, ".github", "research", "03-gap-mapping.md")
    out_dir = args.out_dir or cx.research_index_dir(repo)
    os.makedirs(out_dir, exist_ok=True)
    out_index = os.path.join(out_dir, "research-index.json")
    out_public = os.path.join(out_dir, "public-summary.json")
    out_delta = os.path.join(out_dir, "research-index.delta.json")

    global GAP_MD
    GAP_MD = gap_md

    overlay = inventory_inputs.load_overlay_or_fail(repo)
    commit = inventory_inputs.resolve_baseline_commit(overlay)
    current_inputs = inventory_inputs.build_current_inventory_inputs(repo)

    inv = json.load(open(os.path.join(data_dir, "whitepaper-inventory.slim.json"), encoding="utf-8"))
    wp_full = json.load(open(os.path.join(data_dir, "whitepapers.json"), encoding="utf-8"))
    wp_slim = json.load(open(os.path.join(data_dir, "whitepapers.slim.json"), encoding="utf-8"))
    pr = json.load(open(os.path.join(data_dir, "ai-agentic-principles.json"), encoding="utf-8"))
    src_reg = json.load(open(os.path.join(data_dir, "sources.json"), encoding="utf-8"))
    threats_doc = json.load(open(os.path.join(data_dir, "threats.json"), encoding="utf-8"))
    atk_doc = json.load(open(os.path.join(data_dir, "attack-inventory.json"), encoding="utf-8"))

    sec5_rows, sec6_rows = parse_research_v04()

    entries_by_url = collections.defaultdict(list)
    for e in src_reg["entries"]:
        if e.get("url"):
            entries_by_url[norm_url(e.get("url"))].append(e)
    src_by_anchor = {e["anchor"]: e for e in src_reg["entries"]}
    src_by_url = {nu: grp[-1] for nu, grp in entries_by_url.items()}
    wp_by_id = {p["wp_id"]: p for p in wp_full["papers"]}
    wp_by_url = {norm_url(p.get("url")): p["wp_id"] for p in wp_full["papers"] if p.get("url")}

    alias_to_canonical = {}
    canonical_records = {}

    def register_canonical(cid, aliases, meta):
        if cid not in canonical_records:
            canonical_records[cid] = {"canonical_source_id": cid, "aliases": set(), **meta}
        canonical_records[cid]["aliases"].add(cid)
        cx.apply_kind_then_lineage(canonical_records[cid], cid, overlay)
        for a in aliases:
            if not a:
                continue
            if a in alias_to_canonical and alias_to_canonical[a] != cid:
                continue
            canonical_records[cid]["aliases"].add(a)
            alias_to_canonical[a] = cid

    for e in src_reg["entries"]:
        cid = cx.canonical_for_anchor(e["anchor"], overlay)
        nu = norm_url(e.get("url"))
        aliases = [e["anchor"], cid]
        url_anchors = [x["anchor"] for x in entries_by_url.get(nu, [])]
        wp_ok = nu in wp_by_url and not cx.is_distinct_shared_group(url_anchors, overlay)
        if wp_ok:
            aliases.append(wp_by_url[nu])
        if "arxiv.org/abs/" in nu:
            m = re.search(r"arxiv\.org/abs/(\d{4}\.\d{4,5})", nu)
            if m:
                aliases.append(f"arXiv:{m.group(1)}")
        meta_src = src_by_anchor.get(cid, e)
        register_canonical(
            cid,
            aliases,
            {
                "title": meta_src["title"],
                "org": meta_src["publisher"],
                "source_kind": meta_src["kind"],
                "url": meta_src["url"],
            },
        )

    S = pr["sources"]
    official_wp_ids = {S[c]["wp_id"] for c in OFFICIAL_SRF_CODES if c in S and S[c].get("wp_id")}
    for code, s in S.items():
        nu = norm_url(s.get("url"))
        wp_id = s.get("wp_id")
        own = cx.prefer_own_src_anchor(code, src_by_anchor)
        if own:
            cid = cx.canonical_for_anchor(own, overlay)
            kind = src_by_anchor[own]["kind"]
        else:
            matched = cx.unique_catalog_match_for_url(nu, entries_by_url, overlay)
            if matched:
                cid = cx.canonical_for_anchor(matched, overlay)
                kind = src_by_anchor.get(cid, src_by_anchor.get(matched, {})).get("kind") or (
                    "talk" if s.get("type") == "conference-talk" else "paper"
                )
            elif wp_id:
                cid = wp_id
                kind = "talk" if s.get("type") == "conference-talk" else "paper"
            else:
                cid = f"src-code-{slug_id(code)}"
                kind = "talk" if s.get("type") == "conference-talk" else "paper"
        aliases = [code, wp_id]
        if own:
            aliases.append(own)
        if "arxiv.org/abs/" in nu:
            m = re.search(r"arxiv\.org/abs/(\d{4}\.\d{4,5})", nu)
            if m:
                aliases.append(f"arXiv:{m.group(1)}")
        register_canonical(
            cid,
            aliases,
            {"title": s["title"], "org": s["org"], "source_kind": kind, "url": s["url"]},
        )

    for p in wp_full["papers"]:
        nu = norm_url(p.get("url"))
        wp_id = p["wp_id"]
        if wp_id in alias_to_canonical:
            cid = alias_to_canonical[wp_id]
        else:
            matched = cx.unique_catalog_match_for_url(nu, entries_by_url, overlay)
            cid = cx.canonical_for_anchor(matched, overlay) if matched else wp_id
        derived = derive_paper_fields(p, official_wp_ids, src_by_url)
        aliases = [wp_id]
        if "arxiv.org/abs/" in nu:
            m = re.search(r"arxiv\.org/abs/(\d{4}\.\d{4,5})", nu)
            if m:
                aliases.append(f"arXiv:{m.group(1)}")
        register_canonical(
            cid,
            aliases,
            {"title": p["title"], "org": p.get("source_org", ""), "source_kind": derived["source_kind"], "url": p.get("url", "")},
        )

    findings = []
    direct_by_qid = collections.defaultdict(list)
    finding_ids_by_canonical = collections.defaultdict(list)
    finding_seq = collections.Counter()

    nist_600_anchor = next(
        (e["anchor"] for e in src_reg["entries"] if "600-1" in e["title"] or "600-1" in e["anchor"]),
        None,
    )
    if nist_600_anchor:
        alias_to_canonical["NIST AI 600-1"] = nist_600_anchor
        canonical_records[nist_600_anchor]["aliases"].add("NIST AI 600-1")

    for r in sec6_rows:
        # Match column keys regardless of backticks
        def get_col(substr):
            for k, v in r.items():
                if substr in k:
                    return v
            raise KeyError(substr)

        raw_sid = clean_md(get_col("Source ID"))
        sk = clean_md(get_col("source_kind"))
        qids_raw = get_col("Question IDs")
        qids = re.findall(r"gap-[a-z0-9-]+\.q\d+", qids_raw)
        depth = clean_md(get_col("access_depth"))
        sv = clean_md(get_col("source_version"))
        sv, d9_row = cx.apply_d9_source_version(raw_sid, sv, overlay)
        loc = clean_md(get_col("locator"))
        if d9_row and d9_row.get("locator"):
            loc = d9_row["locator"]
        rdate = clean_md(get_col("review_date"))
        scope = clean_md(get_col("scope"))
        subclaim = clean_md(get_col("supported_subclaim"))
        unanswered = clean_md(get_col("unanswered_parts"))

        if raw_sid in alias_to_canonical:
            cid = alias_to_canonical[raw_sid]
        else:
            cid = f"ext-{slug_id(raw_sid)}"
            abs_url = cx.arxiv_abs_url(raw_sid) or cx.first_http_url(loc)
            d9_meta = d9_row or {}
            register_canonical(
                cid,
                [raw_sid],
                {
                    "title": d9_meta.get("title") or raw_sid,
                    "org": d9_meta.get("publisher") or ("arXiv" if abs_url and "arxiv.org" in abs_url else ""),
                    "source_kind": sk,
                    "url": abs_url,
                },
            )

        sid_slug = slug_id(raw_sid)
        finding_seq[sid_slug] += 1
        fid = f"fnd.{sid_slug}.{finding_seq[sid_slug]:02d}"
        finding_ids_by_canonical[cid].append(fid)

        f_obj = {
            "id": fid,
            "source_id": raw_sid,
            "canonical_source_id": cid,
            "source_kind": sk,
            "source_version": sv,
            "locator": loc,
            "claim": subclaim,
            "evidence_tag": "tested" if ("evaluates" in subclaim.lower() or "analyzes" in subclaim.lower()) else "theoretical",
            "access_depth": depth,
            "reviewed_on": rdate,
            "scope": scope,
            "unanswered_parts": unanswered,
            "provenance_class": "external-source",
            "question_ids": qids,
            "editorial_context_only": len(qids) == 0,
        }
        findings.append(f_obj)

        for qid in qids:
            direct_by_qid[qid].append(
                {
                    "finding_id": fid,
                    "source_id": raw_sid,
                    "canonical_source_id": cid,
                    "source_kind": sk,
                    "source_version": sv,
                    "locator": loc,
                    "access_depth": depth,
                    "review_date": rdate,
                    "scope": scope,
                    "supported_subclaim": subclaim,
                    "unanswered_parts": unanswered,
                    "demonstrates_specific_answer": False if depth == "abstract-only" else True,
                }
            )

    GI = pr["gap_index"]
    gaps = []
    for r in sec5_rows:
        def get_c5(substr):
            for k, v in r.items():
                if substr in k:
                    return v
            raise KeyError(substr)

        qid = clean_md(get_c5("ID"))
        sec_col = get_c5("Section and key")
        key_m = re.search(r"\x60([a-z0-9-]+)\x60", sec_col)
        key = key_m.group(1) if key_m else qid.replace("gap-", "").rsplit(".q", 1)[0]
        question = clean_md(get_c5("Question"))
        status_raw = get_c5("internal working classification")
        qual_col = get_c5("assessment_status")
        areas_col = get_c5("Counted areas")
        trail_col = get_c5("reference_trail")
        why_unres = clean_md(get_c5("why_unresolved"))
        not_open_col = get_c5("Not opened")
        org_count_val = int(re.search(r"\d+", get_c5("org_count")).group(0)) if re.search(r"\d+", get_c5("org_count")) else 0

        if "pending" in qual_col.lower() and "assessment_status" in qual_col:
            assessment_status = "pending"
            status = None
            qualifier = None
        else:
            assessment_status = "assessed"
            if "open" in status_raw and "partially" not in status_raw:
                status = "open"
            elif "partially-addressed" in status_raw:
                status = "partially-addressed"
            elif "closed" in status_raw:
                status = "closed"
            else:
                raise ValueError(f"Unexpected status {status_raw} on {qid}")
            qualifier = "provisional" if "provisional" in qual_col.lower() else None

        context_areas = []
        counted_part = areas_col
        cm = re.search(r"\(context only:\s*([^)]+)\)", areas_col)
        if cm:
            context_areas = [f"area-{a}" for a in re.findall(r"A[1-7]", cm.group(1))]
            counted_part = areas_col[: cm.start()]
        area_ids = [f"area-{a}" for a in re.findall(r"A[1-7]", counted_part)]

        de_list = direct_by_qid.get(qid, [])
        sources_reviewed = sorted({e["canonical_source_id"] for e in de_list})
        examined_for_question = len(sources_reviewed)

        not_opened = []
        if not_open_col.strip().lower() not in ("", "none"):
            not_opened = [clean_md(x) for x in re.split(r";|,", not_open_col) if clean_md(x)]

        ref_trail = []
        if trail_col.strip().lower() not in ("", "none"):
            for part in re.split(r";\s*", trail_col):
                part_c = clean_md(part)
                if not part_c:
                    continue
                tag_m = re.search(r"\[(S|W|R)\]", part_c)
                ref_trail.append({"note": part_c, "trail_kind": tag_m.group(1) if tag_m else "S"})

        near_misses = [
            {
                "source_id": e["source_id"],
                "canonical_source_id": e["canonical_source_id"],
                "locator": e["locator"],
                "why_not_resolved": e["unanswered_parts"],
            }
            for e in de_list
        ]

        passes_g1 = (
            assessment_status == "assessed"
            and len(sources_reviewed) > 0
            and bool(why_unres)
        )
        if assessment_status == "pending":
            passes_g2 = False
            public_display_mode = "pending"
            withhold_reason = "Assessment pending (Owner Decision 4); outside evidence totals."
        elif not passes_g1:
            passes_g2 = False
            public_display_mode = "withheld"
            withhold_reason = "Fails Gate G1: zero directly inspected primary sources in direct_evidence (trail-only)."
        elif status == "partially-addressed":
            has_specific_support = any(
                e["demonstrates_specific_answer"]
                and bool(e["source_version"])
                and bool(e["locator"])
                and bool(e["supported_subclaim"])
                and bool(e["unanswered_parts"])
                for e in de_list
            )
            passes_g2 = has_specific_support
            if passes_g2:
                public_display_mode = "published-partial"
                withhold_reason = None
            else:
                public_display_mode = "withheld"
                withhold_reason = (
                    "Fails Gate G2 (GPT-003 R4): abstract-only direct evidence does not demonstrate "
                    "an answer to a specific part of the question."
                )
        elif status == "open":
            passes_g2 = True
            public_display_mode = "published-open"
            withhold_reason = None
        else:
            passes_g2 = False
            public_display_mode = "withheld"
            withhold_reason = "Closure requires full-text or passage-reviewed inspection of all relevant passages."

        public_verdict_published = passes_g1 and passes_g2
        show_badge = public_verdict_published and status in ("open", "partially-addressed")

        g_meta = GI[key]
        gap_rec = {
            "id": qid,
            "alias_set_id": f"gap-{key}",
            "gap_index_key": key,
            "section_ids": [key],
            "question": question,
            "kind": "unaddressed-in-corpus" if g_meta["kind"] == "gap" else g_meta["kind"],
            "status": status,
            "assessment_status": assessment_status,
            "qualifier": qualifier,
            "assessment_note": clean_md(qual_col),
            "area_ids": area_ids,
            "context_areas": context_areas,
            "evidence_reviewed": {
                "sources_reviewed": sources_reviewed,
                "direct_evidence": de_list,
                "reference_trail": ref_trail,
                "not_opened": not_opened,
                "near_misses": near_misses,
                "corpus": {
                    "monitored_papers": wp_slim["count"],
                    "cited_papers": sum(1 for s in S.values() if s.get("type") != "conference-talk"),
                    "cited_talks": sum(1 for s in S.values() if s.get("type") == "conference-talk"),
                    "examined_for_question": examined_for_question,
                    "corpus_cutoff": CORPUS_CUTOFF,
                    "inventory_date": INVENTORY_DATE,
                    "latest_cited_source_date": LATEST_CITED_SOURCE_DATE,
                },
                "reviewed_on": REVIEWED_ON,
            },
            "why_unresolved": why_unres,
            "related_threats": [],
            "related_controls": CANDIDATE_R6_CONTROLS.get(qid, []),
            "classic_ids": g_meta.get("classic_ids", []),
            "attributes": {
                "org_count": org_count_val,
                "org_count_note": "Plain attribute only; never determines an evidence state.",
            },
            "provenance_class": "site-interpretation",
            "claim_type": "research-question",
            "basis": "editorial-position" if qid == "gap-zero-standing-privilege.q2" else "documented-finding",
            "revalidated_on": BUILT_ON,
            "public_eligibility": {
                "passes_g1": passes_g1,
                "passes_g2": passes_g2,
                "public_verdict_published": public_verdict_published,
                "public_display_mode": public_display_mode,
                "show_unresolved_badge": show_badge,
                "show_unresolved_caveat": show_badge,
                "withhold_reason": withhold_reason,
            },
        }
        gaps.append(gap_rec)

    by_key = collections.defaultdict(list)
    for g in gaps:
        by_key[g["gap_index_key"]].append(g["id"])

    gap_keys = []
    for key, gm in GI.items():
        gids = by_key.get(key, [])
        key_areas = sorted({a for gid in gids for g in gaps if g["id"] == gid for a in g["area_ids"]})
        key_ctx = sorted({a for gid in gids for g in gaps if g["id"] == gid for a in g["context_areas"]})
        if key == "red-teaming" and "area-A4" not in key_ctx:
            key_ctx.append("area-A4")
        gap_keys.append(
            {
                "gap_index_key": key,
                "alias_set_id": f"gap-{key}",
                "section_n": pr["sections"][key]["n"],
                "section_title": pr["sections"][key]["title"],
                "kind": gm["kind"],
                "editorial_only": gm["kind"] == "editorial",
                "gap_ids": gids,
                "area_ids": key_areas,
                "context_areas": sorted(set(key_ctx)),
                "provenance_class": "site-interpretation",
                "basis": "editorial-position" if gm["kind"] == "editorial" else "documented-finding",
            }
        )

    areas = []
    for short_id, area_id, title in AREA_DEFS:
        child_gaps = [g for g in gaps if area_id in g["area_ids"]]
        ctx_gaps = [g["id"] for g in gaps if area_id in g["context_areas"]]
        ctx_editorial = [k["gap_index_key"] for k in gap_keys if k["editorial_only"] and area_id in k["context_areas"]]
        rollup, dist = compute_area_rollup(child_gaps)
        areas.append(
            {
                "area_id": area_id,
                "short_id": short_id,
                "title": title,
                "gap_ids": [g["id"] for g in child_gaps],
                "gap_ids_derived_from": "gaps[].area_ids",
                "context_gap_ids": ctx_gaps,
                "context_editorial_keys": ctx_editorial,
                "working_rollup": {
                    "status": rollup,
                    "qualifier": "provisional",
                    "child_distribution": dist,
                    "note": "Internal working rollup (Research v0.4 Section 4.1). Not a public evidence total.",
                },
                "provenance_class": "site-interpretation",
                "basis": "documented-finding",
            }
        )

    ps = pr["principles"]
    p_cnt = collections.Counter(c for p in ps for c in p["src"])
    sources = []
    for code, s in sorted(S.items()):
        cid = alias_to_canonical[code]
        nu = norm_url(s.get("url"))
        own = cx.prefer_own_src_anchor(code, src_by_anchor)
        if own:
            src_anchor = own
            sk = src_by_anchor[own]["kind"]
        else:
            matched = cx.unique_catalog_match_for_url(nu, entries_by_url, overlay)
            src_anchor = matched
            sk = (
                src_by_anchor[matched]["kind"]
                if matched
                else ("talk" if s.get("type") == "conference-talk" else "paper")
            )
        t = "T3" if s.get("type") == "conference-talk" else ("T1" if s["org"] in T1_ORGS else "T2")
        sources.append(
            {
                "code": code,
                "canonical_source_id": cid,
                "src_anchor": src_anchor,
                "wp_id": s.get("wp_id"),
                "title": s["title"],
                "org": s["org"],
                "date": s["date"],
                "url": s["url"],
                "source_kind": sk,
                "provenance_class": "official-srf" if code in OFFICIAL_SRF_CODES else "external-source",
                "tier": t,
                "tier_status": "provisional",
                "principle_count": p_cnt.get(code, 0),
                "finding_ids": finding_ids_by_canonical.get(cid, []),
            }
        )

    code_of_wp = collections.defaultdict(list)
    for row in inv["papers"]:
        for c in row.get("cs", []):
            code_of_wp[row["i"]].append(c["c"])

    try:
        cx.validate_source_lineage(overlay, set(canonical_records), alias_to_canonical)
    except cx.SourceLineageError as exc:
        raise SystemExit(f"source_lineage: {exc}") from exc

    papers = []
    for row in inv["papers"]:
        wp_id = row["i"]
        full = wp_by_id[wp_id]
        derived = derive_paper_fields(full, official_wp_ids, src_by_url)
        cid = alias_to_canonical[wp_id]
        paper_row = {
            "wp_id": wp_id,
            "canonical_source_id": cid,
            "title": row["t"],
            "org": row["o"],
            "date": row["dt"],
            "url": row["u"],
            "extracted": row["x"] == "extracted",
            "cited_by_codes": sorted(set(code_of_wp.get(wp_id, []))),
            "finding_ids": finding_ids_by_canonical.get(cid, []),
            **derived,
        }
        cx.apply_kind_then_lineage(paper_row, cid, overlay)
        papers.append(paper_row)

    threat_pointers = [
        {"id": t["id"], "file": "data/threats.json", "locator": f"$.threats[?(@.id=='{t['id']}')]", "index": i}
        for i, t in enumerate(threats_doc["threats"])
    ]
    attack_class_pointers = [
        {"id": e["id"], "file": "data/attack-inventory.json", "locator": f"$.entries[?(@.id=='{e['id']}')]", "index": i}
        for i, e in enumerate(atk_doc["entries"])
    ]

    working_status_counts = {
        "open": sum(1 for g in gaps if g["status"] == "open"),
        "partially_addressed": sum(1 for g in gaps if g["status"] == "partially-addressed"),
        "pending": sum(1 for g in gaps if g["assessment_status"] == "pending"),
        "closed": sum(1 for g in gaps if g["status"] == "closed"),
    }
    non_pending = [g for g in gaps if g["assessment_status"] != "pending"]
    g1_fail_non_pending = sum(1 for g in non_pending if not g["public_eligibility"]["passes_g1"])
    public_counts = {
        "total_questions_tracked": len(gaps),
        "assessment_pending": sum(1 for g in gaps if g["public_eligibility"]["public_display_mode"] == "pending"),
        "published_open": sum(1 for g in gaps if g["public_eligibility"]["public_display_mode"] == "published-open"),
        "published_partially_addressed": sum(
            1 for g in gaps if g["public_eligibility"]["public_display_mode"] == "published-partial"
        ),
        "published_closed": 0,
        "verdict_withheld": sum(1 for g in gaps if g["public_eligibility"]["public_display_mode"] == "withheld"),
        "non_disclosure_note": (
            "Withheld open and withheld partially-addressed rows are pooled into verdict_withheld "
            "so internal working classifications cannot be recovered directly or by arithmetic."
        ),
    }

    crosswalk_list = []
    for cid, rec in sorted(canonical_records.items()):
        item = {
            "canonical_source_id": cid,
            "aliases": sorted(rec["aliases"]),
            "source_kind": rec["source_kind"],
            "title": rec["title"],
            "org": rec["org"],
        }
        cx.apply_kind_then_lineage(item, cid, overlay)
        crosswalk_list.append(item)

    index_payload = {
        "header": {
            "schema_version": SCHEMA_VERSION,
            "index_version": INDEX_VERSION,
            "built_on": BUILT_ON,
            "spec_reference": ".github/research/03-gap-mapping.md Version 0.4; S24 research provenance Revision 2",
            "publication_hold": True,
            "gate_g10_status": "held-local-staging-only",
            "repo_commit": commit,
            "snapshot_date": PAPER_SNAPSHOT_DATE,
            "snapshot_date_meaning": inventory_inputs.SNAPSHOT_DATE_MEANING,
            "current_inventory_inputs": current_inputs,
            "snapshot_note": "Reads current develop paper inventory (S24 D6), not the Milestone 2 524-paper snapshot.",
            "provenance_values": PROVENANCE_VALUES,
            "source_kind_values": SOURCE_KIND_VALUES,
            "assessment_status_values": ASSESSMENT_STATUS_VALUES,
            "public_evidence_state_values": PUBLIC_STATE_VALUES,
            "qualifier_values": ["provisional"],
            "corpus_dates": {
                "corpus_cutoff": CORPUS_CUTOFF,
                "inventory_date": INVENTORY_DATE,
                "latest_cited_source_date": LATEST_CITED_SOURCE_DATE,
                "reviewed_on": REVIEWED_ON,
            },
            "paper_derivation": {
                "source_file": "data/whitepapers.json",
                "source_kind_distribution": dict(sorted(collections.Counter(p["source_kind"] for p in papers).items())),
                "provenance_distribution": dict(sorted(collections.Counter(p["provenance_class"] for p in papers).items())),
            },
            "counts": {
                "monitored_papers": len(papers),
                "extracted_papers": sum(1 for p in papers if p["extracted"]),
                "cited_papers": sum(1 for s in sources if s["source_kind"] != "talk"),
                "cited_talks": sum(1 for s in sources if s["source_kind"] == "talk"),
                "synthesis_sources": len(sources),
                "canonical_crosswalk_identities": len(crosswalk_list),
                "direct_findings": len(findings),
                "principles": len(ps),
                "gap_keys": len(gap_keys),
                "gap_keys_with_questions": sum(1 for k in gap_keys if not k["editorial_only"]),
                "gap_keys_editorial_only": sum(1 for k in gap_keys if k["editorial_only"]),
                "gap_question_records": len(gaps),
                "counted_question_area_links": sum(len(g["area_ids"]) for g in gaps),
                "context_only_question_area_links": sum(len(g["context_areas"]) for g in gaps),
                "questions_without_counted_area": sum(1 for g in gaps if not g["area_ids"]),
                "keys_without_counted_area": sum(1 for k in gap_keys if not k["area_ids"]),
                "areas": len(areas),
                "threat_pointers": len(threat_pointers),
                "attack_class_pointers": len(attack_class_pointers),
                cx.WORKING_INTERNAL_GAP_STATUS_KEY: working_status_counts,
                "non_pending_failing_g1": g1_fail_non_pending,
                "public_published_gap_counts": public_counts,
            },
        },
        "crosswalk": crosswalk_list,
        "sources": sources,
        "findings": findings,
        "gap_keys": gap_keys,
        "gaps": gaps,
        "areas": areas,
        "papers": papers,
        "threat_pointers": threat_pointers,
        "attack_class_pointers": attack_class_pointers,
    }

    public_areas = []
    for a in areas:
        child_gaps = [g for g in gaps if a["area_id"] in g["area_ids"]]
        pub_open = sum(1 for g in child_gaps if g["public_eligibility"]["public_display_mode"] == "published-open")
        pub_partial = sum(1 for g in child_gaps if g["public_eligibility"]["public_display_mode"] == "published-partial")
        pub_pending = sum(1 for g in child_gaps if g["public_eligibility"]["public_display_mode"] == "pending")
        pub_withheld = sum(1 for g in child_gaps if g["public_eligibility"]["public_display_mode"] == "withheld")
        public_areas.append(
            {
                "area_id": a["area_id"],
                "short_id": a["short_id"],
                "title": a["title"],
                "tracked_questions": len(child_gaps),
                "published_open": pub_open,
                "published_partially_addressed": pub_partial,
                "published_closed": 0,
                "assessment_pending": pub_pending,
                "verdict_withheld": pub_withheld,
            }
        )

    public_questions = []
    for g in gaps:
        pe = g["public_eligibility"]
        item = {
            "id": g["id"],
            "alias_set_id": g["alias_set_id"],
            "question": g["question"],
            "area_ids": g["area_ids"],
            "public_display_mode": pe["public_display_mode"],
            "show_unresolved_badge": pe["show_unresolved_badge"],
            "show_unresolved_caveat": pe["show_unresolved_caveat"],
            "examined_for_question": g["evidence_reviewed"]["corpus"]["examined_for_question"],
            "corpus_cutoff": g["evidence_reviewed"]["corpus"]["corpus_cutoff"],
            "inventory_date": g["evidence_reviewed"]["corpus"]["inventory_date"],
            "reviewed_on": g["evidence_reviewed"]["reviewed_on"],
            "provenance_class": g["provenance_class"],
            "related_controls_published": [
                c for c in g["related_controls"] if c.get("review_status") == "reviewed-approved"
            ],
        }
        if pe["public_display_mode"] == "pending":
            item["display_label"] = "Assessment pending"
        elif pe["public_verdict_published"]:
            item["published_status"] = g["status"]
            item["qualifier"] = g["qualifier"]
            item["why_unresolved"] = g["why_unresolved"]
            item["unresolved_caveat"] = (
                "The reviewed evidence does not resolve this question; it does not mean no solution exists."
            )
        else:
            item["display_label"] = "Verdict withheld pending direct primary evidence"
            item["withhold_note"] = "Verdict withheld pending direct primary evidence review."
        public_questions.append(item)

    public_payload = {
        "schema_version": "research-index-public/0.4",
        "index_version": INDEX_VERSION,
        "built_on": BUILT_ON,
        "publication_hold": True,
        "gate_g10_status": "held-local-staging-only",
        "corpus_summary": {
            "monitored_papers": {"count": len(papers), "as_of": INVENTORY_DATE, "label": "Monitoring inventory only"},
            "cited_papers": {
                "count": sum(1 for s in sources if s["source_kind"] != "talk"),
                "as_of": LATEST_CITED_SOURCE_DATE,
                "label": "Synthesis cited papers",
            },
            "cited_talks": {
                "count": sum(1 for s in sources if s["source_kind"] == "talk"),
                "as_of": LATEST_CITED_SOURCE_DATE,
                "label": "Synthesis cited talks",
            },
        },
        "evidence_limits_strip": (
            f"Monitoring inventory ({len(papers)} papers, as of {INVENTORY_DATE}) is distinct from the synthesis source set "
            f"({sum(1 for s in sources if s['source_kind'] != 'talk')} cited papers and "
            f"{sum(1 for s in sources if s['source_kind'] == 'talk')} talks, latest cited source {LATEST_CITED_SOURCE_DATE}) "
            "and from each question's directly examined primary sources (reviewed 2026-12-15). "
            "Withheld classifications are not included in public counts."
        ),
        "public_counts": public_counts,
        "areas": public_areas,
        "questions": public_questions,
    }

    cur_gap_ids = {g["id"] for g in gaps}
    delta_payload = {
        "from_version": STAGED_FROM_VERSION,
        "to_version": INDEX_VERSION,
        "built_on": BUILT_ON,
        "gap_ids_added": [],
        "gap_ids_removed": [],
        "counts_after": index_payload["header"]["counts"],
        "note": (
            "Develop promotion from the Milestone 2 staged index. Gap identifiers are unchanged. "
            "Paper inventory now reads current develop (S24 D6)."
        ),
        "publication_hold": True,
        "gate_g10_status": "held-local-staging-only",
    }
    assert cur_gap_ids, "gap records required"

    for path, obj in ((out_index, index_payload), (out_public, public_payload), (out_delta, delta_payload)):
        with open(path, "w", encoding="utf-8") as f:
            json.dump(ascii_punct(obj), f, indent=2, ensure_ascii=False)
            f.write("\n")

    print(f"Built {INDEX_VERSION}:")
    print(json.dumps(index_payload["header"]["counts"], indent=2))


if __name__ == "__main__":
    main()
