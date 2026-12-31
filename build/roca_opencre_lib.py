"""Shared S67 ROCA to OpenCRE crosswalk helpers.

Risk, Obligation, Control, Accountable (ROCA) obligations and controls map to
Open Common Requirement Enumeration (OpenCRE) Common Requirement Enumeration
(CRE) identifiers. Mapping only; no accountability.
"""
from __future__ import annotations

import csv
import hashlib
import io
import json
import os
import re
from collections import defaultdict
from datetime import date as date_cls
from urllib.parse import unquote

from obligation_kind import (
    citation_pattern,
    current_obligation as instrument_current_obligation,
    source_state_defers_current_obligation,
    SUPERSEDED_MARKER,
    requirement_superseded,
)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

DATASET_VERSION = "1.3.0"
SCHEMA_VERSION = "1.0.0"
OPENCRE_SNAPSHOT_ID = "2026-12-26"
OPENCRE_SNAPSHOT_TAG = "v3.0.4"
OPENCRE_SNAPSHOT_COMMIT = "95ace6b9c8fa06a2aa3681924274bb93b61963f7"
OPENCRE_SNAPSHOT_RETRIEVED_ON = "2026-12-26T00:26:00Z"
OPENCRE_CANONICAL_SHA256 = "3a9958767d902e4da2e0a7bf4a1a0c65310e3835425d7f9bce63c34fa2858ae5"
OPENCRE_LICENSE = "CC0-1.0"
SOURCE_RECORD_COUNT = 513
OBLIGATION_COUNT = 186
CONTROL_COUNT = 327

CONTROL_SLUGS = (
    "common",
    "finance",
    "healthcare",
    "insurance",
    "public-sector",
    "defense",
    "manufacturing",
    "tapestry",
)

HASH_INPUTS = (
    "data/moral-regulatory-hierarchy.json",
    "data/regulations.json",
    "data/common-controls.json",
    "data/finance-controls.json",
    "data/healthcare-controls.json",
    "data/insurance-controls.json",
    "data/public-sector-controls.json",
    "data/defense-controls.json",
    "data/manufacturing-controls.json",
    "data/tapestry-controls.json",
    "data/threats.json",
    "data/personas.json",
    "data/roca-opencre-mappings.json",
    "export/opencre-compact.json",
    "export/opencre-enriched.json",
)

BINDING_FILES = (
    "export/opencre-srf.json",
    "export/opencre-srf.csv",
    "export/opencre-compact.json",
    "export/opencre-enriched.json",
    "schemas/opencre-relationship-crosswalk.json",
)

# Pinned SHA-256 of files that S67 must leave byte-identical (develop 2d9cf5d).
BINDING_SHA256 = {
    "export/opencre-srf.json": "42a41ed861300a519e4693ddad34ee4b5d1c62670cb1e545f5b0d79ea4faf1c0",
    "export/opencre-srf.csv": "05fe7d76fd3cc8e394d367f8d8de7228a85af0008537b414d8334256b72a5e43",
    "export/opencre-compact.json": "7aac916ffd3694850ccfac2bf00a406650069b0a02ee2d17cb50194467c43c35",
    "export/opencre-enriched.json": "2da617d0a306c131631696797e518fcf94bdada3c9eb4d145368d967d148eb2c",
    "schemas/opencre-relationship-crosswalk.json": "3d479e283ccd48c766f5c8f0cbd17742ea52cd78c3b556c82e8ea178b09f69a6",
}

MAPPING_KEY_TO_STANDARD = {
    "nist_800_53": "NIST 800-53 v5",
    "iso_27001": "ISO 27001",
    "pci_dss": "PCI DSS",
    "owasp_llm": "OWASP Top10 for LLM",
}

# AICM to Cloud Controls Matrix overlap is a candidate until reviewed equivalence.
AICM_STANDARD_NAME = "Cloud Controls Matrix"
AICM_MAPPING_KEY = "aicm"

ANCHOR_EXTRACTORS = ("nist_800_53", "iso_27001", "pci_dss", "owasp_llm")

CLOSED_ACCOUNTABILITY_KEYS = (
    "accountable",
    "accountable_party",
    "accountable_parties",
    "accountable_persona",
    "responsible",
    "responsible_party",
    "responsible_parties",
    "persona",
    "persona_id",
    "persona_ids",
    "personas",
    "srf_persona",
    "srf_personas",
    "srf_role",
    "owner",
    "owners",
    "owned_by",
    "accountability",
    "accountability_assignment",
    "assigned_persona",
    "assigned_personas",
    "roca",
    "roca_owner",
    "roca_role",
    "authorized_by",
    "signs_residual_risk",
)
CLOSED_KEY_SET = set(CLOSED_ACCOUNTABILITY_KEYS)
FREE_TEXT_KEYS = frozenset(("rationale", "decision_note", "source_title", "scope_note"))
MAX_NESTING_DEPTH = 32

