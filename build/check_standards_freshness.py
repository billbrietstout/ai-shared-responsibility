#!/usr/bin/env python3
"""Weekly freshness check for Policy and Standard source states (S28 Rev 6 Section 8.2).

No language model calls. Does not mutate dates or mark anything verified.
Reports findings with owner Principal site Data and Knowledge Architect and
status open. Optional --skip-network skips source-link fetch for offline tests.

Outbound fetches require https://. Redirects are followed only after each hop
passes HTTPS and address checks. Production never sends a request to loopback,
private, link-local, multicast, unspecified, reserved, or cloud-metadata
addresses. Tests inject allow_url or opener on internal helpers; there is no
CLI flag that weakens production policy.
"""
from __future__ import annotations

import argparse
import http.client
import ipaddress
import json
import os
import socket
import ssl
import sys
from contextvars import ContextVar
from datetime import timedelta
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urlparse
from urllib.request import (
    HTTPHandler,
    HTTPRedirectHandler,
    HTTPSHandler,
    ProxyHandler,
    Request,
    build_opener,
)

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import standards_rules as rules  # noqa: E402

ROOT = os.path.dirname(HERE)
REPORT_NAME = "standards-freshness-report.json"
WATCH_WORDS = ("draft", "superseded", "rescinded", "suspended")
MAX_REDIRECTS = 5
LOOPBACK_TEST_HOSTS = frozenset({"127.0.0.1", "localhost", "::1"})
METADATA_HOSTS = frozenset({
    "metadata.google.internal",
    "metadata",
    "instance-data",
})
METADATA_IPS = {
    ipaddress.ip_address("169.254.169.254"),
    ipaddress.ip_address("100.100.100.200"),
    ipaddress.ip_address("168.63.129.16"),
}
# Carrier-grade NAT, deprecated site-local, and 6to4 anycast. Some of these
# still report is_global True on current Python, so they are named explicitly.
EXTRA_BLOCKED_IPS = {
    ipaddress.ip_address("100.64.0.1"),
    ipaddress.ip_address("100.127.255.254"),
    ipaddress.ip_address("fec0::1"),
    ipaddress.ip_address("192.88.99.1"),
}
# Networks evaluated after IPv4-mapped and translation-prefix unwrap.
EXTRA_BLOCKED_NETWORKS = (
    ipaddress.ip_network("192.88.99.0/24"),
    ipaddress.ip_network("64:ff9b::/96"),
    ipaddress.ip_network("::/96"),
)
NAT64_PREFIX = ipaddress.ip_network("64:ff9b::/96")
IPV4_COMPAT_PREFIX = ipaddress.ip_network("::/96")
_RESOLVE_CACHE = ContextVar("standards_freshness_resolve_cache", default=None)


def load_json(rel, root=None):
    path = os.path.join(root or ROOT, rel)
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def finding(code, detail, source_id=None, status="open"):
    rec = {
        "code": code,
        "detail": detail,
        "owner": rules.FRESHNESS_OWNER,
        "status": status,
    }
    if source_id:
        rec["source_id"] = source_id
    return rec


WARN_HTTP = {403, 429}
FAIL_HTTP = {404, 410}
REDIRECT_CODES = {301, 302, 303, 307, 308}


class SourceLinkError(Exception):
    """Scheme, redirect, or address policy failure. No request is implied."""


class NoRedirectHandler(HTTPRedirectHandler):
    """Disable urllib automatic redirects so each hop can be authorized first."""

    def http_error_301(self, req, fp, code, msg, headers):
        raise HTTPError(req.full_url, code, msg, headers, fp)

    http_error_302 = http_error_301
    http_error_303 = http_error_301
    http_error_307 = http_error_301
    http_error_308 = http_error_301


def build_no_redirect_opener(hostname=None, connect_ip=None):
    """Opener with proxies disabled. Optional connect_ip pins the TCP target.

    hostname is accepted for callers that already pass it; TLS SNI uses the
    connection host parsed from the request (name, not the pinned address).
    """
    del hostname
    handlers = [ProxyHandler({}), NoRedirectHandler]
    if connect_ip is not None:
        handlers.append(PinnedHTTPHandler(connect_ip))
        handlers.append(PinnedHTTPSHandler(connect_ip))
    return build_opener(*handlers)


def _as_ip_list(connect_ips):
    if isinstance(connect_ips, (list, tuple)):
        return [str(ip) for ip in connect_ips]
    return [str(connect_ips)]


