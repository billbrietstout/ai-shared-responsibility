#!/usr/bin/env python3
"""Deterministic tests for the weekly standards monitor. No live network.

Run from the repo root:

  python3 scripts/test_standards_monitor.py
"""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import standards_update_check as monitor  # noqa: E402


FIXTURES = ROOT / "scripts" / "fixtures" / "standards-monitor"
WORKFLOW = ROOT / ".github" / "workflows" / "standards-monitor.yml"
WATCHLIST = ROOT / "scripts" / "standards_watchlist.json"
AIVSS_URL = "https://aivss.owasp.org/"
AIVSS_FEED = (
    "https://github.com/OWASP/www-project-artificial-intelligence-"
    "vulnerability-scoring-system/commits/master.atom"
)
CVSS_URL = "https://www.first.org/cvss/v4.0/specification-document"
NIST_URL = "https://csrc.nist.gov/pubs/ai/100/2/e2023/final"
LINK_STATUSES = {"ok", "redirected", "broken", "unchecked"}
FINDING_KEYS = (
    "source_id",
    "url",
    "observed_signal",
    "previous_value",
    "current_value",
    "owner",
    "status",
)
DASHES = ("\u2013", "\u2014")


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def load_json(path: Path):
    return json.loads(read(path))


def aivss_table(*, version: str, feed: str, extra: dict | None = None) -> dict:
    html_name = "aivss-v08.html" if version == "0.8" else "aivss-v10.html"
    feed_name = "aivss-old.atom" if feed == "old" else "aivss-new.atom"
    table = {
        AIVSS_URL: {
            "status": 200,
            "headers": {
                "ETag": f'W/"{version}"',
                "Last-Modified": "Mon, 01 Dec 2026 00:00:00 GMT",
            },
            "body": read(FIXTURES / html_name),
        },
        AIVSS_FEED: {
            "status": 200,
            "headers": {"ETag": f'W/"feed-{feed}"'},
            "body": read(FIXTURES / feed_name),
        },
        CVSS_URL: {
            "status": 200,
            "headers": {"ETag": 'W/"cvss-4.0"'},
            "body": "<html><body>CVSS v4.0 specification</body></html>",
        },
        NIST_URL: {
            "status": 200,
            "headers": {"ETag": 'W/"e2023"'},
            "body": "<html><body>NIST AI 100-2 e2023 final</body></html>",
        },
    }
    if extra:
        table.update(extra)
    return table


def catalog_report(
    table: dict,
    *,
    run_date: str = "2026-12-22",
    baseline: dict | None = None,
    include_slow: bool = True,
    extra_regulations: list | None = None,
) -> dict:
    regulations = load_json(ROOT / "data" / "regulations.json")
    if extra_regulations:
        regulations = dict(regulations)
        regulations["items"] = list(regulations["items"]) + extra_regulations
    transport = monitor.ScriptedTransport(table)
    return monitor.build_report(
        run_date=monitor.parse_day(run_date),
        regulations=regulations,
        sources=load_json(ROOT / "data" / "sources.json"),
        watchlist=load_json(WATCHLIST),
        transport=transport,
        previous=monitor.baseline_by_url(baseline),
        force_slow_content=include_slow,
    )


def finding_signals(report: dict) -> list[tuple]:
    return [
        (row["source_id"], row["observed_signal"], row["current_value"])
        for row in report["findings"]
    ]


