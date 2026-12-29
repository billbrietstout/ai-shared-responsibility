#!/usr/bin/env python3
"""Require a changelog page for every applicable tool landing root.

Scans tools/**/index.html landing pages recursively. Changelog pages are
ignored. The /tools/ hub is not a root. Six paths are excluded with a
stated reason. Every other landing page is an applicable root and must
have tools/<root>/changelog/index.html.

Also fails if the verify job in .github/workflows/verify.yml no longer
runs build/test_s70_opencre_research_page.py.
"""
from __future__ import annotations

import argparse
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

# Each excluded landing path, relative to tools/, with the reason it is not
# an applicable tool root. This is the complete exclusion set.
EXCLUSIONS = {
    "security-controls": "legacy redirect",
    "prompts/threat-model/json-input": "input guide",
    "redteam-scope/json-input": "input guide",
    "prompts/threat-model/releases": "release notes",
    "threat-model/pqc-guide": "support guide",
    "vendor-risk/how-to": "support guide",
}

S70_TEST_REL = "build/test_s70_opencre_research_page.py"
VERIFY_WORKFLOW_REL = os.path.join(".github", "workflows", "verify.yml")
COMPONENTS_REL = os.path.join("shared", "components.js")

ANCHOR_RE = re.compile(r"<a\b[^>]*>", re.I | re.S)
TARGET_BLANK_RE = re.compile(r"""target\s*=\s*(['"])_blank\1""", re.I)
REL_ATTR_RE = re.compile(r"""\brel\s*=\s*(['"])(.*?)\1""", re.I)
QUOTED_RE = re.compile(r"""(?<!\\)(['"])((?:\\.|[^\\])*?)\1""")
JOB_RE = re.compile(
    r"(?ms)^  ([A-Za-z0-9_-]+):\n(.*?)(?=^  [A-Za-z0-9_-]+:|\Z)"
)


def posix_rel(path: str) -> str:
    return path.replace(os.sep, "/")


def landing_root(tools_dir: str, index_path: str) -> str | None:
    """Return the tools-relative root for a landing index.html, or None to skip."""
    rel = posix_rel(os.path.relpath(os.path.dirname(index_path), tools_dir))
    if rel in (".", ""):
        return None
    parts = rel.split("/")
    if "changelog" in parts:
        return None
    return rel


def iter_tool_index_pages(repo_root: str) -> list[str]:
    tools_dir = os.path.join(repo_root, "tools")
    found = []
    for dirpath, dirnames, filenames in os.walk(tools_dir):
        dirnames[:] = sorted(d for d in dirnames if d not in ("node_modules",))
        if "index.html" in filenames:
            found.append(os.path.join(dirpath, "index.html"))
    found.sort()
    return found


def classify_roots(repo_root: str) -> tuple[list[str], list[tuple[str, str]]]:
    """Return (applicable roots, excluded (root, reason) pairs), both sorted."""
    tools_dir = os.path.join(repo_root, "tools")
    applicable = []
    excluded = []
    seen = set()
    for index_path in iter_tool_index_pages(repo_root):
        root = landing_root(tools_dir, index_path)
        if root is None or root in seen:
            continue
        seen.add(root)
        if root in EXCLUSIONS:
            excluded.append((root, EXCLUSIONS[root]))
        else:
            applicable.append(root)
    applicable.sort()
    excluded.sort()
    return applicable, excluded


def changelog_path(repo_root: str, root: str) -> str:
    return os.path.join(repo_root, "tools", *root.split("/"), "changelog", "index.html")


def missing_changelogs(repo_root: str, applicable: list[str]) -> list[str]:
    return [root for root in applicable if not os.path.isfile(changelog_path(repo_root, root))]


def format_changelog_report(
    applicable: list[str],
    excluded: list[tuple[str, str]],
    missing: list[str],
) -> str:
    lines = ["S72 tool changelog check"]
    lines.append("Excluded (%d):" % len(excluded))
    for root, reason in excluded:
        lines.append("  %s  (%s)" % (root, reason))
    lines.append("Applicable roots (%d):" % len(applicable))
    for root in applicable:
        lines.append("  %s" % root)
    if missing:
        lines.append(
            "FAIL: %d applicable tool root(s) missing tools/<root>/changelog/index.html:"
            % len(missing)
        )
        for root in missing:
            lines.append("  %s" % root)
    else:
        lines.append(
            "PASS: all %d applicable tool roots have a changelog page."
            % len(applicable)
        )
    return "\n".join(lines) + "\n"


def check_changelogs(repo_root: str) -> tuple[int, str]:
    applicable, excluded = classify_roots(repo_root)
    missing = missing_changelogs(repo_root, applicable)
    report = format_changelog_report(applicable, excluded, missing)
    return (1 if missing else 0), report


