#!/usr/bin/env python3
"""Require a changelog page for every applicable tool landing root.

Scans tools/**/index.html landing pages recursively. Changelog pages are
ignored. The /tools/ hub is not a root. Six paths are excluded with a
stated reason. Every other landing page is an applicable root and must
have tools/<root>/changelog/index.html.

Also checks the verify workflow's pull_request trigger, the active S70 test
command, and the active S72 changelog check and regression-test commands.
"""
from __future__ import annotations

import argparse
import os
import re
import sys

import yaml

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
S70_CMD = "python3 " + S70_TEST_REL
VERIFY_WORKFLOW_REL = os.path.join(".github", "workflows", "verify.yml")
SHARD_JOB_IDS = (
    "verify-data",
    "verify-exports",
    "verify-browser-a",
    "verify-browser-b",
)
COMPONENTS_REL = os.path.join("shared", "components.js")
STEP_START_RE = re.compile(r"^      - ")
STEP_KEY_RE = re.compile(r"^        ([A-Za-z0-9_-]+):\s*(.*)$")
REL_DATE_RE = re.compile(
    r"""class\s*=\s*(['"])[^'"]*\brel__date\b[^'"]*\1""", re.I
)
REL_TITLE_RE = re.compile(
    r"""class\s*=\s*(['"])[^'"]*\brel__title\b[^'"]*\1""", re.I
)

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


def tools_dir(repo_root: str) -> str:
    return os.path.join(repo_root, "tools")


def iter_tool_index_pages(
    repo_root: str, scan_errors: list[str] | None = None
) -> list[str]:
    found = []

    def onerror(exc):
        if scan_errors is not None:
            scan_errors.append(str(exc))

    for dirpath, dirnames, filenames in os.walk(
        tools_dir(repo_root), followlinks=False, onerror=onerror
    ):
        dirnames[:] = sorted(d for d in dirnames if d not in ("node_modules",))
        if "index.html" in filenames:
            found.append(os.path.join(dirpath, "index.html"))
    found.sort()
    return found


def changelog_has_entry_content(text: str) -> bool:
    """True when a changelog page has at least one dated entry.

    A page has changelog entry content when, after stripping whitespace, it
    still has text and it contains an element whose class includes rel__date
    and an element whose class includes rel__title. Zero-byte files,
    whitespace-only files, and HTML without those entry markers fail.
    """
    if not text.strip():
        return False
    return bool(REL_DATE_RE.search(text) and REL_TITLE_RE.search(text))


def tools_relative(repo_root: str, path: str) -> str:
    return posix_rel(os.path.relpath(path, repo_root))


def collect_symlink_hits(
    repo_root: str, scan_errors: list[str] | None = None
) -> list[tuple[str, str]]:
    """Return (tools-relative path, kind) for symlink tool roots and pages."""
    base = tools_dir(repo_root)
    hits = []

    def onerror(exc):
        if scan_errors is not None:
            scan_errors.append(str(exc))

    for dirpath, dirnames, filenames in os.walk(
        base, followlinks=False, onerror=onerror
    ):
        dirnames[:] = sorted(dirnames)
        for d in dirnames:
            p = os.path.join(dirpath, d)
            if not os.path.islink(p):
                continue
            rel = tools_relative(repo_root, p)
            if d == "changelog":
                hits.append((rel, "changelog directory"))
            elif dirpath == base:
                hits.append((rel, "tool root"))
            else:
                hits.append((rel, "tool directory"))
        for filename in filenames:
            p = os.path.join(dirpath, filename)
            if not os.path.islink(p):
                continue
            rel = tools_relative(repo_root, p)
            dir_rel = posix_rel(os.path.relpath(dirpath, base))
            parts = [] if dir_rel in (".", "") else dir_rel.split("/")
            if filename == "index.html" and "changelog" in parts:
                hits.append((rel, "changelog page"))
            elif filename == "index.html":
                hits.append((rel, "landing page"))
            elif dirpath == base:
                hits.append((rel, "tool root"))
    hits.sort()
    return hits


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
    missing = []
    for root in applicable:
        path = changelog_path(repo_root, root)
        if os.path.islink(path) or not os.path.isfile(path):
            missing.append(root)
    return missing


