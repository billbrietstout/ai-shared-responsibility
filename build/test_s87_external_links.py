#!/usr/bin/env python3
"""Regression tests for the S87 external-link checker and rel policy."""
from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import check_s87_external_links as checker  # noqa: E402
import sync_capabilities as capability_generator  # noqa: E402
import s87_external_link_utils as link_utils  # noqa: E402
from s87_external_link_utils import (  # noqa: E402
    add_external_link_rel,
    is_external_href,
    rel_attribute_for_href,
    rel_value_for_href,
)
import generate_attack_inventory_static as attack_inventory_generator  # noqa: E402

INVENTORY = HERE / "s87_link_builder_inventory.json"
INVENTORY_SHA256 = "328c0a5aea099e8223440aa923d5a29eddf05308a146db7c06c79405252ac788"
BYPASS_HREFS = (
    r"/\evil.example",
    r"\\evil.example",
    r"\/evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    "http:outside.example/path",
    "https:///outside.example/path",
    r"https:\\evil.example",
    "http:/evil.example",
    r"http:\\evil.example",
    r"http:\\evil.example\path",
    r"https://evil.example\@aisharedresponsibility.com/",
    "https:////evil.example",
)
BROWSER_CLASSIFICATION_CASES = (
    ("//evil.example", True),
    (r"/\evil.example", True),
    (r"\\evil.example", True),
    (r"\/evil.example", True),
    (" //evil.example", True),
    ("\t//evil.example", True),
    ("\n//evil.example", True),
    ("/\t/evil.example", True),
    ("/\n/evil.example", True),
    ("HTTPS://evil.example/x", True),
    ("HtTp://evil.example", True),
    (" https://evil.example/x", True),
    ("https://evil.example/x ", True),
    ("http ://evil.example", False),
    ("https: //evil.example", False),
    ("http:outside.example/path", True),
    ("https:///outside.example/path", True),
    (r"https:\\evil.example", True),
    ("http:/evil.example", True),
    ("https:/evil.example", False),
    (r"http:\\evil.example", True),
    ("http://aisharedresponsibility.com.evil.example", True),
    ("https://aisharedresponsibility.com@evil.example", True),
    ("https://evil.example@aisharedresponsibility.com", False),
    ("https://www.aisharedresponsibility.com/x", False),
    ("http://aisharedresponsibility.com/x", False),
    ("http://www.aisharedresponsibility.com/x", False),
    ("https://aisharedresponsibility.com:443/x", False),
    ("https://aisharedresponsibility.com:8443/x", False),
    ("https://AISHAREDRESPONSIBILITY.COM/x", False),
    ("https://aisharedresponsibility.com./x", True),
    ("https://aisharedresponsibility%2ecom/x", False),
    ("https://%65vil.example/x", True),
    ("https://xn--e1afmkfd.example/x", True),
    ("https://\u0430isharedresponsibility.com/x", True),
    ("javascript:alert(1)", False),
    ("data:text/html,hi", False),
    ("mailto:a@b.example", False),
    ("tel:+1555", False),
    ("blob:https://evil.example/uuid", False),
    ("/relative/path", False),
    ("relative/path", False),
    ("#fragment", False),
    ("", False),
    ("https://evil.example/x", True),
    ("http://evil.example/x", True),
    ("//aisharedresponsibility.com/x", False),
    (r"https://evil.example\@aisharedresponsibility.com/", True),
    ("https:evil.example", False),
    ("HTTPS:evil.example", False),
    (r"http:\\evil.example\path", True),
    ("https:////evil.example", True),
    ("https:/\t/evil.example", True),
)


def run_checker_in_fixture(
    markup: str, env: dict[str, str] | None = None
) -> subprocess.CompletedProcess[str]:
    with tempfile.TemporaryDirectory(prefix="s87-link-fixture-") as temporary:
        root = Path(temporary)
        (root / "build").mkdir()
        (root / "build" / "s87_link_builder_inventory.json").write_text(
            json.dumps({"sources": {}}, indent=2) + "\n",
            encoding="utf-8",
        )
        (root / "index.html").write_text(markup, encoding="utf-8")
        subprocess.run(["git", "init", "-q", str(root)], check=True)
        subprocess.run(
            ["git", "-C", str(root), "add", "index.html", "build/s87_link_builder_inventory.json"],
            check=True,
        )
        return subprocess.run(
            [
                sys.executable,
                str(HERE / "check_s87_external_links.py"),
                "--repo-root",
                str(root),
            ],
            capture_output=True,
            text=True,
            check=False,
            env=env,
        )


