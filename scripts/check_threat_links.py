#!/usr/bin/env python3
"""Check source.url for link and link-labelled threat records.

A hop is one request. One redirect is two hops, which is the normal
OWASP AI Exchange permalink. A second redirect exceeds that limit and fails.
403 and 429 warn. They do not fail the run. The NSA press release is a
documented exception in scripts/threat-link-check.config.json: its 403
warns and never fails the build.

The PDF uses source.url as stored. This script does not build a URL.

Usage:
    python3 scripts/check_threat_links.py --write data/threat-link-status.json
    python3 scripts/check_threat_links.py --issue-for-unexpected data/threat-link-status.json
"""

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONFIG_PATH = ROOT / "scripts" / "threat-link-check.config.json"
THREATS_PATH = ROOT / "data" / "threats.json"
DEFAULT_STATUS = ROOT / "data" / "threat-link-status.json"

REDIRECTS = {301, 302, 303, 307, 308}


def load_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def host_of(url):
    return (urllib.parse.urlsplit(url).hostname or "").lower()


def host_allowed(url, allow_hosts):
    host = host_of(url)
    if not host:
        return False
    if host == "aisharedresponsibility.com" or host.endswith(".aisharedresponsibility.com"):
        return False
    for allowed in allow_hosts:
        if host == allowed or host.endswith("." + allowed):
            return True
    return False


def documented_exception(url, status, config):
    for item in config.get("documented_exceptions") or []:
        if item.get("url") == url and status in (item.get("statuses") or []):
            return item
    return None


def result(url, outcome, status, final_url, hops, detail, reason_code):
    return {
        "url": url,
        "outcome": outcome,
        "status": status,
        "final_url": final_url,
        "hops": hops,
        "detail": detail,
        "reason_code": reason_code,
    }


def check_once(url, prefix, transport, config):
    allow_hosts = config["allow_hosts"]
    max_requests = int(config.get("max_requests") or 2)
    if not isinstance(url, str) or not url.startswith("https://"):
        return result(url, "fail", 0, url, 0, "Link URL must be https.", "bad_scheme")
    if not host_allowed(url, allow_hosts):
        return result(url, "fail", 0, url, 0, "Link host is not on the allowlist.", "bad_host")
    if not isinstance(prefix, str) or not prefix:
        return result(url, "fail", 0, url, 0, "Expected final prefix is missing.", "missing_prefix")

    current = url
    seen = set()
    hops = []
    for _ in range(max_requests):
        if current in seen:
            return result(url, "fail", 0, current, len(hops), "Redirect chain loops.", "redirect_loop")
        seen.add(current)
        if not current.startswith("https://") or not host_allowed(current, allow_hosts):
            return result(url, "fail", 0, current, len(hops), "Redirect left the allowlist.", "bad_host")
        resp = transport(current)
        status = int(resp.get("status") or 0)
        hops.append(current)
        if resp.get("error"):
            return result(url, "fail", status, current, len(hops), resp["error"], "transport")
        if status in REDIRECTS:
            location = resp.get("location")
            if not location:
                return result(url, "fail", status, current, len(hops), "Redirect has no location.", "redirect_loop")
            current = urllib.parse.urljoin(current, location)
            continue
        exc = documented_exception(url, status, config)
        if exc:
            return result(url, "warn", status, current, len(hops), exc["reason"], "documented_exception")
        if status in (config.get("warn_statuses") or []):
            return result(
                url, "warn", status, current, len(hops),
                f"HTTP {status}. A client block is not proof of a dead link.",
                "http_warn",
            )
        if status != 200:
            return result(url, "fail", status, current, len(hops), f"HTTP {status} after checking the link.", "http_status")
        if not current.startswith(prefix):
            return result(
                url, "fail", status, current, len(hops),
                "Final URL is outside the expected prefix.",
                "prefix",
            )
        return result(url, "pass", status, current, len(hops), "OK", "ok")

    return result(
        url, "fail", 0, current, len(hops),
        f"Redirect chain exceeds {max_requests} hops.",
        "too_many_hops",
    )


def check_with_tries(url, prefix, transport, config):
    tries = int(config.get("tries") or 2)
    last = None
    for _ in range(tries):
        last = check_once(url, prefix, transport, config)
        if last["outcome"] in ("pass", "warn"):
            return last
        if last["reason_code"] not in ("http_status", "transport"):
            return last
    return last


