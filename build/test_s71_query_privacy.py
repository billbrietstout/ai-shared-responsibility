#!/usr/bin/env python3
"""S71 query-string privacy guard tests, including a planted violation."""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import check_s71_query_privacy as s71  # noqa: E402

PAGES = (
    "agentic-ai-security/index.html",
    "assess/whitepaper-assessment/index.html",
    "framework/attack-inventory/index.html",
    "nist-ai-rmf/index.html",
)

STRIP = 'src="/shared/url-state.js'
PRIVATE_PATHS = ("/" + "opt/", "/" + "cursor/", "/" + "workspace/")


def run_checker(repo):
    proc = subprocess.run(
        [sys.executable, os.path.join(HERE, "check_s71_query_privacy.py"), "--repo-root", repo],
        cwd=repo,
        text=True,
        capture_output=True,
        check=False,
    )
    return proc.returncode, (proc.stdout or "") + (proc.stderr or "")


def git(repo, *args):
    subprocess.run(
        ["git", "-C", repo, *args],
        check=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )


def init_repo(td):
    git(td, "init")
    git(td, "config", "user.email", "s71@example.test")
    git(td, "config", "user.name", "S71 Guard")
    git(td, "add", "-A")
    git(td, "commit", "-m", "plant")


class TestS71Guard(unittest.TestCase):
    def test_repo_is_clean(self):
        code, out = run_checker(REPO)
        self.assertEqual(code, 0, out)
        self.assertIn("S71_OK", out)

    def test_exceptions_have_reasons(self):
        self.assertEqual(s71.EXCEPTIONS, {})
        for rel, reason in s71.EXCEPTIONS.items():
            self.assertTrue(reason.strip(), rel)
            self.assertGreater(len(reason.split()), 8, rel)

    def test_four_pages_strip_q_before_analytics(self):
        for rel in PAGES:
            with open(os.path.join(REPO, rel), encoding="utf-8") as fh:
                html = fh.read()
            self.assertIn(STRIP, html, rel)
            strip_at = html.find(STRIP)
            analytics_js = html.find("analytics.js")
            components_js = html.find("/shared/components.js")
            self.assertGreaterEqual(strip_at, 0, rel)
            if analytics_js >= 0:
                self.assertLess(strip_at, analytics_js, rel)
            if components_js >= 0:
                self.assertLess(strip_at, components_js, rel)

    def test_inventory_scope_does_not_write_q(self):
        with open(os.path.join(REPO, "shared/inventory-scope.js"), encoding="utf-8") as fh:
            text = fh.read()
        self.assertNotIn('params.set("q"', text)
        self.assertNotIn('.set("q"', text)
        self.assertIn("incomingFindQuery", text)
        self.assertIn("SrfUrlState", text)

    def test_attack_inventory_does_not_write_q(self):
        with open(
            os.path.join(REPO, "framework/attack-inventory/index.html"),
            encoding="utf-8",
        ) as fh:
            text = fh.read()
        self.assertNotIn('searchParams.set("q"', text)
        self.assertNotIn("syncQuery", text)

    def test_nist_ui_does_not_write_q(self):
        with open(os.path.join(REPO, "nist-ai-rmf/rag/ui.js"), encoding="utf-8") as fh:
            text = fh.read()
        self.assertNotIn("URLSearchParams({ q", text)
        self.assertNotIn('next.set("q"', text)
        self.assertIn("writeFilterUrl", text)
        self.assertIn("data-rag-q", text)
        self.assertNotIn("document.write", text)
        self.assertIn("textContent", text)

    def test_changed_files_have_no_dashes_or_private_paths(self):
        rels = [
            "shared/strip-query-q.js",
            "shared/url-state.js",
            "shared/inventory-scope.js",
            "nist-ai-rmf/rag/ui.js",
            "build/check_s71_query_privacy.py",
            "build/test_s71_query_privacy.py",
            "scripts/test_s71_query_privacy.js",
        ]
        for rel in rels:
            path = os.path.join(REPO, rel)
            if not os.path.exists(path):
                continue
            with open(path, encoding="utf-8") as fh:
                blob = fh.read()
            self.assertNotIn("\u2014", blob, rel)
            self.assertNotIn("\u2013", blob, rel)
            for needle in PRIVATE_PATHS:
                self.assertNotIn(needle, blob, rel)

    def test_concat_q_in_site_js_still_fails(self):
        td = tempfile.mkdtemp(prefix="s71-site-")
        try:
            shared = os.path.join(td, "shared")
            os.makedirs(shared)
            with open(os.path.join(shared, "demo.js"), "w", encoding="utf-8") as fh:
                fh.write(
                    "history.replaceState(null, '', '?q=' + encodeURIComponent(v));\n"
                )
            init_repo(td)
            code, out = run_checker(td)
            self.assertEqual(code, 1, out)
            self.assertIn("CONCAT_Q", out)
            self.assertIn("shared/demo.js", out)
            self.assertIn("S71_FAIL", out)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_planted_violation_fails(self):
        td = tempfile.mkdtemp(prefix="s71-plant-")
        try:
            planted = os.path.join(td, "planted-search.html")
            with open(planted, "w", encoding="utf-8") as fh:
                fh.write(
                    "<!doctype html><html><body><script>\n"
                    "history.replaceState(null, '', '?q=' + encodeURIComponent(input.value));\n"
                    "</script></body></html>\n"
                )
            init_repo(td)
            code, out = run_checker(td)
            self.assertEqual(code, 1, out)
            self.assertIn("CONCAT_Q", out)
            self.assertIn("planted-search.html", out)
            self.assertIn("S71_FAIL", out)
            print("PLANTED_VIOLATION_OUTPUT_BEGIN")
            print(out.strip())
            print("PLANTED_VIOLATION_OUTPUT_END")
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_planted_localstorage_setitem_fails(self):
        td = tempfile.mkdtemp(prefix="s71-ls-")
        try:
            shared = os.path.join(td, "shared")
            os.makedirs(shared)
            with open(os.path.join(shared, "demo.js"), "w", encoding="utf-8") as fh:
                fh.write('localStorage.setItem("q", query);\n')
            init_repo(td)
            code, out = run_checker(td)
            self.assertEqual(code, 1, out)
            self.assertIn("STORAGE_SETITEM_SEARCH", out)
            self.assertIn("shared/demo.js", out)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_planted_sessionstorage_setitem_fails(self):
        td = tempfile.mkdtemp(prefix="s71-ss-")
        try:
            shared = os.path.join(td, "shared")
            os.makedirs(shared)
            with open(os.path.join(shared, "demo.js"), "w", encoding="utf-8") as fh:
                fh.write("sessionStorage.setItem('find', findInput.value);\n")
            init_repo(td)
            code, out = run_checker(td)
            self.assertEqual(code, 1, out)
            self.assertIn("STORAGE_SETITEM_SEARCH", out)
            self.assertIn("shared/demo.js", out)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_planted_history_pushstate_search_fails(self):
        td = tempfile.mkdtemp(prefix="s71-ps-")
        try:
            shared = os.path.join(td, "shared")
            os.makedirs(shared)
            with open(os.path.join(shared, "demo.js"), "w", encoding="utf-8") as fh:
                fh.write('history.pushState({ q: typed }, "", "/page");\n')
            init_repo(td)
            code, out = run_checker(td)
            self.assertEqual(code, 1, out)
            self.assertIn("HISTORY_STATE_SEARCH", out)
            self.assertIn("shared/demo.js", out)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_planted_history_replacestate_search_fails(self):
        td = tempfile.mkdtemp(prefix="s71-rs-")
        try:
            shared = os.path.join(td, "shared")
            os.makedirs(shared)
            with open(os.path.join(shared, "demo.js"), "w", encoding="utf-8") as fh:
                fh.write('history.replaceState({ query: typed }, "", "/page");\n')
            init_repo(td)
            code, out = run_checker(td)
            self.assertEqual(code, 1, out)
            self.assertIn("HISTORY_STATE_SEARCH", out)
            self.assertIn("shared/demo.js", out)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_strip_query_replaceState_is_not_flagged(self):
        with open(os.path.join(REPO, "shared/strip-query-q.js"), encoding="utf-8") as fh:
            text = fh.read()
        hits = s71.scan_text("shared/strip-query-q.js", text)
        self.assertEqual(hits, [])


if __name__ == "__main__":
    unittest.main()