def _connect_pinned(connect_ips, port, timeout, source_address):
    """Connect to already-authorized numeric addresses. Do not resolve again."""
    last_exc = None
    for ip in _as_ip_list(connect_ips):
        sock = None
        try:
            af = socket.AF_INET6 if ":" in ip else socket.AF_INET
            sock = socket.socket(af, socket.SOCK_STREAM)
            if timeout is not None:
                sock.settimeout(timeout)
            if source_address:
                sock.bind(source_address)
            sockaddr = (ip, port, 0, 0) if af == socket.AF_INET6 else (ip, port)
            sock.connect(sockaddr)
            return sock
        except OSError as exc:
            last_exc = exc
            if sock is not None:
                sock.close()
    if last_exc is not None:
        raise last_exc
    raise OSError("no pinned addresses to connect")


class PinnedHTTPConnection(http.client.HTTPConnection):
    def __init__(self, host, connect_ips, *args, **kwargs):
        super().__init__(host, *args, **kwargs)
        self._connect_ips = connect_ips

    def connect(self):
        self.sock = _connect_pinned(
            self._connect_ips, self.port, self.timeout, self.source_address
        )
        if self._tunnel_host:
            self._tunnel()


class PinnedHTTPSConnection(http.client.HTTPSConnection):
    def __init__(self, host, connect_ips, *args, **kwargs):
        super().__init__(host, *args, **kwargs)
        self._connect_ips = connect_ips

    def connect(self):
        sock = _connect_pinned(
            self._connect_ips, self.port, self.timeout, self.source_address
        )
        if self._tunnel_host:
            self.sock = sock
            self._tunnel()
            sock = self.sock
        context = self._context
        if context is None:
            context = ssl.create_default_context()
        self.sock = context.wrap_socket(sock, server_hostname=self.host)


class PinnedHTTPHandler(HTTPHandler):
    def __init__(self, connect_ips):
        super().__init__()
        self._connect_ips = connect_ips

    def http_open(self, req):
        def http_class(host, *args, **kwargs):
            return PinnedHTTPConnection(host, self._connect_ips, *args, **kwargs)

        return self.do_open(http_class, req)


class PinnedHTTPSHandler(HTTPSHandler):
    def __init__(self, connect_ips):
        super().__init__()
        self._connect_ips = connect_ips

    def https_open(self, req):
        def https_class(host, *args, **kwargs):
            return PinnedHTTPSConnection(host, self._connect_ips, *args, **kwargs)

        return self.do_open(https_class, req)


def site_host_key(url):
    """Same host, treating a www. prefix as equivalent. Trailing dots stripped."""
    host = (urlparse(url).hostname or "").lower().rstrip(".")
    if host.startswith("www."):
        host = host[4:]
    return host


def same_site(url_a, url_b):
    a = site_host_key(url_a)
    b = site_host_key(url_b)
    return bool(a) and a == b


def normalize_url_key(url):
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower().rstrip(".")
    path = parsed.path or "/"
    query = ("?" + parsed.query) if parsed.query else ""
    return f"{(parsed.scheme or '').lower()}://{host}{path}{query}"


def unwrap_embedded_ipv4(ip_obj):
    """Return the IPv4 hidden in IPv4-mapped, NAT64, or IPv4-compatible form."""
    if ip_obj.version != 6:
        return None
    mapped = getattr(ip_obj, "ipv4_mapped", None)
    if mapped is not None:
        return mapped
    if ip_obj.is_loopback or ip_obj.is_unspecified:
        return None
    if ip_obj in NAT64_PREFIX or ip_obj in IPV4_COMPAT_PREFIX:
        return ipaddress.ip_address(ip_obj.packed[-4:])
    return None


def ip_is_blocked(ip_obj, allow_loopback=False):
    candidates = [ip_obj]
    embedded = unwrap_embedded_ipv4(ip_obj)
    if embedded is not None:
        candidates.append(embedded)
    for cand in candidates:
        if cand in METADATA_IPS or cand in EXTRA_BLOCKED_IPS:
            return True
        for net in EXTRA_BLOCKED_NETWORKS:
            if cand.version == net.version and cand in net:
                if allow_loopback and cand.is_loopback:
                    continue
                return True
        if getattr(cand, "is_site_local", False):
            return True
        if allow_loopback and cand.is_loopback:
            continue
        if cand.is_multicast:
            return True
        if not cand.is_global:
            return True
    return False


