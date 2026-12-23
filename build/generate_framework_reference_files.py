#!/usr/bin/env python3
"""Mint Wave 1 public COSO and COBIT catalog and mapping JSON files.

Canonical outputs:
  data/framework-reference-catalog.json
  data/business-process-framework-mappings.json

Public metadata only. Official codes and short public titles. Site-authored
rationale notes. No proprietary COSO or ISACA body text.
"""
from __future__ import annotations

import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UPDATED = "2026-12-23"
# Unverified Wave 1 rows have no verification stamp. The 90-day catalog
# window uses watchlist_reviewed_on until titles are confirmed.
VERIFIED_ON = None
WATCHLIST_REVIEWED_ON = "2026-12-23"
REVIEW_DAYS = 90
DISCLAIMER = (
    "Committee of Sponsoring Organizations of the Treadway Commission (COSO) "
    "and Control Objectives for Information and Related Technologies (COBIT) "
    "identifiers and public titles are referenced for interoperability only. "
    "They are not official COSO or Information Systems Audit and Control "
    "Association (ISACA) crosswalks. Users who need full framework text must "
    "obtain official publications from COSO or ISACA. Official Coalition for "
    "Secure Artificial Intelligence (CoSAI) Shared Responsibility Framework "
    "(SRF) v1.0 does not publish these crosswalks. Mappings are site "
    "interpretation."
)

REVIEW_POLICY = {
    "content_review_interval_days": REVIEW_DAYS,
    "link_check_interval_days": 7,
    "ci_link_check": "offline_allowlist_only",
}

COSO_COMPONENTS = [
    ("C1", "Control Environment"),
    ("C2", "Risk Assessment"),
    ("C3", "Control Activities"),
    ("C4", "Information and Communication"),
    ("C5", "Monitoring Activities"),
]

COSO_PRINCIPLES = [
    ("P01", "C1", "Demonstrates Commitment to Integrity and Ethical Values"),
    ("P02", "C1", "Exercises Oversight Responsibility"),
    ("P03", "C1", "Establishes Structure, Authority, and Responsibility"),
    ("P04", "C1", "Demonstrates Commitment to Competence"),
    ("P05", "C1", "Enforces Accountability"),
    ("P06", "C2", "Specifies Suitable Objectives"),
    ("P07", "C2", "Identifies and Analyzes Risk"),
    ("P08", "C2", "Assesses Fraud Risk"),
    ("P09", "C2", "Identifies and Analyzes Significant Change"),
    ("P10", "C3", "Selects and Develops Control Activities"),
    ("P11", "C3", "Selects and Develops General Controls over Technology"),
    ("P12", "C3", "Deploys through Policies and Procedures"),
    ("P13", "C4", "Uses Relevant Information"),
    ("P14", "C4", "Communicates Internally"),
    ("P15", "C4", "Communicates Externally"),
    ("P16", "C5", "Conducts Ongoing and/or Separate Evaluations"),
    ("P17", "C5", "Evaluates and Communicates Deficiencies"),
]

COBIT_DOMAINS = [
    ("EDM", "Evaluate, Direct and Monitor"),
    ("APO", "Align, Plan and Organize"),
    ("BAI", "Build, Acquire and Implement"),
    ("DSS", "Deliver, Service and Support"),
    ("MEA", "Monitor, Evaluate and Assess"),
]

