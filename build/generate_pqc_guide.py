#!/usr/bin/env python3
"""Write the PQC guide's facts into static HTML.

The guide used to fill counts, tier sentences, and NIST dates in the browser.
This script writes those values into marked elements and removes the need for
that fetch. A reader with no script sees the same facts as the data files.

  python3 build/generate_pqc_guide.py           # update the guide in place
  python3 build/generate_pqc_guide.py --check   # fail if the page disagrees

Each generated block carries data-pqc-field, naming the field it comes from.
"Last checked" is the reviewer input in
tools/threat-model/pqc-guide/review-date.json. It is not copied from the
timeline as_of. Where that input lives in the canonical data is a proposal
for the Data Architect (spec item 2). This file is the single input until
then. It is not a schema field.

priority_rules.P2 and priority_rules.P3 in data/pqc-touchpoints.json are not
edited here. The spec sends that data text to the Data Architect. The guide
uses the wording Bill adopted on Dec 15, with the year filled from
timeline.p1_secrecy_year. priority_rules.P1 is still read from the data.

The script does not classify touchpoints and does not change tier logic.
"""

import argparse
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GUIDE_PATH = os.path.join(ROOT, "tools", "threat-model", "pqc-guide", "index.html")
TOUCH_PATH = os.path.join(ROOT, "data", "pqc-touchpoints.json")
TIMELINE_PATH = os.path.join(ROOT, "data", "pqc-timeline.json")
REVIEW_PATH = os.path.join(ROOT, "tools", "threat-model", "pqc-guide", "review-date.json")

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
FULL_MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
]

# Approved guide wording (spec items 8, 9, 12, 16, 18, 19). The year and the
# counts are filled from the data. The P2 and P3 sentences are the guide text.
# The same sentences in priority_rules are a Data Architect change, not this one.
P2_TEMPLATE = (
    "It is not P1, and one of these is true: the algorithm, the years it must stay secret (or verifiable), "
    "or whether it can be replaced in place is not recorded in the example; or it cannot be replaced in place "
    "without a redesign; or the years it must stay secret (or verifiable) run past the end of {p1_secrecy_year}."
)
P3_TEMPLATE = (
    "It is not P1 or P2. The algorithm, the years it must stay secret (or verifiable) and whether it can be "
    "replaced in place are recorded in the example, it can be replaced in place, and those years do not last "
    "past the end of {p1_secrecy_year}."
)
TIER_ORDER_TEMPLATE = (
    "The lens tests each touchpoint in this order. The first test that applies sets the tier. "
    "The tests use the values recorded in the example, whether or not a source or an owner confirmed them. "
    "Confirmation only decides whether a tier is provisional. "
    "1. A signer or verifier that cannot be replaced in place is P1. "
    "2. A link or store that crosses the customer-provider boundary and whose years run past the end of {p1_secrecy_year} is P1. "
    "3. If the algorithm, the years it must stay secret (or verifiable), or whether it can be replaced in place is not recorded, it is P2. "
    "4. If it cannot be replaced in place without a redesign, it is P2. "
    "5. If those years do not last past the end of {p1_secrecy_year}, it is P3. "
    "6. If none of the above applies, its years run past the end of {p1_secrecy_year} and it is not P1, so it is P2."
)
LIFETIMES_TEMPLATE = (
    "The first question holds one number, and it can mean different things. "
    "Confidentiality lifetime: how long the data must stay secret. "
    "Retention period: how long a rule or policy says you must keep a record; it can differ from how long the data must stay secret. "
    "In {inferred_count} touchpoints I used a cited retention period as the years, which is my reading. "
    "Cryptographic protection lifetime: how long the algorithm and key keep the data safe; the tool does not record it. "
    "For a signer or verifier, the data uses the same field for how long it must stay verifiable. "
    "The data does not define this more precisely, and the example values are site assumptions."
)
PROVISIONAL_TEMPLATE = (
    "Provisional means at least one of the three facts that decide the tier (the years, the algorithm, and whether you can replace it in place) is not confirmed by a cited source or by the owner. "
    "A provisional tier is an assessment I computed from example values. It is not confirmed for any real system. "
    "In the {example_count} examples, {provisional_count} of {touchpoint_count} touchpoints are provisional. "
    "The count leaves out the gap rows, which have no tier."
)
THREE_DATES_TEMPLATE = (
    "Three dates appear here and they mean different things. "
    "'Last checked' is the day I last compared this guide with the tool and its data. "
    "'NIST dates as of' is the date of the NIST timeline data the tool loads. "
    "The secrecy reference date is the day the tool counts secrecy years from when it sets a tier. "
    "Today the last two are the same day, {timeline_as_of}, because a build check requires it. "
    "The first can be a different day."
)
STEP1_TEMPLATE = (
    "In the order-to-cash example it counts {all} touchpoints: {P1} are P1, {P2} are P2, {P3} are P3, and {gap} gap."
)
SIGNER_SENTENCE = (
    "For a signer or verifier, the data uses the same field for how long it must stay verifiable. "
    "The data does not define this more precisely, and the example values are site assumptions."
)


