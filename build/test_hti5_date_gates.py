#!/usr/bin/env python3
"""HTI-5 Instructions 7, 10, and 12 date-driven labels (S86).

Checks the source record, the served manifest copy, the README static
fallback, visitor labels before and after the effective date with an
injected clock, and that removing the date comparison changes the after-date
label (mutation).
"""
from __future__ import annotations

import inspect
import json
import os
import re
import sys
from datetime import date, datetime
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import generate_standards as gen  # noqa: E402
import standards_rules as rules  # noqa: E402

ROOT = os.path.dirname(HERE)
ALLOWED_S86_TESTS = {
    "s86_label_renders_as_text",
    "s86_bad_manifest_still_renders_list",
}
failed = 0


def check(name, cond, detail=""):
    global failed
    if cond:
        print("PASS", name)
        return
    failed += 1
    extra = f" {detail}" if detail else ""
    print("FAIL", name + extra)


def load_json(rel):
    path = os.path.join(ROOT, rel)
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def source_privacy_errors(source, label):
    errors = []
    storage = re.compile(
        r"\b(?:localStorage|sessionStorage|indexedDB|webkitIndexedDB)\b"
        r"|\bdocument\s*\.\s*cookie\b",
        re.I,
    )
    if storage.search(source):
        errors.append(label + ": browser storage API found")

    fetch_calls = list(re.finditer(r"\bfetch\s*\(", source))
    for match in fetch_calls:
        first_arg = re.match(r"\s*(['\"`])([^'\"`]*)\1", source[match.end():])
        if not first_arg:
            errors.append(label + ": fetch destination is not a literal")
            continue
        destination = first_arg.group(2)
        parsed = urlsplit(destination)
        same_origin_path = (
            bool(destination)
            and not destination.startswith(("//", "/\\"))
            and (destination.startswith("/") or not parsed.scheme)
        )
        same_origin_absolute = (
            parsed.scheme.lower() == "https"
            and parsed.hostname == "aisharedresponsibility.com"
            and parsed.username is None
            and parsed.password is None
        )
        if not (same_origin_path or same_origin_absolute):
            errors.append(label + ": fetch is not same-origin")

    for token in ("XMLHttpRequest", "WebSocket", "EventSource", "sendBeacon"):
        if re.search(r"\b" + token + r"\b", source):
            errors.append(label + ": unverified network API " + token)
    return errors


def s86_no_storage_or_network(helper_source, page_source):
    errors = []
    errors.extend(source_privacy_errors(helper_source, "hti5-date-gates.js"))
    match = re.search(
        r"<script\b[^>]*\btype\s*=\s*(['\"])module\1[^>]*>(.*?)</script\s*>",
        page_source,
        re.I | re.S,
    )
    if not match:
        errors.append("regulations page module script is missing")
    else:
        errors.extend(source_privacy_errors(match.group(2), "regulations page script"))
    return errors