def format_changelog_report(
    applicable: list[str],
    excluded: list[tuple[str, str]],
    missing: list[str],
    empty: list[str] | None = None,
    symlink_hits: list[tuple[str, str]] | None = None,
) -> str:
    empty = empty or []
    symlink_hits = symlink_hits or []
    lines = ["S72 tool changelog check"]
    lines.append("Excluded (%d):" % len(excluded))
    for root, reason in excluded:
        lines.append("  %s  (%s)" % (root, reason))
    lines.append("Applicable roots (%d):" % len(applicable))
    for root in applicable:
        lines.append("  %s" % root)
    failed = False
    if symlink_hits:
        failed = True
        lines.append(
            "FAIL: symbolic link not allowed for a tool tree, landing page, or changelog page:"
        )
        for rel, kind in symlink_hits:
            lines.append("  %s  (%s)" % (rel, kind))
    if missing:
        failed = True
        lines.append(
            "FAIL: %d applicable tool root(s) missing tools/<root>/changelog/index.html:"
            % len(missing)
        )
        for root in missing:
            lines.append("  %s" % root)
    if empty:
        failed = True
        lines.append(
            "FAIL: %d changelog page(s) empty or missing changelog entry content:"
            % len(empty)
        )
        for root in empty:
            lines.append("  %s" % root)
    if not failed:
        lines.append(
            "PASS: all %d applicable tool roots have a changelog page."
            % len(applicable)
        )
    return "\n".join(lines) + "\n"


def inspect_changelog_file(path: str) -> str | None:
    """Return 'missing', 'symlink', 'empty', or None if the page is valid."""
    if os.path.islink(path):
        return "symlink"
    if not os.path.isfile(path):
        return "missing"
    try:
        text = read_text(path)
    except (OSError, UnicodeDecodeError):
        return "empty"
    if not changelog_has_entry_content(text):
        return "empty"
    return None


def check_changelogs(repo_root: str) -> tuple[int, str]:
    base = tools_dir(repo_root)
    if os.path.islink(base):
        return 1, "FAIL: tools/ is a symbolic link.\n"
    if not os.path.isdir(base):
        return 1, "FAIL: missing tools/ directory.\n"
    scan_errors = []
    roots = iter_tool_index_pages(repo_root, scan_errors)
    applicable = []
    excluded = []
    seen = set()
    for index_path in roots:
        root = landing_root(base, index_path)
        if root is None or root in seen:
            continue
        seen.add(root)
        if root in EXCLUSIONS:
            excluded.append((root, EXCLUSIONS[root]))
        else:
            applicable.append(root)
    applicable.sort()
    excluded.sort()
    symlink_hits = collect_symlink_hits(repo_root, scan_errors)
    if scan_errors:
        details = "\n".join("  " + item for item in sorted(set(scan_errors)))
        return 1, "FAIL: tools/ directory scan failed:\n" + details + "\n"
    if not applicable and not excluded and not symlink_hits:
        return 1, "FAIL: tools/ contains no tool roots.\n"
    missing = []
    empty = []
    for root in applicable:
        path = changelog_path(repo_root, root)
        cdir = os.path.dirname(path)
        if os.path.islink(cdir):
            symlink_hits.append(
                (tools_relative(repo_root, cdir), "changelog directory")
            )
            continue
        status = inspect_changelog_file(path)
        if status == "symlink":
            symlink_hits.append(
                (tools_relative(repo_root, path), "changelog page")
            )
        elif status == "missing":
            missing.append(root)
        elif status == "empty":
            empty.append(root)
    seen = set()
    unique_hits = []
    for rel, kind in sorted(symlink_hits):
        key = (rel, kind)
        if key in seen:
            continue
        seen.add(key)
        unique_hits.append((rel, kind))
    report = format_changelog_report(
        applicable, excluded, missing, empty, unique_hits
    )
    code = 1 if (missing or empty or unique_hits) else 0
    return code, report


S72_CHECK_CMD = "python3 build/check_s72_tool_changelogs.py --repo-root ."
S72_TEST_CMD = "python3 build/test_s72_tool_changelogs.py"
S72_STEP_NAME = "Tool changelog pages (S72)"


def load_workflow(workflow_text: str) -> tuple[dict | None, str | None]:
    """Parse GitHub Actions YAML while keeping keys such as on and if as text."""
    try:
        doc = yaml.load(workflow_text, Loader=yaml.BaseLoader)
    except yaml.YAMLError as exc:
        return None, "invalid YAML: " + str(exc).splitlines()[0]
    if not isinstance(doc, dict):
        return None, "workflow root is not a mapping"
    if not isinstance(doc.get("jobs"), dict):
        return None, "workflow jobs mapping is missing"
    return doc, None