COBIT_OBJECTIVES = [
    ("EDM01", "EDM", "Ensured Governance Framework Setting and Maintenance"),
    ("EDM02", "EDM", "Ensured Benefits Delivery"),
    ("EDM03", "EDM", "Ensured Risk Optimization"),
    ("EDM04", "EDM", "Ensured Resource Optimization"),
    ("EDM05", "EDM", "Ensured Stakeholder Engagement"),
    ("APO01", "APO", "Managed I&T Management Framework"),
    ("APO02", "APO", "Managed Strategy"),
    ("APO03", "APO", "Managed Enterprise Architecture"),
    ("APO04", "APO", "Managed Innovation"),
    ("APO05", "APO", "Managed Portfolio"),
    ("APO06", "APO", "Managed Budget and Costs"),
    ("APO07", "APO", "Managed Human Resources"),
    ("APO08", "APO", "Managed Relationships"),
    ("APO09", "APO", "Managed Service Agreements"),
    ("APO10", "APO", "Managed Vendors"),
    ("APO11", "APO", "Managed Quality"),
    ("APO12", "APO", "Managed Risk"),
    ("APO13", "APO", "Managed Security"),
    ("APO14", "APO", "Managed Data"),
    ("BAI01", "BAI", "Managed Programs"),
    ("BAI02", "BAI", "Managed Requirements Definition"),
    ("BAI03", "BAI", "Managed Solutions Identification and Build"),
    ("BAI04", "BAI", "Managed Availability and Capacity"),
    ("BAI05", "BAI", "Managed Organizational Change"),
    ("BAI06", "BAI", "Managed IT Changes"),
    ("BAI07", "BAI", "Managed IT Change Acceptance and Transitioning"),
    ("BAI08", "BAI", "Managed Knowledge"),
    ("BAI09", "BAI", "Managed Assets"),
    ("BAI10", "BAI", "Managed Configuration"),
    ("BAI11", "BAI", "Managed Projects"),
    ("DSS01", "DSS", "Managed Operations"),
    ("DSS02", "DSS", "Managed Service Requests and Incidents"),
    ("DSS03", "DSS", "Managed Problems"),
    ("DSS04", "DSS", "Managed Continuity"),
    ("DSS05", "DSS", "Managed Security Services"),
    ("DSS06", "DSS", "Managed Business Process Controls"),
    ("MEA01", "MEA", "Managed Performance and Conformance Monitoring"),
    ("MEA02", "MEA", "Managed System of Internal Control"),
    ("MEA03", "MEA", "Managed Compliance with External Requirements"),
    ("MEA04", "MEA", "Managed Assurance"),
]

COBIT_PUBLIC_CODE_RE = (
    "^(EDM0[1-5]|APO(0[1-9]|1[0-4])|BAI(0[1-9]|1[0-1])|DSS0[1-6]|MEA0[1-4])$"
)