def run_checker_without_tracked_html() -> subprocess.CompletedProcess[str]:
    with tempfile.TemporaryDirectory(prefix="s87-no-html-fixture-") as temporary:
        root = Path(temporary)
        (root / "build").mkdir()
        (root / "build" / "s87_link_builder_inventory.json").write_text(
            json.dumps({"sources": {}}, indent=2) + "\n",
            encoding="utf-8",
        )
        (root / "README.md").write_text("No tracked HTML here.\n", encoding="utf-8")
        subprocess.run(["git", "init", "-q", str(root)], check=True)
        subprocess.run(
            [
                "git",
                "-C",
                str(root),
                "add",
                "README.md",
                "build/s87_link_builder_inventory.json",
            ],
            check=True,
        )
        return subprocess.run(
            [
                sys.executable,
                str(HERE / "check_s87_external_links.py"),
                "--repo-root",
                str(root),
            ],
            capture_output=True,
            text=True,
            check=False,
        )


def run_checker_with_unreadable_html() -> subprocess.CompletedProcess[str]:
    with tempfile.TemporaryDirectory(prefix="s87-unreadable-fixture-") as temporary:
        root = Path(temporary)
        (root / "build").mkdir()
        (root / "build" / "s87_link_builder_inventory.json").write_text(
            json.dumps({"sources": {}}, indent=2) + "\n",
            encoding="utf-8",
        )
        (root / "missing.html").symlink_to(root / "not-present.html")
        subprocess.run(["git", "init", "-q", str(root)], check=True)
        subprocess.run(
            [
                "git",
                "-C",
                str(root),
                "add",
                "missing.html",
                "build/s87_link_builder_inventory.json",
            ],
            check=True,
        )
        return subprocess.run(
            [
                sys.executable,
                str(HERE / "check_s87_external_links.py"),
                "--repo-root",
                str(root),
            ],
            capture_output=True,
            text=True,
            check=False,
        )


