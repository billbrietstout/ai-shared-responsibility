#!/usr/bin/env python3
"""Read-only weekly standards and regulation source monitor.

Watches every instrument in data/regulations.json (and matching
src-reg-<id> rows in data/sources.json) plus every entry in
scripts/standards_watchlist.json. Writes a dated JSON report and
Markdown summary. Never modifies files under data/.

  python3 scripts/standards_update_check.py --out-dir reports/standards-monitor
  python3 scripts/standards_update_check.py --dry-run --delay 0 --run-date 2026-12-22
"""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, Callable


ROOT = Path(__file__).resolve().parents[1]
REGULATIONS_PATH = ROOT / "data" / "regulations.json"
SOURCES_PATH = ROOT / "data" / "sources.json"
WATCHLIST_PATH = ROOT / "scripts" / "standards_watchlist.json"
DEFAULT_OUT_DIR = ROOT / "reports" / "standards-monitor"

USER_AGENT = (
    "ai-shared-responsibility-standards-monitor/1.0 "
    "(+https://github.com/billbrietstout/ai-shared-responsibility)"
)
ISSUE_TITLE = "Standards monitor findings"
ISSUE_MARKER = "<!-- standards-monitor -->"
LINK_STATUSES = frozenset({"ok", "redirected", "broken", "unchecked"})
REDIRECTS = {301, 302, 303, 307, 308}
UNCHECKED_HTTP = {403, 429}
SLOW_BODIES = frozenset({"ISO/IEC", "IEC", "ISO", "COSO", "COBIT"})
LIFECYCLE_NEEDS_SUCCESSOR = frozenset(
    {"superseded", "deprecated", "rescinded"}
)
SIGNAL_ORDER = (
    "broken_link",
    "version_changed",
    "feed_updated",
    "page_changed",
    "etag_changed",
    "superseded_notice",
    "stale_verification",
    "lifecycle_missing",
    "successor_missing",
    "effective_date_missing",
    "upcoming_effective_date",
)
DEFAULT_SUPERSEDED_PATTERNS = (
    "superseded",
    "withdrawn",
    "deprecated",
    "replaced by",
)
ATOM_NS = {"atom": "http://www.w3.org/2005/Atom"}


Transport = Callable[[str], dict[str, Any]]


def load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def dump_json(payload: Any) -> str:
    return json.dumps(payload, indent=2, sort_keys=True, ensure_ascii=False) + "\n"


def parse_day(value: str) -> date:
    return datetime.strptime(value, "%Y-%m-%d").date()


def host_of(url: str) -> str:
    return (urllib.parse.urlsplit(url).hostname or "").lower()


def normalize_page_text(raw: str) -> str:
    text = re.sub(r"(?is)<script[^>]*>.*?</script>", " ", raw)
    text = re.sub(r"(?is)<style[^>]*>.*?</style>", " ", text)
    text = re.sub(r"(?s)<[^>]+>", " ", text)
    text = html.unescape(text)
    return " ".join(text.split())


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def version_tuple(value: str) -> tuple[int, ...]:
    parts = [int(part) for part in re.findall(r"\d+", value or "")]
    return tuple(parts) if parts else (0,)


def version_key(value: str | None) -> str:
    return (value or "").strip().lower().lstrip("v")


def versions_differ(left: str | None, right: str | None) -> bool:
    if not left or not right:
        return bool(left or right)
    return version_key(left) != version_key(right)


def extract_versions(text: str, pattern: str | None) -> list[str]:
    if not pattern or not text:
        return []
    found = re.findall(pattern, text)
    versions: list[str] = []
    seen: set[str] = set()
    for item in found:
        value = item if isinstance(item, str) else item[0]
        value = value.strip()
        key = version_key(value)
        if value and key not in seen:
            seen.add(key)
            versions.append(value)
    return versions


def pick_current_version(pinned: str | None, found: list[str]) -> str | None:
    """Pick the highest name-anchored match. Never use an unscoped decimal from the page."""
    if not found:
        return None
    unique = []
    seen: set[str] = set()
    for item in found:
        key = version_key(item)
        if key and key not in seen:
            seen.add(key)
            unique.append(item)
    if not unique:
        return None
    return max(unique, key=version_tuple)


def compile_notice_pattern(pattern: str) -> re.Pattern[str]:
    token = (pattern or "").strip()
    if not token:
        return re.compile(r"(?!x)x")
    if token.startswith("(?") or "\\" in token or token.startswith("^"):
        return re.compile(token, re.IGNORECASE)
    escaped = re.escape(token)
    if " " in token:
        return re.compile(escaped, re.IGNORECASE)
    return re.compile(r"\b" + escaped + r"\b", re.IGNORECASE)


def notice_hits(
    text: str,
    patterns: list[str] | tuple[str, ...],
    context_terms: list[str] | tuple[str, ...] | None = None,
    window: int = 96,
) -> list[str]:
    if not text:
        return []
    hits = []
    for pattern in patterns:
        rx = compile_notice_pattern(pattern)
        for match in rx.finditer(text):
            if context_terms:
                start = max(0, match.start() - window)
                end = min(len(text), match.end() + window)
                snippet = text[start:end].lower()
                if not any(term.lower() in snippet for term in context_terms):
                    continue
            hits.append(match.group(0))
            break
    return hits


