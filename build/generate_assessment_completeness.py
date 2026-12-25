#!/usr/bin/env python3
"""Generate public corpus completeness counts (S59 Phase 1, Section 3.6).

Reads one pinned monitor commit (data/whitepapers.json and
data/assessments/*.json; none yet is valid) plus the site slim inventory.
Writes data/assessment-completeness.json. computed_on is the UTC date of
the monitor commit. No wall-clock timestamps.

Usage:
    python3 build/generate_assessment_completeness.py \\
        --monitor-checkout DIR --monitor-commit SHA
    python3 build/generate_assessment_completeness.py --check
    python3 build/generate_assessment_completeness.py --check \\
        --monitor-checkout DIR
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_ROOT = HERE.parent

GENERATOR_VERSION = "s59-completeness/1.0.0"
SCHEMA_VERSION = "s59-assessment/2.0.0"
RECORD_TYPE = "public_corpus_completeness"
OUTPUT_REL = "data/assessment-completeness.json"
SLIM_REL = "data/whitepaper-inventory.slim.json"
OVERLAY_REL = "data/research-provenance-overlay.json"
MONITOR_REPO = "billbrietstout/ai-security-whitepaper-monitor"
MONITOR_CLONE_URL = (
    "https://github.com/billbrietstout/ai-security-whitepaper-monitor.git"
)
WP_ID_RE = re.compile(r"^WP-[0-9]{4}$")
COMMIT_RE = re.compile(r"^[0-9a-f]{40}$")
SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
DATE_RE = re.compile(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$")
ASSESSMENT_NAME_RE = re.compile(r"^(WP-[0-9]{4})\.json$")
ASSESSMENTS_PREFIX = "data/assessments/"
ASSESSMENT_DIR_EXTRAS = frozenset({".gitkeep", "README.md"})
PAPER_RECORD_TYPE = "paper_assessment"
ASSESSMENT_REQUIRED_FIELDS = (
    "schema_version",
    "record_type",
    "wp_id",
    "assessment_mode",
    "ev_basis",
    "validation_status",
)
ASSESSMENT_MODES = frozenset(
    {
        "metadata_only_pending",
        "backfill_from_extraction",
        "full_fresh_read",
        "limited_read",
        "triggered_revalidation",
    }
)
EV_BASIS_VALUES = frozenset(
    {
        "full-text-reviewed",
        "passage-reviewed",
        "abstract-only",
        "inventory-only",
        "not-opened",
        None,
    }
)
VALIDATION_STATUSES = frozenset(
    {
        "not_validated",
        "pass",
        "needs_update",
        "superseded",
        "unverifiable",
    }
)
HELD_FIELD_NAME = "working_" + "internal_gap_status"

OUTPUT_FIELD_ORDER = (
    "schema_version",
    "record_type",
    "generator_version",
    "monitor_commit",
    "monitor_whitepapers_sha256",
    "assessments_manifest_sha256",
    "site_inventory_sha256",
    "computed_on",
    "corpus_cutoff",
    "completeness_state",
    "total_included",
    "cited_papers",
    "extracted",
    "metadata_only",
    "full_read",
    "limited_read",
    "backfilled",
    "pending",
    "unverifiable",
    "pending_without_record",
    "secondary_summary_overlap",
    "assessment_record_count",
    "excluded_not_included",
)


class CompletenessError(Exception):
    """Fail-closed generator error."""


def repo_root(explicit: str | None) -> Path:
    if explicit:
        return Path(explicit).resolve()
    return DEFAULT_ROOT


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def canonical_json_bytes(obj: object) -> bytes:
    return json.dumps(
        obj, sort_keys=True, separators=(",", ":"), ensure_ascii=True
    ).encode("ascii")


def dumps(payload: dict) -> str:
    ordered = {key: payload[key] for key in OUTPUT_FIELD_ORDER}
    return json.dumps(ordered, indent=2, ensure_ascii=False) + "\n"


def contains_held_name(data: bytes) -> bool:
    needle = HELD_FIELD_NAME.encode("utf-8")
    if needle in data:
        return True
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError:
        return needle.lower() in data.lower()
    return HELD_FIELD_NAME.casefold() in text.casefold()


def reject_held(data: bytes, where: str) -> None:
    if contains_held_name(data):
        raise CompletenessError(
            f"held working internal gap status name in {where}"
        )


def git_run(repo: Path, args: list[str], check: bool = True) -> subprocess.CompletedProcess:
    env = os.environ.copy()
    env.setdefault("GIT_TERMINAL_PROMPT", "0")
    result = subprocess.run(
        ["git", "-C", str(repo), *args],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env=env,
    )
    if check and result.returncode != 0:
        err = result.stderr.decode("utf-8", "replace").strip()
        raise CompletenessError(
            f"git {' '.join(args)} failed in monitor checkout: {err}"
        )
    return result


def git_bytes(repo: Path, commit: str, path: str) -> bytes | None:
    result = git_run(repo, ["show", f"{commit}:{path}"], check=False)
    if result.returncode != 0:
        return None
    return result.stdout


def git_text(repo: Path, args: list[str]) -> str:
    result = git_run(repo, args)
    return result.stdout.decode("utf-8", "replace")


def commit_exists(repo: Path, commit: str) -> bool:
    result = git_run(repo, ["cat-file", "-e", f"{commit}^{{commit}}"], check=False)
    return result.returncode == 0


def ref_exists(repo: Path, ref: str) -> bool:
    result = git_run(repo, ["show-ref", "--verify", "--quiet", ref], check=False)
    return result.returncode == 0


def is_ancestor(repo: Path, commit: str, ref: str) -> bool:
    result = git_run(
        repo, ["merge-base", "--is-ancestor", commit, ref], check=False
    )
    return result.returncode == 0


def commit_on_master(repo: Path, commit: str) -> bool:
    """Fail closed unless the commit is reachable from monitor master."""
    if ref_exists(repo, "refs/remotes/origin/master"):
        return is_ancestor(repo, commit, "refs/remotes/origin/master")
    if ref_exists(repo, "refs/heads/master"):
        return is_ancestor(repo, commit, "refs/heads/master")
    return False


def commit_utc_date(repo: Path, commit: str) -> str:
    raw = git_text(repo, ["log", "-1", "--format=%cI", commit]).strip()
    if not raw:
        raise CompletenessError(f"no committer date for {commit}")
    try:
        stamp = datetime.fromisoformat(raw)
    except ValueError as exc:
        raise CompletenessError(
            f"unusable committer date for {commit}: {raw!r}"
        ) from exc
    if stamp.tzinfo is None:
        stamp = stamp.replace(tzinfo=timezone.utc)
    return stamp.astimezone(timezone.utc).date().isoformat()


def invariant_values(paper: dict) -> object:
    if "invariants" in paper:
        return paper.get("invariants")
    return paper.get("invariables")


def is_extracted(paper: dict) -> bool:
    for vals in (
        paper.get("axioms"),
        invariant_values(paper),
        paper.get("principles"),
    ):
        for item in vals or []:
            text = " ".join(str(item).split())
            if text and not text.lower().startswith("not extracted"):
                return True
    return False


def require_assessment_field(record: dict, key: str, rel: str):
    """Required fields must be present. Missing keys must not fall back."""
    if key not in record:
        raise CompletenessError(f"{rel} is missing required field {key}")
    return record[key]


def validate_assessment_record(record: object, wp_id: str, rel: str) -> dict:
    """Require an S59 paper_assessment object with allowed enum values."""
    if not isinstance(record, dict):
        raise CompletenessError(f"{rel} is not a JSON object")
    schema_version = require_assessment_field(record, "schema_version", rel)
    if schema_version != SCHEMA_VERSION:
        raise CompletenessError(
            f"{rel} schema_version {schema_version!r} is not {SCHEMA_VERSION}"
        )
    record_type = require_assessment_field(record, "record_type", rel)
    if record_type != PAPER_RECORD_TYPE:
        raise CompletenessError(
            f"{rel} record_type {record_type!r} is not {PAPER_RECORD_TYPE}"
        )
    record_id = require_assessment_field(record, "wp_id", rel)
    if record_id != wp_id:
        raise CompletenessError(
            f"{rel} wp_id {record_id!r} does not match file name {wp_id}"
        )
    mode = require_assessment_field(record, "assessment_mode", rel)
    if mode not in ASSESSMENT_MODES:
        raise CompletenessError(f"{rel} assessment_mode {mode!r} is not allowed")
    ev_basis = require_assessment_field(record, "ev_basis", rel)
    if ev_basis not in EV_BASIS_VALUES:
        raise CompletenessError(f"{rel} ev_basis {ev_basis!r} is not allowed")
    status = require_assessment_field(record, "validation_status", rel)
    if status not in VALIDATION_STATUSES:
        raise CompletenessError(
            f"{rel} validation_status {status!r} is not allowed"
        )
    for key in ASSESSMENT_REQUIRED_FIELDS:
        require_assessment_field(record, key, rel)
    return record


def read_class(record: dict | None) -> str:
    """One class per included paper. Judged by the read recorded, not the mode label."""
    if record is None:
        return "pending"
    try:
        mode = record["assessment_mode"]
        status = record["validation_status"]
        ev_basis = record["ev_basis"]
    except KeyError as exc:
        raise CompletenessError(
            f"assessment record missing required field {exc.args[0]}"
        ) from exc
    if mode == "metadata_only_pending":
        return "pending"
    if status == "unverifiable" or ev_basis == "not-opened":
        return "unverifiable"
    if ev_basis == "full-text-reviewed":
        return "full_read"
    if mode == "backfill_from_extraction":
        return "backfilled"
    return "limited_read"


def completeness_counts(
    included: list[dict],
    records: dict[str, dict],
    cited_papers: int,
    secondary_ids: list[str],
    excluded_count: int,
) -> dict:
    ids = [p["wp_id"] for p in included]
    if len(ids) != len(set(ids)) or set(records) - set(ids):
        raise CompletenessError("duplicate paper or orphan assessment record")
    out = dict.fromkeys(
        ("full_read", "limited_read", "backfilled", "pending", "unverifiable"), 0
    )
    for wp_id in ids:
        out[read_class(records.get(wp_id))] += 1
    extracted = sum(1 for p in included if p["extracted"])
    read = out["full_read"] + out["limited_read"]
    done = not (out["pending"] or out["unverifiable"] or out["backfilled"])
    out.update(
        total_included=len(ids),
        extracted=extracted,
        metadata_only=len(ids) - extracted,
        cited_papers=cited_papers,
        excluded_not_included=excluded_count,
        pending_without_record=sum(1 for wp_id in ids if wp_id not in records),
        secondary_summary_overlap=len(set(secondary_ids) & set(ids)),
        assessment_record_count=len(records),
        completeness_state=(
            "complete"
            if ids and done
            else "partial"
            if read
            else "not_started"
        ),
    )
    return out


def completeness_problems(row: dict) -> list[str]:
    problems = []
    if row["total_included"] != sum(
        row[k]
        for k in (
            "full_read",
            "limited_read",
            "backfilled",
            "pending",
            "unverifiable",
        )
    ):
        problems.append("read_partition")
    if row["total_included"] != row["extracted"] + row["metadata_only"]:
        problems.append("extraction_partition")
    if row["pending_without_record"] > row["pending"]:
        problems.append("pending_subset")
    return problems


def assessments_manifest_sha256(entries: list[dict]) -> str:
    ordered = sorted(entries, key=lambda item: item["wp_id"])
    return sha256_hex(canonical_json_bytes(ordered))


def load_whitepapers(raw: bytes, where: str) -> dict:
    reject_held(raw, where)
    try:
        data = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise CompletenessError(f"{where} is not JSON: {exc}") from exc
    if not isinstance(data, dict) or not isinstance(data.get("papers"), list):
        raise CompletenessError(f"{where} has no papers array")
    return data


def parse_included(whitepapers: dict) -> tuple[list[dict], int]:
    included = []
    seen: set[str] = set()
    excluded = 0
    for paper in whitepapers["papers"]:
        if not isinstance(paper, dict):
            raise CompletenessError("a monitor paper row is not an object")
        wp_id = str(paper.get("wp_id") or "")
        if not WP_ID_RE.fullmatch(wp_id):
            raise CompletenessError(f"monitor paper is missing a WP- id: {wp_id!r}")
        if wp_id in seen:
            raise CompletenessError(f"duplicate monitor wp_id {wp_id}")
        seen.add(wp_id)
        decision = str(paper.get("decision") or "").strip().lower()
        state = str(paper.get("state") or "open").strip().lower()
        if decision == "include" and state == "open":
            included.append({"wp_id": wp_id, "extracted": is_extracted(paper)})
        else:
            excluded += 1
    return included, excluded


def corpus_cutoff_from_whitepapers(whitepapers: dict) -> str:
    raw = whitepapers.get("updated")
    if not isinstance(raw, str) or not raw.strip():
        raise CompletenessError("monitor whitepapers.json has no updated date")
    text = raw.strip()
    if len(text) >= 10:
        text = text[:10]
    if not DATE_RE.fullmatch(text):
        raise CompletenessError(
            f"monitor whitepapers.json updated date is not YYYY-MM-DD: {raw!r}"
        )
    return text


def list_assessment_paths(repo: Path, commit: str) -> list[str]:
    result = git_run(
        repo,
        ["ls-tree", "-r", "--name-only", commit, "--", "data/assessments"],
        check=True,
    )
    names = [
        line.replace("\\", "/")
        for line in result.stdout.decode("utf-8").splitlines()
        if line.strip()
    ]
    return names


def load_assessments(repo: Path, commit: str) -> tuple[dict[str, dict], list[dict]]:
    records: dict[str, dict] = {}
    manifest: list[dict] = []
    paths = list_assessment_paths(repo, commit)
    for rel in paths:
        rel_norm = rel.replace("\\", "/")
        if rel_norm == "data/assessments" or rel_norm == "data/assessments/":
            continue
        if not rel_norm.startswith(ASSESSMENTS_PREFIX):
            raise CompletenessError(f"unexpected assessment path {rel}")
        rest = rel_norm[len(ASSESSMENTS_PREFIX) :]
        if "/" in rest:
            raise CompletenessError(
                f"assessment records must not be in subfolders: {rel}"
            )
        base = rest
        if base in ASSESSMENT_DIR_EXTRAS:
            continue
        match = ASSESSMENT_NAME_RE.fullmatch(base)
        if not match:
            raise CompletenessError(
                f"unexpected assessment file name {rel}; expected WP-nnnn.json"
            )
        raw = git_bytes(repo, commit, rel)
        if raw is None:
            raise CompletenessError(f"could not read {rel} at {commit}")
        reject_held(raw, rel)
        wp_id = match.group(1)
        try:
            record = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise CompletenessError(f"{rel} is not JSON: {exc}") from exc
        validate_assessment_record(record, wp_id, rel)
        if wp_id in records:
            raise CompletenessError(f"duplicate assessment record {wp_id}")
        records[wp_id] = record
        manifest.append({"wp_id": wp_id, "sha256": sha256_hex(raw)})
    return records, manifest


def load_slim(root: Path) -> dict:
    path = root / SLIM_REL
    if not path.is_file():
        raise CompletenessError(f"missing {SLIM_REL}")
    raw = path.read_bytes()
    reject_held(raw, SLIM_REL)
    try:
        data = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise CompletenessError(f"{SLIM_REL} is not JSON: {exc}") from exc
    if not isinstance(data, dict) or not isinstance(data.get("papers"), list):
        raise CompletenessError(f"{SLIM_REL} has no papers array")
    return data


def cited_wp_ids(slim: dict) -> list[str]:
    ids: list[str] = []
    seen: set[str] = set()
    for row in slim["papers"]:
        if not isinstance(row, dict):
            raise CompletenessError("a slim inventory row is not an object")
        if not row.get("c"):
            continue
        wp_id = str(row.get("i") or "")
        if not WP_ID_RE.fullmatch(wp_id):
            raise CompletenessError(f"cited slim row is missing a WP- id: {wp_id!r}")
        if wp_id not in seen:
            seen.add(wp_id)
            ids.append(wp_id)
    return ids


def secondary_ids_from_overlay(root: Path) -> list[str]:
    path = root / OVERLAY_REL
    if not path.is_file():
        return []
    raw = path.read_bytes()
    reject_held(raw, OVERLAY_REL)
    try:
        data = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise CompletenessError(f"{OVERLAY_REL} is not JSON: {exc}") from exc
    if not isinstance(data, dict):
        return []
    lineage = data.get("source_lineage") or {}
    if not isinstance(lineage, dict):
        return []
    ids = []
    for wp_id, row in lineage.items():
        if isinstance(row, dict) and row.get("source_kind") == "secondary-web-summary":
            ids.append(str(wp_id))
    return ids


def build_payload(
    *,
    root: Path,
    monitor: Path,
    commit: str,
) -> dict:
    if not COMMIT_RE.fullmatch(commit):
        raise CompletenessError(f"monitor_commit is not a 40-char SHA: {commit!r}")
    if not commit_exists(monitor, commit):
        raise CompletenessError(
            f"monitor commit {commit} is not in the checkout"
        )
    if not commit_on_master(monitor, commit):
        raise CompletenessError(
            f"monitor commit {commit} is not reachable on monitor master"
        )

    whitepapers_raw = git_bytes(monitor, commit, "data/whitepapers.json")
    if whitepapers_raw is None:
        raise CompletenessError(
            f"data/whitepapers.json is missing at {commit}"
        )
    reject_held(whitepapers_raw, "data/whitepapers.json")
    whitepapers = load_whitepapers(whitepapers_raw, "data/whitepapers.json")
    included, excluded = parse_included(whitepapers)
    records, manifest_entries = load_assessments(monitor, commit)

    slim_path = root / SLIM_REL
    if not slim_path.is_file():
        raise CompletenessError(f"missing {SLIM_REL}")
    slim_raw = slim_path.read_bytes()
    reject_held(slim_raw, SLIM_REL)
    slim = load_slim(root)
    cited = cited_wp_ids(slim)
    included_ids = {row["wp_id"] for row in included}
    missing_cited = [wp_id for wp_id in cited if wp_id not in included_ids]
    if missing_cited:
        raise CompletenessError(
            "cited wp_id not in the included set at the pinned commit: "
            + ", ".join(missing_cited)
        )

    counts = completeness_counts(
        included,
        records,
        cited_papers=len(cited),
        secondary_ids=secondary_ids_from_overlay(root),
        excluded_count=excluded,
    )
    problems = completeness_problems(counts)
    if problems:
        raise CompletenessError(
            "completeness_problems: " + ", ".join(problems)
        )

    payload = {
        "schema_version": SCHEMA_VERSION,
        "record_type": RECORD_TYPE,
        "generator_version": GENERATOR_VERSION,
        "monitor_commit": commit,
        "monitor_whitepapers_sha256": sha256_hex(whitepapers_raw),
        "assessments_manifest_sha256": assessments_manifest_sha256(
            manifest_entries
        ),
        "site_inventory_sha256": sha256_hex(slim_raw),
        "computed_on": commit_utc_date(monitor, commit),
        "corpus_cutoff": corpus_cutoff_from_whitepapers(whitepapers),
    }
    payload.update(counts)
    text = dumps(payload)
    reject_held(text.encode("utf-8"), OUTPUT_REL)
    if not SHA256_RE.fullmatch(payload["monitor_whitepapers_sha256"]):
        raise CompletenessError("monitor_whitepapers_sha256 is not 64 hex")
    return payload


def output_path(root: Path, override: str | None) -> Path:
    if override:
        path = Path(override)
        return path if path.is_absolute() else (root / path)
    return root / OUTPUT_REL


def load_committed(path: Path) -> dict:
    if not path.is_file():
        raise CompletenessError(f"missing committed file {path}")
    raw = path.read_bytes()
    reject_held(raw, str(path))
    try:
        data = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise CompletenessError(f"{path} is not JSON: {exc}") from exc
    if not isinstance(data, dict):
        raise CompletenessError(f"{path} is not a JSON object")
    commit = data.get("monitor_commit")
    if not isinstance(commit, str) or not COMMIT_RE.fullmatch(commit):
        raise CompletenessError(
            f"{path} has no usable monitor_commit"
        )
    return data


def clone_monitor(commit: str, dest: Path) -> None:
    env = os.environ.copy()
    env.setdefault("GIT_TERMINAL_PROMPT", "0")
    clone = subprocess.run(
        ["git", "clone", "--filter=blob:none", "--no-checkout", MONITOR_CLONE_URL, str(dest)],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env=env,
    )
    if clone.returncode != 0:
        err = clone.stderr.decode("utf-8", "replace").strip()
        raise CompletenessError(
            "could not clone the monitor repository for --check: " + err
        )
    fetch_master = subprocess.run(
        ["git", "-C", str(dest), "fetch", "origin", "master:refs/remotes/origin/master"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env=env,
    )
    if fetch_master.returncode != 0:
        err = fetch_master.stderr.decode("utf-8", "replace").strip()
        raise CompletenessError(
            "could not fetch monitor master for --check: " + err
        )
    if not commit_exists(dest, commit):
        fetch_sha = subprocess.run(
            ["git", "-C", str(dest), "fetch", "--depth=1", "origin", commit],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            env=env,
        )
        if fetch_sha.returncode != 0 and not commit_exists(dest, commit):
            err = fetch_sha.stderr.decode("utf-8", "replace").strip()
            raise CompletenessError(
                f"could not fetch monitor commit {commit}: {err}"
            )


def resolve_monitor_checkout(
    checkout: str | None, commit: str
) -> tuple[Path, tempfile.TemporaryDirectory | None]:
    if checkout:
        path = Path(checkout).resolve()
        git_dir = git_run(path, ["rev-parse", "--git-dir"], check=False)
        if git_dir.returncode != 0:
            raise CompletenessError(
                f"monitor checkout {path} is not a git repository"
            )
        return path, None
    tmp = tempfile.TemporaryDirectory(prefix="s59-monitor-")
    clone_monitor(commit, Path(tmp.name))
    return Path(tmp.name), tmp


def write_output(path: Path, payload: dict) -> str:
    text = dumps(payload)
    reject_held(text.encode("utf-8"), str(path))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8", newline="\n")
    return text


def run_check(
    *,
    root: Path,
    checkout: str | None,
    commit_override: str | None,
    out: Path,
) -> int:
    committed = load_committed(out)
    commit = committed["monitor_commit"]
    if commit_override and commit_override != commit:
        raise CompletenessError(
            "--monitor-commit does not match the committed monitor_commit"
        )
    monitor, tmp = resolve_monitor_checkout(checkout, commit)
    try:
        payload = build_payload(root=root, monitor=monitor, commit=commit)
        expected = dumps(payload)
        actual = out.read_text(encoding="utf-8")
        if actual != expected:
            raise CompletenessError(
                f"{OUTPUT_REL} is out of date. "
                "Run build/generate_assessment_completeness.py "
                "--monitor-checkout DIR --monitor-commit SHA"
            )
    finally:
        if tmp is not None:
            tmp.cleanup()
    print(
        f"Assessment completeness matches {OUTPUT_REL} "
        f"(monitor {commit}, state {payload['completeness_state']}, "
        f"included {payload['total_included']})"
    )
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", help="Site repository root. Defaults to this repo.")
    parser.add_argument(
        "--monitor-checkout",
        help="Read-only git checkout of the monitor repository.",
    )
    parser.add_argument(
        "--monitor-commit",
        help="40-char SHA of the pinned monitor commit (must be on master).",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help=(
            "Read monitor_commit from the committed output, regenerate from "
            "that commit, and require identical bytes and master reachability."
        ),
    )
    parser.add_argument(
        "--output",
        help="Override output path. Defaults to data/assessment-completeness.json.",
    )
    args = parser.parse_args(argv)
    root = repo_root(args.root)
    out = output_path(root, args.output)
    try:
        if args.check:
            return run_check(
                root=root,
                checkout=args.monitor_checkout,
                commit_override=args.monitor_commit,
                out=out,
            )
        if not args.monitor_checkout or not args.monitor_commit:
            raise CompletenessError(
                "write mode requires --monitor-checkout DIR and --monitor-commit SHA"
            )
        payload = build_payload(
            root=root,
            monitor=Path(args.monitor_checkout).resolve(),
            commit=args.monitor_commit.lower(),
        )
        write_output(out, payload)
        print(
            f"wrote {out.relative_to(root) if out.is_relative_to(root) else out} "
            f"({payload['total_included']} included, "
            f"{payload['assessment_record_count']} records, "
            f"state {payload['completeness_state']})"
        )
        return 0
    except CompletenessError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
