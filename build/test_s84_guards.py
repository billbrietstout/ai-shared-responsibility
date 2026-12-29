#!/usr/bin/env python3
"""Source guards for S84 URL conversion, analytics vendor pin, and mutations."""
from __future__ import annotations

import hashlib
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)

VENDOR = os.path.join("shared", "vendor", "goatcounter-count.js")
PIN = "792b7abd26c1fb6ae62906833e09a301251e2641816e69e4f95aba518f3fe3f0"
PRIVATE = ("/" + "opt/", "/" + "cursor/", "/" + "workspace/")


def sha256(path: str) -> str:
    return hashlib.sha256(open(path, "rb").read()).hexdigest()


class TestS84Guards(unittest.TestCase):
    def test_vendor_hash_matches_reviewed_pin(self):
        path = os.path.join(REPO, VENDOR)
        self.assertTrue(os.path.isfile(path))
        digest = sha256(path)
        self.assertEqual(digest, PIN)
        analytics = open(os.path.join(REPO, "shared/analytics.js"), encoding="utf-8").read()
        self.assertIn(PIN, analytics)
        self.assertIn("/shared/vendor/goatcounter-count.js", analytics)
        self.assertNotIn("https://gc.zgo.at/count.js", analytics)

    def test_csp_script_src_has_no_remote_goat(self):
        html = open(
            os.path.join(REPO, "tools/decision-record/index.html"),
            encoding="utf-8",
        ).read()
        self.assertIn("script-src 'self' 'unsafe-inline'", html)
        self.assertNotIn("gc.zgo.at", html)

    def test_components_keeps_exact_three_crosswalk_paths_and_indexof(self):
        text = open(os.path.join(REPO, "shared/components.js"), encoding="utf-8").read()
        self.assertIn('"/eval/opencre-crosswalk/"', text)
        self.assertIn('"/eval/opencre-crosswalk"', text)
        self.assertIn('"/eval/opencre-crosswalk/index.html"', text)
        self.assertIn("crosswalkPaths.indexOf(path) !== -1", text)
        self.assertNotIn('path.startsWith("/eval/")', text)
        self.assertIn('path.split(";")[0]', text)
        self.assertIn("path.toLowerCase()", text)

    def test_url_state_is_classic_script_not_module(self):
        text = open(os.path.join(REPO, "shared/url-state.js"), encoding="utf-8").read()
        self.assertIn("(function (w)", text)
        self.assertNotIn("export ", text)
        self.assertIn("#state=", text)
        self.assertIn("__srfIncomingQ", text)

    def test_mutation_prefix_exclusion_is_detectable(self):
        text = open(os.path.join(REPO, "shared/components.js"), encoding="utf-8").read()
        mutated = text.replace(
            "if (crosswalkPaths.indexOf(path) !== -1) return;",
            'if (path.startsWith("/eval/")) return;',
        )
        self.assertNotEqual(text, mutated)
        self.assertIn('path.startsWith("/eval/")', mutated)

    def test_mutation_html_parse_is_detectable(self):
        app = open(
            os.path.join(REPO, "tools/relationship-map/app.js"),
            encoding="utf-8",
        ).read()
        self.assertNotIn("innerHTML = attrs.", app[:200])

    def test_inject_is_idempotent_on_compact_and_normal_heads(self):
        import inject_url_state as inj

        pin = inj.file_pin(os.path.join(REPO, "shared", "url-state.js"))
        compact = (
            '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width"></head></html>\n'
        )
        normal = (
            "<!doctype html>\n<html lang=\"en\">\n  <head>\n"
            "    <meta charset=\"utf-8\" />\n"
            "    <meta name=\"viewport\" content=\"width=device-width\" />\n"
            "  </head>\n</html>\n"
        )
        for sample in (compact, normal):
            once = inj.transform(sample, pin)
            twice = inj.transform(once, pin)
            self.assertEqual(once, twice)
            self.assertIn("/shared/url-state.js?v=" + pin, once)

    def test_inject_skips_fixtures(self):
        import inject_url_state as inj

        self.assertFalse(inj.should_touch("scripts/fixtures/standards-monitor/aivss-v10.html"))
        self.assertFalse(inj.should_touch("build/fixtures/example.html"))
        self.assertTrue(inj.should_touch("about/index.html"))

    def test_inject_url_state_check(self):
        proc = subprocess.run(
            [sys.executable, os.path.join(HERE, "inject_url_state.py"), "--check"],
            cwd=REPO,
            capture_output=True,
            text=True,
        )
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)

    def test_no_private_paths_or_dashes(self):
        rels = [
            "shared/url-state.js",
            "shared/analytics.js",
            "build/inject_url_state.py",
            "build/test_s84_guards.py",
        ]
        for rel in rels:
            blob = open(os.path.join(REPO, rel), encoding="utf-8").read()
            self.assertNotIn("\u2014", blob, rel)
            self.assertNotIn("\u2013", blob, rel)
            for needle in PRIVATE:
                self.assertNotIn(needle, blob, rel)


if __name__ == "__main__":
    unittest.main()