def cadence_for_regulation(item: dict[str, Any]) -> str:
    body = str(item.get("body") or "").strip()
    if body in SLOW_BODIES:
        return "slow"
    url = str(item.get("url") or "")
    if "iso.org" in url:
        return "slow"
    return "fast"


def review_interval_for(target: dict[str, Any], default: int) -> int:
    raw = target.get("review_interval_days")
    if isinstance(raw, int) and raw > 0:
        return raw
    return default


def include_slow_content(run_date: date, force: bool) -> bool:
    if force:
        return True
    return run_date.day <= 7


def sources_by_reg_id(sources: dict[str, Any]) -> dict[str, dict[str, Any]]:
    mapped: dict[str, dict[str, Any]] = {}
    for entry in sources.get("entries") or []:
        if not isinstance(entry, dict):
            continue
        anchor = entry.get("anchor")
        if not isinstance(anchor, str) or not anchor.startswith("src-reg-"):
            continue
        mapped[anchor[len("src-reg-") :]] = entry
    return mapped


def classify_http(status: int, redirect_count: int, error: str | None) -> str:
    if error:
        return "unchecked"
    if status in UNCHECKED_HTTP:
        return "unchecked"
    if status in REDIRECTS or redirect_count > 0:
        if status in {404, 410}:
            return "broken"
        if 200 <= status < 400 or status in REDIRECTS:
            return "redirected"
        if 400 <= status < 500:
            return "broken"
        return "unchecked"
    if status == 200:
        return "ok"
    if status in {404, 410} or 400 <= status < 500:
        return "broken"
    return "unchecked"


def warning_detail(status: int, error: str | None) -> str:
    if error:
        return f"Request failed: {error}"
    if status == 403:
        return "HTTP 403. A client block is not proof of a dead link."
    if status == 429:
        return "HTTP 429. Rate limiting is not proof of a dead link."
    if status >= 500:
        return f"HTTP {status}. A server error is not proof of a dead link."
    return f"HTTP {status}."


class PoliteTransport:
    def __init__(self, inner: Transport, delay: float) -> None:
        self.inner = inner
        self.delay = delay
        self._last: dict[str, float] = {}

    def __call__(self, url: str) -> dict[str, Any]:
        host = host_of(url)
        if self.delay > 0 and host:
            wait = self._last.get(host)
            if wait is not None:
                remain = self.delay - (time.monotonic() - wait)
                if remain > 0:
                    time.sleep(remain)
        result = self.inner(url)
        if host:
            self._last[host] = time.monotonic()
        return result


def urllib_transport(timeout: float, user_agent: str) -> Transport:
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            return None

    opener = urllib.request.build_opener(NoRedirect)

    def transport(url: str) -> dict[str, Any]:
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": user_agent,
                "Accept": "text/html,application/xhtml+xml,application/atom+xml,application/rss+xml,application/xml,text/xml,*/*",
            },
            method="GET",
        )
        try:
            with opener.open(req, timeout=timeout) as resp:
                raw = resp.read()
                headers = {k.lower(): v for k, v in resp.headers.items()}
                return {
                    "status": int(resp.status),
                    "headers": headers,
                    "body": raw.decode("utf-8", errors="replace"),
                    "error": None,
                }
        except urllib.error.HTTPError as exc:
            raw = b""
            try:
                raw = exc.read() or b""
            except Exception:
                raw = b""
            headers = {}
            if exc.headers:
                headers = {k.lower(): v for k, v in exc.headers.items()}
            return {
                "status": int(exc.code),
                "headers": headers,
                "body": raw.decode("utf-8", errors="replace"),
                "error": None,
            }
        except Exception as exc:
            return {
                "status": 0,
                "headers": {},
                "body": "",
                "error": str(exc),
            }

    return transport


class ScriptedTransport:
    def __init__(self, table: dict[str, Any]) -> None:
        self.table = table
        self.calls: list[str] = []

    def __call__(self, url: str) -> dict[str, Any]:
        self.calls.append(url)
        row = self.table.get(url)
        if row is None:
            return {
                "status": 200,
                "headers": {},
                "body": "",
                "error": None,
            }
        if isinstance(row, list):
            item = row[min(self.calls.count(url) - 1, len(row) - 1)]
        else:
            item = row
        headers = {str(k).lower(): str(v) for k, v in (item.get("headers") or {}).items()}
        return {
            "status": int(item.get("status") or 0),
            "headers": headers,
            "body": str(item.get("body") or ""),
            "error": item.get("error"),
        }


def fetch_url(
    url: str,
    transport: Transport,
    *,
    max_hops: int = 5,
) -> dict[str, Any]:
    current = url
    seen: set[str] = set()
    hops = 0
    last: dict[str, Any] = {
        "status": 0,
        "headers": {},
        "body": "",
        "error": "empty request",
    }
    while hops <= max_hops:
        if current in seen:
            return _url_result(
                url, current, hops, last, error="Redirect chain loops."
            )
        seen.add(current)
        last = transport(current)
        status = int(last.get("status") or 0)
        if last.get("error"):
            return _url_result(url, current, hops, last, error=str(last["error"]))
        if status in REDIRECTS:
            location = (last.get("headers") or {}).get("location")
            if not location:
                return _url_result(
                    url, current, hops, last, error="Redirect has no location."
                )
            hops += 1
            current = urllib.parse.urljoin(current, location)
            continue
        return _url_result(url, current, hops, last)
    return _url_result(
        url, current, hops, last, error=f"Redirect chain exceeds {max_hops} hops."
    )


