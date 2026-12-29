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
    "assessment_basis",
    "read_surface",
    "ev_basis",
    "source_kind",
    "origin_id",
    "derived_from",
    "ev",
    "srf_layers",
    "gap_areas",
    "gap_index_addressed",
    "gap_screen",
    "recorded_by",
    "assessor",
    "validator",
    "recorded_on",
    "assessed_on",
    "prompt_version",
    "source_url",
    "source_http_status",
    "fetch_outcome",
    "source_digest",
    "digest_kind",
    "source_version",
    "extraction_digest",
    "validation_status",
    "last_validated_at",
    "revalidation_required",
    "trigger_reason",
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
ASSESSMENT_BASIS_VALUES = frozenset({"extracted", "metadata"})
READ_SURFACE_VALUES = frozenset(
    {
        "full_document",
        "source_passages",
        "existing_extraction",
        "abstract_page",
        "landing_page",
        "inventory_row",
        "none",
    }
)
EV_BASIS_VALUES = frozenset(
    {
        "full-text-reviewed",
        "passage-reviewed",
        "abstract-only",
        "inventory-only",
        "not-opened",
    }
)
SOURCE_KIND_VALUES = frozenset(
    {
        "law-regulation",
        "standard",
        "framework-guidance",
        "paper",
        "talk",
        "secondary-web-summary",
    }
)
EV_VALUES = frozenset(
    {"theoretical", "tested", "possibly_deployed", "deployed"}
)
SRF_LAYER_VALUES = frozenset({"L1", "L2", "L3", "L4", "L5"})
GAP_INDEX_KEYS = (
    "adversarial-ml",
    "agent-identity",
    "architectural-risk",
    "data-security",
    "decommissioning-availability",
    "delegation-chains",
    "emerging-risk-models",
    "enterprise-readiness",
    "ephemeral-execution",
    "human-factors",
    "human-oversight",
    "incident-response",
    "llm-appsec",
    "mcp-security",
    "observability",
    "post-quantum-cryptography",
    "red-teaming",
    "risk-governance",
    "shared-responsibility",
    "supply-chain",
    "supply-chain-provenance",
    "untrusted-input",
    "zero-standing-privilege",
)
GAP_INDEX_KEY_VALUES = frozenset(GAP_INDEX_KEYS)
FETCH_OUTCOME_VALUES = frozenset(
    {
        "unchanged",
        "content_changed",
        "new_arxiv_version",
        "permanent_redirect",
        "temporary_redirect",
        "bot_blocked_403",
        "rate_limited_429",
        "challenge_page",
        "dynamic_html_noise",
        "network_timeout_transient",
        "server_error_transient",
        "gone_unconfirmed",
        "confirmed_gone_404_410",
        "no_baseline",
        "unsafe_url_refused",
    }
)
DIGEST_KIND_VALUES = frozenset({"raw_bytes", "canonical_text"})
TRIGGER_REASON_VALUES = frozenset(
    {
        "source_unreachable",
        "redirect_to_different_document",
        "content_changed",
        "new_version",
        "newly_cited",
        "gap_promotion_check",
        "batch_error",
        "prompt_major_change",
        "scheduled_sample",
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
VALIDATED_STATUSES = frozenset(
    {"pass", "needs_update", "superseded", "unverifiable"}
)
ACTOR_TYPE_VALUES = frozenset({"human", "model"})
GAP_SCREEN_OUTCOME_VALUES = frozenset(
    {"covers", "partially_covers", "no_coverage", "inconclusive"}
)
GAP_SCREEN_METHOD_VALUES = frozenset(
    {"full_read", "extraction_only", "abstract_only", "landing_page_only"}
)
ACTOR_REQUIRED_FIELDS = ("type", "name", "version")
PROMPT_VERSION_REQUIRED_FIELDS = ("semver", "sha256")
GAP_SCREEN_ENTRY_REQUIRED_FIELDS = (
    "gap_index_key",
    "outcome",
    "method",
    "locator",
)
DENOMINATOR_REQUIRED_FIELDS = (
    "total_included",
    "screened_full_read",
    "screened_extraction_only",
    "screened_abstract_or_landing_only",
    "not_screened",
    "unverifiable",
    "secondary_summary",
    "metadata_only_unassessed",
    "excluded_not_included",
)
SEMVER_RE = re.compile(r"^[0-9]+\.[0-9]+\.[0-9]+$")
SOURCE_URL_RE = re.compile(r"^https://\S+$")
TIMESTAMP_RE = re.compile(
    r"^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$"
)
NON_WS_RE = re.compile(r"\S")
ACTOR_NAME_RE = re.compile(
    r"^(?!.*(?<![A-Za-z])(?:[Aa][Uu][Tt][Oo]|[Ss][Yy][Ss][Tt][Ee][Mm])"
    r"(?![A-Za-z]))(?=.*\S).+$"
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


class CompletenessError(ValueError):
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
    if needle.lower() in data.lower():
        return True
    try:
        from check_g10_served import strict_json_loads, walk_json
    except ModuleNotFoundError:
        from build.check_g10_served import strict_json_loads, walk_json
    text = data.decode("utf-8")
    if HELD_FIELD_NAME.casefold() in text.casefold():
        return True
    value = strict_json_loads(text)
    hits = []
    walk_json(value, hits)
    return bool(hits)


def reject_held(data: bytes, where: str) -> None:
    try:
        held = contains_held_name(data)
    except ValueError as exc:
        raise CompletenessError(f"{where} is not unambiguous public JSON: {exc}") from exc
    if held:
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


def json_type_name(value: object) -> str:
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "boolean"
    if isinstance(value, int):
        return "integer"
    if isinstance(value, float):
        return "number"
    if isinstance(value, str):
        return "string"
    if isinstance(value, list):
        return "list"
    if isinstance(value, dict):
        return "object"
    return type(value).__name__


def is_json_int(value: object) -> bool:
    """True for JSON integers. Python bool is a subclass of int and must not pass."""
    return isinstance(value, int) and not isinstance(value, bool)


def canonical_item(value: object) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=True)


def require_assessment_field(record: dict, key: str, rel: str):
    """Required fields must be present. Missing keys must not fall back."""
    if key not in record:
        raise CompletenessError(f"{rel} is missing required field {key}")
    return record[key]


def require_exact_keys(
    obj: dict, rel: str, required: tuple[str, ...], *, where: str | None = None
) -> None:
    allowed = frozenset(required)
    prefix = f"{rel} {where}" if where else rel
    for key in required:
        if key not in obj:
            raise CompletenessError(f"{prefix} is missing required field {key}")
    extra = [key for key in obj if key not in allowed]
    if extra:
        raise CompletenessError(f"{prefix} has unknown field {extra[0]}")


def require_string(
    value: object,
    field: str,
    rel: str,
    *,
    allow_null: bool = False,
    pattern: re.Pattern[str] | None = None,
    min_length: int | None = None,
    max_length: int | None = None,
    require_non_ws: bool = False,
) -> None:
    if value is None:
        if allow_null:
            return
        raise CompletenessError(f"{rel} {field} must be a string, not null")
    if not isinstance(value, str):
        raise CompletenessError(
            f"{rel} {field} must be a string, not {json_type_name(value)}"
        )
    if min_length is not None and len(value) < min_length:
        raise CompletenessError(
            f"{rel} {field} is shorter than {min_length} characters"
        )
    if max_length is not None and len(value) > max_length:
        raise CompletenessError(
            f"{rel} {field} is longer than {max_length} characters"
        )
    if require_non_ws and NON_WS_RE.search(value) is None:
        raise CompletenessError(
            f"{rel} {field} must contain a non-space character"
        )
    if pattern is not None and pattern.fullmatch(value) is None:
        raise CompletenessError(
            f"{rel} {field} {value!r} does not match the required pattern"
        )


def require_enum(
    value: object,
    field: str,
    rel: str,
    allowed: frozenset,
    *,
    allow_null: bool = False,
) -> None:
    """Check type before membership so a list or dict raises CompletenessError, not TypeError."""
    if value is None:
        if allow_null:
            return
        raise CompletenessError(f"{rel} {field} {value!r} is not allowed")
    if not isinstance(value, str):
        raise CompletenessError(
            f"{rel} {field} must be a string, not {json_type_name(value)}"
        )
    if value not in allowed:
        raise CompletenessError(f"{rel} {field} {value!r} is not allowed")


def require_bool(value: object, field: str, rel: str) -> None:
    if not isinstance(value, bool):
        raise CompletenessError(
            f"{rel} {field} must be a boolean, not {json_type_name(value)}"
        )


def require_int(
    value: object,
    field: str,
    rel: str,
    *,
    allow_null: bool = False,
    minimum: int | None = None,
    maximum: int | None = None,
) -> None:
    if value is None:
        if allow_null:
            return
        raise CompletenessError(f"{rel} {field} must be an integer, not null")
    if not is_json_int(value):
        raise CompletenessError(
            f"{rel} {field} must be an integer, not {json_type_name(value)}"
        )
    if minimum is not None and value < minimum:
        raise CompletenessError(f"{rel} {field} {value} is below {minimum}")
    if maximum is not None and value > maximum:
        raise CompletenessError(f"{rel} {field} {value} is above {maximum}")


def require_array(
    value: object,
    field: str,
    rel: str,
    *,
    allow_null: bool = False,
    min_items: int | None = None,
    max_items: int | None = None,
    unique: bool = False,
) -> None:
    if value is None:
        if allow_null:
            return
        raise CompletenessError(f"{rel} {field} must be an array, not null")
    if not isinstance(value, list):
        raise CompletenessError(
            f"{rel} {field} must be an array, not {json_type_name(value)}"
        )
    if min_items is not None and len(value) < min_items:
        raise CompletenessError(
            f"{rel} {field} has fewer than {min_items} items"
        )
    if max_items is not None and len(value) > max_items:
        raise CompletenessError(
            f"{rel} {field} has more than {max_items} items"
        )
    if unique:
        encoded = [canonical_item(item) for item in value]
        if len(encoded) != len(set(encoded)):
            raise CompletenessError(f"{rel} {field} has duplicate items")


def require_object(
    value: object, field: str, rel: str, *, allow_null: bool = False
) -> None:
    if value is None:
        if allow_null:
            return
        raise CompletenessError(f"{rel} {field} must be an object, not null")
    if not isinstance(value, dict):
        raise CompletenessError(
            f"{rel} {field} must be an object, not {json_type_name(value)}"
        )


def require_null(value: object, field: str, rel: str) -> None:
    if value is not None:
        raise CompletenessError(f"{rel} {field} must be null")


def require_not_null(value: object, field: str, rel: str) -> None:
    if value is None:
        raise CompletenessError(f"{rel} {field} must not be null")


def require_date(
    value: object,
    field: str,
    rel: str,
    *,
    allow_null: bool = False,
    calendar: bool = False,
) -> None:
    require_string(value, field, rel, allow_null=allow_null, pattern=DATE_RE)
    if value is None:
        return
    if calendar:
        try:
            datetime.strptime(value, "%Y-%m-%d")
        except ValueError as exc:
            raise CompletenessError(
                f"{rel} {field} {value!r} is not a real calendar date"
            ) from exc


def require_timestamp(
    value: object, field: str, rel: str, *, allow_null: bool = False
) -> None:
    require_string(
        value, field, rel, allow_null=allow_null, pattern=TIMESTAMP_RE
    )
    if value is None:
        return
    try:
        datetime.strptime(value, "%Y-%m-%dT%H:%M:%SZ")
    except ValueError as exc:
        raise CompletenessError(
            f"{rel} {field} {value!r} is not a real timestamp"
        ) from exc


def require_sha256(
    value: object, field: str, rel: str, *, allow_null: bool = False
) -> None:
    require_string(
        value, field, rel, allow_null=allow_null, pattern=SHA256_RE
    )


def validate_actor(
    value: object, field: str, rel: str, *, allow_null: bool = False
) -> None:
    if value is None:
        if allow_null:
            return
        raise CompletenessError(f"{rel} {field} must be an object, not null")
    require_object(value, field, rel)
    require_exact_keys(value, rel, ACTOR_REQUIRED_FIELDS, where=field)
    require_enum(value["type"], f"{field}.type", rel, ACTOR_TYPE_VALUES)
    require_string(
        value["name"],
        f"{field}.name",
        rel,
        pattern=ACTOR_NAME_RE,
        max_length=120,
    )
    version = value["version"]
    if version is None:
        if value["type"] == "model":
            raise CompletenessError(
                f"{rel} {field}.version must be a string for a model actor"
            )
        return
    require_string(version, f"{field}.version", rel, max_length=80)
    if value["type"] == "model" and NON_WS_RE.search(version) is None:
        raise CompletenessError(
            f"{rel} {field}.version must contain a non-space character "
            "for a model actor"
        )


def validate_prompt_version(
    value: object, field: str, rel: str, *, allow_null: bool = False
) -> None:
    if value is None:
        if allow_null:
            return
        raise CompletenessError(f"{rel} {field} must be an object, not null")
    require_object(value, field, rel)
    require_exact_keys(value, rel, PROMPT_VERSION_REQUIRED_FIELDS, where=field)
    require_string(value["semver"], f"{field}.semver", rel, pattern=SEMVER_RE)
    require_sha256(value["sha256"], f"{field}.sha256", rel)


def validate_gap_screen_entry(entry: object, field: str, rel: str) -> None:
    if not isinstance(entry, dict):
        raise CompletenessError(
            f"{rel} {field} must be an object, not {json_type_name(entry)}"
        )
    require_exact_keys(entry, rel, GAP_SCREEN_ENTRY_REQUIRED_FIELDS, where=field)
    require_enum(
        entry["gap_index_key"],
        f"{field}.gap_index_key",
        rel,
        GAP_INDEX_KEY_VALUES,
    )
    require_enum(
        entry["outcome"], f"{field}.outcome", rel, GAP_SCREEN_OUTCOME_VALUES
    )
    require_enum(
        entry["method"], f"{field}.method", rel, GAP_SCREEN_METHOD_VALUES
    )
    locator = entry["locator"]
    if locator is None:
        pass
    elif not isinstance(locator, str):
        raise CompletenessError(
            f"{rel} {field}.locator must be a string, not {json_type_name(locator)}"
        )
    elif len(locator) > 300:
        raise CompletenessError(
            f"{rel} {field}.locator is longer than 300 characters"
        )
    outcome = entry["outcome"]
    method = entry["method"]
    if outcome in {"covers", "partially_covers"} and method == "full_read":
        if (
            not isinstance(locator, str)
            or len(locator) < 1
            or NON_WS_RE.search(locator) is None
        ):
            raise CompletenessError(
                f"{rel} {field}.locator is required when outcome is "
                f"{outcome} and method is full_read"
            )


def validate_gap_screen(
    value: object,
    field: str,
    rel: str,
    *,
    allow_null: bool = False,
    min_items: int | None = None,
) -> None:
    if value is None:
        if allow_null:
            return
        raise CompletenessError(f"{rel} {field} must be an array, not null")
    require_array(
        value,
        field,
        rel,
        min_items=min_items,
        max_items=23,
        unique=True,
    )
    keys: list[str] = []
    for index, entry in enumerate(value):
        validate_gap_screen_entry(entry, f"{field}[{index}]", rel)
        keys.append(entry["gap_index_key"])
    if len(keys) != len(set(keys)):
        raise CompletenessError(f"{rel} {field} repeats a gap_index_key")
    if min_items == 23 or len(value) == 23:
        if set(keys) != GAP_INDEX_KEY_VALUES:
            raise CompletenessError(
                f"{rel} {field} must include each of the 23 gap index keys "
                "exactly once"
            )


def validate_enum_array(
    value: object,
    field: str,
    rel: str,
    allowed: frozenset,
    *,
    allow_null: bool = False,
) -> None:
    if value is None:
        if allow_null:
            return
        raise CompletenessError(f"{rel} {field} must be an array, not null")
    require_array(value, field, rel, unique=True)
    for index, item in enumerate(value):
        require_enum(item, f"{field}[{index}]", rel, allowed)


def validate_derived_from(
    value: object, field: str, rel: str, *, allow_null: bool = False
) -> None:
    if value is None:
        if allow_null:
            return
        raise CompletenessError(f"{rel} {field} must be an array, not null")
    require_array(value, field, rel, min_items=1, unique=True)
    for index, item in enumerate(value):
        require_string(
            item,
            f"{field}[{index}]",
            rel,
            min_length=1,
            require_non_ws=True,
        )


def validate_denominators(value: object, field: str, rel: str) -> None:
    """Nested denominators object used by public gap_coverage records."""
    require_object(value, field, rel)
    require_exact_keys(value, rel, DENOMINATOR_REQUIRED_FIELDS, where=field)
    for key in DENOMINATOR_REQUIRED_FIELDS:
        require_int(value[key], f"{field}.{key}", rel, minimum=0)


def validate_gap_coverage_record(record: object, rel: str) -> dict:
    """Reject an invalid nested gap_coverage object (public coverage record)."""
    if not isinstance(record, dict):
        raise CompletenessError(f"{rel} is not a JSON object")
    coverage_required = (
        "schema_version",
        "record_type",
        "claim_id",
        "claim_version",
        "claim_sha256",
        "gap_index_key",
        "statement_scope",
        "predicate_version",
        "input_manifest_sha256",
        "inventory_identity_digest",
        "coverage_state",
        "completeness_state",
        "denominators",
        "unresolved_candidates",
        "talks_screened",
        "outside_searches",
        "false_negative_mandatory_subjects",
        "false_negative_mandatory_passed",
        "false_negative_distinct_papers",
        "failed_gates",
        "owner_approval_ref",
        "corpus_cutoff",
        "computed_on",
        "valid_through",
        "display_status",
        "public_wording",
    )
    require_exact_keys(record, rel, coverage_required)
    require_string(
        record["schema_version"], "schema_version", rel, pattern=None
    )
    if record["schema_version"] != SCHEMA_VERSION:
        raise CompletenessError(
            f"{rel} schema_version {record['schema_version']!r} is not "
            f"{SCHEMA_VERSION}"
        )
    require_enum(
        record["record_type"],
        "record_type",
        rel,
        frozenset({"gap_coverage"}),
    )
    require_string(
        record["claim_id"],
        "claim_id",
        rel,
        pattern=re.compile(r"^GC-[a-z0-9-]+-[0-9]{3}$"),
    )
    require_int(record["claim_version"], "claim_version", rel, minimum=1)
    require_sha256(record["claim_sha256"], "claim_sha256", rel)
    require_enum(
        record["gap_index_key"], "gap_index_key", rel, GAP_INDEX_KEY_VALUES
    )
    require_enum(
        record["statement_scope"],
        "statement_scope",
        rel,
        frozenset({"monitored_corpus_and_logged_searches"}),
    )
    require_enum(
        record["predicate_version"],
        "predicate_version",
        rel,
        frozenset({"s59-promotion/1.1.0"}),
    )
    require_sha256(
        record["input_manifest_sha256"],
        "input_manifest_sha256",
        rel,
        allow_null=True,
    )
    require_sha256(
        record["inventory_identity_digest"], "inventory_identity_digest", rel
    )
    require_enum(
        record["coverage_state"],
        "coverage_state",
        rel,
        frozenset(
            {
                "unassessed_partial_corpus",
                "no_coverage_found_in_assessed_corpus",
                "coverage_found_in_assessed_corpus",
                "verified_gap",
            }
        ),
    )
    require_enum(
        record["completeness_state"],
        "completeness_state",
        rel,
        frozenset({"not_started", "partial", "complete"}),
    )
    validate_denominators(record["denominators"], "denominators", rel)
    require_int(
        record["unresolved_candidates"], "unresolved_candidates", rel, minimum=0
    )
    require_int(
        record["talks_screened"],
        "talks_screened",
        rel,
        minimum=0,
        maximum=14,
    )
    for key in (
        "outside_searches",
        "false_negative_mandatory_subjects",
        "false_negative_mandatory_passed",
        "false_negative_distinct_papers",
    ):
        require_int(record[key], key, rel, minimum=0)
    require_array(record["failed_gates"], "failed_gates", rel, unique=True)
    for index, item in enumerate(record["failed_gates"]):
        require_string(
            item,
            f"failed_gates[{index}]",
            rel,
            min_length=1,
            require_non_ws=True,
        )
    require_string(
        record["owner_approval_ref"],
        "owner_approval_ref",
        rel,
        allow_null=True,
        min_length=1,
        require_non_ws=True,
    )
    require_date(record["corpus_cutoff"], "corpus_cutoff", rel, calendar=True)
    require_date(record["computed_on"], "computed_on", rel, calendar=True)
    require_date(
        record["valid_through"],
        "valid_through",
        rel,
        allow_null=True,
        calendar=True,
    )
    require_enum(
        record["display_status"],
        "display_status",
        rel,
        frozenset({"current", "stale", "superseded", "withdrawn"}),
        allow_null=True,
    )
    require_string(
        record["public_wording"],
        "public_wording",
        rel,
        min_length=1,
        require_non_ws=True,
    )
    if record["coverage_state"] == "verified_gap":
        if record["completeness_state"] != "complete":
            raise CompletenessError(
                f"{rel} completeness_state must be complete for verified_gap"
            )
        if record["unresolved_candidates"] != 0:
            raise CompletenessError(
                f"{rel} unresolved_candidates must be 0 for verified_gap"
            )
        if record["talks_screened"] != 14:
            raise CompletenessError(
                f"{rel} talks_screened must be 14 for verified_gap"
            )
        if record["outside_searches"] < 1:
            raise CompletenessError(
                f"{rel} outside_searches must be at least 1 for verified_gap"
            )
        if record["false_negative_distinct_papers"] < 10:
            raise CompletenessError(
                f"{rel} false_negative_distinct_papers must be at least 10 "
                "for verified_gap"
            )
        if record["failed_gates"]:
            raise CompletenessError(
                f"{rel} failed_gates must be empty for verified_gap"
            )
        require_sha256(
            record["input_manifest_sha256"], "input_manifest_sha256", rel
        )
        require_string(
            record["owner_approval_ref"],
            "owner_approval_ref",
            rel,
            min_length=1,
            require_non_ws=True,
        )
        require_date(
            record["valid_through"], "valid_through", rel, calendar=True
        )
        require_enum(
            record["display_status"],
            "display_status",
            rel,
            frozenset({"current", "stale", "superseded", "withdrawn"}),
        )
        dens = record["denominators"]
        for key in (
            "not_screened",
            "unverifiable",
            "screened_extraction_only",
            "screened_abstract_or_landing_only",
            "metadata_only_unassessed",
        ):
            if dens[key] != 0:
                raise CompletenessError(
                    f"{rel} denominators.{key} must be 0 for verified_gap"
                )
    if record["coverage_state"] == "no_coverage_found_in_assessed_corpus":
        if record["unresolved_candidates"] != 0:
            raise CompletenessError(
                f"{rel} unresolved_candidates must be 0 when no coverage "
                "was found"
            )
        require_sha256(
            record["input_manifest_sha256"], "input_manifest_sha256", rel
        )
    if record["completeness_state"] == "complete":
        dens = record["denominators"]
        if dens["not_screened"] != 0 or dens["unverifiable"] != 0:
            raise CompletenessError(
                f"{rel} denominators.not_screened and unverifiable must be 0 "
                "when completeness_state is complete"
            )
    return record


def same_actor(left: dict, right: dict) -> bool:
    return (
        left["type"] == right["type"]
        and left["name"] == right["name"]
        and left["version"] == right["version"]
    )


def check_paper_assessment_conditionals(record: dict, rel: str) -> None:
    mode = record["assessment_mode"]
    if mode == "metadata_only_pending":
        for field in (
            "assessor",
            "validator",
            "assessed_on",
            "prompt_version",
            "gap_areas",
            "gap_index_addressed",
            "gap_screen",
            "srf_layers",
            "ev_basis",
            "last_validated_at",
        ):
            require_null(record[field], field, rel)
        if record["validation_status"] != "not_validated":
            raise CompletenessError(
                f"{rel} validation_status must be not_validated for "
                "metadata_only_pending"
            )
        if record["assessment_basis"] != "metadata":
            raise CompletenessError(
                f"{rel} assessment_basis must be metadata for "
                "metadata_only_pending"
            )
    elif mode == "backfill_from_extraction":
        for field in (
            "assessor",
            "prompt_version",
            "assessed_on",
            "gap_screen",
        ):
            require_null(record[field], field, rel)
        if record["assessment_basis"] != "extracted":
            raise CompletenessError(
                f"{rel} assessment_basis must be extracted for "
                "backfill_from_extraction"
            )
        if record["read_surface"] != "existing_extraction":
            raise CompletenessError(
                f"{rel} read_surface must be existing_extraction for "
                "backfill_from_extraction"
            )
        if record["ev_basis"] not in {None, "passage-reviewed"}:
            raise CompletenessError(
                f"{rel} ev_basis must be passage-reviewed or null for "
                "backfill_from_extraction"
            )
        require_not_null(record["extraction_digest"], "extraction_digest", rel)
        require_sha256(record["extraction_digest"], "extraction_digest", rel)
    elif mode == "full_fresh_read":
        for field in (
            "assessor",
            "assessed_on",
            "prompt_version",
            "gap_areas",
            "gap_index_addressed",
            "srf_layers",
            "source_digest",
            "digest_kind",
            "source_kind",
        ):
            require_not_null(record[field], field, rel)
        if record["ev_basis"] != "full-text-reviewed":
            raise CompletenessError(
                f"{rel} ev_basis must be full-text-reviewed for full_fresh_read"
            )
        if record["read_surface"] != "full_document":
            raise CompletenessError(
                f"{rel} read_surface must be full_document for full_fresh_read"
            )
        validate_gap_screen(
            record["gap_screen"], "gap_screen", rel, min_items=23
        )
    elif mode == "limited_read":
        for field in (
            "assessor",
            "assessed_on",
            "prompt_version",
            "gap_screen",
        ):
            require_not_null(record[field], field, rel)
        if record["ev_basis"] not in {
            "passage-reviewed",
            "abstract-only",
            "inventory-only",
            "not-opened",
        }:
            raise CompletenessError(
                f"{rel} ev_basis {record['ev_basis']!r} is not allowed for "
                "limited_read"
            )
    elif mode == "triggered_revalidation":
        for field in (
            "assessor",
            "assessed_on",
            "prompt_version",
            "trigger_reason",
            "ev_basis",
        ):
            require_not_null(record[field], field, rel)

    if record["ev_basis"] != "full-text-reviewed":
        gap_screen = record["gap_screen"]
        if gap_screen is not None:
            for index, entry in enumerate(gap_screen):
                if entry["method"] == "full_read":
                    raise CompletenessError(
                        f"{rel} gap_screen[{index}].method full_read is only "
                        "allowed when ev_basis is full-text-reviewed"
                    )

    if record["source_kind"] == "secondary-web-summary":
        require_string(
            record["origin_id"],
            "origin_id",
            rel,
            min_length=1,
            require_non_ws=True,
        )
        validate_derived_from(record["derived_from"], "derived_from", rel)

    status = record["validation_status"]
    if status == "not_validated":
        require_null(record["validator"], "validator", rel)
        require_null(record["last_validated_at"], "last_validated_at", rel)
    elif status in VALIDATED_STATUSES:
        require_not_null(record["validator"], "validator", rel)
        require_not_null(record["last_validated_at"], "last_validated_at", rel)

    assessor = record["assessor"]
    validator = record["validator"]
    if (
        isinstance(assessor, dict)
        and isinstance(validator, dict)
        and same_actor(assessor, validator)
    ):
        raise CompletenessError(
            f"{rel} validator must be a different party from assessor"
        )


def validate_assessment_record(record: object, wp_id: str, rel: str) -> dict:
    """Require a full S59 paper_assessment object (all 32 canonical fields)."""
    if not isinstance(record, dict):
        raise CompletenessError(f"{rel} is not a JSON object")
    require_exact_keys(record, rel, ASSESSMENT_REQUIRED_FIELDS)

    schema_version = record["schema_version"]
    if not isinstance(schema_version, str):
        raise CompletenessError(
            f"{rel} schema_version must be a string, not "
            f"{json_type_name(schema_version)}"
        )
    if schema_version != SCHEMA_VERSION:
        raise CompletenessError(
            f"{rel} schema_version {schema_version!r} is not {SCHEMA_VERSION}"
        )
    record_type = record["record_type"]
    if not isinstance(record_type, str):
        raise CompletenessError(
            f"{rel} record_type must be a string, not "
            f"{json_type_name(record_type)}"
        )
    if record_type != PAPER_RECORD_TYPE:
        raise CompletenessError(
            f"{rel} record_type {record_type!r} is not {PAPER_RECORD_TYPE}"
        )
    record_id = record["wp_id"]
    require_string(record_id, "wp_id", rel, pattern=WP_ID_RE)
    if record_id != wp_id:
        raise CompletenessError(
            f"{rel} wp_id {record_id!r} does not match file name {wp_id}"
        )

    require_enum(
        record["assessment_mode"], "assessment_mode", rel, ASSESSMENT_MODES
    )
    require_enum(
        record["assessment_basis"],
        "assessment_basis",
        rel,
        ASSESSMENT_BASIS_VALUES,
    )
    require_enum(
        record["read_surface"], "read_surface", rel, READ_SURFACE_VALUES
    )
    require_enum(
        record["ev_basis"], "ev_basis", rel, EV_BASIS_VALUES, allow_null=True
    )
    require_enum(
        record["source_kind"],
        "source_kind",
        rel,
        SOURCE_KIND_VALUES,
        allow_null=True,
    )
    require_string(
        record["origin_id"],
        "origin_id",
        rel,
        allow_null=True,
        min_length=1,
        require_non_ws=True,
    )
    validate_derived_from(
        record["derived_from"], "derived_from", rel, allow_null=True
    )
    require_enum(record["ev"], "ev", rel, EV_VALUES, allow_null=True)
    validate_enum_array(
        record["srf_layers"],
        "srf_layers",
        rel,
        SRF_LAYER_VALUES,
        allow_null=True,
    )
    validate_enum_array(
        record["gap_areas"],
        "gap_areas",
        rel,
        GAP_INDEX_KEY_VALUES,
        allow_null=True,
    )
    validate_enum_array(
        record["gap_index_addressed"],
        "gap_index_addressed",
        rel,
        GAP_INDEX_KEY_VALUES,
        allow_null=True,
    )
    validate_gap_screen(
        record["gap_screen"], "gap_screen", rel, allow_null=True
    )
    validate_actor(record["recorded_by"], "recorded_by", rel)
    validate_actor(record["assessor"], "assessor", rel, allow_null=True)
    validate_actor(record["validator"], "validator", rel, allow_null=True)
    require_date(record["recorded_on"], "recorded_on", rel, calendar=True)
    require_date(
        record["assessed_on"],
        "assessed_on",
        rel,
        allow_null=True,
        calendar=True,
    )
    validate_prompt_version(
        record["prompt_version"], "prompt_version", rel, allow_null=True
    )
    require_string(
        record["source_url"],
        "source_url",
        rel,
        pattern=SOURCE_URL_RE,
        max_length=2048,
    )
    require_int(
        record["source_http_status"],
        "source_http_status",
        rel,
        allow_null=True,
        minimum=100,
        maximum=599,
    )
    require_enum(
        record["fetch_outcome"],
        "fetch_outcome",
        rel,
        FETCH_OUTCOME_VALUES,
        allow_null=True,
    )
    require_sha256(
        record["source_digest"], "source_digest", rel, allow_null=True
    )
    require_enum(
        record["digest_kind"],
        "digest_kind",
        rel,
        DIGEST_KIND_VALUES,
        allow_null=True,
    )
    require_string(
        record["source_version"],
        "source_version",
        rel,
        allow_null=True,
        max_length=200,
    )
    require_sha256(
        record["extraction_digest"], "extraction_digest", rel, allow_null=True
    )
    require_enum(
        record["validation_status"],
        "validation_status",
        rel,
        VALIDATION_STATUSES,
    )
    require_timestamp(
        record["last_validated_at"],
        "last_validated_at",
        rel,
        allow_null=True,
    )
    require_bool(record["revalidation_required"], "revalidation_required", rel)
    require_enum(
        record["trigger_reason"],
        "trigger_reason",
        rel,
        TRIGGER_REASON_VALUES,
        allow_null=True,
    )

    check_paper_assessment_conditionals(record, rel)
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
