#!/usr/bin/env python3
"""Locks the threat id set and the generated source blocks."""

import hashlib
import json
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
# Locked after B0 added accountability_status and the legacy header.
# Ids, URLs, and accountability values stay inside this hash.
RECORDS_WITHOUT_SOURCE_SHA = "915ac9df92d578b55f0cb0234f7b10f6a3a2be18a50127fc061d2f509806a61c"
META_SHA = "03d5993c11cad38026d0eea873b13530cf07217ea02d51f2ffcabe9c5fc91c51"

ALLOWED = ("owaspai.org", "genai.owasp.org", "nsa.gov", "nist.gov")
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
    check("threat id set is the frozen set of 80", sorted(ids) == sorted(frozen) and len(ids) == 80)
    check("threat ids are unique", len(ids) == len(set(ids)))
    check("id_convention was not edited", sha(data["id_convention"]) == ID_CONVENTION_SHA)
    check("id_convention documents the ailiteracy slug", "ailiteracy" in data["id_convention"])

    stripped = [
        {k: v for k, v in t.items() if k not in ("source", "site_entry")}
        for t in threats
    ]
    record_blob = json.dumps(stripped, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    check("threat records other than source and site_entry match the locked set", sha(record_blob) == RECORDS_WITHOUT_SOURCE_SHA)
    meta = {k: v for k, v in data.items() if k != "threats"}
    meta_blob = json.dumps(meta, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    check("catalog header matches the locked header", sha(meta_blob) == META_SHA)

    modes = {}
    for record in threats:
        mode = record["source"]["link_mode"]
        modes[mode] = modes.get(mode, 0) + 1
    check("31 official links, 3 labelled links, 46 site draft entries", modes == {
        "link": 31,
        "link-labelled": 3,
        "site-entry-labelled": 46,
    })

    copied = True
    allow = True
    site_labels = 0
    for record in threats:
        source = record["source"]
        url = source["url"]
        if url is not None and url not in (record.get("ai_exchange"), record.get("dsgai"), record.get("source_url")):
            copied = False
        if url is not None and not host_ok(url):
            allow = False
        if source["authority_kind"] == "srf-label":
            site_labels += 1
            if source["link_mode"] == "link":
                copied = False
    check("source.url is copied from an existing field", copied)
    check("every linked URL is on an allowlisted host", allow)
    check("49 site-label rows are not an unlabelled link", site_labels == 49)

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

    ids_doc = json.loads(IDS_PATH.read_text(encoding="utf-8"))
    rows = [row for row in ids_doc["ids"] if row["id"].startswith("ext.threat.")]
    check("ids.json still has the same 80 ext.threat ids", {row["id"][len("ext.threat."):] for row in rows} == set(ids))
    namespace = ids_doc["namespaces"]["ext.threat"]
    check(
        "ext.threat wording does not claim every definition is external",
        "not an external catalog id" in namespace and "belongs to the external source" not in namespace,
    )
    site_rows = [row for row in rows if row["url"] == SITE_RECORD]
    check("49 site-label registry rows point at the site record", len(site_rows) == 49)
    check(
        "those 49 rows say the slug is not an external catalog id",
        all(row.get("definition_note") == LABEL_NOTE for row in site_rows),
    )
    check("registry has no MIT or NSA URL on a site label", all("airisk.mit.edu" not in row["url"] and "nsa.gov" not in row["url"] for row in site_rows))
    check("31 external catalog rows keep a publisher URL", len(rows) - len(site_rows) == 31)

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
