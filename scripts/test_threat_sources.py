#!/usr/bin/env python3
"""Locks the threat id set and the generated source blocks."""

import hashlib
import json
import re
import subprocess
import sys
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
THREATS_PATH = ROOT / "data" / "threats.json"
IDS_PATH = ROOT / "ids.json"
SCHEMA_PATH = ROOT / "schemas" / "threats.schema.json"
FIXTURE = ROOT / "scripts" / "fixtures" / "threat-ids.txt"

ID_CONVENTION_SHA = "c2c2fa172dcce2b93483f2f08208075778d7e33cf2c8c08580afeb2f5031e70a"
# Full pre-existing records, in file order, from develop before the seven Agentic rows.
BASELINE_EIGHTY_SHA = "dd4aa83e194d9a4cb01195e82286802a5ccab3d68b075821e68a434f9c8f6517"
# Header without threats, count, and layer_counts. The Agentic source family is removed before hashing.
BASELINE_HEADER_SHA = "cd0cdea58d14ef7c147d0d11e16f9451c417d2e5b71f317d0054e8f4b160bfa5"
AGENTIC_IDS = (
    "agentict1",
    "agentict3",
    "agentict7",
    "agentict8",
    "agentict10",
    "agentict11",
    "agentict17",
)
STOP_ID = "stopnoncompliance"

