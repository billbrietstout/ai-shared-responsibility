#!/usr/bin/env python3
"""Acceptance checks for the seven OWASP Agentic threat rows.

AC-B1-06 through AC-B1-16, plus the presentation checks that can run
without a screen reader. The seven rows are the only new threat ids.
"""

import copy
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "build"))
sys.path.insert(0, str(ROOT / "scripts"))

from generate_threat_entries import NOT_RECORDED, render  # noqa: E402
from generate_threat_sources import apply  # noqa: E402
from risk_obligation_links import derived_control_rows, link_problem  # noqa: E402

THREATS_PATH = ROOT / "data" / "threats.json"
PAGE_PATH = ROOT / "framework" / "attack-inventory" / "index.html"
FIXTURE = ROOT / "scripts" / "fixtures" / "threat-ids.txt"
START = "<!-- threat-entries:start -->"
END = "<!-- threat-entries:end -->"

AGENTIC_IDS = (
    "agentict1",
    "agentict3",
    "agentict7",
    "agentict8",
    "agentict10",
    "agentict11",
    "agentict17",
)
PRIMARY = {
    "agentict1": ("L2", ["L2", "L3"]),
    "agentict3": ("L3", ["L1", "L3", "L4"]),
    "agentict7": ("L3", ["L1", "L3", "L4"]),
    "agentict8": ("L2", ["L2", "L4"]),
    "agentict10": ("L3", ["L1", "L3"]),
    "agentict11": ("L3", ["L3", "L4"]),
    "agentict17": ("L5", ["L1", "L3", "L4", "L5"]),
}
# The 80 pre-existing articles after the authorized Site ID wording.
# Restoring "Site draft ID" and "draft Shared Responsibility" matches develop 5ecba05.
# After merging S74, the only difference from develop is S84 converting
# common-control Relationship Map hrefs from ?control= to #state=control=.
# S87 adds rel="noopener noreferrer" to external links in the generated rows.
BASELINE_ARTICLES_SHA = "80f96668169e23c59d279388dcaecd21fdfd20b30f114b20c193d3eedabbc688"
DELIBERATION = (
    "Alternative for the Data Architect",
    "pending Bill",
    "appearing first",
    "primacy",
    "Data Architect",
    "GPT-6",
    "deliberation",
    "rule 6",
)
GAPS = (
    "Runtime deception detection and independent verification of claimed versus observed outcomes.",
    "Existing mapped controls do not explicitly require independently verifiable attribution, integrity, ordering and completeness of agent execution evidence across trust boundaries.",
    "Approval-request volume, reviewer workload and degraded oversight effectiveness.",
    "Existing mapped controls do not explicitly require isolated execution of AI-generated code, execution-environment privilege restrictions, or containment of unauthorized effects within the code-execution environment.",
)
PUBLISHED = (
    THREATS_PATH,
    PAGE_PATH,
    ROOT / "ontology" / "nodes.json",
    ROOT / "ontology" / "edges.json",
    ROOT / "export" / "framework.json",
    ROOT / "export" / "ontology.json",
    ROOT / "ids.json",
    ROOT / "thresholds" / "gap-register.json",
)
SECTORS = (
    "finance",
    "healthcare",
    "insurance",
    "public-sector",
    "defense",
    "manufacturing",
    "common",
)

failed = 0


def check(name, cond, detail=""):
    global failed
    if cond:
        print("PASS " + name)
    else:
        failed += 1
        print("FAIL " + name + ((" " + detail) if detail else ""))


