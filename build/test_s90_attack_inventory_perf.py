#!/usr/bin/env python3
"""Guard the Attack Inventory page size and deferred-rendering contract."""

from __future__ import annotations

from html.parser import HTMLParser
from pathlib import Path
import sys
import unittest

MAX_PAGE_BYTES = 350_000
MAX_HTML_ELEMENTS = 4_800
PAGE = "framework/attack-inventory/index.html"
REQUIRED_INPUTS = (
    PAGE,
    "data/attack-inventory.json",
    "data/threats.json",
)

STYLE_MARKERS = (
    "@media screen {",
    "html.inventory-defer .threat-entry",
    "content-visibility: auto;",
    "contain-intrinsic-size: auto 1100px;",
    "@media screen and (max-width: 760px)",
    "html.inventory-defer #inv-body tr[id]",
    "contain-intrinsic-size: auto 900px;",
)
SCRIPT_MARKERS = (
    'function full() { root.classList.remove("inventory-defer"); }',
    "window.__srfIncomingQ",
    "u.origin === location.origin && u.pathname === location.pathname && u.hash",
    'window.addEventListener("hashchange"',
    'window.addEventListener("popstate"',
)


class StartTagCounter(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.count = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.count += 1

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.count += 1


def count_start_tags(markup: str) -> int:
    parser = StartTagCounter()
    parser.feed(markup)
    parser.close()
    return parser.count


def check_page(page_bytes: bytes | None) -> tuple[list[str], int, int]:
    errors: list[str] = []
    if page_bytes is None:
        return ["page file is missing"], 0, 0

    byte_count = len(page_bytes)
    if byte_count > MAX_PAGE_BYTES:
        errors.append(
            f"page is {byte_count:,} bytes, over the {MAX_PAGE_BYTES:,} byte limit"
        )

    try:
        markup = page_bytes.decode("utf-8")
    except UnicodeDecodeError as exc:
        errors.append(f"page is not valid UTF-8: {exc}")
        return errors, 0, byte_count

    element_count = count_start_tags(markup)
    if element_count > MAX_HTML_ELEMENTS:
        errors.append(
            f"page has {element_count:,} HTML start tags, over the "
            f"{MAX_HTML_ELEMENTS:,} element limit"
        )

    for marker in STYLE_MARKERS:
        if marker not in markup:
            errors.append(f"deferred rendering style is missing: {marker}")

    for marker in SCRIPT_MARKERS:
        if marker not in markup:
            errors.append(f"rendering restore script is missing: {marker}")

    url_state = markup.find('<script src="/shared/url-state.js')
    restore = markup.find(SCRIPT_MARKERS[0])
    head_close = markup.find("</head>")
    if not (0 <= url_state < restore < head_close):
        errors.append("rendering restore script must follow url-state.js in the head")

    return errors, element_count, byte_count


def check_sources(files: dict[str, bytes | None]) -> tuple[list[str], int, int]:
    missing = [rel for rel in REQUIRED_INPUTS if files.get(rel) is None]
    if missing:
        return [f"required input is missing: {rel}" for rel in missing], 0, 0
    return check_page(files[PAGE])  # type: ignore[arg-type]


def read_sources(repo_root: Path) -> dict[str, bytes | None]:
    files: dict[str, bytes | None] = {}
    for rel in REQUIRED_INPUTS:
        path = repo_root / rel
        try:
            files[rel] = path.read_bytes()
        except OSError:
            files[rel] = None
    return files


class AttackInventoryPerformanceGuardTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.page = Path(__file__).resolve().parents[1] / PAGE
        cls.valid = cls.page.read_bytes()

    def test_current_page_passes(self) -> None:
        errors, count, byte_count = check_page(self.valid)
        self.assertEqual(errors, [])
        self.assertLessEqual(byte_count, MAX_PAGE_BYTES)
        self.assertLessEqual(count, MAX_HTML_ELEMENTS)

    def test_page_over_byte_limit_fails(self) -> None:
        oversized = self.valid + b" " * (MAX_PAGE_BYTES + 1 - len(self.valid))
        errors, _, _ = check_page(oversized)
        self.assertTrue(any("byte limit" in error for error in errors))

    def test_page_over_element_limit_fails(self) -> None:
        oversized = b"<span></span>" * (MAX_HTML_ELEMENTS + 1)
        errors, count, _ = check_page(oversized)
        self.assertGreater(count, MAX_HTML_ELEMENTS)
        self.assertTrue(any("element limit" in error for error in errors))

    def test_missing_deferred_style_fails(self) -> None:
        changed = self.valid.replace(
            b"html.inventory-defer .threat-entry", b"html.inventory-later .threat-entry", 1
        )
        errors, _, _ = check_page(changed)
        self.assertTrue(any("deferred rendering style is missing" in e for e in errors))

    def test_missing_restore_script_fails(self) -> None:
        changed = self.valid.replace(
            b'function full() { root.classList.remove("inventory-defer"); }',
            b"function full() { return; }",
            1,
        )
        errors, _, _ = check_page(changed)
        self.assertTrue(any("rendering restore script is missing" in e for e in errors))

    def test_missing_page_fails(self) -> None:
        errors, _, _ = check_page(None)
        self.assertIn("page file is missing", errors)

    def test_each_required_input_missing_fails(self) -> None:
        complete = {rel: b"present" for rel in REQUIRED_INPUTS}
        complete[PAGE] = self.valid
        for missing in REQUIRED_INPUTS:
            with self.subTest(missing=missing):
                incomplete = dict(complete)
                incomplete[missing] = None
                errors, _, _ = check_sources(incomplete)
                self.assertTrue(any(missing in error for error in errors))


def main() -> int:
    repo_root = Path(__file__).resolve().parents[1]
    errors, element_count, byte_count = check_sources(read_sources(repo_root))
    if errors:
        for error in errors:
            print(f"FAIL: {error}")
        return 1

    print(
        f"Attack Inventory performance guard: {byte_count:,} bytes, "
        f"{element_count:,} HTML start tags"
    )
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(
        AttackInventoryPerformanceGuardTests
    )
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    return 0 if result.wasSuccessful() else 1


if __name__ == "__main__":
    sys.exit(main())
