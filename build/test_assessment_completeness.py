#!/usr/bin/env python3
"""Unit tests for S59 Phase 1 corpus completeness (Section 3.6)."""
from __future__ import annotations

import copy
import inspect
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
import s59_regression_fixtures as shared

HELD = "working_" + "internal_gap_status"
EMPTY_MANIFEST_SHA256 = (
    "4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945"
)
VERIFY_YML = REPO / ".github" / "workflows" / "verify.yml"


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


_UNSET = object()
HEX64 = "ab" * 32
ASSESS_REL = "data/assessments/WP-0001.json"


def full_gap_screen(*, method: str = "full_read") -> list[dict]:
    return [
        {
            "gap_index_key": key,
            "outcome": "no_coverage",
            "method": method,
            "locator": None,
        }
        for key in gen.GAP_INDEX_KEYS
    ]


def thin_assessment_record(
    wp_id: str,
    *,
    mode: str = "full_fresh_read",
    validation_status: str = "pass",
    ev_basis="full-text-reviewed",
) -> dict:
    return {
        "schema_version": "s59-assessment/2.0.0",
        "record_type": "paper_assessment",
        "wp_id": wp_id,
        "assessment_mode": mode,
        "validation_status": validation_status,
        "ev_basis": ev_basis,
    }


def assessment_record(
    wp_id: str,
    *,
    mode: str = "metadata_only_pending",
    validation_status: str = "not_validated",
    ev_basis=_UNSET,
    **overrides,
) -> dict:
    assessor = {
        "type": "model",
        "name": "EXAMPLE-ASSESSOR",
        "version": "1.0.0",
    }
    validator = {
        "type": "human",
        "name": "EXAMPLE-VALIDATOR",
        "version": None,
    }
    record = {
        "schema_version": "s59-assessment/2.0.0",
        "record_type": "paper_assessment",
        "wp_id": wp_id,
        "assessment_mode": mode,
        "assessment_basis": "metadata",
        "read_surface": "inventory_row",
        "ev_basis": None,
        "source_kind": "paper",
        "origin_id": None,
        "derived_from": None,
        "ev": None,
        "srf_layers": None,
        "gap_areas": None,
        "gap_index_addressed": None,
        "gap_screen": None,
        "recorded_by": {
            "type": "model",
            "name": "EXAMPLE-RECORDER",
            "version": "illustrative-1",
        },
        "assessor": None,
        "validator": None,
        "recorded_on": "2026-12-24",
        "assessed_on": None,
        "prompt_version": None,
        "source_url": f"https://example.invalid/{wp_id}",
        "source_http_status": None,
        "fetch_outcome": None,
        "source_digest": None,
        "digest_kind": None,
        "source_version": None,
        "extraction_digest": None,
        "validation_status": validation_status,
        "last_validated_at": None,
        "revalidation_required": False,
        "trigger_reason": None,
    }
    if mode == "backfill_from_extraction":
        record.update(
            assessment_basis="extracted",
            read_surface="existing_extraction",
            ev_basis="passage-reviewed",
            extraction_digest=HEX64,
        )
    elif mode == "full_fresh_read":
        record.update(
            assessment_basis="extracted",
            read_surface="full_document",
            ev_basis="full-text-reviewed",
            assessor=assessor,
            assessed_on="2026-12-24",
            prompt_version={"semver": "2.3.0", "sha256": HEX64},
            gap_areas=[],
            gap_index_addressed=[],
            srf_layers=[],
            source_digest=HEX64,
            digest_kind="raw_bytes",
            gap_screen=full_gap_screen(method="full_read"),
        )
    elif mode == "limited_read":
        record.update(
            assessor=assessor,
            assessed_on="2026-12-24",
            prompt_version={"semver": "2.3.0", "sha256": HEX64},
            ev_basis="abstract-only",
            gap_screen=[
                {
                    "gap_index_key": "adversarial-ml",
                    "outcome": "inconclusive",
                    "method": "abstract_only",
                    "locator": None,
                }
            ],
        )
    elif mode == "triggered_revalidation":
        record.update(
            assessor=assessor,
            assessed_on="2026-12-24",
            prompt_version={"semver": "2.3.0", "sha256": HEX64},
            trigger_reason="scheduled_sample",
            ev_basis="passage-reviewed",
            gap_screen=[
                {
                    "gap_index_key": "adversarial-ml",
                    "outcome": "inconclusive",
                    "method": "extraction_only",
                    "locator": None,
                }
            ],
        )
    if ev_basis is not _UNSET:
        record["ev_basis"] = ev_basis
    if validation_status in gen.VALIDATED_STATUSES:
        record["validator"] = validator
        record["last_validated_at"] = "2026-12-24T12:00:00Z"
    record.update(overrides)
    return record


