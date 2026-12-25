#!/usr/bin/env python3
"""Unit tests for S59 Phase 1 corpus completeness (Section 3.6)."""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import generate_assessment_completeness as gen  # noqa: E402

HELD = "working_" + "internal_gap_status"
EMPTY_MANIFEST_SHA256 = (
    "4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945"
)
PINNED_MONITOR = "0cdb1053f3cb9666968e952b671a828015bbd2da"
PINNED_WHITEPAPERS_SHA256 = (
    "e389562536a494958962a1c976f24a0224c24183736c921c8aa30f1d08083619"
)
PINNED_SITE_INVENTORY_SHA256 = (
    "af3fb8051a41b3886588ad6da73b1b782a498baaf6ce07dd11d725e938a60f70"
)


def run_git(cwd: Path, args: list[str], env: dict | None = None) -> str:
    merged = os.environ.copy()
    if env:
        merged.update(env)
    result = subprocess.run(
        ["git", *args],
        cwd=str(cwd),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env=merged,
        check=True,
    )
    return result.stdout.decode("utf-8")


def init_git(path: Path, date: str = "2026-12-24T05:19:04+00:00") -> None:
    run_git(path, ["init", "-b", "master"])
    run_git(path, ["config", "user.email", "s59-test@invalid"])
    run_git(path, ["config", "user.name", "S59 Test"])
    run_git(path, ["config", "commit.gpgsign", "false"])
    env = {
        "GIT_AUTHOR_DATE": date,
        "GIT_COMMITTER_DATE": date,
    }
    run_git(path, ["add", "-A"], env=env)
    status = run_git(path, ["status", "--porcelain"])
    if status.strip():
        run_git(path, ["commit", "-m", "test fixture"], env=env)
    else:
        run_git(
            path,
            ["commit", "--allow-empty", "-m", "empty fixture"],
            env=env,
        )


def paper_row(
    wp_id: str,
    *,
    decision: str = "include",
    state: str = "open",
    extracted: bool = False,
) -> dict:
    row = {
        "wp_id": wp_id,
        "issue_number": int(wp_id.split("-")[1]),
        "state": state,
        "title": wp_id,
        "source_org": "Test",
        "url": f"https://example.invalid/{wp_id}",
        "decision": decision,
        "axioms": ["A principle"] if extracted else [],
        "invariants": [],
        "principles": [],
    }
    return row


def assessment_record(
    wp_id: str,
    *,
    mode: str = "metadata_only_pending",
    validation_status: str = "not_validated",
    ev_basis=None,
) -> dict:
    return {
        "schema_version": "s59-assessment/2.0.0",
        "record_type": "paper_assessment",
        "wp_id": wp_id,
        "assessment_mode": mode,
        "validation_status": validation_status,
        "ev_basis": ev_basis,
    }


def write_json(path: Path, obj: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, indent=2) + "\n", encoding="utf-8")


def make_monitor(
    tmp: Path,
    papers: list[dict],
    assessments: dict[str, dict] | None = None,
    *,
    updated: str = "2026-12-23",
    date: str = "2026-12-24T05:19:04+00:00",
    extra_files: dict[str, str] | None = None,
) -> tuple[Path, str]:
    mon = tmp / "monitor"
    mon.mkdir(parents=True)
    write_json(
        mon / "data" / "whitepapers.json",
        {"version": 1, "updated": updated, "papers": papers},
    )
    if assessments is not None:
        (mon / "data" / "assessments").mkdir(parents=True, exist_ok=True)
        if not assessments:
            (mon / "data" / "assessments" / ".gitkeep").write_text("", encoding="utf-8")
        for wp_id, record in assessments.items():
            write_json(mon / "data" / "assessments" / f"{wp_id}.json", record)
    if extra_files:
        for rel, text in extra_files.items():
            path = mon / rel
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding="utf-8")
    init_git(mon, date=date)
    sha = run_git(mon, ["rev-parse", "HEAD"]).strip()
    return mon, sha