PROCESSES = [
    {
        "slug": "case",
        "system_id": "sys.case-agentic",
        "component_id": "cmp.case-process",
        "label": "Case to Resolution",
        "coso_code": "P10",
        "coso_type": "supporting",
        "cobit_code": "DSS02",
        "cobit_type": "supporting",
        "coso_note": (
            "Site interpretation: Case to Resolution depends on selecting and "
            "running control activities over intake, identity, remedy, and "
            "escalation before an agent closes a case."
        ),
        "cobit_note": (
            "Site interpretation: the process restores service for a customer "
            "case, so Managed Service Requests and Incidents is the closest "
            "public COBIT objective at process level."
        ),
    },
    {
        "slug": "case-saas",
        "system_id": "sys.case-ai-saas",
        "component_id": "cmp.case-process",
        "label": "Case to Resolution on an AI service desk",
        "coso_code": "P10",
        "coso_type": "supporting",
        "cobit_code": "DSS02",
        "cobit_type": "supporting",
        "coso_note": (
            "Site interpretation: the AI-SaaS service desk still needs control "
            "activities the customer owns at Layer 1 for case intake, identity, "
            "and handoff, even when the vendor runs the assistant."
        ),
        "cobit_note": (
            "Site interpretation: the AI-SaaS desk answers and routes service "
            "requests, so Managed Service Requests and Incidents is the closest "
            "public COBIT objective at process level."
        ),
    },
    {
        "slug": "h2r",
        "system_id": "sys.h2r-agentic",
        "component_id": "cmp.h2r-process",
        "label": "Hire to Retire",
        "coso_code": "P05",
        "coso_type": "supporting",
        "cobit_code": "APO07",
        "cobit_type": "supporting",
        "coso_note": (
            "Site interpretation: Hire to Retire assigns people, roles, and "
            "workforce records, so Enforces Accountability is the closest COSO "
            "Internal Control Integrated Framework (ICIF) 2013 principle."
        ),
        "cobit_note": (
            "Site interpretation: the process manages workforce records and "
            "role assignment, so Managed Human Resources is the closest public "
            "COBIT objective at process level."
        ),
    },
    {
        "slug": "i2r",
        "system_id": "sys.i2r-agentic",
        "component_id": "cmp.i2r-process",
        "label": "Incident to Resolution",
        "coso_code": "P16",
        "coso_type": "supporting",
        "cobit_code": "DSS02",
        "cobit_type": "supporting",
        "coso_note": (
            "Site interpretation: Incident to Resolution is an ongoing "
            "evaluation of a reported break, so Conducts Ongoing and/or "
            "Separate Evaluations is the closest ICIF 2013 principle."
        ),
        "cobit_note": (
            "Site interpretation: a customer-reported incident is restored as "
            "a service incident, so Managed Service Requests and Incidents is "
            "the closest public COBIT objective."
        ),
    },
    {
        "slug": "l2o",
        "system_id": "sys.l2o-agentic",
        "component_id": "cmp.l2o-process",
        "label": "Lead to Order",
        "coso_code": "P10",
        "coso_type": "supporting",
        "cobit_code": "APO08",
        "cobit_type": "supporting",
        "coso_note": (
            "Site interpretation: Lead to Order needs control activities over "
            "quote, discount, and handoff to Order to Cash before an agent "
            "commits the enterprise."
        ),
        "cobit_note": (
            "Site interpretation: the process manages buyer and channel "
            "relationships through to an accepted quote, so Managed "
            "Relationships is the closest public COBIT objective."
        ),
    },
    {
        "slug": "o2c",
        "system_id": "sys.o2c-agentic",
        "component_id": "cmp.o2c-process",
        "label": "Order to Cash",
        "coso_code": "P10",
        "coso_type": "direct",
        "cobit_code": "DSS06",
        "cobit_type": "direct",
        "coso_note": (
            "Site interpretation: Order to Cash relies on control activities "
            "over order capture, credit, invoicing, and cash application "
            "before an agent moves money."
        ),
        "cobit_note": (
            "Site interpretation: Order to Cash embeds business-process "
            "controls over order capture, credit approval, and cash "
            "application, matching Managed Business Process Controls."
        ),
    },
    {
        "slug": "p2f",
        "system_id": "sys.p2f-agentic",
        "component_id": "cmp.p2f-process",
        "label": "Plan to Fulfill",
        "coso_code": "P10",
        "coso_type": "supporting",
        "cobit_code": "DSS01",
        "cobit_type": "supporting",
        "coso_note": (
            "Site interpretation: Plan to Fulfill needs control activities "
            "over allocation and fulfillment before stock is handed to Order "
            "to Cash."
        ),
        "cobit_note": (
            "Site interpretation: the process runs supply and logistics "
            "operations, so Managed Operations is the closest public COBIT "
            "objective at process level."
        ),
    },
    {
        "slug": "p2p",
        "system_id": "sys.p2p-agentic",
        "component_id": "cmp.p2p-process",
        "label": "Procure to Pay",
        "coso_code": "P10",
        "coso_type": "direct",
        "cobit_code": "APO10",
        "cobit_type": "supporting",
        "coso_note": (
            "Site interpretation: Procure to Pay needs control activities over "
            "vendor setup, purchase orders, and payment release before an "
            "agent pays a third party."
        ),
        "cobit_note": (
            "Site interpretation: the process selects and pays vendors, so "
            "Managed Vendors is a supporting public COBIT objective at "
            "process level."
        ),
    },
    {
        "slug": "q2a",
        "system_id": "sys.q2a-saas",
        "component_id": "cmp.q2a-process",
        "label": "Question to Answer",
        "coso_code": "P13",
        "coso_type": "supporting",
        "cobit_code": "DSS02",
        "cobit_type": "closest_candidate",
        "coso_note": (
            "Site interpretation: Question to Answer must use approved "
            "documents and cite them, so Uses Relevant Information is the "
            "closest ICIF 2013 principle."
        ),
        "cobit_note": (
            "Site interpretation: the assistant answers a request from "
            "approved sources. Managed Service Requests and Incidents is a "
            "closest candidate, not a clean process match."
        ),
    },
    {
        "slug": "r2f",
        "system_id": "sys.r2f-agentic",
        "component_id": "cmp.r2f-process",
        "label": "Request to Fulfill",
        "coso_code": "P12",
        "coso_type": "supporting",
        "cobit_code": "DSS02",
        "cobit_type": "supporting",
        "coso_note": (
            "Site interpretation: Request to Fulfill deploys internal IT "
            "request handling through policies and procedures before an agent "
            "grants access or fulfills a ticket."
        ),
        "cobit_note": (
            "Site interpretation: the process fulfills internal IT requests, "
            "so Managed Service Requests and Incidents is the closest public "
            "COBIT objective."
        ),
    },
    {
        "slug": "r2r",
        "system_id": "sys.r2r-agentic",
        "component_id": "cmp.r2r-process",
        "label": "Record to Report",
        "coso_code": "P13",
        "coso_type": "supporting",
        "cobit_code": "MEA01",
        "cobit_type": "supporting",
        "coso_note": (
            "Site interpretation: Record to Report produces financial close "
            "information, so Uses Relevant Information is the closest ICIF "
            "2013 principle at process level."
        ),
        "cobit_note": (
            "Site interpretation: the process monitors and reports close "
            "status, so Managed Performance and Conformance Monitoring is "
            "the closest public COBIT objective."
        ),
    },
]