def operating_model_link_markup(href: str) -> str:
    """Execute the real operating-models builder block with a tiny DOM stub."""
    source_path = ROOT / "operating-models" / "index.html"
    node_program = r"""
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync(process.argv[1], "utf8");

function matchingBrace(text, openIndex) {
  let depth = 0;
  let quote = "";
  let escaped = false;
  for (let i = openIndex; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "{") depth += 1;
    else if (ch === "}" && --depth === 0) return i;
  }
  throw new Error("unclosed JavaScript block");
}

const functionStart = source.indexOf("function isExternalModelHref(");
if (functionStart < 0) throw new Error("external URL classifier is missing");
const functionOpen = source.indexOf("{", functionStart);
const functionEnd = matchingBrace(source, functionOpen);
const classifierSource = source.slice(functionStart, functionEnd + 1);

const loopStart = source.indexOf('root.querySelectorAll("a[data-url]")');
if (loopStart < 0) throw new Error("data-url link builder is missing");
const arrow = source.indexOf("=>", loopStart);
const loopOpen = source.indexOf("{", arrow);
const loopEnd = matchingBrace(source, loopOpen);
const loopClose = source.indexOf(");", loopEnd);
if (loopClose < 0) throw new Error("data-url link builder block is incomplete");
const loopSource = source.slice(loopStart, loopClose + 2);

const base = "https://aisharedresponsibility.com/operating-models/";
const context = { window: { location: { href: base } }, URL };
const isExternalModelHref = vm.runInNewContext(
  classifierSource + "\nisExternalModelHref;",
  context
);
const attrs = { "data-url": process.argv[2] };
const relValues = new Set();
const anchor = {
  getAttribute(name) { return attrs[name] ?? null; },
  setAttribute(name, value) { attrs[name] = value; },
  removeAttribute(name) { delete attrs[name]; },
  relList: { add(...values) { values.forEach((value) => relValues.add(value)); } }
};
const root = {
  querySelectorAll(selector) {
    if (selector !== "a[data-url]") throw new Error("unexpected selector");
    return [anchor];
  }
};
vm.runInNewContext(loopSource, { root, isExternalModelHref });
const href = String(attrs.href || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;");
const rel = relValues.size
  ? ' rel="' + [...relValues].join(" ") + '"'
  : "";
process.stdout.write('<a href="' + href + '"' + rel + '>Source</a>');
"""
    result = subprocess.run(
        [
            "node",
            "-e",
            node_program,
            str(source_path),
            href,
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode:
        raise AssertionError(
            f"operating-models builder fixture failed: {result.stderr.strip()}"
        )
    return result.stdout


def shared_footer_markup() -> str:
    """Render the shared footer component with its actual configured links."""
    source_path = ROOT / "shared" / "components.js"
    node_program = r"""
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync(process.argv[1], "utf8");
class HTMLElement {}
const context = {
  HTMLElement,
  URL,
  location: { pathname: "/" },
  window: { location: { href: "https://aisharedresponsibility.com/" } },
  document: {
    querySelector() { return null; },
    createElement() { return { dataset: {} }; },
    head: { appendChild() {} }
  },
  customElements: { define() {} }
};
const Footer = vm.runInNewContext(source + "\nSiteFooter;", context);
const footer = new Footer();
footer.connectedCallback();
process.stdout.write(footer.innerHTML);
"""
    result = subprocess.run(
        ["node", "-e", node_program, str(source_path)],
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode:
        raise AssertionError(f"shared footer fixture failed: {result.stderr.strip()}")
    return result.stdout


class S87ExternalLinkTests(unittest.TestCase):
    def test_external_host_classification(self):
        for href in (
            "https://example.invalid/path",
            "http://example.invalid/path",
            "//example.invalid/path",
            "https://aisharedresponsibility.com.evil.invalid/",
        ):
            with self.subTest(href=href):
                self.assertTrue(is_external_href(href))

    def test_browser_normalized_web_forms_fail_closed(self):
        for href in (
            "http:outside.example/path",
            "https:///outside.example/path",
            "\x00http://outside.example/path",
            r"\\outside.example/path",
            r"\/outside.example/path",
            r"/\outside.example/path",
        ):
            with self.subTest(href=href):
                self.assertTrue(is_external_href(href))
                self.assertEqual(
                    rel_attribute_for_href(href),
                    ' rel="noopener noreferrer"',
                )
                self.assertIn(
                    'rel="noopener noreferrer"',
                    add_external_link_rel(f'<a href="{href}">external</a>'),
                )

    def test_classifier_and_generator_match_browser_example_table(self):
        for href, expected_external in BROWSER_CLASSIFICATION_CASES:
            with self.subTest(href=href):
                self.assertEqual(is_external_href(href), expected_external)
                markup = f'<a href="{href}">fixture</a>'
                updated = add_external_link_rel(markup)
                if expected_external:
                    self.assertIn('rel="noopener noreferrer"', updated)
                else:
                    self.assertEqual(updated, markup)

    def test_resolver_requires_node_and_has_no_urlsplit_fallback(self):
        source = (HERE / "s87_external_link_utils.py").read_text(encoding="utf-8")
        self.assertIn('["node", "-e", NODE_URL_RESOLVER]', source)
        self.assertNotIn("urlsplit", source)
        with mock.patch.object(
            link_utils.subprocess,
            "run",
            side_effect=FileNotFoundError("node is unavailable"),
        ):
            with self.assertRaisesRegex(RuntimeError, "Node WHATWG URL resolver"):
                link_utils.is_external_href("https://node-unavailable.invalid/")

    def test_internal_and_non_web_destinations_are_not_external(self):
        for href in (
            "/tools/",
            "#section",
            "https://aisharedresponsibility.com/path",
            "HTTPS://WWW.AISHAREDRESPONSIBILITY.COM/path",
            "mailto:person@example.invalid",
            "tel:+15555550123",
            "blob:https://aisharedresponsibility.com/uuid",
            "data:application/json,%7B%7D",
            "downloads/report.json",
        ):
            with self.subTest(href=href):
                self.assertFalse(is_external_href(href))

    def test_opener_rel_is_reported_for_security_review(self):
        result = run_checker_in_fixture(
            '<a href="https://example.invalid/" rel="opener noopener noreferrer">out</a>'
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('rel="opener"', result.stderr)

    def test_merge_preserves_extra_rel_and_does_not_duplicate_values(self):
        self.assertEqual(
            rel_value_for_href("https://example.invalid/", "nofollow noopener"),
            "nofollow noopener noreferrer",
        )
        self.assertEqual(
            rel_value_for_href("https://example.invalid/", "NOOPENER noreferrer nofollow"),
            "NOOPENER noreferrer nofollow",
        )
        self.assertEqual(
            rel_attribute_for_href("https://aisharedresponsibility.com/", "nofollow"),
            ' rel="nofollow"',
        )

    def test_external_link_fixtures_fail_closed(self):
        invalid = (
            '<a href="https://example.invalid/">no rel</a>',
            '<a href="https://example.invalid/" rel="noopener">one value</a>',
            '<a href="https://example.invalid/" rel="noreferrer">other value</a>',
            '<a href="https://example.invalid/" rel="noopener-noreferrer">compound value</a>',
            '<a href="https://example.invalid/noopener/noreferrer">words in href</a>',
            '<a href="//example.invalid/">protocol relative</a>',
        )
        for markup in invalid:
            with self.subTest(markup=markup):
                result = run_checker_in_fixture(markup)
                self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
                self.assertIn("S87_FAIL:", result.stderr)

    def test_checker_rejects_browser_normalized_web_forms_without_rel(self):
        for href in (
            "http:outside.example/path",
            "https:///outside.example/path",
            "\x00http://outside.example/path",
            r"\\outside.example/path",
            r"\/outside.example/path",
            r"/\outside.example/path",
        ):
            with self.subTest(href=href):
                result = run_checker_in_fixture(f'<a href="{href}">external</a>')
                self.assertNotEqual(
                    result.returncode,
                    0,
                    "checker accepted an unprotected browser-external URL:\n"
                    + result.stdout
                    + result.stderr,
                )
                self.assertIn("missing rel value(s): noopener, noreferrer", result.stderr)

    def test_checker_rejects_all_bypass_forms_and_rel_variants(self):
        cases = (*BYPASS_HREFS, "http&colon;outside.example/path")
        for href in cases:
            fixtures = (
                f'<a href="{href}">no rel</a>',
                f'<a href="{href}" rel="noopener">noopener only</a>',
                f'<a href="{href}" target="_blank" rel="noopener">blank</a>',
            )
            for markup in fixtures:
                with self.subTest(href=href, markup=markup):
                    result = run_checker_in_fixture(markup)
                    self.assertNotEqual(
                        result.returncode,
                        0,
                        "checker accepted an unprotected browser-external URL:\n"
                        + result.stdout
                        + result.stderr,
                    )
                    self.assertIn("S87_FAIL:", result.stderr)
                    self.assertIn("index.html:1", result.stderr)

    def test_checker_fails_closed_when_node_resolver_fails(self):
        with tempfile.TemporaryDirectory(prefix="s87-node-failure-") as temporary:
            node_dir = Path(temporary)
            fake_node = node_dir / "node"
            fake_node.write_text(
                "#!/bin/sh\nprintf 'simulated Node failure\\n' >&2\nexit 23\n",
                encoding="utf-8",
            )
            fake_node.chmod(0o755)
            env = os.environ.copy()
            env["PATH"] = str(node_dir) + os.pathsep + env.get("PATH", "")
            result = run_checker_in_fixture(
                '<a href="https://outside.example.invalid/">external</a>',
                env=env,
            )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Node WHATWG URL resolver failed", result.stderr)

    def test_resolver_rejects_unexpected_node_output_and_checker_fails_closed(self):
        with tempfile.TemporaryDirectory(prefix="s87-node-garbage-") as temporary:
            node_dir = Path(temporary)
            fake_node = node_dir / "node"
            fake_node.write_text(
                "#!/bin/sh\nprintf 'maybe\\n'\nexit 0\n",
                encoding="utf-8",
            )
            fake_node.chmod(0o755)
            env = os.environ.copy()
            env["PATH"] = str(node_dir) + os.pathsep + env.get("PATH", "")
            href = f"https://unexpected-node-output-{node_dir.name}.invalid/"

            link_utils._is_external_href_with_node.cache_clear()
            try:
                with mock.patch.dict(os.environ, {"PATH": env["PATH"]}):
                    with self.assertRaisesRegex(
                        RuntimeError, "Node WHATWG URL resolver returned unexpected output"
                    ):
                        is_external_href(href)
            finally:
                link_utils._is_external_href_with_node.cache_clear()

            result = run_checker_in_fixture(
                '<a href="https://checker-garbage-output.invalid/">external</a>',
                env=env,
            )

        self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("Node WHATWG URL resolver returned unexpected output", result.stderr)

    def test_resolver_timeout_is_enforced_with_a_shortened_test_timeout(self):
        with tempfile.TemporaryDirectory(prefix="s87-node-timeout-") as temporary:
            node_dir = Path(temporary)
            fake_node = node_dir / "node"
            fake_node.write_text(
                "#!/bin/sh\nsleep 1\nprintf '1'\nexit 0\n",
                encoding="utf-8",
            )
            fake_node.chmod(0o755)
            href = f"https://slow-node-{node_dir.name}.invalid/"
            original_run = subprocess.run
            shortened_timeouts: list[float] = []

            def run_with_shortened_timeout(*args, **kwargs):
                command = args[0] if args else kwargs.get("args")
                if (
                    command
                    and command[0] == "node"
                    and kwargs.get("timeout") == 10
                ):
                    kwargs["timeout"] = 0.25
                    shortened_timeouts.append(0.25)
                return original_run(*args, **kwargs)

            link_utils._is_external_href_with_node.cache_clear()
            started = time.monotonic()
            try:
                with mock.patch.dict(
                    os.environ,
                    {"PATH": str(node_dir) + os.pathsep + os.environ.get("PATH", "")},
                ):
                    with mock.patch.object(
                        link_utils.subprocess,
                        "run",
                        side_effect=run_with_shortened_timeout,
                    ):
                        with self.assertRaisesRegex(
                            RuntimeError, "Node WHATWG URL resolver could not run"
                        ):
                            is_external_href(href)
            finally:
                link_utils._is_external_href_with_node.cache_clear()
            elapsed = time.monotonic() - started

        self.assertEqual(shortened_timeouts, [0.25])
        self.assertLess(elapsed, 5.0, f"timeout test took {elapsed:.2f}s")

    def test_rewriter_is_idempotent_for_each_browser_bypass_form(self):
        for href in BYPASS_HREFS:
            with self.subTest(href=href):
                markup = f'<a href="{href}">external</a>'
                once = add_external_link_rel(markup)
                self.assertIn('rel="noopener noreferrer"', once)
                self.assertEqual(add_external_link_rel(once), once)

    def test_s87_ci_step_is_present_and_cannot_be_skipped(self):
        workflow = (ROOT / ".github" / "workflows" / "verify.yml").read_text(
            encoding="utf-8"
        )
        marker = "      - name: External links use noopener and noreferrer (S87)"
        test_command = "          python3 build/test_s87_external_links.py"
        checker_command = (
            "          python3 build/check_s87_external_links.py --repo-root ."
        )
        expected = "\n".join(
            (
                marker,
                "        run: |",
                test_command,
                checker_command,
            )
        )

        def step_for(text):
            start = text.find(marker)
            if start < 0 or text.find(marker, start + len(marker)) >= 0:
                return None
            end = text.find("\n      - name:", start + len(marker))
            return text[start:] if end < 0 else text[start:end]

        def is_exact_fail_closed_step(text):
            step = step_for(text)
            return (
                step is not None
                and step.rstrip() == expected
                and "||" not in step
                and re.search(r"(?m)^\s*(?:if|continue-on-error)\s*:", step)
                is None
            )

        self.assertTrue(is_exact_fail_closed_step(workflow), "S87 CI step differs")
        mutations = (
            (
                "logical-or",
                workflow.replace(
                    checker_command,
                    checker_command + " || exit 0",
                    1,
                ),
            ),
            (
                "continue-on-error",
                workflow.replace(
                    marker,
                    marker + "\n        continue-on-error: true",
                    1,
                ),
            ),
            (
                "if",
                workflow.replace(marker, marker + "\n        if: always()", 1),
            ),
            (
                "unexpected run line",
                workflow.replace(
                    checker_command,
                    checker_command + "\n          echo ignored",
                    1,
                ),
            ),
        )
        for name, mutated in mutations:
            with self.subTest(mutation=name):
                self.assertFalse(is_exact_fail_closed_step(mutated))
        self.assertIn('node-version: "22"', workflow)

    def test_valid_and_internal_link_fixtures_pass(self):
        markup = """<!doctype html>
        <a href="https://example.invalid/" rel="nofollow noopener noreferrer">external</a>
        <a href="https://aisharedresponsibility.com/path">site</a>
        <a href="/relative/">relative</a>
        <a href="mailto:person@example.invalid">mail</a>
        <a href="/download.json" download>download</a>
        """
        result = run_checker_in_fixture(markup)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_rewriter_preserves_other_attributes_and_is_idempotent(self):
        markup = '<a class="sample" href="https://example.invalid/" rel="nofollow noopener">out</a>'
        updated = add_external_link_rel(markup)
        self.assertEqual(
            updated,
            '<a class="sample" href="https://example.invalid/" rel="nofollow noopener noreferrer">out</a>',
        )
        self.assertEqual(add_external_link_rel(updated), updated)

    def test_rewriter_leaves_internal_links_unchanged(self):
        markup = '<a href="https://aisharedresponsibility.com/path">site</a>'
        self.assertEqual(add_external_link_rel(markup), markup)

    def test_checker_fails_when_git_file_list_is_unavailable(self):
        with tempfile.TemporaryDirectory(prefix="s87-not-git-") as temporary:
            result = subprocess.run(
                [
                    sys.executable,
                    str(HERE / "check_s87_external_links.py"),
                    "--repo-root",
                    temporary,
                ],
                capture_output=True,
                text=True,
                check=False,
            )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("git ls-files failed", result.stderr)

    def test_checker_fails_when_no_tracked_html_exists(self):
        result = run_checker_without_tracked_html()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("found no tracked HTML pages", result.stderr)

    def test_checker_fails_when_a_tracked_html_file_cannot_be_read(self):
        result = run_checker_with_unreadable_html()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("cannot read tracked HTML", result.stderr)

    def test_checker_fails_for_an_unclassified_link_builder(self):
        result = run_checker_in_fixture(
            '<script>const link = document.createElement("a");</script>'
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("unclassified or changed link-builder", result.stderr)

    def test_candidate_scanner_covers_markup_and_dom_builders(self):
        counts = checker._candidate_counts(
            """const markup = '<a href="' + destination + '">x</a>';
            const link = document.createElement("a");
            const built = el("a", "class-name");"""
        )
        self.assertEqual(
            counts,
            {"html_anchor": 1, "dom_anchor": 1, "dom_factory_anchor": 1},
        )

    def test_generator_output_passes_and_missing_noreferrer_fails(self):
        fixture = {
            "catalogs": {
                "s87-fixture": {
                    "name": "S87 fixture",
                    "version": "1.0",
                    "released": "2026-12-30",
                    "source_url": "https://outside.example.invalid/catalog",
                    "retrieved_on": "2026-12-30",
                }
            }
        }
        good_markup = attack_inventory_generator.catalog_rows(fixture)
        good_result = run_checker_in_fixture(good_markup)
        self.assertEqual(
            good_result.returncode,
            0,
            good_result.stdout + good_result.stderr,
        )

        original_helper = attack_inventory_generator.add_external_link_rel
        try:
            attack_inventory_generator.add_external_link_rel = (
                lambda markup: original_helper(markup).replace(
                    'rel="noopener noreferrer"', 'rel="noopener"'
                )
            )
            broken_generated_markup = attack_inventory_generator.catalog_rows(fixture)
        finally:
            attack_inventory_generator.add_external_link_rel = original_helper
        broken_result = run_checker_in_fixture(broken_generated_markup)
        self.assertNotEqual(broken_result.returncode, 0)
        self.assertIn("missing rel value(s): noreferrer", broken_result.stderr)

    def test_generator_protects_browser_normalized_web_forms(self):
        for href in (
            "http:outside.example/path",
            "https:///outside.example/path",
            r"\\outside.example/path",
            r"\/outside.example/path",
            r"/\outside.example/path",
        ):
            with self.subTest(href=href):
                fixture = {
                    "catalogs": {
                        "s87-fixture": {
                            "name": "S87 fixture",
                            "version": "1.0",
                            "released": "2026-12-30",
                            "source_url": href,
                            "retrieved_on": "2026-12-30",
                        }
                    }
                }
                markup = attack_inventory_generator.catalog_rows(fixture)
                self.assertIn(
                    f'href="{href}" rel="noopener noreferrer"',
                    markup,
                )
                checked = run_checker_in_fixture(markup)
                self.assertEqual(
                    checked.returncode,
                    0,
                    checked.stdout + checked.stderr,
                )

    def test_capability_generator_uses_destination_for_rel_values(self):
        common = {
            "execution_mode": "llm_workflow",
            "intents": ["example intent"],
            "required_inputs": ["example input"],
            "outputs": ["example output"],
            "limitations": "Example limitation.",
        }
        rows = [
            {
                **common,
                "id": "external",
                "title": "External destination",
                "url": "https://outside.example.invalid/page",
                "prompt_pack_url": "https://outside.example.invalid/pack.json",
            },
            {
                **common,
                "id": "internal",
                "title": "Internal destination",
                "url": "https://aisharedresponsibility.com/internal/",
                "prompt_pack_url": "https://aisharedresponsibility.com/internal/pack.json",
            },
        ]
        markup = capability_generator.render_directory(rows)
        self.assertIn(
            'href="https://outside.example.invalid/page" rel="noopener noreferrer"',
            markup,
        )
        self.assertIn(
            'href="https://outside.example.invalid/pack.json" rel="noopener noreferrer"',
            markup,
        )
        self.assertIn(
            'href="https://aisharedresponsibility.com/internal/">Internal destination',
            markup,
        )
        self.assertIn(
            'href="https://aisharedresponsibility.com/internal/pack.json">Prompt pack',
            markup,
        )
        checked = run_checker_in_fixture(markup)
        self.assertEqual(checked.returncode, 0, checked.stdout + checked.stderr)

    def test_browser_builder_external_and_internal_output(self):
        internal = operating_model_link_markup(
            "https://aisharedresponsibility.com/tapestry/controls/"
        )
        self.assertNotIn(" rel=", internal)
        self.assertEqual(
            run_checker_in_fixture(internal).returncode,
            0,
        )
        for href in (
            "https://outside.example.invalid/source",
            "http:outside.example/path",
            "https:///outside.example/path",
            r"\\outside.example/path",
            r"\/outside.example/path",
            r"/\outside.example/path",
        ):
            with self.subTest(href=href):
                external = operating_model_link_markup(href)
                self.assertIn('rel="noopener noreferrer"', external)
                self.assertEqual(
                    run_checker_in_fixture(external).returncode,
                    0,
                )
                broken = external.replace(
                    'rel="noopener noreferrer"', 'rel="noopener"', 1
                )
                broken_result = run_checker_in_fixture(broken)
                self.assertNotEqual(broken_result.returncode, 0)
                self.assertIn(
                    "missing rel value(s): noreferrer",
                    broken_result.stderr,
                )

    def test_shared_footer_renders_external_rel_and_leaves_internal_links_alone(self):
        markup = shared_footer_markup()
        self.assertIn(
            'href="https://github.com/billbrietstout/ai-shared-responsibility" '
            'target="_blank" rel="noopener noreferrer"',
            markup,
        )
        self.assertIn(
            'href="https://www.linkedin.com/in/billstout/" '
            'rel="noopener noreferrer"',
            markup,
        )
        self.assertIn('href="/about/">Apache-2.0</a>', markup)
        self.assertEqual(
            run_checker_in_fixture(markup).returncode,
            0,
        )

    def test_builder_inventory_is_pinned(self):
        digest = hashlib.sha256(INVENTORY.read_bytes()).hexdigest()
        self.assertEqual(digest, INVENTORY_SHA256)
        inventory = json.loads(INVENTORY.read_text(encoding="utf-8"))
        self.assertEqual(inventory["version"], 1)
        self.assertEqual(len(inventory["sources"]), 35)
        self.assertEqual(
            inventory["sources"][
                "operating-models/index.html#inline-script-2"
            ]["classification"],
            "conditional-external",
        )


if __name__ == "__main__":
    unittest.main()
