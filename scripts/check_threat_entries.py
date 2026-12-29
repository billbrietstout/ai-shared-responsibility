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

SITE_SENTENCE = (
    "aisharedresponsibility.com defined this risk for its Shared Responsibility "
    "Framework (SRF). It is not an identifier from an external threat catalog."
)
SITE_ID_BADGE = "Site-defined risk"
LABEL_SENTENCE = (
    "This site wrote the label. The threat it describes comes from the source cited below."
)
CROSSWALK_HEADING = "Related taxonomy crosswalk (not a definition of this ID)"
PIN_PATH = ROOT / "data" / "mit-v5-domain-taxonomy-pin.json"
PERSONAS_PATH = ROOT / "data" / "personas.json"
HIERARCHY_PATH = ROOT / "data" / "moral-regulatory-hierarchy.json"
REGULATIONS_PATH = ROOT / "data" / "regulations.json"
IDS_PATH = ROOT / "ids.json"
MODELS = ("AI-SaaS", "AI-PaaS", "Agent-PaaS", "IaaS")
CITATION_TOKENS = (
    "Article", "Annex", "CFR", "CMMC", "NIST", "SP 800", "EU AI Act", "GDPR",
    "OMB", "ONC", "HTI", "GOVERN", "MAP", "MEASURE", "MANAGE", "Principle",
    "SRF-COM", "SRF-L",
)
DRAFTING_NOTES = ("not in repo data", "named citation", "not linked", "CSV")
RULE5_WORDS = ("split", "shape")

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
            if SITE_SENTENCE not in visible or CROSSWALK_HEADING not in visible or SITE_ID_BADGE not in visible:
                drafts_ok = False
            if "Original source" in visible:
                sources_ok = False
        elif mode == "link-labelled":
            if LABEL_SENTENCE not in visible or "Original source" not in visible:
                labels_ok = False
        elif mode == "link":
            if "Original source" not in visible or SITE_SENTENCE in visible:
                sources_ok = False
    check("each entry heading equals the record name", headings_ok)
    check("each site-defined risk shows the badge and the MIT V5 crosswalk heading", drafts_ok)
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

    check(
        "section intro reads 46 are site-defined risks",
        "46 are site-defined risks." in region,
    )
    banned = ("no official source", "not official sources", "Related entry in another taxonomy")
    check(
        "generated region has no retired provenance phrases",
        all(phrase not in region for phrase in banned),
    )

    pin = json.loads(PIN_PATH.read_text(encoding="utf-8"))
    pin_subs = {}
    for domain in pin.get("domains") or []:
        for sub in domain.get("subdomains") or []:
            pin_subs[sub["subdomain_code"]] = (domain["domain_code"], domain["domain_name"], sub["subdomain_name"])
    check("pinned MIT V5 snapshot has 7 domains and 24 numbered subdomains",
          pin.get("domain_count") == 7 and pin.get("numbered_subdomain_count") == 24
          and len(pin.get("domains") or []) == 7 and len(pin_subs) == 24
          and pin.get("gid") == "1760303638")

    personas = {
        row["id"]: row["name"]
        for row in json.loads(PERSONAS_PATH.read_text(encoding="utf-8")).get("personas") or []
    }
    requirements = {
        row["id"]: row
        for row in json.loads(HIERARCHY_PATH.read_text(encoding="utf-8")).get("requirements") or []
    }
    regulations = {
        row["id"]: row
        for row in json.loads(REGULATIONS_PATH.read_text(encoding="utf-8")).get("items") or []
    }
    control_ids = {
        row["id"]
        for row in json.loads(IDS_PATH.read_text(encoding="utf-8")).get("ids") or []
    }

    site_rows = [record for record in threats if record["source"]["link_mode"] == "site-entry-labelled"]
    data_ok = True
    rationale_ok = True
    card_ok = True
    resolve_ok = True
    crosswalk_ok = True
    no_fallback_ok = True
    gap_obligation = 0
    gap_all_controls = 0
    gap_model_lines = 0
    model_pairs = 0
    rows_with_pairs = 0
    for record in site_rows:
        origin = record.get("site_defined_risk") or {}
        evidence = origin.get("evidence") or []
        if (
            origin.get("label") != "Site-defined risk"
            or not origin.get("drafted_by")
            or not origin.get("authored_on")
            or not origin.get("purpose")
            or re.search(r"\bdraft\b", origin.get("purpose") or "", re.I)
            or not evidence
            or not all(str(item.get("url") or "").startswith("https://") for item in evidence)
        ):
            data_ok = False
        short = record.get("layer_rationale_short") or ""
        if not short.strip():
            rationale_ok = False
        if any(token in short for token in CITATION_TOKENS) or any(note in short for note in DRAFTING_NOTES):
            rationale_ok = False
        if any(re.search(r"\b" + word + r"\b", short, re.I) for word in RULE5_WORDS):
            rationale_ok = False
        body = found.get(record["id"], "")
        visible = text_of(body)
        if short and short not in visible:
            no_fallback_ok = False
        legacy = record.get("layer_rationale") or ""
        if legacy and legacy != short and legacy in visible:
            no_fallback_ok = False
        if (
            "Site-defined risk" not in visible
            or "Basis" not in visible
            or "Regulatory and control drivers" not in visible
            or "ROCA chain" not in visible
            or CROSSWALK_HEADING not in visible
        ):
            card_ok = False
        if "Binding law or rule" not in visible and "Voluntary standard or guidance" not in visible and record.get("obligations"):
            card_ok = False
        if record.get("obligations") and not any(
            method in visible for method in ("linked through a control", "named citation", "official text")
        ):
            card_ok = False
        for persona_id, display in personas.items():
            if persona_id in visible and display not in visible:
                card_ok = False
        for link in record.get("obligations") or []:
            req = requirements.get(link.get("requirement"))
            inst = regulations.get((req or {}).get("instrument"))
            if not req or not req.get("url") or not inst or not inst.get("source_kind"):
                resolve_ok = False
        for control_id in record.get("related_controls") or []:
            if control_id not in control_ids:
                resolve_ok = False
            parts = control_id.split(".")
            short_id = parts[-1]
            vertical = parts[2] if len(parts) == 4 else ""
            href = (
                f"/tools/relationship-map/#state=control={short_id}"
                if vertical == "common"
                else f"/{vertical}/controls/#{short_id}"
            )
            if href not in body:
                resolve_ok = False
        if not record.get("obligations"):
            if visible.count("Gap: no obligation linked.") != 1:
                card_ok = False
            gap_obligation += 1
        related = record.get("related_controls") or []
        accountability = record.get("accountability") or {}
        flagged = [
            model for model in MODELS
            if isinstance(accountability.get(model), dict)
            and accountability[model].get("no_linked_control_in_model")
        ]
        if flagged:
            rows_with_pairs += 1
            model_pairs += len(flagged)
        if not related:
            if visible.count("Gap: no control linked in any operating model.") != 1:
                card_ok = False
            if "Gap: no linked control in " in visible:
                card_ok = False
            gap_all_controls += 1
        elif len(flagged) == 4:
            if visible.count("Gap: no linked control in any operating model.") != 1:
                card_ok = False
        else:
            for model in flagged:
                if f"Gap: no linked control in {model}." not in visible:
                    card_ok = False
                gap_model_lines += 1
        for entry in record.get("taxonomy_crosswalk") or []:
            if entry.get("repository_version") != "V5" or entry.get("taxonomy_version") != "v1":
                crosswalk_ok = False
            fallback = entry.get("fallback_url") or ""
            if not fallback.endswith("#Domain-Taxonomy-of-AI-Risks") or fallback not in body:
                crosswalk_ok = False
            if "327620374" in body:
                crosswalk_ok = False
            if entry.get("relationship") == "no_suitable_match":
                if entry.get("subdomain_code") is not None or entry.get("url") is not None or not entry.get("reason"):
                    crosswalk_ok = False
                if "no suitable match" not in visible or entry.get("reason") not in visible:
                    crosswalk_ok = False
            else:
                url = entry.get("url") or ""
                code = entry.get("subdomain_code")
                pinned = pin_subs.get(code)
                if (
                    not url.endswith("edit?gid=1760303638")
                    or url not in body
                    or not pinned
                    or pinned[0] != entry.get("domain_code")
                    or pinned[1] != entry.get("domain_name")
                    or pinned[2] != entry.get("subdomain_name")
                ):
                    crosswalk_ok = False
        for item in evidence:
            if item.get("url") not in body:
                data_ok = False

    check("every site-defined risk stores label, purpose, and immutable evidence", data_ok)
    check("every site-defined risk has a clean layer_rationale_short", rationale_ok)
    check("site-defined cards render short rationale with no fallback to legacy text", no_fallback_ok)
    check("site-defined cards show badge, Basis, drivers, ROCA, personas, and crosswalk", card_ok)
    check("obligations and controls resolve and link as specified", resolve_ok)
    check("MIT V5 crosswalk matches the pinned snapshot or records no_suitable_match", crosswalk_ok)
    check(
        "ROCA gaps collapse as specified and still cover all 43 model pairs",
        gap_obligation == 2 and gap_all_controls == 5 and gap_model_lines == 23
        and model_pairs == 43 and rows_with_pairs == 18,
        f"obligation={gap_obligation} empty_controls={gap_all_controls} model_lines={gap_model_lines} pairs={model_pairs} rows={rows_with_pairs}",
    )
    check(
        "unregisteredclinicalplatform uses the approved display title",
        by_id["unregisteredclinicalplatform"]["name"]
        == "Clinical Application Programming Interface (API) application registration or documentation missing",
    )
    check(
        "attack inventory script shows Published basis and Site-synthesized lines",
        "Published basis:" in page and "Site-synthesized: no published source found as of" in page,
    )
    check(
        "changed generated text has no em dash or en dash",
        "\u2014" not in region and "\u2013" not in region,
    )

    print("FAIL " + str(failed) if failed else "All threat entry checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