ATTACKS = [
    {
        "id": "atk-payment-process-diversion",
        "coso_code": "P10",
        "coso_type": "supporting",
        "cobit_code": "DSS06",
        "cobit_type": "supporting",
        "coso_note": (
            "Site interpretation: agent payment diversion is a failure of "
            "control activities over beneficiary and payment release in a "
            "business process."
        ),
        "cobit_note": (
            "Site interpretation: diverting a payment is a failure of "
            "embedded business-process controls over payee and release, "
            "matching Managed Business Process Controls."
        ),
    },
    {
        "id": "atk-invoice-or-procurement-alteration",
        "coso_code": "P10",
        "coso_type": "supporting",
        "cobit_code": "DSS06",
        "cobit_type": "supporting",
        "coso_note": (
            "Site interpretation: altered invoices or purchase orders in "
            "agent intake defeat control activities that should check source "
            "documents before payment."
        ),
        "cobit_note": (
            "Site interpretation: intake alteration is a failure of business "
            "process controls over source documents, matching Managed "
            "Business Process Controls."
        ),
    },
    {
        "id": "atk-approval-gate-bypass",
        "coso_code": "P12",
        "coso_type": "supporting",
        "cobit_code": "DSS06",
        "cobit_type": "supporting",
        "coso_note": (
            "Site interpretation: an agent that skips an approval gate "
            "bypasses policies and procedures that should deploy the control "
            "activity."
        ),
        "cobit_note": (
            "Site interpretation: skipping a required approval is a failure "
            "of business process controls over authorization sequence, "
            "matching Managed Business Process Controls."
        ),
    },
    {
        "id": "atk-beneficiary-or-master-data-manipulation",
        "coso_code": "P11",
        "coso_type": "supporting",
        "cobit_code": "APO14",
        "cobit_type": "supporting",
        "coso_note": (
            "Site interpretation: vendor or beneficiary master changes through "
            "an agent are a technology control-activity failure over standing "
            "data."
        ),
        "cobit_note": (
            "Site interpretation: changing trusted master records is a "
            "Managed Data failure that later payment steps will read as "
            "true."
        ),
    },
    {
        "id": "atk-process-logic-injection",
        "coso_code": "P12",
        "coso_type": "supporting",
        "cobit_code": "BAI06",
        "cobit_type": "supporting",
        "coso_note": (
            "Site interpretation: agent-written workflow rules change how "
            "policies and procedures run, so Deploys through Policies and "
            "Procedures is the closest ICIF 2013 principle."
        ),
        "cobit_note": (
            "Site interpretation: writing new workflow rules is a change to "
            "the technology environment, so Managed IT Changes is the "
            "closest public COBIT objective."
        ),
    },
    {
        "id": "atk-deceptive-process-reporting",
        "coso_code": "P13",
        "coso_type": "supporting",
        "cobit_code": "MEA01",
        "cobit_type": "supporting",
        "coso_note": (
            "Site interpretation: a false process status report is a failure "
            "to use relevant information for monitoring the process."
        ),
        "cobit_note": (
            "Site interpretation: false status reporting defeats performance "
            "and conformance monitoring, matching Managed Performance and "
            "Conformance Monitoring."
        ),
    },
    {
        "id": "atk-supply-chain-process-hijack",
        "coso_code": "P09",
        "coso_type": "partial",
        "cobit_code": "APO10",
        "cobit_type": "supporting",
        "coso_note": (
            "Site interpretation: a partner agent hijacking a shared process "
            "is a significant third-party change. Identifies and Analyzes "
            "Significant Change is a partial match, not a full supply-chain "
            "principle."
        ),
        "cobit_note": (
            "Site interpretation: a partner agent on a shared process is a "
            "vendor channel, so Managed Vendors is the closest public COBIT "
            "objective."
        ),
    },
    {
        "id": "atk-deepfake-approver-impersonation",
        "coso_code": "P08",
        "coso_type": "supporting",
        "cobit_code": "DSS05",
        "cobit_type": "supporting",
        "coso_note": (
            "Site interpretation: deepfake impersonation of a payment "
            "approver is a fraud-risk failure at the approval step."
        ),
        "cobit_note": (
            "Site interpretation: impersonating an approver is an operational "
            "security failure over identity and access, matching Managed "
            "Security Services."
        ),
    },
]


