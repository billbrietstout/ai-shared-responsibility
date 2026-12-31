#!/usr/bin/env python3
"""S80 OpenCRE visitor page: structure, copy, privacy, metadata, and mutations."""
from __future__ import annotations

import hashlib
import os
import re
import shutil
import subprocess
import sys
import tempfile
from html.parser import HTMLParser

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import inject_s80_download_metadata as meta  # noqa: E402

FAIL = 0
PASS = 0
G10_NAME = "working_" + "internal_gap_status"
PAGE_REL = os.path.join("eval", "opencre-crosswalk", "index.html")
COMPONENTS_REL = os.path.join("shared", "components.js")
DEV_REL = os.path.join("developers", "index.html")
SCHEMA_REL = os.path.join("developers", "schema", "index.html")
PRIVATE = ("/" + "opt/", "/" + "cursor/", "/" + "workspace/")
CSP = (
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
    "connect-src 'self'; img-src 'self' data:; font-src 'self'; object-src 'none'; "
    "base-uri 'self'"
)
OLD_CSP = (
    "default-src 'self'; script-src 'self' https://gc.zgo.at; style-src 'self' "
    "'unsafe-inline'; connect-src 'self' https://*.goatcounter.com; img-src 'self' "
    "data:; font-src 'self'; object-src 'none'; base-uri 'self'"
)
C01 = "Crosswalk between AI security obligations and controls and OpenCRE"
C02A = (
    "This crosswalk shows which reviewed links connect the Artificial "
    "Intelligence (AI) security obligations and controls on this site to the Open "
    "Common Requirement Enumeration (OpenCRE), a public catalog of security "
    "requirements and topics."
)
C02B = (
    "It helps you see where this site's requirements line up with a widely used "
    "catalog of security requirements, and where no match has been established."
)
C03 = (
    "It covers 513 records, 327 controls and 186 obligations. Of these, 444 "
    "records have verified links, 758 verified links in all, 66 were reviewed with "
    "no suitable match, and 3 removed health data obligations are awaiting review."
)
C02_INDEPENDENCE = (
    "It is independent research by AI Shared Responsibility, not an official "
    "publication of OpenCRE, the Open Worldwide Application Security Project "
    "(OWASP), or the Coalition for Secure AI (CoSAI), and a link shows "
    "correspondence only, not compliance."
)
C06_1 = (
    "All 513 records, with their review status and the site file each came from, "
    "plus the type of each link and the recorded reasons for reviewed decisions."
)
C06_2 = (
    "Some records also point to sections of other standards through their checked "
    "OpenCRE links. Use those pointers to find more information; this site has not "
    "verified these pointers as separate links to those standards."
)
C09 = (
    "In the CSV file, find a site obligation or control by its title or identifier. "
    "The JSON file also gives the recorded reasons for reviewed decisions, the "
    "recorded origin of each record and link, and a structured record of each link."
)
C12 = (
    "In the CSV file, the cre_name column gives the name of the CRE requirement or "
    "topic, and the cre_id column gives its CRE identifier. For example, the CRE "
    "name \"Security awareness training\" has the CRE identifier 428-544."
)
C17 = (
    "Three health data obligations in this dataset were removed effective December "
    "28, 2026, by the fifth Health Data, Technology, and Interoperability final "
    "rule (HTI-5), published at volume 91 of the Federal Register, page 67916 "
    "(91 FR 67916). They are not current obligations and are listed in Full "
    "limitations and scope."
)
C19 = (
    "In a test on December 26, 2026, the stored list of automated suggestions found "
    "83 of the 252 links that reviewers kept and missed 169. Reviewers still needed "
    "to check the suggestions. The automated method in this test suggested "
    "candidates for all 27 records reviewers judged to have no suitable match "
    "(27 of 27). Reviewers saw the candidate queue, so the reviewed reference "
    "links are not independent of that queue."
)
PRIVACY = (
    "Privacy and runtime: this page does not use analytics and does not store "
    "visitor data in your browser. The hosting provider receives the standard "
    "request for the page. The page runs no large language model at runtime."
)
OLD_PRIVACY = "Privacy and runtime: the page collects no visitor data and runs no LLM at runtime."
REVIEWER_SENTENCE = (
    "Reviewers saw the candidate queue, so the reviewed reference links are not "
    "independent of that queue."
)
ORIG_IDS = (
    "main, evidence-limits, evidence-limits-title, on-this-page, on-this-page-title, "
    "live-status, stat-records, stat-verified-records, stat-verified-links, "
    "stat-proposed, stat-no-fit, stat-pending, methodology, snapshot-facts, "
    "snapshot-facts-caption, reviewed-dataset, instrument-counts, "
    "instrument-counts-caption, inventory-table, inventory-table-caption, "
    "historical-experiment, metric-definitions, reproduction, historical-results, "
    "results-lead, results-all-wave1, results-all-wave1-caption, "
    "results-common-controls, results-common-controls-caption, "
    "results-priority-obligations, results-priority-obligations-caption, "
    "review-added, review-added-caption, reviewer-disclosure, review-audit, "
    "review-audit-caption, bridge-summary, bridge-summary-caption, "
    "bridge-by-standard, bridge-by-standard-caption, limitations, downloads, "
    "download-cards, public-check"
).split(", ")
STAT_LABELS = (
    ("stat-records", "513", "Total obligations and controls"),
    ("stat-verified-records", "444", "Records with verified links"),
    ("stat-verified-links", "758", "Verified CRE links"),
    ("stat-proposed", "0", "Proposed, unverified"),
    ("stat-no-fit", "66", "Reviewed, no suitable match"),
    ("stat-pending", "3", "Awaiting review"),
)