def _url_result(
    original: str,
    final_url: str,
    redirect_count: int,
    last: dict[str, Any],
    error: str | None = None,
) -> dict[str, Any]:
    status = int(last.get("status") or 0)
    err = error or last.get("error")
    headers = last.get("headers") or {}
    body = last.get("body") or ""
    link_status = classify_http(status, redirect_count, err)
    if link_status not in LINK_STATUSES:
        raise RuntimeError(f"invalid link_status {link_status!r}")
    text = normalize_page_text(body) if body and link_status in {"ok", "redirected"} else ""
    digest = sha256_text(text) if text else ""
    return {
        "url": original,
        "link_status": link_status,
        "http_status": status,
        "final_url": final_url,
        "redirect_count": redirect_count,
        "etag": headers.get("etag") or "",
        "last_modified": headers.get("last-modified") or "",
        "content_sha256": digest,
        "normalized_text": text,
        "raw_body": body if link_status in {"ok", "redirected"} else "",
        "error": err,
    }


def local_tag(tag: str) -> str:
    if "}" in tag:
        return tag.rsplit("}", 1)[-1]
    return tag


def parse_feed(raw: str) -> dict[str, str]:
    if not raw.strip():
        return {"latest_id": "", "latest_title": "", "latest_updated": ""}
    try:
        root = ET.fromstring(raw)
    except ET.ParseError:
        return {"latest_id": "", "latest_title": "", "latest_updated": ""}
    entries: list[dict[str, str]] = []
    for node in list(root):
        name = local_tag(node.tag).lower()
        if name not in {"entry", "item"}:
            continue
        fields = {local_tag(child.tag).lower(): (child.text or "").strip() for child in node}
        entries.append(
            {
                "latest_id": fields.get("id") or fields.get("guid") or fields.get("link") or "",
                "latest_title": fields.get("title") or "",
                "latest_updated": fields.get("updated")
                or fields.get("published")
                or fields.get("pubdate")
                or "",
            }
        )
    if not entries:
        atom_entries = root.findall("atom:entry", ATOM_NS)
        for node in atom_entries:
            entries.append(
                {
                    "latest_id": (node.findtext("atom:id", default="", namespaces=ATOM_NS) or "").strip(),
                    "latest_title": (node.findtext("atom:title", default="", namespaces=ATOM_NS) or "").strip(),
                    "latest_updated": (node.findtext("atom:updated", default="", namespaces=ATOM_NS) or "").strip(),
                }
            )
    if not entries:
        return {"latest_id": "", "latest_title": "", "latest_updated": ""}
    entries.sort(key=lambda row: (row["latest_updated"], row["latest_id"]))
    return entries[-1]


def finding(
    *,
    source_id: str,
    url: str,
    observed_signal: str,
    previous_value: Any,
    current_value: Any,
    owner: str,
    layer: str,
    scope: str,
) -> dict[str, Any]:
    return {
        "source_id": source_id,
        "url": url,
        "observed_signal": observed_signal,
        "previous_value": previous_value,
        "current_value": current_value,
        "owner": owner,
        "status": "open",
        "layer": layer,
        "scope": scope,
    }


def baseline_by_url(payload: dict[str, Any] | None) -> dict[str, dict[str, Any]]:
    if not payload:
        return {}
    if isinstance(payload.get("by_url"), dict):
        return {
            str(key): dict(value)
            for key, value in payload["by_url"].items()
            if isinstance(value, dict)
        }
    mapped: dict[str, dict[str, Any]] = {}
    for row in payload.get("sources") or []:
        if not isinstance(row, dict):
            continue
        link = row.get("link_check") or {}
        url = link.get("url") or row.get("url")
        if not url:
            continue
        mapped[str(url)] = {
            "etag": link.get("etag") or "",
            "last_modified": link.get("last_modified") or "",
            "content_sha256": link.get("content_sha256") or "",
            "extracted_version": row.get("extracted_version") or "",
            "feed_latest_id": (row.get("feed") or {}).get("latest_id") or "",
            "feed_latest_title": (row.get("feed") or {}).get("latest_title") or "",
        }
        feed = row.get("feed") or {}
        feed_url = feed.get("url")
        if feed_url:
            mapped[str(feed_url)] = {
                "feed_latest_id": feed.get("latest_id") or "",
                "feed_latest_title": feed.get("latest_title") or "",
                "etag": feed.get("etag") or "",
                "content_sha256": feed.get("content_sha256") or "",
            }
    return mapped


def snapshot_row(check: dict[str, Any], extra: dict[str, Any] | None = None) -> dict[str, Any]:
    row = {
        "etag": check.get("etag") or "",
        "last_modified": check.get("last_modified") or "",
        "content_sha256": check.get("content_sha256") or "",
        "extracted_version": "",
        "feed_latest_id": "",
        "feed_latest_title": "",
        "http_status": check.get("http_status"),
        "link_status": check.get("link_status"),
    }
    if extra:
        row.update(extra)
    return row