def has_pull_request_trigger(doc: dict) -> bool:
    triggers = doc.get("on")
    if isinstance(triggers, dict):
        return "pull_request" in triggers
    if isinstance(triggers, list):
        return "pull_request" in triggers
    return triggers == "pull_request"


def step_run_text(step: dict) -> str:
    run = step.get("run")
    if isinstance(run, str):
        return run
    if isinstance(run, list):
        return "\n".join(str(item) for item in run)
    return ""


def run_has_active_command(run: str, command: str) -> bool:
    """Require a direct active command line, not text, a comment, or a bypass."""
    if "<<" in run:
        return False
    false_block = 0
    exited = False
    found = False
    for raw in run.splitlines():
        line = raw.split("#", 1)[0].strip()
        if not line:
            continue
        if re.match(
            r"^if\s+(?:false\b|!\s*true\b|\[\[\s*false\s*\]\]|"
            r"\[\s*1\s+(?:-eq|==)\s*2\s*\])\s*;\s*then(?:\s|$)",
            line,
        ):
            false_block += 1
            continue
        if false_block:
            if re.match(r"^if\b", line):
                false_block += 1
            if line == "fi" or line.startswith("fi;"):
                false_block = max(0, false_block - 1)
            continue
        if re.match(r"^exit(?:\s+.*)?$", line):
            exited = True
            continue
        if line == command:
            if exited:
                return False
            found = True
        if command in line and line != command:
            return False
        if "|| true" in line:
            return False
    return found


def step_is_active(step: dict) -> bool:
    return "if" not in step and "continue-on-error" not in step


def check_s70_in_verify_job(workflow_text: str) -> tuple[int, str]:
    doc, parse_error = load_workflow(workflow_text)
    if parse_error:
        return 1, "FAIL: could not parse verify.yml: " + parse_error + ".\n"
    bodies = doc["jobs"]
    if "verify" not in bodies:
        return 1, "FAIL: .github/workflows/verify.yml has no verify job.\n"
    found_active = []
    found_disabled = []
    for shard in SHARD_JOB_IDS:
        job = bodies.get(shard)
        if not isinstance(job, dict):
            continue
        steps = job.get("steps") or []
        if not isinstance(steps, list):
            continue
        for step in steps:
            if not isinstance(step, dict):
                continue
            run = step_run_text(step)
            if not run_has_active_command(run, S70_CMD):
                continue
            if "if" in job or "continue-on-error" in job or not step_is_active(step):
                found_disabled.append(shard)
            else:
                found_active.append(shard)
    if not found_active:
        if found_disabled:
            return (
                1,
                "FAIL: verify shard step that runs %s is disabled or ignores failure.\n"
                % S70_CMD,
            )
        return (
            1,
            "FAIL: no verify shard has a step command that runs %s.\n" % S70_CMD,
        )
    unique = sorted(set(found_active))
    if len(unique) != 1:
        return (
            1,
            "FAIL: %s runs in more than one verify shard: %s.\n"
            % (S70_CMD, ", ".join(unique)),
        )
    shard = unique[0]
    needs = bodies["verify"].get("needs") or []
    if isinstance(needs, str):
        needs = [needs]
    if shard not in needs:
        return (
            1,
            "FAIL: verify aggregator does not list the S70 shard (%s) in needs.\n"
            % shard,
        )
    return (
        0,
        "PASS: verify shard %s runs %s and aggregator lists it in needs.\n"
        % (shard, S70_CMD),
    )


def check_s72_step(workflow_text: str) -> tuple[int, str]:
    doc, parse_error = load_workflow(workflow_text)
    if parse_error:
        return 1, "FAIL: could not parse verify.yml: " + parse_error + ".\n"
    hits = []
    for job_name in SHARD_JOB_IDS:
        job = doc["jobs"].get(job_name)
        if not isinstance(job, dict):
            continue
        for step in job.get("steps") or []:
            if isinstance(step, dict) and step.get("name") == S72_STEP_NAME:
                hits.append((job_name, job, step))
    if len(hits) != 1:
        return 1, "FAIL: S72 workflow step is missing or duplicated.\n"
    shard, job, step = hits[0]
    if "if" in job or "continue-on-error" in job or not step_is_active(step):
        return 1, "FAIL: S72 workflow step is disabled or ignores failure.\n"
    run = step_run_text(step)
    missing = [
        command
        for command in (S72_CHECK_CMD, S72_TEST_CMD)
        if not run_has_active_command(run, command)
    ]
    if missing:
        return (
            1,
            "FAIL: S72 step does not actively run both required commands: "
            + ", ".join(missing)
            + ".\n",
        )
    return 0, "PASS: verify shard %s runs both active S72 commands.\n" % shard


