#!/usr/bin/env python3
"""Add a source block and a site_entry anchor to every record in data/threats.json.

The source block is derived from fields that are already on the record. This
script copies ai_exchange, dsgai, or a cited source_url into source.url. An
OWASP Agentic row is keyed from sources.owasp_agentic_threats and keeps the
external authority, external id, catalog version, and publisher URL. The
script never builds a source URL from a threat id. site_entry.path is the
stored page anchor. Readers use that stored path.

Usage:
    python3 scripts/generate_threat_sources.py
    python3 scripts/generate_threat_sources.py --check
"""

import hashlib
import json
import sys
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
THREATS_PATH = ROOT / "data" / "threats.json"

RETRIEVED = "2026-12-14"
LIVING = "n/a (living site)"
DSGAI_VERSION = "v1.0"
DSGAI_AUTHORITY = "OWASP GenAI Data Security Initiative"
AGENTIC_SOURCE_KEY = "owasp_agentic_threats"
AGENTIC_AUTHORITY = "OWASP Agentic Security Initiative"
AGENTIC_RETRIEVED = "2026-12-15"

# Verified landing pages, keyed by the URL already stored on the record.
# The prefix is where that URL landed on 2026-12-14. Archive addresses are
# the snapshots captured for the pages that have one.
AI_EXCHANGE_PREFIX = {
    "https://owaspai.org/go/directpromptinjection/": "https://owaspai.org/docs/2_threats_through_use/",
    "https://owaspai.org/go/indirectpromptinjection/": "https://owaspai.org/docs/2_threats_through_use/",
    "https://owaspai.org/go/evasion/": "https://owaspai.org/docs/2_threats_through_use/",
    "https://owaspai.org/go/runtimemodelpoison/": "https://owaspai.org/docs/4_runtime_application_security_threats/",
    "https://owaspai.org/go/devmodelpoison/": "https://owaspai.org/docs/3_development_time_threats/",
    "https://owaspai.org/go/datapoison/": "https://owaspai.org/docs/3_development_time_threats/",
    "https://owaspai.org/go/supplymodelpoison/": "https://owaspai.org/docs/3_development_time_threats/",
    "https://owaspai.org/go/disclosureinoutput/": "https://owaspai.org/docs/2_threats_through_use/",
    "https://owaspai.org/go/modelinversionandmembership/": "https://owaspai.org/docs/2_threats_through_use/",
    "https://owaspai.org/go/devdataleak/": "https://owaspai.org/docs/3_development_time_threats/",
    "https://owaspai.org/go/modelexfiltration/": "https://owaspai.org/docs/2_threats_through_use/",
    "https://owaspai.org/go/runtimemodelleak/": "https://owaspai.org/docs/4_runtime_application_security_threats/",
    "https://owaspai.org/go/devmodelleak/": "https://owaspai.org/docs/3_development_time_threats/",
    "https://owaspai.org/go/airesourceexhaustion/": "https://owaspai.org/docs/2_threats_through_use/",
    "https://owaspai.org/go/inputdataleak/": "https://owaspai.org/docs/4_runtime_application_security_threats/",
    "https://owaspai.org/go/outputcontainsconventionalinjection/": "https://owaspai.org/docs/4_runtime_application_security_threats/",
}

DSGAI_URL = "https://genai.owasp.org/resource/owasp-genai-data-security-risks-mitigations-2026/"
DSGAI_ARCHIVE = (
    "http://web.archive.org/web/20260919082424/"
    "https://genai.owasp.org/resource/owasp-genai-data-security-risks-mitigations-2026/"
)

NSA_URL = (
    "https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/"
    "Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/"
)
NSA_ARCHIVE = (
    "http://web.archive.org/web/20261212082130/"
    "https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/"
    "Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/"
)
NIST_URL = "https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security"
ARXIV_STOP_URL = "https://arxiv.org/abs/2602.14135"
NIST_ARCHIVE = (
    "http://web.archive.org/web/20261212090137/"
    "https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security"
)