def public_link_check(check: dict[str, Any]) -> dict[str, Any]:
    return {
        "url": check["url"],
        "link_status": check["link_status"],
        "http_status": check["http_status"],
        "final_url": check["final_url"],
        "redirect_count": check["redirect_count"],
        "etag": check["etag"],
        "last_modified": check["last_modified"],
        "content_sha256": check["content_sha256"],
        "error": check.get("error"),
    }


def age_days(last_verified: str | None, run_date: date) -> int | None:
    if not last_verified:
        return None
    try:
        return (run_date - parse_day(last_verified)).days
    except ValueError:
        return None


def load_watch_targets(
    regulations: dict[str, Any],
    sources: dict[str, Any],
    watchlist: dict[str, Any],
) -> list[dict[str, Any]]:
    targets: list[dict[str, Any]] = []
    source_map = sources_by_reg_id(sources)
    items = regulations.get("items")
    if not isinstance(items, list):
        raise SystemExit("regulations.json items must be an array")
    for item in items:
        if not isinstance(item, dict):
            raise SystemExit("each regulations item must be an object")
        item_id = item.get("id")
        if not isinstance(item_id, str) or not item_id:
            raise SystemExit("each regulations item needs a string id")
        source_row = source_map.get(item_id)
        targets.append(
            {
                "id": item_id,
                "name": str(item.get("name") or item_id),
                "body": str(item.get("body") or ""),
                "url": str(item.get("url") or ""),
                "feed_url": "",
                "pinned_version": str(item.get("version") or "") or None,
                "cadence": cadence_for_regulation(item),
                "cited_in": ["data/regulations.json"],
                "owner": "regulations-catalog",
                "lifecycle": item.get("lifecycle"),
                "last_verified": item.get("last_verified"),
                "review_interval_days": item.get("review_interval_days"),
                "effective_date": item.get("effective_date") or item.get("effective"),
                "successor": item.get("superseded_by") or item.get("successor"),
                "srf_layers": list(item.get("srf_layers") or []),
                "scope": str(item.get("scope") or "regulations"),
                "layer": "regulations",
                "check_signals": ["link", "freshness", "lifecycle"],
                "version_pattern": None,
                "superseded_patterns": list(DEFAULT_SUPERSEDED_PATTERNS),
                "superseded_context": [],
                "sources_anchor": (source_row or {}).get("anchor"),
                "sources_url": (source_row or {}).get("url"),
            }
        )
    watch_items = watchlist.get("items")
    if not isinstance(watch_items, list):
        raise SystemExit("standards_watchlist.json items must be an array")
    default_owner = str(watchlist.get("owner") or "standards-catalog")
    for item in watch_items:
        if not isinstance(item, dict):
            raise SystemExit("each watchlist item must be an object")
        item_id = item.get("id")
        if not isinstance(item_id, str) or not item_id:
            raise SystemExit("each watchlist item needs a string id")
        targets.append(
            {
                "id": item_id,
                "name": str(item.get("name") or item_id),
                "body": str(item.get("body") or ""),
                "url": str(item.get("url") or ""),
                "feed_url": str(item.get("feed_url") or ""),
                "pinned_version": item.get("pinned_version"),
                "cadence": str(item.get("cadence") or "fast"),
                "cited_in": list(item.get("cited_in") or []),
                "owner": str(item.get("owner") or default_owner),
                "lifecycle": item.get("lifecycle"),
                "last_verified": item.get("last_verified"),
                "review_interval_days": item.get("review_interval_days"),
                "effective_date": item.get("effective_date") or item.get("effective"),
                "successor": item.get("superseded_by") or item.get("successor"),
                "srf_layers": list(item.get("srf_layers") or []),
                "scope": str(item.get("scope") or "watchlist"),
                "layer": "watchlist",
                "check_signals": list(item.get("check_signals") or ["link"]),
                "version_pattern": item.get("version_pattern"),
                "superseded_patterns": list(
                    item.get("superseded_patterns") or DEFAULT_SUPERSEDED_PATTERNS
                ),
                "superseded_context": list(item.get("superseded_context") or []),
                "sources_anchor": None,
                "sources_url": None,
            }
        )
    return targets


