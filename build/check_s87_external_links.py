#!/usr/bin/env python3
"""Check static external links and detect unclassified link builders for S87."""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from typing import Iterable

from s87_external_link_utils import is_external_href

INVENTORY_PATH = Path(__file__).resolve().parent / "s87_link_builder_inventory.json"
HTML_ANCHOR_RE = re.compile(r"<\s*a(?=[\s/>])[^>]*?\bhref\s*=", re.IGNORECASE | re.DOTALL)
DOM_ANCHOR_RE = re.compile(
    r"""createElement\s*\(\s*(['"])a\1\s*\)""",
    re.IGNORECASE,
)
DOM_FACTORY_ANCHOR_RE = re.compile(
    r"""\bel\s*\(\s*(['"])a\1(?:\s*,|\s*\))""",
    re.IGNORECASE,
)
EXCLUDED_SOURCE_PATHS = {
    "build/check_s87_external_links.py",
    "build/s87_external_link_utils.py",
}
BUILDER_CLASSIFICATIONS = {
    "conditional-external",
    "internal-only",
    "download-only",
    "mixed",
}


class _LinkChecker(HTMLParser):
    def __init__(self, path: str):
        super().__init__(convert_charrefs=True)
        self.path = path
        self.issues: list[str] = []
        self.counts: Counter[str] = Counter()

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.casefold() != "a":
            return
        href_values = [value for name, value in attrs if name and name.casefold() == "href"]
        rel_values = [value for name, value in attrs if name and name.casefold() == "rel"]
        if len(href_values) > 1:
            self.issues.append(f"{self.path}:{self.getpos()[0]}: anchor has duplicate href attributes")
            return
        if not href_values or not is_external_href(href_values[0]):
            return
        line = self.getpos()[0]
        if len(rel_values) > 1:
            self.issues.append(f"{self.path}:{line}: external anchor has duplicate rel attributes")
            return
        tokens = {token.casefold() for token in (rel_values[0] or "").split()} if rel_values else set()
        if "opener" in tokens:
            self.issues.append(
                f'{self.path}:{line}: external anchor has rel="opener" and needs security review'
            )
            return
        has_noopener = "noopener" in tokens
        has_noreferrer = "noreferrer" in tokens
        if has_noopener and has_noreferrer:
            self.counts["both"] += 1
            return
        if has_noopener:
            self.counts["noopener_only"] += 1
        elif has_noreferrer:
            self.counts["noreferrer_only"] += 1
        else:
            self.counts["neither"] += 1
        missing = []
        if not has_noopener:
            missing.append("noopener")
        if not has_noreferrer:
            missing.append("noreferrer")
        self.issues.append(
            f"{self.path}:{line}: external link is missing rel value(s): {', '.join(missing)}"
        )

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.handle_starttag(tag, attrs)