def check_verify_workflow(workflow_text: str) -> tuple[int, str]:
    doc, parse_error = load_workflow(workflow_text)
    if parse_error:
        return 1, "FAIL: could not parse verify.yml: " + parse_error + ".\n"
    trigger_error = ""
    if not has_pull_request_trigger(doc):
        trigger_error = "FAIL: verify.yml has no pull_request trigger.\n"
    s70_code, s70_report = check_s70_in_verify_job(workflow_text)
    s72_code, s72_report = check_s72_step(workflow_text)
    return (
        1 if trigger_error or s70_code or s72_code else 0,
        trigger_error + s70_report + s72_report,
    )


def github_job_bodies(workflow_text: str) -> dict[str, str]:
    bodies = {}
    jobs_m = re.search(r"(?m)^jobs:\s*$", workflow_text)
    if not jobs_m:
        return bodies
    rest = workflow_text[jobs_m.end() + 1 :]
    for match in JOB_RE.finditer(rest):
        bodies[match.group(1)] = match.group(2)
    return bodies


def parse_job_steps(job_body: str) -> list[dict]:
    """Parse GitHub Actions steps from a job body without a YAML library."""
    steps: list[dict] = []
    current: dict | None = None
    run_block = False
    for line in job_body.splitlines():
        if STEP_START_RE.match(line):
            if current is not None:
                steps.append(current)
            current = {
                "name": "",
                "run": [],
                "if": "",
                "continue_on_error": "",
            }
            run_block = False
            rest = line[8:]
            if rest.startswith("name:"):
                current["name"] = rest[5:].strip()
            elif rest.startswith("run:"):
                val = rest[4:].strip()
                if val in ("|", ">", "|-", "|+", ">-", ">+"):
                    run_block = True
                elif val:
                    current["run"].append(val)
            continue
        if current is None:
            continue
        if run_block:
            key_m = STEP_KEY_RE.match(line)
            if key_m:
                run_block = False
            else:
                current["run"].append(line)
                continue
        key_m = STEP_KEY_RE.match(line)
        if not key_m:
            continue
        key, val = key_m.group(1), key_m.group(2)
        if key == "name":
            current["name"] = val.strip()
        elif key == "if":
            current["if"] = val.strip()
        elif key == "continue-on-error":
            current["continue_on_error"] = val.strip()
        elif key == "run":
            stripped = val.strip()
            if stripped in ("|", ">", "|-", "|+", ">-", ">+"):
                run_block = True
            elif stripped:
                current["run"].append(stripped)
                run_block = False
    if current is not None:
        steps.append(current)
    return steps


def run_line_is_s70_cmd(line: str) -> bool:
    code = line.split("#", 1)[0].strip()
    return code == S70_CMD


def step_ignores_or_skips(step: dict) -> bool:
    if step["if"].strip():
        return True
    flag = step["continue_on_error"].strip().lower()
    return flag in ("true", "yes")


def parse_job_needs(job_body: str) -> list[str]:
    match = re.search(r"(?m)^    needs:\s*\[([^\]]*)\]", job_body)
    if match:
        return [part.strip() for part in match.group(1).split(",") if part.strip()]
    names = []
    in_needs = False
    for line in job_body.splitlines():
        if re.match(r"^    needs:\s*$", line):
            in_needs = True
            continue
        if in_needs:
            item = re.match(r"^      - (.+)$", line)
            if item:
                names.append(item.group(1).strip())
            else:
                break
    return names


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
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument(
        "--changelogs-only",
        action="store_true",
        help="Run only the tool changelog scan.",
    )
    mode.add_argument(
        "--workflow-only",
        action="store_true",
        help="Run only the verify workflow checks.",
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
            w_code, w_report = check_verify_workflow(read_text(workflow_path))
            sys.stdout.write(w_report)
            code |= w_code
    return code


if __name__ == "__main__":
    sys.exit(main())