def parse_simple_yaml(text: str):
    """Load a GitHub Actions YAML subset: maps, lists, scalars, 2-space indent."""
    lines = []
    for raw in text.splitlines():
        stripped = raw.split("#", 1)[0].rstrip()
        if stripped.strip():
            lines.append(stripped)
    index = 0

    def indent_of(line: str) -> int:
        return len(line) - len(line.lstrip(" "))

    def parse_value(raw: str):
        value = raw.strip()
        if value in {"|", ">"}:
            return value
        if (value.startswith('"') and value.endswith('"')) or (
            value.startswith("'") and value.endswith("'")
        ):
            return value[1:-1]
        lowered = value.lower()
        if lowered == "true":
            return True
        if lowered == "false":
            return False
        if lowered in {"null", "~"}:
            return None
        if value.isdigit():
            return int(value)
        return value

    def parse_block(min_indent: int):
        nonlocal index
        mapping = {}
        sequence = None
        while index < len(lines):
            line = lines[index]
            indent = indent_of(line)
            if indent < min_indent:
                break
            if indent > min_indent and sequence is None and not mapping:
                raise AssertionError(f"unexpected indent: {line}")
            content = line.strip()
            if content.startswith("- "):
                if mapping:
                    raise AssertionError("mixed map and list")
                if sequence is None:
                    sequence = []
                rest = content[2:].strip()
                index += 1
                if rest == "":
                    sequence.append(parse_block(indent + 2))
                elif ":" in rest:
                    key, _, value = rest.partition(":")
                    item = {key.strip(): parse_value(value) if value.strip() else None}
                    if value.strip() == "":
                        item[key.strip()] = parse_block(indent + 2)
                    elif index < len(lines) and indent_of(lines[index]) > indent:
                        nested = parse_block(indent + 2)
                        if isinstance(nested, dict):
                            item.update(nested)
                    sequence.append(item)
                else:
                    sequence.append(parse_value(rest))
                continue
            if sequence is not None:
                break
            if ":" not in content:
                raise AssertionError(f"expected mapping line: {line}")
            key, _, value = content.partition(":")
            key = key.strip()
            index += 1
            if value.strip() in {"|", ">"}:
                index += 1
                block_lines = []
                while index < len(lines) and indent_of(lines[index]) > indent:
                    block_lines.append(lines[index].strip())
                    index += 1
                mapping[key] = "\n".join(block_lines)
            elif value.strip() == "":
                if index < len(lines) and indent_of(lines[index]) > indent:
                    mapping[key] = parse_block(indent + 2)
                else:
                    mapping[key] = None
            else:
                mapping[key] = parse_value(value)
        return sequence if sequence is not None else mapping

    return parse_block(0)