def github_job_bodies(workflow_text: str) -> dict[str, str]:
    bodies = {}
    jobs_m = re.search(r"(?m)^jobs:\s*$", workflow_text)
    if not jobs_m:
        return bodies
    rest = workflow_text[jobs_m.end() + 1 :]
    for match in JOB_RE.finditer(rest):
        bodies[match.group(1)] = match.group(2)
    return bodies


def job_runs_path(job_body: str, rel_path: str) -> bool:
    for line in job_body.splitlines():
        code = line.split("#", 1)[0].strip()
        if rel_path in code:
            return True
    return False


def check_s70_in_verify_job(workflow_text: str) -> tuple[int, str]:
    bodies = github_job_bodies(workflow_text)
    if "verify" not in bodies:
        return 1, "FAIL: .github/workflows/verify.yml has no verify job.\n"
    if not job_runs_path(bodies["verify"], S70_TEST_REL):
        return (
            1,
            "FAIL: verify job does not run %s.\n" % S70_TEST_REL,
        )
    return 0, "PASS: verify job runs %s.\n" % S70_TEST_REL


def rel_tokens(tag: str) -> set[str]:
    match = REL_ATTR_RE.search(tag)
    if not match:
        return set()
    return {tok.lower() for tok in match.group(2).split() if tok}


def target_blank_tags(source: str) -> list[str]:
    tags = [m.group(0) for m in ANCHOR_RE.finditer(source)]
    extra = []
    for match in re.finditer(r"""target\s*=\s*(['"])_blank\1""", source, re.I):
        start = source.rfind("<", 0, match.start())
        end = source.find(">", match.end())
        if start == -1 or end == -1:
            extra.append(source[max(0, match.start() - 40) : match.end() + 40])
            continue
        extra.append(source[start : end + 1])
    seen = set()
    out = []
    for tag in tags + extra:
        if tag in seen:
            continue
        if TARGET_BLANK_RE.search(tag):
            seen.add(tag)
            out.append(tag)
    return out


def _has_noopener_noreferrer(blob: str) -> bool:
    tokens = rel_tokens(blob)
    if "noopener" in tokens and "noreferrer" in tokens:
        return True
    lowered = blob.lower()
    return "noopener" in lowered and "noreferrer" in lowered


def blank_links_missing_noopener_noreferrer(source: str) -> list[str]:
    missing = []
    seen = set()

    def add(item: str) -> None:
        compact = " ".join(item.split())
        if compact not in seen:
            seen.add(compact)
            missing.append(compact)

    for tag in target_blank_tags(source):
        if not _has_noopener_noreferrer(tag):
            add(tag)
    for match in QUOTED_RE.finditer(source):
        inner = match.group(2)
        if not TARGET_BLANK_RE.search(inner) and 'target="_blank"' not in inner.lower():
            continue
        if not _has_noopener_noreferrer(inner):
            add(inner)
    return missing


def check_components_blank_links(source: str) -> tuple[int, str]:
    missing = blank_links_missing_noopener_noreferrer(source)
    if missing:
        lines = [
            "FAIL: target=\"_blank\" link(s) missing both noopener and noreferrer:"
        ]
        lines.extend("  " + item.replace("\n", " ") for item in missing)
        return 1, "\n".join(lines) + "\n"
    return 0, "PASS: every target=\"_blank\" link has rel noopener noreferrer.\n"


def read_text(path: str) -> str:
    with open(path, encoding="utf-8") as fh:
        return fh.read()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo-root", default=ROOT)
    parser.add_argument(
        "--changelogs-only",
        action="store_true",
        help="Run only the tool changelog scan.",
    )
    parser.add_argument(
        "--workflow-only",
        action="store_true",
        help="Run only the verify-job S70 test check.",
    )
    args = parser.parse_args(argv)
    repo_root = os.path.abspath(args.repo_root)
    run_changelogs = not args.workflow_only
    run_workflow = not args.changelogs_only
    code = 0
    if run_changelogs:
        c_code, report = check_changelogs(repo_root)
        sys.stdout.write(report)
        code |= c_code
    if run_workflow:
        workflow_path = os.path.join(repo_root, VERIFY_WORKFLOW_REL)
        if not os.path.isfile(workflow_path):
            sys.stdout.write("FAIL: missing %s.\n" % VERIFY_WORKFLOW_REL)
            code |= 1
        else:
            w_code, w_report = check_s70_in_verify_job(read_text(workflow_path))
            sys.stdout.write(w_report)
            code |= w_code
    return code


if __name__ == "__main__":
    sys.exit(main())