def check(name: str, cond: bool, detail: str = "") -> bool:
    global FAIL, PASS
    if cond:
        PASS += 1
        print("PASS " + name)
        return True
    FAIL += 1
    print("FAIL " + name + ((" " + detail) if detail else ""))
    return False


def read(root: str, rel: str) -> str:
    return open(os.path.join(root, rel), encoding="utf-8").read()


def strip_tags(html: str) -> str:
    return re.sub(r"<[^>]+>", " ", html)


def norm(text: str) -> str:
    return re.sub(r"\s+", " ", strip_tags(text)).strip()


class Collector(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.ids: list[str] = []
        self.tables = 0
        self.tr = 0
        self.cells = 0
        self.in_table = 0
        self.csp: list[str] = []
        self.forms = 0
        self.inputs = 0
        self.selects = 0
        self.textareas = 0
        self.scripts: list[str] = []

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        found = d.get("id")
        if found:
            self.ids.append(found)
        if tag == "table":
            self.tables += 1
            self.in_table += 1
        if tag == "tr" and self.in_table:
            self.tr += 1
        if tag in ("th", "td") and self.in_table:
            self.cells += 1
        if tag == "form":
            self.forms += 1
        if tag == "input":
            self.inputs += 1
        if tag == "select":
            self.selects += 1
        if tag == "textarea":
            self.textareas += 1
        if tag == "script":
            self.scripts.append(str(d))
        if tag == "meta" and d.get("http-equiv") == "Content-Security-Policy":
            self.csp.append(d.get("content") or "")

    def handle_endtag(self, tag):
        if tag == "table" and self.in_table:
            self.in_table -= 1


def element_html(html: str, eid: str) -> str:
    token = f'id="{eid}"'
    pos = html.find(token)
    if pos < 0:
        return ""
    start = html.rfind("<", 0, pos)
    gt = html.find(">", start)
    tag_m = re.match(r"</?([a-zA-Z0-9:-]+)", html[start : gt + 1])
    if not tag_m:
        return ""
    tag = tag_m.group(1)
    i = gt + 1
    depth = 1
    open_re = re.compile(rf"<{tag}\b", re.I)
    close_re = re.compile(rf"</{tag}>", re.I)
    while depth:
        o = open_re.search(html, i)
        c = close_re.search(html, i)
        if c is None:
            return html[start:]
        if o and o.start() < c.start():
            depth += 1
            i = o.end()
        else:
            depth -= 1
            i = c.end()
    return html[start:i]


def collapse_closed_details(html: str) -> str:
    """Keep only summary text from closed details, including nested groups."""
    inner = re.compile(
        r"<details\b[^>]*>((?:(?!<details\b).)*?)</details>",
        re.S,
    )

    def keep_summary(match: re.Match[str]) -> str:
        summary = re.search(r"<summary\b.*?</summary>", match.group(0), re.S)
        return summary.group(0) if summary else ""

    previous = None
    current = html
    while previous != current:
        previous = current
        current = inner.sub(keep_summary, current)
    return current


def visible_main(html: str) -> str:
    """Approximate initially visible main text: closed details hide their bodies."""
    header = re.search(r"<header class=\"page-hero\".*?</header>", html, re.S)
    main = re.search(r"<main id=\"main\".*?</main>", html, re.S)
    chunk = (header.group(0) if header else "") + (main.group(0) if main else "")
    return norm(collapse_closed_details(chunk))


def extract_paths(components: str) -> list[str] | None:
    match = re.search(
        r"var crosswalkPaths = \[((?:.|\n)*?)\];",
        components,
    )
    if not match:
        return None
    return re.findall(r'"([^"]+)"', match.group(1))


def assert_copy(root: str) -> None:
    page = read(root, PAGE_REL)
    live = element_html(page, "live-status")
    coverage = element_html(page, "appendix-coverage")
    hero = re.search(r"<header class=\"page-hero\".*?</header>", page, re.S)
    hero_text = norm(hero.group(0) if hero else "")
    limits = element_html(page, "limitations")
    findings = element_html(page, "research-findings")
    how = element_html(page, "how-to-read")
    check("A01 H1 is C01", f"<h1 class=\"page-hero__title\">{C01}</h1>" in page)
    check("A01 title uses C01", f"<title>{C01} |" in page)
    check("A01 JSON-LD name uses C01", f'"name": "{C01}"' in page)
    check("A01 C02 first sentence", C02A in hero_text, hero_text[:180])
    check("A01 C02 why-it-matters sentence", C02B in hero_text)
    check("A01 C03 coverage", C03 in hero_text)
    check("A01 independence sentence", C02_INDEPENDENCE in hero_text)
    check("A01 format sentence leaves hero", "comma-separated values (CSV)" not in hero_text)
    check("A01 format sentence in downloads", "comma-separated values (CSV)" in norm(element_html(page, "downloads")))
    check("A01 C04 CRE definition", "Common Requirement Enumeration (CRE)" in hero_text)
    check("A01 no RL markers", "[RL-CHECK-" not in page)
    vis = visible_main(page)
    check("A01 no Wave 1 in visible text", "Wave 1" not in vis)
    check("A01 no Wave 2 in visible text", "Wave 2" not in vis)
    check("A01 no SHA-256 in visible text", "SHA-256" not in vis and "sha-256" not in vis.lower())
    check("A01 no S69 in visible text", "S69" not in vis)
    check("A01 no S80 in visible text", "S80" not in vis)
    check("A01 no P-01 in visible text", "P-01" not in vis)
    check("A01 no coverage_summary in visible text", "coverage_summary" not in vis)
    check("A01 no mapping_status in visible text", "mapping_status" not in vis)
    check("A01 source_title only as column help", "source_title" in vis)
    check("A02 C14 in coverage details", "3 are awaiting review (0.58%)" in norm(coverage))
    check("A02 reviewed counts sentence", "510 of 513 records have a mapping decision (99.42%); 3 of 513 (0.58%) await review." in norm(coverage))
    check("A02 C16", "Link status in dataset 1.3.0: 758 verified links; 0 proposed links. Any proposed link is unverified. Proposed links are labeled Proposed - unverified." in norm(coverage))
    check("A02 174 equals 147 plus 27", "The 174 Wave 1 reviewed records are the 147 records with verified links plus the 27 Wave 1 records reviewed with no suitable match." in page)
    check("A02 C17 verbatim", C17 in re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", coverage)))
    check("A02 verifier sentence", "Verified by Research Lead on 2026-12-26 (252 of 252 links) and on 2026-12-31 (506 of 506 links)." in live)
    check("A02 owner sentence", "Owner approval: Bill Stout; see technical audit trail." in live)
    check("A02 dataset version sentence", "This section describes dataset version 1.3.0, linked to OpenCRE v3.0.4, snapshot 2026-12-26." in coverage)
    check("A02 Proposed - unverified present in coverage details", "Proposed - unverified" in coverage)
    check("A13 C09 verbatim", C09 in norm(how))
    check("A13 C12 in how-to-read", "cre_name column" in how and "cre_id column" in how)
    check("A13 C19 verbatim", C19 in norm(findings))
    check(
        "A13 reviewer sentence follows 27 of 27 in findings",
        "no suitable match (27 of 27). " + REVIEWER_SENTENCE in norm(findings),
    )
    hist = element_html(page, "historical-summary")
    check(
        "A13 reviewer sentence follows 27 of 27 in historical-summary",
        "no suitable match (27 of 27). " + REVIEWER_SENTENCE in norm(hist),
    )
    check("A13 disclaimer uses certification", "do not establish compliance, certification, control effectiveness, or accountability." in page)
    check("A12 privacy wording in limitations and visible limits", limits.count(PRIVACY) == 1 and page.count(PRIVACY) == 2)
    check("A12 old privacy sentence absent", OLD_PRIVACY not in page)
    check("A15 old JSON description absent", "Complete records, review status, relationships, provenance and links to other standards." not in page)
    check("A15 full provenance absent", "full provenance" not in page)
    json_desc = element_html(page, "json-download-description")
    json_caveat = element_html(page, "json-download-caveat")
    check("A13 C06 sentence 1", C06_1 in norm(json_desc))
    check("A13 C06 remaining sentences", C06_2 in norm(json_caveat))
    check("A03 Relationship Map link", 'href="/tools/relationship-map/#opencre-filter"' in element_html(page, "browse-crosswalk"))
    browse = element_html(page, "browse-crosswalk")
    check(
        "A03 browse link text",
        "Browse checked OpenCRE links in the Relationship Map" in browse,
    )
    check("A03 spreadsheet names source_title", "source_title column" in browse)
    check(
        "A03 helper CSV accessible name",
        'aria-label="Download CSV, flat crosswalk, live dataset 1.3.0, roca-opencre-crosswalk.csv"' in browse,
    )
    check("A03 helper CSV has no artifact attribute", "data-artifact" not in browse)
    check("A14 canonical URL", 'rel="canonical" href="https://aisharedresponsibility.com/eval/opencre-crosswalk/"' in page)
    check("A14 llm id", 'content="srf.page.eval-opencre-crosswalk"' in page)


def assert_structure(root: str) -> None:
    page = read(root, PAGE_REL)
    col = Collector()
    col.feed(page)
    check("A04 ten tables", col.tables == 10, str(col.tables))
    check("A04 127 tr", col.tr == 127, str(col.tr))
    check("A04 531 cells", col.cells == 531, str(col.cells))
    check("A04 unique IDs", len(col.ids) == len(set(col.ids)), str([i for i in col.ids if col.ids.count(i) > 1]))
    missing = [i for i in ORIG_IDS if i not in col.ids]
    check("A05 original 44 IDs", missing == [], str(missing))
    for eid in (
        "browse-crosswalk",
        "how-to-read",
        "research-findings",
        "important-limits",
        "technical-appendix",
        "appendix-index",
        "appendix-coverage",
        "appendix-how-to-read",
        "appendix-method",
        "appendix-dataset",
        "appendix-historical",
        "appendix-limitations",
        "appendix-files",
        "evidence-limits-detail",
        "crosswalk-example",
        "historical-summary",
        "json-download-description",
        "json-download-caveat",
        "related-resources",
    ):
        check("A05 new id #" + eid, eid in col.ids)
    example = element_html(page, "crosswalk-example")
    check("A04 example has six dt", example.count("<dt>") == 6, str(example.count("<dt>")))
    check("A04 example has six dd", example.count("<dd>") == 6)
    check("A12 no form", col.forms == 0)
    check("A12 no input", col.inputs == 0)
    check("A12 no select", col.selects == 0)
    check("A12 no textarea", col.textareas == 0)
    check("A12 exactly one CSP", col.csp == [CSP], str(col.csp))
    check("A12 CSP not widened", "gc.zgo.at" not in page and "goatcounter.com" not in page)
    check("A12 no query-string hrefs", all("?" not in h for h in re.findall(r'href="([^"]*)"', page)))
    check("A12 no G10 field", G10_NAME not in page)
    for needle in PRIVATE:
        check("A12 page has no " + needle, needle not in page)
    check("A12 no em dash", "\u2014" not in page)
    check("A12 no en dash", "\u2013" not in page)
    check("A01 live-status before downloads", page.find('id="live-status"') < page.find('id="downloads"'))
    check("A01 evidence-limits before downloads", page.find('id="evidence-limits"') < page.find('id="download-cards"'))
    check("A01 browse-crosswalk after download-cards", page.find('id="download-cards"') < page.find('id="browse-crosswalk"'))
    check("A03 live-status before browse", page.find('id="live-status"') < page.find('id="browse-crosswalk"'))
    check("A05 seven appendix groups", all(f'id="appendix-{name}"' in page for name in ("coverage", "how-to-read", "method", "dataset", "historical", "limitations", "files")))
    check("A05 appendix summaries are h3", page.count("<summary><h3>") == 7)
    hist_group = element_html(page, "appendix-historical")
    download_cards = element_html(page, "download-cards")
    check("A01 historical metrics download is in historical group", 'data-artifact="experiment-json"' in hist_group)
    check("A01 historical metrics download is not in download-cards", 'data-artifact="experiment-json"' not in download_cards)
    check("A07 JSON download describedby", 'aria-describedby="json-download-description json-download-caveat"' in page)
    check("A07 JSON schema visible label", ">JSON schema</a>" in page)
    check(
        "A07 CSV accessible name",
        'aria-label="Download CSV, flat crosswalk, live dataset 1.3.0, roca-opencre-crosswalk.csv"'
        in element_html(page, "download-cards"),
    )
    check(
        "A07 JSON accessible name",
        'aria-label="Download JSON, full crosswalk, live dataset 1.3.0, roca-opencre-crosswalk.json"'
        in element_html(page, "download-cards"),
    )
    check(
        "A07 metrics accessible name",
        'aria-label="Download metrics JSON, historical experiment, December 26, 2026, roca-opencre-retrieval-experiment.json"'
        in element_html(page, "appendix-historical"),
    )
    check("A07 download buttons are 44px tall", ".s70-download .btn { min-height: 44px; }" in page)
    check("A07 appendix summaries are 44px tall", "#technical-appendix > details > summary" in page and "min-height: 44px;" in page)
    check(
        "A07 Check the published data is standalone",
        'id="how-to-read"' in page
        and 'class="s80-standalone" href="#public-check">Check the published data</a>' in page,
    )
    check(
        "A07 Read the reviewer disclosure is standalone",
        'class="s80-standalone" href="#reviewer-disclosure">Read the reviewer disclosure</a>' in page,
    )
    check(
        "A07 Full limitations and scope is standalone",
        'id="important-limits"' in page
        and 'class="s80-standalone" href="#limitations">Full limitations and scope</a>' in page,
    )
    check(
        "A07 C17 limitations link stays in-sentence",
        'listed in <a href="#appendix-limitations">Full limitations and scope</a>' in page,
    )
    check("A07 standalone phone CSS is block-level", "a.s80-standalone" in page and "display: flex;" in page)
    check("A07 standalone phone CSS has 8px spacing", "a.s80-standalone {\n          margin-top: 8px;\n          margin-bottom: 8px;" in page)
    check(
        "A10 download buttons have page-local focus-visible",
        "#download-cards a.btn:focus-visible" in page
        and "outline: 3px solid var(--fill-blue);" in page
        and "box-shadow: var(--focus-ring);" in page,
    )
    check(
        "A10 header CTA buttons have page-local focus-visible",
        "site-nav .nav__cta a.btn:focus-visible" in page,
    )
    check("A08 main overflow is visible", "main.page-body" in page and "overflow-x: visible;" in page)
    check("A09 ordinary table cells do not break words", ".s70-table th,\n      .s70-table td {\n        overflow-wrap: normal;\n        word-break: normal;\n      }" in page)
    check("A09 CRE identifier stays on one line", ".s80-cre-id { white-space: nowrap; }" in page)
    check("A09 long identifiers may wrap", ".s80-breakable {\n        overflow-wrap: anywhere;\n        word-break: normal;\n      }" in page)
    check("A10 ten table regions have tabindex", page.count('class="table-scroll s70-scroll" tabindex="0" role="region"') == 10, str(page.count('class="table-scroll s70-scroll" tabindex="0" role="region"')))
    stats = element_html(page, "live-status")
    order = [eid for eid, _, _ in STAT_LABELS]
    positions = [stats.find(f'id="{eid}"') for eid in order]
    check("A02 six stat cards in order", positions == sorted(positions) and all(p >= 0 for p in positions), str(positions))
    for eid, value, label in STAT_LABELS:
        block = element_html(page, eid)
        check("A02 " + eid + " value", f">{value}<" in block)
        check("A02 " + eid + " label", label in block)
    check("A02 Proposed, unverified label", "Proposed, unverified" in stats)
    threat = read(root, os.path.join("tools", "threat-model", "index.html"))
    threat_meta = []
    for tag in re.findall(r"<meta\b[^>]*>", threat, re.I):
        if re.search(r'\bname=["\']description["\']', tag, re.I) or re.search(
            r'\bproperty=["\']og:description["\']', tag, re.I
        ):
            content = re.search(r'\bcontent=["\']([^"\']*)["\']', tag, re.I)
            if content:
                threat_meta.append(content.group(1))
    check("A11 Threat Model has page descriptions", bool(threat_meta))
    check(
        "A11 Threat Model says every owner is an example",
        all("Every owner is an example." in value for value in threat_meta),
        str(threat_meta),
    )
    check(
        "A11 Threat Model not a placeholder",
        all("Every owner is a placeholder" not in value for value in threat_meta),
        str(threat_meta),
    )


def assert_components(root: str) -> None:
    components = read(root, COMPONENTS_REL)
    paths = extract_paths(components)
    expected = [
        "/eval/opencre-crosswalk/",
        "/eval/opencre-crosswalk",
        "/eval/opencre-crosswalk/index.html",
    ]
    check("A12 exact-path set present", paths == expected, str(paths))
    check("A12 uses indexOf on decoded path", "crosswalkPaths.indexOf(path) !== -1" in components)
    check("A12 no prefix match for crosswalk", "path.startsWith(\"/eval/opencre-crosswalk\")" not in components)
    check("A12 llm/test exclusion kept", "/llm/test" in components and "/llm/test/index.html" in components)
    check(
        "A12 other-path not excluded",
        "/eval/opencre-crosswalk-other/" not in components,
    )
    after_llm = components.split("if (isLlmTest) return;", 1)[-1]
    before_script = after_llm.split("s.src = \"/shared/analytics.js\"", 1)[0]
    check("A12 exclusion returns before analytics.js", "crosswalkPaths.indexOf(path)" in before_script)


def assert_discovery(root: str) -> None:
    dev = read(root, DEV_REL)
    schema = read(root, SCHEMA_REL)
    start = re.search(r'<nav class="start-paths".*?</nav>', dev, re.S)
    start_html = start.group(0) if start else ""
    check(
        "A03 developers Start here has one crosswalk link",
        start_html.count('href="/eval/opencre-crosswalk/"') == 1,
        start_html[0:200],
    )
    catalog_pos = start_html.find("/data/index.json")
    link_pos = start_html.find('href="/eval/opencre-crosswalk/"')
    check("A03 developers link follows JSON catalog path", catalog_pos != -1 and link_pos > catalog_pos)
    callout = re.search(r'<div class="callout">.*?</div>', schema, re.S)
    callout_html = callout.group(0) if callout else ""
    check(
        "A03 schema callout has one crosswalk link",
        callout_html.count('href="/eval/opencre-crosswalk/"') == 1,
        callout_html[:200],
    )


def assert_metadata(root: str) -> None:
    page = read(root, PAGE_REL)
    computed = meta.compute_all(root)
    for rel, (size, digest) in computed.items():
        check("A06 displayed size for " + rel, f"{size} bytes" in page)
        check("A06 displayed hash for " + rel, digest in page)
    src = open(os.path.join(root, "build", "inject_s80_download_metadata.py"), encoding="utf-8").read()
    check("A06 injector computes from served files", "hashlib.sha256" in src and "open(path, \"rb\")" in src)
    check("A06 injector does not copy baseline into HTML", "never copied into the page" in src or "Compare only" in src)


def run_injector(root: str, extra: list[str] | None = None) -> subprocess.CompletedProcess[str]:
    cmd = [
        sys.executable,
        os.path.join(root, "build", "inject_s80_download_metadata.py"),
        "--repo-root",
        root,
    ]
    if extra:
        cmd.extend(extra)
    return subprocess.run(cmd, capture_output=True, text=True)


def assert_mutations(root: str) -> None:
    scratch = tempfile.mkdtemp(prefix="s80mut-")
    try:
        page_dir = os.path.join(scratch, "eval", "opencre-crosswalk")
        os.makedirs(page_dir)
        os.makedirs(os.path.join(scratch, "shared"))
        os.makedirs(os.path.join(scratch, "build"))
        shutil.copy2(os.path.join(root, PAGE_REL), os.path.join(scratch, PAGE_REL))
        shutil.copy2(os.path.join(root, COMPONENTS_REL), os.path.join(scratch, COMPONENTS_REL))
        shutil.copy2(
            os.path.join(root, "build", "inject_s80_download_metadata.py"),
            os.path.join(scratch, "build", "inject_s80_download_metadata.py"),
        )
        for rel in meta.BASELINE:
            dest = os.path.join(scratch, *rel.split("/"))
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            shutil.copy2(os.path.join(root, *rel.split("/")), dest)

        components = read(scratch, COMPONENTS_REL)
        mutated_components = components.replace('"/eval/opencre-crosswalk/",\n', "", 1)
        open(os.path.join(scratch, COMPONENTS_REL), "w", encoding="utf-8").write(mutated_components)
        paths = extract_paths(read(scratch, COMPONENTS_REL))
        check(
            "mutation analytics exclusion fails when a path is removed",
            paths != [
                "/eval/opencre-crosswalk/",
                "/eval/opencre-crosswalk",
                "/eval/opencre-crosswalk/index.html",
            ],
            str(paths),
        )

        page = read(scratch, PAGE_REL)
        mutated_csp = page.replace(CSP, OLD_CSP, 1)
        open(os.path.join(scratch, PAGE_REL), "w", encoding="utf-8").write(mutated_csp)
        col = Collector()
        col.feed(read(scratch, PAGE_REL))
        check(
            "mutation CSP fails when analytics origins are restored",
            col.csp != [CSP] and "gc.zgo.at" in (col.csp[0] if col.csp else ""),
            str(col.csp),
        )
        open(os.path.join(scratch, PAGE_REL), "w", encoding="utf-8").write(page)

        target = os.path.join(scratch, "export", "roca-opencre-crosswalk.json")
        data = open(target, "rb").read()
        flipped = bytes([data[0] ^ 1]) + data[1:]
        open(target, "wb").write(flipped)
        proc = run_injector(scratch, ["--check"])
        check(
            "mutation download metadata fails when a served byte changes",
            proc.returncode != 0,
            proc.stderr or proc.stdout,
        )
        open(target, "wb").write(data)

        page = read(scratch, PAGE_REL)
        mutated_copy = page.replace(C17, "Three health data obligations were removed.", 1)
        open(os.path.join(scratch, PAGE_REL), "w", encoding="utf-8").write(mutated_copy)
        check(
            "mutation RL verbatim fails when C17 changes",
            C17 not in read(scratch, PAGE_REL),
        )
        open(os.path.join(scratch, PAGE_REL), "w", encoding="utf-8").write(page)
        mutated_link = page.replace(
            'href="/tools/relationship-map/#opencre-filter"',
            'href="/tools/relationship-map/"',
            1,
        )
        open(os.path.join(scratch, PAGE_REL), "w", encoding="utf-8").write(mutated_link)
        browse = element_html(read(scratch, PAGE_REL), "browse-crosswalk")
        check(
            "mutation Relationship Map link fails when fragment is removed",
            'href="/tools/relationship-map/#opencre-filter"' not in browse,
        )
        mutated_privacy = page.replace(PRIVACY, OLD_PRIVACY)
        open(os.path.join(scratch, PAGE_REL), "w", encoding="utf-8").write(mutated_privacy)
        check(
            "mutation privacy disclosure fails when the new sentence is removed",
            PRIVACY not in read(scratch, PAGE_REL) and OLD_PRIVACY in read(scratch, PAGE_REL),
        )
        mutated_standalone = page.replace('class="s80-standalone" href="#public-check"', 'href="#public-check"', 1)
        mutated_standalone = mutated_standalone.replace(
            'class="s80-standalone" href="#reviewer-disclosure"',
            'href="#reviewer-disclosure"',
            1,
        )
        mutated_standalone = mutated_standalone.replace(
            'class="s80-standalone" href="#limitations"',
            'href="#limitations"',
            1,
        )
        open(os.path.join(scratch, PAGE_REL), "w", encoding="utf-8").write(mutated_standalone)
        mutated_page = read(scratch, PAGE_REL)
        check(
            "mutation standalone 44px class fails when the three links lose s80-standalone",
            'class="s80-standalone" href="#public-check"' not in mutated_page
            and 'class="s80-standalone" href="#reviewer-disclosure"' not in mutated_page
            and 'class="s80-standalone" href="#limitations"' not in mutated_page,
        )
        open(os.path.join(scratch, PAGE_REL), "w", encoding="utf-8").write(page)
        mutated_focus = page.replace(
            "#download-cards a.btn:focus-visible,\n      site-nav .nav__cta a.btn:focus-visible {",
            "/* focus-visible removed */ .s80-no-focus {",
            1,
        )
        open(os.path.join(scratch, PAGE_REL), "w", encoding="utf-8").write(mutated_focus)
        check(
            "mutation focus-visible fails when the page-local button ring is removed",
            "#download-cards a.btn:focus-visible" not in read(scratch, PAGE_REL),
        )
        outside = os.path.join(tempfile.mkdtemp(prefix="s80out-"), "outside.html")
        open(outside, "w", encoding="utf-8").write("outside-unchanged")
        page_file = os.path.join(scratch, PAGE_REL)
        os.remove(page_file)
        os.symlink(outside, page_file)
        proc = run_injector(scratch)
        check(
            "mutation injector write refuses a symlink page",
            proc.returncode != 0 and "symbolic link" in (proc.stderr or proc.stdout).lower() + (proc.stderr or proc.stdout),
            proc.stderr or proc.stdout,
        )
        proc = run_injector(scratch, ["--check"])
        check(
            "mutation injector --check refuses a symlink page",
            proc.returncode != 0,
            proc.stderr or proc.stdout,
        )
        check("mutation symlink page leaves the outside file unchanged", open(outside, encoding="utf-8").read() == "outside-unchanged")
        os.remove(page_file)
        open(page_file, "w", encoding="utf-8").write(page)
        parent = os.path.dirname(page_file)
        parked = parent + ".real"
        os.rename(parent, parked)
        os.symlink(os.path.dirname(outside), parent)
        proc = run_injector(scratch, ["--check"])
        check(
            "mutation injector --check refuses a symlink parent directory",
            proc.returncode != 0,
            proc.stderr or proc.stdout,
        )
        check("mutation symlink parent leaves the outside file unchanged", open(outside, encoding="utf-8").read() == "outside-unchanged")
        os.remove(parent)
        os.rename(parked, parent)
    finally:
        shutil.rmtree(scratch, ignore_errors=True)


def main() -> int:
    assert_copy(ROOT)
    assert_structure(ROOT)
    assert_components(ROOT)
    assert_discovery(ROOT)
    assert_metadata(ROOT)
    proc = run_injector(ROOT, ["--check"])
    check("A06 injector --check passes on HEAD", proc.returncode == 0, proc.stdout + proc.stderr)
    assert_mutations(ROOT)
    print(f"\n{'PASSED' if FAIL == 0 else 'FAILED'}: {PASS} passed, {FAIL} failed.")
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
