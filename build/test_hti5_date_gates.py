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
import sys
from datetime import date, datetime
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import generate_standards as gen  # noqa: E402
import standards_rules as rules  # noqa: E402

ROOT = os.path.dirname(HERE)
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


def main():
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
        == "HTI-5 Instructions 7, 10, and 12 are scheduled, effective January 1, 2027.",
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
    js = open(
        os.path.join(ROOT, "shared", "hti5-date-gates.js"), encoding="utf-8"
    ).read()
    check("page helper does not hard-code 2027-01-01", "2027-01-01" not in js)
    check("page helper compares visitor to effective_date", "visitor < effective" in js)

    print("failed" if failed else "ok", failed)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
