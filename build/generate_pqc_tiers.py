#!/usr/bin/env python3
"""Compute PQC touchpoint tiers from labeled facts.

Spec 07. Priority, why, tier_basis, and provisional are derived. They are not
hand-assigned. Facts, fact labels, and deployment models are the inputs this
script writes from the approved example and retention table.

  python3 build/generate_pqc_tiers.py           # rewrite the data file
  python3 build/generate_pqc_tiers.py --check   # fail if the file disagrees

The write path refuses to emit a file unless the tier counts match the
approved result (P1 32, P2 32, P3 53, gap 11). It does not adjust facts to
force those counts.

Signer lifetime stays in secrecy_years. protection_lifetime_years is not
added. The retention research file is not in this repository, so source_refs
resolve against the sources list stored in the touchpoints file. That list
holds only the row ids named in the spec.
"""

import argparse
import datetime as dt
import json
import os
import subprocess
import sys

import jsonschema

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(ROOT, "data", "pqc-touchpoints.json")
TIMELINE_PATH = os.path.join(ROOT, "data", "pqc-timeline.json")
SCHEMA_PATH = os.path.join(ROOT, "schemas", "pqc-touchpoints.schema.json")
EXPECTED_PATH = os.path.join(ROOT, "tests", "pqc-tier-expected.json")

LBL_EXAMPLE = "Example assumption (site reading, not CoSAI or NIST text)"
LBL_INFER = "Secrecy years inferred from cited retention period (site reading, not CoSAI or NIST text)"
LBL_CITED = (
    "Cited HIPAA duration, site reading for the tier. 50 years counts from death; "
    "it is a ceiling on the HIPAA duty (45 CFR 164.502(f)), not a cryptographic protection "
    "lifetime or a secrecy floor. The tier uses it as a planning value. "
    "Site reading, not CoSAI, NIST or legal text."
)
FACT_AS_OF = "2026-12-14"
DATA_URL = "/data/pqc-touchpoints.json"
P1_YEAR_REF = "pqc-timeline.p1_secrecy_year"
SHORT_LIVED_REF = "derived from secrecy_reference_date and pqc-timeline.p1_secrecy_year"

# Approved spec 07 result. The write path stops if the computation disagrees.
REQUIRED_TOTAL = {"P1": 32, "P2": 32, "P3": 53, "gap": 11}
REQUIRED_PER_SYSTEM = {
    "sys.o2c-agentic": {"P1": 4, "P2": 4, "P3": 2, "gap": 1},
    "sys.case-agentic": {"P1": 1, "P2": 1, "P3": 8, "gap": 1},
    "sys.case-ai-saas": {"P1": 1, "P2": 1, "P3": 11, "gap": 1},
    "sys.h2r-agentic": {"P1": 4, "P2": 4, "P3": 3, "gap": 1},
    "sys.i2r-agentic": {"P1": 4, "P2": 4, "P3": 2, "gap": 1},
    "sys.l2o-agentic": {"P1": 4, "P2": 4, "P3": 2, "gap": 1},
    "sys.p2f-agentic": {"P1": 4, "P2": 4, "P3": 2, "gap": 1},
    "sys.p2p-agentic": {"P1": 4, "P2": 4, "P3": 2, "gap": 1},
    "sys.q2a-saas": {"P1": 1, "P2": 1, "P3": 11, "gap": 1},
    "sys.r2f-agentic": {"P1": 1, "P2": 1, "P3": 8, "gap": 1},
    "sys.r2r-agentic": {"P1": 4, "P2": 4, "P3": 2, "gap": 1},
}
REQUIRED_BY_KIND = {
    "inventory:gap": 11,
    "link:P1": 21,
    "link:P2": 18,
    "link:P3": 22,
    "signer_verifier:P1": 11,
    "signer_verifier:P3": 22,
    "store:P2": 14,
    "store:P3": 9,
}
REQUIRED_SECRECY_BASIS = {
    "cited_source": 1,
    "inferred_from_retention": 50,
    "example_assumption": 55,
}
REQUIRED_FLAGS = {
    "no_citation": 55,
    "signer_lifetime": 22,
    "california_specific": 20,
    "partly_verified": 1,
    "confidentiality_period": 1,
    "conditional_covered_entity": 1,
    "auditor_workpaper_inference": 6,
    "statute_of_limitations_floor": 6,
}
REQUIRED_FILLED = {
    "secrecy_years": 106,
    "current_algorithm": 117,
    "replaceable_in_place": 117,
    "inventory_owner": 0,
    "target_standard": 0,
    "target_date": 0,
}
TIER_KEYS = ("P1", "P2", "P3", "gap")
DRIVING = ("secrecy_years", "current_algorithm", "replaceable_in_place")
FACT_KEYS = DRIVING + ("inventory_owner", "target_standard", "target_date")
CONFIRMED = {"cited_source", "owner_confirmed"}
BASIS_STRENGTH = {
    "unknown": 0,
    "example_assumption": 1,
    "vendor_evidence_pending": 2,
    "inferred_from_retention": 3,
    "cited_source": 4,
    "owner_confirmed": 5,
}
ALLOWED_SOURCE_PHRASES = (LBL_EXAMPLE, LBL_INFER, LBL_CITED, "Not CoSAI or NIST text")
# The guide no longer fetches this file. build/generate_pqc_guide.py writes
# its facts into static HTML and --check fails when that page drifts.
# The tool page still has to request the file.
PAGE_FILES = (
    "tools/threat-model/index.html",
)