def expect_rejected(test: unittest.TestCase, record: dict, wp_id: str = "WP-0001"):
    try:
        gen.validate_assessment_record(record, wp_id, ASSESS_REL)
    except TypeError:
        test.fail(
            "non-string enum value raised TypeError instead of CompletenessError"
        )
    except gen.CompletenessError as exc:
        test.assertIsInstance(exc, ValueError)
        return exc
    test.fail("expected CompletenessError")
    return None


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


def assert_completeness_invariants(
    test: unittest.TestCase, payload: dict, root: Path
) -> None:
    """Agree with current inputs. Do not pin monitor hashes, dates, or counts."""
    test.assertEqual(payload["schema_version"], gen.SCHEMA_VERSION)
    test.assertEqual(payload["record_type"], gen.RECORD_TYPE)
    test.assertEqual(payload["generator_version"], gen.GENERATOR_VERSION)
    test.assertTrue(gen.COMMIT_RE.fullmatch(payload["monitor_commit"]))
    test.assertTrue(gen.SHA256_RE.fullmatch(payload["monitor_whitepapers_sha256"]))
    test.assertTrue(gen.SHA256_RE.fullmatch(payload["assessments_manifest_sha256"]))
    test.assertTrue(gen.SHA256_RE.fullmatch(payload["site_inventory_sha256"]))
    test.assertTrue(gen.DATE_RE.fullmatch(payload["computed_on"]))
    test.assertTrue(gen.DATE_RE.fullmatch(payload["corpus_cutoff"]))
    test.assertEqual(payload["assessment_record_count"], 0)
    test.assertEqual(payload["assessments_manifest_sha256"], EMPTY_MANIFEST_SHA256)
    test.assertEqual(payload["completeness_state"], "not_started")
    test.assertNotEqual(payload["completeness_state"], "complete")
    test.assertEqual(payload["full_read"], 0)
    test.assertEqual(payload["limited_read"], 0)
    test.assertEqual(payload["backfilled"], 0)
    test.assertEqual(payload["unverifiable"], 0)
    test.assertEqual(payload["pending"], payload["total_included"])
    test.assertEqual(payload["pending_without_record"], payload["total_included"])
    test.assertGreaterEqual(payload["total_included"], payload["cited_papers"])
    test.assertGreaterEqual(payload["cited_papers"], 0)
    test.assertGreaterEqual(payload["extracted"], 0)
    test.assertGreaterEqual(payload["metadata_only"], 0)
    test.assertGreaterEqual(payload["excluded_not_included"], 0)
    test.assertGreaterEqual(payload["secondary_summary_overlap"], 0)
    test.assertEqual(
        payload["total_included"],
        payload["full_read"]
        + payload["limited_read"]
        + payload["backfilled"]
        + payload["pending"]
        + payload["unverifiable"],
    )
    test.assertEqual(
        payload["total_included"], payload["extracted"] + payload["metadata_only"]
    )
    test.assertEqual(gen.completeness_problems(payload), [])
    test.assertFalse(gen.contains_held_name(json.dumps(payload).encode()))

    slim_path = root / gen.SLIM_REL
    slim_raw = slim_path.read_bytes()
    test.assertEqual(payload["site_inventory_sha256"], gen.sha256_hex(slim_raw))
    slim = json.loads(slim_raw.decode("utf-8"))
    cited = gen.cited_wp_ids(slim)
    test.assertEqual(payload["cited_papers"], len(cited))
    slim_ids = {
        str(row.get("i") or "")
        for row in slim["papers"]
        if isinstance(row, dict)
    }
    secondary = gen.secondary_ids_from_overlay(root)
    test.assertEqual(
        payload["secondary_summary_overlap"],
        len(set(secondary) & slim_ids),
    )