def sha(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def articles(page):
    region_match = re.search(re.escape(START) + r"\n(.*)\n[ \t]*" + re.escape(END), page, re.S)
    region = region_match.group(1) if region_match else ""
    found = re.findall(r'<article class="threat-entry" id="([^"]+)">(.*?)</article>', region, re.S)
    return region, {article_id: body for article_id, body in found}


def risk_owner_hits(obj, found):
    if isinstance(obj, dict):
        if obj.get("rel") == "risk_owner" and "agentict" in str(obj.get("source", "")):
            found.append(str(obj.get("source")))
        for value in obj.values():
            risk_owner_hits(value, found)
    elif isinstance(obj, list):
        for item in obj:
            risk_owner_hits(item, found)


def main():
    data = json.loads(THREATS_PATH.read_text(encoding="utf-8"))
    threats = data["threats"]
    by_id = {record["id"]: record for record in threats}
    frozen = [line for line in FIXTURE.read_text(encoding="utf-8").splitlines() if line]
    page = PAGE_PATH.read_text(encoding="utf-8")
    region, found = articles(page)
    index = ((data.get("sources") or {}).get("owasp_agentic_threats") or {}).get("artifact_threat_index") or {}

    names_ok = True
    for record_id in AGENTIC_IDS:
        record = by_id.get(record_id)
        external_id = ((record or {}).get("source") or {}).get("external_id")
        if not record or index.get(external_id) != record.get("name"):
            names_ok = False
    check("AC-B1-06 seven names match the stored catalog threat index", names_ok and len(index) >= 7)

    family = (data.get("sources") or {}).get("owasp_agentic_threats") or {}
    provenance_ok = True
    for record_id in AGENTIC_IDS:
        source = by_id[record_id]["source"]
        version = family.get("version") or ""
        catalog_version = version if str(version).startswith("v") else "v" + str(version)
        if (
            source.get("authority") != "OWASP Agentic Security Initiative"
            or source.get("authority_kind") != "external-catalog"
            or source.get("external_id") not in index
            or source.get("catalog_version") != catalog_version
            or source.get("url") != family.get("url")
            or source.get("link_mode") != "link"
            or source.get("title") != family.get("name")
            or source.get("expected_final_prefix") != family.get("url")
        ):
            provenance_ok = False
    regenerated = copy.deepcopy(data)
    apply(regenerated)
    regenerated_ok = all(
        regenerated["threats"][i]["source"] == record["source"]
        and regenerated["threats"][i]["site_entry"] == record["site_entry"]
        for i, record in enumerate(threats)
        if record["id"] in AGENTIC_IDS
    )
    check(
        "AC-B1-07 regeneration preserves external authority, id, version, and provenance",
        provenance_ok and regenerated_ok,
    )

    assignment_keys = ("accountability", "accountability_status")
    json_clean = all(
        not any(key in by_id[record_id] for key in assignment_keys)
        for record_id in AGENTIC_IDS
    )
    html_clean = True
    for record_id in AGENTIC_IDS:
        body = found.get(record_id, "")
        if "accountable_persona" in body or "accountable_party" in body or "legacy-derived-summary" in body:
            html_clean = False
        if "Accountable persona" in body or "Accountable party" in body:
            html_clean = False
    export_hits = []
    for rel in (
        ROOT / "ontology" / "edges.json",
        ROOT / "export" / "ontology.json",
        ROOT / "export" / "framework.json",
    ):
        if rel.is_file():
            risk_owner_hits(json.loads(rel.read_text(encoding="utf-8")), export_hits)
    check(
        "AC-B1-08 no inherited accountability on the seven rows, their HTML, or exports",
        json_clean and html_clean and not export_hits,
        " ".join(export_hits[:4]),
    )

    ids_doc = json.loads((ROOT / "ids.json").read_text(encoding="utf-8"))
    known_ids = {row["id"] for row in ids_doc["ids"]}
    moral = json.loads((ROOT / "data" / "moral-regulatory-hierarchy.json").read_text(encoding="utf-8"))
    known_reqs = {row["id"] for row in moral["requirements"]}
    controls = {}
    for sector in SECTORS:
        doc = json.loads((ROOT / "data" / f"{sector}-controls.json").read_text(encoding="utf-8"))
        for control in doc["controls"]:
            controls[f"srf.control.{sector}.{control['id']}"] = control
    missing_ids = []
    for record_id in AGENTIC_IDS:
        record = by_id[record_id]
        for control_id in record["related_controls"]:
            if control_id not in controls or control_id not in known_ids:
                missing_ids.append(control_id)
        for link in record["obligations"]:
            requirement = link["requirement"]
            if requirement not in known_reqs or f"ext.requirement.{requirement}" not in known_ids:
                missing_ids.append(requirement)
    check("AC-B1-09 every related control and obligation resolves", not missing_ids, " ".join(missing_ids[:6]))

    allowed = derived_control_rows(ROOT)
    provenance_problems = []
    for record in (by_id[record_id] for record_id in AGENTIC_IDS):
        for link in record["obligations"]:
            problem = link_problem(link, record, allowed)
            if problem:
                provenance_problems.append(f"{record['id']}:{problem}")
            elif link.get("basis") != "derived_via_control":
                provenance_problems.append(f"{record['id']}:basis")
    check(
        "AC-B1-10 every derived obligation keeps its control citation",
        not provenance_problems,
        " ".join(provenance_problems[:6]),
    )

    scope_ok = True
    scope_seen = False
    for record_id in AGENTIC_IDS:
        for control_id in by_id[record_id]["related_controls"]:
            parts = control_id.split(".")
            if len(parts) != 4 or parts[0] != "srf" or parts[1] != "control":
                scope_ok = False
                continue
            sector = parts[2]
            control = controls.get(control_id) or {}
            models = control.get("operating_models") or []
            if sector != "common":
                scope_seen = True
                if sector not in SECTORS or not models:
                    scope_ok = False
    check(
        "AC-B1-11 sector and operating-model scope stays on the control records",
        scope_ok and scope_seen,
    )

    layers_ok = all(
        by_id[record_id]["srf_layer"] == primary
        and by_id[record_id]["affected_layers"] == affected
        and primary in affected
        for record_id, (primary, affected) in PRIMARY.items()
    )
    check("AC-B1-12 approved primary layers and affected layers stay as decided", layers_ok)

    rationale_hits = []
    for record_id in AGENTIC_IDS:
        rationale = by_id[record_id].get("layer_rationale") or ""
        visible = found.get(record_id, "")
        for phrase in DELIBERATION:
            if phrase in rationale or phrase in visible:
                rationale_hits.append(record_id + ":" + phrase)
        if "`" in rationale or "`" in visible:
            rationale_hits.append(record_id + ":backtick")
        if "data/" in rationale or "data/" in visible:
            rationale_hits.append(record_id + ":data/")
    check("AC-B1-13 published layer rationales have no internal deliberation", not rationale_hits, " ".join(rationale_hits[:4]))

    published = []
    for path in PUBLISHED:
        if path.is_file():
            published.append(path.read_text(encoding="utf-8"))
    published_text = "\n".join(published)
    gap_hits = [gap for gap in GAPS if gap in published_text]
    gap_ids = [record["id"] for record in threats if str(record["id"]).startswith("gap-")]
    check(
        "AC-B1-14 provisional coverage gaps are not research-gap records",
        not gap_hits and not gap_ids,
        " ".join(gap_hits[:2]),
    )

    frozen_set = set(frozen)
    kept = [found[record_id] for record_id in sorted(frozen_set) if record_id in found]
    article_blob = "\n".join(
        f'<article class="threat-entry" id="{record_id}">{found[record_id]}</article>'
        for record_id in sorted(frozen_set)
        if record_id in found
    )
    check(
        "AC-B1-15 the pre-existing threat entries match the authorized baseline",
        len(kept) == len(frozen) and sha(article_blob) == BASELINE_ARTICLES_SHA,
    )

    again = render(copy.deepcopy(data))
    first = render(data)
    second_pass = copy.deepcopy(regenerated)
    apply(second_pass)
    proc_sources = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "generate_threat_sources.py"), "--check"],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    proc_entries = subprocess.run(
        [sys.executable, str(ROOT / "build" / "generate_threat_entries.py"), "--check"],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    check(
        "AC-B1-16 identical inputs produce identical artifacts",
        first == again
        and regenerated["threats"] == second_pass["threats"]
        and proc_sources.returncode == 0
        and proc_entries.returncode == 0,
        proc_sources.stderr.strip() or proc_entries.stderr.strip(),
    )

    check("presentation: the page has no empty definition values", "<dd></dd>" not in page)
    impact_re = re.compile(r"<dt>Impact</dt>\s*<dd>" + re.escape(NOT_RECORDED) + r"</dd>")
    surface_re = re.compile(r"<dt>Attack surface</dt>\s*<dd>" + re.escape(NOT_RECORDED) + r"</dd>")
    presented = True
    for record_id in AGENTIC_IDS:
        body = found.get(record_id, "")
        if len(impact_re.findall(body)) != 1 or len(surface_re.findall(body)) != 1:
            presented = False
        if "OWASP Agentic Security Initiative" not in body or "CoSAI" in body:
            presented = False
    threat_text = THREATS_PATH.read_text(encoding="utf-8")
    rows_have_fields = any("impact" in by_id[record_id] or "attack_surface" in by_id[record_id] for record_id in AGENTIC_IDS)
    check(
        "presentation: empty Impact and Attack surface render Not recorded from the template",
        presented and NOT_RECORDED not in threat_text and not rows_have_fields,
    )

    print("FAIL " + str(failed) if failed else "All Agentic B1 checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