FORBIDDEN_OPENCRE_KEYS = frozenset(("section", "description"))
G10_FIELD = "working_" + "internal_gap_status"
DATE_RE = re.compile(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$")
CRE_ID_RE = re.compile(r"^[0-9]{3}-[0-9]{3}$")
CONTROL_ID_RE = re.compile(r"^srf\.control\.([a-z-]+)\.([A-Z0-9-]+)$")
NIST_ID_RE = re.compile(r"\b([A-Z]{2}-\d+(?:\(\d+\))?)")
ISO_ANNEX_RE = re.compile(r"\bA\.\d+\.\d+\b")
PCI_REQ_RE = re.compile(r"\bRequirements?\s+(.+)$", re.I)
PCI_ID_RE = re.compile(r"\b([A-Z]\d+(?:\.\d+){1,3}|\d+\.\d+(?:\.\d+){0,2})\b")
LLM_RE = re.compile(r"\b(LLM\d{2})\b")
AICM_CONTROL_RE = re.compile(r"\b([A-Z&]{2,4}-\d{2})\b")

GENERATED_FROM = (
    "data/roca-opencre-mappings.json; data/moral-regulatory-hierarchy.json; "
    "data/regulations.json; eight control catalogs; data/threats.json; "
    "data/personas.json; export/opencre-compact.json; export/opencre-enriched.json"
)

SCOPE_NOTE = (
    "This crosswalk maps Risk, Obligation, Control, Accountable (ROCA) "
    "obligations and controls to Open Common Requirement Enumeration (OpenCRE) "
    "Common Requirement Enumeration (CRE) identifiers. Mapping only; no "
    "accountability. Risks stay indirect through linked controls and obligations. "
    "Reviewed links are verified. Proposed links, when present, are unverified. "
    "Derived standard bridges use verified mappings only. Correspondence claims are site-synthesized "
    "and are not Coalition for Secure AI (CoSAI) or OpenCRE statements. Linked "
    "standard section text is not republished."
)

CHANGELOG = [
    {
        "date": "2026-12-26",
        "version": "1.0.0",
        "change_type": "major",
        "summary": (
            "Initial ROCA to OpenCRE crosswalk covering 513 obligation and control "
            "records. No mapping has been reviewed. Unreviewed records are "
            "unmapped_pending_review. Proposed links, when present, are unverified. "
            "Mapping only; no accountability."
        ),
    },
    {
        "date": "2026-12-26",
        "version": "1.1.0",
        "change_type": "minor",
        "summary": (
            "Wave 1 promotion: 252 verified CRE links across 147 records "
            "(0 exact, 2 broader, 15 narrower, 235 related; 61 hybrid, "
            "191 curated_semantic; 98 shared-standard anchors). "
            "27 records remain unmapped_no_cre_fit. 339 Wave 2 records "
            "stay unmapped_pending_review. Mapping only; no accountability."
        ),
    },
    {
        "date": "2026-12-29",
        "version": "1.2.0",
        "change_type": "minor",
        "summary": (
            "Wave 2 decisions: 508 proposed CRE links across 297 records. "
            "39 additional records are unmapped_no_cre_fit (66 total). "
            "Three Health Data, Technology, and Interoperability (HTI-5) "
            "removed obligations stay unmapped_pending_review. Wave 2 links "
            "remain proposed and unverified. Mapping only; no accountability."
        ),
    },
    {
        "date": "2026-12-31",
        "version": "1.3.0",
        "change_type": "minor",
        "summary": (
            "Wave 2 promotion: 506 verified CRE links across 297 records "
            "(508 proposed links minus 2 removed parent threat links). "
            "22 OpenCode edits applied and 10 broader links changed to related. "
            "66 records remain unmapped_no_cre_fit. Three Health Data, Technology, "
            "and Interoperability (HTI-5) removed obligations stay "
            "unmapped_pending_review. Research Lead verified on 2026-12-31. "
            "Reviewer models: S94-B01 through S94-B07 recorded openai/gpt-6-luna "
            "at max effort (unconfirmed pending Bill Stout confirmation); "
            "S94-B08 round 2, S94-B09, and S94-B10 recorded openai/gpt-6.2-sol "
            "at medium effort. Three Research Lead evidence quotes were replaced "
            "with verbatim pinned-record text, for S94-B05 SRF-L5-ACQ-003 and "
            "S94-B10 SRF-L1-DEV-001 and SRF-L1-DEV-005. Mapping only; no "
            "accountability."
        ),
    },
]

HTI5_REMOVED_MARKER = "Removed effective December 28, 2026 (HTI-5, 91 FR 67916)"
HTI5_REMOVED_OBLIGATIONS = (
    "onc-hti-1.b11-iv",
    "onc-hti-1.b11-v",
    "onc-hti-1.b11-vi",
)


def hti5_removed_obligation(source_id):
    return source_id in HTI5_REMOVED_OBLIGATIONS


def obligation_display_override(req):
    """Return (title_marker, lifecycle_state, current_obligation) or None.

    HTI-5 removed paragraphs keep their dedicated marker. A requirement with
    lifecycle_state "superseded" (NIST SP 800-171 Rev 2) is shown as
    superseded and not current, even when the instrument in
    data/regulations.json is still treated as a current duty.
    """
    if not isinstance(req, dict):
        return None
    if hti5_removed_obligation(req.get("id")):
        return HTI5_REMOVED_MARKER, "superseded", False
    if requirement_superseded(req):
        return SUPERSEDED_MARKER, "superseded", False
    return None



def repo_path(*parts: str) -> str:
    return os.path.join(ROOT, *parts)


def load_json(rel: str):
    with open(repo_path(*rel.split("/")), encoding="utf-8") as fh:
        return json.load(fh)


def sha256_file(rel: str) -> str:
    data = open(repo_path(*rel.split("/")), "rb").read()
    return hashlib.sha256(data).hexdigest()


def dump_pretty(obj) -> str:
    return json.dumps(obj, indent=2, ensure_ascii=False) + "\n"


def error(code: str, message: str, path: str = "") -> dict:
    item = {"code": code, "message": message}
    if path:
        item["path"] = path
    return item


def codes_of(errors: list[dict]) -> set[str]:
    return {item["code"] for item in errors}


def site_data_hashes() -> dict:
    return {rel: sha256_file(rel) for rel in HASH_INPUTS}


def empty_status_counts() -> dict:
    return {
        "verified": 0,
        "proposed": 0,
        "unmapped_no_cre_fit": 0,
        "unmapped_pending_review": 0,
    }


def canonical_control_id(slug: str, local_id: str) -> str:
    return f"srf.control.{slug}.{local_id}"


def parse_control_id(source_id: str):
    match = CONTROL_ID_RE.match(source_id or "")
    if not match:
        return None
    return match.group(1), match.group(2)


def load_sources():
    hierarchy = load_json("data/moral-regulatory-hierarchy.json")
    regulations = load_json("data/regulations.json")
    threats = load_json("data/threats.json")
    personas = load_json("data/personas.json")
    compact = load_json("export/opencre-compact.json")
    enriched = load_json("export/opencre-enriched.json")
    decisions_doc = load_json("data/roca-opencre-mappings.json")
    instruments = {item["id"]: item for item in regulations["items"]}
    mapping_key_to_instrument = {}
    for item in regulations["items"]:
        key = item.get("mapping_key")
        if key:
            mapping_key_to_instrument[key] = item["id"]
    obligations = {}
    for req in hierarchy["requirements"]:
        obligations[req["id"]] = req
    controls = {}
    controls_by_file = {}
    for slug in CONTROL_SLUGS:
        rel = f"data/{slug}-controls.json"
        payload = load_json(rel)
        controls_by_file[slug] = payload
        for row in payload["controls"]:
            cid = canonical_control_id(slug, row["id"])
            controls[cid] = {
                "slug": slug,
                "local_id": row["id"],
                "source_file": rel,
                "record": row,
            }
    compact_by_id = {row["cre_id"]: row for row in compact["records"]}
    enriched_by_id = {row["cre_id"]: row for row in enriched["records"]}
    return {
        "hierarchy": hierarchy,
        "regulations": regulations,
        "instruments": instruments,
        "mapping_key_to_instrument": mapping_key_to_instrument,
        "threats": threats,
        "personas": personas,
        "compact": compact,
        "enriched": enriched,
        "compact_by_id": compact_by_id,
        "enriched_by_id": enriched_by_id,
        "obligations": obligations,
        "controls": controls,
        "controls_by_file": controls_by_file,
        "decisions_doc": decisions_doc,
    }


def expected_source_ids(sources) -> list[tuple[str, str, str, str]]:
    """Return (source_type, source_id, source_file, source_title) for all 513 records."""
    rows = []
    for slug in CONTROL_SLUGS:
        for row in sources["controls_by_file"][slug]["controls"]:
            cid = canonical_control_id(slug, row["id"])
            rows.append(("control", cid, f"data/{slug}-controls.json", row["title"]))
    for req in sources["hierarchy"]["requirements"]:
        rows.append(
            (
                "obligation",
                req["id"],
                "data/moral-regulatory-hierarchy.json",
                req["title"],
            )
        )
    return rows


def pointer_section_id(link: dict):
    name = link.get("name") or ""
    sid = link.get("sectionID")
    hyperlink = link.get("hyperlink") or ""
    if name == "NIST 800-53 v5":
        match = re.search(r"[?&]element=([^&#]+)", hyperlink)
        if match:
            return unquote(match.group(1))
        return sid
    if name == "OWASP AI Exchange":
        match = re.search(r"/go/([^/]+)/?", hyperlink)
        if match:
            return match.group(1)
        return sid
    return sid


def cre_pointer_index(enriched) -> dict:
    """standard_name -> section_id -> set of cre_id."""
    index = defaultdict(lambda: defaultdict(set))
    pointers_by_cre = {}
    for row in enriched["records"]:
        cre_id = row["cre_id"]
        pairs = set()
        for link in row["published_source"]["upstream_links"]:
            name = link.get("name") or ""
            sid = pointer_section_id(link)
            if not name or not sid:
                continue
            index[name][sid].add(cre_id)
            pairs.add((name, sid))
        pointers_by_cre[cre_id] = pairs
    return {"by_standard": index, "by_cre": pointers_by_cre}


def extract_nist_800_53(citation: str) -> set[str]:
    """Control IDs such as AC-1 and AC-2(1). Version tokens are not identifiers."""
    return set(NIST_ID_RE.findall(citation or ""))


def extract_iso_27001(citation: str) -> set[str]:
    """Annex A identifiers only (A.5.1 gives 5.1). Clause citations are not matched."""
    return {token[2:] for token in ISO_ANNEX_RE.findall(citation or "")}


def extract_pci_dss(citation: str) -> set[str]:
    """Requirement numbers such as 12.6.3. Version tokens such as 4.0.1 stay out because they appear before Requirement."""
    ids = set()
    text = citation or ""
    for match in PCI_REQ_RE.finditer(text):
        tail = match.group(1)
        for token in PCI_ID_RE.findall(tail):
            ids.add(token)
    return ids


def extract_owasp_llm(citation: str) -> set[str]:
    return {token + ":2025" for token in LLM_RE.findall(citation or "")}


def extract_aicm_control_ids(citation: str) -> set[str]:
    return set(AICM_CONTROL_RE.findall(citation or ""))


EXTRACTORS = {
    "nist_800_53": extract_nist_800_53,
    "iso_27001": extract_iso_27001,
    "pci_dss": extract_pci_dss,
    "owasp_llm": extract_owasp_llm,
}


def extract_section_ids(mapping_key: str, citation: str) -> set[str]:
    fn = EXTRACTORS.get(mapping_key)
    if not fn:
        return set()
    return fn(citation)


def assignment_values(personas_doc) -> list[str]:
    values = []
    for persona in personas_doc.get("personas") or []:
        values.append(persona["id"])
        values.append("srf.role." + persona["id"])
        values.append(persona["name"])
    for spec in personas_doc.get("sector_specializations") or []:
        values.append(spec["id"])
        values.append(spec["name"])
    return values


def normalize_key(key) -> str:
    return str(key or "").strip().lower().replace("-", "_").replace(" ", "_")


def find_accountability(node, assignment_set, path="", depth=0, acc=None):
    """H2 matcher. Returns {hits, tooDeep}."""
    if acc is None:
        acc = {"hits": [], "tooDeep": False}
    if acc["tooDeep"]:
        return acc
    if depth > MAX_NESTING_DEPTH:
        acc["tooDeep"] = True
        return acc
    if isinstance(node, list):
        for index, item in enumerate(node):
            here = f"{path}[{index}]"
            if isinstance(item, str):
                trimmed = item.strip()
                if trimmed and trimmed in assignment_set:
                    acc["hits"].append({"path": here, "key": "", "value": trimmed, "reason": "value"})
            else:
                find_accountability(item, assignment_set, here, depth + 1, acc)
        return acc
    if not isinstance(node, dict):
        return acc
    for key, value in node.items():
        if acc["tooDeep"]:
            return acc
        normalized = normalize_key(key)
        here = f"{path}.{key}" if path else str(key)
        if normalized in CLOSED_KEY_SET:
            acc["hits"].append({"path": here, "key": key, "reason": "key"})
        if key in FREE_TEXT_KEYS and isinstance(value, str):
            continue
        if isinstance(value, str):
            trimmed = value.strip()
            if trimmed and trimmed in assignment_set:
                acc["hits"].append({"path": here, "key": key, "value": trimmed, "reason": "value"})
            continue
        find_accountability(value, assignment_set, here, depth + 1, acc)
    return acc


def lifecycle_facts(instrument: dict) -> dict:
    """Derive lifecycle_state and current_obligation.

    Precedence when facts conflict, highest first:
    1. superseded_by set: superseded if a successor is named, else deprecated
    2. lifecycle rescinded, or tag withdrawn: deprecated
    3. lifecycle draft, or tag proposed: pending_effective_date
    4. source-state pending_effective_date with a stated instrument-level date
    5. current_obligation override false: deprecated
    6. else active

    current_obligation is always the result of obligation_kind.current_obligation.
    """
    tags = list(instrument.get("tags") or [])
    lifecycle = instrument.get("lifecycle")
    override = instrument["current_obligation"] if "current_obligation" in instrument else None
    successor = instrument.get("superseded_by")
    if successor:
        state = "superseded"
    elif lifecycle == "rescinded" or "withdrawn" in tags:
        state = "deprecated"
    elif lifecycle == "draft" or "proposed" in tags:
        state = "pending_effective_date"
    elif source_state_defers_current_obligation(instrument):
        state = "pending_effective_date"
    elif override is False:
        state = "deprecated"
    else:
        state = "active"
    basis = {
        "lifecycle": lifecycle if lifecycle is not None else None,
        "tags": tags,
        "current_obligation_override": override if override is not None else None,
    }
    return {
        "lifecycle_state": state,
        "current_obligation": bool(instrument_current_obligation(instrument)),
        "lifecycle_basis": basis,
    }


def derive_mapping_status(mappings: list, decision_value: str | None) -> str:
    if any(item.get("review_status") == "verified" for item in mappings):
        return "verified"
    if mappings:
        return "proposed"
    if decision_value in ("unmapped_no_cre_fit", "unmapped_pending_review"):
        return decision_value
    return "unmapped_pending_review"


def derived_bridges(mappings: list, pointer_index) -> list[dict]:
    tuples = set()
    by_cre = pointer_index["by_cre"]
    for mapping in mappings:
        if mapping.get("review_status") != "verified":
            continue
        cre_id = mapping.get("cre_id")
        for name, sid in sorted(by_cre.get(cre_id) or []):
            tuples.add((cre_id, name, sid))
    rows = []
    for cre_id, name, sid in sorted(tuples):
        rows.append(
            {
                "cre_id": cre_id,
                "standard_name": name,
                "standard_section_id": sid,
                "pointer_provenance": "published_source",
            }
        )
    return rows


def coverage_summary(records: list, pointer_index=None) -> dict:
    by_status = empty_status_counts()
    by_type = {"obligation": empty_status_counts(), "control": empty_status_counts()}
    bridge_counts = defaultdict(int)
    seen_bridges = set()
    obl = 0
    ctrl = 0
    for rec in records:
        status = rec["mapping_status"]
        source_type = rec["source_type"]
        by_status[status] = by_status.get(status, 0) + 1
        by_type[source_type][status] = by_type[source_type].get(status, 0) + 1
        if source_type == "obligation":
            obl += 1
        else:
            ctrl += 1
        for bridge in rec.get("standard_bridges") or []:
            key = (
                bridge.get("cre_id"),
                bridge.get("standard_name"),
                bridge.get("standard_section_id"),
            )
            if key in seen_bridges:
                continue
            seen_bridges.add(key)
            bridge_counts[bridge.get("standard_name") or ""] += 1
    return {
        "source_records": len(records),
        "obligations": obl,
        "controls": ctrl,
        "by_status": by_status,
        "by_source_type": by_type,
        "standard_bridges": dict(sorted(bridge_counts.items())),
    }


def control_cites_obligation(control_entry, obligation, sources) -> bool:
    instrument_id = obligation.get("instrument")
    mapping_key = None
    for key, inst in sources["mapping_key_to_instrument"].items():
        if inst == instrument_id:
            mapping_key = key
            break
    citation = None
    if mapping_key:
        citation = (control_entry["record"].get("mappings") or {}).get(mapping_key)
    if isinstance(citation, str):
        patterns = [
            citation_pattern(token)
            for token in obligation.get("citation_match") or [obligation.get("citation") or ""]
        ]
        if any(pat.search(citation) for pat in patterns if obligation.get("citation_match") or obligation.get("citation")):
            return True
    cid = canonical_control_id(control_entry["slug"], control_entry["local_id"])
    return cid in obligation_control_links(sources).get(obligation["id"], set())


def obligation_control_links(sources) -> dict[str, set[str]]:
    cached = sources.get("_obl_controls")
    if cached is not None:
        return cached
    links = defaultdict(set)
    mk_to_inst = sources["mapping_key_to_instrument"]
    for req in sources["hierarchy"]["requirements"]:
        inst = req["instrument"]
        patterns = [
            citation_pattern(token)
            for token in req.get("citation_match") or [req.get("citation") or ""]
        ]
        for cid, entry in sources["controls"].items():
            mappings = entry["record"].get("mappings") or {}
            for key, citation in mappings.items():
                if not isinstance(citation, str):
                    continue
                if mk_to_inst.get(key) != inst:
                    continue
                if any(pat.search(citation) for pat in patterns):
                    links[req["id"]].add(cid)
    for threat in sources["threats"].get("threats") or []:
        for obl in threat.get("obligations") or []:
            rid = obl.get("requirement")
            for row in ((obl.get("source") or {}).get("controls") or []):
                cid = row.get("control")
                if rid and cid:
                    links[rid].add(cid)
    sources["_obl_controls"] = links
    return links


def _skip_na(value) -> bool:
    return not isinstance(value, str) or value.strip() in ("", "N/A")


def control_anchor_hits(control_entry, pointer_index) -> list[dict]:
    """Exact shared-standard anchors. AICM/CCM hits are not anchors."""
    hits = []
    mappings = control_entry["record"].get("mappings") or {}
    by_standard = pointer_index["by_standard"]
    for key in ANCHOR_EXTRACTORS:
        citation = mappings.get(key)
        if _skip_na(citation):
            continue
        standard_name = MAPPING_KEY_TO_STANDARD[key]
        for section_id in sorted(extract_section_ids(key, citation)):
            cre_ids = sorted(by_standard.get(standard_name, {}).get(section_id) or [])
            if not cre_ids:
                continue
            hits.append(
                {
                    "standard_name": standard_name,
                    "standard_section_id": section_id,
                    "site_mapping_key": key,
                    "site_citation": citation,
                    "cre_ids": cre_ids,
                }
            )
    return hits


def aicm_candidate_hits(control_entry, pointer_index) -> list[dict]:
    citation = (control_entry["record"].get("mappings") or {}).get(AICM_MAPPING_KEY)
    if _skip_na(citation):
        return []
    hits = []
    by_standard = pointer_index["by_standard"]
    for section_id in sorted(extract_aicm_control_ids(citation)):
        cre_ids = sorted(by_standard.get(AICM_STANDARD_NAME, {}).get(section_id) or [])
        if not cre_ids:
            continue
        hits.append(
            {
                "standard_name": AICM_STANDARD_NAME,
                "standard_section_id": section_id,
                "site_mapping_key": AICM_MAPPING_KEY,
                "site_citation": citation,
                "cre_ids": cre_ids,
            }
        )
    return hits


def anchor_join(source_type, source_id, mapping, sources, pointer_index) -> list[dict]:
    """Recompute one join from the keyed citation to the extracted section and CRE."""
    errors = []
    shared = mapping.get("shared_standards") or []
    method = mapping.get("match_method")
    if method == "curated_semantic":
        if shared:
            errors.append(error("E_EMPTY_MAPPINGS_WHEN_MAPPED", "curated_semantic mappings must have empty shared_standards"))
        return errors
    if method in ("shared_standard_citation", "hybrid") and not shared:
        errors.append(error("E_EMPTY_MAPPINGS_WHEN_MAPPED", f"{method} requires a non-empty shared_standards array"))
        return errors
    cre_id = mapping.get("cre_id")
    by_cre = pointer_index["by_cre"]
    for index, anchor in enumerate(shared):
        path = f"shared_standards[{index}]"
        key = anchor.get("site_mapping_key")
        citation = anchor.get("site_citation")
        section_id = anchor.get("standard_section_id")
        standard_name = anchor.get("standard_name")
        via_control = anchor.get("via_control")
        if key == AICM_MAPPING_KEY:
            errors.append(
                error(
                    "E_CITATION_MISMATCH",
                    "AI Controls Matrix (AICM) to Cloud Controls Matrix overlap is a candidate until reviewed equivalence",
                    path,
                )
            )
            continue
        if source_type == "obligation":
            if not via_control:
                errors.append(error("E_CITATION_MISMATCH", "obligation shared_standards requires via_control", path))
                continue
            control_entry = sources["controls"].get(via_control)
            obligation = sources["obligations"].get(source_id)
            if not control_entry or not obligation or not control_cites_obligation(control_entry, obligation, sources):
                errors.append(
                    error(
                        "E_CITATION_MISMATCH",
                        "via_control does not cite this obligation",
                        path,
                    )
                )
                continue
            stored = (control_entry["record"].get("mappings") or {}).get(key)
        else:
            if via_control:
                errors.append(error("E_CITATION_MISMATCH", "control shared_standards must omit via_control", path))
                continue
            control_entry = sources["controls"].get(source_id)
            if not control_entry:
                errors.append(error("E_SOURCE_ID_MISSING", "control source_id is unknown", source_id))
                continue
            stored = (control_entry["record"].get("mappings") or {}).get(key)
        if citation != stored:
            errors.append(
                error(
                    "E_CITATION_MISMATCH",
                    "site_citation does not equal mappings[site_mapping_key] byte for byte",
                    path,
                )
            )
            continue
        if _skip_na(stored):
            errors.append(error("E_CITATION_MISMATCH", "keyed citation is empty or N/A", path))
            continue
        expected_name = MAPPING_KEY_TO_STANDARD.get(key)
        if expected_name and standard_name != expected_name:
            errors.append(
                error(
                    "E_CITATION_MISMATCH",
                    "standard_name is not the OpenCRE published name for this site_mapping_key",
                    path,
                )
            )
            continue
        extracted = extract_section_ids(key, stored)
        if section_id not in extracted:
            errors.append(
                error(
                    "E_CITATION_MISMATCH",
                    "standard_section_id is not an identifier extracted from the keyed citation",
                    path,
                )
            )
            continue
        if (standard_name, section_id) not in (by_cre.get(cre_id) or set()):
            errors.append(
                error(
                    "E_CITATION_MISMATCH",
                    "pinned snapshot does not link this (standard_name, standard_section_id) pair to the mapping cre_id",
                    path,
                )
            )
    return errors


def validate_decisions(decisions_doc, sources, schema_validator=None) -> list[dict]:
    errors = []
    if schema_validator is not None:
        for err in schema_validator.iter_errors(decisions_doc):
            errors.append(error("E_SCHEMA_INVALID", err.message, "/".join(str(p) for p in err.path)))
    seen = set()
    expected = {(t, i) for t, i, _, _ in expected_source_ids(sources)}
    for index, decision in enumerate(decisions_doc.get("decisions") or []):
        path = f"decisions[{index}]"
        source_type = decision.get("source_type")
        source_id = decision.get("source_id")
        key = (source_type, source_id)
        if key in seen:
            errors.append(error("E_SOURCE_COVERAGE_MISMATCH", "duplicate typed source_id", path))
        seen.add(key)
        if key not in expected:
            errors.append(error("E_SOURCE_ID_MISSING", "decision source_id is not an in-scope source record", path))
        if source_type == "control":
            parsed = parse_control_id(source_id or "")
            entry = sources["controls"].get(source_id)
            if not parsed or not entry or entry["source_file"] != f"data/{parsed[0]}-controls.json":
                errors.append(error("E_SOURCE_ID_MISSING", "control source_id is not the canonical form for its file", path))
        elif source_type == "obligation":
            if source_id not in sources["obligations"]:
                errors.append(error("E_SOURCE_ID_MISSING", "obligation source_id is missing", path))
        if decision.get("decision") == "unmapped_no_cre_fit":
            note = decision.get("decision_note")
            if not isinstance(note, str) or not note.strip():
                errors.append(error("E_SCHEMA_INVALID", "blank unmapped_no_cre_fit reason", path))
        if decision.get("decision") == "mapped" and not decision.get("mappings"):
            errors.append(error("E_EMPTY_MAPPINGS_WHEN_MAPPED", "mapped decision has empty mappings", path))
        if decision.get("decision") != "mapped" and decision.get("mappings"):
            errors.append(error("E_EMPTY_MAPPINGS_WHEN_MAPPED", "unmapped decision has non-empty mappings", path))
        if hti5_removed_obligation(source_id):
            errors.append(
                error(
                    "E_HTI5_HOLD",
                    "HTI-5 removed obligations must have no decision row",
                    path,
                )
            )
        for mindex, mapping in enumerate(decision.get("mappings") or []):
            mpath = f"{path}.mappings[{mindex}]"
            errors.extend(_mapping_field_errors(mapping, mpath, live=True, sources=sources))
        for rindex, retired in enumerate(decision.get("retired_mappings") or []):
            rpath = f"{path}.retired_mappings[{rindex}]"
            for field in ("retired_snapshot_id", "retired_snapshot_sha256", "retirement_reason", "retired_on"):
                if not retired.get(field):
                    errors.append(error("E_RETIRED_LINK_LIVE", f"retired_mappings item missing {field}", rpath))
            if retired.get("retired_on") and not DATE_RE.match(str(retired.get("retired_on"))):
                errors.append(error("E_RETIRED_LINK_LIVE", "retired_on is not a valid date", rpath))
    return errors


def _mapping_field_errors(mapping, path, live, sources) -> list[dict]:
    errors = []
    status = mapping.get("review_status")
    verified_by = mapping.get("verified_by")
    verified_on = mapping.get("verified_on")
    if status == "proposed":
        if verified_by is not None or verified_on is not None:
            errors.append(error("E_UNVERIFIED_DATE", "proposed mapping must have null verified_by and verified_on", path))
    if status == "verified":
        if not isinstance(verified_by, str) or not verified_by.strip():
            errors.append(error("E_VERIFIED_MISSING_META", "verified mapping has a blank reviewer", path))
        if not isinstance(verified_on, str) or not DATE_RE.match(verified_on):
            errors.append(error("E_VERIFIED_MISSING_META", "verified mapping has an invalid or missing date", path))
        elif not _valid_calendar_date(verified_on):
            errors.append(error("E_VERIFIED_MISSING_META", "verified_on is not a valid calendar date", path))
    method = mapping.get("match_method")
    shared = mapping.get("shared_standards") or []
    if method in ("shared_standard_citation", "hybrid") and not shared:
        errors.append(error("E_EMPTY_MAPPINGS_WHEN_MAPPED", f"{method} requires shared_standards", path))
    if method == "curated_semantic" and shared:
        errors.append(error("E_EMPTY_MAPPINGS_WHEN_MAPPED", "curated_semantic must have empty shared_standards", path))
    if live and mapping.get("cre_id") and mapping.get("cre_id") not in sources["compact_by_id"]:
        errors.append(error("E_CRE_ID_UNKNOWN", "live mapping cre_id is not in the pinned compact catalog", path))
    return errors


def _valid_calendar_date(value: str) -> bool:
    try:
        date_cls.fromisoformat(value)
        return True
    except ValueError:
        return False


def validate_crosswalk(doc, sources, pointer_index, schema_validator=None) -> list[dict]:
    errors = []
    if schema_validator is not None:
        for err in schema_validator.iter_errors(doc):
            errors.append(error("E_SCHEMA_INVALID", err.message, "/".join(str(p) for p in err.path)))
    assignment_set = set(assignment_values(sources["personas"]))
    acc = find_accountability(doc, assignment_set)
    if acc["hits"]:
        errors.append(
            error(
                "E_ACCOUNTABILITY_FIELD",
                "accountability key or assignment value present",
                acc["hits"][0]["path"],
            )
        )
    if _contains_g10(doc):
        errors.append(error("E_G10_INTERNAL_GAP_STATUS", "held internal gap-status field is present"))
    for rel, expected in BINDING_SHA256.items():
        actual = sha256_file(rel)
        if actual != expected:
            errors.append(error("E_BINDING_CHANGED", f"{rel} is not byte-identical to the baseline"))
    hashes = doc.get("site_data_hashes") or {}
    expected_hashes = site_data_hashes()
    for rel in HASH_INPUTS:
        if hashes.get(rel) != expected_hashes[rel]:
            errors.append(error("E_SCHEMA_INVALID", f"site_data_hashes missing or stale for {rel}"))
    records = doc.get("records") or []
    expected_rows = expected_source_ids(sources)
    expected_ids = [(t, i) for t, i, _, _ in expected_rows]
    seen_ids = []
    for rec in records:
        seen_ids.append((rec.get("source_type"), rec.get("source_id")))
    if len(records) != SOURCE_RECORD_COUNT or sorted(seen_ids) != sorted(expected_ids):
        errors.append(error("E_SOURCE_COVERAGE_MISMATCH", "record set is not the 186 obligation ids plus 327 canonical control ids"))
    if len(seen_ids) != len(set(seen_ids)):
        errors.append(error("E_SOURCE_COVERAGE_MISMATCH", "a source_id appears twice"))
    sorted_records = sorted(
        records,
        key=lambda row: (0 if row.get("source_type") == "control" else 1, row.get("source_id") or ""),
    )
    if [ (r.get("source_type"), r.get("source_id")) for r in records ] != [
        (r.get("source_type"), r.get("source_id")) for r in sorted_records
    ]:
        errors.append(error("E_DRIFT", "records are not sorted by source_type (control, then obligation) then source_id"))
    compact_by_id = sources["compact_by_id"]
    by_cre = pointer_index["by_cre"]
    computed_coverage_records = []
    for index, rec in enumerate(records):
        path = f"records[{index}]"
        errors.extend(_validate_record(rec, path, sources, pointer_index, compact_by_id, by_cre))
        computed_coverage_records.append(rec)
        for key in rec.keys():
            if key in FORBIDDEN_OPENCRE_KEYS:
                errors.append(error("E_CC0_ALLOWLIST_VIOLATION", f"forbidden OpenCRE field {key}", path))
        for mapping in rec.get("mappings") or []:
            for key in mapping.keys():
                if key in FORBIDDEN_OPENCRE_KEYS:
                    errors.append(error("E_CC0_ALLOWLIST_VIOLATION", f"forbidden OpenCRE field {key}", path))
            for anchor in mapping.get("shared_standards") or []:
                for key in anchor.keys():
                    if key in FORBIDDEN_OPENCRE_KEYS:
                        errors.append(error("E_CC0_ALLOWLIST_VIOLATION", f"forbidden OpenCRE field {key}", path))
        for bridge in rec.get("standard_bridges") or []:
            for key in bridge.keys():
                if key in FORBIDDEN_OPENCRE_KEYS:
                    errors.append(error("E_CC0_ALLOWLIST_VIOLATION", f"forbidden OpenCRE field {key}", path))
            if bridge.get("pointer_provenance") != "published_source":
                errors.append(error("E_STANDARD_BRIDGE_MISMATCH", "bridge tuple lacks pointer_provenance published_source", path))
    expected_coverage = coverage_summary(computed_coverage_records, pointer_index)
    stored = doc.get("coverage_summary") or {}
    if stored.get("source_records") != SOURCE_RECORD_COUNT or stored.get("obligations") != OBLIGATION_COUNT or stored.get("controls") != CONTROL_COUNT:
        errors.append(error("E_SOURCE_COVERAGE_MISMATCH", "coverage_summary source totals are wrong"))
    if stored.get("by_status") != expected_coverage["by_status"] or stored.get("by_source_type") != expected_coverage["by_source_type"]:
        errors.append(error("E_STANDARD_BRIDGE_MISMATCH", "coverage totals by source_type or mapping_status do not match the records"))
    if stored.get("standard_bridges") != expected_coverage["standard_bridges"]:
        errors.append(error("E_STANDARD_BRIDGE_MISMATCH", "coverage_summary bridge counts differ from the stored tuple set"))
    return errors


def _validate_record(rec, path, sources, pointer_index, compact_by_id, by_cre) -> list[dict]:
    errors = []
    source_type = rec.get("source_type")
    source_id = rec.get("source_id")
    source_file = rec.get("source_file")
    if source_type == "control":
        parsed = parse_control_id(source_id or "")
        entry = sources["controls"].get(source_id)
        if not parsed or not entry:
            errors.append(error("E_SOURCE_ID_MISSING", "control source_id is not canonical or is missing", path))
        else:
            expected_file = f"data/{parsed[0]}-controls.json"
            if source_file != expected_file or entry["source_file"] != expected_file:
                errors.append(error("E_SOURCE_ID_MISSING", "source_file does not match the control slug", path))
            if rec.get("source_title") != entry["record"]["title"]:
                errors.append(error("E_SOURCE_ID_MISSING", "source_title does not match the control title", path))
            if rec.get("lifecycle_state") != "active":
                errors.append(error("E_LIFECYCLE_STATE_MISMATCH", "control lifecycle_state must be active", path))
            for field in ("instrument_id", "lifecycle_basis", "current_obligation"):
                if field in rec:
                    errors.append(error("E_SCHEMA_INVALID", f"obligation field {field} is not allowed on a control", path))
    elif source_type == "obligation":
        req = sources["obligations"].get(source_id)
        if not req:
            errors.append(error("E_SOURCE_ID_MISSING", "obligation source_id does not exist", path))
        else:
            if source_file != "data/moral-regulatory-hierarchy.json":
                errors.append(error("E_SOURCE_ID_MISSING", "obligation source_file is wrong", path))
            expected_title = req["title"]
            override = obligation_display_override(req)
            if override:
                expected_title = f"{req['title']} [{override[0]}]"
            if rec.get("source_title") != expected_title:
                errors.append(error("E_SOURCE_ID_MISSING", "source_title does not match the obligation title", path))
            instrument = sources["instruments"].get(req["instrument"])
            facts = lifecycle_facts(instrument or {})
            if rec.get("instrument_id") != req["instrument"]:
                errors.append(error("E_SOURCE_ID_MISSING", "instrument_id does not match the obligation instrument", path))
            expected_state = facts["lifecycle_state"]
            expected_current = facts["current_obligation"]
            if override:
                expected_state = override[1]
                expected_current = override[2]
            if rec.get("lifecycle_state") != expected_state or rec.get("current_obligation") != expected_current:
                errors.append(error("E_LIFECYCLE_STATE_MISMATCH", "lifecycle_state or current_obligation differs from regulations.json", path))
            if rec.get("lifecycle_basis") != facts["lifecycle_basis"]:
                errors.append(error("E_LIFECYCLE_STATE_MISMATCH", "lifecycle_basis does not copy the regulations.json facts", path))
    mappings = rec.get("mappings") or []
    mapping_status = rec.get("mapping_status")
    if mappings:
        recomputed = derive_mapping_status(mappings, None)
    elif mapping_status == "unmapped_no_cre_fit":
        recomputed = "unmapped_no_cre_fit"
        note = rec.get("decision_note")
        if not isinstance(note, str) or not note.strip():
            errors.append(error("E_SCHEMA_INVALID", "unmapped_no_cre_fit requires a non-blank decision_note", path))
    else:
        recomputed = "unmapped_pending_review"
    if mapping_status != recomputed:
        errors.append(error("E_STATUS_DERIVATION", "mapping_status differs from the derivation rule", path))
    if hti5_removed_obligation(source_id):
        if mapping_status != "unmapped_pending_review":
            errors.append(
                error(
                    "E_HTI5_HOLD",
                    "HTI-5 removed obligations must stay unmapped_pending_review",
                    path,
                )
            )
        if rec.get("lifecycle_state") != "superseded":
            errors.append(
                error(
                    "E_HTI5_HOLD",
                    "HTI-5 removed obligations must stay superseded",
                    path,
                )
            )
        if rec.get("current_obligation") is not False:
            errors.append(
                error(
                    "E_HTI5_HOLD",
                    "HTI-5 removed obligations must not be current",
                    path,
                )
            )
        if mappings:
            errors.append(
                error(
                    "E_HTI5_HOLD",
                    "HTI-5 removed obligations must have no mapping links",
                    path,
                )
            )
    if mapping_status in ("verified", "proposed") and not mappings:
        errors.append(error("E_EMPTY_MAPPINGS_WHEN_MAPPED", "mapped status has empty mappings", path))
    if mapping_status in ("unmapped_no_cre_fit", "unmapped_pending_review") and mappings:
        errors.append(error("E_EMPTY_MAPPINGS_WHEN_MAPPED", "unmapped status has non-empty mappings", path))
    cre_seen = []
    for mindex, mapping in enumerate(mappings):
        mpath = f"{path}.mappings[{mindex}]"
        cre_id = mapping.get("cre_id")
        if cre_id in cre_seen:
            errors.append(error("E_DUPLICATE_CRE_LINK", "the same cre_id appears twice in one record", mpath))
        cre_seen.append(cre_id)
        if cre_id not in compact_by_id:
            errors.append(error("E_CRE_ID_UNKNOWN", "live mapping cre_id is not in the pinned compact catalog", mpath))
        else:
            official = compact_by_id[cre_id]["title"]
            if mapping.get("cre_name") != official:
                errors.append(error("E_CRE_NAME_DRIFT", "cre_name does not equal the compact catalog title", mpath))
        errors.extend(_mapping_field_errors(mapping, mpath, live=True, sources=sources))
        errors.extend(anchor_join(source_type, source_id, mapping, sources, pointer_index))
        for aindex, anchor in enumerate(mapping.get("shared_standards") or []):
            apath = f"{mpath}.shared_standards[{aindex}]"
            pair = (anchor.get("standard_name"), anchor.get("standard_section_id"))
            if pair not in (by_cre.get(cre_id) or set()):
                errors.append(error("E_STALE_STANDARD_POINTER", "live shared_standards pointer is not an upstream link of this CRE", apath))
    expected_bridge = derived_bridges(mappings, pointer_index)
    stored_bridge = rec.get("standard_bridges") or []
    if stored_bridge != expected_bridge:
        errors.append(error("E_STANDARD_BRIDGE_MISMATCH", "stored standard_bridges is not the distinct tuple set from verified mappings", path))
    if mapping_status in ("proposed", "unmapped_no_cre_fit", "unmapped_pending_review") and stored_bridge:
        errors.append(error("E_STANDARD_BRIDGE_MISMATCH", "proposed or unmapped record must have empty standard_bridges", path))
    for bindex, bridge in enumerate(stored_bridge):
        bpath = f"{path}.standard_bridges[{bindex}]"
        pair = (bridge.get("standard_name"), bridge.get("standard_section_id"))
        if pair not in (by_cre.get(bridge.get("cre_id")) or set()):
            errors.append(error("E_STALE_STANDARD_POINTER", "live standard_bridges pointer is not an upstream link of this CRE", bpath))
    return errors


def _contains_g10(value) -> bool:
    if isinstance(value, dict):
        for key, child in value.items():
            if isinstance(key, str) and G10_FIELD in key:
                return True
            if _contains_g10(child):
                return True
        return False
    if isinstance(value, list):
        return any(_contains_g10(item) for item in value)
    if isinstance(value, str):
        return G10_FIELD in value
    return False


def decisions_by_source(decisions_doc) -> dict:
    out = {}
    for decision in decisions_doc.get("decisions") or []:
        out[(decision["source_type"], decision["source_id"])] = decision
    return out


def build_public_mapping(decision_mapping, compact_by_id) -> dict:
    cre_id = decision_mapping["cre_id"]
    mapping = {
        "cre_id": cre_id,
        "cre_name": compact_by_id[cre_id]["title"],
        "cre_provenance": "published_source",
        "relation_type": decision_mapping["relation_type"],
        "match_method": decision_mapping["match_method"],
        "shared_standards": [dict(item) for item in decision_mapping.get("shared_standards") or []],
        "rationale": decision_mapping["rationale"],
        "review_status": decision_mapping["review_status"],
        "verified_by": decision_mapping.get("verified_by"),
        "verified_on": decision_mapping.get("verified_on"),
    }
    return mapping


def build_record(source_type, source_id, source_file, source_title, sources, pointer_index, decision) -> dict:
    mappings = []
    decision_value = None
    decision_note = None
    if decision:
        decision_value = decision.get("decision")
        decision_note = decision.get("decision_note")
        if decision_value == "mapped":
            compact_by_id = sources["compact_by_id"]
            live = []
            for item in decision.get("mappings") or []:
                if item.get("cre_id") in compact_by_id:
                    live.append(build_public_mapping(item, compact_by_id))
            live.sort(key=lambda row: row["cre_id"])
            mappings = live
    mapping_status = derive_mapping_status(mappings, decision_value)
    record = {
        "source_type": source_type,
        "source_id": source_id,
        "source_file": source_file,
        "source_title": source_title,
    }
    if source_type == "obligation":
        req = sources["obligations"][source_id]
        instrument = sources["instruments"][req["instrument"]]
        facts = lifecycle_facts(instrument)
        record["instrument_id"] = req["instrument"]
        record["lifecycle_state"] = facts["lifecycle_state"]
        record["lifecycle_basis"] = facts["lifecycle_basis"]
        record["current_obligation"] = facts["current_obligation"]
        override = obligation_display_override(req)
        if override:
            record["source_title"] = f"{source_title} [{override[0]}]"
            record["lifecycle_state"] = override[1]
            record["current_obligation"] = override[2]
    else:
        record["lifecycle_state"] = "active"
    record["mapping_status"] = mapping_status
    if mapping_status == "unmapped_no_cre_fit" and decision_note:
        record["decision_note"] = decision_note
    record["provenance"] = "site_synthesized"
    record["mappings"] = mappings
    record["standard_bridges"] = derived_bridges(mappings, pointer_index)
    return record


def build_crosswalk(sources, pointer_index) -> dict:
    decision_map = decisions_by_source(sources["decisions_doc"])
    records = []
    for source_type, source_id, source_file, source_title in expected_source_ids(sources):
        decision = decision_map.get((source_type, source_id))
        records.append(
            build_record(source_type, source_id, source_file, source_title, sources, pointer_index, decision)
        )
    records.sort(key=lambda row: (0 if row["source_type"] == "control" else 1, row["source_id"]))
    doc = {
        "dataset": "roca-opencre-crosswalk",
        "dataset_version": DATASET_VERSION,
        "schema_version": SCHEMA_VERSION,
        "generated_from": GENERATED_FROM,
        "opencre_snapshot_id": OPENCRE_SNAPSHOT_ID,
        "opencre_snapshot_tag": OPENCRE_SNAPSHOT_TAG,
        "opencre_snapshot_commit": OPENCRE_SNAPSHOT_COMMIT,
        "opencre_snapshot_retrieved_on": OPENCRE_SNAPSHOT_RETRIEVED_ON,
        "opencre_canonical_sha256": OPENCRE_CANONICAL_SHA256,
        "opencre_license": OPENCRE_LICENSE,
        "site_data_hashes": site_data_hashes(),
        "scope_note": SCOPE_NOTE,
        "coverage_summary": coverage_summary(records, pointer_index),
        "records": records,
        "changelog": [dict(item) for item in CHANGELOG],
    }
    return doc


def retired_live_errors(decision, sources) -> list[dict]:
    errors = []
    live_ids = {item.get("cre_id") for item in decision.get("mappings") or []}
    for item in decision.get("retired_mappings") or []:
        cre_id = item.get("cre_id")
        if cre_id in live_ids:
            errors.append(error("E_RETIRED_LINK_LIVE", "retired link remains in live mappings"))
        if item.get("retirement_reason") == "cre_removed" and cre_id in live_ids:
            errors.append(error("E_RETIRED_LINK_LIVE", "removed CRE left in live mappings"))
    for item in decision.get("mappings") or []:
        cre_id = item.get("cre_id")
        if cre_id and cre_id not in sources["compact_by_id"]:
            errors.append(error("E_RETIRED_LINK_LIVE", "live mapping names a CRE absent from the pinned snapshot"))
            errors.append(error("E_CRE_ID_UNKNOWN", "live mapping cre_id is not in the pinned compact catalog"))
    return errors


CSV_COLUMNS = (
    "source_type",
    "source_id",
    "source_title",
    "instrument_id",
    "lifecycle_state",
    "current_obligation",
    "mapping_status",
    "cre_id",
    "cre_name",
    "relation_type",
    "match_method",
    "review_status",
    "verified_by",
    "verified_on",
    "anchor_standard_names",
    "anchor_section_ids",
    "via_controls",
    "decision_note",
)
CSV_LIST_SEP = "|"


_FORMULA_START = frozenset("=+-@")


def csv_cell_needs_formula_guard(text: str) -> bool:
    """True when a spreadsheet would treat the cell as a formula."""
    if text.startswith("\t") or text.startswith("\r"):
        return True
    stripped = text.lstrip(" \t\r\n")
    return bool(stripped) and stripped[0] in _FORMULA_START


def csv_cell(value) -> str:
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    text = str(value)
    if csv_cell_needs_formula_guard(text):
        return "'" + text
    return text


def aligned_anchor_fields(mapping: dict | None) -> tuple[str, str, str]:
    """Join shared-standard anchors in stored order, keeping empty positions aligned."""
    if not mapping:
        return "", "", ""
    standards = mapping.get("shared_standards") or []
    if not standards:
        return "", "", ""
    names = []
    sections = []
    vias = []
    for item in standards:
        names.append(csv_cell(item.get("standard_name")))
        sections.append(csv_cell(item.get("standard_section_id")))
        vias.append(csv_cell(item.get("via_control")))
    return (
        CSV_LIST_SEP.join(names),
        CSV_LIST_SEP.join(sections),
        CSV_LIST_SEP.join(vias),
    )


def csv_row_from_record(record: dict, mapping: dict | None) -> list[str]:
    names, sections, vias = aligned_anchor_fields(mapping)
    current = record.get("current_obligation")
    current_cell = csv_cell(current) if "current_obligation" in record else ""
    return [
        csv_cell(record.get("source_type")),
        csv_cell(record.get("source_id")),
        csv_cell(record.get("source_title")),
        csv_cell(record.get("instrument_id")),
        csv_cell(record.get("lifecycle_state")),
        current_cell,
        csv_cell(record.get("mapping_status")),
        csv_cell((mapping or {}).get("cre_id")),
        csv_cell((mapping or {}).get("cre_name")),
        csv_cell((mapping or {}).get("relation_type")),
        csv_cell((mapping or {}).get("match_method")),
        csv_cell((mapping or {}).get("review_status")),
        csv_cell((mapping or {}).get("verified_by")),
        csv_cell((mapping or {}).get("verified_on")),
        names,
        sections,
        vias,
        csv_cell(record.get("decision_note")),
    ]


def build_crosswalk_csv(doc: dict) -> str:
    """Flat analyst CSV: one row per CRE link, one row for each unmapped record."""
    rows = []
    for record in doc.get("records") or []:
        mappings = record.get("mappings") or []
        if mappings:
            for mapping in mappings:
                rows.append(csv_row_from_record(record, mapping))
        else:
            rows.append(csv_row_from_record(record, None))
    rows.sort(key=lambda row: (row[0], row[1], row[7]))
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n", quoting=csv.QUOTE_MINIMAL)
    writer.writerow(CSV_COLUMNS)
    writer.writerows(rows)
    return buf.getvalue()


MAP_DATASET = "roca-opencre-map"
MAP_OUT_REL = "data/roca-opencre-map.json"
RESEARCH_INDEX_PREFIX = ".github/" + "research-index/"


def dump_compact(obj) -> str:
    """Minified JSON with sorted keys and a trailing newline."""
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n"


def build_relationship_map(export_doc, compact_doc) -> dict:
    """Project the public crosswalk into the Relationship Map payload.

    Each export record keeps its typed source id, mapping status, and
    lifecycle state. Verified links keep CRE id and relation type only.
    Titles list only catalog names used by those verified links.
    """
    compact_titles = {}
    for row in compact_doc.get("records") or []:
        cre_id = row.get("cre_id")
        title = row.get("title")
        if isinstance(cre_id, str) and isinstance(title, str):
            compact_titles[cre_id] = title
    used = {}
    records = []
    for rec in export_doc.get("records") or []:
        verified = []
        seen = set()
        for mapping in rec.get("mappings") or []:
            if mapping.get("review_status") != "verified":
                continue
            cre_id = mapping.get("cre_id")
            relation = mapping.get("relation_type")
            if cre_id in seen:
                continue
            seen.add(cre_id)
            verified.append({"cre_id": cre_id, "relation_type": relation})
            title = compact_titles.get(cre_id)
            if not isinstance(title, str) or not title.strip():
                raise SystemExit("verified CRE " + str(cre_id) + " is missing from the compact catalog")
            used[cre_id] = title
        verified.sort(key=lambda row: row["cre_id"])
        row = {
            "source_id": rec["source_id"],
            "source_type": rec["source_type"],
            "mapping_status": rec["mapping_status"],
            "lifecycle_state": rec["lifecycle_state"],
            "verified": verified,
        }
        if rec.get("source_type") == "obligation":
            row["current_obligation"] = rec["current_obligation"]
        records.append(row)
    titles = [{"cre_id": cre_id, "title": used[cre_id]} for cre_id in sorted(used)]
    return {
        "dataset": MAP_DATASET,
        "schema_version": SCHEMA_VERSION,
        "records": records,
        "titles": titles,
    }


def map_hold_errors(doc, text: str) -> list[str]:
    """Hard Gate G10: the map file must omit the held field and research-index paths."""
    errors = []
    if _contains_g10(doc) or G10_FIELD in text:
        errors.append("held G10 field")
    if RESEARCH_INDEX_PREFIX in text:
        errors.append("held research-index path")
    return errors


def assert_map_public(doc, text: str) -> None:
    errors = map_hold_errors(doc, text)
    if errors:
        raise SystemExit("map file contains " + ", ".join(errors))
