#!/usr/bin/env python3
"""S70 OpenCRE crosswalk research page, download, and checklist tests."""
from __future__ import annotations

import csv
import hashlib
import io
import json
import os
import re
import sys
from html.parser import HTMLParser

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import roca_opencre_lib as lib  # noqa: E402

FAIL = 0
PASS = 0
G10_NAME = "working_" + "internal_gap_status"
PAGE_REL = "eval/opencre-crosswalk/index.html"
JSON_REL = "export/roca-opencre-crosswalk.json"
CSV_REL = "export/roca-opencre-crosswalk.csv"
EXPERIMENT_REL = "export/roca-opencre-retrieval-experiment.json"
EXPERIMENT_SHA256 = "4bb5b03483c2fdc18f0884f53ef16e8e31548f06635bd546e839681d159026a2"
JSON_SHA256 = "812a6917c7125fd9471bdd326c24290657c0833de915ff48ef2000a390885338"
HELD_QUEUE_SHA256 = "58f00c0219a72545951a6c6ade87c1946fd96a82e33275213ab485bfab481d60"
PRIVATE_PATHS = ("/" + "opt/", "/" + "cursor/", "/" + "workspace/")
HOOKS = (
    "evidence-limits",
    "on-this-page",
    "live-status",
    "methodology",
    "reviewed-dataset",
    "historical-experiment",
    "historical-results",
    "limitations",
    "downloads",
    "public-check",
    "reviewer-disclosure",
    "instrument-counts",
    "results-lead",
    "metric-definitions",
    "stat-records",
    "stat-verified-records",
    "stat-verified-links",
    "stat-proposed",
    "stat-no-fit",
    "stat-pending",
    "inventory-table",
    "snapshot-facts",
    "results-all-wave1",
    "results-common-controls",
    "results-priority-obligations",
    "review-added",
    "review-audit",
    "bridge-summary",
    "bridge-by-standard",
    "download-cards",
    "reproduction",
)


def check(name: str, cond: bool, detail: str = "") -> None:
    global FAIL, PASS
    if cond:
        PASS += 1
        print("PASS " + name)
    else:
        FAIL += 1
        print("FAIL " + name + ((" " + detail) if detail else ""))


def sha256_file(rel: str) -> tuple[int, str]:
    data = open(os.path.join(ROOT, rel), "rb").read()
    return len(data), hashlib.sha256(data).hexdigest()


def strip_tags(html: str) -> str:
    return re.sub(r"<[^>]+>", " ", html)