def workflow_step_text(text: str, name: str) -> str:
    marker = f"- name: {name}"
    start = text.find(marker)
    if start < 0:
        raise AssertionError(f"missing workflow step {name}")
    line_start = text.rfind("\n", 0, start) + 1
    indent = start - line_start
    nxt = text.find("\n" + (" " * indent) + "- ", start + len(marker))
    return text[line_start : nxt if nxt >= 0 else None]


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
                mode="limited_read",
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

    def test_shared_raw_and_semantic_cases(self):
        for name, raw in shared.raw_cases().items():
            with self.subTest(raw=name), tempfile.TemporaryDirectory() as tmp:
                papers = [paper_row("WP-0616")]
                monitor, sha = make_monitor(Path(tmp), papers, extra_files={
                    "data/assessments/WP-0616.json": raw
                })
                if name == "clean":
                    records, _ = gen.load_assessments(monitor, sha)
                    self.assertIn("WP-0616", records)
                else:
                    with self.assertRaises(gen.CompletenessError):
                        gen.load_assessments(monitor, sha)
        for name, record in shared.semantic_cases().items():
            with self.subTest(record=name):
                if name == "clean":
                    gen.validate_assessment_record(record, "WP-0616", ASSESS_REL)
                else:
                    with self.assertRaises(gen.CompletenessError):
                        gen.validate_assessment_record(record, "WP-0616", ASSESS_REL)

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

    def test_empty_object_record_rejected(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-empty-obj-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [paper_row("WP-0001"), paper_row("WP-0002")]
        assessments = {"WP-0001": {}, "WP-0002": {}}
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

    def test_bare_full_text_claim_rejected(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-bare-ev-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [paper_row("WP-0001")]
        assessments = {"WP-0001": {"ev_basis": "full-text-reviewed"}}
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

    def test_nested_or_uppercase_record_file_rejected(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-nested-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [paper_row("WP-0001")]
        record_text = json.dumps(assessment_record("WP-0001")) + "\n"

        nested_mon, nested_sha = make_monitor(
            tmp / "nested",
            papers,
            extra_files={"data/assessments/extra/WP-0001.json": record_text},
        )
        nested_site = make_site(tmp / "nested-site", papers)
        nested_code = gen.main(
            [
                "--root",
                str(nested_site),
                "--monitor-checkout",
                str(nested_mon),
                "--monitor-commit",
                nested_sha,
            ]
        )
        self.assertEqual(nested_code, 1)

        upper_mon, upper_sha = make_monitor(
            tmp / "upper",
            papers,
            extra_files={"data/assessments/WP-0001.JSON": record_text},
        )
        upper_site = make_site(tmp / "upper-site", papers)
        upper_code = gen.main(
            [
                "--root",
                str(upper_site),
                "--monitor-checkout",
                str(upper_mon),
                "--monitor-commit",
                upper_sha,
            ]
        )
        self.assertEqual(upper_code, 1)

    def test_ls_tree_failure_raises(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-lstree-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        not_repo = tmp / "not-a-repo"
        not_repo.mkdir()
        with self.assertRaises(gen.CompletenessError) as ctx:
            gen.list_assessment_paths(not_repo, "0" * 40)
        self.assertIn("ls-tree", str(ctx.exception))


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
        assert_completeness_invariants(self, committed, REPO)

    def test_live_file_survives_regeneration(self):
        committed = json.loads(
            (REPO / gen.OUTPUT_REL).read_text(encoding="utf-8")
        )
        commit = committed["monitor_commit"]
        original_hash = committed["site_inventory_sha256"]
        tmp = Path(tempfile.mkdtemp(prefix="s59-regen-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        site = tmp / "site"
        (site / "data").mkdir(parents=True)
        for rel in (gen.SLIM_REL, gen.OVERLAY_REL, gen.OUTPUT_REL):
            src = REPO / rel
            if not src.is_file():
                continue
            dest = site / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dest)
        slim_path = site / gen.SLIM_REL
        slim = json.loads(slim_path.read_text(encoding="utf-8"))
        slim["refresh_marker"] = "harmless inventory refresh"
        write_json(slim_path, slim)
        monitor, cloned = gen.resolve_monitor_checkout(None, commit)
        self.addCleanup(lambda: cloned.cleanup() if cloned is not None else None)
        code = gen.main(
            [
                "--root",
                str(site),
                "--monitor-checkout",
                str(monitor),
                "--monitor-commit",
                commit,
            ]
        )
        self.assertEqual(code, 0)
        check_code, check_out = check(site, monitor)
        self.assertEqual(check_code, 0, check_out)
        regenerated = json.loads((site / gen.OUTPUT_REL).read_text(encoding="utf-8"))
        self.assertNotEqual(regenerated["site_inventory_sha256"], original_hash)
        assert_completeness_invariants(self, regenerated, site)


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
            ".github/workflows/verify.yml",
        ):
            data = (REPO / rel).read_bytes()
            self.assertNotIn(em_dash, data)
            self.assertNotIn(en_dash, data)

    def test_verify_yml_runs_completeness_check_without_token(self):
        text = VERIFY_YML.read_text(encoding="utf-8")
        step = workflow_step_text(text, "Assessment completeness drift check")
        self.assertIn("python3 build/test_assessment_completeness.py", step)
        self.assertIn(
            "python3 build/generate_assessment_completeness.py --check", step
        )
        self.assertNotIn("GITHUB_TOKEN", step)
        self.assertNotIn("github.token", step)
        import check_s72_tool_changelogs as s72  # noqa: E402
        data = s72.github_job_bodies(text)["verify-data"]
        self.assertIn("Assessment completeness drift check", data)
        self.assertIn("python3 build/test_assessment_completeness.py", data)
        self.assertIn(
            "python3 build/generate_assessment_completeness.py --check", data
        )


class TestCanonicalAssessmentValidation(unittest.TestCase):
    def test_required_field_set_is_exactly_32(self):
        expected = (
            "schema_version",
            "record_type",
            "wp_id",
            "assessment_mode",
            "assessment_basis",
            "read_surface",
            "ev_basis",
            "source_kind",
            "origin_id",
            "derived_from",
            "ev",
            "srf_layers",
            "gap_areas",
            "gap_index_addressed",
            "gap_screen",
            "recorded_by",
            "assessor",
            "validator",
            "recorded_on",
            "assessed_on",
            "prompt_version",
            "source_url",
            "source_http_status",
            "fetch_outcome",
            "source_digest",
            "digest_kind",
            "source_version",
            "extraction_digest",
            "validation_status",
            "last_validated_at",
            "revalidation_required",
            "trigger_reason",
        )
        self.assertEqual(len(expected), 32)
        self.assertEqual(gen.ASSESSMENT_REQUIRED_FIELDS, expected)
        self.assertEqual(len(gen.GAP_INDEX_KEYS), 23)

    def test_assessment_mode_allow_list(self):
        self.assertEqual(
            gen.ASSESSMENT_MODES,
            frozenset(
                {
                    "metadata_only_pending",
                    "backfill_from_extraction",
                    "full_fresh_read",
                    "limited_read",
                    "triggered_revalidation",
                }
            ),
        )
        source = inspect.getsource(gen.validate_assessment_record)
        self.assertIn("ASSESSMENT_MODES", source)
        self.assertIn("require_enum", source)
        record = assessment_record("WP-0001")
        record["assessment_mode"] = "not_an_allowed_mode"
        expect_rejected(self, record)
        valid = assessment_record("WP-0001")
        gen.validate_assessment_record(valid, "WP-0001", ASSESS_REL)

    def test_bad_and_nonstring_enum_values_rejected(self):
        self.assertTrue(issubclass(gen.CompletenessError, ValueError))
        self.assertTrue(isinstance(True, int))
        nonstrings = (
            ["full_fresh_read"],
            {"mode": "full_fresh_read"},
            1,
            True,
            False,
            None,
        )
        enum_fields = (
            ("assessment_mode", False),
            ("ev_basis", True),
            ("validation_status", False),
            ("assessment_basis", False),
            ("read_surface", False),
            ("source_kind", True),
            ("ev", True),
            ("fetch_outcome", True),
            ("digest_kind", True),
            ("trigger_reason", True),
        )
        for field, allow_null in enum_fields:
            for bad in nonstrings:
                if allow_null and bad is None:
                    continue
                record = assessment_record("WP-0001")
                record[field] = bad
                with self.subTest(field=field, bad=bad):
                    expect_rejected(self, record)
            record = assessment_record("WP-0001")
            record[field] = "not_an_allowed_enum_value"
            with self.subTest(field=field, bad="invalid-string"):
                expect_rejected(self, record)

        nested_cases = (
            ("recorded_by", "type"),
            ("gap_screen_outcome", None),
            ("gap_screen_method", None),
        )
        for label, _unused in nested_cases:
            limited = assessment_record("WP-0001", mode="limited_read")
            for bad in (["covers"], {"k": 1}, 1, True, False, None):
                record = copy.deepcopy(limited)
                if label == "recorded_by":
                    record["recorded_by"]["type"] = bad
                elif label == "gap_screen_outcome":
                    record["gap_screen"][0]["outcome"] = bad
                else:
                    record["gap_screen"][0]["method"] = bad
                with self.subTest(nested=label, bad=bad):
                    expect_rejected(self, record)

    def test_boolean_is_not_accepted_as_integer(self):
        record = assessment_record("WP-0001")
        record["source_http_status"] = True
        expect_rejected(self, record)
        record = assessment_record("WP-0001")
        record["source_http_status"] = False
        expect_rejected(self, record)
        record = assessment_record("WP-0001")
        record["revalidation_required"] = 1
        expect_rejected(self, record)
        record = assessment_record("WP-0001")
        record["revalidation_required"] = 0
        expect_rejected(self, record)
        record = assessment_record("WP-0001")
        record["source_http_status"] = 200
        gen.validate_assessment_record(record, "WP-0001", ASSESS_REL)

    def test_thin_six_field_record_rejected(self):
        thin = thin_assessment_record("WP-0001")
        self.assertEqual(len(thin), 6)
        expect_rejected(self, thin)

    def test_thin_six_field_full_text_records_cannot_be_complete(self):
        tmp = Path(tempfile.mkdtemp(prefix="s59-thin6-"))
        self.addCleanup(shutil.rmtree, tmp, True)
        papers = [
            paper_row("WP-0001", extracted=True),
            paper_row("WP-0002", extracted=True),
        ]
        assessments = {
            "WP-0001": thin_assessment_record("WP-0001"),
            "WP-0002": thin_assessment_record("WP-0002"),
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
        out = site / gen.OUTPUT_REL
        self.assertFalse(out.is_file())

    def test_extra_unknown_field_rejected(self):
        record = assessment_record("WP-0001")
        record["unexpected_field"] = "extra"
        expect_rejected(self, record)
        record = assessment_record("WP-0001")
        record["gap_coverage"] = {"claim_id": "GC-agent-identity-001"}
        expect_rejected(self, record)

    def test_missing_any_of_32_required_fields_rejected(self):
        self.assertEqual(len(gen.ASSESSMENT_REQUIRED_FIELDS), 32)
        for key in gen.ASSESSMENT_REQUIRED_FIELDS:
            record = assessment_record("WP-0001")
            del record[key]
            with self.subTest(missing=key):
                expect_rejected(self, record)

    def test_invalid_nested_gap_coverage_or_conditionals_rejected(self):
        limited = assessment_record("WP-0001", mode="limited_read")
        bad_screen = copy.deepcopy(limited)
        bad_screen["gap_screen"][0]["outcome"] = "not_an_outcome"
        expect_rejected(self, bad_screen)

        missing_locator = assessment_record("WP-0001", mode="full_fresh_read")
        missing_locator["gap_screen"][0]["outcome"] = "covers"
        missing_locator["gap_screen"][0]["method"] = "full_read"
        missing_locator["gap_screen"][0]["locator"] = None
        expect_rejected(self, missing_locator)

        pending_with_assessor = assessment_record("WP-0001")
        pending_with_assessor["assessor"] = {
            "type": "human",
            "name": "EXAMPLE-HUMAN",
            "version": None,
        }
        expect_rejected(self, pending_with_assessor)

        full_without_screens = assessment_record(
            "WP-0001", mode="full_fresh_read", gap_screen=[]
        )
        expect_rejected(self, full_without_screens)

        limited_full_read = assessment_record("WP-0001", mode="limited_read")
        limited_full_read["gap_screen"][0]["method"] = "full_read"
        expect_rejected(self, limited_full_read)

        dens = {
            "total_included": 1,
            "screened_full_read": 0,
            "screened_extraction_only": 0,
            "screened_abstract_or_landing_only": 0,
            "not_screened": 1,
            "unverifiable": 0,
            "secondary_summary": 0,
            "metadata_only_unassessed": 1,
            "excluded_not_included": 0,
        }
        with self.assertRaises(gen.CompletenessError):
            gen.validate_denominators(
                {**dens, "not_screened": True}, "denominators", ASSESS_REL
            )
        with self.assertRaises(gen.CompletenessError):
            gen.validate_denominators(
                {**dens, "extra": 1}, "denominators", ASSESS_REL
            )
        coverage = {
            "schema_version": "s59-assessment/2.0.0",
            "record_type": "gap_coverage",
            "claim_id": "GC-agent-identity-001",
            "claim_version": 1,
            "claim_sha256": HEX64,
            "gap_index_key": "agent-identity",
            "statement_scope": "monitored_corpus_and_logged_searches",
            "predicate_version": "s59-promotion/1.1.0",
            "input_manifest_sha256": None,
            "inventory_identity_digest": HEX64,
            "coverage_state": "unassessed_partial_corpus",
            "completeness_state": "not_started",
            "denominators": dens,
            "unresolved_candidates": 0,
            "talks_screened": 0,
            "outside_searches": 0,
            "false_negative_mandatory_subjects": 0,
            "false_negative_mandatory_passed": 0,
            "false_negative_distinct_papers": 0,
            "failed_gates": ["completeness"],
            "owner_approval_ref": None,
            "corpus_cutoff": "2026-12-23",
            "computed_on": "2026-12-24",
            "valid_through": None,
            "display_status": None,
            "public_wording": "Not yet fully assessed.",
        }
        gen.validate_gap_coverage_record(coverage, "gap_coverage")
        bad_coverage = copy.deepcopy(coverage)
        bad_coverage["denominators"]["total_included"] = True
        with self.assertRaises(gen.CompletenessError):
            gen.validate_gap_coverage_record(bad_coverage, "gap_coverage")
        verified = copy.deepcopy(coverage)
        verified["coverage_state"] = "verified_gap"
        verified["completeness_state"] = "complete"
        with self.assertRaises(gen.CompletenessError):
            gen.validate_gap_coverage_record(verified, "gap_coverage")

    def test_valid_full_32_field_record_passes(self):
        for mode in (
            "metadata_only_pending",
            "backfill_from_extraction",
            "full_fresh_read",
            "limited_read",
            "triggered_revalidation",
        ):
            status = (
                "pass"
                if mode in {"full_fresh_read", "limited_read"}
                else "not_validated"
            )
            record = assessment_record(
                "WP-0001", mode=mode, validation_status=status
            )
            self.assertEqual(len(record), 32)
            with self.subTest(mode=mode):
                gen.validate_assessment_record(record, "WP-0001", ASSESS_REL)

        tmp = Path(tempfile.mkdtemp(prefix="s59-full32-"))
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
        self.assertEqual(row["full_read"], 1)
        self.assertEqual(row["assessment_record_count"], 1)


if __name__ == "__main__":
    unittest.main()