def make_site(
    tmp: Path,
    papers: list[dict],
    *,
    cited: list[str] | None = None,
    secondary: list[str] | None = None,
    completeness: dict | None = None,
) -> Path:
    site = tmp / "site"
    site.mkdir(parents=True)
    cited_set = set(cited or [])
    slim_papers = []
    for row in papers:
        if row.get("decision") != "include" or row.get("state", "open") != "open":
            continue
        item = {
            "i": row["wp_id"],
            "x": "extracted" if row.get("axioms") else "metadata",
            "k": "org",
        }
        if row["wp_id"] in cited_set:
            item["c"] = "src-test"
            item["cs"] = [{"c": "src-test"}]
        slim_papers.append(item)
    write_json(
        site / "data" / "whitepaper-inventory.slim.json",
        {"version": 1, "updated": "2026-12-23", "papers": slim_papers},
    )
    lineage = {
        wp_id: {"source_kind": "secondary-web-summary"}
        for wp_id in (secondary or [])
    }
    write_json(
        site / "data" / "research-provenance-overlay.json",
        {"schema_version": "research-provenance-overlay/1.0", "source_lineage": lineage},
    )
    if completeness is not None:
        write_json(site / "data" / "assessment-completeness.json", completeness)
    return site


def generate(site: Path, monitor: Path, commit: str, output: Path | None = None) -> dict:
    args = [
        "--root",
        str(site),
        "--monitor-checkout",
        str(monitor),
        "--monitor-commit",
        commit,
    ]
    if output is not None:
        args.extend(["--output", str(output)])
    code = gen.main(args)
    if code != 0:
        raise AssertionError("generator exited non-zero")
    path = output if output is not None else site / gen.OUTPUT_REL
    return json.loads(path.read_text(encoding="utf-8"))