class IdCollector(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.ids: set[str] = set()

    def handle_starttag(self, tag, attrs):
        found = dict(attrs).get("id")
        if found:
            self.ids.add(found)


def element_text(html: str, element_id: str) -> str:
    pattern = re.compile(
        r'id="' + re.escape(element_id) + r'"[^>]*>(.*?)</(?:p|section|aside|nav|h2|h3|dl|table|li|div|ul)>',
        re.S,
    )
    match = pattern.search(html)
    if not match:
        return ""
    return re.sub(r"\s+", " ", strip_tags(match.group(1))).strip()


def section_html(html: str, element_id: str, next_id: str) -> str:
    start = html.find('id="' + element_id + '"')
    if start < 0:
        return ""
    end = html.find('id="' + next_id + '"', start + 1) if next_id else len(html)
    if end < 0:
        end = len(html)
    return html[start:end]


def field_positions(value: str) -> list[str]:
    return value.split(lib.CSV_LIST_SEP)


def main() -> int:
    page_path = os.path.join(ROOT, PAGE_REL)
    page = open(page_path, encoding="utf-8").read()
    crosswalk = json.load(open(os.path.join(ROOT, JSON_REL), encoding="utf-8"))
    experiment = json.load(open(os.path.join(ROOT, EXPERIMENT_REL), encoding="utf-8"))
    csv_text = open(os.path.join(ROOT, CSV_REL), encoding="utf-8", newline="").read()

    collector = IdCollector()
    collector.feed(page)
    for hook in HOOKS:
        check("DOM hook #" + hook, hook in collector.ids)

    check("M1: no form", "<form" not in page.lower())
    check("M1: no input", "<input" not in page.lower())
    check("M1: no select", "<select" not in page.lower())
    check("M1: no textarea", "<textarea" not in page.lower())
    scripts = re.findall(r"<script\b[^>]*>", page, re.I)
    allowed_scripts = 0
    for tag in scripts:
        lower = tag.lower()
        if (
            'type="application/ld+json"' in lower
            or 'src="/shared/components.js"' in tag
            or 'src="/shared/url-state.js' in tag
            or 'src="/eval/opencre-crosswalk/scroll-hints.js?v=s106-1"' in tag
        ):
            allowed_scripts += 1
        else:
            check("M1: unexpected script", False, tag)
    check("M1: only JSON-LD, url-state, shared components, and scroll-hints script", allowed_scripts == 4, str(scripts))
    hrefs = re.findall(r'href="([^"]*)"', page)
    check("M1: no query-string hrefs", all("?" not in href for href in hrefs), str([h for h in hrefs if "?" in h]))
    check("M1: page has no G10 field", G10_NAME not in page)
    check("M1: CSV has no G10 field", G10_NAME not in csv_text)
    check("M1: experiment JSON has no G10 field", G10_NAME not in json.dumps(experiment))
    for rel, blob in (
        (PAGE_REL, page),
        (CSV_REL, csv_text),
        (EXPERIMENT_REL, open(os.path.join(ROOT, EXPERIMENT_REL), encoding="utf-8").read()),
    ):
        for needle in PRIVATE_PATHS:
            check("M1: " + rel + " has no " + needle, needle not in blob)
        check("M1: " + rel + " has no em dash", "\u2014" not in blob)
        check("M1: " + rel + " has no en dash", "\u2013" not in blob)
    check("M1: experiment JSON is aggregate metrics", "candidate_rows" not in json.dumps(experiment.get("results", {})))
    check("M1: experiment JSON has input hashes", "inputs" in experiment and "sha256" in json.dumps(experiment["inputs"]))

    check("M2: page omits internal experiment script name", "run_retrieval_experiment.py" not in page)
    check("M2: page omits internal python3 run_", "python3 run_" not in page)
    check("M2: public-check links live JSON", "/export/roca-opencre-crosswalk.json" in element_text(page, "public-check") or 'href="/export/roca-opencre-crosswalk.json"' in page)
    check("M2: public-check links experiment JSON", 'href="/export/roca-opencre-retrieval-experiment.json"' in page)
    held_hrefs = [h for h in hrefs if "candidates.json" in h or "opencre-crosswalk/candidates" in h]
    check("M2: no href to held review queue", held_hrefs == [], str(held_hrefs))
    check("M2: held queue named by hash only", HELD_QUEUE_SHA256 in page)
    check("M2: held queue path is not on the page", ".github/opencre-crosswalk/candidates.json" not in page)

    historical = re.sub(r"\s+", " ", strip_tags(section_html(page, "historical-results", "limitations")))
    check("M3: Wave 1 (174 records) scope", "Wave 1 (174 records)" in historical)
    check("M3: does not describe Wave 2", "They do not describe Wave 2." in historical)
    disclosure = element_text(page, "reviewer-disclosure")
    check("M3: reviewers saw the candidate queue", "reviewers saw the candidate queue" in disclosure)
    check("M3: all 27 records disclosure", "all 27 records" in disclosure)
    check("M3: no all-513 experiment claim", "results for all 513" not in page.lower())

    instrument = page[page.find('id="instrument-counts"'):page.find('id="inventory-table"')]
    instrument_rows = len(re.findall(r"<tr>", instrument)) - 1
    check("L1: instrument table has 14 body rows", instrument_rows == 14, str(instrument_rows))
    check("L1: instrument total is 133", ">133<" in instrument)
    lead = element_text(page, "results-lead")
    check(
        "L1: results-lead exact sentence",
        lead == "The stored queue missed 169 of 252 links that reviewers kept.",
        lead,
    )
    check("L1: recall is the share found", "Recall is the share found" in page)
    check("L1: recall column header", "Micro recall (share found)" in page)
    check(
        "L1: instruments are not a parenthetical run",
        "NIST AI RMF 54, EU AI Act 29" not in page,
    )

    json_bytes, json_hash = sha256_file(JSON_REL)
    csv_bytes, csv_hash = sha256_file(CSV_REL)
    exp_bytes, exp_hash = sha256_file(EXPERIMENT_REL)
    check("live JSON SHA-256 is unchanged", json_hash == JSON_SHA256)
    check("experiment JSON SHA-256 is pinned historical file", exp_hash == EXPERIMENT_SHA256)
    check("page JSON size", f"{json_bytes} bytes" in page)
    check("page JSON hash", json_hash in page)
    check("page CSV size", f"{csv_bytes} bytes" in page)
    check("page CSV hash", csv_hash in page)
    check("page experiment size", f"{exp_bytes} bytes" in page)
    check("page experiment hash", exp_hash in page)

    by_status = crosswalk["coverage_summary"]["by_status"]
    check("live counts 513", element_text(page, "stat-records").startswith("513"))
    check("live verified records 444", by_status["verified"] == 444)
    check("page verified records 444", element_text(page, "stat-verified-records").startswith("444"))
    check("page verified links 758", element_text(page, "stat-verified-links").startswith("758"))
    check("page proposed 0", element_text(page, "stat-proposed").startswith("0"))
    check("page no-fit 66", element_text(page, "stat-no-fit").startswith("66"))
    check("page pending 3", element_text(page, "stat-pending").startswith("3"))
    check("dataset_version 1.3.0", crosswalk["dataset_version"] == "1.3.0")
    check("live heading names 1.3.0", "dataset version 1.3.0" in page.lower())
    live_status = page[page.find('id="live-status"'):page.find('id="methodology"')]
    check("live status does not show 1.0.0 as current", "1.0.0" not in live_status)
    check("Research Lead is the verifier", "Verified by Research Lead on 2026-12-26 (252 of 252 links) and on 2026-12-31 (506 of 506 links)." in page)
    owner_row = "Approved by Bill Stout." in page
    check("Bill Stout appears in owner approval", owner_row)
    check("page omits pending-sign-off wording", "pending Bill Stout sign-off" not in page)
    check("page omits until-sign-off wording", "no link is verified until Bill Stout signs off" not in page)
    check("Wave 2 proposed links are labeled Proposed - unverified", "Proposed - unverified" in live_status)
    check("independence sentence", "Correspondence claims are site interpretation." in page)
    check("canonical URL", 'rel="canonical" href="https://aisharedresponsibility.com/eval/opencre-crosswalk/"' in page)
    check("CSP present", "Content-Security-Policy" in page)
    check("llm canonical id", 'content="srf.page.eval-opencre-crosswalk"' in page)
    check("site-nav current tools", '<site-nav current="tools"></site-nav>' in page)
    check("main landmark", 'id="main"' in page and 'class="page-body"' in page)
    check("live vs historical badges", 'data-status-scope="live"' in page and 'data-status-scope="historical"' in page)
    check("CSV card aligned-order note", "A missing value leaves an empty position, so the lists stay aligned." in page)

    cell_rule = re.search(
        r"\.s70-table th\s*,\s*\.s70-table td\s*\{([^}]*)\}",
        page,
    )
    cell_css = cell_rule.group(1) if cell_rule else ""
    check(
        "S79: ordinary table cells do not set overflow-wrap anywhere",
        "overflow-wrap: anywhere" not in cell_css,
        cell_css.strip(),
    )
    check(
        "S79: hashes wrap inside code",
        re.search(r"\.s70-table code\s*\{[^}]*overflow-wrap:\s*anywhere", page) is not None,
    )
    check(
        "S79: .s70-scroll sets overflow-x auto",
        re.search(r"\.s70-scroll\s*\{[^}]*overflow-x:\s*auto", page) is not None,
    )
    check(
        "S79: .s70-scroll sets max-width 100%",
        re.search(r"\.s70-scroll\s*\{[^}]*max-width:\s*100%", page) is not None,
    )

    class ControlLabels(HTMLParser):
        def __init__(self) -> None:
            super().__init__()
            self.stack: list[tuple[str, str | None]] = []
            self.buf: list[str] = []
            self.current_label: str | None = None
            self.mismatches: list[str] = []

        def handle_starttag(self, tag, attrs):
            attrs_d = dict(attrs)
            if tag in ("a", "button"):
                self.stack.append((tag, attrs_d.get("aria-label")))
                if attrs_d.get("aria-label") is not None:
                    self.current_label = attrs_d["aria-label"]
                    self.buf = []
            elif self.current_label is not None:
                self.stack.append((tag, None))

        def handle_endtag(self, tag):
            if not self.stack:
                return
            open_tag, label = self.stack[-1]
            if open_tag != tag:
                return
            self.stack.pop()
            if label is None:
                return
            visible = re.sub(r"\s+", " ", "".join(self.buf)).strip()
            if visible and visible.lower() not in label.lower():
                self.mismatches.append(visible + " vs " + label)
            self.current_label = None
            self.buf = []

        def handle_data(self, data):
            if self.current_label is not None:
                self.buf.append(data)

    labels = ControlLabels()
    labels.feed(page)
    check("S79: every a/button aria-label contains visible text", labels.mismatches == [], str(labels.mismatches))

    threat_html = open(os.path.join(ROOT, "tools", "threat-model", "index.html"), encoding="utf-8").read()
    threat_meta = []
    for tag in re.findall(r"<meta\b[^>]*>", threat_html, re.I):
        if re.search(r'\bname=["\']description["\']', tag, re.I) or re.search(
            r'\bproperty=["\']og:description["\']', tag, re.I
        ) or re.search(r'\bname=["\']twitter:description["\']', tag, re.I):
            content = re.search(r'\bcontent=["\']([^"\']*)["\']', tag, re.I)
            if content:
                threat_meta.append(content.group(1))
    check("S79: Threat Model has page descriptions", bool(threat_meta))
    check(
        "S79: Threat Model meta says every owner is an example",
        all("Every owner is an example." in value for value in threat_meta),
        str(threat_meta),
    )
    check(
        "S79: Threat Model meta does not say placeholder",
        all("Every owner is a placeholder" not in value for value in threat_meta),
        str(threat_meta),
    )

    rows = list(csv.reader(io.StringIO(csv_text)))
    data_rows = rows[1:]
    check("L2: 827 CSV data rows", len(data_rows) == 827, str(len(data_rows)))
    empty_cre = sum(1 for row in data_rows if row[lib.CSV_COLUMNS.index("cre_id")] == "")
    check("L2: 69 unmapped CSV rows", empty_cre == 69, str(empty_cre))
    name_i = lib.CSV_COLUMNS.index("anchor_standard_names")
    sec_i = lib.CSV_COLUMNS.index("anchor_section_ids")
    via_i = lib.CSV_COLUMNS.index("via_controls")
    src_i = lib.CSV_COLUMNS.index("source_id")
    cre_i = lib.CSV_COLUMNS.index("cre_id")
    aligned = True
    round_trip = False
    by_key = {
        (rec["source_id"], mapping["cre_id"]): mapping
        for rec in crosswalk["records"]
        for mapping in rec.get("mappings") or []
    }
    for row in data_rows:
        names = field_positions(row[name_i]) if row[name_i] or row[sec_i] or row[via_i] else []
        sections = field_positions(row[sec_i]) if names else []
        vias = field_positions(row[via_i]) if names else []
        if names and not row[via_i]:
            vias = [""] * len(names)
        if names and not row[sec_i]:
            sections = [""] * len(names)
        if not (len(names) == len(sections) == len(vias)):
            aligned = False
            break
        if row[cre_i]:
            mapping = by_key[(row[src_i], row[cre_i])]
            expected = lib.aligned_anchor_fields(mapping)
            if (row[name_i], row[sec_i], row[via_i]) != expected:
                aligned = False
                break
            standards = mapping.get("shared_standards") or []
            if len(standards) == 4:
                json_names = [item.get("standard_name") or "" for item in standards]
                json_secs = [item.get("standard_section_id") or "" for item in standards]
                json_vias = [item.get("via_control") or "" for item in standards]
                round_trip = names == json_names and sections == json_secs and vias == json_vias
    check("L2: aligned anchor positions", aligned)
    check("L2: 4-anchor record round-trips in order", round_trip)

    generated = lib.build_crosswalk_csv(crosswalk)
    check("L2: two CSV builds are byte-identical", generated == csv_text == lib.build_crosswalk_csv(crosswalk))

    sitemap = open(os.path.join(ROOT, "sitemap.xml"), encoding="utf-8").read()
    llms = open(os.path.join(ROOT, "llms.txt"), encoding="utf-8").read()
    llms_full = open(os.path.join(ROOT, "llms-full.txt"), encoding="utf-8").read()
    changelog = open(os.path.join(ROOT, "changelog", "index.html"), encoding="utf-8").read()
    index = json.load(open(os.path.join(ROOT, "data", "index.json"), encoding="utf-8"))
    catalog = list(index.get("files") or []) + list(index.get("exports") or [])
    urls = {entry.get("url") for entry in catalog}
    check("sitemap lists research page", "https://aisharedresponsibility.com/eval/opencre-crosswalk/" in sitemap)
    check("sitemap lists CSV", "https://aisharedresponsibility.com/export/roca-opencre-crosswalk.csv" in sitemap)
    check("sitemap lists experiment JSON", "https://aisharedresponsibility.com/export/roca-opencre-retrieval-experiment.json" in sitemap)
    check("llms.txt lists research page", "/eval/opencre-crosswalk/" in llms)
    check("llms.txt has live 1.3.0 counts", "444 verified records with 758 verified links, 0 proposed" in llms)
    check("llms-full.txt lists research page", "/eval/opencre-crosswalk/" in llms_full)
    check("changelog links research page", "/eval/opencre-crosswalk/" in changelog)
    check("data index lists CSV", "https://aisharedresponsibility.com/export/roca-opencre-crosswalk.csv" in urls)
    check("data index lists experiment JSON", "https://aisharedresponsibility.com/export/roca-opencre-retrieval-experiment.json" in urls)
    related = [
        entry.get("related_page")
        for entry in catalog
        if entry.get("file") in (
            "roca-opencre-mappings.json",
            "export/roca-opencre-crosswalk.json",
            "export/roca-opencre-crosswalk.csv",
            "export/roca-opencre-retrieval-experiment.json",
        )
    ]
    check(
        "data index related_page points at research page",
        all(page_url == "https://aisharedresponsibility.com/eval/opencre-crosswalk/" for page_url in related) and len(related) == 4,
        str(related),
    )
    check("historical experiment dataset_inventory still 1.0.0", experiment["dataset_inventory"]["live_develop_dataset_version"] == "1.0.0")
    check("historical experiment still marks proposed 252", experiment["dataset_inventory"]["review_status"]["proposed"] == 252)

    print(f"\n{'PASSED' if FAIL == 0 else 'FAILED'}: {PASS} passed, {FAIL} failed.")
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
