#!/usr/bin/env python3
"""Weekly freshness check for Policy and Standard source states (S28 Rev 6 Section 8.2).

No language model calls. Does not mutate dates or mark anything verified.
Reports findings with owner Principal site Data and Knowledge Architect and
status open. Optional --skip-network skips source-link fetch for offline tests.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import timedelta
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, urlopen

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import standards_rules as rules  # noqa: E402

ROOT = os.path.dirname(HERE)
REPORT_NAME = "standards-freshness-report.json"
WATCH_WORDS = ("draft", "superseded", "rescinded", "suspended")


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


def site_host_key(url):
    """Same host, treating a www. prefix as equivalent. No public-suffix table."""
    host = (urlparse(url).hostname or "").lower()
    if host.startswith("www."):
        host = host[4:]
    return host


def same_site(url_a, url_b):
    a = site_host_key(url_a)
    b = site_host_key(url_b)
    return bool(a) and a == b


def fetch_url_status(url, timeout=15):
    req = Request(url, method="HEAD")
    try:
        with urlopen(req, timeout=timeout) as resp:
            code = int(getattr(resp, "status", None) or resp.getcode() or 0)
            final = resp.geturl() or url
            return code, final, None
    except HTTPError as exc:
        final = getattr(exc, "url", None) or url
        return int(exc.code), final, None
    except (URLError, TimeoutError, ValueError, OSError) as exc:
        return 0, url, exc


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


def check_links(regs, skip_network):
    failures = []
    warnings = []
    if skip_network:
        return failures, warnings
    for item in regs.get("items") or []:
        url = item.get("url")
        if not url or not str(url).startswith("http"):
            continue
        code, final, error = fetch_url_status(url)
        fail, warn = classify_link_result(item.get("id"), url, code, final, error)
        failures.extend(fail)
        warnings.extend(warn)
    return failures, warnings


def run_check(root=None, today=None, skip_network=False, state_doc=None):
    root = root or ROOT
    today = today or rules.utc_today()
    if state_doc is None:
        state_doc = load_json("build/standards_source_states.json", root=root)
    regs = load_json("data/regulations.json", root=root)
    failures, listed = check_pending_dates(state_doc, today)
    failures.extend(check_register_wording(state_doc, regs, today, root=root))
    link_fail, link_warn = check_links(regs, skip_network=skip_network)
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
