#!/usr/bin/env python3
"""Inventory transition ledger (N-23d, Section 5).

Checks schema, append-only order, classification, matching, states,
approval evidence, promotion, and paper identity history. The identity
history starting commit is a production constant. It is not a command
flag and is not read from the environment. Tests may pass a different
start only as a Python function argument.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import re
import subprocess
import sys
import unicodedata
from urllib.parse import urlsplit, urlunsplit
from urllib.request import Request, urlopen

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_REPO = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

# First develop first-parent commit whose fixture rows carry wp_id
# (1 November 2026). Changing this value needs Bill Stout's approval.
IDENTITY_HISTORY_START = "4240b8f6b218d810abb07ea027cac1a247710890"

LEDGER_REL = ".github/research-index/inventory-transitions.json"
FIXTURE_REL = "build/fixtures/whitepapers.json"
IDENTITIES_REL = ".github/research-index/review-records/independent-identities.json"
REVIEW_RECORDS_DIR = ".github/research-index/review-records"

LEDGER_SCHEMA = "inventory-transitions/1"
RECORD_SCHEMA = "inventory-transition-record/1"
IDENTITIES_SCHEMA = "independent-identities/1"
VERIFICATION_SCHEMA = "approval-verification/1"

RECORD_ID_RE = re.compile(r"^TR-[0-9]{4}$")
DIGEST_RE = re.compile(r"^[0-9a-f]{64}$")
COMMIT_RE = re.compile(r"^[0-9a-f]{40}$")
TIMESTAMP_RE = re.compile(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$")
PAPER_ID_RE = re.compile(r"^WP-[0-9]{4}$")
ZERO_SHA = "0" * 40

KINDS = ("removal", "migration", "correction", "reinstatement")
RECORD_FIELDS = (
    "schema",
    "record_id",
    "kind",
    "wp_id",
    "replacement_wp_id",
    "surviving_wp_id",
    "before_row_sha256",
    "after_row_sha256",
    "replacement_before_row_sha256",
    "replacement_after_row_sha256",
    "changes",
    "identity_before",
    "identity_after",
    "authorized_inventory_state_sha256",
    "base_commit",
    "reason",
    "created_at",
    "expires_at",
    "supersedes",
)
IDENTITY_FIELDS = ("arxiv_id", "doi", "title", "url")
CHANGE_FIELDS = ("field", "before_present", "before", "after_present", "after")
VERIFICATION_FIELDS = (
    "schema",
    "record_id",
    "record_digest",
    "monitor_commit",
    "authorization_pr",
    "authorization_final_head",
    "authorization_merge_commit",
    "reviewer",
    "review_id",
    "merger",
    "verifier",
    "verified_date",
    "facts_verified",
)
FACTS_ALLOWED = ("A5", "A6", "A7")

OWNER_GITHUB_LOGIN = "billbrietstout"
AUTOMATION_LOGINS = frozenset(
    {
        "github-actions[bot]",
        "github-actions",
        "dependabot[bot]",
        "cursor[bot]",
    }
)

PROMOTION_FILES = (
    "build/fixtures/whitepapers.json",
    "data/whitepapers.json",
    "data/whitepapers.slim.json",
    "data/whitepaper-inventory.slim.json",
    ".github/research-index/inventory-transitions.json",
    ".github/research-index/research-index.json",
    ".github/research-index/public-summary.json",
    ".github/research-index/research-index.delta.json",
    "data/research-provenance-registry.json",
)

ARXIV_URL_RE = re.compile(
    r"arxiv\.org/(?:abs|pdf)/([0-9]{4}\.[0-9]{4,5})(?:v[0-9]+)?(?:\.pdf)?",
    re.I,
)
DOI_URL_RE = re.compile(r"(?:https?://)?(?:dx\.)?doi\.org/(.+)$", re.I)


class CheckFail(Exception):
    def __init__(self, category, message):
        super().__init__(message)
        self.category = category
        self.message = message


class GitHubUnreadable(Exception):
    """Fake or live GitHub API could not be read (for example HTTP 403)."""


def fail(category, message):
    raise CheckFail(category, message)


def emit_fail(exc: CheckFail):
    text = f"{exc.category}: {exc.message}"
    print(text)
    print(text, file=sys.stderr)
    return 1


def canonical_bytes(value) -> bytes:
    _reject_non_integers(value)
    return json.dumps(
        value,
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
        allow_nan=False,
    ).encode("utf-8")


def canonical_sha256(value) -> str:
    return hashlib.sha256(canonical_bytes(value)).hexdigest()


def record_digest_line(digest: str) -> str:
    return f"record_digest sha256:{digest}"


def _reject_non_integers(value, path="$"):
    if value is None or isinstance(value, (bool, str)):
        return
    if isinstance(value, float) or type(value) is float:  # noqa: E721
        fail("N23D_LEDGER", f"{path} is a non-integer number")
    if isinstance(value, dict):
        for k, v in value.items():
            _reject_non_integers(v, f"{path}.{k}")
        return
    if isinstance(value, list):
        for i, v in enumerate(value):
            _reject_non_integers(v, f"{path}[{i}]")


def object_pairs_hook(pairs):
    seen = {}
    out = {}
    for key, value in pairs:
        if key in seen:
            fail("N23D_LEDGER", f"duplicate JSON key {key!r}")
        seen[key] = True
        out[key] = value
    return out


def parse_strict_json_bytes(data: bytes, category="N23D_LEDGER"):
    if data.startswith(b"\xef\xbb\xbf"):
        fail(category, "JSON has a UTF-8 byte order mark")
    if b"\r" in data:
        fail(category, "JSON contains a carriage return byte")
    if not data.endswith(b"\n") or data.endswith(b"\n\n"):
        fail(category, "JSON must end with exactly one line feed")
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError as exc:
        fail(category, f"JSON is not UTF-8: {exc}")
    try:
        return json.loads(
            text,
            object_pairs_hook=object_pairs_hook,
            parse_constant=_reject_constant,
            parse_float=_reject_float,
        )
    except CheckFail:
        raise
    except json.JSONDecodeError as exc:
        fail(category, f"JSON parse error: {exc}")


def _reject_constant(name):
    fail("N23D_LEDGER", f"non-finite JSON number {name}")


def _reject_float(value):
    fail("N23D_LEDGER", f"non-integer number {value}")


def parse_strict_json_file(path, category="N23D_LEDGER"):
    try:
        with open(path, "rb") as fh:
            data = fh.read()
    except OSError as exc:
        fail(category, f"cannot read {path}: {exc}")
    return parse_strict_json_bytes(data, category=category), data


def included_id_digest(wp_ids) -> str:
    ids = sorted(wp_ids)
    payload = ("\n".join(ids) + "\n").encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def is_included(row) -> bool:
    if not isinstance(row, dict):
        return False
    return row.get("decision") == "include" and row.get("state") == "open"


def arxiv_id_from_url(url):
    if not url:
        return None
    match = ARXIV_URL_RE.search(url)
    return match.group(1).lower() if match else None


def doi_from_url(url):
    if not url:
        return None
    match = DOI_URL_RE.search(url.strip())
    if not match:
        return None
    return match.group(1).rstrip("/").lower()


def normalize_url(url):
    if not url:
        return ""
    parts = urlsplit(url)
    path = parts.path
    if path.endswith("/") and path != "/":
        path = path[:-1]
    return urlunsplit((parts.scheme.lower(), parts.netloc.lower(), path, parts.query, ""))


def normalize_title(title):
    text = unicodedata.normalize("NFKC", title or "")
    text = text.casefold()
    return re.sub(r"\s+", " ", text).strip()


def identity_from_row(row):
    if row is None:
        return None
    url = row.get("url") or ""
    return {
        "arxiv_id": arxiv_id_from_url(url),
        "doi": doi_from_url(url),
        "title": normalize_title(row.get("title") or ""),
        "url": normalize_url(url),
    }


def identity_changed(before, after) -> bool:
    """Section 5.9 comparison. True when the two identities are not the same paper."""
    if before is None or after is None:
        return False
    b_arx, a_arx = before.get("arxiv_id"), after.get("arxiv_id")
    b_doi, a_doi = before.get("doi"), after.get("doi")
    if b_arx and not a_arx:
        return True
    if b_doi and not a_doi:
        return True
    added_arx = (not b_arx) and bool(a_arx)
    added_doi = (not b_doi) and bool(a_doi)
    if added_arx or added_doi:
        title_eq = before.get("title") == after.get("title")
        both_arx_differ = bool(b_arx and a_arx and b_arx != a_arx)
        both_doi_differ = bool(b_doi and a_doi and b_doi != a_doi)
        if title_eq and not both_arx_differ and not both_doi_differ:
            return False
        return True
    if b_arx and a_arx:
        return b_arx != a_arx
    if b_doi and a_doi:
        return b_doi != a_doi
    return before.get("url") != after.get("url")


def git(repo, *args, check=False):
    result = subprocess.run(
        ["git", "-C", repo, *args],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    if check and result.returncode != 0:
        fail(
            "N23D_HISTORY",
            f"git {' '.join(args)} failed: {result.stderr.decode('utf-8', 'replace').strip()}",
        )
    return result


def git_bytes(repo, *args):
    result = git(repo, *args)
    if result.returncode != 0:
        fail(
            "N23D_HISTORY",
            f"git {' '.join(args)} failed: {result.stderr.decode('utf-8', 'replace').strip()}",
        )
    return result.stdout


def git_text(repo, *args):
    return git_bytes(repo, *args).decode("utf-8")


def object_exists(repo, spec) -> bool:
    result = git(repo, "cat-file", "-e", spec)
    return result.returncode == 0


def is_shallow(repo) -> bool:
    result = git(repo, "rev-parse", "--is-shallow-repository")
    return result.stdout.decode("utf-8").strip() == "true"


def first_parent_list(repo, head):
    """Newest-first first-parent history of head, including head."""
    if not object_exists(repo, f"{head}^{{commit}}"):
        fail("N23D_HISTORY", f"missing object: commit {head}")
    text = git_text(repo, "rev-list", "--first-parent", head)
    return [line.strip() for line in text.splitlines() if line.strip()]


def oldest_first_history(repo, head):
    """Oldest-first first-parent history of head, including head."""
    return list(reversed(first_parent_list(repo, head)))


def first_parent_range(repo, start_exclusive, head):
    if start_exclusive == ZERO_SHA:
        fail("N23D_HISTORY", "push before value is all zeros")
    if not object_exists(repo, f"{start_exclusive}^{{commit}}"):
        fail("N23D_HISTORY", f"missing object: before commit {start_exclusive}")
    if not object_exists(repo, f"{head}^{{commit}}"):
        fail("N23D_HISTORY", f"missing object: head commit {head}")
    text = git_text(repo, "rev-list", "--first-parent", "--reverse", f"{start_exclusive}..{head}")
    return [line.strip() for line in text.splitlines() if line.strip()]


def committer_datetime(repo, commit) -> dt.datetime:
    raw = git_text(repo, "log", "-1", "--format=%cI", commit).strip()
    try:
        parsed = dt.datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        fail("N23D_HISTORY", f"cannot parse committer time for {commit}: {raw}")
    return parsed.astimezone(dt.timezone.utc)


def show_file(repo, commit, rel):
    spec = f"{commit}:{rel}"
    result = git(repo, "show", spec)
    if result.returncode != 0:
        return None
    return result.stdout


def blob_sha(repo, commit, rel):
    result = git(repo, "rev-parse", f"{commit}:{rel}")
    if result.returncode != 0:
        return None
    return result.stdout.decode("utf-8").strip()


def load_fixture_at(repo, commit):
    data = show_file(repo, commit, FIXTURE_REL)
    if data is None:
        fail("N23D_HISTORY", f"{FIXTURE_REL} missing at {commit}")
    try:
        doc = json.loads(data.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        fail("N23D_HISTORY", f"{FIXTURE_REL} unparsable at {commit}: {exc}")
    papers = doc.get("papers")
    if not isinstance(papers, list):
        fail("N23D_HISTORY", f"{FIXTURE_REL} has no papers list at {commit}")
    by_id = {}
    for i, row in enumerate(papers):
        if not isinstance(row, dict):
            fail("N23D_HISTORY", f"{FIXTURE_REL} row {i} is not an object at {commit}")
        wp_id = row.get("wp_id")
        if not isinstance(wp_id, str) or not PAPER_ID_RE.fullmatch(wp_id):
            fail("N23D_HISTORY", f"{FIXTURE_REL} row {i} has no wp_id at {commit}")
        if wp_id in by_id:
            fail("N23D_HISTORY", f"{FIXTURE_REL} repeated wp_id {wp_id} at {commit}")
        by_id[wp_id] = row
    return by_id


def included_ids(rows_by_id):
    return sorted(wp_id for wp_id, row in rows_by_id.items() if is_included(row))


def empty_ledger():
    return {"schema": LEDGER_SCHEMA, "records": []}


def load_ledger_bytes(data, category="N23D_LEDGER"):
    doc = parse_strict_json_bytes(data, category=category)
    if not isinstance(doc, dict):
        fail(category, "ledger is not a JSON object")
    extra = set(doc.keys()) - {"schema", "records"}
    if extra:
        fail(category, f"ledger has unknown fields {sorted(extra)}")
    missing = {"schema", "records"} - set(doc.keys())
    if missing:
        fail(category, f"ledger is missing fields {sorted(missing)}")
    if doc["schema"] != LEDGER_SCHEMA:
        fail(category, f"ledger schema {doc['schema']!r} is not {LEDGER_SCHEMA}")
    records = doc["records"]
    if not isinstance(records, list):
        fail(category, "ledger records is not an array")
    parsed = []
    seen_ids = set()
    for i, rec in enumerate(records):
        parsed.append(validate_record(rec, index=i))
        rid = parsed[-1]["record_id"]
        if rid in seen_ids:
            fail(category, f"record_id {rid} is reused")
        seen_ids.add(rid)
    return {"schema": LEDGER_SCHEMA, "records": parsed}


def load_ledger_at(repo, commit):
    data = show_file(repo, commit, LEDGER_REL)
    if data is None:
        return empty_ledger()
    return load_ledger_bytes(data)


def load_ledger_at_path(path):
    _doc, data = parse_strict_json_file(path)
    return load_ledger_bytes(data)


def validate_digest_or_null(value, field):
    if value is None:
        return None
    if not isinstance(value, str) or not DIGEST_RE.fullmatch(value):
        fail("N23D_LEDGER", f"{field} is not 64 lowercase hex characters or null")
    return value


def validate_record(rec, index=0):
    if not isinstance(rec, dict):
        fail("N23D_LEDGER", f"records[{index}] is not an object")
    keys = set(rec.keys())
    missing = [f for f in RECORD_FIELDS if f not in keys]
    extra = sorted(keys - set(RECORD_FIELDS))
    if missing:
        fail("N23D_LEDGER", f"records[{index}] missing fields {missing}")
    if extra:
        fail("N23D_LEDGER", f"records[{index}] unknown fields {extra}")
    if rec["schema"] != RECORD_SCHEMA:
        fail("N23D_LEDGER", f"records[{index}] schema is not {RECORD_SCHEMA}")
    if not isinstance(rec["record_id"], str) or not RECORD_ID_RE.fullmatch(rec["record_id"]):
        fail("N23D_LEDGER", f"records[{index}] record_id {rec['record_id']!r} is not TR-NNNN")
    if rec["kind"] not in KINDS:
        fail("N23D_LEDGER", f"records[{index}] kind {rec['kind']!r} is not allowed")
    if not isinstance(rec["wp_id"], str) or not PAPER_ID_RE.fullmatch(rec["wp_id"]):
        fail("N23D_LEDGER", f"records[{index}] wp_id is not a paper ID")
    if rec["kind"] == "migration":
        if not isinstance(rec["replacement_wp_id"], str) or not PAPER_ID_RE.fullmatch(rec["replacement_wp_id"]):
            fail("N23D_LEDGER", f"records[{index}] replacement_wp_id must be a paper ID for migration")
    elif rec["replacement_wp_id"] is not None:
        fail("N23D_LEDGER", f"records[{index}] replacement_wp_id must be null unless migration")
    if rec["surviving_wp_id"] is not None:
        if not isinstance(rec["surviving_wp_id"], str) or not PAPER_ID_RE.fullmatch(rec["surviving_wp_id"]):
            fail("N23D_LEDGER", f"records[{index}] surviving_wp_id is not a paper ID or null")
    for field in (
        "before_row_sha256",
        "after_row_sha256",
        "replacement_before_row_sha256",
        "replacement_after_row_sha256",
        "authorized_inventory_state_sha256",
    ):
        validate_digest_or_null(rec[field], f"records[{index}].{field}")
    if rec["kind"] != "migration":
        if rec["replacement_before_row_sha256"] is not None or rec["replacement_after_row_sha256"] is not None:
            fail("N23D_LEDGER", f"records[{index}] replacement row digests must be null unless migration")
    if rec["base_commit"] is not None:
        if not isinstance(rec["base_commit"], str) or not COMMIT_RE.fullmatch(rec["base_commit"]):
            fail("N23D_LEDGER", f"records[{index}] base_commit is not a full commit ID or null")
    if not isinstance(rec["reason"], str) or not rec["reason"].strip():
        fail("N23D_LEDGER", f"records[{index}] reason is empty")
    created = parse_timestamp(rec["created_at"], f"records[{index}].created_at")
    expires = parse_timestamp(rec["expires_at"], f"records[{index}].expires_at")
    if expires <= created:
        fail("N23D_LEDGER", f"records[{index}] expires_at is not later than created_at")
    if rec["supersedes"] is not None:
        if not isinstance(rec["supersedes"], str) or not RECORD_ID_RE.fullmatch(rec["supersedes"]):
            fail("N23D_LEDGER", f"records[{index}] supersedes is not a record_id or null")
        if rec["supersedes"] == rec["record_id"]:
            fail("N23D_LEDGER", f"records[{index}] supersedes itself")
    validate_changes(rec["changes"], index)
    validate_identity_field(rec["identity_before"], f"records[{index}].identity_before")
    validate_identity_field(rec["identity_after"], f"records[{index}].identity_after")
    return rec


def parse_timestamp(value, field) -> dt.datetime:
    if not isinstance(value, str) or not TIMESTAMP_RE.fullmatch(value):
        fail("N23D_LEDGER", f"{field} is not RFC 3339 UTC YYYY-MM-DDTHH:MM:SSZ")
    return dt.datetime.strptime(value, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc)


def validate_identity_field(value, field):
    if value is None:
        return
    if not isinstance(value, dict):
        fail("N23D_LEDGER", f"{field} is not an object or null")
    extra = sorted(set(value.keys()) - set(IDENTITY_FIELDS))
    missing = [f for f in IDENTITY_FIELDS if f not in value]
    if extra or missing:
        fail("N23D_LEDGER", f"{field} keys must be exactly {IDENTITY_FIELDS}")
    for key in ("arxiv_id", "doi"):
        val = value[key]
        if val is not None and not isinstance(val, str):
            fail("N23D_LEDGER", f"{field}.{key} must be a string or null")
    for key in ("title", "url"):
        if not isinstance(value[key], str):
            fail("N23D_LEDGER", f"{field}.{key} must be a string")


def validate_changes(changes, index):
    if not isinstance(changes, list):
        fail("N23D_LEDGER", f"records[{index}].changes is not an array")
    fields = []
    for i, entry in enumerate(changes):
        if not isinstance(entry, dict):
            fail("N23D_LEDGER", f"records[{index}].changes[{i}] is not an object")
        extra = sorted(set(entry.keys()) - set(CHANGE_FIELDS))
        missing = [f for f in CHANGE_FIELDS if f not in entry]
        if extra or missing:
            fail("N23D_LEDGER", f"records[{index}].changes[{i}] keys must be exactly {CHANGE_FIELDS}")
        if not isinstance(entry["field"], str) or not entry["field"]:
            fail("N23D_LEDGER", f"records[{index}].changes[{i}].field is empty")
        if not isinstance(entry["before_present"], bool) or not isinstance(entry["after_present"], bool):
            fail("N23D_LEDGER", f"records[{index}].changes[{i}] present flags must be boolean")
        if not entry["before_present"] and entry["before"] is not None:
            fail("N23D_LEDGER", f"records[{index}].changes[{i}].before must be null when not present")
        if not entry["after_present"] and entry["after"] is not None:
            fail("N23D_LEDGER", f"records[{index}].changes[{i}].after must be null when not present")
        fields.append(entry["field"])
    if fields != sorted(fields):
        fail("N23D_LEDGER", f"records[{index}].changes is not sorted by field name")
    if len(fields) != len(set(fields)):
        fail("N23D_LEDGER", f"records[{index}].changes has duplicate fields")


def row_changes(before_row, after_row):
    if before_row is None or after_row is None:
        return []
    keys = sorted(set(before_row) | set(after_row))
    out = []
    for field in keys:
        b_present = field in before_row
        a_present = field in after_row
        before = before_row.get(field) if b_present else None
        after = after_row.get(field) if a_present else None
        if b_present == a_present and before == after:
            continue
        out.append(
            {
                "field": field,
                "before_present": b_present,
                "before": before if b_present else None,
                "after_present": a_present,
                "after": after if a_present else None,
            }
        )
    return out


def apply_changes(before_row, changes):
    result = dict(before_row)
    for entry in changes:
        field = entry["field"]
        if entry["after_present"]:
            result[field] = entry["after"]
        else:
            result.pop(field, None)
    return result


def ledger_introducing_commit(repo, head, record_id):
    """Oldest first-parent commit of head at which the record appears."""
    return introducing_commit_for(repo, head, record_id, oldest_first_history(repo, head))


def check_append_only(base_ledger, head_ledger):
    base_recs = base_ledger["records"]
    head_recs = head_ledger["records"]
    if len(head_recs) < len(base_recs):
        fail("N23D_LEDGER", "ledger records were deleted or shortened")
    for i, rec in enumerate(base_recs):
        if canonical_sha256(head_recs[i]) != canonical_sha256(rec):
            fail("N23D_LEDGER", f"ledger record {rec['record_id']} was edited, reordered, or replaced")
    for rec in head_recs[len(base_recs):]:
        if rec["supersedes"] is not None:
            earlier_ids = [r["record_id"] for r in head_recs[: head_recs.index(rec)]]
            if rec["supersedes"] not in earlier_ids:
                fail("N23D_LEDGER", f"{rec['record_id']} supersedes a record that is not earlier")
            target = next(r for r in head_recs if r["record_id"] == rec["supersedes"])
            if target["wp_id"] != rec["wp_id"]:
                fail("N23D_LEDGER", f"{rec['record_id']} supersedes a different wp_id")


def check_supersession_graph(records):
    by_id = {r["record_id"]: r for r in records}
    named = {}
    for rec in records:
        target = rec["supersedes"]
        if target is None:
            continue
        if target not in by_id:
            fail("N23D_LEDGER", f"{rec['record_id']} supersedes unknown {target}")
        if target in named:
            fail("N23D_LEDGER", f"{target} is named by more than one successor")
        named[target] = rec["record_id"]
        # earlier-only already checked; still test cycles
        seen = set()
        cur = rec["record_id"]
        while cur:
            if cur in seen:
                fail("N23D_LEDGER", f"supersession cycle involving {rec['record_id']}")
            seen.add(cur)
            nxt = by_id[cur]["supersedes"]
            cur = nxt


def classify_transitions(base_rows, head_rows, unresolved_duplicates):
    """Return (required, optional, all_events) or raise N23D_TRANSITION."""
    ids = sorted(set(base_rows) | set(head_rows))
    membership = {}
    identity = {}
    for wp_id in ids:
        b = base_rows.get(wp_id)
        h = head_rows.get(wp_id)
        b_inc = is_included(b)
        h_inc = is_included(h)
        membership[wp_id] = (b_inc, h_inc)
        if b is not None and h is not None:
            identity[wp_id] = identity_changed(identity_from_row(b), identity_from_row(h))
        else:
            identity[wp_id] = False

    for wp_id in ids:
        b = base_rows.get(wp_id)
        h = head_rows.get(wp_id)
        if b is None or h is None:
            continue
        b_inc, h_inc = membership[wp_id]
        if b_inc != h_inc and identity[wp_id]:
            fail(
                "N23D_TRANSITION",
                f"{wp_id} changes membership and source identity in one change (compound); "
                "separate into independently reviewed transitions",
            )

    leaving = [wp_id for wp_id in ids if membership[wp_id][0] and not membership[wp_id][1]]
    entering = [wp_id for wp_id in ids if (not membership[wp_id][0]) and membership[wp_id][1]]

    candidates = []
    for leave_id in leaving:
        for enter_id in entering:
            if enter_id in unresolved_duplicates:
                continue
            before_row = base_rows.get(leave_id)
            after_row = head_rows.get(enter_id)
            if before_row is None or after_row is None:
                continue
            if identity_changed(identity_from_row(before_row), identity_from_row(after_row)):
                continue
            candidates.append((leave_id, enter_id))

    leave_count = {}
    enter_count = {}
    for leave_id, enter_id in candidates:
        leave_count[leave_id] = leave_count.get(leave_id, 0) + 1
        enter_count[enter_id] = enter_count.get(enter_id, 0) + 1
    for leave_id, n in leave_count.items():
        if n > 1:
            fail("N23D_TRANSITION", f"{leave_id} is in more than one migration candidate pair")
    for enter_id, n in enter_count.items():
        if n > 1:
            fail("N23D_TRANSITION", f"{enter_id} is in more than one migration candidate pair")

    covered = set()
    required = []
    optional = []
    for leave_id, enter_id in candidates:
        event = {
            "kind": "migration",
            "wp_id": leave_id,
            "replacement_wp_id": enter_id,
            "required": True,
        }
        required.append(event)
        covered.add(leave_id)
        covered.add(enter_id)

    for wp_id in ids:
        if wp_id in covered:
            continue
        b = base_rows.get(wp_id)
        h = head_rows.get(wp_id)
        b_inc, h_inc = membership[wp_id]
        if b_inc and not h_inc:
            surviving = None
            if h is not None and h.get("decision") == "duplicate":
                surviving = h.get("surviving_wp_id") or True
            required.append(
                {
                    "kind": "removal",
                    "wp_id": wp_id,
                    "replacement_wp_id": None,
                    "surviving_required": bool(h is not None and h.get("decision") == "duplicate"),
                    "required": True,
                }
            )
            continue
        if (not b_inc) and h_inc:
            if wp_id in unresolved_duplicates:
                required.append(
                    {
                        "kind": "reinstatement",
                        "wp_id": wp_id,
                        "replacement_wp_id": None,
                        "required": True,
                    }
                )
            else:
                optional.append(
                    {
                        "kind": "reinstatement",
                        "wp_id": wp_id,
                        "replacement_wp_id": None,
                        "required": False,
                    }
                )
            continue
        if b is not None and h is not None and identity[wp_id]:
            required.append(
                {
                    "kind": "correction",
                    "wp_id": wp_id,
                    "replacement_wp_id": None,
                    "required": True,
                }
            )
            continue
        if b != h:
            optional.append(
                {
                    "kind": "correction",
                    "wp_id": wp_id,
                    "replacement_wp_id": None,
                    "required": False,
                }
            )
    return required, optional


def event_row_digests(event, base_rows, head_rows):
    wp_id = event["wp_id"]
    before = base_rows.get(wp_id)
    after = head_rows.get(wp_id)
    out = {
        "before_row_sha256": None if before is None else canonical_sha256(before),
        "after_row_sha256": None if after is None else canonical_sha256(after),
        "replacement_wp_id": event.get("replacement_wp_id"),
        "replacement_before_row_sha256": None,
        "replacement_after_row_sha256": None,
        "changes": row_changes(before, after),
        "identity_before": identity_from_row(before),
        "identity_after": identity_from_row(after),
        "surviving_wp_id": None,
    }
    if event["kind"] == "migration":
        rep = event["replacement_wp_id"]
        rb = base_rows.get(rep)
        ra = head_rows.get(rep)
        out["replacement_before_row_sha256"] = None if rb is None else canonical_sha256(rb)
        out["replacement_after_row_sha256"] = None if ra is None else canonical_sha256(ra)
        out["identity_after"] = identity_from_row(ra)
        out["changes"] = []
    if event["kind"] == "removal":
        after_row = head_rows.get(wp_id)
        if after_row is not None and after_row.get("decision") == "duplicate":
            out["surviving_wp_id"] = after_row.get("surviving_wp_id")
    return out


def records_match_event(record, event, base_digest, base_rows, head_rows):
    facts = event_row_digests(event, base_rows, head_rows)
    if record["kind"] != event["kind"]:
        return False
    if record["wp_id"] != event["wp_id"]:
        return False
    if record["replacement_wp_id"] != event.get("replacement_wp_id"):
        return False
    if record["authorized_inventory_state_sha256"] != base_digest:
        return False
    for key in (
        "before_row_sha256",
        "after_row_sha256",
        "replacement_before_row_sha256",
        "replacement_after_row_sha256",
    ):
        if record[key] != facts[key]:
            return False
    if record["kind"] == "removal" and event.get("surviving_required"):
        if not record["surviving_wp_id"]:
            return False
        surviving_row = head_rows.get(record["surviving_wp_id"])
        if not is_included(surviving_row):
            return False
    if record["surviving_wp_id"] != facts["surviving_wp_id"] and record["kind"] == "removal":
        if facts["surviving_wp_id"] != record["surviving_wp_id"]:
            # Allow explicit surviving_wp_id on the record when the after row stores it.
            if record["surviving_wp_id"] != (head_rows.get(event["wp_id"]) or {}).get("surviving_wp_id") and not event.get("surviving_required"):
                if record["surviving_wp_id"] is not None:
                    return False
    if record["changes"] != facts["changes"] and event["kind"] != "migration":
        if before_and_after_exist(record):
            if record["changes"] != facts["changes"]:
                return False
    if record["identity_before"] != facts["identity_before"]:
        if not (record["before_row_sha256"] is None and facts["before_row_sha256"] is None):
            return False
    if record["identity_after"] != facts["identity_after"]:
        if not (record["after_row_sha256"] is None and facts["after_row_sha256"] is None):
            return False
    return True


def before_and_after_exist(record):
    return record["before_row_sha256"] is not None and record["after_row_sha256"] is not None


def live_records(states):
    return [rid for rid, st in states.items() if st == "live"]


def derive_states(repo, head, now, ledger_intro_commit, records, start=IDENTITY_HISTORY_START):
    """Derive record states at head by walking first-parent history after intro.

    States are evaluated only at and after the commit that first adds the
    ledger. A record introduced in the same commit as its transition is not
    valid; that is checked separately when matching.
    """
    states = {r["record_id"]: "live" for r in records}
    successor_of = {}
    for rec in records:
        if rec["supersedes"]:
            successor_of[rec["supersedes"]] = rec["record_id"]

    history = oldest_first_history(repo, head)
    if ledger_intro_commit is None:
        return states

    try:
        intro_index = history.index(ledger_intro_commit)
    except ValueError:
        fail("N23D_HISTORY", "ledger introducing commit is not on first-parent history")

    blob_cache = {}
    rows_cache = {}

    def rows_at(commit):
        sha = blob_sha(repo, commit, FIXTURE_REL)
        if sha is None:
            fail("N23D_HISTORY", f"{FIXTURE_REL} missing at {commit}")
        if sha in rows_cache:
            return rows_cache[sha]
        rows_cache[sha] = load_fixture_at(repo, commit)
        blob_cache[commit] = sha
        return rows_cache[sha]

    def included_digest_at(commit):
        return included_id_digest(included_ids(rows_at(commit)))

    by_id = {r["record_id"]: r for r in records}
    consumed_at = {}
    lapsed_at = {}

    # Walk commits after the ledger introduction.
    for i in range(intro_index + 1, len(history)):
        commit = history[i]
        parent = history[i - 1]
        parent_rows = rows_at(parent)
        commit_rows = rows_at(commit)
        parent_digest = included_id_digest(included_ids(parent_rows))
        commit_digest = included_id_digest(included_ids(commit_rows))
        commit_time = committer_datetime(repo, commit)
        ledger_now = load_ledger_at(repo, commit)
        present_ids = {r["record_id"] for r in ledger_now["records"]}

        for rec in records:
            rid = rec["record_id"]
            if states[rid] != "live":
                continue
            if rid not in present_ids:
                continue
            intro = introducing_commit_for(repo, commit, rid, history)
            if intro is None or history.index(intro) >= i:
                continue
            if rec["supersedes"] and rec["supersedes"] in states:
                # successor present: mark target superseded when successor is on develop
                pass
            facts = None
            # consumed: exact before in parent and after in commit
            if rows_match_record(rec, parent_rows, commit_rows):
                if commit_time >= parse_timestamp(rec["expires_at"], "expires_at"):
                    states[rid] = "expired"
                    continue
                states[rid] = "consumed"
                consumed_at[rid] = commit
                continue
            if parent_digest != rec["authorized_inventory_state_sha256"]:
                continue
            if commit_digest != parent_digest and not rows_match_record(rec, parent_rows, commit_rows):
                if rec["kind"] in ("removal", "migration"):
                    states[rid] = "lapsed"
                    lapsed_at[rid] = commit

        for rec in ledger_now["records"]:
            if rec["supersedes"] and rec["supersedes"] in states and states[rec["supersedes"]] == "live":
                intro_succ = introducing_commit_for(repo, commit, rec["record_id"], history)
                if intro_succ == commit:
                    # supersession takes effect when the successor merges
                    if states[rec["supersedes"]] == "consumed":
                        fail("N23D_LEDGER", f"{rec['record_id']} supersedes consumed {rec['supersedes']}")
                    states[rec["supersedes"]] = "superseded"

        for rec in records:
            rid = rec["record_id"]
            if states[rid] != "live":
                continue
            intro = introducing_commit_for(repo, commit, rid, history)
            if intro is None:
                continue
            if commit_time >= parse_timestamp(rec["expires_at"], "expires_at") and states[rid] == "live":
                # expired only if not consumed; evaluated at this commit time
                states[rid] = "expired"

    # At head, re-evaluate expiry for still-live records using `now` for PR
    # proposed-application checks. Push/promotion pass committer time as now.
    for rec in records:
        rid = rec["record_id"]
        if states[rid] != "live":
            continue
        if now is not None and now >= parse_timestamp(rec["expires_at"], "expires_at"):
            states[rid] = "expired"
    return states


def introducing_commit_for(repo, head, record_id, history_oldest_first):
    first = None
    for commit in history_oldest_first:
        ledger = load_ledger_at(repo, commit)
        ids = {r["record_id"] for r in ledger["records"]}
        if record_id in ids:
            first = commit
            break
    return first


def rows_match_record(rec, parent_rows, commit_rows):
    before = parent_rows.get(rec["wp_id"])
    after = commit_rows.get(rec["wp_id"])
    before_hash = None if before is None else canonical_sha256(before)
    after_hash = None if after is None else canonical_sha256(after)
    if rec["before_row_sha256"] != before_hash or rec["after_row_sha256"] != after_hash:
        if rec["kind"] != "migration":
            return False
    if rec["kind"] == "migration":
        if rec["before_row_sha256"] != before_hash:
            return False
        rb = parent_rows.get(rec["replacement_wp_id"])
        ra = commit_rows.get(rec["replacement_wp_id"])
        rbh = None if rb is None else canonical_sha256(rb)
        rah = None if ra is None else canonical_sha256(ra)
        if rec["replacement_before_row_sha256"] != rbh or rec["replacement_after_row_sha256"] != rah:
            return False
        # original after may be absent
        if rec["after_row_sha256"] != after_hash:
            return False
    return True


def load_identities_at(repo, commit):
    data = show_file(repo, commit, IDENTITIES_REL)
    if data is None:
        fail("N23D_APPROVAL", f"{IDENTITIES_REL} is missing at {commit}")
    doc = parse_strict_json_bytes(data, category="N23D_APPROVAL")
    if not isinstance(doc, dict) or doc.get("schema") != IDENTITIES_SCHEMA:
        fail("N23D_APPROVAL", "independent-identities.json schema is not independent-identities/1")
    identities = doc.get("identities")
    if not isinstance(identities, list):
        fail("N23D_APPROVAL", "independent-identities.json identities is not an array")
    logins = []
    for item in identities:
        if not isinstance(item, dict) or not isinstance(item.get("github_login"), str) or not item["github_login"]:
            fail("N23D_APPROVAL", "independent-identities.json entry is missing github_login")
        logins.append(item["github_login"])
    return logins, doc


def find_ledger_intro_commit(repo, head):
    history = oldest_first_history(repo, head)
    first = None
    for commit in history:
        if show_file(repo, commit, LEDGER_REL) is not None:
            first = commit
            break
    return first


def check_identity_history(repo, head, start=IDENTITY_HISTORY_START, ledger_intro=None, consumed_corrections=None):
    """Walk first-parent history from start to head. Test-only `start` argument.

    No command-line flag or environment variable may change `start`.
    """
    if os.environ.get("INVENTORY_IDENTITY_START") or os.environ.get("IDENTITY_HISTORY_START"):
        fail("N23D_HISTORY", "identity history start cannot be set from the environment")
    if is_shallow(repo):
        fail("N23D_HISTORY", "shallow clone: first-parent history is incomplete")
    if not object_exists(repo, f"{start}^{{commit}}"):
        fail("N23D_HISTORY", f"missing object: starting commit {start}")
    history = oldest_first_history(repo, head)
    if start not in history:
        fail("N23D_HISTORY", f"starting commit {start} is not on the first-parent history of {head}")
    start_index = history.index(start)
    commits = history[start_index:]
    established = {}
    blob_to_rows = {}
    prev_present = {}
    consumed_corrections = consumed_corrections or set()
    for commit in commits:
        sha = blob_sha(repo, commit, FIXTURE_REL)
        if sha is None:
            fail("N23D_HISTORY", f"{FIXTURE_REL} missing at {commit}")
        if sha not in blob_to_rows:
            blob_to_rows[sha] = load_fixture_at(repo, commit)
        rows = blob_to_rows[sha]
        for wp_id, row in rows.items():
            ident = identity_from_row(row)
            if wp_id not in established:
                established[wp_id] = ident
                prev_present[wp_id] = True
                continue
            changed = identity_changed(established[wp_id], ident)
            if not changed:
                established[wp_id] = ident
                prev_present[wp_id] = True
                continue
            # Identity change. Before ledger intro there are no correction records.
            if ledger_intro is None or commit == start or (
                ledger_intro is not None and history.index(commit) <= history.index(ledger_intro)
            ):
                if ledger_intro is None or history.index(commit) < history.index(ledger_intro):
                    fail(
                        "N23D_HISTORY",
                        f"identity continuity is not established for {wp_id} at {commit}: "
                        "source identity changed before the ledger introduction commit",
                    )
            if wp_id not in prev_present:
                fail(
                    "N23D_HISTORY",
                    f"{wp_id} returned at {commit} with an identity change; "
                    "no record kind permits reassignment",
                )
            if wp_id not in consumed_corrections:
                fail(
                    "N23D_HISTORY",
                    f"{wp_id} identity change at {commit} needs a consumed correction record",
                )
            established[wp_id] = ident
            prev_present[wp_id] = True
        for wp_id in list(prev_present):
            if wp_id not in rows:
                prev_present.pop(wp_id, None)
    return established


def match_required(required, optional, live, records, base_digest, base_rows, head_rows, states=None):
    states = states or {}
    by_id = {r["record_id"]: r for r in records}
    live_recs = [by_id[rid] for rid in live if rid in by_id]
    named = {}
    for rec in live_recs:
        for key in (rec["wp_id"], rec["replacement_wp_id"]):
            if not key:
                continue
            if key in named:
                fail("N23D_LEDGER", f"two live records name {key}")
            named[key] = rec["record_id"]

    applied = set()
    for event in required:
        matches = [
            rec
            for rec in live_recs
            if records_match_event(rec, event, base_digest, base_rows, head_rows)
        ]
        if len(matches) > 1:
            fail(
                "N23D_LEDGER",
                f"two live records match {event['kind']} {event['wp_id']}",
            )
        if len(matches) == 0:
            any_state = [
                rec
                for rec in records
                if records_match_event(rec, event, base_digest, base_rows, head_rows)
            ]
            if any_state:
                rec = any_state[0]
                st = states.get(rec["record_id"], "unknown")
                fail(
                    "N23D_STATE",
                    f"{rec['record_id']} is {st} and cannot match {event['kind']} {event['wp_id']}",
                )
            same_wp = [
                rec
                for rec in records
                if rec["kind"] == event["kind"]
                and rec["wp_id"] == event["wp_id"]
                and states.get(rec["record_id"]) not in (None, "live")
            ]
            if same_wp:
                rec = same_wp[0]
                st = states.get(rec["record_id"], "unknown")
                fail(
                    "N23D_STATE",
                    f"{rec['record_id']} is {st} and cannot match {event['kind']} {event['wp_id']}",
                )
            fail(
                "N23D_TRANSITION",
                f"no live {event['kind']} record matches {event['wp_id']}",
            )
        applied.add(matches[0]["record_id"])

    for event in optional:
        matches = [
            rec
            for rec in live_recs
            if records_match_event(rec, event, base_digest, base_rows, head_rows)
        ]
        if len(matches) > 1:
            fail("N23D_LEDGER", f"two live records match optional {event['kind']} {event['wp_id']}")
        if len(matches) == 1:
            applied.add(matches[0]["record_id"])
            rec = matches[0]
            if rec["kind"] != event["kind"] or rec["wp_id"] != event["wp_id"]:
                fail("N23D_TRANSITION", f"optional record {rec['record_id']} does not match exactly")

    leaving = any(e["kind"] in ("removal", "migration") for e in required)
    if leaving:
        for rec in live_recs:
            if rec["kind"] in ("removal", "migration") and rec["authorized_inventory_state_sha256"] == base_digest:
                if rec["record_id"] not in applied:
                    fail(
                        "N23D_TRANSITION",
                        f"live {rec['kind']} record {rec['record_id']} was not applied (unused record)",
                    )
    return applied


def fixture_unchanged(repo, base, head) -> bool:
    return blob_sha(repo, base, FIXTURE_REL) == blob_sha(repo, head, FIXTURE_REL)


def unresolved_duplicates_at(repo, head, ledger_intro, records, states):
    if ledger_intro is None:
        return set()
    history = oldest_first_history(repo, head)
    if ledger_intro not in history:
        return set()
    flagged = set()
    blob_to_rows = {}
    prev_commit = None
    for commit in history[history.index(ledger_intro) : history.index(head) + 1]:
        sha = blob_sha(repo, commit, FIXTURE_REL)
        if sha is None:
            prev_commit = commit
            continue
        if sha not in blob_to_rows:
            blob_to_rows[sha] = load_fixture_at(repo, commit)
        rows = blob_to_rows[sha]
        for wp_id, row in rows.items():
            if row.get("decision") == "duplicate":
                flagged.add(wp_id)
        if prev_commit is not None:
            prev_sha = blob_sha(repo, prev_commit, FIXTURE_REL)
            if prev_sha is not None:
                prev_rows = blob_to_rows.setdefault(prev_sha, load_fixture_at(repo, prev_commit))
                for rec in records:
                    if rec["kind"] != "reinstatement":
                        continue
                    if rows_match_record(rec, prev_rows, rows):
                        flagged.discard(rec["wp_id"])
        prev_commit = commit
    return flagged


def check_created_at_vs_intro(repo, rec, intro_commit):
    created = parse_timestamp(rec["created_at"], "created_at")
    intro_time = committer_datetime(repo, intro_commit)
    if created - intro_time > dt.timedelta(seconds=1):
        fail("N23D_LEDGER", f"{rec['record_id']} created_at is later than the introducing committer time")


def github_api_get(url, token):
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "ai-shared-responsibility-inventory-transitions",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = Request(url, headers=headers)
    try:
        with urlopen(req, timeout=30) as resp:
            return json.loads(resp.read().decode("utf-8")), resp.status
    except Exception as exc:
        fail("N23D_APPROVAL", f"GitHub API read failed: {exc}")


class NullGitHubClient:
    """Offline client. Cannot establish A5, A6, or A7 authority."""

    def pull_for_commit(self, sha):
        return None

    def reviews(self, pr_number):
        return []

    def merged_by(self, pr_number):
        return None


class LiveGitHubClient:
    def __init__(self, owner, repo_name, token):
        self.owner = owner
        self.repo_name = repo_name
        self.token = token
        self.base = f"https://api.github.com/repos/{owner}/{repo_name}"

    def pull_for_commit(self, sha):
        data, _status = github_api_get(f"{self.base}/commits/{sha}/pulls", self.token)
        if not isinstance(data, list) or not data:
            return None
        return data[0]

    def reviews(self, pr_number):
        data, _status = github_api_get(f"{self.base}/pulls/{pr_number}/reviews", self.token)
        return data if isinstance(data, list) else []

    def merged_by(self, pr_number):
        data, _status = github_api_get(f"{self.base}/pulls/{pr_number}", self.token)
        merged = (data or {}).get("merged_by") or {}
        return merged.get("login")


def parse_record_digest_line(message, digest):
    """Return the monitor commit from an A3 line, or None if the exact digest is absent."""
    monitor_commit = None
    for ln in message.splitlines():
        parts = ln.strip().split()
        if (
            len(parts) >= 4
            and parts[0] == "record_digest"
            and parts[1] == f"sha256:{digest}"
            and parts[2] == "monitor_commit"
        ):
            monitor_commit = parts[3]
            break
    if monitor_commit and COMMIT_RE.fullmatch(monitor_commit):
        return monitor_commit
    return None


def ledger_only_paths(names):
    names = [n.strip() for n in names if n.strip()]
    return names == [LEDGER_REL] or set(names) == {LEDGER_REL}


def verify_monitor_commit(monitor_repo, monitor_commit, rec):
    """A4: the named monitor commit exists, is on master, and reproduces after rows."""
    if not monitor_repo:
        return
    if not object_exists(monitor_repo, f"{monitor_commit}^{{commit}}"):
        fail("N23D_APPROVAL", f"monitor commit {monitor_commit} does not exist")
    master = git_text(monitor_repo, "rev-parse", "master").strip()
    ancestor = git(monitor_repo, "merge-base", "--is-ancestor", monitor_commit, master)
    if ancestor.returncode != 0:
        fail("N23D_APPROVAL", f"monitor commit {monitor_commit} is not reachable from master")
    data = show_file(monitor_repo, monitor_commit, "data/whitepapers.json")
    if data is None:
        fail("N23D_APPROVAL", f"monitor commit {monitor_commit} has no data/whitepapers.json")
    try:
        doc = json.loads(data.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        fail("N23D_APPROVAL", f"monitor whitepapers.json is unparsable: {exc}")
    papers = doc.get("papers")
    if not isinstance(papers, list):
        fail("N23D_APPROVAL", "monitor whitepapers.json has no papers list")
    by_id = {}
    for row in papers:
        if isinstance(row, dict) and isinstance(row.get("wp_id"), str):
            by_id[row["wp_id"]] = row

    def row_hash(wp_id):
        row = by_id.get(wp_id)
        return None if row is None else canonical_sha256(row)

    if rec["after_row_sha256"] is None:
        if rec["wp_id"] in by_id:
            fail(
                "N23D_APPROVAL",
                f"monitor commit still contains {rec['wp_id']} which the record claims is absent",
            )
    else:
        got = row_hash(rec["wp_id"])
        if got != rec["after_row_sha256"]:
            fail(
                "N23D_APPROVAL",
                f"monitor commit cannot reproduce the after row of {rec['record_id']}",
            )
    if rec["kind"] == "migration":
        got = row_hash(rec["replacement_wp_id"])
        if got != rec["replacement_after_row_sha256"]:
            fail(
                "N23D_APPROVAL",
                f"monitor commit replacement row digest mismatch for {rec['record_id']}",
            )


def check_approval_for_record(
    repo,
    rec,
    intro_commit,
    application_parent,
    github_client,
    identities_logins,
    now,
    monitor_repo=None,
):
    """Section 5.7. Fail closed. Offline runs do not pass required transitions."""
    names = git_text(
        repo, "diff-tree", "--no-commit-id", "-r", "--name-only", "-m", "--first-parent", intro_commit
    ).splitlines()
    if not ledger_only_paths(names):
        fail(
            "N23D_APPROVAL",
            f"{rec['record_id']} introducing commit {intro_commit} changed {names}, not only the ledger",
        )

    digest = canonical_sha256(rec)
    msg = git_text(repo, "log", "-1", "--format=%B", intro_commit)
    monitor_commit = parse_record_digest_line(msg, digest)
    if not monitor_commit:
        fail(
            "N23D_APPROVAL",
            f"{rec['record_id']} introducing commit message does not contain "
            f"record_digest sha256:{digest} monitor_commit <40 hex>",
        )
    verify_monitor_commit(monitor_repo, monitor_commit, rec)

    if github_client is None or isinstance(github_client, NullGitHubClient):
        # Offline: a fallback file cannot establish A5-A7.
        load_verification_record(
            repo, rec, digest, monitor_commit, intro_commit, application_parent, github_client, identities_logins, require=False
        )
        fail(
            "N23D_APPROVAL",
            f"{rec['record_id']} authority not established (offline GitHub API)",
        )

    try:
        pull = github_client.pull_for_commit(intro_commit)
        unreadable = False
    except GitHubUnreadable:
        pull = None
        unreadable = True

    if unreadable or not pull:
        established = load_verification_record(
            repo, rec, digest, monitor_commit, intro_commit, application_parent, github_client, identities_logins, require=False
        )
        if established:
            return
        if unreadable:
            fail("N23D_APPROVAL", f"{rec['record_id']} GitHub reviews unreadable and no valid fallback")
        fail("N23D_APPROVAL", f"{rec['record_id']} introducing commit is not a PR merge (A5)")

    author = ((pull.get("user") or {}).get("login") or "").lower()
    if author in {login.lower() for login in AUTOMATION_LOGINS}:
        fail("N23D_APPROVAL", f"{rec['record_id']} a monitor automation PR cannot add a record")
    try:
        reviews = github_client.reviews(pull.get("number"))
        reviews_unreadable = False
    except GitHubUnreadable:
        reviews = []
        reviews_unreadable = True
    if reviews_unreadable:
        established = load_verification_record(
            repo, rec, digest, monitor_commit, intro_commit, application_parent, github_client, identities_logins, require=False
        )
        if established:
            return
        fail("N23D_APPROVAL", f"{rec['record_id']} GitHub reviews unreadable and no valid fallback")

    final_head = (pull.get("head") or {}).get("sha")
    line_needed = f"record_digest sha256:{digest} monitor_commit {monitor_commit}"
    approved = [
        rv
        for rv in reviews
        if rv.get("state") == "APPROVED"
        and rv.get("commit_id") == final_head
        and line_needed in (rv.get("body") or "")
    ]
    if not approved:
        # Readable reviews that lack the digest are an observed mismatch.
        # A fallback file must not override that.
        fail("N23D_APPROVAL", f"{rec['record_id']} no approving review carries the A3 lines (A5)")
    reviewer = (approved[0].get("user") or {}).get("login")
    if not reviewer or reviewer.lower() == author or reviewer.lower() in {a.lower() for a in AUTOMATION_LOGINS}:
        fail("N23D_APPROVAL", f"{rec['record_id']} reviewer is the PR author or the automation (A6)")
    if reviewer not in identities_logins:
        fail("N23D_APPROVAL", f"{rec['record_id']} reviewer {reviewer} is not on independent-identities.json (A6)")
    merger = github_client.merged_by(pull.get("number"))
    if merger != OWNER_GITHUB_LOGIN:
        fail("N23D_APPROVAL", f"{rec['record_id']} merged_by {merger!r} is not {OWNER_GITHUB_LOGIN} (A7)")


def verification_introducing_commit(repo, rel, application_parent):
    """Oldest first-parent commit of application_parent that contains rel."""
    history = oldest_first_history(repo, application_parent)
    first = None
    for commit in history:
        if show_file(repo, commit, rel) is not None:
            first = commit
            break
    return first


def verification_file_immutable(repo, rel, intro, application_parent, data_at_intro):
    history = oldest_first_history(repo, application_parent)
    if intro not in history:
        fail("N23D_APPROVAL", f"{rel} introducing commit is not on first-parent history")
    start = history.index(intro)
    end = history.index(application_parent)
    intro_sha = hashlib.sha256(data_at_intro).hexdigest()
    for commit in history[start : end + 1]:
        data = show_file(repo, commit, rel)
        if data is None:
            fail("N23D_APPROVAL", f"{rel} was deleted after its merge")
        if hashlib.sha256(data).hexdigest() != intro_sha:
            fail("N23D_APPROVAL", f"{rel} was edited after its merge")
    # Reintroduction: blob appears, disappears, appears again.
    seen_missing = False
    full = oldest_first_history(repo, application_parent)
    present_before = False
    for commit in full:
        data = show_file(repo, commit, rel)
        if data is not None:
            if seen_missing and present_before:
                fail("N23D_APPROVAL", f"{rel} was reintroduced after deletion")
            present_before = True
        elif present_before:
            seen_missing = True


def load_verification_record(
    repo,
    rec,
    digest,
    monitor_commit,
    intro_commit,
    application_parent,
    github_client,
    identities_logins,
    require=False,
):
    """Fallback approval-verification/1 file. A5-A7 still come from Git and the API."""
    rel = f"{REVIEW_RECORDS_DIR}/{rec['record_id']}-verification.json"
    data = show_file(repo, application_parent, rel)
    if data is None:
        if require:
            fail("N23D_APPROVAL", f"{rel} is missing")
        return None
    doc = parse_strict_json_bytes(data, category="N23D_APPROVAL")
    extra = sorted(set(doc.keys()) - set(VERIFICATION_FIELDS))
    missing = [f for f in VERIFICATION_FIELDS if f not in doc]
    if extra or missing:
        fail("N23D_APPROVAL", f"{rel} keys must be exactly the Section 5.7 set")
    if doc.get("schema") != VERIFICATION_SCHEMA:
        fail("N23D_APPROVAL", f"{rel} schema is not {VERIFICATION_SCHEMA}")
    file_digest = hashlib.sha256(data).hexdigest()
    v_commit = verification_introducing_commit(repo, rel, application_parent)
    if v_commit is None:
        fail("N23D_APPROVAL", f"{rel} has no introducing commit before application")
    if v_commit == intro_commit:
        fail("N23D_APPROVAL", f"{rel} must not be introduced in the authorization commit")
    # Must be strictly before the application commit (application_parent is the
    # first parent of the application, so the file must already be on develop).
    names = git_text(
        repo, "diff-tree", "--no-commit-id", "-r", "--name-only", "-m", "--first-parent", v_commit
    ).splitlines()
    names = [n.strip() for n in names if n.strip()]
    if names != [rel] and set(names) != {rel}:
        fail("N23D_APPROVAL", f"{rel} introducing commit changed {names}, not only the verification file")
    v_msg = git_text(repo, "log", "-1", "--format=%B", v_commit)
    if f"verification_record sha256:{file_digest}" not in v_msg:
        fail("N23D_APPROVAL", f"{rel} introducing commit is missing verification_record sha256:{file_digest}")
    if doc.get("record_id") != rec["record_id"] or doc.get("record_digest") != digest:
        fail("N23D_APPROVAL", f"{rel} record_id or record_digest does not match the ledger record")
    if doc.get("monitor_commit") != monitor_commit:
        fail("N23D_APPROVAL", f"{rel} monitor_commit does not match A3")
    if doc.get("authorization_merge_commit") != intro_commit:
        fail("N23D_APPROVAL", f"{rel} authorization_merge_commit does not match the introducing commit")
    verification_file_immutable(repo, rel, v_commit, application_parent, data)

    if github_client is None or isinstance(github_client, NullGitHubClient):
        fail(
            "N23D_APPROVAL",
            f"{rec['record_id']} authority not established (offline GitHub API)",
        )
    try:
        pull = github_client.pull_for_commit(v_commit)
    except GitHubUnreadable:
        fail("N23D_APPROVAL", f"{rel} verification PR is unreadable")
    if not pull:
        fail("N23D_APPROVAL", f"{rel} introducing commit is not a PR merge")
    v_author = ((pull.get("user") or {}).get("login") or "")
    merger = github_client.merged_by(pull.get("number"))
    if merger != OWNER_GITHUB_LOGIN:
        fail("N23D_APPROVAL", f"{rel} merged_by {merger!r} is not {OWNER_GITHUB_LOGIN}")
    try:
        reviews = github_client.reviews(pull.get("number"))
    except GitHubUnreadable:
        fail("N23D_APPROVAL", f"{rel} verification reviews are unreadable")
    final_head = (pull.get("head") or {}).get("sha")
    approved = [
        rv
        for rv in reviews
        if rv.get("state") == "APPROVED" and rv.get("commit_id") == final_head
    ]
    if not approved:
        fail("N23D_APPROVAL", f"{rel} has no APPROVED review on the final head")
    verifier = (approved[0].get("user") or {}).get("login")
    if not verifier or verifier not in identities_logins:
        fail("N23D_APPROVAL", f"{rel} verifier {verifier!r} is not on independent-identities.json")
    if verifier.lower() in {a.lower() for a in AUTOMATION_LOGINS}:
        fail("N23D_APPROVAL", f"{rel} verifier is the automation account")
    if verifier.lower() == v_author.lower():
        fail("N23D_APPROVAL", f"{rel} verifier is the author of the verification PR")
    auth_pull = None
    try:
        auth_pull = github_client.pull_for_commit(intro_commit)
    except GitHubUnreadable:
        auth_pull = None
    auth_author = (((auth_pull or {}).get("user") or {}).get("login") or "")
    if verifier.lower() == auth_author.lower() and auth_author:
        fail("N23D_APPROVAL", f"{rel} verifier is the author of the authorization PR")
    api_login = verifier
    if doc.get("verifier") and doc.get("verifier") != api_login:
        # File text is not the source of A6; the API login is.
        fail("N23D_APPROVAL", f"{rel} verifier text differs from the server-recorded approving account")
    return True


def check_pair(repo, base, head, mode, now, github_client, start=IDENTITY_HISTORY_START, monitor_repo=None):
    if is_shallow(repo):
        fail("N23D_HISTORY", "shallow clone: first-parent history is incomplete")
    if not object_exists(repo, f"{base}^{{commit}}"):
        fail("N23D_HISTORY", f"missing object: base commit {base}")
    if not object_exists(repo, f"{head}^{{commit}}"):
        fail("N23D_HISTORY", f"missing object: head commit {head}")

    base_ledger = load_ledger_at(repo, base)
    head_ledger = load_ledger_at(repo, head)
    check_append_only(base_ledger, head_ledger)
    check_supersession_graph(head_ledger["records"])

    ledger_intro = find_ledger_intro_commit(repo, head)
    history_head = oldest_first_history(repo, head)

    states = {}
    if head_ledger["records"]:
        # Match live records as they stand on the base (develop / parent).
        # Deriving at head would mark a proposed application as already consumed.
        states = derive_states(repo, base, now, ledger_intro, head_ledger["records"], start=start)
        for rec in head_ledger["records"]:
            intro = introducing_commit_for(repo, head, rec["record_id"], history_head)
            if intro is None and mode != "promotion":
                fail("N23D_STATE", f"{rec['record_id']} has no introducing commit on history")
            if intro is not None and mode != "promotion":
                check_created_at_vs_intro(repo, rec, intro)
                if intro == head and not fixture_unchanged(repo, base, head):
                    fail(
                        "N23D_STATE",
                        f"{rec['record_id']} is introduced in the same commit as its transition",
                    )

    if mode == "promotion":
        check_promotion(
            repo,
            base,
            head,
            now,
            github_client,
            start=start,
            states=states,
            ledger=head_ledger,
            monitor_repo=monitor_repo,
        )
        return

    if fixture_unchanged(repo, base, head):
        # Ledger-only or non-inventory PR: schema, append-only, current before
        # digest or absence, current state digest. Classification is not run.
        base_rows = load_fixture_at(repo, head)
        current_digest = included_id_digest(included_ids(base_rows))
        added = head_ledger["records"][len(base_ledger["records"]) :]
        for rec in added:
            before = base_rows.get(rec["wp_id"])
            before_hash = None if before is None else canonical_sha256(before)
            if rec["before_row_sha256"] != before_hash:
                fail(
                    "N23D_LEDGER",
                    f"{rec['record_id']} before_row_sha256 does not match the current fixture",
                )
            if rec["authorized_inventory_state_sha256"] != current_digest:
                fail(
                    "N23D_LEDGER",
                    f"{rec['record_id']} authorized_inventory_state_sha256 does not match the current included-ID digest",
                )
            msg = git_text(repo, "log", "-1", "--format=%B", head)
            digest = canonical_sha256(rec)
            monitor_commit = parse_record_digest_line(msg, digest)
            if monitor_commit:
                verify_monitor_commit(monitor_repo, monitor_commit, rec)
        consumed_corrections = {
            r["wp_id"]
            for r in head_ledger["records"]
            if r["kind"] == "correction" and states.get(r["record_id"]) == "consumed"
        }
        check_identity_history(
            repo, head, start=start, ledger_intro=ledger_intro, consumed_corrections=consumed_corrections
        )
        return

    base_rows = load_fixture_at(repo, base)
    head_rows = load_fixture_at(repo, head)
    base_digest = included_id_digest(included_ids(base_rows))
    live = [rid for rid, st in states.items() if st == "live"] if states else []
    # Records added in this PR are not live on develop yet.
    added_ids = {r["record_id"] for r in head_ledger["records"][len(base_ledger["records"]) :]}
    live = [rid for rid in live if rid not in added_ids]
    unresolved = unresolved_duplicates_at(repo, base, ledger_intro, head_ledger["records"], states)
    required, optional = classify_transitions(base_rows, head_rows, unresolved)
    for event in required:
        if event.get("surviving_required"):
            after_row = head_rows.get(event["wp_id"]) or {}
            surviving = after_row.get("surviving_wp_id")
            if not surviving or not is_included(head_rows.get(surviving)):
                fail(
                    "N23D_TRANSITION",
                    f"{event['wp_id']} duplicate has no included survivor",
                )
    applied = set()
    if required:
        identities, _doc = load_identities_at(repo, base)
        applied = match_required(
            required, optional, live, head_ledger["records"], base_digest, base_rows, head_rows, states=states
        )
        for rid in applied:
            rec = next(r for r in head_ledger["records"] if r["record_id"] == rid)
            intro = introducing_commit_for(repo, base, rid, oldest_first_history(repo, base))
            if intro is None:
                fail("N23D_STATE", f"{rid} is not on develop; authorization must already be on develop")
            check_approval_for_record(
                repo, rec, intro, base, github_client, identities, now, monitor_repo=monitor_repo
            )
    else:
        applied = match_required(
            required, optional, live, head_ledger["records"], base_digest, base_rows, head_rows, states=states
        )

    consumed_corrections = {
        r["wp_id"]
        for r in head_ledger["records"]
        if r["kind"] == "correction"
        and (states.get(r["record_id"]) == "consumed" or r["record_id"] in applied)
    }
    check_identity_history(
        repo, head, start=start, ledger_intro=ledger_intro, consumed_corrections=consumed_corrections
    )


def check_promotion(repo, base, head, now, github_client, start, states, ledger, monitor_repo=None):
    # Push to main: HEAD is the merge commit. Second parent must be the
    # checked develop commit. PR into main: HEAD is the develop commit.
    # A squash or rebase onto main is a new one-parent commit whose parent
    # is the previous main tip (the promotion --base).
    parents = git_text(repo, "rev-parse", f"{head}^@").split()
    develop_commit = head
    result_commit = head
    if len(parents) == 2:
        develop_commit = parents[1]
        result_commit = head
        if git_text(repo, "rev-parse", "--verify", f"{head}^2").strip() != develop_commit:
            fail("N23D_PROMOTION", "merge commit second parent is not the checked develop commit")
    elif len(parents) > 2:
        fail("N23D_PROMOTION", "promotion merge has more than two parents")
    elif len(parents) == 1:
        parent = parents[0]
        try:
            base_resolved = git_text(repo, "rev-parse", base).strip()
        except CheckFail:
            base_resolved = base
        if base_resolved and parent == base_resolved:
            fail("N23D_PROMOTION", "squash or rebase promotion is not a merge commit")
        develop_commit = head
        result_commit = head
    else:
        fail("N23D_PROMOTION", "promotion commit has no parents")

    if len(parents) == 2:
        for rel in PROMOTION_FILES:
            left = blob_sha(repo, result_commit, rel)
            right = blob_sha(repo, develop_commit, rel)
            if left != right:
                fail(
                    "N23D_PROMOTION",
                    f"{rel} in the main result is not byte identical to the promoted develop commit",
                )

    ledger_intro = find_ledger_intro_commit(repo, develop_commit)
    consumed_corrections = {
        r["wp_id"]
        for r in ledger["records"]
        if r["kind"] == "correction" and states.get(r["record_id"]) == "consumed"
    }
    check_identity_history(
        repo,
        develop_commit,
        start=start,
        ledger_intro=ledger_intro,
        consumed_corrections=consumed_corrections,
    )
    if not ledger["records"] and ledger_intro is None:
        return
    history = oldest_first_history(repo, develop_commit)
    derived = derive_states(repo, develop_commit, now, ledger_intro, ledger["records"], start=start)
    if ledger_intro is not None and ledger_intro in history:
        for i in range(history.index(ledger_intro) + 1, len(history)):
            parent = history[i - 1]
            commit = history[i]
            if fixture_unchanged(repo, parent, commit):
                continue
            parent_rows = load_fixture_at(repo, parent)
            commit_rows = load_fixture_at(repo, commit)
            unresolved = unresolved_duplicates_at(
                repo, parent, ledger_intro, ledger["records"], derived
            )
            required, _optional = classify_transitions(parent_rows, commit_rows, unresolved)
            parent_digest = included_id_digest(included_ids(parent_rows))
            for event in required:
                found = False
                for rec in ledger["records"]:
                    if derived.get(rec["record_id"]) != "consumed":
                        continue
                    if records_match_event(rec, event, parent_digest, parent_rows, commit_rows):
                        found = True
                        break
                if not found:
                    fail(
                        "N23D_PROMOTION",
                        f"unevidenced {event['kind']} of {event['wp_id']} at {commit}",
                    )


def resolve_github_client(explicit):
    if explicit is not None:
        return explicit
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    repo_slug = os.environ.get("GITHUB_REPOSITORY") or "billbrietstout/ai-shared-responsibility"
    owner, name = repo_slug.split("/", 1)
    if not token:
        return NullGitHubClient()
    return LiveGitHubClient(owner, name, token)


def parse_now(value):
    if value is None:
        return dt.datetime.now(dt.timezone.utc)
    return parse_timestamp(value, "--now")


def run(
    repo,
    mode,
    base,
    head,
    now=None,
    github_client=None,
    start=IDENTITY_HISTORY_START,
    monitor_repo=None,
):
    repo = os.path.abspath(repo)
    if mode not in ("pr", "push", "promotion"):
        fail("N23D_TRANSITION", f"unknown mode {mode}")
    if start != IDENTITY_HISTORY_START:
        # Allowed only as a Python function argument for tests.
        pass
    now_dt = now if isinstance(now, dt.datetime) else parse_now(now)
    client = resolve_github_client(github_client)

    if mode == "push":
        if is_shallow(repo):
            fail("N23D_HISTORY", "shallow clone: first-parent history is incomplete")
        if base == ZERO_SHA:
            fail("N23D_HISTORY", "push before value is all zeros")
        commits = first_parent_range(repo, base, head)
        if not commits:
            check_pair(repo, base, head, "pr", now_dt, client, start=start, monitor_repo=monitor_repo)
            return
        for commit in commits:
            parent = git_text(repo, "rev-parse", f"{commit}^").strip()
            check_pair(
                repo,
                parent,
                commit,
                "pr",
                committer_datetime(repo, commit),
                client,
                start=start,
                monitor_repo=monitor_repo,
            )
        return

    check_pair(repo, base, head, mode, now_dt, client, start=start, monitor_repo=monitor_repo)


def build_parser():
    p = argparse.ArgumentParser(description="Check the inventory transition ledger (N-23d).")
    p.add_argument("--repo-root", default=DEFAULT_REPO)
    p.add_argument("--mode", required=True, choices=("pr", "push", "promotion"))
    p.add_argument("--base", required=True, help="Base commit (PR base, push before, or main parent)")
    p.add_argument("--head", required=True, help="Head commit")
    p.add_argument("--now", default=None, help="Injected UTC timestamp for tests only (YYYY-MM-DDTHH:MM:SSZ)")
    return p


def main(argv=None):
    args = build_parser().parse_args(argv)
    # Refuse any env override of the history start.
    for key in os.environ:
        if key.upper() in {"INVENTORY_IDENTITY_START", "IDENTITY_HISTORY_START", "N23D_HISTORY_START"}:
            print("N23D_HISTORY: identity history start cannot be set from the environment")
            print("N23D_HISTORY: identity history start cannot be set from the environment", file=sys.stderr)
            return 1
    try:
        run(
            args.repo_root,
            args.mode,
            args.base.lower() if COMMIT_RE.fullmatch(args.base.lower() or "") else args.base,
            args.head.lower() if COMMIT_RE.fullmatch(args.head.lower() or "") else args.head,
            now=args.now,
            start=IDENTITY_HISTORY_START,
        )
    except CheckFail as exc:
        return emit_fail(exc)
    print("N-23d: pass")
    return 0


if __name__ == "__main__":
    sys.exit(main())
