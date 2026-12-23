#!/usr/bin/env python3
"""Fail if /llm/test/ can load GoatCounter analytics."""
from __future__ import annotations

from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / "llm" / "test" / "index.html"
COMPONENTS = ROOT / "shared" / "components.js"


def main() -> int:
    html = HTML.read_text(encoding="utf-8")
    problems = []
    if "analytics.js" in html:
        problems.append("llm/test/index.html references analytics.js")
    if "gc.zgo.at" in html:
        problems.append("llm/test/index.html references gc.zgo.at")
    if "/shared/components.js" in html:
        components = COMPONENTS.read_text(encoding="utf-8")
        has_loader = "loadAnalytics" in components and "analytics.js" in components
        excludes_dir = "/llm/test" in components
        excludes_index = "/llm/test/index.html" in components
        if has_loader and not (excludes_dir and excludes_index):
            problems.append(
                "shared/components.js loads analytics without excluding "
                "/llm/test/ and /llm/test/index.html"
            )
    if problems:
        for item in problems:
            print("FAIL: " + item)
        return 1
    print("OK: /llm/test/ does not load analytics")
    return 0


if __name__ == "__main__":
    sys.exit(main())