class _InlineScriptCollector(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.in_inline_script = False
        self.inline_scripts: list[str] = []
        self._current: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.casefold() == "script":
            values = {name.casefold(): value for name, value in attrs if name}
            self.in_inline_script = not values.get("src")
            if self.in_inline_script:
                self._current = []

    def handle_data(self, data: str) -> None:
        if self.in_inline_script:
            self._current.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag.casefold() == "script" and self.in_inline_script:
            self.inline_scripts.append("".join(self._current))
            self._current = []
            self.in_inline_script = False


def tracked_files(root: Path) -> list[str]:
    result = subprocess.run(
        ["git", "-C", str(root), "ls-files", "-z"],
        capture_output=True,
        check=False,
    )
    if result.returncode:
        detail = result.stderr.decode("utf-8", errors="replace").strip()
        raise RuntimeError(f"git ls-files failed with exit {result.returncode}: {detail}")
    return [
        item.decode("utf-8")
        for item in result.stdout.split(b"\0")
        if item
    ]


def inspect_html(text: str, path: str) -> tuple[list[str], Counter[str]]:
    parser = _LinkChecker(path)
    parser.feed(text)
    parser.close()
    return parser.issues, parser.counts


def _candidate_counts(text: str) -> dict[str, int]:
    counts = {
        "html_anchor": len(HTML_ANCHOR_RE.findall(text)),
        "dom_anchor": len(DOM_ANCHOR_RE.findall(text)),
        "dom_factory_anchor": len(DOM_FACTORY_ANCHOR_RE.findall(text)),
    }
    return {key: value for key, value in counts.items() if value}


def _source_candidate_path(path: str) -> bool:
    if path in EXCLUDED_SOURCE_PATHS:
        return False
    if "/vendor/" in path or path.startswith("vendor/"):
        return False
    if "/tests/" in path or path.startswith(("build/test_", "scripts/test_")):
        return False
    return path.endswith((".py", ".js", ".mjs"))


def source_candidate_inventory(
    root: Path, paths: Iterable[str]
) -> dict[str, dict[str, int | str]]:
    inventory: dict[str, dict[str, int | str]] = {}
    for name in paths:
        path = Path(name)
        if _source_candidate_path(name):
            text = (root / path).read_text(encoding="utf-8")
            counts = _candidate_counts(text)
            if counts:
                inventory[name] = {
                    **counts,
                    "source_sha256": hashlib.sha256(text.encode("utf-8")).hexdigest(),
                }
        elif path.suffix.lower() == ".html" and not name.startswith(".github/"):
            text = (root / path).read_text(encoding="utf-8")
            collector = _InlineScriptCollector()
            collector.feed(text)
            collector.close()
            for index, script in enumerate(collector.inline_scripts, start=1):
                counts = _candidate_counts(script)
                if counts:
                    inventory[f"{name}#inline-script-{index}"] = {
                        **counts,
                        "source_sha256": hashlib.sha256(
                            script.encode("utf-8")
                        ).hexdigest(),
                    }
    return inventory


def check_repository(root: Path) -> tuple[list[str], Counter[str]]:
    paths = tracked_files(root)
    html_paths = [
        path for path in paths
        if path.lower().endswith(".html") and not path.startswith(".github/")
    ]
    if not html_paths:
        raise RuntimeError("git ls-files found no tracked HTML pages outside .github/")

    issues: list[str] = []
    totals: Counter[str] = Counter()
    for name in html_paths:
        try:
            text = (root / name).read_text(encoding="utf-8")
        except (OSError, UnicodeError) as exc:
            issues.append(f"{name}: cannot read tracked HTML: {exc}")
            continue
        try:
            page_issues, page_counts = inspect_html(text, name)
        except Exception as exc:
            issues.append(f"{name}: HTML parser failed: {exc}")
            continue
        issues.extend(page_issues)
        totals.update(page_counts)

    try:
        inventory_path = root / "build" / "s87_link_builder_inventory.json"
        inventory = json.loads(inventory_path.read_text(encoding="utf-8"))
        expected = inventory["sources"]
        actual = source_candidate_inventory(root, paths)
    except (OSError, UnicodeError, json.JSONDecodeError, KeyError, RuntimeError) as exc:
        issues.append(f"cannot read or build the link-builder inventory: {exc}")
        return issues, totals

    expected_counts: dict[str, dict[str, int]] = {}
    for name, record in expected.items():
        if not isinstance(record, dict):
            issues.append(f"link-builder inventory entry for {name} is not an object")
            continue
        classification = record.get("classification")
        if classification not in BUILDER_CLASSIFICATIONS:
            issues.append(
                f"link-builder inventory entry for {name} has an unknown classification"
            )
        expected_counts[name] = {
            key: value
            for key, value in record.items()
            if key in {
                "html_anchor",
                "dom_anchor",
                "dom_factory_anchor",
                "source_sha256",
            }
        }

    if actual != expected_counts:
        for name in sorted(set(actual) | set(expected)):
            if actual.get(name) != expected_counts.get(name):
                issues.append(
                    f"unclassified or changed link-builder source {name}: "
                    f"found {actual.get(name, 'none')}, "
                    f"inventory has {expected_counts.get(name, 'none')}"
                )
    return issues, totals


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--repo-root", default=".")
    args = parser.parse_args()
    root = Path(args.repo_root).resolve()
    try:
        issues, counts = check_repository(root)
    except RuntimeError as exc:
        print(f"S87_FAIL: {exc}", file=sys.stderr)
        return 1
    print(
        "S87 external HTML link counts: "
        f"both={counts['both']} noopener_only={counts['noopener_only']} "
        f"noreferrer_only={counts['noreferrer_only']} neither={counts['neither']}"
    )
    if issues:
        for issue in issues:
            print(f"S87_FAIL: {issue}", file=sys.stderr)
        return 1
    print("S87_OK: all tracked external HTML links are protected and builders are classified")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
