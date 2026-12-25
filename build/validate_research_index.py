#!/usr/bin/env python3
"""Milestone 2 gates G1 through G10 for the held research index.

Adapted to repository paths. Does not require a clean git tree. Gate G10
checks the publication hold on generated artifacts and that live HTML pages
do not load those artifacts.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_REPO = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import inventory_inputs  # noqa: E402
import research_crosswalk as cx  # noqa: E402

PROVENANCE_4 = {"official-srf", "external-source", "srf-extension", "site-interpretation"}
SOURCE_KIND_6 = {
    "law-regulation",
    "standard",
    "framework-guidance",
    "paper",
    "talk",
    "secondary-web-summary",
}
EXPECTED_AREA_ROLLUPS = {
    "A1": ("partially-addressed", {"open": 1, "partially_addressed": 2, "pending": 0, "closed": 0}),
    "A2": ("partially-addressed", {"open": 2, "partially_addressed": 2, "pending": 0, "closed": 0}),
    "A3": ("open", {"open": 1, "partially_addressed": 0, "pending": 0, "closed": 0}),
    "A4": ("partially-addressed", {"open": 1, "partially_addressed": 2, "pending": 0, "closed": 0}),
    "A5": ("partially-addressed", {"open": 3, "partially_addressed": 2, "pending": 1, "closed": 0}),
    "A6": ("partially-addressed", {"open": 1, "partially_addressed": 2, "pending": 0, "closed": 0}),
    "A7": ("open", {"open": 3, "partially_addressed": 0, "pending": 1, "closed": 0}),
}
HELD_BASENAMES = {
    "research-index.json",
    "public-summary.json",
    "research-index.delta.json",
    "inventory-transitions.json",
    "research-provenance-registry.json",
}

# Reviewed boundary constants (Section 9.4). Owner-approved Version 0.4 gap
# map expectations, not inventory paper counts. Changing them needs Bill
# Stout's approval. Source: .github/research/03-gap-mapping.md Version 0.4 and the
# approving research-index review that locked 23 gap keys and 25 gap
# question records.
REVIEWED_GAP_KEY_COUNT = inventory_inputs.REVIEWED_GAP_KEY_COUNT
REVIEWED_GAP_QUESTION_COUNT = inventory_inputs.REVIEWED_GAP_QUESTION_COUNT


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def evaluate_established_principle(claim_sources, alias_map, conflicts_with, conflict_resolution, conflict_check_corpus, conflict_check_date):
    if not conflict_check_corpus or not conflict_check_date:
        return "withheld", "missing conflict check corpus or date"
    if conflicts_with and not conflict_resolution:
        return "withheld", "unresolved contradiction"

    dedup = {}
    for s in claim_sources:
        cid = alias_map.get(s["id"], s["id"])
        if cid not in dedup:
            dedup[cid] = s

    qualifying = []
    for cid, s in dedup.items():
        if s.get("tier") not in ("T1", "T2"):
            continue
        if not s.get("current", False) or s.get("preprint", False):
            continue
        if not s.get("source_version") or not s.get("locator"):
            continue
        if s.get("access_depth") not in ("passage-reviewed", "full-text-reviewed"):
            continue
        qualifying.append((cid, s))

    q_ids = {cid for cid, _ in qualifying}
    independent = []
    for cid, s in qualifying:
        parents = {alias_map.get(p, p) for p in s.get("derived_from", [])}
        if parents & q_ids:
            continue
        independent.append(cid)

    if len(independent) >= 2:
        return "established principle", f"{len(independent)} independent current T1/T2 sources verified"
    return "withheld", f"only {len(independent)} independent qualifying T1/T2 source(s)"


def live_html_leaks_held_artifacts(repo):
    leaks = []
    for dirpath, dirnames, filenames in os.walk(repo):
        dirnames[:] = [d for d in dirnames if d not in {".git", "node_modules", "data", "build"}]
        for name in filenames:
            if not name.endswith(".html"):
                continue
            path = os.path.join(dirpath, name)
            try:
                text = open(path, encoding="utf-8").read()
            except (OSError, UnicodeDecodeError):
                continue
            for token in (
                "research-index.json",
                "research-provenance-registry.json",
                "research-index/public-summary.json",
            ):
                if token in text:
                    leaks.append(f"{os.path.relpath(path, repo)}:{token}")
    return leaks


def run_all_checks(repo):
    ri_json = cx.research_index_path("research-index.json", repo)
    pub_json = cx.research_index_path("public-summary.json", repo)
    delta_json = cx.research_index_path("research-index.delta.json", repo)
    inv_path = os.path.join(repo, "data", "whitepaper-inventory.slim.json")
    cc_path = os.path.join(repo, "data", "common-controls.json")

    ri = json.load(open(ri_json, encoding="utf-8"))
    pub = json.load(open(pub_json, encoding="utf-8"))
    cc = json.load(open(cc_path, encoding="utf-8"))
    inv = json.load(open(inv_path, encoding="utf-8"))
    paper_count = len(inv["papers"])

    alias_map = {}
    for c in ri["crosswalk"]:
        cid = c["canonical_source_id"]
        for a in c["aliases"]:
            alias_map[a] = cid

    results = []

    def check(gate, name, condition, detail=""):
        results.append({"gate": gate, "check": name, "passed": bool(condition), "detail": detail})

    gaps = ri["gaps"]
    areas = ri["areas"]

    g1_ids_ok = all(re.match(r"^gap-[a-z0-9-]+\.q\d+$", g["id"]) for g in gaps) and len({g["id"] for g in gaps}) == REVIEWED_GAP_QUESTION_COUNT
    check("G1", f"{REVIEWED_GAP_QUESTION_COUNT} unique gap-<section>.qN IDs", g1_ids_ok, f"count={len(gaps)}")

    g1_why_ok = all(isinstance(g.get("why_unresolved"), str) and len(g["why_unresolved"].strip()) > 0 for g in gaps)
    check("G1", f"non-empty why_unresolved on all {REVIEWED_GAP_QUESTION_COUNT} rows", g1_why_ok)

    g1_dates_ok = all(
        g["evidence_reviewed"]["corpus"]["corpus_cutoff"] == "2026-12-08"
        and g["evidence_reviewed"]["corpus"]["inventory_date"] == "2026-12-08"
        and g["evidence_reviewed"]["corpus"]["latest_cited_source_date"] == "2026-11-19"
        and g["evidence_reviewed"]["reviewed_on"] == "2026-12-15"
        and "reviewed_on" not in g["evidence_reviewed"]["corpus"]
        for g in gaps
    )
    check("G1", "exact Section 3 date placement (corpus vs reviewed_on)", g1_dates_ok)

    g1_derived_ok = all(
        g["evidence_reviewed"]["sources_reviewed"] == sorted({e["canonical_source_id"] for e in g["evidence_reviewed"]["direct_evidence"]})
        and g["evidence_reviewed"]["corpus"]["examined_for_question"] == len(g["evidence_reviewed"]["sources_reviewed"])
        for g in gaps
    )
    check("G1", "sources_reviewed and examined_for_question strictly derived from direct_evidence", g1_derived_ok)

    ri_txt = json.dumps(ri)
    pub_txt = json.dumps(pub)
    no_persona = not re.search(r'"accountable_persona"', ri_txt) and not re.search(r'"accountable_persona"', pub_txt)
    check("G1", "zero accountable_persona fields in research-index and public-summary", no_persona)

    non_pending = [g for g in gaps if g["assessment_status"] != "pending"]
    g1_fail_count = sum(1 for g in non_pending if not g["public_eligibility"]["passes_g1"])
    check("G1", "15 of 24 non-pending rows fail G1 for public status cards (even when provisional)", g1_fail_count == 15, f"failed={g1_fail_count}/24")

    pub_partial = [g for g in gaps if g["public_eligibility"]["public_display_mode"] == "published-partial"]
    check("G2", "all 14 working partially-addressed verdicts withheld (0 published-partial)", len(pub_partial) == 0, f"published_partial={len(pub_partial)}")

    badge_ok = all(
        (q["show_unresolved_badge"] == (q["public_display_mode"] in ("published-open", "published-partial")))
        and (q["show_unresolved_caveat"] == q["show_unresolved_badge"])
        for q in pub["questions"]
    )
    check("G2", "unresolved badge and caveat appear ONLY on published open/partial verdicts (never pending/closed/withheld)", badge_ok)

    s_cosai = {"id": "COSAI-SRF", "tier": "T2", "current": True, "source_version": "1.0", "locator": "Section 3.1", "access_depth": "passage-reviewed", "derived_from": []}
    s_owasp_derived = {"id": "OWASP-AGENTIC", "tier": "T2", "current": True, "source_version": "2026", "locator": "Section 2", "access_depth": "passage-reviewed", "derived_from": ["COSAI-SRF"]}
    s_nist = {"id": "NIST-AI-600-1", "tier": "T1", "current": True, "source_version": "2024-07-26", "locator": "GV-1.7-001 p.21", "access_depth": "passage-reviewed", "derived_from": []}
    s_wp_alias = {"id": "WP-0042", "tier": "T2", "current": True, "source_version": "1.0", "locator": "Section 3.1", "access_depth": "passage-reviewed", "derived_from": []}
    s_no_loc = {"id": "CSA-AIFIRST", "tier": "T2", "current": True, "source_version": "2026", "locator": "", "access_depth": "passage-reviewed", "derived_from": []}

    n1_res, n1_why = evaluate_established_principle([s_cosai, s_owasp_derived], alias_map, [], "", "inventory-corpus", "2026-12-15")
    check("G3", "Negative test N1 (shared source lineage) withholds established principle", n1_res == "withheld", n1_why)

    n2_res, n2_why = evaluate_established_principle([s_cosai, s_wp_alias], alias_map, [], "", "inventory-corpus", "2026-12-15")
    check("G3", "Negative test N2 (two aliases of one source: COSAI-SRF and WP-0042) withholds established principle", n2_res == "withheld", n2_why)

    n3_res, n3_why = evaluate_established_principle([s_cosai, s_nist], alias_map, ["WP-0999"], "", "inventory-corpus", "2026-12-15")
    check("G3", "Negative test N3 (unresolved contradiction) withholds established principle", n3_res == "withheld", n3_why)

    n4_res, n4_why = evaluate_established_principle([s_cosai, s_no_loc], alias_map, [], "", "inventory-corpus", "2026-12-15")
    check("G3", "Negative test N4 (missing locator) withholds established principle", n4_res == "withheld", n4_why)

    p1_res, p1_why = evaluate_established_principle([s_cosai, s_nist], alias_map, [], "", "inventory-corpus", "2026-12-15")
    check("G3", "Positive control P1 (two independent current T1/T2 with locators + conflict check) computes established principle", p1_res == "established principle", p1_why)

    trail_only_published = [
        g["id"] for g in gaps
        if len(g["evidence_reviewed"]["direct_evidence"]) == 0 and g["public_eligibility"]["public_verdict_published"]
    ]
    check("G4", "zero trail-only/unopened rows promoted to public status", len(trail_only_published) == 0)
    check("G4", "crosswalk deduplicates COSAI-SRF and WP-0042 to same canonical_source_id", alias_map.get("COSAI-SRF") == alias_map.get("WP-0042") and alias_map.get("COSAI-SRF") is not None, f"cid={alias_map.get('COSAI-SRF')}")

    check("G5", "public-summary evidence_limits_strip bounds monitoring vs synthesis vs examined dates", "2026-12-08" in pub["evidence_limits_strip"] and "2026-11-19" in pub["evidence_limits_strip"] and "2026-12-15" in pub["evidence_limits_strip"])

    as_vals = set(ri["header"]["assessment_status_values"])
    check("G6", "excluded-out-of-scope, not-yet-assessed, lacks-evidence preserved distinct", {"excluded-out-of-scope", "not-yet-assessed", "lacks-evidence"}.issubset(as_vals))

    zsp2 = next(g for g in gaps if g["id"] == "gap-zero-standing-privilege.q2")
    check("G6", "gap-zero-standing-privilege.q2 is assessment_status=pending with status=null", zsp2["assessment_status"] == "pending" and zsp2["status"] is None)

    pub_zsp2 = next(q for q in pub["questions"] if q["id"] == "gap-zero-standing-privilege.q2")
    check("G6", "public-summary shows Assessment pending on gap-zero-standing-privilege.q2 with no badge/verdict", pub_zsp2["display_label"] == "Assessment pending" and not pub_zsp2["show_unresolved_badge"] and "published_status" not in pub_zsp2)

    pc = pub["public_counts"]
    no_leak = (
        pc["total_questions_tracked"] == REVIEWED_GAP_QUESTION_COUNT
        and pc["assessment_pending"] == 1
        and pc["published_open"] == 4
        and pc["published_partially_addressed"] == 0
        and pc["verdict_withheld"] == 20
        and all("working" not in k.lower() for k in pub["public_counts"])
        and all("partially" not in q.get("withhold_note", "").lower() and "open" not in q.get("withhold_note", "").lower() for q in pub["questions"] if q["public_display_mode"] == "withheld")
        and all("working_rollup" not in a for a in pub["areas"])
    )
    check("G6", "public-summary counts and area summaries do not reveal withheld working classifications", no_leak, json.dumps(pc))

    c = ri["header"]["counts"]
    cited_papers = sum(1 for s in ri["sources"] if s.get("source_kind") != "talk")
    cited_talks = sum(1 for s in ri["sources"] if s.get("source_kind") == "talk")
    counts_exact = (
        c["monitored_papers"] == paper_count
        and c["monitored_papers"] == len(ri["papers"])
        and c["cited_papers"] == cited_papers
        and c["cited_talks"] == cited_talks
        and c["gap_keys"] == REVIEWED_GAP_KEY_COUNT
        and c["gap_question_records"] == REVIEWED_GAP_QUESTION_COUNT
        and c[cx.WORKING_INTERNAL_GAP_STATUS_KEY] == {"open": 10, "partially_addressed": 14, "pending": 1, "closed": 0}
        and c["counted_question_area_links"] == 24
        and c["questions_without_counted_area"] == 8
        and c["keys_without_counted_area"] == 10
    )
    check("G7", "corpus counts match current develop inventory and gap mapping", counts_exact, f"papers={paper_count}")

    rollup_ok = True
    rollup_errs = []
    for a in areas:
        sid = a["short_id"]
        aid = a["area_id"]
        derived_ids = [g["id"] for g in gaps if aid in g["area_ids"]]
        if a["gap_ids"] != derived_ids:
            rollup_ok = False
            rollup_errs.append(f"{sid} gap_ids mismatch")
        exp_st, exp_dist = EXPECTED_AREA_ROLLUPS[sid]
        wr = a["working_rollup"]
        if wr["status"] != exp_st or wr["child_distribution"] != exp_dist or wr["qualifier"] != "provisional":
            rollup_ok = False
            rollup_errs.append(f"{sid} got {wr['status']} {wr['child_distribution']} qual={wr['qualifier']}")
    check("G7", "one-way area links derived reverse and deterministic rollups A1-A7 match Version 0.4 Section 4.3", rollup_ok, "; ".join(rollup_errs))

    decomm_ids = {g["id"] for g in gaps if g["gap_index_key"] == "decommissioning-availability"}
    check("G7", "decommissioning questions recorded as .q1 and .q2", decomm_ids == {"gap-decommissioning-availability.q1", "gap-decommissioning-availability.q2"})
    ho1 = next(g for g in gaps if g["id"] == "gap-human-oversight.q1")
    scp1 = next(g for g in gaps if g["id"] == "gap-supply-chain-provenance.q1")
    check("G7", "unsupported A3/A6 links moved to context_areas[]", "area-A3" in ho1["context_areas"] and "area-A3" not in ho1["area_ids"] and "area-A6" in scp1["context_areas"] and "area-A6" not in scp1["area_ids"])

    all_recs = ri["sources"] + ri["papers"] + ri["findings"] + ri["gaps"] + ri["gap_keys"] + ri["areas"]
    prov_ok = all(r.get("provenance_class") in PROVENANCE_4 for r in all_recs)
    check("G8", "locked 4-value provenance_class on sources, papers, findings, gaps, and areas", prov_ok)

    ext_kind_ok = all(
        r.get("source_kind") in SOURCE_KIND_6
        for r in (ri["sources"] + ri["papers"] + ri["findings"])
        if r.get("provenance_class") == "external-source"
    )
    check("G8", "every external-source carries a valid shared source_kind", ext_kind_ok)

    no_rh_in_prov = not re.search(r'"provenance_class"\s*:\s*"research-hypothesis"', ri_txt) and not re.search(r'"review_status"\s*:\s*"research-hypothesis"', ri_txt)
    check("G8", "research-hypothesis never appears in provenance_class or review_status", no_rh_in_prov)

    zero_fnd_allowed = any(len(p["finding_ids"]) == 0 for p in ri["papers"])
    fnd_id_ok = all(re.match(r"^fnd\.[a-z0-9-]+\.\d{2}$", f["id"]) and f.get("source_version") and f.get("locator") for f in ri["findings"])
    check("G8", "inventory-only sources allow zero findings and findings have stable IDs with version and locator", zero_fnd_allowed and fnd_id_ok)

    decomm1 = next(g for g in gaps if g["id"] == "gap-decommissioning-availability.q1")
    r6_cands = {c["control_id"]: c for c in decomm1["related_controls"]}
    r6_ok = (
        "SRF-COM-L1-010" in r6_cands and "SRF-COM-L3-004" in r6_cands
        and all(c["review_status"] == "unreviewed" and c["candidate_only"] is True for c in r6_cands.values())
    )
    pub_decomm1 = next(q for q in pub["questions"] if q["id"] == "gap-decommissioning-availability.q1")
    check("G9", "SRF-COM-L1-010 and SRF-COM-L3-004 stay unreviewed R6 candidates and are suppressed in public-summary", r6_ok and pub_decomm1["related_controls_published"] == [])

    ctrl_by_id = {x["id"]: x for x in cc["controls"]}
    c_l3 = ctrl_by_id["SRF-COM-L3-004"]
    default_persona = c_l3["accountable_persona"]
    agent_paas_persona = c_l3["accountable_by_model"]["Agent-PaaS"]
    op_switch_ok = (
        default_persona == "application-developer"
        and agent_paas_persona == "agentic-platform-provider"
        and "accountable_persona" not in decomm1
        and "accountable_persona" not in pub_decomm1
    )
    check("G9", "operating-model switch test (SRF-COM-L3-004 default to Agent-PaaS changes control view only, never gap)", op_switch_ok, f"{default_persona} -> {agent_paas_persona}")

    hold_ok = (
        ri["header"].get("publication_hold") is True
        and pub.get("publication_hold") is True
        and ri["header"].get("gate_g10_status") == "held-local-staging-only"
        and pub.get("gate_g10_status") == "held-local-staging-only"
    )
    check("G10", "publication_hold=true and gate_g10_status=held-local-staging-only on research index outputs", hold_ok)

    leaks = live_html_leaks_held_artifacts(repo)
    check("G10", "live HTML pages do not load held research-index or provenance registry files", leaks == [], "; ".join(leaks[:8]))

    data_index = os.path.join(repo, "data", "research-index")
    check(
        "G10",
        "held research-index artifacts are not under data/ (Bill Stout 22 Dec 2026 Pages ruling)",
        not os.path.exists(data_index),
        data_index,
    )
    pages_hits = cx.web_served_internal_gap_status_hits(repo)
    check(
        "G10",
        "no Pages-served file contains the held working internal gap status field",
        pages_hits == [],
        "; ".join(pages_hits[:8]),
    )

    n23a_fails = []
    try:
        overlay = cx.load_overlay(repo)
        dummy_reg = {
            "repo_commit": overlay.get("source_snapshot_commit"),
            "snapshot_date": inventory_inputs.SNAPSHOT_DATE,
            "snapshot_date_meaning": inventory_inputs.SNAPSHOT_DATE_MEANING,
        }
        n23a_fails = [
            f
            for f in inventory_inputs.check_n23a_headers(ri.get("header"), dummy_reg, overlay)
            if not f.startswith("registry ")
        ]
    except SystemExit as exc:
        n23a_fails.append(str(exc))
    check("N-23a", "Baseline metadata on the research index header", not n23a_fails, "; ".join(n23a_fails[:4]))
    n23b_fails = []
    try:
        expected_manifest = inventory_inputs.build_current_inventory_inputs(repo)
        stored = ri["header"].get("current_inventory_inputs")
        if stored != expected_manifest:
            n23b_fails.append("research-index current_inventory_inputs does not equal the recomputed manifest")
    except inventory_inputs.ManifestError as exc:
        n23b_fails.append(exc.message)
    check("N-23b", "Current input identity on the research index header", not n23b_fails, "; ".join(n23b_fails[:4]))
    n23c_ok = True
    n23c_detail = ""
    try:
        inventory_inputs.check_corpus_identity(repo)
    except inventory_inputs.IdentityError as exc:
        n23c_ok = False
        n23c_detail = f"{exc.stage}: {exc.message}"
    check("N-23c", "Current corpus identity coverage", n23c_ok, n23c_detail)

    tracked = [ri_json, pub_json, delta_json]
    before = {p: sha256_file(p) for p in tracked}
    subprocess.check_call([sys.executable, os.path.join(HERE, "build_research_index.py"), "--repo-root", repo], stdout=subprocess.DEVNULL)
    after = {p: sha256_file(p) for p in tracked}
    det_ok = before == after
    check("DETERMINISM", "re-running build_research_index.py yields identical SHA-256 hashes", det_ok)

    passed = sum(1 for r in results if r["passed"])
    failed = sum(1 for r in results if not r["passed"])
    print(f"RESEARCH INDEX VALIDATION: {passed}/{len(results)} passed, {failed} failed")
    for r in results:
        status = "PASS" if r["passed"] else "FAIL"
        print(f"  [{status}] {r['gate']}: {r['check']}" + (f" ({r['detail']})" if r["detail"] else ""))
    return results, failed


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--repo-root", default=DEFAULT_REPO)
    args = p.parse_args(argv)
    results, failed = run_all_checks(os.path.abspath(args.repo_root))
    if failed:
        category = None
        for gate, cat in (
            ("N-23a", "N23A_BASELINE"),
            ("N-23b", "N23B_INPUTS"),
            ("N-23c", "N23C_IDENTITY"),
            ("G10", "G10_HIT"),
        ):
            if any(r["gate"] == gate and not r["passed"] for r in results):
                category = cat
                break
        if category:
            details = []
            for r in results:
                if not r["passed"] and r.get("detail"):
                    details.append(r["detail"])
            print(category)
            if details:
                print(f"{category}: {details[0]}")
        sys.exit(1)


if __name__ == "__main__":
    main()