def build_report(threats, transport, config, checked_at):
    groups = []
    by_url = {}
    skipped = 0
    for record in threats:
        source = record.get("source") if isinstance(record.get("source"), dict) else {}
        mode = source.get("link_mode")
        # site-entry-labelled anchors are on this site. A server cannot
        # verify a fragment, so this check skips them with the unlinked rows.
        if mode not in ("link", "link-labelled"):
            skipped += 1
            continue
        url = source.get("url")
        if url not in by_url:
            by_url[url] = {
                "url": url,
                "ids": [],
                "link_mode": mode,
                "prefix": source.get("expected_final_prefix"),
            }
            groups.append(by_url[url])
        by_url[url]["ids"].append(record["id"])

    rows = []
    for group in groups:
        row = check_with_tries(group["url"], group["prefix"], transport, config)
        row["ids"] = group["ids"]
        row["link_mode"] = group["link_mode"]
        row["expected_final_prefix"] = group["prefix"]
        rows.append(row)

    warnings = [row for row in rows if row["outcome"] == "warn"]
    failures = [row for row in rows if row["outcome"] == "fail"]
    if failures:
        overall = "fail"
    elif warnings:
        overall = "warn"
    else:
        overall = "pass"
    return {
        "generated": True,
        "description": "Generated by scripts/check_threat_links.py. Do not hand-edit.",
        "checked_at": checked_at,
        "result": overall,
        "summary": {
            "checked_urls": len(rows),
            "pass": sum(1 for row in rows if row["outcome"] == "pass"),
            "warn": len(warnings),
            "fail": len(failures),
            "skipped_unlinked": skipped,
        },
        "documented_exceptions": config.get("documented_exceptions") or [],
        "warnings": [
            {"url": row["url"], "status": row["status"], "detail": row["detail"], "ids": row["ids"]}
            for row in warnings
        ],
        "failures": [
            {"url": row["url"], "status": row["status"], "detail": row["detail"], "ids": row["ids"]}
            for row in failures
        ],
        "urls": rows,
    }


def exit_code(report):
    return 1 if report["result"] == "fail" else 0


def urllib_transport(timeout, user_agent):
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            return None

    opener = urllib.request.build_opener(NoRedirect)

    def transport(url):
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": user_agent,
                "Accept": "text/html,application/xhtml+xml",
            },
            method="GET",
        )
        try:
            with opener.open(req, timeout=timeout) as resp:
                return {"status": resp.status, "location": resp.headers.get("Location")}
        except urllib.error.HTTPError as exc:
            location = exc.headers.get("Location") if exc.headers else None
            return {"status": exc.code, "location": location}
        except Exception as exc:
            return {"status": 0, "error": str(exc)}

    return transport


def annotate(report):
    if os.environ.get("GITHUB_ACTIONS") != "true":
        return
    for row in report["warnings"]:
        print(f"::warning::{row['detail']} ({row['url']})")
    for row in report["failures"]:
        print(f"::error::{row['detail']} ({row['url']})")


def unexpected_warnings(report, config):
    documented = {item.get("url") for item in (config.get("documented_exceptions") or [])}
    return [row for row in report.get("warnings") or [] if row.get("url") not in documented]


def open_issue_for_unexpected(report, config):
    rows = unexpected_warnings(report, config)
    if not rows:
        print("No unexpected link warnings.")
        return 0
    title = "Threat source link needs a browser check"
    lines = [
        "The weekly threat link check got a 403 or 429 that is not the documented NSA exception.",
        "A person should open each address in a browser. A 403 is not proof of a dead link.",
        "",
    ]
    for row in rows:
        lines.append(f"- {row.get('status')} {row.get('url')}")
        lines.append(f"  {row.get('detail')}")
    body = "\n".join(lines) + "\n"
    try:
        import subprocess
        listed = subprocess.run(
            ["gh", "issue", "list", "--state", "open", "--search", title, "--json", "title,number"],
            check=False,
            capture_output=True,
            text=True,
        )
        if listed.returncode == 0:
            existing = json.loads(listed.stdout or "[]")
            if any(item.get("title") == title for item in existing):
                print("An open issue already asks for a browser check.")
                return 0
        created = subprocess.run(
            ["gh", "issue", "create", "--title", title, "--body", body],
            check=False,
            capture_output=True,
            text=True,
        )
        if created.returncode != 0:
            print(created.stderr or created.stdout, file=sys.stderr)
            print("Could not open an issue. The link check result is unchanged.")
            return 0
        print(created.stdout.strip())
    except Exception as exc:
        print(f"Could not open an issue: {exc}", file=sys.stderr)
    return 0


def write_report(path, report):
    Path(path).write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main(argv):
    config = load_json(CONFIG_PATH)
    if len(argv) >= 3 and argv[1] == "--issue-for-unexpected":
        report = load_json(argv[2])
        return open_issue_for_unexpected(report, config)

    write_path = DEFAULT_STATUS
    if len(argv) >= 3 and argv[1] == "--write":
        write_path = Path(argv[2])
    threats = load_json(THREATS_PATH)["threats"]
    transport = urllib_transport(
        float(config.get("timeout_seconds") or 25),
        config["user_agent"],
    )
    checked_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    report = build_report(threats, transport, config, checked_at)
    write_report(write_path, report)
    annotate(report)
    summary = report["summary"]
    print(
        f"{report['result']}: {summary['pass']} pass, {summary['warn']} warn, "
        f"{summary['fail']} fail, {summary['skipped_unlinked']} unlinked skipped"
    )
    print(f"Wrote {write_path}")
    return exit_code(report)


if __name__ == "__main__":
    sys.exit(main(sys.argv))