CATALOG_WATCHLIST_NOTE = (
    "Watchlist: the cited public landing pages do not list these component, "
    "principle, domain, or objective titles. Recheck each title against the "
    "official COSO Internal Control Integrated Framework (ICIF) 2013 "
    "publication, the official Control Objectives for Information and Related "
    "Technologies (COBIT) 2019 publication, or Information Systems Audit and "
    "Control Association (ISACA) COBIT 7 Basic Access before marking "
    "published_source."
)


def cobit7_unverified_title(code: str) -> str:
    """Public code only. Do not copy COBIT 2019 titles as if ISACA Basic Access verified them."""
    return f"{code} (title pending COBIT 7 Basic Access check)"


def cobit7_rationale(code: str, cobit_note: str) -> str:
    """Keep the site-interpretation lead-in. Do not name COBIT 2019 titles as public COBIT 7 objectives."""
    lead = cobit_note
    for marker in (
        ", so Managed",
        ", matching Managed",
        ". Managed ",
        " matching Managed",
        " so Managed",
    ):
        idx = lead.find(marker)
        if idx != -1:
            lead = lead[:idx]
            break
    lead = lead.rstrip(" .")
    lead = lead.replace("Managed Data", "data-record integrity")
    note = (
        f"{lead}. Closest public COBIT 7 objective code is {code}. "
        "The COBIT 7 title is pending ISACA Basic Access check."
    )
    if len(note) > 280:
        raise ValueError(f"COBIT 7 rationale_note over 280: {note!r}")
    return note


def _entry(**kwargs):
    kwargs.setdefault("provenance", "site_synthesized")
    kwargs.setdefault("lifecycle_status", "active")
    kwargs.setdefault("successor_id", None)
    kwargs.setdefault("effective_date", None)
    kwargs.setdefault("verified_on", VERIFIED_ON)
    kwargs.setdefault("review_interval_days", REVIEW_DAYS)
    kwargs.setdefault("watchlist_flag", True)
    kwargs.setdefault("watchlist_note", CATALOG_WATCHLIST_NOTE)
    kwargs.setdefault("watchlist_reviewed_on", WATCHLIST_REVIEWED_ON)
    return kwargs