def check_target(
    target: dict[str, Any],
    transport: Transport,
    *,
    run_date: date,
    stale_threshold_days: int,
    lookahead_days: int,
    do_content: bool,
    previous: dict[str, dict[str, Any]],
) -> tuple[dict[str, Any], list[dict[str, Any]], list[dict[str, Any]], dict[str, dict[str, Any]]]:
    findings: list[dict[str, Any]] = []
    warnings: list[dict[str, Any]] = []
    snapshot: dict[str, dict[str, Any]] = {}
    signals = set(target["check_signals"])
    owner = target["owner"]
    source_id = target["id"]
    layer = target["layer"]
    scope = target["scope"]
    url = target["url"]

    link = {
        "url": url,
        "link_status": "unchecked",
        "http_status": 0,
        "final_url": url,
        "redirect_count": 0,
        "etag": "",
        "last_modified": "",
        "content_sha256": "",
        "error": "missing url" if not url else None,
        "normalized_text": "",
        "raw_body": "",
    }
    if url:
        link = fetch_url(url, transport)
        snapshot[url] = snapshot_row(link)
        if link["link_status"] == "broken":
            findings.append(
                finding(
                    source_id=source_id,
                    url=url,
                    observed_signal="broken_link",
                    previous_value=None,
                    current_value=str(link["http_status"]),
                    owner=owner,
                    layer=layer,
                    scope=scope,
                )
            )
        elif link["link_status"] == "unchecked":
            warnings.append(
                {
                    "source_id": source_id,
                    "url": url,
                    "http_status": link["http_status"],
                    "link_status": "unchecked",
                    "detail": warning_detail(link["http_status"], link.get("error")),
                }
            )

    extracted = None
    notice = []
    if do_content and url and link["link_status"] in {"ok", "redirected"}:
        text = link.get("normalized_text") or ""
        if "version" in signals and target.get("version_pattern"):
            found = extract_versions(text, target["version_pattern"])
            extracted = pick_current_version(target.get("pinned_version"), found)
            pinned = target.get("pinned_version")
            if extracted and pinned and versions_differ(pinned, extracted):
                findings.append(
                    finding(
                        source_id=source_id,
                        url=url,
                        observed_signal="version_changed",
                        previous_value=pinned,
                        current_value=extracted,
                        owner=owner,
                        layer=layer,
                        scope=scope,
                    )
                )
            snapshot[url]["extracted_version"] = extracted or ""
        if "superseded" in signals:
            notice = notice_hits(
                text,
                target.get("superseded_patterns") or [],
                context_terms=target.get("superseded_context") or None,
            )
            pinned = target.get("pinned_version")
            on_pinned_current = bool(
                extracted
                and pinned
                and not versions_differ(pinned, extracted)
            )
            if notice and not on_pinned_current:
                findings.append(
                    finding(
                        source_id=source_id,
                        url=url,
                        observed_signal="superseded_notice",
                        previous_value=None,
                        current_value=", ".join(notice),
                        owner=owner,
                        layer=layer,
                        scope=scope,
                    )
                )
        prev_hash = (previous.get(url) or {}).get("content_sha256") or ""
        if "hash" in signals and prev_hash and link["content_sha256"] and prev_hash != link["content_sha256"]:
            findings.append(
                finding(
                    source_id=source_id,
                    url=url,
                    observed_signal="page_changed",
                    previous_value=prev_hash,
                    current_value=link["content_sha256"],
                    owner=owner,
                    layer=layer,
                    scope=scope,
                )
            )
        prev_etag = (previous.get(url) or {}).get("etag") or ""
        if "etag" in signals and prev_etag and link["etag"] and prev_etag != link["etag"]:
            findings.append(
                finding(
                    source_id=source_id,
                    url=url,
                    observed_signal="etag_changed",
                    previous_value=prev_etag,
                    current_value=link["etag"],
                    owner=owner,
                    layer=layer,
                    scope=scope,
                )
            )

    feed_public = None
    feed_url = target.get("feed_url") or ""
    if feed_url and do_content and "feed" in signals:
        feed_check = fetch_url(feed_url, transport)
        parsed = parse_feed(feed_check.get("raw_body") or "")
        feed_public = {
            "url": feed_url,
            "link_status": feed_check["link_status"],
            "http_status": feed_check["http_status"],
            "final_url": feed_check["final_url"],
            "redirect_count": feed_check["redirect_count"],
            "etag": feed_check["etag"],
            "last_modified": feed_check["last_modified"],
            "content_sha256": feed_check["content_sha256"],
            "latest_id": parsed["latest_id"],
            "latest_title": parsed["latest_title"],
            "latest_updated": parsed["latest_updated"],
            "error": feed_check.get("error"),
        }
        snapshot[feed_url] = snapshot_row(
            feed_check,
            {
                "feed_latest_id": parsed["latest_id"],
                "feed_latest_title": parsed["latest_title"],
            },
        )
        if feed_check["link_status"] == "broken":
            findings.append(
                finding(
                    source_id=source_id,
                    url=feed_url,
                    observed_signal="broken_link",
                    previous_value=None,
                    current_value=str(feed_check["http_status"]),
                    owner=owner,
                    layer=layer,
                    scope=scope,
                )
            )
        elif feed_check["link_status"] == "unchecked":
            warnings.append(
                {
                    "source_id": source_id,
                    "url": feed_url,
                    "http_status": feed_check["http_status"],
                    "link_status": "unchecked",
                    "detail": warning_detail(
                        feed_check["http_status"], feed_check.get("error")
                    ),
                }
            )
        prev_feed = (previous.get(feed_url) or {}).get("feed_latest_id") or ""
        if prev_feed and parsed["latest_id"] and prev_feed != parsed["latest_id"]:
            findings.append(
                finding(
                    source_id=source_id,
                    url=feed_url,
                    observed_signal="feed_updated",
                    previous_value=prev_feed,
                    current_value=parsed["latest_id"],
                    owner=owner,
                    layer=layer,
                    scope=scope,
                )
            )

    if "freshness" in signals or target.get("last_verified") is not None or layer == "regulations":
        verified = target.get("last_verified")
        age = age_days(verified if isinstance(verified, str) else None, run_date)
        threshold = review_interval_for(target, stale_threshold_days)
        stale = verified in (None, "") or (
            isinstance(age, int) and age > threshold
        )
        if stale:
            findings.append(
                finding(
                    source_id=source_id,
                    url=url,
                    observed_signal="stale_verification",
                    previous_value=verified or None,
                    current_value=age if age is not None else "missing",
                    owner=owner,
                    layer=layer,
                    scope=scope,
                )
            )

    lifecycle = target.get("lifecycle")
    wants_lifecycle = "lifecycle" in signals
    if wants_lifecycle and layer == "watchlist" and not lifecycle:
        findings.append(
            finding(
                source_id=source_id,
                url=url,
                observed_signal="lifecycle_missing",
                previous_value=None,
                current_value=None,
                owner=owner,
                layer=layer,
                scope=scope,
            )
        )
    if lifecycle in LIFECYCLE_NEEDS_SUCCESSOR and not target.get("successor"):
        findings.append(
            finding(
                source_id=source_id,
                url=url,
                observed_signal="successor_missing",
                previous_value=lifecycle,
                current_value=None,
                owner=owner,
                layer=layer,
                scope=scope,
            )
        )
    if lifecycle == "pending_effective_date" and not target.get("effective_date"):
        findings.append(
            finding(
                source_id=source_id,
                url=url,
                observed_signal="effective_date_missing",
                previous_value=lifecycle,
                current_value=None,
                owner=owner,
                layer=layer,
                scope=scope,
            )
        )
    effective = target.get("effective_date")
    if isinstance(effective, str) and effective:
        try:
            when = parse_day(effective)
            until = (when - run_date).days
            if 0 <= until <= lookahead_days:
                findings.append(
                    finding(
                        source_id=source_id,
                        url=url,
                        observed_signal="upcoming_effective_date",
                        previous_value=run_date.isoformat(),
                        current_value=effective,
                        owner=owner,
                        layer=layer,
                        scope=scope,
                    )
                )
        except ValueError:
            pass

    observation = {
        "source_id": source_id,
        "name": target["name"],
        "body": target["body"],
        "layer": layer,
        "scope": scope,
        "owner": owner,
        "cadence": target["cadence"],
        "cited_in": target["cited_in"],
        "srf_layers": target["srf_layers"],
        "sources_anchor": target.get("sources_anchor"),
        "pinned_version": target.get("pinned_version"),
        "extracted_version": extracted,
        "lifecycle": lifecycle,
        "last_verified": target.get("last_verified"),
        "content_check": do_content,
        "link_check": public_link_check(link),
        "feed": feed_public,
        "superseded_notice": notice,
    }
    return observation, findings, warnings, snapshot


