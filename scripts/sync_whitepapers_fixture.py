#!/usr/bin/env python3
"""Copy or check build/fixtures/whitepapers.json against the monitor export.

The monitor repository is the source of truth:

  https://github.com/billbrietstout/ai-security-whitepaper-monitor

Published file, on the repository's default branch:

  data/whitepapers.json

The script asks the GitHub API for default_branch and fetches the file
from that branch. It does not hard-code main or master. Today the API
returns master. Monitor pull request 173 merged on 2026-11-01. That
export identifies each paper with wp_id, not id. A missing file is still
a warning, not a failure. A parsed export with no id and no wp_id is an
error. The script does not call that a content diff and does not write
the fixture.

Check (used in CI):

  python3 scripts/sync_whitepapers_fixture.py --check

The check fails when the fixture JSON differs from that file, or when the
fixture `updated` date is more than 14 days before the check date. If the
monitor file is not on the default branch yet, the check prints a warning
and does not fail for that absence. The age check still runs.

Refresh (writes the fixture only when the monitor file is present and
different):

  python3 scripts/sync_whitepapers_fixture.py

Exit codes:
  0  check passed, or refresh wrote nothing because the files already match
  1  check failed, fetch failed, or refresh could not update the fixture
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import date, datetime
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_FIXTURE = ROOT / "build" / "fixtures" / "whitepapers.json"
MONITOR_REPO = "billbrietstout/ai-security-whitepaper-monitor"
EXPORT_PATH = "data/whitepapers.json"
_REPO_RE = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")
_BRANCH_RE = re.compile(r"^[A-Za-z0-9._-]+$")
# Weekly monitor pass, plus a second week before CI fails.
MAX_FIXTURE_AGE_DAYS = 14
# raw.githubusercontent.com occasionally returns these for a live file.
RETRYABLE_HTTP = frozenset({502, 503, 504})
MAX_EXPORT_ATTEMPTS = 3
RETRY_BACKOFF_SECONDS = (0.05, 0.15)


class FetchResult:
    def __init__(self, status: str, body: bytes | None, detail: str) -> None:
        self.status = status  # ok, missing, error
        self.body = body
        self.detail = detail


def parse_as_of(text: str) -> date:
    try:
        return datetime.strptime(text, "%Y-%m-%d").date()
    except ValueError as exc:
        raise argparse.ArgumentTypeError(
            f"expected YYYY-MM-DD, got {text!r}"
        ) from exc


def canonical(data: object) -> str:
    return json.dumps(
        data, sort_keys=True, ensure_ascii=False, separators=(",", ":")
    )


def parse_updated(value: object) -> date | None:
    if not isinstance(value, str):
        return None
    text = value.strip()
    if len(text) >= 10:
        text = text[:10]
    try:
        return date.fromisoformat(text)
    except ValueError:
        return None


def paper_id(paper: object) -> str | None:
    """Id the checker can count. The monitor export uses wp_id."""
    if not isinstance(paper, dict):
        return None
    for key in ("id", "wp_id"):
        value = paper.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return None


def paper_map(data: object) -> dict[str, dict] | None:
    if not isinstance(data, dict):
        return None
    papers = data.get("papers")
    if not isinstance(papers, list):
        return None
    out: dict[str, dict] = {}
    for paper in papers:
        pid = paper_id(paper)
        if pid and isinstance(paper, dict):
            out[pid] = paper
    return out


def unusable_export_reason(data: object) -> str | None:
    """Why this parsed export must not be compared or written.

    None means the export has a papers array and every record has id or
    wp_id, so a content diff is meaningful. A string means the fetch
    returned JSON that cannot support that claim. An empty papers array
    and a non-empty array whose records use neither key both land here.
    """
    if not isinstance(data, dict) or not isinstance(data.get("papers"), list):
        return (
            "monitor export JSON has no papers array. "
            "Refusing to treat this as a content diff. "
            "The fixture was not changed."
        )
    papers = data["papers"]
    identified = sum(1 for paper in papers if paper_id(paper))
    if papers and identified == len(papers):
        return None
    keys: list[str] = []
    for paper in papers:
        if isinstance(paper, dict):
            keys = sorted(paper)[:12]
            break
    key_note = f" Keys on the first record: {', '.join(keys)}." if keys else ""
    return (
        "monitor export parsed but contains no usable paper ids "
        "(expected id or wp_id on every record). "
        f"Paper records: {len(papers)}. "
        f"Records with an id: {identified}.{key_note} "
        "Refusing to treat this as a content diff. "
        "The fixture was not changed."
    )


def clip(ids: list[str], limit: int = 12) -> str:
    if len(ids) <= limit:
        return ", ".join(ids)
    return ", ".join(ids[:limit]) + f", and {len(ids) - limit} more"


def classify_paper_changes(local: object, remote: object) -> dict:
    """Split two exports into added, modified, and removed paper ids.

    Comparison uses the same canonical JSON as the fixture check, so key
    order alone is not a modification. `changed` is added plus modified.
    That is the list `scripts/site_sync.py` reads when it is not given
    separate added and modified lists. `fixture_changed` is true when any
    byte of canonical JSON differs, including a top-level field.
    `metadata_only` means the paper ids and paper bodies match and some
    other field does not.

    Raises ValueError when either document has no usable paper id. The
    caller must not treat that as an empty inventory.
    """
    local_reason = unusable_export_reason(local)
    remote_reason = unusable_export_reason(remote)
    if local_reason or remote_reason:
        raise ValueError(local_reason or remote_reason)
    left = paper_map(local)
    right = paper_map(remote)
    if left is None or right is None:
        raise ValueError("monitor export has no papers array")
    added = sorted(set(right) - set(left))
    removed = sorted(set(left) - set(right))
    modified = sorted(
        pid
        for pid in set(left) & set(right)
        if canonical(left[pid]) != canonical(right[pid])
    )
    updated = ""
    if isinstance(remote, dict) and isinstance(remote.get("updated"), str):
        updated = remote["updated"].strip()[:10]
    same_papers = not added and not modified and not removed
    return {
        "updated": updated,
        "added": added,
        "modified": modified,
        "removed": removed,
        "changed": added + modified,
        "baseline_count": len(left),
        "monitor_count": len(right),
        "fixture_changed": canonical(local) != canonical(remote),
        "metadata_only": same_papers and canonical(local) != canonical(remote),
    }


def summarize_diff(local: object, remote: object) -> str:
    left = paper_map(local)
    right = paper_map(remote)
    if left is None or right is None:
        return "The two JSON documents are not the same shape."
    only_local = sorted(set(left) - set(right))
    only_remote = sorted(set(right) - set(left))
    changed = sorted(
        pid
        for pid in set(left) & set(right)
        if canonical(left[pid]) != canonical(right[pid])
    )
    parts = [f"Local papers: {len(left)}. Monitor papers: {len(right)}."]
    if only_remote:
        parts.append("In the monitor only: " + clip(only_remote) + ".")
    if only_local:
        parts.append("In the fixture only: " + clip(only_local) + ".")
    if changed:
        parts.append("Different paper body: " + clip(changed) + ".")
    if not only_remote and not only_local and not changed:
        parts.append(
            "Paper ids and paper bodies match. "
            "A top-level field other than the paper list differs."
        )
    return " ".join(parts)


def evaluate(
    local: object,
    fetched: FetchResult,
    *,
    today: date,
    max_age_days: int,
    url: str,
) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []
    if not isinstance(local, dict):
        errors.append(
            "fixture JSON must be an object with an updated date "
            "and a papers array"
        )
        return errors, warnings

    stamp = parse_updated(local.get("updated"))
    if stamp is None:
        errors.append(
            "fixture has no usable updated date (expected YYYY-MM-DD). "
            "Age cannot be checked."
        )
    else:
        age = (today - stamp).days
        if age > max_age_days:
            errors.append(
                f"fixture updated {stamp.isoformat()} is {age} days old, "
                f"which is more than {max_age_days} days. "
                "Refresh it with python3 scripts/sync_whitepapers_fixture.py "
                "and commit the file."
            )
        elif age < 0:
            warnings.append(
                f"fixture updated {stamp.isoformat()} is after the check date "
                f"{today.isoformat()}"
            )

    if fetched.status == "missing":
        warnings.append(
            "monitor export is not published at "
            f"{url} ({fetched.detail}). "
            "The file is data/whitepapers.json on the monitor "
            "repository's default branch. "
            "Fixture content was not compared to the monitor. "
            "The age check above still applies."
        )
        return errors, warnings
    if fetched.status != "ok" or fetched.body is None:
        errors.append(
            f"could not fetch the monitor export at {url}: {fetched.detail}"
        )
        return errors, warnings
    try:
        remote = json.loads(fetched.body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        errors.append(f"monitor export is not JSON: {exc}")
        return errors, warnings
    unusable = unusable_export_reason(remote)
    if unusable:
        errors.append(unusable)
        return errors, warnings
    if canonical(local) != canonical(remote):
        errors.append(
            "fixture differs from the monitor export. "
            + summarize_diff(local, remote)
        )
    return errors, warnings


def safe_repo(name: str) -> bool:
    return bool(_REPO_RE.fullmatch(name))


def safe_branch(name: str) -> bool:
    return bool(name) and not name.startswith(("-", ".")) and bool(
        _BRANCH_RE.fullmatch(name)
    )


def default_branch_from_payload(data: object) -> str | None:
    if not isinstance(data, dict):
        return None
    branch = data.get("default_branch")
    if not isinstance(branch, str) or not safe_branch(branch):
        return None
    return branch


def export_url(repo: str, branch: str, path: str = EXPORT_PATH) -> str:
    return f"https://raw.githubusercontent.com/{repo}/{branch}/{path}"


def _request_headers(url: str) -> dict[str, str]:
    headers = {
        "User-Agent": "aisharedresponsibility-fixture-check",
        "Accept": "application/vnd.github+json",
    }
    # The API call can use the Actions token. The raw file fetch stays
    # unauthenticated so a custom URL cannot receive the token.
    if url.startswith("https://api.github.com/"):
        token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
        if token:
            headers["Authorization"] = f"Bearer {token}"
    return headers


def resolve_default_branch(repo: str, timeout: int) -> tuple[str | None, str]:
    """Return (branch, error). branch is None when the API cannot be used."""
    if not safe_repo(repo):
        return None, f"monitor repo {repo!r} is not owner/name"
    url = f"https://api.github.com/repos/{repo}"
    req = urllib.request.Request(url, headers=_request_headers(url))
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body = resp.read()
    except urllib.error.HTTPError as exc:
        return None, f"HTTP {exc.code} from {url}"
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        reason = getattr(exc, "reason", exc)
        return None, f"{reason} from {url}"
    try:
        payload = json.loads(body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        return None, f"default-branch response is not JSON: {exc}"
    branch = default_branch_from_payload(payload)
    if branch is None:
        return None, f"no usable default_branch in {url}"
    return branch, ""


def fetch_export(
    url: str,
    timeout: int,
    *,
    sleep=None,
    attempts: int | None = None,
) -> FetchResult:
    """Fetch the monitor export. Retry short-lived 502/503/504 replies.

    Non-retryable HTTP errors such as 404 fail on the first response.
    `sleep` is injected by tests; production uses time.sleep.
    """
    sleeper = time.sleep if sleep is None else sleep
    max_attempts = MAX_EXPORT_ATTEMPTS if attempts is None else attempts
    if max_attempts < 1:
        max_attempts = 1
    last_error: FetchResult | None = None
    for index in range(max_attempts):
        req = urllib.request.Request(url, headers=_request_headers(url))
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return FetchResult("ok", resp.read(), f"HTTP {resp.status}")
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                return FetchResult("missing", None, f"HTTP {exc.code}")
            last_error = FetchResult(
                "error", None, f"HTTP {exc.code} {exc.reason}"
            )
            if exc.code in RETRYABLE_HTTP and index < max_attempts - 1:
                delay_index = min(index, len(RETRY_BACKOFF_SECONDS) - 1)
                sleeper(RETRY_BACKOFF_SECONDS[delay_index])
                continue
            return last_error
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            reason = getattr(exc, "reason", exc)
            return FetchResult("error", None, str(reason))
    return last_error or FetchResult("error", None, "retry exhausted")


def load_fixture(path: Path) -> tuple[object | None, str | None]:
    if not path.exists():
        return None, f"fixture not found: {path}"
    try:
        with path.open(encoding="utf-8") as fh:
            return json.load(fh), None
    except json.JSONDecodeError as exc:
        return None, f"fixture is not JSON: {path}: {exc}"
    except OSError as exc:
        return None, f"could not read fixture {path}: {exc}"


def emit(kind: str, msg: str) -> None:
    print(f"{kind.upper()}: {msg}")
    if os.environ.get("GITHUB_ACTIONS") == "true":
        safe = msg.replace("\r", " ").replace("\n", " ").replace("%", "%25")
        print(f"::{kind}::{safe}")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--fixture", type=Path, default=DEFAULT_FIXTURE)
    ap.add_argument("--repo", default=MONITOR_REPO)
    ap.add_argument(
        "--url",
        default="",
        help=(
            "Raw URL of the export. When omitted, ask the GitHub API "
            "for the repo default branch and fetch data/whitepapers.json "
            "from that branch."
        ),
    )
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--as-of", type=parse_as_of, default=None)
    ap.add_argument("--max-age", type=int, default=MAX_FIXTURE_AGE_DAYS)
    ap.add_argument("--timeout", type=int, default=30)
    args = ap.parse_args()
    today = args.as_of or date.today()

    local, load_err = load_fixture(args.fixture)
    if load_err and args.check:
        emit("error", load_err)
        return 1

    branch_note = ""
    if args.url:
        url = args.url
    else:
        branch, branch_err = resolve_default_branch(args.repo, args.timeout)
        if branch is None:
            emit(
                "error",
                "could not resolve the monitor default branch: " + branch_err,
            )
            return 1
        url = export_url(args.repo, branch)
        branch_note = f" Monitor default branch: {branch}."

    fetched = fetch_export(url, args.timeout)

    if args.check:
        errors, warnings = evaluate(
            local,
            fetched,
            today=today,
            max_age_days=args.max_age,
            url=url,
        )
        for msg in errors:
            emit("error", msg)
        for msg in warnings:
            emit("warning", msg)
        print(
            f"Summary: {len(errors)} error(s), {len(warnings)} warning(s). "
            f"As of {today.isoformat()}. Max age {args.max_age} days."
            f"{branch_note}"
        )
        return 1 if errors else 0

    if fetched.status == "missing":
        emit(
            "warning",
            "monitor export is not published at "
            f"{url} ({fetched.detail}). Fixture left unchanged.",
        )
        return 1
    if fetched.status != "ok" or fetched.body is None:
        emit(
            "error",
            f"could not fetch the monitor export at {url}: "
            f"{fetched.detail}",
        )
        return 1
    try:
        remote = json.loads(fetched.body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        emit("error", f"monitor export is not JSON: {exc}")
        return 1
    unusable = unusable_export_reason(remote)
    if unusable:
        emit("error", unusable)
        return 1
    if local is not None and canonical(local) == canonical(remote):
        print(f"Fixture already matches the monitor export: {args.fixture}")
        return 0
    text = json.dumps(remote, indent=2, ensure_ascii=False) + "\n"
    args.fixture.parent.mkdir(parents=True, exist_ok=True)
    args.fixture.write_text(text, encoding="utf-8")
    print(f"Wrote {args.fixture}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