def resolve_and_authorize(url, allow_loopback=False):
    """Resolve once. Return (error_or_None, allowed_ips_or_None).

    Every address from this lookup must be allowed. The caller connects only
    to those addresses and does not resolve the name again.
    """
    parsed = urlparse(url)
    host = parsed.hostname
    if not host:
        return SourceLinkError(f"missing host in {url}"), None
    host_key = host.lower().rstrip(".")
    if host_key in METADATA_HOSTS:
        return SourceLinkError(f"metadata host {host} in {url}"), None
    default_port = 443 if (parsed.scheme or "").lower() == "https" else 80
    port = parsed.port or default_port
    cache = _RESOLVE_CACHE.get()
    cache_key = (host_key, port, allow_loopback)
    if cache is not None and cache_key in cache:
        return cache[cache_key]
    try:
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        result = (SourceLinkError(f"DNS failed for {host}: {exc}"), None)
        if cache is not None:
            cache[cache_key] = result
        return result
    if not infos:
        result = (SourceLinkError(f"DNS returned no addresses for {host}"), None)
        if cache is not None:
            cache[cache_key] = result
        return result
    allowed = []
    seen = set()
    for info in infos:
        try:
            ip_obj = ipaddress.ip_address(info[4][0])
        except ValueError as exc:
            result = (SourceLinkError(f"unparseable address {info[4][0]} for {host}: {exc}"), None)
            if cache is not None:
                cache[cache_key] = result
            return result
        if ip_is_blocked(ip_obj, allow_loopback=allow_loopback):
            result = (SourceLinkError(f"blocked address {ip_obj} for {host}"), None)
            if cache is not None:
                cache[cache_key] = result
            return result
        ip_text = str(ip_obj)
        if ip_text not in seen:
            seen.add(ip_text)
            allowed.append(ip_text)
    result = (None, allowed)
    if cache is not None:
        cache[cache_key] = result
    return result


def authorize_resolved_host(url, allow_loopback=False):
    err, _ip = resolve_and_authorize(url, allow_loopback=allow_loopback)
    return err


def allow_production_url(url, hop_index=0):
    """Production policy: https only, no private/loopback/metadata targets."""
    del hop_index
    parsed = urlparse(url)
    scheme = (parsed.scheme or "").lower()
    if scheme != "https":
        return SourceLinkError(f"unsupported scheme {scheme or '(none)'} for {url}")
    return authorize_resolved_host(url, allow_loopback=False)


def allow_loopback_test_url(url, hop_index=0):
    """Test-only hook: http or https to loopback hosts. Not used by the CLI."""
    del hop_index
    parsed = urlparse(url)
    scheme = (parsed.scheme or "").lower()
    if scheme not in ("http", "https"):
        return SourceLinkError(f"unsupported scheme {scheme or '(none)'} for {url}")
    host = (parsed.hostname or "").lower().rstrip(".")
    if host not in LOOPBACK_TEST_HOSTS:
        return SourceLinkError(f"test hook allows loopback only, got {host}")
    return authorize_resolved_host(url, allow_loopback=True)


def fetch_url_status(url, timeout=15, *, allow_url=None, opener=None, max_redirects=MAX_REDIRECTS):
    """HEAD with hop-by-hop HTTPS and address checks. No automatic redirects.

    allow_url(url, hop_index=...) returns None when the hop is allowed, or an
    exception to report as SOURCE_LINK_BROKEN without sending that hop.
    Production callers omit allow_url, so allow_production_url applies.
    """
    allow = allow_url or allow_production_url
    current = url
    visited = []
    token = _RESOLVE_CACHE.set({})
    try:
        return _fetch_url_status_hops(
            url, timeout, allow, current, visited, opener, max_redirects
        )
    finally:
        _RESOLVE_CACHE.reset(token)


def _fetch_url_status_hops(url, timeout, allow, current, visited, opener, max_redirects):
    for hop in range(max_redirects + 1):
        try:
            blocked = allow(current, hop_index=hop)
            if blocked is not None:
                return 0, current, blocked
            key = normalize_url_key(current)
            if key in visited:
                return 0, current, SourceLinkError(f"redirect loop at {current}")
            visited.append(key)
            parsed = urlparse(current)
            host = parsed.hostname
            allow_loopback = False
            if allow is allow_loopback_test_url:
                allow_loopback = True
            elif host and host.lower().rstrip(".") in LOOPBACK_TEST_HOSTS:
                allow_loopback = True
            err, connect_ip = resolve_and_authorize(current, allow_loopback=allow_loopback)
            if err is not None:
                return 0, current, err
            client = opener or build_no_redirect_opener(hostname=host, connect_ip=connect_ip)
            req = Request(current, method="HEAD")
            headers = None
            with client.open(req, timeout=timeout) as resp:
                code = int(getattr(resp, "status", None) or resp.getcode() or 0)
                headers = resp.headers
        except HTTPError as exc:
            code = int(exc.code)
            headers = exc.headers
        except (URLError, TimeoutError, ValueError, OSError, http.client.HTTPException) as exc:
            return 0, current, exc
        try:
            if code in REDIRECT_CODES:
                loc = None
                if headers is not None:
                    loc = headers.get("Location")
                if loc is None or not str(loc).strip():
                    return 0, current, SourceLinkError(
                        f"HTTP {code} missing Location for {current}"
                    )
                nxt = urljoin(current, str(loc).strip())
                nxt_key = normalize_url_key(nxt)
                if nxt_key in visited:
                    return 0, current, SourceLinkError(f"redirect loop at {nxt}")
                current = nxt
                continue
            return code, current, None
        except (ValueError, http.client.HTTPException) as exc:
            return 0, current, exc
    return 0, current, SourceLinkError(f"too many redirects for {url}")


