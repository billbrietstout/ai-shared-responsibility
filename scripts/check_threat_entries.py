#!/usr/bin/env python3
"""Check the static threat-id entries on the Attack Inventory page.

The PDF half of this check is scripts/check_redteam_pdf.py, which
scripts/test_redteam_pdf_links.js runs against a built PDF.
"""

import html
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "build"))
from generate_threat_entries import threat_ids_intro, threat_provenance_counts  # noqa: E402

THREATS_PATH = ROOT / "data" / "threats.json"
PAGE_PATH = ROOT / "framework" / "attack-inventory" / "index.html"
START = "<!-- threat-entries:start -->"
END = "<!-- threat-entries:end -->"
PREFIX = "/framework/attack-inventory/#"

DRAFT_SENTENCE = (
    "aisharedresponsibility.com created this ID for its Shared Responsibility "
    "Framework (SRF). It has no official source. It is not from the Coalition for "
    "Secure AI (CoSAI), the Open Worldwide Application Security Project (OWASP) or "
    "any other standards body."
)
SITE_ID_BADGE = "Site ID"
LABEL_SENTENCE = (
    "This site wrote the label. The threat it describes comes from the source cited below."
)
MIT_HEADING = "Related entry in another taxonomy (not a definition of this ID)"

failed = 0


def check(name, cond, detail=""):
    global failed
    if cond:
        print("PASS " + name)
    else:
        failed += 1
        print("FAIL " + name + ((" " + detail) if detail else ""))


def text_of(fragment):
    raw = re.sub(r"<[^>]+>", "", fragment)
    return html.unescape(re.sub(r"\s+", " ", raw)).strip()


def main():
    data = json.loads(THREATS_PATH.read_text(encoding="utf-8"))
    threats = data["threats"]
    page = PAGE_PATH.read_text(encoding="utf-8")
    by_id = {record["id"]: record for record in threats}

    ids = [record["id"] for record in threats]
    check(
        "threat id count matches the file",
        data.get("count") == len(ids) == len(set(ids)),
        str(data.get("count")),
    )

    page_ids = re.findall(r'\sid="([^"]*)"', page)
    counts = {}
    for value in page_ids:
        counts[value] = counts.get(value, 0) + 1
    duplicates = sorted(value for value, count in counts.items() if count != 1)
    check("no duplicate id on the page", not duplicates, " ".join(duplicates[:8]))

    missing = [value for value in ids if counts.get(value) != 1]
    check("every threats.json id has exactly one element", not missing, " ".join(missing[:8]))

    no_catalog = [
        record["id"]
        for record in threats
        if not record.get("ai_exchange") and not record.get("dsgai")
    ]
    check(
        "every id with no ai_exchange or dsgai has one anchor",
        len(no_catalog) == sum(1 for r in threats if not r.get("ai_exchange") and not r.get("dsgai")) and all(counts.get(v) == 1 for v in no_catalog),
        str(len(no_catalog)),
    )

    region_match = re.search(re.escape(START) + r"\n(.*)\n[ \t]*" + re.escape(END), page, re.S)
    check("generated region is present", region_match is not None)
    region = region_match.group(1) if region_match else ""
    region_ids = re.findall(r'\sid="([^"]*)"', region)
    allowed = set(ids) | {f"threat-layer-l{n}" for n in range(1, 6)}
    extra = sorted(set(region_ids) - allowed)
    check("no extra anchors in the generated region", not extra, " ".join(extra[:8]))
    check(
        "the generated region includes every threat id",
        set(ids) <= set(region_ids),
    )

    paths_ok = all(
        (record.get("site_entry") or {}).get("path") == PREFIX + record["id"]
        and (record.get("site_entry") or {}).get("kind") == "attack-inventory-anchor"
        for record in threats
    )
    check("site_entry.path equals the stored anchor for every id", paths_ok)

    articles = re.findall(
        r'<article class="threat-entry" id="([^"]+)">(.*?)</article>',
        region,
        re.S,
    )
    found = {article_id: body for article_id, body in articles}
    check("article entries match the threat ids", len(found) == len(ids) and set(found) == set(ids))

    headings_ok = True
    drafts_ok = True
    labels_ok = True
    sources_ok = True
    for record in threats:
        body = found.get(record["id"], "")
        heading = re.search(r'<h3 class="threat-entry__name">(.*?)</h3>', body, re.S)
        if not heading or text_of(heading.group(1)) != record["name"]:
            headings_ok = False
        mode = record["source"]["link_mode"]
        visible = text_of(body)
        if mode == "site-entry-labelled":
            if DRAFT_SENTENCE not in visible or MIT_HEADING not in visible or SITE_ID_BADGE not in visible:
                drafts_ok = False
            if "Original source" in visible:
                sources_ok = False
        elif mode == "link-labelled":
            if LABEL_SENTENCE not in visible or "Original source" not in visible:
                labels_ok = False
        elif mode == "link":
            if "Original source" not in visible or DRAFT_SENTENCE in visible:
                sources_ok = False
    check("each entry heading equals the record name", headings_ok)
    check("each draft entry shows the site draft label and the MIT heading", drafts_ok)
    check("each site-label entry shows its badge and original source", labels_ok)
    check("catalog entries show original source and not the draft label", sources_ok)

    counts = threat_provenance_counts(threats)
    expected_intro = threat_ids_intro(*counts)
    intro_match = re.search(
        r'<p class="section__body">([^<]+)</p>\s*<p class="section__body">([^<]+)</p>',
        region,
    )
    page_intro = intro_match.group(2).strip() if intro_match else ""
    check(
        "threat-id intro counts match data/threats.json",
        page_intro == expected_intro,
        f"expected: {expected_intro!r}",
    )

    with_related = [record for record in threats if record.get("related_risks")]
    check("exactly three threat records have related_risks", len(with_related) == 3)
    related_ok = True
    for record in with_related:
        body = found.get(record["id"], "")
        for risk_id in record["related_risks"]:
            other = by_id.get(risk_id)
            path = ((other or {}).get("site_entry") or {}).get("path")
            if risk_id in ids and path:
                needle = f'href="{path}"><code>{risk_id}</code></a>'
            else:
                needle = f"<code>{risk_id}</code>"
            if needle not in body or "Related risks:" not in body:
                related_ok = False
    check("related_risks lines match data for the three records", related_ok)

    proc = subprocess.run(
        [sys.executable, str(ROOT / "build" / "generate_threat_entries.py"), "--check"],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    check("generate_threat_entries.py --check matches the file", proc.returncode == 0, proc.stderr.strip())
    static = subprocess.run(
        [sys.executable, str(ROOT / "build" / "generate_attack_inventory_static.py"), "--check"],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    check(
        "generate_attack_inventory_static.py --check matches the file",
        static.returncode == 0,
        static.stderr.strip(),
    )

    visible_page = re.sub(r"<script\b[^>]*>.*?</script>", " ", page, flags=re.S | re.I)
    visible_page = re.sub(r"<style\b[^>]*>.*?</style>", " ", visible_page, flags=re.S | re.I)
    visible_page = re.sub(r"<!--.*?-->", " ", visible_page, flags=re.S)
    visible_page = html.unescape(re.sub(r"<[^>]+>", " ", visible_page))
    draft_hit = re.search(r"draft", visible_page, re.I)
    check(
        "rendered page text has no reader-visible draft",
        draft_hit is None,
        visible_page[max(0, draft_hit.start() - 40):draft_hit.end() + 40].replace("\n", " ") if draft_hit else "",
    )

    print("FAIL " + str(failed) if failed else "All threat entry checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