def sort_findings(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    rank = {name: index for index, name in enumerate(SIGNAL_ORDER)}
    return sorted(
        rows,
        key=lambda row: (
            rank.get(row.get("observed_signal"), 99),
            str(row.get("source_id") or ""),
            str(row.get("url") or ""),
            str(row.get("current_value") or ""),
        ),
    )


def sort_warnings(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return sorted(
        rows,
        key=lambda row: (
            str(row.get("source_id") or ""),
            str(row.get("url") or ""),
            int(row.get("http_status") or 0),
        ),
    )


def count_link_status(sources: list[dict[str, Any]]) -> dict[str, int]:
    counts = {name: 0 for name in ("ok", "redirected", "broken", "unchecked")}
    for row in sources:
        status = (row.get("link_check") or {}).get("link_status")
        if status in counts:
            counts[status] += 1
        feed = row.get("feed")
        if isinstance(feed, dict) and feed.get("link_status") in counts:
            counts[feed["link_status"]] += 1
    return counts


def build_report(
    *,
    run_date: date,
    regulations: dict[str, Any],
    sources: dict[str, Any],
    watchlist: dict[str, Any],
    transport: Transport,
    previous: dict[str, dict[str, Any]],
    force_slow_content: bool,
    watchlist_only: bool = False,
) -> dict[str, Any]:
    stale_threshold_days = int(
        watchlist.get("stale_threshold_days")
        or regulations.get("stale_threshold_days")
        or 180
    )
    lookahead_days = int(watchlist.get("effective_date_lookahead_days") or 180)
    targets = load_watch_targets(regulations, sources, watchlist)
    if watchlist_only:
        targets = [row for row in targets if row["layer"] == "watchlist"]
    observations: list[dict[str, Any]] = []
    findings: list[dict[str, Any]] = []
    warnings: list[dict[str, Any]] = []
    by_url: dict[str, dict[str, Any]] = {}
    slow_content = include_slow_content(run_date, force_slow_content)
    for target in targets:
        do_content = target["cadence"] != "slow" or slow_content
        obs, found, warn, snap = check_target(
            target,
            transport,
            run_date=run_date,
            stale_threshold_days=stale_threshold_days,
            lookahead_days=lookahead_days,
            do_content=do_content,
            previous=previous,
        )
        observations.append(obs)
        findings.extend(found)
        warnings.extend(warn)
        by_url.update(snap)
    observations.sort(key=lambda row: (row["layer"], row["source_id"]))
    findings = sort_findings(findings)
    warnings = sort_warnings(warnings)
    regulation_count = sum(1 for row in observations if row["layer"] == "regulations")
    watchlist_count = sum(1 for row in observations if row["layer"] == "watchlist")
    link_counts = count_link_status(observations)
    return {
        "generated": True,
        "description": (
            "Generated by scripts/standards_update_check.py. Do not hand-edit."
        ),
        "run_date": run_date.isoformat(),
        "stale_threshold_days": stale_threshold_days,
        "effective_date_lookahead_days": lookahead_days,
        "has_actionable_findings": bool(findings),
        "summary": {
            "regulation_count": regulation_count,
            "watchlist_count": watchlist_count,
            "watched_sources": regulation_count + watchlist_count,
            "checked_urls": sum(
                1 + (1 if row.get("feed") else 0) for row in observations
            ),
            "findings": len(findings),
            "warnings": len(warnings),
            "link_status": link_counts,
        },
        "warnings": warnings,
        "findings": findings,
        "sources": observations,
        "by_url": {key: by_url[key] for key in sorted(by_url)},
    }


def render_markdown(report: dict[str, Any]) -> str:
    lines = [
        "# Standards monitor report",
        "",
        f"Run date: {report['run_date']}.",
        f"Stale threshold: {report['stale_threshold_days']} days.",
        f"Watched sources: {report['summary']['watched_sources']}.",
        f"Actionable findings: {report['summary']['findings']}.",
        f"Warnings: {report['summary']['warnings']}.",
        f"has_actionable_findings: {str(report['has_actionable_findings']).lower()}.",
        "",
    ]
    grouped: dict[str, list[dict[str, Any]]] = {name: [] for name in SIGNAL_ORDER}
    extra: dict[str, list[dict[str, Any]]] = {}
    for row in report["findings"]:
        signal = row.get("observed_signal") or "other"
        if signal in grouped:
            grouped[signal].append(row)
        else:
            extra.setdefault(signal, []).append(row)
    for signal in list(SIGNAL_ORDER) + sorted(extra):
        rows = grouped.get(signal) or extra.get(signal) or []
        if not rows:
            continue
        lines.append(f"## {signal}")
        lines.append("")
        for row in rows:
            layer = row.get("layer") or ""
            scope = row.get("scope") or ""
            lines.append(
                f"- `{row['source_id']}` ({layer}/{scope}) {row['url']}: "
                f"{row.get('previous_value')} -> {row.get('current_value')} "
                f"(owner: {row['owner']}, status: {row['status']})"
            )
        lines.append("")
    if report["warnings"]:
        lines.append("## warnings")
        lines.append("")
        for row in report["warnings"]:
            lines.append(
                f"- `{row['source_id']}` HTTP {row['http_status']} "
                f"{row['link_status']}: {row['url']} ({row['detail']})"
            )
        lines.append("")
    if not report["findings"] and not report["warnings"]:
        lines.append("No actionable findings.")
        lines.append("")
    return "\n".join(lines)


def render_issue_body(report: dict[str, Any]) -> str:
    lines = [
        ISSUE_MARKER,
        "",
        "Read-only weekly standards monitor. Do not treat this issue as "
        "authorization to edit `data/` files. A person reviews each finding.",
        "",
        render_markdown(report),
    ]
    return "\n".join(lines).rstrip() + "\n"


def default_gh_runner(args: list[str]) -> subprocess.CompletedProcess[str]:
    env = os.environ.copy()
    env["GH_PROMPT_DISABLED"] = "1"
    env.setdefault("GH_NO_UPDATE_NOTIFIER", "1")
    return subprocess.run(
        ["gh", *args],
        check=False,
        capture_output=True,
        text=True,
        env=env,
    )


def open_or_update_issue(
    body: str,
    *,
    dry_run: bool,
    runner: Callable[[list[str]], subprocess.CompletedProcess[str]] | None = None,
) -> int:
    if dry_run:
        print("Dry run: skipping GitHub Issue create/update.")
        return 0
    run_gh = runner or default_gh_runner
    listed = run_gh(
        [
            "issue",
            "list",
            "--state",
            "open",
            "--search",
            ISSUE_TITLE,
            "--limit",
            "200",
            "--json",
            "title,number",
        ]
    )
    if listed.returncode != 0:
        print(listed.stderr or listed.stdout, file=sys.stderr)
        print("Could not list open standards monitor issues.")
        return 1
    try:
        rows = json.loads(listed.stdout or "[]")
    except json.JSONDecodeError as exc:
        print(f"issue list was not JSON: {exc}", file=sys.stderr)
        return 1
    if not isinstance(rows, list):
        print("issue list was not a JSON array.", file=sys.stderr)
        return 1
    existing_number = None
    for row in rows:
        if isinstance(row, dict) and row.get("title") == ISSUE_TITLE:
            existing_number = row.get("number")
            break
    with _temp_body(body) as body_path:
        if existing_number is not None:
            edited = run_gh(
                [
                    "issue",
                    "edit",
                    str(existing_number),
                    "--body-file",
                    str(body_path),
                ]
            )
            if edited.returncode != 0:
                print(edited.stderr or edited.stdout, file=sys.stderr)
                print("Could not update the standards monitor issue.")
                return 1
            print(f"Updated issue #{existing_number}")
            return 0
        created = run_gh(
            [
                "issue",
                "create",
                "--title",
                ISSUE_TITLE,
                "--body-file",
                str(body_path),
            ]
        )
        if created.returncode != 0:
            print(created.stderr or created.stdout, file=sys.stderr)
            print("Could not open the standards monitor issue.")
            return 1
        print(created.stdout.strip())
    return 0


class _temp_body:
    def __init__(self, body: str) -> None:
        self.body = body
        self.path: Path | None = None

    def __enter__(self) -> Path:
        import tempfile

        handle = tempfile.NamedTemporaryFile(
            prefix="standards-monitor-issue-",
            suffix=".md",
            delete=False,
            mode="w",
            encoding="utf-8",
        )
        handle.write(self.body)
        handle.close()
        self.path = Path(handle.name)
        return self.path

    def __exit__(self, exc_type, exc, tb) -> None:
        if self.path is not None:
            try:
                self.path.unlink()
            except OSError:
                pass


def write_outputs(out_dir: Path, report: dict[str, Any]) -> tuple[Path, Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    stem = f"standards-monitor-{report['run_date']}"
    json_path = out_dir / f"{stem}.json"
    md_path = out_dir / f"{stem}.md"
    json_path.write_text(dump_json(report), encoding="utf-8")
    md_path.write_text(render_markdown(report), encoding="utf-8")
    return json_path, md_path


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo-root", type=Path, default=ROOT)
    parser.add_argument("--regulations", type=Path, default=None)
    parser.add_argument("--sources", type=Path, default=None)
    parser.add_argument("--watchlist", type=Path, default=None)
    parser.add_argument("--baseline", type=Path, default=None)
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    parser.add_argument("--issue-body-out", type=Path, default=None)
    parser.add_argument("--run-date", default=None, help="YYYY-MM-DD")
    parser.add_argument("--delay", type=float, default=0.4)
    parser.add_argument("--timeout", type=float, default=25)
    parser.add_argument("--user-agent", default=USER_AGENT)
    parser.add_argument("--include-slow-content", action="store_true")
    parser.add_argument(
        "--watchlist-only",
        action="store_true",
        help="Check scripts/standards_watchlist.json only. Skip data/regulations.json.",
    )
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--open-issue", action="store_true")
    parser.add_argument(
        "--scripted-http",
        type=Path,
        help="JSON map of URL to {status, headers, body} for tests.",
    )
    return parser.parse_args(argv)


def run(
    args: argparse.Namespace,
    transport: Transport | None = None,
    gh_runner: Callable[[list[str]], subprocess.CompletedProcess[str]] | None = None,
) -> int:
    root = args.repo_root.resolve()
    regulations_path = args.regulations or (root / "data" / "regulations.json")
    sources_path = args.sources or (root / "data" / "sources.json")
    watchlist_path = args.watchlist or (root / "scripts" / "standards_watchlist.json")
    regulations = load_json(regulations_path)
    sources = load_json(sources_path)
    watchlist = load_json(watchlist_path)
    if args.run_date:
        run_date = parse_day(args.run_date)
    else:
        run_date = datetime.now(timezone.utc).date()
    previous = {}
    if args.baseline:
        previous = baseline_by_url(load_json(args.baseline))
    if transport is None:
        if args.scripted_http:
            transport = ScriptedTransport(load_json(args.scripted_http))
        else:
            transport = urllib_transport(args.timeout, args.user_agent)
    if args.delay and not isinstance(transport, ScriptedTransport):
        transport = PoliteTransport(transport, args.delay)
    report = build_report(
        run_date=run_date,
        regulations=regulations,
        sources=sources,
        watchlist=watchlist,
        transport=transport,
        previous=previous,
        force_slow_content=args.include_slow_content,
        watchlist_only=args.watchlist_only,
    )
    json_path, md_path = write_outputs(args.out_dir, report)
    issue_body = render_issue_body(report)
    if args.issue_body_out:
        args.issue_body_out.parent.mkdir(parents=True, exist_ok=True)
        args.issue_body_out.write_text(issue_body, encoding="utf-8")
    print(
        f"has_actionable_findings={str(report['has_actionable_findings']).lower()} "
        f"findings={report['summary']['findings']} "
        f"warnings={report['summary']['warnings']}"
    )
    print(f"Wrote {json_path}")
    print(f"Wrote {md_path}")
    if args.open_issue and report["has_actionable_findings"]:
        return open_or_update_issue(
            issue_body, dry_run=args.dry_run, runner=gh_runner
        )
    if args.open_issue and args.dry_run:
        print("Dry run: no actionable findings, no issue.")
    elif args.open_issue:
        print("No actionable findings. No GitHub Issue opened.")
    return 0


def main(argv: list[str] | None = None) -> int:
    return run(parse_args(argv))


if __name__ == "__main__":
    sys.exit(main())