def load_json(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def esc(text):
    return (
        str(text)
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )


def fmt_date(value, precision=None):
    """Match the guide's former browser formatter and the tool's pqcFormatDate."""
    s = "" if value is None else str(value)
    if precision == "year":
        year = re.match(r"^(\d{4})", s)
        return year.group(1) if year else s
    full = re.match(r"^(\d{4})-(\d{2})-(\d{2})$", s)
    if full:
        return MONTHS[int(full.group(2)) - 1] + " " + str(int(full.group(3))) + ", " + full.group(1)
    month = re.match(r"^(\d{4})-(\d{2})$", s)
    if month:
        return MONTHS[int(month.group(2)) - 1] + " " + month.group(1)
    return s


def fmt_review(iso):
    year, month, day = iso.split("-")
    return FULL_MONTHS[int(month) - 1] + " " + str(int(day)) + ", " + year


def fill_year(template, year):
    return template.replace("{p1_secrecy_year}", str(year))


def entry_line(entry):
    scope = entry.get("scope") or entry.get("applies_to") or ""
    return entry["label"] + ", for " + scope + ": " + fmt_date(entry.get("date"), entry.get("date_precision"))


def entry_html(entry):
    line = esc(entry_line(entry))
    if entry.get("id") in ("deprecation", "disallowed") and entry.get("status") == "subject to change":
        return line + ' <span class="pg-badge">Subject to change</span>'
    return line


def std_dates(timeline, ids):
    by_id = {row["id"]: row for row in timeline.get("standards") or []}
    parts = []
    for sid in ids:
        row = by_id[sid]
        parts.append(row["name"] + " (" + fmt_date(row.get("date")) + ")")
    return ", ".join(parts)


def guide_counts(touch):
    systems = touch["systems"]
    o2c = systems["sys.o2c-agentic"]["touchpoints"]
    step = {"all": len(o2c), "P1": 0, "P2": 0, "P3": 0, "gap": 0}
    for row in o2c:
        priority = row.get("priority")
        if priority == "gap":
            step["gap"] += 1
        elif priority in ("P1", "P2", "P3"):
            step[priority] += 1
    touchpoint_count = 0
    provisional_count = 0
    inferred_count = 0
    for system in systems.values():
        for tp in system["touchpoints"]:
            if tp.get("kind") == "inventory":
                continue
            touchpoint_count += 1
            if tp.get("provisional") is True:
                provisional_count += 1
            basis = ((tp.get("facts_basis") or {}).get("secrecy_years") or {}).get("basis")
            if basis == "inferred_from_retention":
                inferred_count += 1
    return {
        "example_count": len(systems),
        "step": step,
        "touchpoint_count": touchpoint_count,
        "provisional_count": provisional_count,
        "inferred_count": inferred_count,
    }


def load_review(path):
    data = load_json(path)
    value = data.get("last_checked")
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        raise SystemExit("review last_checked must be YYYY-MM-DD in " + path)
    return value


def text_field(text, attrs=None):
    spec = {"html": esc(text), "text": text}
    if attrs:
        spec["attrs"] = attrs
    return spec


def html_field(inner_html, text):
    return {"html": inner_html, "text": text}


def build_fields(touch, timeline, last_checked):
    """Return data-pqc-field name -> {html, text, attrs?} for the guide."""
    counts = guide_counts(touch)
    year = timeline.get("p1_secrecy_year")
    if not isinstance(year, int):
        raise SystemExit("timeline p1_secrecy_year must be an integer")
    as_of = timeline.get("as_of")
    secrecy = (touch.get("tier_rules") or {}).get("secrecy_reference_date")
    if secrecy != as_of:
        raise SystemExit(
            "secrecy_reference_date " + str(secrecy) + " does not match timeline as_of " + str(as_of)
            + "; the guide's three-dates sentence says a build check requires them to match"
        )
    rules = touch.get("priority_rules") or {}
    p1 = rules.get("P1") or ""
    if "{p1_secrecy_year}" not in p1:
        raise SystemExit("priority_rules.P1 no longer contains {p1_secrecy_year}")
    as_of_text = fmt_date(as_of)
    entries = {row["id"]: row for row in timeline.get("entries") or []}
    for required in ("federal-key-establishment", "federal-signatures", "deprecation", "disallowed"):
        if required not in entries:
            raise SystemExit("timeline is missing " + required)
    notes = ((timeline.get("change_notice") or "") + " " + (timeline.get("scope_note") or "")).strip()
    step = counts["step"]
    fields = {
        "counts.example_count": text_field(str(counts["example_count"])),
        "review.last_checked": text_field(fmt_review(last_checked), {"datetime": last_checked}),
        "systems.sys.o2c-agentic.step1_count": text_field(STEP1_TEMPLATE.format(
            all=step["all"], P1=step["P1"], P2=step["P2"], P3=step["P3"], gap=step["gap"]
        )),
        "priority_rules.P1": text_field(fill_year(p1, year)),
        "guide.priority_rules.P2": text_field(fill_year(P2_TEMPLATE, year)),
        "guide.priority_rules.P3": text_field(fill_year(P3_TEMPLATE, year)),
        "guide.tier_order": text_field(fill_year(TIER_ORDER_TEMPLATE, year)),
        "guide.lifetimes": text_field(LIFETIMES_TEMPLATE.format(inferred_count=counts["inferred_count"])),
        "guide.provisional": text_field(PROVISIONAL_TEMPLATE.format(
            example_count=counts["example_count"],
            provisional_count=counts["provisional_count"],
            touchpoint_count=counts["touchpoint_count"],
        )),
        "guide.three_dates": text_field(THREE_DATES_TEMPLATE.format(timeline_as_of=as_of_text)),
        "timeline.entries.deprecation.date": text_field(fmt_date(entries["deprecation"].get("date"), entries["deprecation"].get("date_precision"))),
        "timeline.entries.disallowed.date": text_field(fmt_date(entries["disallowed"].get("date"), entries["disallowed"].get("date_precision"))),
        "timeline.standards.kem": text_field(std_dates(timeline, ["fips-203", "sp-800-227"])),
        "timeline.standards.sig": text_field(std_dates(timeline, ["fips-204", "fips-205"])),
        "timeline.dates_head": text_field(
            "NIST dates (as of " + as_of_text + ", from " + (timeline.get("source_line") or "") + ")"
        ),
        "timeline.notes": text_field(notes),
    }
    for eid in ("federal-key-establishment", "federal-signatures", "deprecation", "disallowed"):
        inner = entry_html(entries[eid])
        fields["timeline.entries." + eid] = html_field(inner, re.sub(r"<[^>]+>", "", inner))
    return fields


def parse_open_tag(html, i):
    """Return tag, raw open tag, end index, self_closing. i points at '<'."""
    if i >= len(html) or html[i] != "<" or html.startswith("</", i) or html.startswith("<!", i) or html.startswith("<?", i):
        return None
    j = i + 1
    while j < len(html) and (html[j].isalnum() or html[j] in "-:"):
        j += 1
    if j == i + 1:
        return None
    tag = html[i + 1:j]
    k = j
    quote = None
    while k < len(html):
        c = html[k]
        if quote:
            if c == quote:
                quote = None
            k += 1
            continue
        if c in ('"', "'"):
            quote = c
            k += 1
            continue
        if c == ">":
            raw = html[i:k + 1]
            self_closing = raw.rstrip(">").rstrip().endswith("/")
            return tag, raw, k + 1, self_closing
        k += 1
    raise SystemExit("unclosed tag starting at " + str(i))


def find_matching_close(html, pos, tag):
    depth = 1
    token = re.compile(r"<(/)?" + re.escape(tag) + r"(?=[\s>/])", re.IGNORECASE)
    i = pos
    while True:
        match = token.search(html, i)
        if not match:
            raise SystemExit("no closing </" + tag + "> tag")
        if match.group(1):
            depth -= 1
            end = html.find(">", match.start())
            if end < 0:
                raise SystemExit("unclosed tag")
            if depth == 0:
                return match.start(), end + 1
            i = end + 1
            continue
        parsed = parse_open_tag(html, match.start())
        if parsed is None:
            raise SystemExit("could not parse <" + tag + ">")
        _, _, end, self_closing = parsed
        if not self_closing:
            depth += 1
        i = end


def set_attr(open_tag, name, value):
    if '"' in value or "<" in value:
        raise SystemExit("refusing to write attribute " + name)
    pattern = re.compile(r"(\s" + re.escape(name) + r'=)"[^"]*"')
    if pattern.search(open_tag):
        return pattern.sub(lambda m: m.group(1) + '"' + value + '"', open_tag, count=1)
    if not open_tag.endswith(">"):
        raise SystemExit("open tag does not end with >")
    return open_tag[:-1] + " " + name + '="' + value + '">'


def extract_field(raw):
    match = re.search(r'\bdata-pqc-field="([^"]+)"', raw)
    return match.group(1) if match else None


def apply_fields(html, fields):
    """Replace marked elements. Unmarked bytes stay as they are."""
    pieces = []
    i = 0
    seen = []
    needle = 'data-pqc-field="'
    while True:
        rel = html.find(needle, i)
        if rel < 0:
            pieces.append(html[i:])
            break
        tag_start = html.rfind("<", i, rel)
        if tag_start < 0 or html.startswith("</", tag_start) or html.startswith("<!", tag_start):
            raise SystemExit("data-pqc-field is not on an open tag")
        parsed = parse_open_tag(html, tag_start)
        if parsed is None:
            raise SystemExit("could not parse the tag that carries data-pqc-field")
        tag, raw, open_end, self_closing = parsed
        if self_closing:
            raise SystemExit("data-pqc-field cannot be a self-closing tag")
        field = extract_field(raw)
        if field not in fields:
            raise SystemExit("unknown data-pqc-field " + str(field))
        close_start, close_end = find_matching_close(html, open_end, tag)
        spec = fields[field]
        new_open = raw
        for name, value in (spec.get("attrs") or {}).items():
            new_open = set_attr(new_open, name, value)
        pieces.append(html[i:tag_start])
        pieces.append(new_open)
        pieces.append(spec["html"])
        pieces.append(html[close_start:close_end])
        seen.append(field)
        i = close_end
    missing = [name for name in fields if name not in seen]
    if missing:
        raise SystemExit("guide is missing markers: " + ", ".join(missing))
    dupes = sorted({name for name in seen if seen.count(name) > 1})
    if dupes:
        raise SystemExit("duplicate markers: " + ", ".join(dupes))
    return "".join(pieces)


def differing_fields(html, fields):
    """Return field names whose current inner HTML is not the generated value."""
    differ = []
    needle = 'data-pqc-field="'
    i = 0
    while True:
        rel = html.find(needle, i)
        if rel < 0:
            break
        tag_start = html.rfind("<", 0, rel)
        parsed = parse_open_tag(html, tag_start)
        tag, raw, open_end, _ = parsed
        field = extract_field(raw)
        close_start, close_end = find_matching_close(html, open_end, tag)
        current = html[open_end:close_start]
        expected_open = raw
        for name, value in (fields[field].get("attrs") or {}).items():
            expected_open = set_attr(expected_open, name, value)
        if current != fields[field]["html"] or expected_open != raw:
            differ.append(field)
        i = close_end
    return differ


def fetch_leftovers(html):
    errors = []
    if "/data/pqc-touchpoints.json" in html or "/data/pqc-timeline.json" in html:
        errors.append("guide still names a PQC data URL; the page is generated instead of fetched")
    if re.search(r"\bfetch\s*\(", html):
        errors.append("guide still has a fetch() call")
    return errors


def main():
    parser = argparse.ArgumentParser(description="Generate the PQC guide's static facts.")
    parser.add_argument("--check", action="store_true", help="fail if the guide disagrees with the data; write nothing")
    parser.add_argument("--emit-fields", action="store_true", help="print the generated field values as JSON")
    parser.add_argument("--guide", default=GUIDE_PATH)
    parser.add_argument("--touch", default=TOUCH_PATH)
    parser.add_argument("--timeline", default=TIMELINE_PATH)
    parser.add_argument("--review", default=REVIEW_PATH)
    args = parser.parse_args()

    touch = load_json(args.touch)
    timeline = load_json(args.timeline)
    last_checked = load_review(args.review)
    fields = build_fields(touch, timeline, last_checked)
    if args.emit_fields:
        payload = {name: spec["text"] for name, spec in fields.items()}
        json.dump(payload, sys.stdout, indent=2, sort_keys=True)
        sys.stdout.write("\n")
        return 0

    with open(args.guide, encoding="utf-8") as fh:
        html = fh.read()
    errors = fetch_leftovers(html)
    rendered = apply_fields(html, fields)
    if args.check:
        if rendered != html:
            errors.append("generated guide differs; run python3 build/generate_pqc_guide.py")
            for name in differing_fields(html, fields):
                errors.append("field " + name)
        if errors:
            print("FAILED")
            for err in errors:
                print(" -", err)
            return 1
        print("ok")
        return 0

    if errors:
        print("FAILED")
        for err in errors:
            print(" -", err)
        return 1
    if rendered != html:
        with open(args.guide, "w", encoding="utf-8") as fh:
            fh.write(rendered)
        print("Wrote", args.guide)
    else:
        print("ok, guide already matches")
    return 0


if __name__ == "__main__":
    sys.exit(main())
