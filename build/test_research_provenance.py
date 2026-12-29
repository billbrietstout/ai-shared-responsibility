#!/usr/bin/env python3
"""Unit and mutation tests for S24/S44 research provenance (D-A, D-B, D1-D10, N-1..N-23)."""
from __future__ import annotations

import copy
import json
import os
import sys
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))

import research_crosswalk as cx  # noqa: E402
import validate_research_provenance as vrp  # noqa: E402


def load_repo_json(*parts):
    with open(ROOT.joinpath(*parts), encoding="utf-8") as fh:
        return json.load(fh)


class OverlayDecisionTests(unittest.TestCase):
    def setUp(self):
        self.overlay = cx.load_overlay(str(ROOT))
        self.schedule = cx.load_schedule(str(ROOT))

    def test_d1_two_layers_not_parallel_catalog(self):
        overlay = self.overlay
        self.assertFalse(overlay["publication_hold"])
        self.assertIn("data/sources.json", " ".join(overlay["notes"]))
        self.assertTrue((ROOT / "data" / "sources.json").is_file())
        self.assertTrue((ROOT / ".github" / "research-index" / "research-index.json").is_file())
        self.assertFalse((ROOT / "data" / "research-index").exists())
        self.assertTrue((ROOT / "data" / "research-provenance-registry.json").is_file())

    def test_d2_shortest_canonical(self):
        self.assertEqual(cx.shortest_canonical(["src-reg-nist-ai-rmf", "src-NIST-RMF"]), "src-NIST-RMF")
        mapping = cx.alias_to_canonical_map(self.overlay)
        self.assertEqual(mapping["src-reg-nist-ai-rmf"], "src-NIST-RMF")
        self.assertEqual(mapping["src-reg-owasp-llm-top10"], "src-OWASP-LLMTOP10")

    def test_d7_drop_list(self):
        self.assertEqual(cx.d7_dropped(self.overlay), {"src-2", "src-3", "src-4"})

    def test_d8_src1_alias(self):
        self.assertEqual(self.overlay["d8_aliases"]["src-1"], "src-COSAI-SRF")
        self.assertEqual(cx.canonical_for_anchor("src-1", self.overlay), "src-COSAI-SRF")

    def test_d9_revisions_not_fabricated(self):
        rows = {r["arxiv_id"]: r for r in self.overlay["d9_arxiv_revision_inspections"]}
        self.assertEqual(rows["2609.22573"]["inspected_revision"], "v1")
        self.assertEqual(rows["2609.22573"]["locator"], "https://arxiv.org/abs/2609.22573v1")
        self.assertEqual(rows["2607.14166"]["inspected_revision"], "v3")
        self.assertEqual(rows["2607.14166"]["locator"], "https://arxiv.org/abs/2607.14166v3")
        self.assertEqual(rows["2605.22568"]["inspected_revision"], "v1")
        for row in rows.values():
            self.assertEqual(row["access_depth"], "abstract-only")
            self.assertEqual(row["status"], "confirmed")

    def test_d5_schedule_offline(self):
        self.assertFalse(self.schedule["network_calls_in_ci"])
        self.assertEqual(self.schedule["cadence"]["link_check_interval_days"], 7)
        self.assertEqual(self.schedule["cadence"]["content_review_interval_days_slow_moving_primary"], 90)
        self.assertFalse(self.schedule["n16_verification"]["compare_to_wall_clock_in_ci"])

    def test_d10_hold(self):
        public_g10 = "public-derived-view-internal-index-held"
        self.assertFalse(self.overlay["publication_hold"])
        self.assertEqual(self.overlay["gate_g10_status"], public_g10)
        self.assertFalse(self.schedule["publication_hold"])
        self.assertEqual(self.schedule["gate_g10_status"], public_g10)


