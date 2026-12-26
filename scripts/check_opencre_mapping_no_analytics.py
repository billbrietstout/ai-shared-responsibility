#!/usr/bin/env python3
"""Fail if /tools/opencre-mapping/ can load GoatCounter analytics."""
from __future__ import annotations

from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
PAGES = [
    ROOT / "tools" / "opencre-mapping" / "index.html",
    ROOT / "tools" / "opencre-mapping" / "changelog" / "index.html",
]
COMPONENTS = ROOT / "shared" / "components.js"
APP_JS = ROOT / "tools" / "opencre-mapping" / "app.js"


def scan_text(rel: str, text: str, problems: list[str]) -> None:
    if "analytics.js" in text:
        problems.append(rel + " references analytics.js")
    if "gc.zgo.at" in text:
        problems.append(rel + " references gc.zgo.at")


def main() -> int:
    problems = []
    for path in PAGES:
        rel = str(path.relative_to(ROOT)).replace("\\", "/")
        if not path.exists():
            problems.append(rel + " is missing")
            continue
        html = path.read_text(encoding="utf-8")
        scan_text(rel, html, problems)
        if "/shared/components.js" in html:
            components = COMPONENTS.read_text(encoding="utf-8")
            has_loader = "loadAnalytics" in components and "analytics.js" in components
            excludes_dir = "/tools/opencre-mapping" in components
            excludes_index = "/tools/opencre-mapping/index.html" in components
            if has_loader and not (excludes_dir and excludes_index):
                problems.append(
                    "shared/components.js loads analytics without excluding "
                    "/tools/opencre-mapping and /tools/opencre-mapping/index.html"
                )
    if APP_JS.exists():
        scan_text("tools/opencre-mapping/app.js", APP_JS.read_text(encoding="utf-8"), problems)
    if problems:
        unique = []
        for item in problems:
            if item not in unique:
                unique.append(item)
        for item in unique:
            print("FAIL: " + item)
        return 1
    print("OK: /tools/opencre-mapping/ does not load analytics")
    return 0


if __name__ == "__main__":
    sys.exit(main())