# Cited pages a researcher confirmed on 2026-12-14. Keyed by the stored URL.
CITED = {
    NSA_URL: {
        "authority": "NSA",
        "title": "NSA press release, December 2, 2026",
        "archive_url": NSA_ARCHIVE,
        "archive_captured": "2026-12-12",
        "expected_final_prefix": NSA_URL,
    },
    NIST_URL: {
        "authority": "NIST",
        "title": "NIST statement, December 3, 2026",
        "archive_url": NIST_ARCHIVE,
        "archive_captured": "2026-12-12",
        "expected_final_prefix": NIST_URL,
        "retrieved": "2026-12-14",
    },
    ARXIV_STOP_URL: {
        "authority": "Tong et al.",
        "title": "ForesightSafety Bench: A Frontier Risk Evaluation and Governance Framework towards Safe AI",
        "archive_url": None,
        "archive_captured": None,
        "expected_final_prefix": ARXIV_STOP_URL,
        "retrieved": "2026-12-19",
    },
}


def fail(message):
    print(message, file=sys.stderr)
    raise SystemExit(1)


def http_url(value):
    return isinstance(value, str) and value.startswith("https://")


def last_path_segment(url):
    path = urllib.parse.urlsplit(url).path
    if path.endswith("/"):
        path = path[:-1]
    segment = ""
    for char in path:
        if char == "/":
            segment = ""
        else:
            segment += char
    return segment


def blank_source():
    return {
        "authority": None,
        "authority_kind": None,
        "external_id": None,
        "catalog_version": None,
        "url": None,
        "url_kind": None,
        "link_mode": None,
        "retrieved": None,
        "expected_final_prefix": None,
        "archive_url": None,
        "archive_captured": None,
        "title": None,
    }


def fill(base, **updates):
    out = dict(base)
    out.update(updates)
    return out


def dsgai_publisher_id(record_id):
    if (
        len(record_id) == 7
        and record_id.startswith("dsgai")
        and record_id[5:].isdigit()
    ):
        return record_id.upper()
    fail(f"{record_id}: DSGAI row id is not dsgai plus two digits")


def agentic_catalog_hit(record, catalog):
    """Return (family, external_id) when the row id is in the Agentic index."""
    family = catalog.get(AGENTIC_SOURCE_KEY) if isinstance(catalog, dict) else None
    index = family.get("artifact_threat_index") if isinstance(family, dict) else None
    record_id = record.get("id") if isinstance(record.get("id"), str) else ""
    matched = None
    if isinstance(index, dict):
        for external_id in index:
            if isinstance(external_id, str) and record_id == "agentic" + external_id.lower():
                matched = external_id
                break
    existing = record.get("source") if isinstance(record.get("source"), dict) else {}
    if existing.get("authority") == AGENTIC_AUTHORITY and matched is None:
        fail(
            f"{record_id}: {AGENTIC_AUTHORITY} is not in "
            f"sources.{AGENTIC_SOURCE_KEY}.artifact_threat_index"
        )
    if matched and not isinstance(family, dict):
        fail(f"{record_id}: sources.{AGENTIC_SOURCE_KEY} is missing")
    if matched is None:
        return None
    return family, matched


def build_agentic_source(record, catalog):
    """Keep the external catalog block. Do not relabel the row as a site draft."""
    hit = agentic_catalog_hit(record, catalog)
    if hit is None:
        return None
    family, external_id = hit
    url = family.get("url") or ""
    if not http_url(url):
        fail(f"{record.get('id')}: sources.{AGENTIC_SOURCE_KEY}.url is missing")
    title = family.get("name") or ""
    version = family.get("version") or ""
    if not isinstance(title, str) or not title or not isinstance(version, str) or not version:
        fail(f"{record.get('id')}: sources.{AGENTIC_SOURCE_KEY} name or version is missing")
    catalog_version = version if version.startswith("v") else "v" + version
    return fill(
        blank_source(),
        authority=AGENTIC_AUTHORITY,
        authority_kind="external-catalog",
        external_id=external_id,
        catalog_version=catalog_version,
        url=url,
        url_kind="publisher-landing-page",
        link_mode="link",
        retrieved=AGENTIC_RETRIEVED,
        expected_final_prefix=url,
        title=title,
    )


