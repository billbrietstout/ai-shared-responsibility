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
from datetime import date, timedelta
from urllib.error import HTTPError, URLError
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


def finding(code, detail, source_id=None):
    rec = {
        "code": code,
        "detail": detail,
        "owner": rules.FRESHNESS_OWNER,
        "status": "open",
    }
    if source_id:
        rec["source_id"] = source_id
    return rec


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
    findings = []
    if skip_network:
        return findings
    for item in regs.get("items") or []:
        url = item.get("url")
        if not url or not str(url).startswith("http"):
            continue
        try:
            req = Request(url, method="HEAD")
            with urlopen(req, timeout=15) as resp:
                code = getattr(resp, "status", None) or resp.getcode()
                final = resp.geturl()
                if code and 300 <= int(code) < 400:
                    findings.append(
                        finding(
                            "SOURCE_LINK_REDIRECTED",
                            f"{item.get('id')} redirected from {url} to {final}",
                            item.get("id"),
                        )
                    )
                elif final.rstrip("/") != url.rstrip("/"):
                    findings.append(
                        finding(
                            "SOURCE_LINK_REDIRECTED",
                            f"{item.get('id')} redirected from {url} to {final}",
                            item.get("id"),
                        )
                    )
        except HTTPError as exc:
            findings.append(
                finding(
                    "SOURCE_LINK_BROKEN",
                    f"{item.get('id')} HTTP {exc.code} for {url}",
                    item.get("id"),
                )
            )
        except (URLError, TimeoutError, ValueError) as exc:
            findings.append(
                finding(
                    "SOURCE_LINK_BROKEN",
                    f"{item.get('id')} failed to fetch {url}: {exc}",
                    item.get("id"),
                )
            )
    return findings


def run_check(root=None, today=None, skip_network=False, state_doc=None):
    root = root or ROOT
    today = today or date.today()
    if state_doc is None:
        state_doc = load_json("build/standards_source_states.json", root=root)
    regs = load_json("data/regulations.json", root=root)
    failures, listed = check_pending_dates(state_doc, today)
    failures.extend(check_register_wording(state_doc, regs, today, root=root))
    failures.extend(check_links(regs, skip_network=skip_network))
    report = {
        "run_date": today.isoformat(),
        "state_as_of": state_doc.get("state_as_of"),
        "owner": rules.FRESHNESS_OWNER,
        "skip_network": skip_network,
        "passed": len(failures) == 0,
        "failures": failures,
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
    args = parser.parse_args(argv)
    today = rules.parse_date(args.as_of) if args.as_of else date.today()
    state_doc = None
    if args.state_table:
        with open(args.state_table, encoding="utf-8") as handle:
            state_doc = json.load(handle)
    report = run_check(root=args.root, today=today, skip_network=args.skip_network, state_doc=state_doc)
    path = write_report(report, root=args.root)
    print(json.dumps({
        "passed": report["passed"],
        "failure_count": len(report["failures"]),
        "listed_count": len(report["listed"]),
        "report": os.path.relpath(path, args.root),
        "run_date": report["run_date"],
        "hti5_removal_date": report["hti5_removal_date"],
    }, indent=2))
    if report["failures"]:
        for item in report["failures"]:
            print(f"FAIL {item['code']}: {item['detail']}")
        return 1
    print("ok")
    return 0


if __name__ == "__main__":
    sys.exit(main())
