#!/usr/bin/env python3
"""Fail if served HTML or JS writes visitor-typed text into the URL.

S71: typed search must stay in the page. Query-string logging of visitor
input is not allowed. Non-typed list filters such as ?scope=all may remain.

Each exception is named here with a reason. Do not add a path unless the
page is forbidden from loading analytics or the write is not visitor input.
"""
from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_REPO = os.path.dirname(HERE)

HTML_JS_EXT = {".html", ".htm", ".js", ".mjs", ".cjs"}

# relpath -> reason. Keep this list short.
EXCEPTIONS = {
    "llm/test/index.html": (
        "This page puts typed queries in ?q= by design and must never load "
        "GoatCounter, because the page-count script sends location.search "
        "(Bill Stout, December 22, 2026)."
    ),
}

SKIP_PREFIXES = (
    "node_modules/",
    "shared/vendor/",
)

WRITE_PATTERNS = (
    (
        "URLSEARCHPARAMS_SET_Q",
        re.compile(r"""\.\s*set\(\s*['"]q['"]"""),
        "URLSearchParams.set('q', ...) writes typed text into the query string",
    ),
    (
        "URLSEARCHPARAMS_INIT_Q",
        re.compile(r"""new\s+URLSearchParams\(\s*\{[^}]{0,200}?\bq\s*:"""),
        "URLSearchParams({ q: ... }) writes typed text into the query string",
    ),
    (
        "HISTORY_Q_LITERAL",
        re.compile(
            r"""history\.(?:replaceState|pushState)\s*\([^;]{0,500}?['"][^'"]*\?q="""
        ),
        "history.pushState or replaceState writes ?q= into the address",
    ),
    (
        "CONCAT_Q",
        re.compile(r"""['"]\?q=['"]\s*\+"""),
        "string concat of ?q= with a value writes typed text into the address",
    ),
    (
        "LOCATION_SEARCH_ASSIGN",
        re.compile(r"""location\.search\s*="""),
        "assigning location.search can put visitor input in the query string",
    ),
    (
        "LOCATION_HREF_Q",
        re.compile(r"""location\.href\s*=[^;]{0,400}?\?q="""),
        "assigning location.href with ?q= writes typed text into the address",
    ),
    (
        "HREF_Q",
        re.compile(r"""\bhref\s*=\s*['"][^'"]*\?q=""", re.I),
        "href with ?q= puts typed or example search text into the address",
    ),
    (
        "HASH_FROM_INPUT",
        re.compile(
            r"""(?:history\.(?:replaceState|pushState)|location\.hash\s*=)[^;]{0,400}?"""
            r"""(?:input|findInput|searchInput|fText)\.[^;]{0,80}?value"""
        ),
        "history or location.hash assignment from an input value can put typed text in the fragment",
    ),
    (
        "STORAGE_SETITEM_SEARCH",
        re.compile(
            r"""(?:local|session)Storage\.setItem\s*\([^;]{0,300}?"""
            r"""(?:['"]q['"]|(?:query|findInput|searchInput|fText)\.value)"""
        ),
        "localStorage or sessionStorage setItem stores typed search text",
    ),
    (
        "HISTORY_STATE_SEARCH",
        re.compile(
            r"""history\.(?:pushState|replaceState)\s*\(\s*\{[^}]{0,240}?\b(?:q|query|search)\s*:"""
        ),
        "history pushState or replaceState stores typed search text in history state",
    ),
)


def git_tracked_files(repo):
    result = subprocess.run(
        ["git", "-C", repo, "ls-files", "-z"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
    )
    if result.returncode != 0:
        err = result.stderr.decode("utf-8", "replace")
        print(f"S71_READ: git ls-files failed: {err}", file=sys.stderr)
        return None
    names = [n.replace("\\", "/") for n in result.stdout.decode("utf-8").split("\0") if n]
    return names


def ext_of(rel):
    _, ext = os.path.splitext(rel)
    return ext.lower()


def should_scan(rel):
    if rel in EXCEPTIONS:
        return False
    for prefix in SKIP_PREFIXES:
        if rel == prefix.rstrip("/") or rel.startswith(prefix):
            return False
    if not rel.startswith(".github/") and ext_of(rel) in HTML_JS_EXT:
        return True
    return False


def scan_text(rel, text):
    hits = []
    for code, pattern, reason in WRITE_PATTERNS:
        for match in pattern.finditer(text):
            line = text.count("\n", 0, match.start()) + 1
            snippet = match.group(0).replace("\n", " ")[:160]
            hits.append((code, rel, line, reason, snippet))
    return hits


def scan_repo(repo):
    tracked = git_tracked_files(repo)
    if tracked is None:
        return 2, []
    hits = []
    for rel in tracked:
        if not should_scan(rel):
            continue
        path = os.path.join(repo, *rel.split("/"))
        try:
            with open(path, "r", encoding="utf-8") as fh:
                text = fh.read()
        except OSError as exc:
            print(f"S71_READ: {rel}: {exc}", file=sys.stderr)
            return 2, []
        hits.extend(scan_text(rel, text))
    return (1 if hits else 0), hits


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo-root", default=DEFAULT_REPO)
    args = parser.parse_args(argv)
    repo = os.path.abspath(args.repo_root)
    code, hits = scan_repo(repo)
    if code == 2:
        return 2
    if hits:
        for item in hits:
            code_name, rel, line, reason, snippet = item
            print(f"{code_name}: {rel}:{line}: {reason}")
            print(f"  {snippet}")
        print(f"S71_FAIL: {len(hits)} query-string privacy hit(s)")
        return 1
    print("S71_OK: no served HTML or JS writes typed search text into the URL")
    return 0


if __name__ == "__main__":
    sys.exit(main())