ALLOWED = ("owaspai.org", "genai.owasp.org", "nsa.gov", "nist.gov", "arxiv.org")
SITE_RECORD = "https://aisharedresponsibility.com/data/threats.json"
NSA_URL = (
    "https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/"
    "Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/"
)
NIST_URL = "https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security"
NSA_ARCHIVE = (
    "http://web.archive.org/web/20261212082130/"
    "https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/"
    "Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/"
)
NIST_ARCHIVE = (
    "http://web.archive.org/web/20261212090137/"
    "https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security"
)
LABEL_NOTE = (
    "This slug is not an external catalog id. "
    "Its name is an SRF label for the sourced risk."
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


def host_ok(url):
    host = (urllib.parse.urlsplit(url).hostname or "").lower()
    if host == "aisharedresponsibility.com" or host.endswith(".aisharedresponsibility.com"):
        return False
    return any(host == allowed or host.endswith("." + allowed) for allowed in ALLOWED)


def main():
    data = json.loads(THREATS_PATH.read_text(encoding="utf-8"))
    threats = data["threats"]
    ids = [t["id"] for t in threats]
    frozen = [line for line in FIXTURE.read_text(encoding="utf-8").splitlines() if line]
    frozen_set = set(frozen)
    extra = sorted(set(ids) - frozen_set)
    check("threat ids are unique", len(ids) == len(set(ids)))
    check("count matches the rows", data.get("count") == len(threats))
    check("frozen threat ids are still present", frozen_set <= set(ids) and len(frozen) == len(frozen_set))
    check("the added threat ids are the seven Agentic rows and stopnoncompliance", extra == sorted(list(AGENTIC_IDS) + [STOP_ID]))
    check("id_convention was not edited", sha(data["id_convention"]) == ID_CONVENTION_SHA)
    check("id_convention documents the ailiteracy slug", "ailiteracy" in data["id_convention"])

    baseline = [t for t in threats if t["id"] in frozen_set]
    record_blob = json.dumps(baseline, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    check(
        "the pre-existing threat records match the authorized baseline",
        len(baseline) == len(frozen) and sha(record_blob) == BASELINE_EIGHTY_SHA,
    )
    header = {k: v for k, v in data.items() if k not in ("threats", "count", "layer_counts")}
    sources = dict(header.get("sources") or {})
    sources.pop("owasp_agentic_threats", None)
    header["sources"] = sources
    meta_blob = json.dumps(header, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    check(
        "catalog header other than counts and the Agentic family matches the authorized baseline",
        sha(meta_blob) == BASELINE_HEADER_SHA,
    )

    frozen_modes = {}
    new_modes = {}
    for record in threats:
        mode = record["source"]["link_mode"]
        bucket = frozen_modes if record["id"] in frozen_set else new_modes
        bucket[mode] = bucket.get(mode, 0) + 1
    check(
        "pre-existing rows keep 31 catalog links, 3 labelled links, and 46 site entries",
        frozen_modes == {"link": 31, "link-labelled": 3, "site-entry-labelled": 46},
    )
    check(
        "the added rows are seven catalog links and one labelled paper link",
        new_modes == {"link": 7, "link-labelled": 1},
        str(new_modes),
    )

    agentic_url = ((data.get("sources") or {}).get("owasp_agentic_threats") or {}).get("url")
    copied = True
    allow = True
    site_labels = 0
    for record in threats:
        source = record["source"]
        url = source["url"]
        copied_from_row = url in (record.get("ai_exchange"), record.get("dsgai"), record.get("source_url"))
        copied_from_agentic = (
            source.get("authority") == "OWASP Agentic Security Initiative" and url == agentic_url
        )
        if url is not None and not copied_from_row and not copied_from_agentic:
            copied = False
        if url is not None and not host_ok(url):
            allow = False
        if source["authority_kind"] == "srf-label":
            site_labels += 1
            if source["link_mode"] == "link":
                copied = False
    expected_labels = sum(1 for record in threats if record["source"]["authority_kind"] == "srf-label")
    check("source.url is copied from an existing field or the Agentic catalog", copied)
    check("every linked URL is on an allowlisted host", allow)
    check("site-label rows are not an unlabelled link", site_labels == expected_labels)

    by_id = {t["id"]: t for t in threats}
    for tid in ("harvestnowdecryptlater", "irreplaceablesignatures"):
        source = by_id[tid]["source"]
        check(
            tid + " is a labelled NSA link",
            source["link_mode"] == "link-labelled"
            and source["url"] == NSA_URL
            and source["url"] == by_id[tid]["source_url"]
            and source["retrieved"] == "2026-12-14"
            and source["archive_url"] == NSA_ARCHIVE
            and source["title"] == "NSA press release, December 2, 2026",
        )
    stop = by_id[STOP_ID]
    check(
        "stopnoncompliance is a labelled arXiv link with published_source provenance",
        stop["source"]["link_mode"] == "link-labelled"
        and stop["source"]["url"] == "https://arxiv.org/abs/2602.14135"
        and stop["source"]["retrieved"] == "2026-12-19"
        and stop.get("provenance") == "published_source"
        and "site_defined_risk" not in stop
        and "review_for_published_match" not in stop
        and "agentict7" in (stop.get("related_threats") or [])
        and "stopnoncompliance" in (by_id["agentict7"].get("related_threats") or []),
    )
    published_scenarios = [row["id"] for row in stop.get("test_scenarios") or [] if row.get("provenance") == "published_source"]
    check("only stopnoncompliance scenarios a and c are published_source", published_scenarios == ["a", "c"], str(published_scenarios))
    taxonomy_urls = " ".join((row.get("url") or "") for row in stop.get("taxonomy_crosswalk") or [])
    check("stopnoncompliance Domain Taxonomy uses gid 1760303638", "gid=1760303638" in taxonomy_urls and "gid=327620374" not in taxonomy_urls)
    nist = by_id["algorithmweakenedearly"]["source"]
    check(
        "algorithmweakenedearly is a labelled NIST link",
        nist["link_mode"] == "link-labelled"
        and nist["url"] == NIST_URL
        and nist["url"] == by_id["algorithmweakenedearly"]["source_url"]
        and nist["retrieved"] == "2026-12-14"
        and nist["archive_url"] == NIST_ARCHIVE
        and nist["title"] == "NIST statement, December 3, 2026",
    )
    draft = by_id["overreliance"]
    check(
        "draft rows keep the MIT field and do not put it in source.url",
        draft["source_url"] == "https://airisk.mit.edu/risks"
        and draft["source"]["url"] is None
        and draft["source"]["url_kind"] == "none"
        and draft["source"]["link_mode"] == "site-entry-labelled",
    )
    check(
        "every site_entry path is the stored anchor",
        all(
            record["site_entry"]["kind"] == "attack-inventory-anchor"
            and record["site_entry"]["path"] == "/framework/attack-inventory/#" + record["id"]
            for record in threats
        ),
    )
    check(
        "AI Exchange url is the permalink field",
        by_id["directpromptinjection"]["source"]["url"] == by_id["directpromptinjection"]["ai_exchange"],
    )
    check(
        "DSGAI rows share one landing page",
        len({t["source"]["url"] for t in threats if t.get("dsgai")}) == 1,
    )

    import jsonschema
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    validator = jsonschema.Draft202012Validator(schema)
    errors = sorted(validator.iter_errors(data), key=lambda err: list(err.path))
    check("threats.json matches the schema", not errors, "; ".join(err.message for err in errors[:3]))

    known_verticals = {"finance", "healthcare", "insurance", "public-sector", "defense", "manufacturing"}
    applicability_ok = True
    applicability_detail = ""
    for record in threats:
        app = record.get("applicability") or {}
        scope = app.get("scope")
        reviewed = app.get("reviewed_on") or ""
        if scope not in ("all_sectors", "sector_restricted") or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", reviewed):
            applicability_ok = False
            applicability_detail = record["id"]
            break
        if scope == "sector_restricted":
            verts = app.get("restricted_to_verticals") or []
            rationale = str(app.get("exclusion_rationale") or "").strip()
            if (not verts or len(verts) != len(set(verts)) or any(v not in known_verticals for v in verts) or not rationale):
                applicability_ok = False
                applicability_detail = record["id"]
                break
    check("every threat has valid applicability", applicability_ok, applicability_detail)

    broken = json.loads(json.dumps(data))
    del broken["threats"][0]["source"]
    check(
        "a record without source fails the schema",
        any(True for _ in validator.iter_errors(broken)),
    )
    labelled_as_plain = json.loads(json.dumps(data))
    for record in labelled_as_plain["threats"]:
        if record["id"] == "overreliance":
            record["source"]["link_mode"] = "link"
            record["source"]["url"] = "https://owaspai.org/go/directpromptinjection/"
            record["source"]["retrieved"] = "2026-12-14"
            record["source"]["expected_final_prefix"] = "https://owaspai.org/docs/"
            record["source"]["url_kind"] = "publisher-permalink"
    check(
        "a site label cannot use an unlabelled link",
        any(True for _ in validator.iter_errors(labelled_as_plain)),
    )
    missing_status = json.loads(json.dumps(data))
    missing_status["threats"][0].pop("accountability_status")
    check(
        "accountability without the legacy status fails the schema",
        any(True for _ in validator.iter_errors(missing_status)),
    )
    status_only = json.loads(json.dumps(data))
    status_only["threats"][0].pop("accountability")
    check(
        "the legacy status without accountability fails the schema",
        any(True for _ in validator.iter_errors(status_only)),
    )
    fixture = json.loads((ROOT / "tests" / "fixtures" / "persona-less-agentic-threats.json").read_text(encoding="utf-8"))
    persona_less = {"threats": fixture["threats"]}
    persona_errors = sorted(validator.iter_errors(persona_less), key=lambda err: list(err.path))
    check(
        "a persona-less Agentic fixture validates",
        not persona_errors,
        "; ".join(err.message for err in persona_errors[:3]),
    )
    forbidden = json.loads(json.dumps(persona_less))
    forbidden["threats"][0]["accountability_status"] = "legacy-derived-summary"
    forbidden["threats"][0]["accountability"] = {"AI-SaaS": {"accountable_persona": "application-developer"}}
    check(
        "an Agentic authority row cannot carry accountability",
        any(True for _ in validator.iter_errors(forbidden)),
    )

    def agentic_mutation(mutate):
        copy = json.loads(json.dumps(data))
        row = next(record for record in copy["threats"] if record["id"] == "agentict1")
        mutate(row)
        return any(True for _ in validator.iter_errors(copy))

    check(
        "Agentic external_id T99 fails the schema",
        agentic_mutation(lambda row: row["source"].__setitem__("external_id", "T99")),
    )
    check(
        "an Agentic id that does not match its external_id fails the schema",
        agentic_mutation(lambda row: row["source"].__setitem__("external_id", "T3")),
    )
    check(
        "Agentic catalog_version v9.9 fails the schema",
        agentic_mutation(lambda row: row["source"].__setitem__("catalog_version", "v9.9")),
    )
    check(
        "deferred Agentic id agentict5 fails the schema",
        agentic_mutation(lambda row: (
            row.__setitem__("id", "agentict5"),
            row["source"].__setitem__("external_id", "T5"),
            row["site_entry"].__setitem__("path", "/framework/attack-inventory/#agentict5"),
        )),
    )

    ids_doc = json.loads(IDS_PATH.read_text(encoding="utf-8"))
    rows = [row for row in ids_doc["ids"] if row["id"].startswith("ext.threat.")]
    check("ids.json ext.threat ids match the threat rows", {row["id"][len("ext.threat."):] for row in rows} == set(ids))
    namespace = ids_doc["namespaces"]["ext.threat"]
    check(
        "ext.threat wording does not claim every definition is external",
        "not an external catalog id" in namespace and "belongs to the external source" not in namespace,
    )
    label_ids = {t["id"] for t in threats if t["source"]["authority_kind"] == "srf-label"}
    site_rows = [row for row in rows if row["url"] == SITE_RECORD]
    site_ids = {row["id"][len("ext.threat."):] for row in site_rows}
    check("site-label registry rows point at the site record", site_ids == label_ids)
    check(
        "those site-label rows say the slug is not an external catalog id",
        all(row.get("definition_note") == LABEL_NOTE for row in site_rows),
    )
    check("registry has no MIT or NSA URL on a site label", all("airisk.mit.edu" not in row["url"] and "nsa.gov" not in row["url"] for row in site_rows))
    external_rows = [row for row in rows if row["id"][len("ext.threat."):] not in label_ids]
    check(
        "external catalog rows keep a publisher URL",
        len(external_rows) == len(ids) - len(label_ids)
        and all(
            isinstance(row.get("url"), str) and row["url"].startswith("https://") and row["url"] != SITE_RECORD
            for row in external_rows
        ),
    )

    proc = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "generate_threat_sources.py"), "--check"],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    check("source generator --check matches the file", proc.returncode == 0, proc.stderr.strip())

    print("FAIL " + str(failed) if failed else "All tests passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