class CrosswalkHelperTests(unittest.TestCase):
    def test_parse_publication_date_human_formats(self):
        self.assertEqual(cx.parse_publication_date("", "June 24, 2026"), ("June 24, 2026", "day"))
        self.assertEqual(cx.parse_publication_date("", "June 2026"), ("June 2026", "month"))
        self.assertEqual(cx.parse_publication_date("", "2026"), ("2026", "year"))
        self.assertEqual(cx.parse_publication_date("2026", ""), ("2026", "year"))
        self.assertEqual(cx.parse_publication_date("", "2026-09-13"), ("2026-09-13", "day"))
        self.assertEqual(cx.parse_publication_date("", "v1 (2026-06-08)"), ("2026-06-08", "day"))
        self.assertEqual(cx.parse_publication_date("", ""), ("", "unknown"))

    def test_sdp_mapping_table(self):
        self.assertEqual(cx.derive_sdp_provenance("official-srf"), "published_source")
        self.assertEqual(cx.derive_sdp_provenance("external-source"), "published_source")
        self.assertEqual(cx.derive_sdp_provenance("srf-extension"), "site_defined")
        self.assertEqual(cx.derive_sdp_provenance("site-interpretation", basis="editorial-position"), "site_defined")
        self.assertEqual(cx.derive_sdp_provenance("site-interpretation", basis="documented-finding"), "site_synthesized")
        self.assertEqual(cx.derive_sdp_provenance("site-interpretation", cites_sources=True), "site_synthesized")
        self.assertEqual(cx.derive_sdp_provenance("site-interpretation"), "site_defined")

    def test_prefer_own_src_anchor_db(self):
        src = {
            "src-UNPROMPTED2-BARANOVSKYI": {},
            "src-UNPROMPTED2-SEVERI-YANG": {},
        }
        self.assertEqual(cx.prefer_own_src_anchor("UNPROMPTED2-BARANOVSKYI", src), "src-UNPROMPTED2-BARANOVSKYI")
        self.assertIsNone(cx.prefer_own_src_anchor("MISSING", src))

    def test_lineage_for_optional_source_lineage(self):
        overlay = {
            "source_lineage": {
                "WP-0627": {
                    "source_kind": "secondary-web-summary",
                    "origin_id": "url:https://aboutartex.ai/report/",
                    "derived_from": ["unindexed-public-cases:artex-report-14-cases"],
                }
            }
        }
        self.assertEqual(
            cx.lineage_for("WP-0627", overlay),
            {
                "source_kind": "secondary-web-summary",
                "origin_id": "url:https://aboutartex.ai/report/",
                "derived_from": ["unindexed-public-cases:artex-report-14-cases"],
            },
        )
        self.assertIsNone(cx.lineage_for("WP-0001", overlay))
        self.assertIsNone(cx.lineage_for("WP-0627", {}))

    def test_validate_source_lineage_fail_closed(self):
        canonical = {"WP-0627", "src-COSAI-SRF"}
        aliases = {"WP-0627": "WP-0627", "src-1": "src-COSAI-SRF", "src-COSAI-SRF": "src-COSAI-SRF"}
        good = {
            "d8_kind_resolution": {"src-COSAI-SRF": "paper"},
            "source_lineage": {
                "WP-0627": {
                    "source_kind": "secondary-web-summary",
                    "origin_id": "url:https://aboutartex.ai/report/",
                    "derived_from": ["unindexed-public-cases:artex-report-14-cases"],
                }
            },
        }
        cx.validate_source_lineage(good, canonical, aliases)
        with self.assertRaises(cx.SourceLineageError):
            cx.validate_source_lineage(
                {"source_lineage": {"WP-9999": dict(good["source_lineage"]["WP-0627"])}},
                canonical,
                aliases,
            )
        with self.assertRaises(cx.SourceLineageError):
            cx.validate_source_lineage(
                {"source_lineage": {"src-1": dict(good["source_lineage"]["WP-0627"])}},
                canonical,
                aliases,
            )
        bad_note = copy.deepcopy(good)
        bad_note["source_lineage"]["WP-0627"]["note"] = "unknown nested field"
        with self.assertRaises(cx.SourceLineageError):
            cx.validate_source_lineage(bad_note, canonical, aliases)
        blank = copy.deepcopy(good)
        blank["source_lineage"]["WP-0627"]["origin_id"] = "   "
        with self.assertRaises(cx.SourceLineageError):
            cx.validate_source_lineage(blank, canonical, aliases)
        conflict = copy.deepcopy(good)
        conflict["d8_kind_resolution"]["WP-0627"] = "paper"
        with self.assertRaises(cx.SourceLineageError):
            cx.validate_source_lineage(conflict, canonical, aliases)