# Section 2 deployment models. Every value is an example assumption.
MODELS = [
    {
        "id": "tls-proxy",
        "text": "TLS-terminating reverse proxy or API gateway (nginx-style), or the platform TLS library",
        "current_algorithm": "TLS 1.3 with elliptic-curve key exchange",
        "replaceable_in_place": True,
    },
    {
        "id": "mesh-sidecar",
        "text": "Provider-managed service-mesh sidecar, mutual TLS",
        "current_algorithm": "TLS 1.3 with elliptic-curve key exchange",
        "replaceable_in_place": True,
    },
    {
        "id": "kms-storage",
        "text": "Managed database or object storage with provider key management",
        "current_algorithm": "AES-256 data encryption; key wrapping by key management service",
        "replaceable_in_place": True,
    },
    {
        "id": "mail-queue",
        "text": "Mail or message gateway and queue with platform encryption",
        "current_algorithm": "TLS in transit; AES-256 at rest",
        "replaceable_in_place": True,
    },
    {
        "id": "vpn-appliance",
        "text": "Site-to-site VPN on a firewall appliance",
        "current_algorithm": "IPsec IKEv2 with elliptic-curve key exchange",
        "replaceable_in_place": False,
    },
    {
        "id": "fw-verifier",
        "text": "Firmware or hardware root-of-trust verifier on an edge or OT host",
        "current_algorithm": "ECDSA P-256 signature check",
        "replaceable_in_place": False,
    },
    {
        "id": "idp-token",
        "text": "Software token signer in the platform identity service",
        "current_algorithm": "JWT signed with ES256",
        "replaceable_in_place": True,
    },
    {
        "id": "model-signer",
        "text": "Software signing of model artifacts in a registry",
        "current_algorithm": "Software signature on model artifact",
        "replaceable_in_place": True,
    },
]
BY_ID = {
    "tp.f13": "tls-proxy",
    "tp.f1": "tls-proxy",
    "tp.f16": "tls-proxy",
    "tp.f2": "tls-proxy",
    "tp.x-customer-profile": "tls-proxy",
    "tp.x-case-history": "tls-proxy",
    "tp.x-q2a-corpus": "tls-proxy",
    "tp.x-q2a-log": "tls-proxy",
    "tp.f14-f15": "mesh-sidecar",
    "tp.stores": "kms-storage",
    "tp.health-plan-records": "kms-storage",
    "tp.inbound-docs": "mail-queue",
    "tp.inbound-channels": "mail-queue",
    "tp.inbound-apps": "mail-queue",
    "tp.i2r-inbound": "mail-queue",
    "tp.l2o-inbound": "mail-queue",
    "tp.p2f-inbound": "mail-queue",
    "tp.q2a-inbound": "mail-queue",
    "tp.r2f-inbound": "mail-queue",
    "tp.inbound-journals": "mail-queue",
    "tp.vpn": "vpn-appliance",
    "tp.network": "vpn-appliance",
    "tp.f17": "fw-verifier",
    "tp.identities": "idp-token",
    "tp.models": "model-signer",
}
SYS_PROC = {
    "sys.o2c-agentic": "o2c",
    "sys.case-agentic": "case",
    "sys.case-ai-saas": "case-saas",
    "sys.h2r-agentic": "h2r",
    "sys.i2r-agentic": "i2r",
    "sys.l2o-agentic": "l2o",
    "sys.p2f-agentic": "p2f",
    "sys.p2p-agentic": "p2p",
    "sys.q2a-saas": "q2a",
    "sys.r2f-agentic": "r2f",
    "sys.r2r-agentic": "r2r",
}
# Process secrecy: years, basis, source row ids, flags. Section 0.3.
# Secrecy years equal the cited retention years. That is an inference, not a
# confidentiality period, except HLT-2 which is handled below.
FINAL_SECRECY = {
    "o2c": (10, "inferred_from_retention", ["EXP-3"], []),
    "p2p": (10, "inferred_from_retention", ["EXP-3"], []),
    "p2f": (10, "inferred_from_retention", ["EXP-3"], []),
    "l2o": (10, "inferred_from_retention", ["EXP-3"], []),
    "r2r": (
        7,
        "inferred_from_retention",
        ["AUD-1", "AUD-2", "TAX-4", "TAX-3"],
        ["auditor_workpaper_inference", "statute_of_limitations_floor"],
    ),
    "h2r": (
        30,
        "inferred_from_retention",
        ["SAF-2", "SAF-3", "CA-4"],
        ["california_specific"],
    ),
    "case": (2, "inferred_from_retention", ["PRV-3"], ["california_specific"]),
    "case-saas": (2, "inferred_from_retention", ["PRV-3"], ["california_specific"]),
    "i2r": (7, "example_assumption", [], ["no_citation"]),
    "q2a": (1, "example_assumption", [], ["no_citation"]),
    "r2f": (3, "example_assumption", [], ["no_citation"]),
}
SOURCES = [
    {"id": "EXP-3", "citation": "31 CFR 501.601"},
    {"id": "AUD-1", "citation": "17 CFR 210.2-06(a)"},
    {"id": "AUD-2", "citation": "PCAOB AS 1215.14"},
    {"id": "TAX-4", "citation": "IRS, How long should I keep records? (Publication 583 topic page)"},
    {"id": "TAX-3", "citation": "26 U.S.C. 6501(e)(1)(A)"},
    {"id": "SAF-2", "citation": "29 CFR 1910.1020(d)(1)(i)"},
    {"id": "SAF-3", "citation": "29 CFR 1910.1020(d)(1)(ii)"},
    {"id": "CA-4", "citation": "Cal. Code Regs. tit. 8, 3204(d)(1)(A)"},
    {
        "id": "HLT-2",
        "citation": (
            "45 CFR 160.103 (definitions of covered entity, group health plan and protected health "
            "information, including paragraph (2)(iv)); 45 CFR 164.502(f)."
        ),
    },
    {"id": "CA-3", "citation": "Cal. Code Regs. tit. 2, 11013(c)"},
    {"id": "PRV-3", "citation": "Cal. Code Regs. tit. 11, 7101(a)"},
]
TOP_ORDER = (
    "pqc_touchpoints_version",
    "note",
    "method_steps",
    "priority_rules",
    "tier_rules",
    "deployment_models",
    "sources",
    "layers",
    "systems",
)
TP_ORDER = (
    "id",
    "name",
    "kind",
    "component_type",
    "target_ids",
    "node_ids",
    "link_ids",
    "layers",
    "boundary",
    "deployment_model",
    "priority",
    "provisional",
    "why",
    "tier_basis",
    "facts",
    "facts_basis",
    "standard_ids",
    "reading",
    "accountable",
    "accountable_note",
    "accountable_placeholder",
    "catalog_threat_id",
)