def build_catalog() -> dict:
    entries = []
    for code, title in COSO_COMPONENTS:
        cid = f"COSO-ICIF-2013-{code}"
        entries.append(
            _entry(
                id=cid,
                framework_id="coso-icif-2013",
                edition="2013",
                level="component",
                parent_id=None,
                public_code=cid,
                public_title=title,
                source_anchor="src-reg-coso-icif-2013",
            )
        )
    for code, parent, title in COSO_PRINCIPLES:
        cid = f"COSO-ICIF-2013-{code}"
        entries.append(
            _entry(
                id=cid,
                framework_id="coso-icif-2013",
                edition="2013",
                level="principle",
                parent_id=f"COSO-ICIF-2013-{parent}",
                public_code=cid,
                public_title=title,
                source_anchor="src-reg-coso-icif-2013",
            )
        )

    successor_lookup = []
    for fw_id, edition, anchor, id_prefix in (
        ("cobit-2019", "2019", "src-reg-cobit-2019", "COBIT-2019"),
        ("cobit-7", "7", "src-reg-cobit-7", "COBIT-7"),
    ):
        for code, title in COBIT_DOMAINS:
            cid = f"{id_prefix}-{code}"
            rec = _entry(
                id=cid,
                framework_id=fw_id,
                edition=edition,
                level="domain",
                parent_id=None,
                public_code=code,
                public_title=(
                    cobit7_unverified_title(code) if fw_id == "cobit-7" else title
                ),
                source_anchor=anchor,
            )
            if fw_id == "cobit-2019":
                rec["successor_id"] = None
            entries.append(rec)
        for code, parent, title in COBIT_OBJECTIVES:
            cid = f"{id_prefix}-{code}"
            rec = _entry(
                id=cid,
                framework_id=fw_id,
                edition=edition,
                level="objective",
                parent_id=f"{id_prefix}-{parent}",
                public_code=code,
                public_title=(
                    cobit7_unverified_title(code) if fw_id == "cobit-7" else title
                ),
                source_anchor=anchor,
            )
            entries.append(rec)
            if fw_id == "cobit-2019":
                successor_lookup.append(
                    {
                        "predecessor_id": cid,
                        "successor_id": f"COBIT-7-{code}",
                        "rule": "same_public_objective_code",
                    }
                )
        if fw_id == "cobit-2019":
            for code, _title in COBIT_DOMAINS:
                successor_lookup.append(
                    {
                        "predecessor_id": f"COBIT-2019-{code}",
                        "successor_id": f"COBIT-7-{code}",
                        "rule": "same_public_domain_code",
                    }
                )

    return {
        "schema_version": "1.0.0",
        "updated": UPDATED,
        "disclaimer": DISCLAIMER,
        "d1_allowed_framework_ids": ["coso-icif-2013", "cobit-2019", "cobit-7"],
        "d1_deferred_framework_ids": ["coso-erm-2017", "coso-genai-2026"],
        "review_policy": REVIEW_POLICY,
        "id_patterns": {
            "coso-icif-2013": "^COSO-ICIF-2013-(C[1-5]|P(0[1-9]|1[0-7]))$",
            "cobit-2019": COBIT_PUBLIC_CODE_RE,
            "cobit-7": COBIT_PUBLIC_CODE_RE,
        },
        "successor_lookup_rule": (
            "A successor exists only when successor_lookup lists "
            "predecessor_id equal to the catalog entry id. Wave 1 records "
            "Control Objectives for Information and Related Technologies "
            "(COBIT) 2019 domain and objective codes as candidate predecessors "
            "of the matching COBIT 7 public codes. That same-code pairing is "
            "site-synthesized pending Information Systems Audit and Control "
            "Association (ISACA) COBIT 7 Basic Access verification. Owner "
            "decision D1 keeps both editions active, so catalog rows stay "
            "lifecycle_status active and successor_id null until an editor "
            "marks a row superseded or deprecated. Mutation M18 uses this "
            "table, not inference."
        ),
        "successor_lookup": successor_lookup,
        "entries": entries,
    }


def _mapping_common(title, source, framework_id, edition, code, ctype, note):
    return {
        "framework_id": framework_id,
        "edition": edition,
        "objective_or_principle_id": code,
        "public_title": title,
        "source_anchor": source,
        "correspondence_type": ctype,
        "rationale_note": note,
        "provenance": "site_synthesized",
        "watchlist_flag": True,
        "watchlist_note": (
            "Watchlist: recheck if COSO or ISACA publishes an official "
            "mapping to this CoSAI SRF worked example or attack class."
        ),
        "watchlist_reviewed_on": WATCHLIST_REVIEWED_ON,
        "lifecycle_status": "active",
        "effective_date": None,
        "verified_on": VERIFIED_ON,
        "review_interval_days": REVIEW_DAYS,
        "export_kind": "public_canonical",
    }


def _coso_title(code: str) -> str:
    for c, _parent, title in COSO_PRINCIPLES:
        if c == code:
            return title
    raise KeyError(code)


def _cobit_title(code: str) -> str:
    for c, _parent, title in COBIT_OBJECTIVES:
        if c == code:
            return title
    raise KeyError(code)