def classify_link_result(source_id, url, code, final, error):
    """Return (failures, warnings) using the threat-link 403/429 warn policy."""
    failures = []
    warnings = []
    sid = source_id
    if error is not None:
        failures.append(
            finding(
                "SOURCE_LINK_BROKEN",
                f"{sid} failed to fetch {url}: {error}",
                sid,
            )
        )
        return failures, warnings
    if code in WARN_HTTP:
        warnings.append(
            finding(
                "SOURCE_LINK_UNVERIFIED",
                (
                    f"{sid} HTTP {code} for {url}. "
                    "A client block or rate limit is not proof of a dead link."
                ),
                sid,
                status="unverified",
            )
        )
        return failures, warnings
    if code in FAIL_HTTP or code >= 500:
        failures.append(
            finding(
                "SOURCE_LINK_BROKEN",
                f"{sid} HTTP {code} for {url}",
                sid,
            )
        )
        return failures, warnings
    if code == 200:
        if final.rstrip("/") != url.rstrip("/"):
            if same_site(url, final):
                warnings.append(
                    finding(
                        "SOURCE_LINK_REDIRECTED",
                        f"{sid} redirected from {url} to {final} on the same site",
                        sid,
                    )
                )
            else:
                warnings.append(
                    finding(
                        "SOURCE_LINK_CROSS_SITE_REDIRECT",
                        f"{sid} redirected from {url} to {final} on another site",
                        sid,
                    )
                )
        return failures, warnings
    if 300 <= code < 400:
        if same_site(url, final) and code in (301, 302, 303, 307, 308):
            warnings.append(
                finding(
                    "SOURCE_LINK_REDIRECTED",
                    f"{sid} HTTP {code} redirect from {url} to {final}",
                    sid,
                )
            )
        else:
            failures.append(
                finding(
                    "SOURCE_LINK_BROKEN",
                    f"{sid} HTTP {code} for {url}",
                    sid,
                )
            )
        return failures, warnings
    failures.append(
        finding(
            "SOURCE_LINK_BROKEN",
            f"{sid} HTTP {code} for {url}",
            sid,
        )
    )
    return failures, warnings


def check_pending_dates(state_doc, today):
    findings = []
    listed = []
    horizon = today + timedelta(days=90)
    for row in state_doc["rows"]:
        rid = row.get("id")
        pending = row.get("pending_or_removal_date") or (
            row.get("effective_date") if row.get("lifecycle_state") == "pending_effective_date" else None
        )
        if rid == "onc-hti-1":
            pending = row.get("hti5_removal_date") or pending
        if not pending:
            continue
        due = rules.parse_date(pending)
        if due is None:
            continue
        updated = row.get("reviewed_update_date")
        if due < today and not updated:
            findings.append(
                finding(
                    "PENDING_DATE_PASSED_WITHOUT_REVIEWED_UPDATE",
                    f"{rid} pending or removal date {pending} has passed without a reviewed update",
                    rid,
                )
            )
        elif today <= due <= horizon:
            listed.append(
                finding(
                    "PENDING_DATE_WITHIN_90_DAYS",
                    f"{rid} pending or removal date {pending} falls within 90 days",
                    rid,
                )
            )
    return findings, listed


def cited_register_ids(root):
    cited = set()
    regs = load_json("data/regulations.json", root=root)
    mk_to_id = {item.get("mapping_key"): item["id"] for item in regs.get("items") or [] if item.get("mapping_key")}
    for rel in rules.CONTROL_FILES.values():
        data = load_json(rel, root=root)
        for ctrl in data.get("controls") or []:
            for mk, val in (ctrl.get("mappings") or {}).items():
                if rules.is_placeholder_mapping(val) == "empty":
                    continue
                if mk in mk_to_id:
                    cited.add(mk_to_id[mk])
    return cited