def check(site: Path, monitor: Path, output: Path | None = None) -> tuple[int, str]:
    args = [
        "--root",
        str(site),
        "--check",
        "--monitor-checkout",
        str(monitor),
    ]
    if output is not None:
        args.extend(["--output", str(output)])
    buf = subprocess.run(
        [sys.executable, str(HERE / "generate_assessment_completeness.py"), *args],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    return buf.returncode, buf.stdout + buf.stderr


class TestReadAndExtractionPartitions(unittest.TestCase):
    def test_absent_assessments_all_pending(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-absent-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [
            paper_row("WP-0001", extracted=True),
            paper_row("WP-0002", extracted=False),
            paper_row("WP-0003", decision="delete_candidate", state="closed"),
        ]
        monitor, sha = make_monitor(tmp, papers, assessments=None)
        site = make_site(tmp, papers, cited=["WP-0001"])
        row = generate(site, monitor, sha)
        self.assertEqual(row["total_included"], 2)
        self.assertEqual(row["extracted"], 1)
        self.assertEqual(row["metadata_only"], 1)
        self.assertEqual(row["pending"], 2)
        self.assertEqual(row["pending_without_record"], 2)
        self.assertEqual(row["full_read"], 0)
        self.assertEqual(row["limited_read"], 0)
        self.assertEqual(row["backfilled"], 0)
        self.assertEqual(row["unverifiable"], 0)
        self.assertEqual(row["assessment_record_count"], 0)
        self.assertEqual(row["excluded_not_included"], 1)
        self.assertEqual(row["cited_papers"], 1)
        self.assertEqual(row["completeness_state"], "not_started")
        self.assertNotEqual(row["completeness_state"], "complete")
        self.assertEqual(row["assessments_manifest_sha256"], EMPTY_MANIFEST_SHA256)
        self.assertEqual(row["pending_without_record"], row["total_included"])
        self.assertEqual(
            row["total_included"],
            row["full_read"]
            + row["limited_read"]
            + row["backfilled"]
            + row["pending"]
            + row["unverifiable"],
        )
        self.assertEqual(
            row["total_included"], row["extracted"] + row["metadata_only"]
        )

    def test_empty_assessments_dir_all_pending(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-empty-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [paper_row("WP-0001"), paper_row("WP-0002")]
        monitor, sha = make_monitor(tmp, papers, assessments={})
        site = make_site(tmp, papers)
        row = generate(site, monitor, sha)
        self.assertEqual(row["pending_without_record"], 2)
        self.assertEqual(row["pending"], 2)
        self.assertEqual(row["assessment_record_count"], 0)
        self.assertEqual(row["completeness_state"], "not_started")
        self.assertEqual(row["assessments_manifest_sha256"], EMPTY_MANIFEST_SHA256)

    def test_read_classes_and_extraction_partition(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-parts-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [
            paper_row("WP-0001", extracted=True),
            paper_row("WP-0002", extracted=True),
            paper_row("WP-0003", extracted=False),
            paper_row("WP-0004", extracted=False),
            paper_row("WP-0005", extracted=False),
            paper_row("WP-0099", decision="duplicate", state="closed"),
        ]
        assessments = {
            "WP-0001": assessment_record(
                "WP-0001",
                mode="full_fresh_read",
                validation_status="pass",
                ev_basis="full-text-reviewed",
            ),
            "WP-0002": assessment_record(
                "WP-0002",
                mode="backfill_from_extraction",
                validation_status="not_validated",
                ev_basis="passage-reviewed",
            ),
            "WP-0003": assessment_record(
                "WP-0003",
                mode="limited_read",
                validation_status="pass",
                ev_basis="abstract-only",
            ),
            "WP-0004": assessment_record(
                "WP-0004",
                mode="full_fresh_read",
                validation_status="unverifiable",
                ev_basis="not-opened",
            ),
        }
        monitor, sha = make_monitor(tmp, papers, assessments)
        site = make_site(tmp, papers, cited=["WP-0001"], secondary=["WP-0003"])
        row = generate(site, monitor, sha)
        self.assertEqual(row["total_included"], 5)
        self.assertEqual(row["full_read"], 1)
        self.assertEqual(row["backfilled"], 1)
        self.assertEqual(row["limited_read"], 1)
        self.assertEqual(row["unverifiable"], 1)
        self.assertEqual(row["pending"], 1)
        self.assertEqual(row["pending_without_record"], 1)
        self.assertEqual(row["extracted"], 2)
        self.assertEqual(row["metadata_only"], 3)
        self.assertEqual(row["secondary_summary_overlap"], 1)
        self.assertEqual(row["excluded_not_included"], 1)
        self.assertEqual(row["completeness_state"], "partial")
        self.assertEqual(
            row["total_included"],
            row["full_read"]
            + row["limited_read"]
            + row["backfilled"]
            + row["pending"]
            + row["unverifiable"],
        )
        self.assertEqual(
            row["total_included"], row["extracted"] + row["metadata_only"]
        )

    def test_complete_only_when_pending_backfill_unverifiable_zero(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-complete-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [paper_row("WP-0001", extracted=True)]
        assessments = {
            "WP-0001": assessment_record(
                "WP-0001",
                mode="full_fresh_read",
                validation_status="pass",
                ev_basis="full-text-reviewed",
            )
        }
        monitor, sha = make_monitor(tmp, papers, assessments)
        site = make_site(tmp, papers)
        row = generate(site, monitor, sha)
        self.assertEqual(row["completeness_state"], "complete")
        self.assertEqual(row["pending"], 0)
        self.assertEqual(row["backfilled"], 0)
        self.assertEqual(row["unverifiable"], 0)


class TestManifestDeterminism(unittest.TestCase):
    def test_manifest_hash_independent_of_write_order(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-manifest-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [paper_row("WP-0002"), paper_row("WP-0001")]
        a = {
            "WP-0002": assessment_record("WP-0002"),
            "WP-0001": assessment_record("WP-0001"),
        }
        b = {
            "WP-0001": assessment_record("WP-0001"),
            "WP-0002": assessment_record("WP-0002"),
        }
        mon_a, sha_a = make_monitor(tmp / "a", papers, a)
        mon_b, sha_b = make_monitor(tmp / "b", papers, b)
        site_a = make_site(tmp / "sa", papers)
        site_b = make_site(tmp / "sb", papers)
        row_a = generate(site_a, mon_a, sha_a)
        row_b = generate(site_b, mon_b, sha_b)
        self.assertEqual(
            row_a["assessments_manifest_sha256"],
            row_b["assessments_manifest_sha256"],
        )
        self.assertNotEqual(row_a["assessments_manifest_sha256"], EMPTY_MANIFEST_SHA256)

    def test_empty_manifest_is_canonical_empty_array_hash(self):
        self.assertEqual(
            gen.assessments_manifest_sha256([]), EMPTY_MANIFEST_SHA256
        )
        self.assertEqual(
            gen.sha256_hex(gen.canonical_json_bytes([])), EMPTY_MANIFEST_SHA256
        )

    def test_double_generation_byte_identical(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-twice-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [paper_row("WP-0001", extracted=True)]
        monitor, sha = make_monitor(tmp, papers, assessments=None)
        site = make_site(tmp, papers, cited=["WP-0001"])
        first = generate(site, monitor, sha)
        text1 = (site / gen.OUTPUT_REL).read_bytes()
        second = generate(site, monitor, sha)
        text2 = (site / gen.OUTPUT_REL).read_bytes()
        self.assertEqual(text1, text2)
        self.assertEqual(first, second)


class TestFailures(unittest.TestCase):
    def test_missing_cited_wp_id_fails(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-cited-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [paper_row("WP-0001")]
        monitor, sha = make_monitor(tmp, papers)
        site = make_site(tmp, papers, cited=["WP-0001"])
        slim = json.loads(
            (site / "data" / "whitepaper-inventory.slim.json").read_text()
        )
        slim["papers"].append({"i": "WP-9999", "c": "src-missing", "x": "metadata"})
        write_json(site / "data" / "whitepaper-inventory.slim.json", slim)
        code = gen.main(
            [
                "--root",
                str(site),
                "--monitor-checkout",
                str(monitor),
                "--monitor-commit",
                sha,
            ]
        )
        self.assertEqual(code, 1)

    def test_held_name_in_assessment_file_rejected(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-g10-rec-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [paper_row("WP-0001")]
        record = assessment_record("WP-0001")
        record["note"] = HELD
        monitor, sha = make_monitor(tmp, papers, {"WP-0001": record})
        site = make_site(tmp, papers)
        code = gen.main(
            [
                "--root",
                str(site),
                "--monitor-checkout",
                str(monitor),
                "--monitor-commit",
                sha,
            ]
        )
        self.assertEqual(code, 1)

    def test_held_name_rejected_in_whitepapers(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-g10-wp-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [paper_row("WP-0001")]
        papers[0]["summary"] = HELD
        monitor, sha = make_monitor(tmp, papers)
        site = make_site(tmp, papers)
        code = gen.main(
            [
                "--root",
                str(site),
                "--monitor-checkout",
                str(monitor),
                "--monitor-commit",
                sha,
            ]
        )
        self.assertEqual(code, 1)

    def test_orphan_assessment_fails(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-orphan-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [paper_row("WP-0001")]
        assessments = {
            "WP-0001": assessment_record("WP-0001"),
            "WP-0002": assessment_record("WP-0002"),
        }
        monitor, sha = make_monitor(tmp, papers, assessments)
        site = make_site(tmp, papers)
        code = gen.main(
            [
                "--root",
                str(site),
                "--monitor-checkout",
                str(monitor),
                "--monitor-commit",
                sha,
            ]
        )
        self.assertEqual(code, 1)


class TestCheckMode(unittest.TestCase):
    def test_check_passes_on_byte_identical_master_commit(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-check-ok-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [paper_row("WP-0001")]
        monitor, sha = make_monitor(tmp, papers)
        site = make_site(tmp, papers)
        generate(site, monitor, sha)
        code, out = check(site, monitor)
        self.assertEqual(code, 0, out)

    def test_check_fails_on_altered_byte(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-check-drift-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [paper_row("WP-0001")]
        monitor, sha = make_monitor(tmp, papers)
        site = make_site(tmp, papers)
        generate(site, monitor, sha)
        path = site / gen.OUTPUT_REL
        text = path.read_text(encoding="utf-8")
        path.write_text(text.replace('"pending": 1', '"pending": 0'), encoding="utf-8")
        code, out = check(site, monitor)
        self.assertEqual(code, 1, out)
        self.assertIn("out of date", out)

    def test_check_fails_closed_when_commit_not_on_master(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-check-master-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [paper_row("WP-0001")]
        monitor, sha = make_monitor(tmp, papers)
        run_git(monitor, ["checkout", "-b", "topic"])
        (monitor / "data" / "note.txt").write_text("side", encoding="utf-8")
        env = {
            "GIT_AUTHOR_DATE": "2026-12-24T06:00:00+00:00",
            "GIT_COMMITTER_DATE": "2026-12-24T06:00:00+00:00",
        }
        run_git(monitor, ["add", "-A"], env=env)
        run_git(monitor, ["commit", "-m", "side branch"], env=env)
        side = run_git(monitor, ["rev-parse", "HEAD"]).strip()
        run_git(monitor, ["checkout", "master"])
        site = make_site(tmp, papers)
        payload = generate(site, monitor, sha)
        payload["monitor_commit"] = side
        write_json(site / gen.OUTPUT_REL, payload)
        code, out = check(site, monitor)
        self.assertEqual(code, 1, out)
        self.assertIn("not reachable on monitor master", out)


class TestComputedOn(unittest.TestCase):
    def test_computed_on_is_commit_utc_date_not_wall_clock(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-date-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [paper_row("WP-0001")]
        # 2020-01-15 16:00-08:00 is 2020-01-16 00:00 UTC.
        monitor, sha = make_monitor(
            tmp,
            papers,
            date="2020-01-15T16:00:00-08:00",
            updated="2020-01-14",
        )
        site = make_site(tmp, papers)
        row = generate(site, monitor, sha)
        self.assertEqual(row["computed_on"], "2020-01-16")
        self.assertEqual(row["corpus_cutoff"], "2020-01-14")
        today = datetime.now(timezone.utc).date().isoformat()
        self.assertNotEqual(row["computed_on"], today)
        text1 = (site / gen.OUTPUT_REL).read_bytes()
        row2 = generate(site, monitor, sha)
        text2 = (site / gen.OUTPUT_REL).read_bytes()
        self.assertEqual(text1, text2)
        self.assertEqual(row2["computed_on"], "2020-01-16")


class TestLivePin(unittest.TestCase):
    def test_committed_file_matches_pinned_monitor_master(self):
        committed = json.loads(
            (REPO / gen.OUTPUT_REL).read_text(encoding="utf-8")
        )
        self.assertEqual(committed["monitor_commit"], PINNED_MONITOR)
        self.assertEqual(
            committed["monitor_whitepapers_sha256"], PINNED_WHITEPAPERS_SHA256
        )
        self.assertEqual(
            committed["assessments_manifest_sha256"], EMPTY_MANIFEST_SHA256
        )
        self.assertEqual(
            committed["site_inventory_sha256"], PINNED_SITE_INVENTORY_SHA256
        )
        self.assertEqual(committed["computed_on"], "2026-12-24")
        self.assertEqual(committed["corpus_cutoff"], "2026-12-23")
        self.assertEqual(committed["completeness_state"], "not_started")
        self.assertEqual(committed["total_included"], 552)
        self.assertEqual(committed["cited_papers"], 70)
        self.assertEqual(committed["extracted"], 202)
        self.assertEqual(committed["metadata_only"], 350)
        self.assertEqual(committed["full_read"], 0)
        self.assertEqual(committed["limited_read"], 0)
        self.assertEqual(committed["backfilled"], 0)
        self.assertEqual(committed["pending"], 552)
        self.assertEqual(committed["unverifiable"], 0)
        self.assertEqual(committed["pending_without_record"], 552)
        self.assertEqual(committed["secondary_summary_overlap"], 1)
        self.assertEqual(committed["assessment_record_count"], 0)
        self.assertEqual(committed["excluded_not_included"], 82)
        self.assertEqual(committed["generator_version"], "s59-completeness/1.0.0")
        self.assertEqual(committed["schema_version"], "s59-assessment/2.0.0")
        self.assertEqual(committed["record_type"], "public_corpus_completeness")
        self.assertEqual(
            committed["pending_without_record"], committed["total_included"]
        )
        self.assertNotEqual(committed["completeness_state"], "complete")
        self.assertEqual(gen.completeness_problems(committed), [])
        self.assertFalse(gen.contains_held_name(json.dumps(committed).encode()))


class TestHygiene(unittest.TestCase):
    def test_generator_and_tests_split_held_name(self):
        needle = "working_" + "internal_gap_status"
        for rel in (
            "build/generate_assessment_completeness.py",
            "build/test_assessment_completeness.py",
        ):
            text = (REPO / rel).read_text(encoding="utf-8")
            self.assertNotIn(needle, text)

    def test_no_em_or_en_dashes_in_new_files(self):
        em_dash = bytes([0xE2, 0x80, 0x94])
        en_dash = bytes([0xE2, 0x80, 0x93])
        for rel in (
            "build/generate_assessment_completeness.py",
            "build/test_assessment_completeness.py",
        ):
            data = (REPO / rel).read_bytes()
            self.assertNotIn(em_dash, data)
            self.assertNotIn(en_dash, data)


if __name__ == "__main__":
    unittest.main()
