#!/usr/bin/env python3
"""Unit tests for the threat link checker. No network."""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import check_threat_links as checker

CONFIG = json.loads((ROOT / "scripts" / "threat-link-check.config.json").read_text(encoding="utf-8"))
NSA = CONFIG["documented_exceptions"][0]["url"]
PREFIX = "https://owaspai.org/docs/2_threats_through_use/"
PERMALINK = "https://owaspai.org/go/directpromptinjection/"
FINAL = PREFIX + "#221-direct-prompt-injection"

failed = 0


def check(name, cond, detail=""):
    global failed
    if cond:
        print("PASS " + name)
    else:
        failed += 1
        print("FAIL " + name + ((" " + detail) if detail else ""))


def scripted(table):
    calls = []

    def transport(url):
        calls.append(url)
        seq = table.get(url) or [{"status": 404}]
        item = seq[min(calls.count(url) - 1, len(seq) - 1)]
        return dict(item)

    return transport, calls


def once(url, prefix, table):
    transport, calls = scripted(table)
    row = checker.check_with_tries(url, prefix, transport, CONFIG)
    return row, calls


def main():
    row, calls = once(PERMALINK, PREFIX, {
        PERMALINK: [{"status": 302, "location": FINAL}],
        FINAL: [{"status": 200}],
    })
    check("one redirect to the pinned prefix passes", row["outcome"] == "pass" and row["hops"] == 2 and row["final_url"] == FINAL)
    check("the checker requests the stored URL", calls[0] == PERMALINK)

    row, _calls = once(PERMALINK, PREFIX, {
        PERMALINK: [{"status": 302, "location": "https://owaspai.org/go/elsewhere/"}],
        "https://owaspai.org/go/elsewhere/": [{"status": 302, "location": FINAL}],
    })
    check("a second redirect fails", row["outcome"] == "fail" and row["reason_code"] == "too_many_hops")

    row, _calls = once(PERMALINK, PREFIX, {
        PERMALINK: [{"status": 200}],
    })
    check("a 200 outside the prefix fails", row["outcome"] == "fail" and row["reason_code"] == "prefix")

    row, calls = once("https://evil.example/phish", PREFIX, {})
    check("a host off the allowlist fails without a request", row["reason_code"] == "bad_host" and calls == [])

    row, calls = once(PERMALINK, PREFIX, {
        PERMALINK: [{"status": 302, "location": "https://evil.example/landed"}],
    })
    check("a redirect off the allowlist fails", row["reason_code"] == "bad_host" and "https://evil.example/landed" not in calls)

    row, _calls = once("https://genai.owasp.org/resource/page/", "https://genai.owasp.org/resource/page/", {
        "https://genai.owasp.org/resource/page/": [{"status": 403}],
    })
    check("403 warns and does not fail", row["outcome"] == "warn" and row["reason_code"] == "http_warn")

    row, _calls = once("https://nist.gov/pqc/example", "https://nist.gov/pqc/example", {
        "https://nist.gov/pqc/example": [{"status": 429}],
    })
    check("429 warns and does not fail", row["outcome"] == "warn")

    row, _calls = once(NSA, NSA, {NSA: [{"status": 403}]})
    check(
        "NSA 403 is the documented exception and does not fail",
        row["outcome"] == "warn" and row["reason_code"] == "documented_exception" and "Never fail" in row["detail"],
    )

    row, _calls = once(PERMALINK, PREFIX, {PERMALINK: [{"status": 500}, {"status": 500}]})
    check("a status that stays bad fails on the second try", row["outcome"] == "fail" and row["status"] == 500)

    row, _calls = once(PERMALINK, PREFIX, {PERMALINK: [{"status": 500}, {"status": 302, "location": FINAL}], FINAL: [{"status": 200}]})
    check("a later try can pass", row["outcome"] == "pass")

    row, _calls = once(PERMALINK, PREFIX, {PERMALINK: [{"status": 404}]})
    check("a broken URL fails the check", row["outcome"] == "fail" and row["status"] == 404)

    transport, calls = scripted({
        PERMALINK: [{"status": 302, "location": FINAL}],
        FINAL: [{"status": 200}],
        NSA: [{"status": 403}],
    })
    threats = [
        {"id": "directpromptinjection", "source": {"link_mode": "link", "url": PERMALINK, "expected_final_prefix": PREFIX}},
        {"id": "dsgai02", "source": {"link_mode": "link", "url": PERMALINK, "expected_final_prefix": PREFIX}},
        {"id": "harvestnowdecryptlater", "source": {"link_mode": "link-labelled", "url": NSA, "expected_final_prefix": NSA}},
        {"id": "overreliance", "source": {"link_mode": "unlinked-labelled", "url": None}},
        {
            "id": "missingoversight",
            "source": {"link_mode": "site-entry-labelled", "url": None},
            "site_entry": {
                "path": "/framework/attack-inventory/#missingoversight",
                "kind": "attack-inventory-anchor",
            },
        },
    ]
    report = checker.build_report(threats, transport, CONFIG, "2026-12-15T00:00:00Z")
    check("shared URLs are checked once", calls.count(PERMALINK) == 1)
    check("unlinked and site-entry rows are not requested", report["summary"]["skipped_unlinked"] == 2)
    check(
        "a site anchor is not fetched",
        all("aisharedresponsibility.com" not in call for call in calls),
    )
    check("warnings do not fail the report", report["result"] == "warn" and checker.exit_code(report) == 0)
    check("a failure exits nonzero", checker.exit_code({"result": "fail"}) == 1)

    broken = checker.build_report(
        [{"id": "gone", "source": {"link_mode": "link", "url": PERMALINK, "expected_final_prefix": PREFIX}}],
        scripted({PERMALINK: [{"status": 404}]})[0],
        CONFIG,
        "2026-12-15T00:00:00Z",
    )
    check("a deliberately broken URL fails the build result", broken["result"] == "fail" and checker.exit_code(broken) == 1)

    nsa_only = checker.build_report(
        [{"id": "harvestnowdecryptlater", "source": {"link_mode": "link-labelled", "url": NSA, "expected_final_prefix": NSA}}],
        scripted({NSA: [{"status": 403}]})[0],
        CONFIG,
        "2026-12-15T00:00:00Z",
    )
    check(
        "the documented NSA warning is not an unexpected warning",
        checker.unexpected_warnings(nsa_only, CONFIG) == [],
    )
    other = checker.build_report(
        [{"id": "page", "source": {"link_mode": "link", "url": "https://nist.gov/pqc/example", "expected_final_prefix": "https://nist.gov/pqc/example"}}],
        scripted({"https://nist.gov/pqc/example": [{"status": 403}]})[0],
        CONFIG,
        "2026-12-15T00:00:00Z",
    )
    check("a new 403 is an unexpected warning", len(checker.unexpected_warnings(other, CONFIG)) == 1)

    print("FAIL " + str(failed) if failed else "All tests passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
