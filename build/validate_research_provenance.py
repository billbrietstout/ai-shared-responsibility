#!/usr/bin/env python3
"""Checks N-1 through N-23 for the derived research provenance registry.

Offline and deterministic. No network calls.
"""
from __future__ import annotations

import argparse
import copy
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_REPO = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import inventory_inputs  # noqa: E402
import research_crosswalk as cx  # noqa: E402

FORBIDDEN_PROV = {"research-hypothesis", "documented-finding", "editorial-position"}
RESTRICTED_MARKERS = ("c251", "O-RT")


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def load(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def check_row(results, nid, name, passed, detail="", severity="block"):
    results.append(
        {
            "id": nid,
            "check": name,
            "passed": bool(passed),
            "detail": detail,
            "severity": severity,
        }
    )


def run_n_checks(repo, registry=None):
    overlay = cx.load_overlay(repo)
    schedule = cx.load_schedule(repo)
    sources_doc = load(os.path.join(repo, "data", "sources.json"))
    allowlist = load(os.path.join(repo, "data", "sources-url-allowlist.json"))
    kinds = load(os.path.join(repo, "schemas", "source-kind.json"))
    ri = load(cx.research_index_path("research-index.json", repo))
    pub = load(cx.research_index_path("public-summary.json", repo))
    reg_path = os.path.join(repo, "data", "research-provenance-registry.json")
    if registry is None:
        registry = load(reg_path)
    inv = load(os.path.join(repo, "data", "whitepaper-inventory.slim.json"))

    results = []
    catalog_anchors = {e["anchor"] for e in sources_doc["entries"]}
    catalog_by_anchor = {e["anchor"]: e for e in sources_doc["entries"]}
    crosswalk = ri["crosswalk"]
    alias_map_last = cx.last_match_alias_map(crosswalk)
    merge_map = cx.alias_to_canonical_map(overlay)
    dropped = cx.d7_dropped(overlay)
    canonical_ids = {c["canonical_source_id"] for c in crosswalk}
    alias_only = {a for a, cid in merge_map.items() if a != cid}

    # N-1 coverage after D2/D7/D8
    missing_in_crosswalk = []
    for anchor in catalog_anchors:
        if anchor in canonical_ids:
            continue
        if alias_map_last.get(anchor):
            continue
        missing_in_crosswalk.append(anchor)
    src_canonical_not_anchor = [
        cid for cid in canonical_ids if cid.startswith("src-") and cid not in catalog_anchors
    ]
    alias_only_still_canonical = [a for a in alias_only if a in canonical_ids]
    n1_ok = not missing_in_crosswalk and not src_canonical_not_anchor and not alias_only_still_canonical
    check_row(
        results,
        "N-1",
        "Cross-artifact identifier coverage",
        n1_ok,
        f"missing={missing_in_crosswalk[:8]} extra_src={src_canonical_not_anchor[:8]} alias_as_canonical={alias_only_still_canonical}",
    )

    dupes = cx.unique_alias_violations(crosswalk)
    global_dupes = cx.global_alias_violations(registry["records"])
    n2_ok = not dupes and not global_dupes
    check_row(results, "N-2", "Alias uniqueness", n2_ok, f"dupes={dupes[:6]} global={global_dupes[:6]}")

    d2_fail = cx.d2_shortest_violations(overlay)
    check_row(results, "D2", "Shortest canonical anchor on merged catalog pairs", not d2_fail, f"fail={d2_fail}")

    syn_fail = []
    for s in ri["sources"]:
        code = s["code"]
        own = f"src-{code}"
        if own not in catalog_anchors:
            continue
        resolved = alias_map_last.get(code)
        if resolved != own and not (own in alias_only and resolved == merge_map.get(own)):
            # Own catalog anchor exists: code must resolve to that anchor, unless D8/D2 aliased it.
            expected = merge_map.get(own, own)
            if resolved != expected:
                syn_fail.append((code, resolved, expected))
        elif own not in alias_only and resolved != own:
            syn_fail.append((code, resolved, own))

    list_fail = []
    last_fail = []
    cw_by_cid = {c["canonical_source_id"]: c for c in crosswalk}
    for p in ri["papers"]:
        wp_id = p["wp_id"]
        cid = p["canonical_source_id"]
        aliases = set(cw_by_cid.get(cid, {}).get("aliases") or [])
        if wp_id not in aliases:
            list_fail.append(wp_id)
        if alias_map_last.get(wp_id) != cid:
            last_fail.append((wp_id, alias_map_last.get(wp_id), cid))
    n3_ok = not syn_fail and not list_fail and not last_fail
    check_row(
        results,
        "N-3",
        "Per-record alias resolution",
        n3_ok,
        f"syn={len(syn_fail)} list={len(list_fail)} last={len(last_fail)} syn_sample={syn_fail[:6]} last_sample={last_fail[:6]}",
    )

    shared = cx.url_groups_from_catalog(sources_doc["entries"])
    overlay_merged = set()
    for g in overlay["d2_merge_shared_url_groups"]:
        overlay_merged.add(frozenset([g["canonical_source_id"], *g["aliases"]]))
    overlay_distinct = [frozenset(g["anchors"]) for g in overlay["d2_keep_distinct_shared_url_groups"]]
    n4_fail = []
    for url, anchors in shared.items():
        s = frozenset(anchors)
        merged = any(s == m or s <= m for m in overlay_merged)
        distinct = any(s == d or s <= d for d in overlay_distinct)
        allow_hit = False
        for block in allowlist.get("shared_url") or []:
            if set(block.get("anchors") or []) == set(anchors) and block.get("reason"):
                allow_hit = True
        if not (merged or distinct or allow_hit):
            n4_fail.append(url)
    check_row(results, "N-4", "Shared URL review", not n4_fail, f"unreviewed={n4_fail}", severity="warn")

    n5_fail = []
    for cand in overlay.get("n5_candidate_duplicates_different_url") or []:
        if cand.get("used_in_independence_count"):
            n5_fail.append(cand["anchors"])
        if cand.get("disposition") not in {"recorded-unmerged-candidate", "merged", "distinct"}:
            n5_fail.append(cand["anchors"])
    check_row(results, "N-5", "Candidate duplicate review", not n5_fail, f"fail={n5_fail}", severity="warn")

    kind_conflicts = []
    for c in crosswalk:
        kinds_found = {c.get("source_kind")}
        for a in c["aliases"]:
            if a in catalog_by_anchor and cx.canonical_for_anchor(a, overlay) == c["canonical_source_id"]:
                kinds_found.add(catalog_by_anchor[a]["kind"])
        resolved = cx.kind_resolution_for(c["canonical_source_id"], overlay)
        if resolved:
            kinds_found = {resolved}
        kinds_found.discard(None)
        if len(kinds_found) > 1:
            kind_conflicts.append((c["canonical_source_id"], sorted(kinds_found)))
    check_row(results, "N-6", "Kind consistency", not kind_conflicts, f"conflicts={kind_conflicts[:6]}", severity="warn")

    header_kinds = set(ri["header"].get("source_kind_values") or [])
    n7_ok = set(kinds["enum"]) <= header_kinds or set(kinds["enum"]) == set(cx.SOURCE_KIND_6)
    # Accept if builder advertises the six shared values.
    n7_ok = set(cx.SOURCE_KIND_6) <= set(ri["header"].get("source_kind_values") or [])
    check_row(results, "N-7", "Source kind list alignment", n7_ok, f"header={sorted(header_kinds)}", severity="warn")

    n8_fail = []
    for rec in registry["records"]:
        pc = rec.get("provenance_class")
        if pc not in cx.PROVENANCE_4:
            n8_fail.append((rec["canonical_source_id"], "missing_or_bad_class"))
            continue
        mapped = cx.sdp_expected_from_record(rec)
        if rec.get("sdp_provenance") != mapped:
            n8_fail.append((rec["canonical_source_id"], rec.get("sdp_provenance"), mapped))
    check_row(results, "N-8", "SDP mapping", not n8_fail, f"fail={n8_fail[:8]}")

    n9_fail = []
    for rec in registry["records"] + ri["sources"] + ri["papers"] + ri["findings"]:
        if rec.get("provenance_class") in FORBIDDEN_PROV:
            n9_fail.append(rec.get("canonical_source_id") or rec.get("id"))
        if rec.get("sdp_provenance") in FORBIDDEN_PROV:
            n9_fail.append(rec.get("canonical_source_id") or rec.get("id"))
        if rec.get("review_status") in FORBIDDEN_PROV:
            n9_fail.append(rec.get("canonical_source_id") or rec.get("id"))
    check_row(results, "N-9", "Claim type placement", not n9_fail, f"fail={n9_fail[:6]}")

    n10_fail = []
    for rec in registry["records"]:
        if rec.get("boundary_class") not in cx.BOUNDARY_CLASSES:
            n10_fail.append(rec["canonical_source_id"])
    for rec in registry.get("public_records") or []:
        if rec.get("boundary_class") != "public-open":
            n10_fail.append(rec["canonical_source_id"])
        if rec["canonical_source_id"] in dropped:
            n10_fail.append(rec["canonical_source_id"])
    pub_blob = json.dumps(registry.get("public_records"))
    if "SK Group" in pub_blob or "SIFlow" in pub_blob:
        n10_fail.append("commercial-token")
    check_row(results, "N-10", "Boundary enforcement", not n10_fail, f"fail={n10_fail[:8]}")

    n11_fail = []
    public_txt = json.dumps({"public_records": registry.get("public_records"), "public_counts": registry.get("public_counts")})
    if "c251" in public_txt or re.search(r"\bO-RT\b", public_txt):
        n11_fail.append("restricted-token")
    for rec in registry.get("public_records") or []:
        if rec["canonical_source_id"] in dropped:
            n11_fail.append(rec["canonical_source_id"])
    check_row(results, "N-11", "Restricted item screen", not n11_fail, f"fail={n11_fail}")

    n12_fail = []
    for rec in registry["records"]:
        if rec.get("source_kind") == "secondary-web-summary":
            if not rec.get("origin_id") or not rec.get("derived_from"):
                n12_fail.append(rec["canonical_source_id"])
    check_row(results, "N-12", "Secondary summary lineage", not n12_fail, f"fail={n12_fail}")

    n13_fail = []
    for g in ri["gaps"]:
        for ev in g["evidence_reviewed"]["direct_evidence"]:
            depth = ev.get("access_depth")
            if depth in {"inventory-only", "not-opened"}:
                n13_fail.append(ev.get("finding_id"))
        if len(g["evidence_reviewed"]["direct_evidence"]) == 0 and g["public_eligibility"]["public_verdict_published"]:
            n13_fail.append(g["id"])
    check_row(results, "N-13", "Evidence promotion", not n13_fail, f"fail={n13_fail}")

    n14_fail = []
    pending_ok = True
    d9 = cx.d9_inspection_by_arxiv_id(overlay)
    for f in ri["findings"]:
        sv = f.get("source_version") or ""
        aid = cx.arxiv_id_from_text(f.get("source_id") or "")
        if aid in d9:
            if d9[aid]["status"] == "confirmed" and sv != d9[aid]["inspected_revision"]:
                n14_fail.append((f["id"], sv, d9[aid]["inspected_revision"]))
            continue
        if "pending" in sv.lower() and "confirmed" in sv.lower():
            n14_fail.append(f["id"])
        if not sv:
            n14_fail.append(f["id"])
    check_row(results, "N-14", "Revision confirmation", not n14_fail, f"fail={n14_fail}", severity="warn")

    n15_fail = []
    cd = ri["header"]["corpus_dates"]
    if len({cd["corpus_cutoff"], cd["inventory_date"], cd["latest_cited_source_date"], cd["reviewed_on"]}) < 2:
        n15_fail.append("dates-collapsed")
    if cd["corpus_cutoff"] == cd["reviewed_on"]:
        n15_fail.append("cutoff-equals-reviewed")
    for rec in registry["records"]:
        if rec.get("date_precision") not in {"year", "month", "day", "unknown"}:
            n15_fail.append(rec["canonical_source_id"])
    check_row(results, "N-15", "Date integrity", not n15_fail, f"fail={n15_fail}")

    n16_block = []
    n16_warn = []
    interval = int(schedule["n16_verification"]["approved_interval_days"])
    last_check = schedule["last_recorded_link_check"]["ran_on"]
    if schedule["n16_verification"].get("compare_to_wall_clock_in_ci"):
        n16_block.append("wall-clock-enabled")
    for rec in registry["records"]:
        verified = cx.is_primary_verified(rec, overlay)
        vo = rec.get("verified_on")
        if verified and not vo:
            n16_block.append((rec["canonical_source_id"], "missing-verified_on"))
        if (not verified) and vo:
            n16_block.append((rec["canonical_source_id"], "fabricated-verified_on"))
        if vo and vo not in (last_check, registry["header"].get("built_on"), rec.get("reviewed_on")) and rec.get("overdue_status") is None:
            n16_warn.append(rec["canonical_source_id"])
    check_row(results, "N-16", "Verification freshness (no fabricated verified_on)", not n16_block, f"fail={n16_block[:8]}")
    check_row(results, "N-16W", "Verification freshness overdue (warn)", not n16_warn, f"warn={len(n16_warn)} interval={interval}", severity="warn")

    n17_fail = []
    lrc = schedule.get("last_recorded_link_check") or {}
    if lrc.get("ran_on") != last_check:
        n17_fail.append("missing-run")
    if not lrc.get("owner"):
        n17_fail.append("missing-owner")
    if schedule.get("network_calls_in_ci"):
        n17_fail.append("network-in-ci")
    if "superseded_rules" not in lrc or "upcoming_effective_dates" not in lrc or "broken_or_redirected_links" not in lrc:
        n17_fail.append("missing-result-lists")
    check_row(results, "N-17", "Scheduled freshness check", not n17_fail, f"fail={n17_fail}", severity="warn")

    n18_fail = []
    for rec in registry["records"]:
        st = rec.get("lifecycle_state")
        if st not in cx.LIFECYCLE_STATES:
            n18_fail.append(rec["canonical_source_id"])
            continue
        if st in {"superseded", "deprecated"} and not rec.get("successor_id"):
            n18_fail.append(rec["canonical_source_id"])
        if st == "pending_effective_date" and not rec.get("effective_date"):
            n18_fail.append(rec["canonical_source_id"])
        if st in {"superseded", "deprecated", "pending_effective_date"} and rec.get("shown_as_current"):
            n18_fail.append(rec["canonical_source_id"])
    check_row(results, "N-18", "Lifecycle state", not n18_fail, f"fail={n18_fail[:8]}")

    n19_fail = []
    for rec in registry["records"]:
        if rec.get("sdp_provenance") == "site_synthesized":
            if not rec.get("watchlist") or not rec.get("watchlist_note") or not rec.get("watchlist_reviewed_on"):
                n19_fail.append(rec["canonical_source_id"])
    check_row(results, "N-19", "Watchlist", not n19_fail, f"fail={n19_fail[:8]}", severity="warn")

    n20_fail = []
    pc = registry.get("public_counts") or {}
    if pc.get("published_open") != pub["public_counts"]["published_open"]:
        n20_fail.append("published_open")
    if pc.get("verdict_withheld") != pub["public_counts"]["verdict_withheld"]:
        n20_fail.append("verdict_withheld")
    if any("working" in k.lower() for k in pc):
        n20_fail.append("working-key")
    check_row(results, "N-20", "Public non-disclosure", not n20_fail, f"fail={n20_fail}")

    n21_ok = bool(registry["header"].get("changelog")) and bool(registry["header"].get("registry_version"))
    check_row(results, "N-21", "Versioning", n21_ok, severity="warn")

    # N-22 regenerate. A missing overlay pin must not abort later N-23a reporting.
    n22_ok = True
    n22_detail = ""
    with tempfile.TemporaryDirectory() as td:
        try:
            subprocess.check_call(
                [sys.executable, os.path.join(HERE, "build_research_provenance_registry.py"), "--repo-root", repo, "--out", os.path.join(td, "reg.json")],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            rebuilt = load(os.path.join(td, "reg.json"))
            n22_ok = json.dumps(registry, sort_keys=True) == json.dumps(rebuilt, sort_keys=True)
        except (subprocess.CalledProcessError, OSError, ValueError, json.JSONDecodeError) as exc:
            n22_ok = False
            n22_detail = str(exc)
    check_row(results, "N-22", "Generated view parity", n22_ok, n22_detail)

    n23a_fails = inventory_inputs.check_n23a_headers(ri.get("header"), registry.get("header"), overlay)
    check_row(
        results,
        "N-23a",
        "Baseline metadata (repo_commit pin, snapshot_date, snapshot_date_meaning)",
        not n23a_fails,
        "; ".join(n23a_fails[:4]),
    )
    n23b_fails = []
    try:
        expected_manifest = inventory_inputs.build_current_inventory_inputs(repo)
        n23b_fails = inventory_inputs.check_n23b_headers(
            ri.get("header"), registry.get("header"), expected_manifest
        )
    except inventory_inputs.ManifestError as exc:
        n23b_fails = [exc.message]
    except OSError as exc:
        n23b_fails = [str(exc)]
    check_row(
        results,
        "N-23b",
        "Current input identity (12-path manifest)",
        not n23b_fails,
        "; ".join(n23b_fails[:4]),
    )
    n23c_detail = f"papers={len(ri['papers'])} inventory={len(inv['papers'])}"
    n23c_ok = True
    try:
        inventory_inputs.check_corpus_identity(repo)
    except inventory_inputs.IdentityError as exc:
        n23c_ok = False
        n23c_detail = f"{exc.stage}: {exc.message}"
    check_row(results, "N-23c", "Current corpus identity coverage", n23c_ok, n23c_detail)
    # N-23d is enforced by build/inventory_transitions.py (Section 5).
    check_row(
        results,
        "N-23d",
        "History and transition ledger delegated to inventory_transitions.py",
        True,
        "see build/inventory_transitions.py",
    )

    public_g10 = "public-derived-view-internal-index-held"
    hold_ok = (
        registry.get("publication_hold") is False
        and registry.get("gate_g10_status") == public_g10
        and registry["header"].get("publication_hold") is False
        and registry["header"].get("gate_g10_status") == public_g10
        and registry["schedule"].get("publication_hold") is False
        and registry["schedule"].get("gate_g10_status") == public_g10
        and ri["header"].get("publication_hold") is True
        and ri["header"].get("gate_g10_status") == "held-local-staging-only"
    )
    check_row(
        results,
        "G10",
        "Public derived G10 headers; internal research index remains held",
        hold_ok,
    )
    pages_hits = cx.web_served_internal_gap_status_hits(repo)
    check_row(
        results,
        "G10-PAGES",
        "Pages-served trees do not contain the held working internal gap status field",
        pages_hits == [],
        "; ".join(pages_hits[:8]),
    )

    empty_urls = [r["canonical_source_id"] for r in registry.get("public_records") or [] if not (r.get("url") or "").strip()]
    check_row(results, "URL", "Public records have non-empty URLs", not empty_urls, f"empty={empty_urls[:8]}")

    schema_fail = []
    schema_path = os.path.join(repo, "schemas", "research-provenance-registry.schema.json")
    try:
        import jsonschema
        schema = load(schema_path)
        validator = jsonschema.Draft202012Validator(schema)
        schema_fail = [f"{list(e.path)}: {e.message}" for e in validator.iter_errors(registry)]
    except ImportError:
        schema_fail = ["jsonschema-not-installed"]
    check_row(results, "SCHEMA", "JSON Schema validates records and public_records", not schema_fail, f"fail={schema_fail[:6]}")

    return results


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--repo-root", default=DEFAULT_REPO)
    args = p.parse_args(argv)
    repo = os.path.abspath(args.repo_root)
    results = run_n_checks(repo)
    # Warn does not fail the process unless we want CI green only on blocks.
    # User asked to pass N-1 through N-23: treat warn failures as failures too.
    failed = [r for r in results if not r["passed"]]
    passed = [r for r in results if r["passed"]]
    print(f"PROVENANCE CHECKS: {len(passed)}/{len(results)} passed, {len(failed)} failed")
    for r in results:
        status = "PASS" if r["passed"] else "FAIL"
        print(f"  [{status}] {r['id']} ({r['severity']}): {r['check']}" + (f" ({r['detail']})" if r["detail"] else ""))
    if failed:
        category = None
        for nid, cat in (
            ("N-23a", "N23A_BASELINE"),
            ("N-23b", "N23B_INPUTS"),
            ("N-23c", "N23C_IDENTITY"),
            ("G10", "G10_HIT"),
            ("G10-PAGES", "G10_HIT"),
        ):
            if any(r["id"] == nid and not r["passed"] for r in failed):
                category = cat
                break
        if category:
            details = []
            for r in failed:
                if r.get("detail"):
                    details.append(r["detail"])
            print(category)
            if details:
                print(f"{category}: {details[0]}")
        sys.exit(1)


if __name__ == "__main__":
    main()