def main():
    if os.environ.get("S86_TEST", "") not in ("", *ALLOWED_S86_TESTS):
        print(
            "FAIL unknown S86_TEST value: "
            + os.environ.get("S86_TEST", ""),
            file=sys.stderr,
        )
        return 1

    record = rules.hti5_delayed_record()
    check("source delayed record exists", record is not None)
    check(
        "source effective_date is the delayed date constant",
        record and record.get("effective_date") == rules.HTI5_DELAYED_DATE,
    )
    check(
        "source calendar_timezone is America/Los_Angeles",
        record and record.get("calendar_timezone") == rules.HTI5_VISITOR_TIMEZONE,
    )
    check(
        "source scheduled label names Instructions 7, 10, and 12",
        record and "Scheduled" in record.get("state_label", "")
        and "Instructions 7, 10, and 12" in record["state_label"],
    )
    check(
        "source in-effect label names Removed and Instructions 7, 10, and 12",
        record and record.get("in_effect_label", "").startswith("Removed")
        and "Instructions 7, 10, and 12" in record.get("in_effect_label", ""),
    )
    check(
        "source static_fallback stays true on both sides of the date",
        record
        and record.get("static_fallback")
        == "HTI-5 Instructions 7, 10, and 12 have an effective date of January 1, 2027 (91 FR 67916).",
    )

    before = datetime(2026, 12, 31, 23, 0, tzinfo=ZoneInfo("America/Los_Angeles"))
    on_date = datetime(2027, 1, 1, 0, 0, tzinfo=ZoneInfo("America/Los_Angeles"))
    after = datetime(2027, 1, 1, 8, 0, tzinfo=ZoneInfo("America/Los_Angeles"))
    utc_still_pacific_dec31 = datetime(2027, 1, 1, 7, 0, tzinfo=ZoneInfo("UTC"))

    check(
        "label before the Pacific date is scheduled",
        rules.hti5_delayed_label(record, before) == record["state_label"],
        rules.hti5_delayed_label(record, before),
    )
    check(
        "label on the Pacific date is removed",
        rules.hti5_delayed_label(record, on_date) == record["in_effect_label"],
        rules.hti5_delayed_label(record, on_date),
    )
    check(
        "label after the Pacific date is removed",
        rules.hti5_delayed_label(record, after) == record["in_effect_label"],
    )
    check(
        "UTC January 1 morning that is still December 31 Pacific stays scheduled",
        rules.hti5_delayed_label(record, utc_still_pacific_dec31)
        == record["state_label"],
        rules.hti5_delayed_label(record, utc_still_pacific_dec31),
    )
    check(
        "plain calendar date 2026-12-31 is scheduled",
        rules.hti5_delayed_label(record, date(2026, 12, 31)) == record["state_label"],
    )
    check(
        "plain calendar date 2027-01-01 is removed",
        rules.hti5_delayed_label(record, date(2027, 1, 1)) == record["in_effect_label"],
    )

    missing_tz = dict(record)
    missing_tz.pop("calendar_timezone", None)
    invalid_tz = dict(record)
    invalid_tz["calendar_timezone"] = "Not/AZone"
    check(
        "live delayed timezone is accepted",
        rules.hti5_delayed_timezone_errors(record) == [],
    )
    check(
        "missing calendar_timezone is rejected",
        "HTI5_DELAYED_TIMEZONE_MISSING"
        in rules.hti5_delayed_timezone_errors(missing_tz),
        rules.hti5_delayed_timezone_errors(missing_tz),
    )
    check(
        "invalid calendar_timezone Not/AZone is rejected",
        any(
            "HTI5_DELAYED_TIMEZONE_INVALID" in err
            for err in rules.hti5_delayed_timezone_errors(invalid_tz)
        ),
        rules.hti5_delayed_timezone_errors(invalid_tz),
    )
    vis_src = inspect.getsource(rules.visitor_calendar_date)
    check(
        "visitor_calendar_date does not silently default the timezone",
        "time_zone or HTI5_VISITOR_TIMEZONE" not in vis_src,
    )
    tz_fn_src = inspect.getsource(rules.hti5_delayed_timezone_errors)
    check(
        "timezone validator checks a missing calendar_timezone",
        'if tz in (None, ""):' in tz_fn_src,
    )
    mutated_tz_src = tz_fn_src.replace('if tz in (None, ""):', "if False:", 1)
    mutated_tz_src = mutated_tz_src.replace("ZoneInfo(str(tz))", 'ZoneInfo("UTC")', 1)
    check("timezone validator mutation rewrites the checks", mutated_tz_src != tz_fn_src)
    tz_ns = {"ZoneInfo": ZoneInfo, "Exception": Exception}
    exec(mutated_tz_src, tz_ns)
    check(
        "timezone validator mutation accepts a missing timezone",
        tz_ns["hti5_delayed_timezone_errors"](missing_tz) == [],
    )
    check(
        "timezone validator mutation accepts Not/AZone",
        tz_ns["hti5_delayed_timezone_errors"](invalid_tz) == [],
    )
    raised_missing = False
    try:
        rules.hti5_delayed_label(missing_tz, date(2026, 12, 31))
    except ValueError:
        raised_missing = True
    check(
        "hti5_delayed_label raises when calendar_timezone is missing",
        raised_missing,
    )
    raised_invalid = False
    try:
        rules.hti5_delayed_label(invalid_tz, date(2026, 12, 31))
    except ValueError:
        raised_invalid = True
    check(
        "hti5_delayed_label raises when calendar_timezone is Not/AZone",
        raised_invalid,
    )

    src = inspect.getsource(rules.hti5_delayed_label)
    check("date-driven switch is present in hti5_delayed_label", "if visitor < effective:" in src)

    mutated_src = src.replace("if visitor < effective:", "if True:", 1)
    check("mutation rewrites the comparison", mutated_src != src)
    ns = {
        "visitor_calendar_date": rules.visitor_calendar_date,
        "parse_date": rules.parse_date,
        "ValueError": ValueError,
    }
    exec(mutated_src, ns)
    mutated_after = ns["hti5_delayed_label"](record, date(2027, 1, 1))
    check(
        "mutation keeps the scheduled label after the date",
        mutated_after == record["state_label"],
        mutated_after,
    )
    check(
        "unmutated after-date label is not the scheduled label",
        rules.hti5_delayed_label(record, date(2027, 1, 1)) != record["state_label"],
    )

    readme = gen.render_dataset_readme()
    check(
        "generated README uses the data static_fallback",
        record["static_fallback"] in readme,
    )
    check(
        "generated README does not say removals are not effective before the date",
        "Those removals are not effective before January 1, 2027." not in readme,
    )

    manifest = load_json("data/standards/manifest.json")
    served = None
    for item in manifest.get("hti5_effective_dates") or []:
        if item.get("instructions") == rules.HTI5_DELAYED_INSTRUCTIONS:
            served = item
            break
    check("served manifest copies the delayed record", served is not None)
    if served and record:
        for key in (
            "effective_date",
            "state_label",
            "in_effect_label",
            "static_fallback",
            "calendar_timezone",
            "provisions",
        ):
            check(
                f"served {key} matches source",
                served.get(key) == record.get(key),
            )

    page = open(
        os.path.join(ROOT, "regulations", "index.html"), encoding="utf-8"
    ).read()
    check(
        "regulations page loads the date-gate script",
        'src="/shared/hti5-date-gates.js"' in page,
    )
    check(
        "regulations page does not hard-code the delayed date in its script",
        "2027-01-01" not in page.split("<script type=\"module\">", 1)[-1],
    )
    check(
        "regulations page does not build the delayed label as an HTML string",
        "function delayedLabelHtml" not in page,
    )
    check(
        "regulations page creates the delayed label with createElement",
        'document.createElement("p")' in page,
    )
    check(
        "regulations page sets delayed label textContent",
        "p.textContent = text" in page,
    )
    check(
        "regulations page wraps delayed label calculation in try/catch",
        "function delayedLabelText" in page and "catch" in page,
    )
    js = open(
        os.path.join(ROOT, "shared", "hti5-date-gates.js"), encoding="utf-8"
    ).read()
    check("page helper does not hard-code 2027-01-01", "2027-01-01" not in js)
    check("page helper compares visitor to effective_date", "visitor < effective" in js)
    check(
        "page helper rejects a missing calendar_timezone",
        "hti5 delayed calendar_timezone is missing" in js,
    )
    vs = open(
        os.path.join(ROOT, "build", "validate_standards.py"), encoding="utf-8"
    ).read()
    check(
        "build validator calls hti5_delayed_timezone_errors",
        "hti5_delayed_timezone_errors" in vs,
    )
    page_script = open(
        os.path.join(ROOT, "regulations", "index.html"), encoding="utf-8"
    ).read()
    privacy_errors = s86_no_storage_or_network(js, page_script)
    check(
        "S86 helper and regulations scripts use no storage or off-site network",
        privacy_errors == [],
        privacy_errors,
    )
    for api in (
        'localStorage.setItem("last", text);',
        'sessionStorage.setItem("last", text);',
        'document.cookie = "last=" + text;',
        'indexedDB.open("fixture");',
    ):
        errors = s86_no_storage_or_network(js + "\n" + api, page_script)
        check(
            "S86 storage mutation is rejected for " + api.split(".", 1)[0],
            any("browser storage API found" in item for item in errors),
            errors,
        )
    for network_call in (
        'fetch("https://example.invalid/hti5");',
        'fetch(destination);',
        'new XMLHttpRequest();',
        'new WebSocket("wss://example.invalid");',
        'navigator.sendBeacon("https://example.invalid", "x");',
    ):
        errors = s86_no_storage_or_network(js + "\n" + network_call, page_script)
        check(
            "S86 network mutation is rejected",
            any(
                "fetch is not same-origin" in item
                or "fetch destination is not a literal" in item
                or "unverified network API" in item
                for item in errors
            ),
            errors,
        )
    check(
        "S86 same-origin fetch remains allowed",
        s86_no_storage_or_network(
            js + '\nfetch("/data/standards/manifest.json");', page_script
        ) == [],
    )
    read_failure = s86_no_storage_or_network(
        js, "<!doctype html><p>module unavailable</p>"
    )
    check(
        "S86 missing page module is rejected",
        any("module script is missing" in item for item in read_failure),
        read_failure,
    )

    print("failed" if failed else "ok", failed)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
