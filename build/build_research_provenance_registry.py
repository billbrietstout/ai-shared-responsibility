#!/usr/bin/env python3
"""Generate the research provenance registry as a derived view.

D1: keep data/sources.json and the research index as two linked layers.
This script does not overwrite live site display files.
D10 / S50: public derived files carry publication_hold: false and
gate_g10_status: "public-derived-view-internal-index-held", while
.github/research-index/ remains held with publication_hold: true and
gate_g10_status: "held-local-staging-only".
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_REPO = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import inventory_inputs  # noqa: E402
from obligation_kind import registry_pending_fields  # noqa: E402
import research_crosswalk as cx  # noqa: E402

REGISTRY_VERSION = "rpr-2026.12.24.1"
SCHEMA_VERSION = "research-provenance-registry/0.1"
BUILT_ON = "2026-12-24"
CHANGELOG = [
    {
        "version": "rpr-2026.12.23.1",
        "change_type": "derived-view-promotion",
        "summary": (
            "First develop promotion of the derived research provenance registry. "
            "Applies S24 D1 through D10. Does not change live /sources/ display."
        ),
    },
    {
        "version": "rpr-2026.12.23.2",
        "change_type": "review-fix",
        "summary": (
            "Set verified_on only on primary-source inspections, unique gap aliases, "
            "arxiv abs URLs on ext-arxiv records, human date precision, and item schemas."
        ),
    },
    {
        "version": "rpr-2026.12.23.3",
        "change_type": "g10-pages-hold",
        "summary": (
            "Move the held research index out of data/ into .github/research-index so "
            "GitHub Pages (repo-root plus .nojekyll) does not serve internal gap status counts."
        ),
    },
    {
        "version": "rpr-2026.12.23.4",
        "change_type": "g10-header-update",
        "summary": (
            "Mark the three public data/ derived provenance files as public-safe derived "
            "views containing no held working internal gap status field. "
            ".github/research-index/ stays held with publication_hold true and "
            "gate_g10_status held-local-staging-only."
        ),
    },
    {
        "version": REGISTRY_VERSION,
        "change_type": "source-lineage",
        "summary": (
            "Apply overlay source_lineage after D8 kind resolution so WP-0627 is "
            "secondary-web-summary with origin_id and derived_from on registry records. "
            "Public records omit optional lineage keys."
        ),
    },
]


def parse_args(argv=None):
    p = argparse.ArgumentParser(description="Build the derived research provenance registry.")
    p.add_argument("--repo-root", default=DEFAULT_REPO)
    p.add_argument("--out", default=None)
    return p.parse_args(argv)


def load_json(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def ascii_punct(value):
    if isinstance(value, str):
        return value.replace("\u2014", "-").replace("\u2013", "-")
    if isinstance(value, list):
        return [ascii_punct(v) for v in value]
    if isinstance(value, dict):
        return {ascii_punct(k): ascii_punct(v) for k, v in value.items()}
    return value


def dump_json(path, obj):
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(ascii_punct(obj), fh, indent=2, ensure_ascii=False)
        fh.write("\n")


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def access_for(cid, findings_by_cid, papers_by_cid, in_catalog):
    depths = [f.get("access_depth") for f in findings_by_cid.get(cid, []) if f.get("access_depth")]
    rank = {d: i for i, d in enumerate(cx.ACCESS_DEPTHS)}
    if depths:
        return min(depths, key=lambda d: rank.get(d, 99))
    if papers_by_cid.get(cid):
        return "inventory-only"
    if in_catalog:
        return "inventory-only"
    return "not-opened"


def cites_sources(rec):
    if rec.get("src"):
        return True
    ev = rec.get("evidence_reviewed") or {}
    if ev.get("direct_evidence") or ev.get("reference_trail"):
        return True
    return False


def main(argv=None):
    args = parse_args(argv)
    repo = os.path.abspath(args.repo_root)
    data = os.path.join(repo, "data")
    overlay = inventory_inputs.load_overlay_or_fail(repo)
    schedule = cx.load_schedule(repo)
    sources_doc = load_json(os.path.join(data, "sources.json"))
    ri = load_json(cx.research_index_path("research-index.json", repo))
    pub = load_json(cx.research_index_path("public-summary.json", repo))
    commit = inventory_inputs.resolve_baseline_commit(overlay)
    current_inputs = inventory_inputs.build_current_inventory_inputs(repo)
    dropped = cx.d7_dropped(overlay)
    catalog = {e["anchor"]: e for e in sources_doc["entries"]}

    findings_by_cid = {}
    for f in ri["findings"]:
        findings_by_cid.setdefault(f["canonical_source_id"], []).append(f)
    papers_by_cid = {}
    for p in ri["papers"]:
        papers_by_cid.setdefault(p["canonical_source_id"], []).append(p)
    sources_by_cid = {}
    for s in ri["sources"]:
        sources_by_cid.setdefault(s["canonical_source_id"], []).append(s)

    d9 = cx.d9_inspection_by_arxiv_id(overlay)
    cross_by_cid = {c["canonical_source_id"]: c for c in ri["crosswalk"]}
    try:
        cx.validate_source_lineage(
            overlay,
            {c["canonical_source_id"] for c in ri["crosswalk"]},
            cx.last_match_alias_map(ri["crosswalk"]),
        )
    except cx.SourceLineageError as exc:
        raise SystemExit(f"source_lineage: {exc}") from exc

    records = []
    for c in ri["crosswalk"]:
        cid = c["canonical_source_id"]
        cat = catalog.get(cid)
        syn = (sources_by_cid.get(cid) or [None])[0]
        paper_rows = papers_by_cid.get(cid) or []
        finding_rows = findings_by_cid.get(cid) or []
        in_catalog = cid in catalog or any(a in catalog for a in c["aliases"])

        if cid.startswith("src-") and cid in catalog:
            provenance_class = "official-srf" if cid == "src-COSAI-SRF" else "external-source"
            basis = None
        elif syn:
            provenance_class = syn.get("provenance_class") or "external-source"
            basis = None
        elif paper_rows:
            provenance_class = paper_rows[0].get("provenance_class") or "external-source"
            basis = paper_rows[0].get("provenance_basis")
        else:
            provenance_class = "external-source"
            basis = None

        sdp = cx.derive_sdp_provenance(provenance_class, basis=basis, cites_sources=False)
        publisher = (
            (cat or {}).get("publisher")
            or c.get("org")
            or (syn or {}).get("org")
            or (paper_rows[0].get("org") if paper_rows else "")
        )
        url = (cat or {}).get("url") or c.get("url") or (syn or {}).get("url") or (paper_rows[0].get("url") if paper_rows else "")
        if not url:
            loc = (finding_rows[0].get("locator") if finding_rows else "") or ""
            url = cx.arxiv_abs_url(cid) or cx.arxiv_abs_url(" ".join(c.get("aliases") or [])) or cx.first_http_url(loc)
        aid = cx.arxiv_id_from_text(cid) or cx.arxiv_id_from_text(" ".join(c.get("aliases") or []))
        d9_meta = d9.get(aid or "") or {}
        if d9_meta.get("title"):
            c_title_override = d9_meta["title"]
        else:
            c_title_override = None
        if d9_meta.get("publisher") and (not publisher or publisher == "External"):
            publisher = d9_meta["publisher"]
        if (not publisher or publisher == "External") and url and "arxiv.org" in url:
            publisher = "arXiv"
        year = (cat or {}).get("year") or ""
        date_text = (syn or {}).get("date") or (paper_rows[0].get("date") if paper_rows else "")
        if not date_text and finding_rows:
            date_text = finding_rows[0].get("source_version") or ""
        pub_date, precision = cx.parse_publication_date(year, date_text)
        source_kind = c.get("source_kind") or (cat or {}).get("kind") or (syn or {}).get("source_kind")
        resolved_kind = cx.kind_resolution_for(cid, overlay)
        if resolved_kind:
            source_kind = resolved_kind

        source_version = ""
        if finding_rows:
            source_version = finding_rows[0].get("source_version") or ""
        arxiv_id = cx.arxiv_id_from_text(cid) or cx.arxiv_id_from_text(" ".join(c["aliases"]))
        if arxiv_id and arxiv_id in d9:
            source_version = d9[arxiv_id]["inspected_revision"]

        access_depth = access_for(cid, findings_by_cid, papers_by_cid, in_catalog)
        reviewed_on = ""
        if access_depth in ("full-text-reviewed", "passage-reviewed", "abstract-only"):
            reviewed_on = (finding_rows[0].get("reviewed_on") if finding_rows else "") or ""

        catalog_origin = (cat or {}).get("origin") or ""
        aliases = sorted(set(c["aliases"]) | {cid})
        excluded = cid in dropped or any(a in dropped for a in aliases if a in dropped and cx.canonical_for_anchor(a, overlay) == cid)
        if cid in dropped:
            excluded = True

        rec = {
            "canonical_source_id": cid,
            "aliases": aliases,
            "title": c_title_override or c.get("title") or (cat or {}).get("title") or "",
            "publisher": publisher,
            "org": c.get("org") or publisher,
            "publication_date": pub_date,
            "date_precision": precision,
            "source_version": source_version,
            "url": url,
            "provenance_class": provenance_class,
            "sdp_provenance": sdp,
            "source_kind": source_kind,
            "access_depth": access_depth,
            "reviewed_on": reviewed_on,
            "verified_on": None,
            "boundary_class": "public-open",
            "lifecycle_state": "active",
            "link_status": "unchecked",
            "link_checked_on": "",
            "catalog_origin": catalog_origin,
            "in_public_registry": not excluded,
            "registry_exclusion_reason": "S24-D7" if excluded else "",
            "tier": (syn or {}).get("tier"),
            "tier_status": (syn or {}).get("tier_status"),
            "watchlist": False,
        }
        if not publisher:
            rec["publisher_gap_note"] = "Publisher empty in catalog; not invented."
        if precision == "unknown" and not pub_date:
            rec["date_gap_note"] = "Publication date unknown; not invented."
        if provenance_class == "external-source" and source_kind not in cx.SOURCE_KIND_6:
            rec["source_kind"] = "paper"
            rec["source_kind_gap_note"] = "Defaulted to paper because no shared kind was recorded."
        rec["verified_on"] = cx.verified_on_value(rec, overlay)
        cx.apply_kind_then_lineage(rec, cid, overlay)
        pending = registry_pending_fields(cid)
        if pending:
            rec["lifecycle_state"] = pending["lifecycle_state"]
            rec["effective_date"] = pending["effective_date"]
        records.append(rec)

    # Site-synthesized gap and area records (not external publications)
    extra = []
    for g in ri["gaps"]:
        cites = cites_sources(g)
        sdp = cx.derive_sdp_provenance(g["provenance_class"], basis=g.get("basis"), cites_sources=cites)
        item = {
            "canonical_source_id": g["id"],
            "alias_set_id": g.get("alias_set_id") or "",
            "aliases": [g["id"]],
            "title": g.get("question") or g["id"],
            "publisher": "aisharedresponsibility.com",
            "org": "aisharedresponsibility.com",
            "publication_date": "",
            "date_precision": "unknown",
            "source_version": "",
            "url": "",
            "provenance_class": g["provenance_class"],
            "sdp_provenance": sdp,
            "source_kind": "",
            "access_depth": "inventory-only",
            "reviewed_on": g.get("evidence_reviewed", {}).get("reviewed_on") or "",
            "verified_on": None,
            "boundary_class": "public-open",
            "lifecycle_state": "active",
            "link_status": "unchecked",
            "link_checked_on": "",
            "catalog_origin": "research-gap",
            "in_public_registry": False,
            "registry_exclusion_reason": "",
            "claim_type": g.get("claim_type"),
            "basis": g.get("basis"),
            "watchlist": sdp == "site_synthesized",
            "record_role": "site-synthesized-gap",
        }
        if item["watchlist"]:
            item["watchlist_note"] = "Site-synthesized research question awaiting a verified published match."
            item["watchlist_reviewed_on"] = BUILT_ON
        extra.append(item)

    public_records = [r for r in records if r["in_public_registry"] and r["boundary_class"] == "public-open"]
    public_extra = [r for r in extra if r["in_public_registry"]]

    public_payload_records = []
    for r in public_records:
        public_row = {
            "canonical_source_id": r["canonical_source_id"],
            "aliases": r["aliases"],
            "title": r["title"],
            "publisher": r["publisher"],
            "publication_date": r["publication_date"],
            "date_precision": r["date_precision"],
            "source_version": r["source_version"],
            "url": r["url"],
            "provenance_class": r["provenance_class"],
            "sdp_provenance": r["sdp_provenance"],
            "source_kind": r["source_kind"],
            "access_depth": r["access_depth"],
            "reviewed_on": r["reviewed_on"],
            "verified_on": r["verified_on"],
            "boundary_class": r["boundary_class"],
            "lifecycle_state": r["lifecycle_state"],
            "link_status": r["link_status"],
            "aliases_note": "Aliases of one work count as one source.",
        }
        if r.get("effective_date"):
            public_row["effective_date"] = r["effective_date"]
        public_payload_records.append(public_row)

    payload = {
        "header": {
            "schema_version": SCHEMA_VERSION,
            "registry_version": REGISTRY_VERSION,
            "built_on": BUILT_ON,
            "publication_hold": False,
            "gate_g10_status": "public-derived-view-internal-index-held",
            "repo_commit": commit,
            "snapshot_date": ri["header"].get("snapshot_date"),
            "snapshot_date_meaning": inventory_inputs.SNAPSHOT_DATE_MEANING,
            "current_inventory_inputs": current_inputs,
            "source_layers": [
                "data/sources.json",
                ".github/research-index/research-index.json",
                "data/research-provenance-overlay.json",
                "data/research-provenance-schedule.json",
            ],
            "not_a_parallel_catalog": True,
            "live_site_display_unchanged": True,
            "changelog": CHANGELOG,
            "counts": {
                "crosswalk_identities": len(records),
                "public_registry_records": len(public_payload_records),
                "d7_dropped": sorted(dropped),
                "catalog_entries_read": len(sources_doc["entries"]),
                "papers_read": len(ri["papers"]),
            },
            "corpus_dates": ri["header"]["corpus_dates"],
        },
        "schedule": schedule,
        "records": records + extra,
        "public_records": public_payload_records,
        "public_counts": {
            "public_source_records": len(public_payload_records),
            "assessment_pending": pub["public_counts"]["assessment_pending"],
            "published_open": pub["public_counts"]["published_open"],
            "published_partially_addressed": pub["public_counts"]["published_partially_addressed"],
            "verdict_withheld": pub["public_counts"]["verdict_withheld"],
            "non_disclosure_note": pub["public_counts"]["non_disclosure_note"],
        },
        "publication_hold": False,
        "gate_g10_status": "public-derived-view-internal-index-held",
    }

    out = args.out or os.path.join(data, "research-provenance-registry.json")
    dump_json(out, payload)
    print(f"Wrote {out} records={len(records)} public={len(public_payload_records)} sha256={sha256_file(out)}")
    return payload


if __name__ == "__main__":
    main()