def check_register_wording(state_doc, regs, today, root=None):
    findings = []
    by_id = {row["id"]: row for row in state_doc["rows"]}
    cited = cited_register_ids(root or ROOT)
    for item in regs.get("items") or []:
        rid = item.get("id")
        if rid not in cited:
            continue
        blob = " ".join(str(item.get(k) or "") for k in ("name", "version", "scope", "note", "lifecycle")).lower()
        hit = [w for w in WATCH_WORDS if w in blob]
        if not hit:
            continue
        if rid in by_id:
            continue
        findings.append(
            finding(
                "REGISTER_WATCHWORD_WITHOUT_STATE_ROW",
                f"{rid} uses wording {hit} without a reviewed state row",
                rid,
            )
        )
    return findings


def check_links(regs, skip_network, fetch_fn=None, allow_url=None):
    failures = []
    warnings = []
    if skip_network:
        return failures, warnings
    fetch = fetch_fn or (lambda target: fetch_url_status(target, allow_url=allow_url))
    for item in regs.get("items") or []:
        url = item.get("url")
        if not url:
            continue
        try:
            code, final, error = fetch(url)
        except (ValueError, http.client.HTTPException, URLError, OSError, TimeoutError) as exc:
            code, final, error = 0, url, exc
        fail, warn = classify_link_result(item.get("id"), url, code, final, error)
        failures.extend(fail)
        warnings.extend(warn)
    return failures, warnings


def run_check(root=None, today=None, skip_network=False, state_doc=None, allow_url=None, fetch_fn=None):
    root = root or ROOT
    today = today or rules.utc_today()
    if state_doc is None:
        state_doc = load_json("build/standards_source_states.json", root=root)
    regs = load_json("data/regulations.json", root=root)
    failures, listed = check_pending_dates(state_doc, today)
    failures.extend(check_register_wording(state_doc, regs, today, root=root))
    link_fail, link_warn = check_links(
        regs, skip_network=skip_network, fetch_fn=fetch_fn, allow_url=allow_url
    )
    failures.extend(link_fail)
    report = {
        "run_date": today.isoformat(),
        "state_as_of": state_doc.get("state_as_of"),
        "owner": rules.FRESHNESS_OWNER,
        "skip_network": skip_network,
        "passed": len(failures) == 0,
        "failures": failures,
        "warnings": link_warn,
        "listed": listed,
        "hti5_removal_date": rules.HTI5_REMOVAL_DATE,
    }
    return report


def write_report(report, root=None):
    path = os.path.join(root or ROOT, "build", "fixtures", "standards", REPORT_NAME)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, encoding="utf-8", mode="w", newline="\n") as handle:
        json.dump(report, handle, indent=2, ensure_ascii=True)
        handle.write("\n")
    return path


def main(argv=None):
    parser = argparse.ArgumentParser(description="Weekly standards source freshness check")
    parser.add_argument("--skip-network", action="store_true", help="Skip source link fetches")
    parser.add_argument("--as-of", help="Override run date (YYYY-MM-DD) for tests")
    parser.add_argument("--state-table", help="Override state table path")
    parser.add_argument("--root", default=ROOT)
    parser.add_argument(
        "--report",
        help="Override report output path (default: build/fixtures/standards/standards-freshness-report.json)",
    )
    args = parser.parse_args(argv)
    today = rules.parse_date(args.as_of) if args.as_of else rules.utc_today()
    state_doc = None
    if args.state_table:
        with open(args.state_table, encoding="utf-8") as handle:
            state_doc = json.load(handle)
    report = run_check(root=args.root, today=today, skip_network=args.skip_network, state_doc=state_doc)
    if args.report:
        path = args.report
        parent = os.path.dirname(os.path.abspath(path))
        if parent:
            os.makedirs(parent, exist_ok=True)
        with open(path, encoding="utf-8", mode="w", newline="\n") as handle:
            json.dump(report, handle, indent=2, ensure_ascii=True)
            handle.write("\n")
    else:
        path = write_report(report, root=args.root)
    print(json.dumps({
        "passed": report["passed"],
        "failure_count": len(report["failures"]),
        "warning_count": len(report.get("warnings") or []),
        "listed_count": len(report["listed"]),
        "report": os.path.relpath(path, args.root),
        "run_date": report["run_date"],
        "hti5_removal_date": report["hti5_removal_date"],
    }, indent=2))
    for item in report.get("warnings") or []:
        print(f"WARN {item['code']}: {item['detail']}")
    if report["failures"]:
        for item in report["failures"]:
            print(f"FAIL {item['code']}: {item['detail']}")
        return 1
    print("ok")
    return 0


if __name__ == "__main__":
    sys.exit(main())