class StandardsMonitorTests(unittest.TestCase):
    def assert_no_dashes(self, text: str, label: str) -> None:
        for dash in DASHES:
            self.assertNotIn(dash, text, f"{label} contains a unicode dash")

    def assert_findings_shape(self, report: dict) -> None:
        for row in report["findings"]:
            for key in FINDING_KEYS:
                self.assertIn(key, row)
            self.assertEqual(row["status"], "open")
            self.assertTrue(row["source_id"])
            self.assertTrue(row["url"])
            self.assertTrue(row["observed_signal"])
            self.assertTrue(row["owner"])

    def assert_link_statuses(self, report: dict) -> None:
        for row in report["sources"]:
            status = row["link_check"]["link_status"]
            self.assertIn(status, LINK_STATUSES)
            self.assertNotEqual(status, "blocked")
            feed = row.get("feed")
            if feed:
                self.assertIn(feed["link_status"], LINK_STATUSES)
                self.assertNotEqual(feed["link_status"], "blocked")

    def test_loads_all_regulations_and_watchlist(self):
        report = catalog_report(aivss_table(version="0.8", feed="old"))
        self.assertEqual(report["summary"]["regulation_count"], 69)
        self.assertEqual(report["summary"]["watchlist_count"], 3)
        ids = {row["source_id"] for row in report["sources"]}
        self.assertIn("aivss", ids)
        self.assertIn("cvss-v4", ids)
        self.assertIn("nist-ai-100-2", ids)
        self.assertIn("nist-ai-rmf", ids)
        self.assertIn("eu-ai-act", ids)
        watch = load_json(WATCHLIST)
        self.assertEqual([item["id"] for item in watch["items"]], ["aivss", "cvss-v4", "nist-ai-100-2"])
        aivss = next(item for item in watch["items"] if item["id"] == "aivss")
        self.assertEqual(aivss["pinned_version"], "0.8")
        self.assertEqual(aivss["url"], AIVSS_URL)
        self.assertEqual(aivss["feed_url"], AIVSS_FEED)
        cvss = next(item for item in watch["items"] if item["id"] == "cvss-v4")
        self.assertEqual(cvss["pinned_version"], "4.0")
        self.assertEqual(cvss["url"], CVSS_URL)
        nist = next(item for item in watch["items"] if item["id"] == "nist-ai-100-2")
        self.assertEqual(nist["url"], NIST_URL)
        self.assertEqual(nist["pinned_version"], "e2023")

    def test_http_status_classification(self):
        extra = [
            {
                "id": "fixture-ok",
                "name": "OK",
                "body": "TEST",
                "url": "https://example.test/ok",
                "last_verified": "2026-12-01",
                "lifecycle": "active",
            },
            {
                "id": "fixture-redirect",
                "name": "Redirect",
                "body": "TEST",
                "url": "https://example.test/old",
                "last_verified": "2026-12-01",
                "lifecycle": "active",
            },
            {
                "id": "fixture-403",
                "name": "Forbidden",
                "body": "TEST",
                "url": "https://example.test/forbidden",
                "last_verified": "2026-12-01",
                "lifecycle": "active",
            },
            {
                "id": "fixture-429",
                "name": "Limited",
                "body": "TEST",
                "url": "https://example.test/limited",
                "last_verified": "2026-12-01",
                "lifecycle": "active",
            },
            {
                "id": "fixture-404",
                "name": "Missing",
                "body": "TEST",
                "url": "https://example.test/gone",
                "last_verified": "2026-12-01",
                "lifecycle": "active",
            },
        ]
        table = aivss_table(
            version="0.8",
            feed="old",
            extra={
                "https://example.test/ok": {"status": 200, "body": "ok"},
                "https://example.test/old": {
                    "status": 301,
                    "headers": {"Location": "https://example.test/new"},
                },
                "https://example.test/new": {"status": 200, "body": "new"},
                "https://example.test/forbidden": {"status": 403, "body": "no"},
                "https://example.test/limited": {"status": 429, "body": "wait"},
                "https://example.test/gone": {"status": 404, "body": "missing"},
            },
        )
        report = catalog_report(table, extra_regulations=extra)
        by_id = {row["source_id"]: row for row in report["sources"]}
        self.assertEqual(by_id["fixture-ok"]["link_check"]["link_status"], "ok")
        self.assertEqual(by_id["fixture-redirect"]["link_check"]["link_status"], "redirected")
        self.assertEqual(by_id["fixture-redirect"]["link_check"]["redirect_count"], 1)
        self.assertEqual(by_id["fixture-403"]["link_check"]["link_status"], "unchecked")
        self.assertEqual(by_id["fixture-429"]["link_check"]["link_status"], "unchecked")
        self.assertEqual(by_id["fixture-404"]["link_check"]["link_status"], "broken")
        self.assert_link_statuses(report)
        warn_ids = {row["source_id"] for row in report["warnings"]}
        self.assertIn("fixture-403", warn_ids)
        self.assertIn("fixture-429", warn_ids)
        for row in report["warnings"]:
            self.assertEqual(row["link_status"], "unchecked")
            self.assertNotEqual(row["link_status"], "broken")
            self.assertNotIn("blocked", json.dumps(row))
        broken = [
            row for row in report["findings"] if row["observed_signal"] == "broken_link"
        ]
        self.assertEqual([row["source_id"] for row in broken], ["fixture-404"])
        self.assertFalse(
            any(row["source_id"] in {"fixture-403", "fixture-429"} for row in broken)
        )

    def test_aivss_version_feed_etag_and_hash_changes(self):
        first = catalog_report(aivss_table(version="0.8", feed="old"))
        aivss = next(row for row in first["sources"] if row["source_id"] == "aivss")
        self.assertEqual(aivss["extracted_version"], "0.8")
        second = catalog_report(
            aivss_table(version="1.0", feed="new"),
            baseline=first,
        )
        signals = {
            (row["source_id"], row["observed_signal"]): row
            for row in second["findings"]
        }
        self.assertIn(("aivss", "version_changed"), signals)
        version = signals[("aivss", "version_changed")]
        self.assertEqual(version["previous_value"], "0.8")
        self.assertEqual(version["current_value"], "1.0")
        self.assertIn(("aivss", "superseded_notice"), signals)
        self.assertIn(("aivss", "feed_updated"), signals)
        feed = signals[("aivss", "feed_updated")]
        self.assertEqual(feed["previous_value"], "tag:github.com,2008:Grit::Commit/oldcommit")
        self.assertEqual(feed["current_value"], "tag:github.com,2008:Grit::Commit/newcommit")
        self.assertIn(("aivss", "etag_changed"), signals)
        self.assertIn(("aivss", "page_changed"), signals)
        self.assert_findings_shape(second)

    def test_freshness_and_lifecycle_findings(self):
        extra = [
            {
                "id": "fixture-stale",
                "name": "Stale",
                "body": "TEST",
                "url": "https://example.test/stale",
                "last_verified": "2026-01-01",
                "lifecycle": "active",
            },
            {
                "id": "fixture-superseded",
                "name": "Superseded",
                "body": "TEST",
                "url": "https://example.test/superseded",
                "last_verified": "2026-12-01",
                "lifecycle": "superseded",
            },
            {
                "id": "fixture-pending",
                "name": "Pending",
                "body": "TEST",
                "url": "https://example.test/pending",
                "last_verified": "2026-12-01",
                "lifecycle": "pending_effective_date",
            },
            {
                "id": "fixture-upcoming",
                "name": "Upcoming",
                "body": "TEST",
                "url": "https://example.test/upcoming",
                "last_verified": "2026-12-01",
                "lifecycle": "pending_effective_date",
                "effective_date": "2027-01-15",
            },
        ]
        table = aivss_table(version="0.8", feed="old")
        report = catalog_report(table, extra_regulations=extra)
        by_signal = {}
        for row in report["findings"]:
            by_signal.setdefault(row["source_id"], set()).add(row["observed_signal"])
        self.assertIn("stale_verification", by_signal["fixture-stale"])
        self.assertIn("successor_missing", by_signal["fixture-superseded"])
        self.assertIn("effective_date_missing", by_signal["fixture-pending"])
        self.assertIn("upcoming_effective_date", by_signal["fixture-upcoming"])
        stale = next(
            row
            for row in report["findings"]
            if row["source_id"] == "fixture-stale"
            and row["observed_signal"] == "stale_verification"
        )
        self.assertGreater(int(stale["current_value"]), 180)
        self.assert_findings_shape(report)

    def test_watchlist_missing_lifecycle(self):
        watchlist = load_json(WATCHLIST)
        watchlist = dict(watchlist)
        items = [dict(item) for item in watchlist["items"]]
        items[0] = dict(items[0])
        items[0]["lifecycle"] = None
        items[0]["check_signals"] = list(items[0]["check_signals"]) + ["lifecycle"]
        watchlist["items"] = items
        transport = monitor.ScriptedTransport(aivss_table(version="0.8", feed="old"))
        report = monitor.build_report(
            run_date=date(2026, 12, 22),
            regulations=load_json(ROOT / "data" / "regulations.json"),
            sources=load_json(ROOT / "data" / "sources.json"),
            watchlist=watchlist,
            transport=transport,
            previous={},
            force_slow_content=True,
        )
        missing = [
            row
            for row in report["findings"]
            if row["source_id"] == "aivss" and row["observed_signal"] == "lifecycle_missing"
        ]
        self.assertEqual(len(missing), 1)
        self.assert_findings_shape(report)

    def test_no_change_run_has_no_actionable_findings(self):
        report = catalog_report(aivss_table(version="0.8", feed="old"))
        self.assertFalse(report["has_actionable_findings"])
        self.assertEqual(report["findings"], [])
        self.assert_link_statuses(report)

    def test_determinism_byte_identical_reports(self):
        table = aivss_table(version="1.0", feed="new")
        first = catalog_report(table)
        second = catalog_report(table)
        left = monitor.dump_json(first)
        right = monitor.dump_json(second)
        self.assertEqual(left, right)
        self.assertEqual(monitor.render_markdown(first), monitor.render_markdown(second))
        with tempfile.TemporaryDirectory(prefix="standards-monitor-test-") as tmp:
            out_a = Path(tmp) / "a"
            out_b = Path(tmp) / "b"
            json_a, md_a = monitor.write_outputs(out_a, first)
            json_b, md_b = monitor.write_outputs(out_b, second)
            self.assertEqual(json_a.read_bytes(), json_b.read_bytes())
            self.assertEqual(md_a.read_bytes(), md_b.read_bytes())

    def test_cli_run_date_and_delay_zero_leaves_data_clean(self):
        with tempfile.TemporaryDirectory(prefix="standards-monitor-cli-") as tmp:
            out_dir = Path(tmp) / "out"
            issue_body = Path(tmp) / "issue.md"
            scripted = Path(tmp) / "http.json"
            scripted.write_text(json.dumps(aivss_table(version="0.8", feed="old")), encoding="utf-8")
            code = monitor.main(
                [
                    "--repo-root",
                    str(ROOT),
                    "--out-dir",
                    str(out_dir),
                    "--issue-body-out",
                    str(issue_body),
                    "--run-date",
                    "2026-12-22",
                    "--delay",
                    "0",
                    "--scripted-http",
                    str(scripted),
                    "--include-slow-content",
                    "--dry-run",
                    "--open-issue",
                ]
            )
            self.assertEqual(code, 0)
            report_path = out_dir / "standards-monitor-2026-12-22.json"
            report = json.loads(report_path.read_text(encoding="utf-8"))
            self.assertFalse(report["has_actionable_findings"])
            self.assertTrue(issue_body.exists())
            porcelain = subprocess.run(
                ["git", "-C", str(ROOT), "status", "--porcelain", "data/"],
                check=True,
                capture_output=True,
                text=True,
            )
            self.assertEqual(porcelain.stdout.strip(), "")

    def test_workflow_yaml_and_permissions(self):
        text = read(WORKFLOW)
        self.assert_no_dashes(text, "workflow")
        parsed = parse_simple_yaml(text)
        self.assertEqual(parsed["name"], "Standards monitor")
        self.assertIn("schedule", parsed["on"])
        self.assertIn("workflow_dispatch", parsed["on"])
        self.assertEqual(parsed["on"]["schedule"][0]["cron"], "0 15 * * 1")
        self.assertIn("dry_run", parsed["on"]["workflow_dispatch"]["inputs"])
        self.assertEqual(parsed["permissions"]["contents"], "read")
        self.assertEqual(parsed["permissions"]["issues"], "write")
        job = parsed["jobs"]["standards-monitor"]
        run_steps = [
            step.get("run", "")
            for step in job["steps"]
            if isinstance(step, dict)
        ]
        self.assertTrue(
            any("scripts/standards_update_check.py" in item for item in run_steps)
        )
        self.assertTrue(
            any("upload-artifact" in json.dumps(step) for step in job["steps"])
        )

    def test_watchlist_and_scripts_have_no_unicode_dashes(self):
        paths = [
            WATCHLIST,
            ROOT / "scripts" / "standards_update_check.py",
            ROOT / "scripts" / "test_standards_monitor.py",
            WORKFLOW,
        ]
        for path in paths:
            self.assert_no_dashes(read(path), str(path))

    def test_report_never_stores_page_bodies(self):
        report = catalog_report(aivss_table(version="0.8", feed="old"))
        dumped = monitor.dump_json(report)
        self.assertNotIn("<html>", dumped)
        self.assertNotIn("<h1>", dumped)
        self.assertNotIn("This page describes version 0.8", dumped)
        for row in report["sources"]:
            self.assertNotIn("normalized_text", row["link_check"])
            self.assertNotIn("raw_body", row["link_check"])
            self.assertNotIn("body", row["link_check"])


def main() -> int:
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(StandardsMonitorTests)
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    return 0 if result.wasSuccessful() else 1


if __name__ == "__main__":
    sys.exit(main())