class LiveArtifactTests(unittest.TestCase):
    def test_da_wp_aliases_unique(self):
        ri = load_repo_json(".github", "research-index", "research-index.json")
        dupes = cx.unique_alias_violations(ri["crosswalk"])
        self.assertEqual(dupes, [])
        owners = {}
        for c in ri["crosswalk"]:
            for a in c["aliases"]:
                if a in {"WP-0010", "WP-0023", "WP-0028"}:
                    owners.setdefault(a, set()).add(c["canonical_source_id"])
        for wp, cids in owners.items():
            self.assertEqual(len(cids), 1, msg=f"{wp} -> {cids}")

    def test_db_unprompted_not_merged(self):
        ri = load_repo_json(".github", "research-index", "research-index.json")
        amap = cx.last_match_alias_map(ri["crosswalk"])
        talks = [
            "UNPROMPTED2-BARANOVSKYI",
            "UNPROMPTED2-BROSSARD-AUMASSON",
            "UNPROMPTED2-CHENNABASAPPA-PUDERBAUGH",
            "UNPROMPTED2-EVRON",
            "UNPROMPTED2-NAJEEB",
            "UNPROMPTED2-NEJAD",
            "UNPROMPTED2-SEVERI-YANG",
        ]
        cids = {amap[code] for code in talks}
        self.assertEqual(len(cids), 7, msg=cids)
        for code in talks:
            self.assertEqual(amap[code], f"src-{code}")

    def test_d7_not_in_public_registry(self):
        reg = load_repo_json("data", "research-provenance-registry.json")
        public_ids = {r["canonical_source_id"] for r in reg["public_records"]}
        self.assertNotIn("src-2", public_ids)
        self.assertNotIn("src-3", public_ids)
        self.assertNotIn("src-4", public_ids)

    def test_d8_src1_not_canonical(self):
        ri = load_repo_json(".github", "research-index", "research-index.json")
        cids = {c["canonical_source_id"] for c in ri["crosswalk"]}
        self.assertNotIn("src-1", cids)
        amap = cx.last_match_alias_map(ri["crosswalk"])
        self.assertEqual(amap["src-1"], "src-COSAI-SRF")

    def test_current_inventory_matches_research_index(self):
        inv = load_repo_json("data", "whitepaper-inventory.slim.json")
        ri = load_repo_json(".github", "research-index", "research-index.json")
        self.assertEqual(len(inv["papers"]), len(ri["papers"]))
        self.assertEqual(len(inv["papers"]), inv["counts"]["all"])
        self.assertEqual(ri["header"]["counts"]["monitored_papers"], len(ri["papers"]))

    def test_d10_hold_on_outputs(self):
        public_g10 = "public-derived-view-internal-index-held"
        ri = load_repo_json(".github", "research-index", "research-index.json")
        overlay = load_repo_json("data", "research-provenance-overlay.json")
        schedule = load_repo_json("data", "research-provenance-schedule.json")
        reg = load_repo_json("data", "research-provenance-registry.json")
        self.assertTrue(ri["header"]["publication_hold"])
        self.assertEqual(ri["header"]["gate_g10_status"], "held-local-staging-only")
        self.assertFalse(overlay["publication_hold"])
        self.assertEqual(overlay["gate_g10_status"], public_g10)
        self.assertFalse(schedule["publication_hold"])
        self.assertEqual(schedule["gate_g10_status"], public_g10)
        self.assertFalse(reg["publication_hold"])
        self.assertEqual(reg["gate_g10_status"], public_g10)
        self.assertFalse(reg["header"]["publication_hold"])
        self.assertEqual(reg["header"]["gate_g10_status"], public_g10)
        self.assertFalse(reg["schedule"]["publication_hold"])
        self.assertEqual(reg["schedule"]["gate_g10_status"], public_g10)

    def test_g10_pages_scan_clean(self):
        hits = cx.web_served_internal_gap_status_hits(str(ROOT))
        self.assertEqual(hits, [])
        ri = load_repo_json(".github", "research-index", "research-index.json")
        self.assertIn(cx.WORKING_INTERNAL_GAP_STATUS_KEY, ri["header"]["counts"])

    def test_g10_pages_scan_fails_on_data_leak(self):
        leak = ROOT / "data" / "_g10_scan_probe.json"
        try:
            leak.write_text(
                '{"%s": {"open": 1}}' % cx.WORKING_INTERNAL_GAP_STATUS_KEY,
                encoding="utf-8",
            )
            hits = cx.web_served_internal_gap_status_hits(str(ROOT))
            self.assertIn("data/_g10_scan_probe.json", hits)
        finally:
            if leak.exists():
                leak.unlink()

    def test_verified_on_only_on_primary_inspections(self):
        reg = load_repo_json("data", "research-provenance-registry.json")
        overlay = cx.load_overlay(str(ROOT))
        verified = [r for r in reg["records"] if r.get("verified_on")]
        unverified = [r for r in reg["records"] if r.get("verified_on") is None]
        self.assertGreaterEqual(len(verified), 3)
        self.assertGreater(len(unverified), 500)
        for rec in unverified:
            self.assertFalse(cx.is_primary_verified(rec, overlay), msg=rec["canonical_source_id"])
        for rec in verified:
            self.assertTrue(cx.is_primary_verified(rec, overlay), msg=rec["canonical_source_id"])

    def test_gap_grouping_keys_not_aliases(self):
        reg = load_repo_json("data", "research-provenance-registry.json")
        grouped = [
            "gap-zero-standing-privilege",
            "gap-decommissioning-availability",
            "gap-human-factors",
            "gap-post-quantum-cryptography",
        ]
        for rec in reg["records"]:
            for g in grouped:
                self.assertNotIn(g, rec.get("aliases") or [])
        self.assertEqual(cx.global_alias_violations(reg["records"]), [])

    def test_ext_arxiv_public_urls(self):
        reg = load_repo_json("data", "research-provenance-registry.json")
        ext = [r for r in reg["public_records"] if r["canonical_source_id"].startswith("ext-arxiv-")]
        self.assertEqual(len(ext), 7)
        for rec in ext:
            self.assertTrue(rec["url"].startswith("https://arxiv.org/abs/"), msg=rec)
        for rec in reg["public_records"]:
            self.assertTrue((rec.get("url") or "").strip(), msg=rec["canonical_source_id"])

    def test_known_dates_not_unknown_precision(self):
        unknown_with_text = 0
        known = 0
        reg = load_repo_json("data", "research-provenance-registry.json")
        for rec in reg["records"]:
            if rec.get("publication_date") and rec.get("date_precision") != "unknown":
                known += 1
            if rec.get("publication_date") and rec.get("date_precision") == "unknown":
                unknown_with_text += 1
        self.assertGreater(known, 400)
        self.assertLess(unknown_with_text, 50)

    def test_schema_validates_generated_registry(self):
        import jsonschema
        schema = load_repo_json("schemas", "research-provenance-registry.schema.json")
        reg = load_repo_json("data", "research-provenance-registry.json")
        jsonschema.Draft202012Validator(schema).validate(reg)

    def test_d2_shortest_anchor_check(self):
        overlay = cx.load_overlay(str(ROOT))
        self.assertEqual(cx.d2_shortest_violations(overlay), [])

    def test_n_checks_pass_on_repo(self):
        results = vrp.run_n_checks(str(ROOT))
        failed = [r for r in results if not r["passed"]]
        self.assertEqual(failed, [], msg=json.dumps(failed, indent=2)[:2000])
        ids = {r["id"] for r in results if r["id"].startswith("N-")}
        for i in range(1, 24):
            self.assertTrue(any(r["id"] == f"N-{i}" or r["id"].startswith(f"N-{i}") for r in results), msg=f"missing N-{i} in {ids}")

    def test_wp0627_source_lineage_emitted(self):
        overlay = cx.load_overlay(str(ROOT))
        self.assertEqual(overlay["source_snapshot_commit"], "97b5f621017f8004f2a187a2a6c69b4b9cd0d898")
        self.assertNotIn("WP-0627", overlay.get("d8_kind_resolution") or {})
        self.assertIsNone(cx.kind_resolution_for("WP-0627", overlay))
        self.assertEqual(
            cx.lineage_for("WP-0627", overlay),
            {
                "source_kind": "secondary-web-summary",
                "origin_id": "url:https://aboutartex.ai/report/",
                "derived_from": ["unindexed-public-cases:artex-report-14-cases"],
            },
        )
        ri = load_repo_json(".github", "research-index", "research-index.json")
        paper = next(p for p in ri["papers"] if p["wp_id"] == "WP-0627")
        self.assertEqual(paper["canonical_source_id"], "WP-0627")
        self.assertEqual(paper["source_kind"], "secondary-web-summary")
        self.assertEqual(paper["origin_id"], "url:https://aboutartex.ai/report/")
        self.assertEqual(paper["derived_from"], ["unindexed-public-cases:artex-report-14-cases"])
        cw = next(c for c in ri["crosswalk"] if c["canonical_source_id"] == "WP-0627")
        self.assertEqual(cw["source_kind"], "secondary-web-summary")
        self.assertEqual(cw["origin_id"], paper["origin_id"])
        self.assertEqual(cw["derived_from"], paper["derived_from"])
        self.assertEqual(
            [p["wp_id"] for p in ri["papers"] if "origin_id" in p or "derived_from" in p],
            ["WP-0627"],
        )
        reg = load_repo_json("data", "research-provenance-registry.json")
        rec = next(r for r in reg["records"] if r["canonical_source_id"] == "WP-0627")
        pub = next(r for r in reg["public_records"] if r["canonical_source_id"] == "WP-0627")
        self.assertEqual(rec["source_kind"], "secondary-web-summary")
        self.assertEqual(rec["origin_id"], "url:https://aboutartex.ai/report/")
        self.assertEqual(rec["derived_from"], ["unindexed-public-cases:artex-report-14-cases"])
        self.assertEqual(pub["source_kind"], "secondary-web-summary")
        self.assertNotIn("origin_id", pub)
        self.assertNotIn("derived_from", pub)
        self.assertNotIn("origin_id", reg["public_counts"])
        self.assertNotIn("derived_from", reg["public_counts"])
        others = [
            r["canonical_source_id"]
            for r in reg["records"]
            if r["canonical_source_id"] != "WP-0627" and ("origin_id" in r or "derived_from" in r)
        ]
        self.assertEqual(others, [])
        n12 = next(r for r in vrp.run_n_checks(str(ROOT)) if r["id"] == "N-12")
        self.assertTrue(n12["passed"], msg=n12)