def build_source(record, catalog):
    """Return the source block. URL values are copied, never composed."""
    base = blank_source()
    ai_url = record.get("ai_exchange")
    dsgai_url = record.get("dsgai")
    cited_url = record.get("source_url")

    if http_url(ai_url):
        prefix = AI_EXCHANGE_PREFIX.get(ai_url)
        if not prefix:
            fail(f"{record.get('id')}: no verified landing prefix for {ai_url}")
        slug = last_path_segment(ai_url)
        if slug != record.get("id"):
            fail(f"{record.get('id')}: permalink segment {slug} does not match the id")
        authority = ((catalog.get("owasp_ai_exchange") or {}).get("name")) or ""
        if not authority:
            fail("sources.owasp_ai_exchange.name is missing")
        return fill(
            base,
            authority=authority,
            authority_kind="external-catalog",
            external_id=slug,
            catalog_version=LIVING,
            url=ai_url,
            url_kind="publisher-permalink",
            link_mode="link",
            retrieved=RETRIEVED,
            expected_final_prefix=prefix,
            title=record.get("name"),
        )

    if http_url(dsgai_url):
        if dsgai_url != DSGAI_URL:
            fail(f"{record.get('id')}: DSGAI URL is not the shared landing page")
        title = ((catalog.get("owasp_dsgai") or {}).get("name")) or ""
        if not title:
            fail("sources.owasp_dsgai.name is missing")
        return fill(
            base,
            authority=DSGAI_AUTHORITY,
            authority_kind="external-catalog",
            external_id=dsgai_publisher_id(record.get("id") or ""),
            catalog_version=DSGAI_VERSION,
            url=dsgai_url,
            url_kind="publisher-landing-page",
            link_mode="link",
            retrieved=RETRIEVED,
            expected_final_prefix=DSGAI_URL,
            archive_url=DSGAI_ARCHIVE,
            archive_captured="2026-09-19",
            title=title,
        )

    cited = CITED.get(cited_url) if http_url(cited_url) else None
    if cited:
        return fill(
            base,
            authority=cited["authority"],
            authority_kind="srf-label",
            url=cited_url,
            url_kind="cited-source",
            link_mode="link-labelled",
            retrieved=cited.get("retrieved") or RETRIEVED,
            expected_final_prefix=cited["expected_final_prefix"],
            archive_url=cited["archive_url"],
            archive_captured=cited["archive_captured"],
            title=cited["title"],
        )

    agentic = build_agentic_source(record, catalog)
    if agentic is not None:
        return agentic

    return fill(
        base,
        authority="aisharedresponsibility.com",
        authority_kind="srf-label",
        url_kind="none",
        link_mode="site-entry-labelled",
    )


SITE_ENTRY_KIND = "attack-inventory-anchor"
SITE_ENTRY_PREFIX = "/framework/attack-inventory/#"


def site_entry_for(record_id):
    """Store the page anchor. Callers read path. They do not build one."""
    if (
        not isinstance(record_id, str)
        or len(record_id) < 2
        or not record_id[0].isalpha()
        or not record_id.isalnum()
        or record_id != record_id.lower()
    ):
        fail(f"{record_id}: site entry path requires a lowercase id")
    return {
        "path": SITE_ENTRY_PREFIX + record_id,
        "kind": SITE_ENTRY_KIND,
    }


def place_source(record, source):
    """Insert source and site_entry after the URL fields. Leave every other field as it is."""
    anchor = None
    for key in ("source_url", "dsgai", "ai_exchange", "name"):
        if key in record:
            anchor = key
            break
    if anchor is None:
        fail(f"{record.get('id')}: no field to place source after")
    entry = site_entry_for(record.get("id") or "")
    out = {}
    for key, value in record.items():
        if key in ("source", "site_entry"):
            continue
        out[key] = value
        if key == anchor:
            out["source"] = source
            out["site_entry"] = entry
    return out


def apply(data):
    convention = data.get("id_convention")
    catalog = data.get("sources") or {}
    threats = []
    for record in data.get("threats") or []:
        source = build_source(record, catalog)
        threats.append(place_source(record, source))
    data["threats"] = threats
    if data.get("id_convention") != convention:
        fail("id_convention changed while building source blocks")
    return data


def dumps(data):
    return json.dumps(data, indent=2, ensure_ascii=False) + "\n"


def main():
    check = "--check" in sys.argv
    raw = THREATS_PATH.read_text(encoding="utf-8")
    data = json.loads(raw)
    apply(data)
    text = dumps(data)
    if check:
        if text != raw:
            fail("data/threats.json source blocks are out of date. Run scripts/generate_threat_sources.py")
        print("CHECK OK")
        return
    THREATS_PATH.write_text(text, encoding="utf-8")
    digest = hashlib.sha256(data["id_convention"].encode("utf-8")).hexdigest()
    modes = {}
    for record in data["threats"]:
        mode = record["source"]["link_mode"]
        modes[mode] = modes.get(mode, 0) + 1
    print(f"Wrote {THREATS_PATH}")
    print(f"records={len(data['threats'])} modes={modes}")
    print(f"id_convention_sha256={digest}")


if __name__ == "__main__":
    main()
