#!/usr/bin/env python3
"""Fail if /tools/opencre-mapping/ can load GoatCounter analytics."""
from __future__ import annotations

from pathlib import Path
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
PAGES_DIR = Path("tools") / "opencre-mapping"
COMPONENTS = Path("shared") / "components.js"
APP_JS = PAGES_DIR / "app.js"

SCRIPT_TAG_RE = re.compile(r"<script\b([^>]*)>(.*?)</script>", re.I | re.S)
OPEN_SCRIPT_RE = re.compile(r"<script\b([^>]*)>", re.I)
GOAT_RE = re.compile(r"goatcounter", re.I)

_GUARD_EVAL = r"""
"use strict";
const fs = require("fs");
const src = fs.readFileSync(process.argv[2], "utf8");
const pathname = process.argv[3];
let loaded = false;
const location = { pathname: pathname };
const document = {
  querySelector: function () { return null; },
  createElement: function () {
    return { src: "", dataset: {} };
  },
  head: {
    appendChild: function (el) {
      if (el && String(el.src).indexOf("analytics.js") !== -1) loaded = true;
    }
  }
};
function HTMLElement() {}
const customElements = { define: function () {} };
try {
  const run = new Function("location", "document", "HTMLElement", "customElements", src);
  run(location, document, HTMLElement, customElements);
  process.stdout.write(loaded ? "loaded" : "blocked");
} catch (err) {
  process.stdout.write("error");
}
"""


def scan_text(rel: str, text: str, problems: list[str]) -> None:
    if "analytics.js" in text:
        problems.append(rel + " references analytics.js")
    if "gc.zgo.at" in text:
        problems.append(rel + " references gc.zgo.at")


def html_script_has_goatcounter(html: str) -> bool:
    if re.search(r"data-goatcounter", html, re.I):
        return True
    for match in SCRIPT_TAG_RE.finditer(html):
        blob = (match.group(1) or "") + " " + (match.group(2) or "")
        if GOAT_RE.search(blob):
            return True
    for match in OPEN_SCRIPT_RE.finditer(html):
        if GOAT_RE.search(match.group(1) or ""):
            return True
    return False


def page_files(root: Path) -> list[Path]:
    base = root / PAGES_DIR
    out: list[Path] = []
    if not base.exists():
        return out
    for path in sorted(base.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(base).as_posix()
        parts = rel.split("/")
        if "node_modules" in parts or parts[0] == "tests":
            continue
        if path.suffix.lower() in {".html", ".js"}:
            out.append(path)
    return out


def eval_guard(components_path: Path, pathname: str) -> str:
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as fh:
        fh.write(_GUARD_EVAL)
        helper = fh.name
    try:
        proc = subprocess.run(
            ["node", helper, str(components_path), pathname],
            capture_output=True,
            text=True,
            check=False,
        )
        out = (proc.stdout or "").strip()
        if proc.returncode != 0 or out not in {"loaded", "blocked", "error"}:
            return "error"
        return out
    finally:
        Path(helper).unlink(missing_ok=True)


def check_guard_logic(root: Path, problems: list[str]) -> None:
    components = root / COMPONENTS
    rel = COMPONENTS.as_posix()
    if not components.exists():
        problems.append(rel + " is missing")
        return
    mapping_paths = [
        "/tools/opencre-mapping",
        "/tools/opencre-mapping/",
        "/tools/opencre-mapping/index.html",
        "/tools/opencre-mapping/changelog/",
    ]
    for pathname in mapping_paths:
        outcome = eval_guard(components, pathname)
        if outcome != "blocked":
            problems.append(
                rel
                + " live analytics guard does not block "
                + pathname
                + " (outcome "
                + outcome
                + ")"
            )
    other = eval_guard(components, "/framework/")
    if other != "loaded":
        problems.append(
            rel
            + " live analytics loader is missing or does not run on other pages"
            + " (outcome "
            + other
            + ")"
        )


def check_tree(root: Path) -> list[str]:
    problems: list[str] = []
    files = page_files(root)
    if not files:
        problems.append("tools/opencre-mapping/ page files are missing")
    for path in files:
        rel = path.relative_to(root).as_posix()
        text = path.read_text(encoding="utf-8")
        scan_text(rel, text, problems)
        if path.suffix.lower() == ".html" and html_script_has_goatcounter(text):
            problems.append(rel + " contains a GoatCounter tag or script reference")
        if path.suffix.lower() == ".js" and GOAT_RE.search(text):
            problems.append(rel + " contains a GoatCounter reference")
    app_js = root / APP_JS
    if app_js.exists() and app_js not in files:
        scan_text(APP_JS.as_posix(), app_js.read_text(encoding="utf-8"), problems)
    check_guard_logic(root, problems)
    unique: list[str] = []
    for item in problems:
        if item not in unique:
            unique.append(item)
    return unique


def main() -> int:
    problems = check_tree(ROOT)
    if problems:
        for item in problems:
            print("FAIL: " + item)
        return 1
    print("OK: /tools/opencre-mapping/ does not load analytics")
    return 0


if __name__ == "__main__":
    sys.exit(main())
