#!/usr/bin/env python3
"""Fail if a served page claims it collects no data while loading analytics.

Also plants the contradictory sentence on disposable copies of /about/ and
the OpenCRE crosswalk page. Both planted copies must fail.
"""
from __future__ import annotations

import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

PRIVATE = ("/" + "opt/", "/" + "cursor/", "/" + "workspace/")
CLAIM = "This page collects no visitor data."
BROAD = (
    "no data is transmitted",
    "nothing is sent to a server",
    "no tracking",
    "no data leaves your device",
    "nothing from this form leaves your device",
    "all data stays in this browser",
    "everything stays in your browser",
    "nothing is transmitted",
    "does not use analytics",
    "collects no visitor data",
)
DISCLOSURE = (
    "This page uses GoatCounter, an analytics service that does not use cookies, "
    "to count page views."
)
SEVEN = (
    "tools/policy-pyramid/index.html",
    "tools/regulation-discovery/index.html",
    "tools/controls-assessment/index.html",
    "tools/redteam-scope/index.html",
    "tools/redteam-scope/json-input/index.html",
    "tools/prompts/threat-model/json-input/index.html",
    "tools/decision-record/index.html",
)
SKIP_PREFIXES = (
    "node_modules/",
    "shared/vendor/",
    "tests/",
    "scripts/test_",
    "build/test_",
    ".github/",
)
EXCLUDED_NO_ANALYTICS = {
    "llm/test/index.html",
    "eval/opencre-crosswalk/index.html",
}


def git_tracked(repo: str) -> list[str]:
    result = subprocess.run(
        ["git", "-C", repo, "ls-files", "-z"],
        stdout=subprocess.PIPE,
        check=False,
    )
    if result.returncode != 0:
        return []
    return [n.replace("\\", "/") for n in result.stdout.decode("utf-8").split("\0") if n]


def should_scan(rel: str) -> bool:
    if not rel.endswith(".html") and not rel.endswith(".htm"):
        return False
    for prefix in SKIP_PREFIXES:
        if rel.startswith(prefix) or ("/" + prefix) in rel:
            return False
    return True


def loads_analytics(html: str) -> bool:
    return (
        "/shared/components.js" in html
        or "/shared/analytics.js" in html
        or "data-srf-analytics" in html
    )


def scan_claims(html: str) -> list[str]:
    lower = html.lower()
    hits = []
    if CLAIM.lower() in lower:
        hits.append(CLAIM)
    for phrase in BROAD:
        if phrase in lower:
            hits.append(phrase)
    return hits


class TestS84PrivacyClaims(unittest.TestCase):
    def test_tool_data_files_have_no_broad_claims(self):
        data_files = (
            "tools/policy-pyramid/data.json",
            "tools/regulation-discovery/data.json",
            "tools/controls-assessment/data.json",
            "tools/security-controls/data.json",
        )
        for rel in data_files:
            blob = open(os.path.join(REPO, rel), encoding="utf-8").read().lower()
            for phrase in BROAD:
                self.assertNotIn(phrase, blob, rel + " still has " + phrase)

    def test_seven_pages_have_one_disclosure(self):
        for rel in SEVEN:
            with open(os.path.join(REPO, rel), encoding="utf-8") as fh:
                html = fh.read()
            self.assertEqual(html.count(DISCLOSURE), 1, rel)
            self.assertIn('href="/about/#analytics"', html, rel)
            self.assertIn("Read more about analytics", html, rel)
            self.assertIn("min-height:44px", html, rel)
            for phrase in BROAD:
                self.assertNotIn(phrase, html.lower(), rel + " still has " + phrase)

    def test_served_pages_do_not_claim_no_collection_while_loading_analytics(self):
        tracked = git_tracked(REPO)
        self.assertTrue(tracked)
        hits = []
        for rel in tracked:
            if not should_scan(rel):
                continue
            if rel in EXCLUDED_NO_ANALYTICS:
                continue
            path = os.path.join(REPO, *rel.split("/"))
            html = open(path, encoding="utf-8").read()
            if "<head" not in html.lower():
                continue
            if not loads_analytics(html):
                continue
            found = scan_claims(html)
            if found:
                hits.append(rel + ": " + ", ".join(found))
        self.assertEqual(hits, [], "\n".join(hits))

    def test_crosswalk_keeps_no_analytics_claim_and_does_not_load_analytics(self):
        html = open(
            os.path.join(REPO, "eval/opencre-crosswalk/index.html"),
            encoding="utf-8",
        ).read()
        self.assertIn("this page does not use analytics", html.lower())
        self.assertIn("/shared/components.js", html)
        self.assertNotIn("/shared/analytics.js", html)
        self.assertIn("crosswalkPaths.indexOf(path) !== -1", open(os.path.join(REPO, "shared/components.js"), encoding="utf-8").read())

    def test_footer_links_unchanged(self):
        text = open(os.path.join(REPO, "shared/components.js"), encoding="utf-8").read()
        self.assertIn("const FOOTER_LINKS = [", text)
        self.assertNotIn("/about/#analytics", text.split("const FOOTER_LINKS")[1].split("];")[0])

    def test_about_has_analytics_heading_id(self):
        html = open(os.path.join(REPO, "about/index.html"), encoding="utf-8").read()
        self.assertIn('<h2 id="analytics">Analytics</h2>', html)

    def test_changed_files_have_no_dashes_or_private_paths(self):
        rels = [
            "shared/url-state.js",
            "shared/analytics.js",
            "shared/components.js",
            "build/test_s84_privacy_claims.py",
            "scripts/test_s84_site_privacy.js",
        ]
        for rel in rels:
            path = os.path.join(REPO, rel)
            if not os.path.exists(path):
                continue
            blob = open(path, encoding="utf-8").read()
            self.assertNotIn("\u2014", blob, rel)
            self.assertNotIn("\u2013", blob, rel)
            for needle in PRIVATE:
                self.assertNotIn(needle, blob, rel)

    def test_planted_about_claim_fails(self):
        td = tempfile.mkdtemp(prefix="s84-about-")
        try:
            dest = os.path.join(td, "about")
            os.makedirs(dest)
            src = os.path.join(REPO, "about/index.html")
            html = open(src, encoding="utf-8").read()
            html = html.replace("</h2>", "</h2>\n        <p>" + CLAIM + "</p>", 1)
            open(os.path.join(dest, "index.html"), "w", encoding="utf-8").write(html)
            found = scan_claims(html)
            self.assertIn(CLAIM, found)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_planted_crosswalk_claim_fails(self):
        td = tempfile.mkdtemp(prefix="s84-cw-")
        try:
            dest = os.path.join(td, "eval", "opencre-crosswalk")
            os.makedirs(dest)
            src = os.path.join(REPO, "eval/opencre-crosswalk/index.html")
            html = open(src, encoding="utf-8").read()
            html = html.replace("</h1>", "</h1>\n        <p>" + CLAIM + "</p>", 1)
            open(os.path.join(dest, "index.html"), "w", encoding="utf-8").write(html)
            found = scan_claims(html)
            self.assertIn(CLAIM, found)
            self.assertIn("this page does not use analytics", html.lower())
        finally:
            shutil.rmtree(td, ignore_errors=True)


if __name__ == "__main__":
    unittest.main()