class MutationTests(unittest.TestCase):
    def setUp(self):
        self.ri = load_repo_json(".github", "research-index", "research-index.json")
        self.reg = load_repo_json("data", "research-provenance-registry.json")

    def _n_on_mutated_index(self, ri):
        real_load = vrp.load

        def fake_load(path):
            if path.endswith("research-index.json"):
                return ri
            return real_load(path)

        with mock.patch.object(vrp, "load", fake_load):
            return vrp.run_n_checks(str(ROOT), registry=self.reg)

    def test_mutation_da_duplicate_alias_fails_n2(self):
        ri = copy.deepcopy(self.ri)
        # Put WP-0010 on a second identity.
        for c in ri["crosswalk"]:
            if c["canonical_source_id"] == "src-reg-csa-aicm" or (
                "src-reg-csa-aicm" in c["aliases"] and c["canonical_source_id"] != "src-CSA-AICM11"
            ):
                c["aliases"].append("WP-0010")
                break
        else:
            # If src-reg-csa-aicm is only an alias, add WP-0010 to another src identity.
            for c in ri["crosswalk"]:
                if c["canonical_source_id"].startswith("src-") and c["canonical_source_id"] != cx.last_match_alias_map(ri["crosswalk"]).get("WP-0010"):
                    c["aliases"].append("WP-0010")
                    break
        results = self._n_on_mutated_index(ri)
        n2 = next(r for r in results if r["id"] == "N-2")
        self.assertFalse(n2["passed"], msg=n2)

    def test_mutation_db_shared_url_merge_fails_n3(self):
        ri = copy.deepcopy(self.ri)
        victim = "src-UNPROMPTED2-SEVERI-YANG"
        for c in ri["crosswalk"]:
            if c["canonical_source_id"] == victim:
                for code in (
                    "UNPROMPTED2-BARANOVSKYI",
                    "UNPROMPTED2-EVRON",
                ):
                    c["aliases"].append(code)
            if c["canonical_source_id"] == "src-UNPROMPTED2-BARANOVSKYI":
                c["aliases"] = [a for a in c["aliases"] if a != "UNPROMPTED2-BARANOVSKYI"]
        results = self._n_on_mutated_index(ri)
        n3 = next(r for r in results if r["id"] == "N-3")
        self.assertFalse(n3["passed"], msg=n3)

    def test_mutation_d7_public_record_fails_n11(self):
        reg = copy.deepcopy(self.reg)
        reg["public_records"].append(
            {
                "canonical_source_id": "src-2",
                "aliases": ["src-2"],
                "title": "should not be public",
                "publisher": "x",
                "publication_date": "",
                "date_precision": "unknown",
                "source_version": "",
                "url": "https://example.invalid",
                "provenance_class": "external-source",
                "sdp_provenance": "published_source",
                "source_kind": "paper",
                "access_depth": "inventory-only",
                "reviewed_on": "",
                "verified_on": "2026-12-23",
                "boundary_class": "public-open",
                "lifecycle_state": "active",
                "link_status": "unchecked",
            }
        )
        results = vrp.run_n_checks(str(ROOT), registry=reg)
        n11 = next(r for r in results if r["id"] == "N-11")
        self.assertFalse(n11["passed"], msg=n11)

    def test_mutation_fabricated_verified_on_fails_n16(self):
        reg = copy.deepcopy(self.reg)
        for rec in reg["records"]:
            if rec.get("access_depth") == "inventory-only" and not rec.get("verified_on"):
                rec["verified_on"] = "2026-12-23"
                break
        results = vrp.run_n_checks(str(ROOT), registry=reg)
        n16 = next(r for r in results if r["id"] == "N-16")
        self.assertFalse(n16["passed"], msg=n16)

    def test_mutation_duplicate_gap_alias_fails_n2(self):
        reg = copy.deepcopy(self.reg)
        gaps = [r for r in reg["records"] if r["canonical_source_id"].startswith("gap-")]
        if len(gaps) >= 2:
            gaps[0]["aliases"].append("gap-human-factors")
            gaps[1]["aliases"].append("gap-human-factors")
        results = vrp.run_n_checks(str(ROOT), registry=reg)
        n2 = next(r for r in results if r["id"] == "N-2")
        self.assertFalse(n2["passed"], msg=n2)

    def test_mutation_empty_public_url_fails(self):
        reg = copy.deepcopy(self.reg)
        reg["public_records"][0]["url"] = ""
        results = vrp.run_n_checks(str(ROOT), registry=reg)
        urlc = next(r for r in results if r["id"] == "URL")
        self.assertFalse(urlc["passed"], msg=urlc)

    def test_mutation_bad_lifecycle_fails_schema(self):
        reg = copy.deepcopy(self.reg)
        reg["records"][0]["lifecycle_state"] = "current"
        results = vrp.run_n_checks(str(ROOT), registry=reg)
        schema = next(r for r in results if r["id"] == "SCHEMA")
        self.assertFalse(schema["passed"], msg=schema)

    def test_mutation_n8_does_not_trust_stored_sdp(self):
        reg = copy.deepcopy(self.reg)
        for rec in reg["records"]:
            if rec.get("provenance_class") == "external-source":
                rec["sdp_provenance"] = "site_defined"
                break
        results = vrp.run_n_checks(str(ROOT), registry=reg)
        n8 = next(r for r in results if r["id"] == "N-8")
        self.assertFalse(n8["passed"], msg=n8)

    def test_mutation_n19_requires_watchlist_on_synthesized(self):
        reg = copy.deepcopy(self.reg)
        for rec in reg["records"]:
            if rec.get("sdp_provenance") == "site_synthesized":
                rec["watchlist"] = False
                break
        results = vrp.run_n_checks(str(ROOT), registry=reg)
        n19 = next(r for r in results if r["id"] == "N-19")
        self.assertFalse(n19["passed"], msg=n19)

    def test_mutation_hold_lifted_fails_g10(self):
        reg = copy.deepcopy(self.reg)
        reg["publication_hold"] = True
        results = vrp.run_n_checks(str(ROOT), registry=reg)
        g10 = next(r for r in results if r["id"] == "G10")
        self.assertFalse(g10["passed"], msg=g10)

    def test_mutation_invalid_gate_g10_status_fails_g10(self):
        reg = copy.deepcopy(self.reg)
        reg["gate_g10_status"] = "held-local-staging-only"
        results = vrp.run_n_checks(str(ROOT), registry=reg)
        g10 = next(r for r in results if r["id"] == "G10")
        self.assertFalse(g10["passed"], msg=g10)

    def test_mutation_internal_index_hold_weakened_fails_g10(self):
        ri = copy.deepcopy(self.ri)
        ri["header"]["publication_hold"] = False
        results = self._n_on_mutated_index(ri)
        g10 = next(r for r in results if r["id"] == "G10")
        self.assertFalse(g10["passed"], msg=g10)

    def test_mutation_n12_fails_when_secondary_web_summary_omits_lineage(self):
        for drop in ("origin_id", "derived_from"):
            with self.subTest(drop=drop):
                reg = copy.deepcopy(self.reg)
                hit = False
                for rec in reg["records"]:
                    if rec.get("source_kind") == "secondary-web-summary":
                        rec.pop(drop, None)
                        hit = True
                        break
                self.assertTrue(hit, msg="no secondary-web-summary record to mutate")
                results = vrp.run_n_checks(str(ROOT), registry=reg)
                n12 = next(r for r in results if r["id"] == "N-12")
                self.assertFalse(n12["passed"], msg=n12)


