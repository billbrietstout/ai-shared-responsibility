#!/usr/bin/env python3
"""Unit tests for CI check #7 (no analytics on the OpenCRE Mapping Lab)."""
from __future__ import annotations

import importlib.util
from pathlib import Path
import shutil
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
CHECK_PATH = ROOT / "scripts" / "check_opencre_mapping_no_analytics.py"

spec = importlib.util.spec_from_file_location("check_opencre_mapping_no_analytics", CHECK_PATH)
mod = importlib.util.module_from_spec(spec)
assert spec and spec.loader
spec.loader.exec_module(mod)

FAIL = 0
PASS = 0

COPY_FILES = [
    "tools/opencre-mapping/index.html",
    "tools/opencre-mapping/changelog/index.html",
    "tools/opencre-mapping/app.js",
    "shared/components.js",
]


def check(name: str, cond: bool, detail: str = "") -> None:
    global FAIL, PASS
    if cond:
        PASS += 1
        print("PASS " + name)
    else:
        FAIL += 1
        print("FAIL " + name + ((" " + detail) if detail else ""))


def stage() -> tuple[tempfile.TemporaryDirectory[str], Path]:
    tmp = tempfile.TemporaryDirectory()
    root = Path(tmp.name)
    for rel in COPY_FILES:
        dest = root / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / rel, dest)
    return tmp, root


def remove_guard_keep_comment(components: Path) -> None:
    src = components.read_text(encoding="utf-8")
    start = src.find("(function loadAnalytics()")
    end = src.find("})();", start)
    if start < 0 or end < 0:
        raise RuntimeError("loadAnalytics IIFE not found")
    end += len("})();")
    components.write_text(src[:start] + src[end:], encoding="utf-8")


def add_inline_goatcounter(html_path: Path) -> None:
    html = html_path.read_text(encoding="utf-8")
    tag = '<script data-goatcounter="https://example.goatcounter.com/count">window.goatcounter={}</script>'
    if "</body>" in html:
        html = html.replace("</body>", tag + "</body>", 1)
    else:
        html += tag
    html_path.write_text(html, encoding="utf-8")


def main() -> int:
    clean = mod.check_tree(ROOT)
    check("CI7 passes on the committed tree", clean == [], str(clean))

    tmp, root = stage()
    try:
        remove_guard_keep_comment(root / "shared" / "components.js")
        problems = mod.check_tree(root)
        check(
            "CI7 fails when the guard is removed but the comment remains",
            len(problems) > 0,
            str(problems),
        )
    finally:
        tmp.cleanup()

    tmp, root = stage()
    try:
        add_inline_goatcounter(root / "tools" / "opencre-mapping" / "index.html")
        problems = mod.check_tree(root)
        tagged = any("GoatCounter" in item or "goatcounter" in item.lower() for item in problems)
        check(
            "CI7 fails on an inline GoatCounter tag",
            len(problems) > 0 and tagged,
            str(problems),
        )
    finally:
        tmp.cleanup()

    print(f"\n{'PASSED' if FAIL == 0 else 'FAILED'}: {PASS} passed, {FAIL} failed.")
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