def build_mappings() -> dict:
    mappings = []
    for proc in PROCESSES:
        coso_id = f"COSO-ICIF-2013-{proc['coso_code']}"
        base = {
            "target_kind": "business_process",
            "system_id": proc["system_id"],
            "component_id": proc["component_id"],
        }
        rec = {
            "mapping_id": f"bpmap.{proc['slug']}.coso-icif-2013.{proc['coso_code'].lower()}",
            **base,
            **_mapping_common(
                _coso_title(proc["coso_code"]),
                "src-reg-coso-icif-2013",
                "coso-icif-2013",
                "2013",
                coso_id,
                proc["coso_type"],
                proc["coso_note"],
            ),
        }
        mappings.append(rec)
        for fw, edition, slug in (
            ("cobit-2019", "2019", "cobit-2019"),
            ("cobit-7", "7", "cobit-7"),
        ):
            rec = {
                "mapping_id": f"bpmap.{proc['slug']}.{slug}.{proc['cobit_code'].lower()}",
                **base,
                **_mapping_common(
                    (
                        cobit7_unverified_title(proc["cobit_code"])
                        if fw == "cobit-7"
                        else _cobit_title(proc["cobit_code"])
                    ),
                    f"src-reg-{slug}",
                    fw,
                    edition,
                    proc["cobit_code"],
                    proc["cobit_type"],
                    (
                        cobit7_rationale(proc["cobit_code"], proc["cobit_note"])
                        if fw == "cobit-7"
                        else proc["cobit_note"]
                    ),
                ),
            }
            mappings.append(rec)

    for atk in ATTACKS:
        short = atk["id"].removeprefix("atk-")
        coso_id = f"COSO-ICIF-2013-{atk['coso_code']}"
        rec = {
            "mapping_id": f"bpmap.{short}.coso-icif-2013.{atk['coso_code'].lower()}",
            "target_kind": "attack_class",
            "attack_id": atk["id"],
            **_mapping_common(
                _coso_title(atk["coso_code"]),
                "src-reg-coso-icif-2013",
                "coso-icif-2013",
                "2013",
                coso_id,
                atk["coso_type"],
                atk["coso_note"],
            ),
        }
        mappings.append(rec)
        for fw, edition, slug in (
            ("cobit-2019", "2019", "cobit-2019"),
            ("cobit-7", "7", "cobit-7"),
        ):
            rec = {
                "mapping_id": f"bpmap.{short}.{slug}.{atk['cobit_code'].lower()}",
                "target_kind": "attack_class",
                "attack_id": atk["id"],
                **_mapping_common(
                    (
                        cobit7_unverified_title(atk["cobit_code"])
                        if fw == "cobit-7"
                        else _cobit_title(atk["cobit_code"])
                    ),
                    f"src-reg-{slug}",
                    fw,
                    edition,
                    atk["cobit_code"],
                    atk["cobit_type"],
                    (
                        cobit7_rationale(atk["cobit_code"], atk["cobit_note"])
                        if fw == "cobit-7"
                        else atk["cobit_note"]
                    ),
                ),
            }
            mappings.append(rec)

    return {
        "schema_version": "1.0.0",
        "updated": UPDATED,
        "disclaimer": DISCLAIMER,
        "review_policy": REVIEW_POLICY,
        "wave1_system_ids": [p["system_id"] for p in PROCESSES],
        "wave1_attack_ids": [a["id"] for a in ATTACKS],
        "mappings": mappings,
    }


def write_json(rel: str, payload: dict) -> None:
    path = os.path.join(ROOT, rel)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    print(f"wrote {rel} ({len(json.dumps(payload))} bytes)")


def payloads_match(rel: str, payload: dict) -> bool:
    path = os.path.join(ROOT, rel)
    current = json.load(open(path, encoding="utf-8"))
    return current == payload


def main() -> int:
    check = "--check" in sys.argv
    catalog = build_catalog()
    mappings = build_mappings()
    for note in [m["rationale_note"] for m in mappings["mappings"]] + [
        catalog["disclaimer"],
        mappings["disclaimer"],
        catalog["successor_lookup_rule"],
    ]:
        if "\u2014" in note or "\u2013" in note:
            print("ERROR: dash in text:", note[:80])
            return 1
    if check:
        drift = []
        if not payloads_match("data/framework-reference-catalog.json", catalog):
            drift.append("data/framework-reference-catalog.json")
        if not payloads_match(
            "data/business-process-framework-mappings.json", mappings
        ):
            drift.append("data/business-process-framework-mappings.json")
        if drift:
            print("ERROR: generator drift:", ", ".join(drift))
            return 1
        print("CHECK OK: catalog and mappings match the generator")
        return 0
    write_json("data/framework-reference-catalog.json", catalog)
    write_json("data/business-process-framework-mappings.json", mappings)
    print(
        f"catalog entries={len(catalog['entries'])} "
        f"successor_rules={len(catalog['successor_lookup'])} "
        f"mappings={len(mappings['mappings'])}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
