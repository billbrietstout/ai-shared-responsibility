#!/usr/bin/env python3
"""Compute served download sizes and SHA-256 hashes and write them into the page.

Displayed values come from the served files at build time. The baseline below is
only a comparison gate; it is never copied into the page. If a served file is
missing or differs from the approved baseline, this step fails.
"""
from __future__ import annotations

import argparse
import hashlib
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_ROOT = os.path.dirname(HERE)
PAGE_REL = os.path.join("eval", "opencre-crosswalk", "index.html")

# Approved baseline at develop 3b27920f. Compare only; do not copy into HTML.
BASELINE = {
    "export/roca-opencre-crosswalk.json": (
        1002718,
        "d80862484116d91ed84310d6c2852d8904885a39338d999c9e23e26b880dcd96",
    ),
    "export/roca-opencre-crosswalk.csv": (
        114062,
        "59675cf4bc580a0ac0cebf7ef3e8e095a392220989f9b0a7d3b0d51f3a4a8158",
    ),
    "export/roca-opencre-retrieval-experiment.json": (
        38453,
        "4bb5b03483c2fdc18f0884f53ef16e8e31548f06635bd546e839681d159026a2",
    ),
    "data/roca-opencre-mappings.json": (
        203290,
        "4114ef89ee0a2f67763e35d5db06c059549f710adcbb2ec0dfa2bb636c5b3754",
    ),
    "export/opencre-compact.json": (
        110847,
        "7aac916ffd3694850ccfac2bf00a406650069b0a02ee2d17cb50194467c43c35",
    ),
    "export/opencre-enriched.json": (
        2653042,
        "2da617d0a306c131631696797e518fcf94bdada3c9eb4d145368d967d148eb2c",
    ),
    "export/opencre-srf.csv": (
        6901,
        "f74690e30b57ea8385267e9145663ef415a643c58940f22c7bc3854edaf1b5f6",
    ),
    "export/opencre-srf.json": (
        26885,
        "9c7d3549b5a75afa9939ee8a66531acf291149c3088ee2e34aa9061db26b0305",
    ),
    "schemas/roca-opencre-crosswalk.schema.json": (
        12521,
        "0defc0de36119f807f26efbdd8e516540ad879d155559a86f14c9ce37e17368f",
    ),
    "schemas/roca-opencre-mappings.schema.json": (
        8354,
        "7d8464d99d629e319d97fff86ddfd98db29c24bb7c0971e2520a206d8d77e49d",
    ),
}

BYTES_RE = re.compile(
    r'(<span data-s80-bytes="([^"]+)">)([^<]*)(</span>)'
)
HASH_RE = re.compile(
    r'(<code class="s70-hash s80-breakable" data-s80-sha256="([^"]+)">)([^<]*)(</code>)'
)


def posix(rel: str) -> str:
    return rel.replace(os.sep, "/")


def refuse_symlink(path: str, label: str) -> None:
    if os.path.islink(path):
        raise SystemExit("FAIL " + label + " is a symbolic link")
    parent = os.path.dirname(path)
    if parent and os.path.islink(parent):
        raise SystemExit("FAIL " + label + " parent is a symbolic link")


def compute_file(path: str) -> tuple[int, str]:
    refuse_symlink(path, path)
    data = open(path, "rb").read()
    return len(data), hashlib.sha256(data).hexdigest()


def compute_all(root: str) -> dict[str, tuple[int, str]]:
    computed: dict[str, tuple[int, str]] = {}
    errors: list[str] = []
    for rel, expected in BASELINE.items():
        path = os.path.join(root, *rel.split("/"))
        if not os.path.isfile(path):
            errors.append("missing " + rel)
            continue
        got = compute_file(path)
        computed[rel] = got
        if got != expected:
            errors.append(
                rel
                + " differs from baseline: "
                + str(got[0])
                + " "
                + got[1]
                + " != "
                + str(expected[0])
                + " "
                + expected[1]
            )
    if errors:
        raise SystemExit("FAIL file-metadata baseline:\n" + "\n".join(errors))
    return computed


def apply_values(page: str, computed: dict[str, tuple[int, str]]) -> str:
    missing: list[str] = []

    def repl_bytes(match: re.Match[str]) -> str:
        rel = posix(match.group(2))
        if rel not in computed:
            missing.append("bytes marker " + rel)
            return match.group(0)
        return match.group(1) + str(computed[rel][0]) + " bytes" + match.group(4)

    def repl_hash(match: re.Match[str]) -> str:
        rel = posix(match.group(2))
        if rel not in computed:
            missing.append("hash marker " + rel)
            return match.group(0)
        return match.group(1) + computed[rel][1] + match.group(4)

    page = BYTES_RE.sub(repl_bytes, page)
    page = HASH_RE.sub(repl_hash, page)
    if missing:
        raise SystemExit("FAIL file-metadata markers:\n" + "\n".join(missing))
    for rel, (size, digest) in computed.items():
        if 'data-s80-bytes="' + rel + '"' not in page:
            raise SystemExit("FAIL missing bytes marker for " + rel)
        if 'data-s80-sha256="' + rel + '"' not in page:
            raise SystemExit("FAIL missing hash marker for " + rel)
        if str(size) + " bytes" not in page:
            raise SystemExit("FAIL displayed size missing for " + rel)
        if digest not in page:
            raise SystemExit("FAIL displayed hash missing for " + rel)
    return page


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--repo-root", default=DEFAULT_ROOT)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    root = os.path.abspath(args.repo_root)
    computed = compute_all(root)
    page_path = os.path.join(root, PAGE_REL)
    refuse_symlink(page_path, PAGE_REL)
    if not os.path.isfile(page_path):
        raise SystemExit("FAIL missing " + PAGE_REL)
    original = open(page_path, encoding="utf-8").read()
    updated = apply_values(original, computed)
    if args.check:
        if updated != original:
            raise SystemExit(
                "FAIL displayed download metadata does not match served files"
            )
        print("OK file-metadata matches served files")
        return 0
    if updated != original:
        open(page_path, "w", encoding="utf-8", newline="\n").write(updated)
        print("updated " + PAGE_REL)
    else:
        print("OK " + PAGE_REL + " already matches served files")
    return 0


if __name__ == "__main__":
    sys.exit(main())