def load_json(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def write_json(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    text = json.dumps(obj, indent=2, ensure_ascii=False) + "\n"
    if "\u2014" in text or "\u2013" in text:
        raise SystemExit("refusing to write a file that contains an em dash or an en dash: " + path)
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(text)


def order_obj(obj, keys):
    out = {}
    for key in keys:
        if key in obj:
            out[key] = obj[key]
    for key in obj:
        if key not in out:
            out[key] = obj[key]
    return out


def label_for(basis):
    if basis == "example_assumption":
        return LBL_EXAMPLE
    if basis == "inferred_from_retention":
        return LBL_INFER
    if basis == "cited_source":
        return LBL_CITED
    if basis == "unknown":
        return ""
    raise ValueError("no label for basis " + basis)


def basis_entry(basis, source_refs, flags):
    return {
        "basis": basis,
        "label": label_for(basis),
        "source_refs": list(source_refs),
        "as_of": None if basis == "unknown" else FACT_AS_OF,
        "flags": list(flags),
    }


def unknown_entry():
    return basis_entry("unknown", [], [])


def deployment_models():
    rows = []
    for model in MODELS:
        rows.append({
            "id": model["id"],
            "text": model["text"],
            "current_algorithm": model["current_algorithm"],
            "replaceable_in_place": model["replaceable_in_place"],
            "basis": "example_assumption",
            "label": LBL_EXAMPLE,
        })
    return rows


def tier_rules(timeline):
    return {
        "version": "1",
        "p1_secrecy_year_ref": P1_YEAR_REF,
        "crossing_trigger": True,
        "short_lived_max_years_ref": SHORT_LIVED_REF,
        "secrecy_reference_date": timeline["as_of"],
    }


def secrecy_for(tp, sid):
    """Return the secrecy assignment, or None when the touchpoint has no facts."""
    if tp["kind"] == "inventory":
        return None
    tid = tp["id"]
    proc = SYS_PROC[sid]
    if tid == "tp.f17":
        return {"years": None, "basis": "unknown", "source_refs": [], "flags": []}
    if tid in ("tp.vpn", "tp.network"):
        return {"years": 1, "basis": "example_assumption", "source_refs": [], "flags": ["no_citation"]}
    if tid == "tp.identities":
        return {
            "years": 0,
            "basis": "example_assumption",
            "source_refs": [],
            "flags": ["no_citation", "signer_lifetime"],
        }
    if tid == "tp.models":
        return {
            "years": 3,
            "basis": "example_assumption",
            "source_refs": [],
            "flags": ["no_citation", "signer_lifetime"],
        }
    if proc == "h2r" and tid == "tp.stores":
        return {
            "years": 7,
            "basis": "example_assumption",
            "source_refs": [],
            "flags": ["no_citation"],
        }
    if proc == "h2r" and tid == "tp.health-plan-records":
        return {
            "years": 50,
            "basis": "cited_source",
            "source_refs": ["HLT-2"],
            "flags": ["confidentiality_period", "conditional_covered_entity"],
        }
    if proc == "h2r" and tid == "tp.inbound-apps":
        return {
            "years": 4,
            "basis": "inferred_from_retention",
            "source_refs": ["CA-3"],
            "flags": ["california_specific", "partly_verified"],
        }
    years, basis, refs, flags = FINAL_SECRECY[proc]
    return {"years": years, "basis": basis, "source_refs": list(refs), "flags": list(flags)}


def apply_facts(tp, sid):
    if tp["kind"] == "inventory":
        tp["deployment_model"] = None
        tp["facts"] = {}
        tp["facts_basis"] = {}
        return
    model_id = BY_ID.get(tp["id"])
    if model_id is None:
        raise SystemExit("no deployment model for " + sid + " " + tp["id"])
    model = next(row for row in MODELS if row["id"] == model_id)
    secrecy = secrecy_for(tp, sid)
    facts = {
        "secrecy_years": secrecy["years"],
        "current_algorithm": model["current_algorithm"],
        "replaceable_in_place": model["replaceable_in_place"],
        "inventory_owner": None,
        "target_standard": None,
        "target_date": None,
    }
    basis = {}
    for key in FACT_KEYS:
        if key == "secrecy_years":
            basis[key] = basis_entry(secrecy["basis"], secrecy["source_refs"], secrecy["flags"])
        elif facts[key] is None:
            basis[key] = unknown_entry()
        else:
            basis[key] = basis_entry("example_assumption", [], [])
    tp["deployment_model"] = model_id
    tp["facts"] = facts
    tp["facts_basis"] = basis


def secrecy_passes(years, as_of, p1_year):
    """True when data protected on as_of is still secret after p1_year-12-31."""
    if years is None:
        return None
    end = dt.date(p1_year, 12, 31)
    return as_of + dt.timedelta(days=round(years * 365.25)) > end


def crosses(tp):
    return str(tp.get("boundary") or "").startswith("crosses")


def classify(tp, rules, as_of, p1_year):
    """Return priority, the fact keys that decided it, and the why text."""
    if tp["kind"] == "inventory":
        return "gap", [], "Gap: missing (L1)"
    facts = tp["facts"]
    alg = facts.get("current_algorithm")
    rep = facts.get("replaceable_in_place")
    sec = facts.get("secrecy_years")
    passed = secrecy_passes(sec, as_of, p1_year) if sec is not None else None
    kind_word = {"link": "link", "store": "store", "signer_verifier": "signer or verifier"}[tp["kind"]]
    if tp["kind"] == "signer_verifier" and rep is False:
        return "P1", ["replaceable_in_place"], "P1 because this signer or verifier cannot be replaced in place."
    long_and_crossing = sec is not None and passed and tp["kind"] in ("link", "store")
    if rules["crossing_trigger"]:
        long_and_crossing = long_and_crossing and crosses(tp)
    if long_and_crossing:
        why = (
            "P1 because this " + kind_word
            + " crosses the customer-provider boundary and the secrecy period passes {p1_secrecy_year}."
        )
        return "P1", ["secrecy_years"], why
    if alg is None:
        return "P2", ["current_algorithm"], "P2 because the algorithm is unknown."
    if rep is None:
        return "P2", ["replaceable_in_place"], "P2 because whether this can be replaced in place is unknown."
    if sec is None:
        return "P2", ["secrecy_years"], "P2 because the secrecy period is unknown."
    if rep is False:
        return "P2", ["replaceable_in_place"], "P2 because this cannot be replaced in place without a redesign."
    if not passed:
        return (
            "P3",
            ["current_algorithm", "replaceable_in_place", "secrecy_years"],
            "P3 because protection is short-lived and this can be replaced in place.",
        )
    if tp["kind"] in ("link", "store") and not crosses(tp):
        why = (
            "P2 because the secrecy period passes {p1_secrecy_year}"
            " and this does not cross the customer-provider boundary."
        )
    else:
        why = "P2 because the secrecy period passes {p1_secrecy_year} and protection is not short-lived."
    return "P2", ["secrecy_years"], why


def tier_basis_for(tp, deciding):
    if not deciding:
        return None
    bases = [tp["facts_basis"][key]["basis"] for key in deciding]
    return min(bases, key=lambda basis: BASIS_STRENGTH[basis])


def provisional_for(tp):
    if tp["kind"] == "inventory":
        return False
    for key in DRIVING:
        entry = tp["facts_basis"].get(key) or {}
        if tp["facts"].get(key) is None or entry.get("basis") not in CONFIRMED:
            return True
    return False


def apply_derived(tp, rules, as_of, p1_year):
    priority, deciding, why = classify(tp, rules, as_of, p1_year)
    tp["priority"] = priority
    tp["why"] = why
    tp["tier_basis"] = tier_basis_for(tp, deciding)
    tp["provisional"] = provisional_for(tp)
    tp["_deciding"] = deciding


def rebuild(doc, timeline):
    """Return a new document with facts and tiers recomputed. Does not mutate doc."""
    out = json.loads(json.dumps(doc))
    rules = tier_rules(timeline)
    as_of = dt.date.fromisoformat(rules["secrecy_reference_date"])
    p1_year = timeline["p1_secrecy_year"]
    out["tier_rules"] = rules
    out["deployment_models"] = deployment_models()
    out["sources"] = json.loads(json.dumps(SOURCES))
    for sid, system in out["systems"].items():
        if sid not in SYS_PROC:
            raise SystemExit("no process mapping for " + sid)
        rebuilt = []
        for tp in system["touchpoints"]:
            apply_facts(tp, sid)
            apply_derived(tp, rules, as_of, p1_year)
            deciding = tp.pop("_deciding")
            tp["_deciding"] = deciding
            rebuilt.append(order_obj(tp, TP_ORDER))
        system["touchpoints"] = rebuilt
    return order_obj(out, TOP_ORDER)


def iter_touchpoints(doc):
    for sid, system in doc["systems"].items():
        for tp in system["touchpoints"]:
            yield sid, tp


def summarize(doc):
    total = {key: 0 for key in TIER_KEYS}
    per = {}
    by_kind = {}
    secrecy_basis = {}
    flags = {}
    filled = {key: 0 for key in FACT_KEYS}
    for sid, system in doc["systems"].items():
        row = {key: 0 for key in TIER_KEYS}
        for tp in system["touchpoints"]:
            row[tp["priority"]] += 1
            kind_key = tp["kind"] + ":" + tp["priority"]
            by_kind[kind_key] = by_kind.get(kind_key, 0) + 1
            facts = tp.get("facts") or {}
            for key in FACT_KEYS:
                if facts.get(key) is not None:
                    filled[key] += 1
            if facts.get("secrecy_years") is not None:
                entry = tp["facts_basis"]["secrecy_years"]
                secrecy_basis[entry["basis"]] = secrecy_basis.get(entry["basis"], 0) + 1
                for flag in entry["flags"]:
                    flags[flag] = flags.get(flag, 0) + 1
        per[sid] = row
        for key in TIER_KEYS:
            total[key] += row[key]
    return {
        "total": total,
        "per_system": per,
        "tier_by_kind": by_kind,
        "secrecy_basis": secrecy_basis,
        "secrecy_flags": flags,
        "filled_facts": filled,
    }


def id_sets(doc):
    systems = set(doc["systems"])
    points = {(sid, tp["id"]) for sid, tp in iter_touchpoints(doc)}
    return systems, points


def expected_from(doc, summary):
    touchpoint_ids = {}
    for sid, system in doc["systems"].items():
        touchpoint_ids[sid] = [tp["id"] for tp in system["touchpoints"]]
    return {
        "note": "Expected PQC tier counts for the approved spec 07 facts. Change this file in the same commit when a fact change moves a tier.",
        "data_url": DATA_URL,
        "total": summary["total"],
        "per_system": summary["per_system"],
        "tier_by_kind": summary["tier_by_kind"],
        "secrecy_basis": summary["secrecy_basis"],
        "secrecy_flags": summary["secrecy_flags"],
        "filled_facts": summary["filled_facts"],
        "system_ids": list(doc["systems"].keys()),
        "touchpoint_ids": touchpoint_ids,
    }


def diff_map(actual, required, label):
    errors = []
    keys = set(actual) | set(required)
    for key in sorted(keys):
        if actual.get(key) != required.get(key):
            errors.append(label + " " + str(key) + ": actual " + str(actual.get(key)) + ", required " + str(required.get(key)))
    return errors


def owned_snapshot(doc):
    rows = []
    for sid, tp in iter_touchpoints(doc):
        rows.append((
            sid,
            tp["id"],
            tp.get("deployment_model"),
            tp.get("priority"),
            tp.get("provisional"),
            tp.get("why"),
            tp.get("tier_basis"),
            tp.get("facts"),
            tp.get("facts_basis"),
        ))
    header = (
        doc.get("tier_rules"),
        doc.get("deployment_models"),
        doc.get("sources"),
    )
    return header, rows


def strip_allowed(text):
    out = text
    for phrase in ALLOWED_SOURCE_PHRASES:
        out = out.replace(phrase, "")
    return out


def source_words(text):
    """Return CoSAI, NIST, or SRF hits that are not inside an allowed label."""
    cleaned = strip_allowed(text)
    hits = []
    for word in ("CoSAI", "NIST", "SRF"):
        if word in cleaned:
            hits.append(word)
    return hits


def validate_semantics(doc, timeline, summary):
    errors = []
    rules = doc["tier_rules"]
    if rules["p1_secrecy_year_ref"] != P1_YEAR_REF:
        errors.append("tier_rules.p1_secrecy_year_ref must be " + P1_YEAR_REF)
    if rules["short_lived_max_years_ref"] != SHORT_LIVED_REF:
        errors.append("short_lived_max_years_ref must stay a derived reference, not a stored year count")
    if rules["secrecy_reference_date"] != timeline["as_of"]:
        errors.append(
            "secrecy_reference_date " + rules["secrecy_reference_date"] + " does not match timeline as_of " + timeline["as_of"]
        )
    if not isinstance(timeline.get("p1_secrecy_year"), int):
        errors.append("timeline p1_secrecy_year must be an integer")
    note_hits = source_words(doc.get("note") or "")
    if note_hits:
        errors.append("file note names " + ", ".join(note_hits) + " outside the allowed disclaimer")

    model_by_id = {}
    for model in doc["deployment_models"]:
        if model["id"] in model_by_id:
            errors.append("duplicate deployment model " + model["id"])
        model_by_id[model["id"]] = model
        if model["basis"] == "example_assumption" and model["label"] != LBL_EXAMPLE:
            errors.append("deployment model " + model["id"] + " label is not the example assumption label")
        for word in source_words(model["label"]):
            errors.append("deployment model " + model["id"] + " label names " + word)

    source_ids = set()
    for source in doc["sources"]:
        if source["id"] in source_ids:
            errors.append("duplicate source " + source["id"])
        source_ids.add(source["id"])
    used_sources = set()

    for sid, tp in iter_touchpoints(doc):
        where = sid + " " + tp["id"]
        facts = tp.get("facts") or {}
        basis = tp.get("facts_basis") or {}
        if tp["kind"] == "inventory":
            if tp["priority"] != "gap" or tp["id"] != "tp.inventory":
                errors.append(where + " inventory row must be the gap tp.inventory")
            if facts or basis or tp.get("deployment_model") is not None:
                errors.append(where + " gap must keep empty facts")
            continue
        if set(facts) != set(FACT_KEYS) or set(basis) != set(FACT_KEYS):
            errors.append(where + " facts and facts_basis must both carry the six fact keys")
        for key, value in facts.items():
            entry = basis.get(key)
            if value is not None and (not entry or entry.get("basis") in (None, "", "unknown")):
                errors.append(where + " filled fact " + key + " has no basis")
            if not entry:
                continue
            if entry["basis"] == "example_assumption" and entry["label"] != LBL_EXAMPLE:
                errors.append(where + " " + key + " example label is not the exact string")
            if entry["basis"] == "inferred_from_retention":
                if key != "secrecy_years":
                    errors.append(where + " inferred_from_retention is only allowed for secrecy_years")
                if entry["label"] != LBL_INFER:
                    errors.append(where + " inferred label is not the exact string")
                if not entry["source_refs"]:
                    errors.append(where + " inferred secrecy needs a source ref")
            if entry["basis"] == "cited_source":
                if not entry["source_refs"]:
                    errors.append(where + " cited_source needs a source ref")
                if "HLT-2" in entry["source_refs"] and entry["label"] != LBL_CITED:
                    errors.append(where + " HLT-2 label is not the cited confidentiality label")
            for ref in entry["source_refs"]:
                used_sources.add(ref)
                if ref not in source_ids:
                    errors.append(where + " source ref " + ref + " does not resolve")
            for word in source_words(entry.get("label") or ""):
                errors.append(where + " " + key + " label names " + word + " outside the exact label")
        for word in source_words(tp.get("why") or ""):
            errors.append(where + " why names " + word)
        model = model_by_id.get(tp.get("deployment_model"))
        if model is None:
            errors.append(where + " deployment_model does not resolve")
        else:
            if facts.get("current_algorithm") != model["current_algorithm"]:
                errors.append(where + " algorithm does not match its deployment model")
            if facts.get("replaceable_in_place") != model["replaceable_in_place"]:
                errors.append(where + " replaceable_in_place does not match its deployment model")
        if tp["kind"] == "signer_verifier" and tp["priority"] == "P1" and facts.get("replaceable_in_place") is not False:
            errors.append(where + " P1 on a signer that is replaceable or unknown")
        if tp["priority"] == "P3" and facts.get("secrecy_years") is None:
            errors.append(where + " P3 with no secrecy years")
        deciding = tp.get("_deciding") or []
        sec_entry = basis.get("secrecy_years") or {}
        if (
            tp["priority"] in ("P1", "P3")
            and sec_entry.get("basis") == "example_assumption"
            and "secrecy_years" in deciding
            and tp.get("tier_basis") != "example_assumption"
        ):
            errors.append(where + " example secrecy decided the tier but tier_basis is not example_assumption")
    for sid, system in doc["systems"].items():
        gaps = [row["id"] for row in system["touchpoints"] if row["priority"] == "gap"]
        if gaps != ["tp.inventory"]:
            errors.append(sid + " gap rows are " + ", ".join(gaps) + "; expected one tp.inventory")

    if used_sources != source_ids:
        errors.append("source catalog does not match the refs in use: " + ", ".join(sorted(source_ids ^ used_sources)))
    errors.extend(diff_map(summary["total"], REQUIRED_TOTAL, "total"))
    for sid, required in REQUIRED_PER_SYSTEM.items():
        errors.extend(diff_map(summary["per_system"].get(sid, {}), required, sid))
    extra_systems = set(summary["per_system"]) - set(REQUIRED_PER_SYSTEM)
    for sid in sorted(extra_systems):
        errors.append("unexpected system " + sid)
    errors.extend(diff_map(summary["tier_by_kind"], REQUIRED_BY_KIND, "kind"))
    errors.extend(diff_map(summary["secrecy_basis"], REQUIRED_SECRECY_BASIS, "secrecy basis"))
    errors.extend(diff_map(summary["secrecy_flags"], REQUIRED_FLAGS, "secrecy flag"))
    errors.extend(diff_map(summary["filled_facts"], REQUIRED_FILLED, "filled fact"))
    return errors


def validate_schema(doc):
    schema = load_json(SCHEMA_PATH)
    validator = jsonschema.Draft202012Validator(schema)
    errors = []
    for err in sorted(validator.iter_errors(doc), key=lambda item: list(item.path)):
        path = "/".join(str(part) for part in err.path) or "(root)"
        errors.append("schema " + path + ": " + err.message)
    return errors


def public_doc(doc):
    out = json.loads(json.dumps(doc))
    for _, tp in iter_touchpoints(out):
        tp.pop("_deciding", None)
    return out


def check_against_file(stored, rebuilt):
    errors = []
    stored_header, stored_rows = owned_snapshot(stored)
    fresh_header, fresh_rows = owned_snapshot(public_doc(rebuilt))
    if stored_header != fresh_header:
        errors.append("tier_rules, deployment_models, or sources do not match the generator")
    if stored_rows != fresh_rows:
        stored_map = {(row[0], row[1]): row for row in stored_rows}
        fresh_map = {(row[0], row[1]): row for row in fresh_rows}
        for key in sorted(set(stored_map) | set(fresh_map)):
            if stored_map.get(key) != fresh_map.get(key):
                errors.append("generated fields differ for " + key[0] + " " + key[1])
                if len(errors) > 12:
                    errors.append("further field differences omitted")
                    break
    return errors


def check_ids(doc, expected, baseline):
    """Compare ids to the expected file and, optionally, a baseline revision.

    Returns (errors, info_lines). Removals from the baseline are errors that
    name each id. Additions since the baseline are allowed when the expected
    file already lists them (exact-match check above).
    """
    errors = []
    info = []
    systems, points = id_sets(doc)
    expected_systems = set(expected["system_ids"])
    expected_points = set()
    for sid, ids in expected["touchpoint_ids"].items():
        for tid in ids:
            expected_points.add((sid, tid))
    if systems != expected_systems or points != expected_points:
        errors.append("touchpoint or system ids do not match tests/pqc-tier-expected.json")
    if baseline is not None:
        base_systems, base_points = id_sets(baseline)
        for sid in sorted(base_systems - systems):
            errors.append("system id removed from baseline: " + sid)
        for sid, tid in sorted(base_points - points):
            errors.append("touchpoint id removed from baseline: " + sid + " " + tid)
        added = []
        for sid in sorted(systems - base_systems):
            added.append("system " + sid)
        for sid, tid in sorted(points - base_points):
            added.append("touchpoint " + sid + "/" + tid)
        if added:
            info.append("ids added since baseline: " + ", ".join(added))
    return errors, info


def check_urls(expected):
    errors = []
    if expected.get("data_url") != DATA_URL:
        errors.append("expected data_url is not " + DATA_URL)
    for rel in PAGE_FILES:
        with open(os.path.join(ROOT, rel), encoding="utf-8") as fh:
            text = fh.read()
        if DATA_URL not in text:
            errors.append(rel + " no longer requests " + DATA_URL)
    return errors


def check_expected_counts(summary, expected):
    errors = []
    errors.extend(diff_map(summary["total"], expected["total"], "expected total"))
    for sid, required in expected["per_system"].items():
        errors.extend(diff_map(summary["per_system"].get(sid, {}), required, "expected " + sid))
    if "tier_by_kind" in expected:
        errors.extend(diff_map(summary["tier_by_kind"], expected["tier_by_kind"], "expected kind"))
    if "secrecy_basis" in expected:
        errors.extend(diff_map(summary["secrecy_basis"], expected["secrecy_basis"], "expected secrecy basis"))
    if "secrecy_flags" in expected:
        errors.extend(diff_map(summary["secrecy_flags"], expected["secrecy_flags"], "expected flag"))
    if "filled_facts" in expected:
        errors.extend(diff_map(summary["filled_facts"], expected["filled_facts"], "expected filled"))
    return errors


def load_baseline(rev):
    try:
        raw = subprocess.check_output(
            ["git", "show", rev + ":data/pqc-touchpoints.json"],
            cwd=ROOT,
            stderr=subprocess.DEVNULL,
        )
    except subprocess.CalledProcessError:
        return None
    return json.loads(raw)


def report(errors, summary):
    print("PQC tiers:", json.dumps(summary["total"], sort_keys=True))
    for sid, row in summary["per_system"].items():
        print(" ", sid, json.dumps(row, sort_keys=True))
    if errors:
        print("FAILED")
        for err in errors:
            print(" -", err)
        return 1
    print("ok")
    return 0


def main():
    parser = argparse.ArgumentParser(description="Compute PQC touchpoint tiers from labeled facts.")
    parser.add_argument("--check", action="store_true", help="fail if the stored file disagrees; write nothing")
    parser.add_argument("--baseline-rev", default="", help="git revision whose touchpoint ids must match")
    args = parser.parse_args()

    stored = load_json(DATA_PATH)
    timeline = load_json(TIMELINE_PATH)
    rebuilt = rebuild(stored, timeline)
    summary = summarize(rebuilt)
    errors = validate_semantics(rebuilt, timeline, summary)
    errors.extend(validate_schema(public_doc(rebuilt)))

    if args.check:
        errors.extend(check_against_file(stored, rebuilt))
        if os.path.exists(EXPECTED_PATH):
            expected = load_json(EXPECTED_PATH)
            errors.extend(check_expected_counts(summary, expected))
            errors.extend(check_urls(expected))
            baseline = load_baseline(args.baseline_rev) if args.baseline_rev else None
            if args.baseline_rev and baseline is None:
                errors.append("baseline revision not available: " + args.baseline_rev)
            id_errors, id_info = check_ids(public_doc(rebuilt), expected, baseline)
            errors.extend(id_errors)
            for line in id_info:
                print(line)
        else:
            errors.append("missing " + EXPECTED_PATH)
        return report(errors, summary)

    if errors:
        print("Refusing to write. The computed tiers do not match the approved spec 07 result.")
        return report(errors, summary)
    published = public_doc(rebuilt)
    write_json(DATA_PATH, published)
    write_json(EXPECTED_PATH, expected_from(published, summary))
    print("Wrote", DATA_PATH)
    print("Wrote", EXPECTED_PATH)
    return report([], summary)


if __name__ == "__main__":
    sys.exit(main())