class ForbiddenPathTests(unittest.TestCase):
    def test_no_cursor_or_opt_paths_in_added_tree(self):
        roots = [
            ROOT / "build" / "research_crosswalk.py",
            ROOT / "build" / "build_research_index.py",
            ROOT / "build" / "build_research_provenance_registry.py",
            ROOT / "build" / "generate_whitepaper_inventory.py",
            ROOT / "build" / "inventory_inputs.py",
            ROOT / "build" / "validate_research_index.py",
            ROOT / "build" / "validate_research_provenance.py",
            ROOT / "build" / "test_research_provenance.py",
            ROOT / "build" / "inventory_transitions.py",
            ROOT / "build" / "check_g10_served.py",
            ROOT / "build" / "check_deployment.py",
            ROOT / "build" / "check_inventory_drift.py",
            ROOT / "build" / "RESEARCH-PROVENANCE.md",
            ROOT / ".github" / "research-index" / "README.md",
            ROOT / ".github" / "workflows" / "verify.yml",
            ROOT / "data" / "research-provenance-overlay.json",
            ROOT / "data" / "research-provenance-schedule.json",
            ROOT / ".github" / "research" / "03-gap-mapping.md",
        ]
        for path in roots:
            text = path.read_text(encoding="utf-8")
            banned_cursor = "/" + "cursor" + "/"
            banned_opt = "/" + "opt" + "/"
            self.assertNotIn(banned_cursor, text, msg=str(path))
            self.assertNotIn(banned_opt, text, msg=str(path))
            self.assertNotIn("\u2014", text, msg=str(path))
            self.assertNotIn("\u2013", text, msg=str(path))

    def test_provenance_checks_run_in_verify_data_shard(self):
        import check_s72_tool_changelogs as s72  # noqa: E402
        text = (ROOT / ".github" / "workflows" / "verify.yml").read_text(
            encoding="utf-8"
        )
        data = s72.github_job_bodies(text)["verify-data"]
        self.assertIn("Research provenance registry (S24 / S44)", data)
        self.assertIn("python3 build/test_research_provenance.py", data)
        self.assertIn("python3 build/validate_research_index.py", data)
        self.assertIn("python3 build/validate_research_provenance.py", data)


if __name__ == "__main__":
    unittest.main()
