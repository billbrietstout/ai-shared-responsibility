#!/usr/bin/env python3
"""Shared Policy and Standard generation and validation rules (schema 0.5.0, Wave C).

Holds the reviewed window table, source-state table, TBD detection, parameter
rules, placeholder handling, domain allowlists, and expected TBD counts.
No language model calls. Output state follows state_as_of, not the clock.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

SCHEMA_VERSION_OUTPUT = "0.5.0"
ALLOWED_SCHEMA_VERSIONS = ("0.4.0", "0.5.0")
DATASET_VERSION_WAVE_A = "0.1.0"
DATASET_VERSION_WAVE_B = "0.2.0"
DATASET_VERSION_WAVE_C = "1.2.0"

ALLOWED_OPERATING_MODELS = [
    "AI-SaaS",
    "AI-PaaS",
    "Agent-PaaS",
    "IaaS",
    "Self-Managed",
    "Federated-Consortium",
]
COSAI_CORE_MODELS = {"AI-SaaS", "AI-PaaS", "Agent-PaaS", "IaaS"}
SITE_EXTENSION_MODELS = {"Self-Managed", "Federated-Consortium"}
FORBIDDEN_SHARED = "Shared"

DOMAINS = (
    "common",
    "finance",
    "healthcare",
    "insurance",
    "manufacturing",
    "defense",
    "public-sector",
    "tapestry",
)

WAVE_A_DOMAINS = (
    "common",
    "finance",
    "insurance",
    "public-sector",
)

WAVE_B_DOMAINS = WAVE_A_DOMAINS + (
    "defense",
    "manufacturing",
)

WAVE_C_ADDED_DOMAINS = (
    "healthcare",
    "tapestry",
)

WAVE_C_DOMAINS = WAVE_B_DOMAINS + WAVE_C_ADDED_DOMAINS

WAVE_B_TOTAL_CONTROLS = 260
WAVE_B_SECTOR_CONTROLS = 219
WAVE_C_TOTAL_CONTROLS = 327
WAVE_C_SECTOR_CONTROLS = 286

RELEASE_STATUS_WAVE_A = "partial_not_released"
RELEASE_STATUS_WAVE_B = "partial_not_released"
RELEASE_STATUS_WAVE_C = "released"

DOMAIN_LABELS = {
    "common": "Common",
    "finance": "Finance",
    "healthcare": "Healthcare",
    "insurance": "Insurance",
    "manufacturing": "Manufacturing",
    "defense": "Defense",
    "public-sector": "Public Sector",
    "tapestry": "Tapestry",
}

CONTROL_FILES = {
    "common": "data/common-controls.json",
    "finance": "data/finance-controls.json",
    "healthcare": "data/healthcare-controls.json",
    "insurance": "data/insurance-controls.json",
    "manufacturing": "data/manufacturing-controls.json",
    "defense": "data/defense-controls.json",
    "public-sector": "data/public-sector-controls.json",
    "tapestry": "data/tapestry-controls.json",
}

PHASE2_SOURCE_ALLOWLIST = (
    "data/common-controls.json",
    "data/finance-controls.json",
    "data/healthcare-controls.json",
    "data/insurance-controls.json",
    "data/manufacturing-controls.json",
    "data/defense-controls.json",
    "data/public-sector-controls.json",
    "data/tapestry-controls.json",
    "data/sector-model-map.json",
    "data/matrix.json",
    "data/layers.json",
    "data/personas.json",
    "data/regulations.json",
    "tools/policy-pyramid/data.json",
)

PHASE1_SOURCE_ALLOWLIST = (
    "data/common-controls.json",
    "data/regulations.json",
    "data/personas.json",
    "data/layers.json",
)

CONTROL_ID_PATTERNS = {
    "common": re.compile(r"^SRF-COM-L[1-5]-[0-9]{3}$"),
    "finance": re.compile(r"^SRF-L[1-5]-[A-Z]+-[0-9]{3}$"),
    "healthcare": re.compile(r"^SRF-L[1-5]-[A-Z]+-[0-9]{3}$"),
    "insurance": re.compile(r"^SRF-L[1-5]-[A-Z]+-[0-9]{3}$"),
    "manufacturing": re.compile(r"^SRF-L[1-5]-[A-Z]+-[0-9]{3}$"),
    "defense": re.compile(r"^SRF-L[1-5]-[A-Z]+-[0-9]{3}$"),
    "public-sector": re.compile(r"^SRF-L[1-5]-[A-Z]+-[0-9]{3}$"),
    "tapestry": re.compile(r"^TAP-SRF-L[1-5]-[A-Z]+-[0-9]{3}$"),
}

CANONICAL_ID_RE = re.compile(
    r"^srf\.control\.(common|finance|healthcare|insurance|manufacturing|defense|public-sector|tapestry)\.(.+)$"
)

STAGE_FIELDS = {
    "common": "lifecycle_stage",
    "finance": "mrm_stage",
    "healthcare": "clinical_stage",
    "insurance": "insurance_stage",
    "defense": "lifecycle_stage",
    "manufacturing": "lifecycle_stage",
    "public-sector": "public_sector_stage",
    "tapestry": "lifecycle_stage",
}

PERSONA_ALIASES = {
    "clinical-ai-governance": "ai-system-governance",
    "clinical-data-steward": "data-provider",
    "clinical-application-developer": "application-developer",
    "health-platform-provider": "ai-platform-provider",
}

SECTOR_METADATA_KEYS = {
    "common": {
        "accountable_persona_note",
        "common_status",
        "cross_layer_note",
        "former_ids",
        "implementing_persona_note",
        "principles",
    },
    "defense": {
        "accountable_persona_note",
        "cmmc_practices",
        "dod_rai_principles",
        "il_applicability",
        "nss_applicability",
        "responsibility_split",
    },
    "finance": {
        "accountable_persona_note",
        "cross_layer_controls",
        "cross_layer_note",
        "data_source_type_field",
        "implementing_persona_note",
        "internal_steward_field",
        "named_business_owner_constraint",
        "named_individual_constraint",
        "persona_split_note",
        "tier_applicability",
        "supplemental",
    },
    "healthcare": {"accountable_persona_note"},
    "insurance": {"accountable_persona_note"},
    "manufacturing": {
        "accountable_persona_note",
        "eu_ai_act_risk_class",
        "iec_62443_sls",
        "mapping_status_note",
        "ot_applicability",
        "responsibility_split",
    },
    "public-sector": {"responsibility_split"},
    "tapestry": {
        "accountability_domain",
        "bears_on_commons",
        "cross_layer_note",
        "implementation_status",
        "implementation_status_note",
        "jurisdiction_binding",
        "property_class",
        "tier_ceiling_note",
    },
}

CORE_CONTROL_KEYS = {
    "id",
    "title",
    "description",
    "component",
    "layer",
    "threshold",
    "mappings",
    "accountable_persona",
    "accountable_by_model",
    "operating_models",
    "lifecycle_stage",
    "mrm_stage",
    "clinical_stage",
    "insurance_stage",
    "public_sector_stage",
}

CORE_THRESHOLD_KEYS = {
    "metric",
    "description",
    "operator",
    "param",
    "param_type",
    "window",
    "breach_action",
    "evidence",
    "disclosure_tier",
}

GAP_CODES = {
    "evidence_tbd",
    "evidence_unverified_proposal",
    "citation_unverified",
    "locator_approximate",
    "locator_unverified",
    "crosswalk_unreviewed",
    "no_verification_date",
    "watchlist_not_reviewed",
    "allocation_documentation_required",
    "mapping_pending",
    "cites_pending_instrument",
    "cites_draft_instrument",
    "cites_proposed_document",
    "cites_superseded_content",
    "effective_date_unconfirmed",
    "amended_provision_content_check",
    "registry_entry_mismatch",
    "no_modal_verb",
}

TBD_EXPECTED_BY_DOMAIN = {
    "common": 17,
    "finance": 28,
    "insurance": 19,
    "public-sector": 27,
    "defense": 53,
    "manufacturing": 31,
    "healthcare": 0,
    "tapestry": 0,
}

PENDING_EXPECTED_BY_DOMAIN = {
    "common": 1,
    "finance": 0,
    "insurance": 0,
    "public-sector": 40,
    "defense": 0,
    "manufacturing": 45,
    "healthcare": 0,
    "tapestry": 0,
}

MANUFACTURING_NOTE_IDS = [
    "SRF-L1-CHG-010",
    "SRF-L2-OPS-006",
    "SRF-L3-VAL-002",
    "SRF-L3-OPS-003",
    "SRF-L3-VAL-004",
    "SRF-L3-VAL-006",
    "SRF-L3-VAL-007",
    "SRF-L3-OPS-008",
    "SRF-L4-OPS-003",
    "SRF-L4-CHG-004",
    "SRF-L5-CHG-003",
    "SRF-L5-VAL-006",
]

HIPAA_PRIVACY_REGISTER_ID = "hipaa-privacy-rule"
HIPAA_PRIVACY_ON_SECURITY_RULE = {
    ("healthcare", "SRF-L1-DEV-004"),
    ("healthcare", "SRF-L2-DEV-001"),
}


def register_for_mapping(domain, cid, mapping_key, mk_to_reg, id_to_reg):
    """Resolve a control mapping key to a regulations.json item.

    Healthcare SRF-L1-DEV-004 and SRF-L2-DEV-001 keep the hipaa mapping key
    on the source record and cite the HIPAA Privacy Rule register entry.
    """
    if (domain, cid) in HIPAA_PRIVACY_ON_SECURITY_RULE and mapping_key == "hipaa":
        return id_to_reg.get(HIPAA_PRIVACY_REGISTER_ID)
    return mk_to_reg.get(mapping_key)


GOVERNANCE_ENTRY_IDS = {
    "anti_capture_principle": "anti-capture-principle",
    "work_group_charter": "governance-participation-work-group",
}

TAP_ADR_RECORD_RE = re.compile(r"TAP-(\d+)")

HTI5_REMOVAL_DATE = "2026-12-28"
# General application date of Regulation (EU) 2023/1230, Article 54, as
# corrected by corrigendum R(01). An active machinery driver is allowed
# only when both state_as_of and the UTC run date are on or after this day.
MACHINERY_APPLICATION_DATE = "2027-01-20"
HTI5_REMOVED = [
    "SRF-L2-VV-001",
    "SRF-L5-VV-001",
    "SRF-L2-PMS-001",
    "SRF-L3-PMS-001",
    "SRF-L5-PMS-001",
    "SRF-L1-HOR-002",
    "SRF-L3-DEV-002",
]
HTI5_D1 = [
    "SRF-L5-DEV-001",
    "SRF-L2-DEV-001",
    "SRF-L2-DEV-002",
    "SRF-L2-VV-002",
]
HTI5_REMAINING = ["SRF-L1-DEV-002", "SRF-L1-HOR-003", "SRF-L3-DEV-001"]
HTI5_ALL_ELEVEN = HTI5_REMOVED + HTI5_D1
HTI5_DELAYED_DATE = "2027-01-01"
HTI5_DELAYED_INSTRUCTIONS = "7, 10, and 12"
# Visitor-facing delayed-instruction labels use this zone. The served
# record copies calendar_timezone from build/standards_source_states.json,
# so page scripts read the zone from data. CI validators keep utc_today().
HTI5_VISITOR_TIMEZONE = "America/Los_Angeles"
HTI5_DELAYED_TOKENS = ('170.207(r)',
 '170.207(s)',
 '170.299(c)(3)',
 '170.299(c)(4)',
 '170.299(p)',
 '170.315(a)(12)',
 '170.315(c)(4)',
 '170.315(e)(3)',
 '170.315(g)(1)',
 '170.315(g)(2)',
 '170.315(g)(7)',
 '170.315(g)(9)')
HTI5_D1_LABELS = {'revised': 'Cited paragraph revised effective December 28, 2026 (HTI-5, 91 FR 67916); '
            'mislocated control mapping deprecated',
 'unchanged': 'Cited paragraph (b)(11)(i) unchanged by HTI-5 (91 FR 67916); mislocated '
              'control mapping deprecated as of December 28, 2026'}
HTI5_D1_CITATIONS = {'SRF-L2-DEV-001': '\u00a7170.315(b)(11)(iii): Decision support intervention selection; '
                   'predictive decision support uses data in (iii)(A), Clinical Notes, '
                   'and Assessment and Plan of Treatment [revised effective December '
                   '28, 2026 by ONC HTI-5, 91 FR 67916, Instruction 11; mislocated '
                   "paragraph: this control's previous description, training data "
                   'description, is not covered by (iii); the training data requirements in (iv)(B)(4) were removed effective December 28, 2026 by HTI-5, 91 FR 67916, Instruction 11]',
 'SRF-L2-DEV-002': '\u00a7170.315(b)(11)(ii): Decision support configuration; identified '
                   'users configure interventions by role; users provide feedback on evidence-based interventions, and identified users can export that feedback '
                   '[revised effective December 28, 2026 by ONC HTI-5, 91 FR 67916, '
                   "Instruction 11; mislocated paragraph: this control's previous "
                   'description, inclusivity and bias description, is not covered by '
                   '(ii); the demographic and bias requirements in (iv)(B)(4)(iii) and (iv)(B)(5) were removed effective December 28, 2026 by HTI-5, 91 FR 67916, Instruction 11]',
 'SRF-L2-VV-002': '\u00a7170.315(b)(11)(ii): Decision support configuration; identified '
                  'users configure interventions by role; users provide feedback on evidence-based interventions, and identified users can export that feedback '
                  '[revised effective December 28, 2026 by ONC HTI-5, 91 FR 67916, '
                  "Instruction 11; mislocated paragraph: this control's previous "
                  'description, bias description and fairness, is not covered by (ii); the fairness and bias requirements in (iv)(B)(5) were removed effective December 28, 2026 by HTI-5, 91 FR 67916, Instruction 11]',
 'SRF-L5-DEV-001': '\u00a7170.315(b)(11)(i): Decision support intervention interaction; '
                   'interventions occur when a user interacts with the technology '
                   '[unchanged by ONC HTI-5, 91 FR 67916, Instruction 11, effective '
                   "December 28, 2026; mislocated paragraph: this control's previous "
                   'description, DSI source attributes disclosure, is not covered by '
                   '(i); the source attribute requirements in (iv) and (v) were removed effective December 28, 2026 by HTI-5, 91 FR 67916, Instruction 11]'}


EU_HELD_ARTICLES = {43, 47, 49, 72, 73, 86}
EU_HELD_ANNEXES = {"VI", "VII"}
EU_ACTIVE_ARTICLES = {4, 51, 52, 53}
EU_CH3_ARTICLES = set(range(6, 28))
EU_CH3_ANNEXES = {"III", "IV"}

KEYWORD_WATCH = ("draft", "proposed", "applies from", "superseded", "rescinded", "suspended", "revises")
REGISTER_WATCH_FIELDS = ("name", "version", "scope", "note", "lifecycle")

SOURCE_KIND_MAP = {
    "binding": "binding_instrument",
    "voluntary_standard": "voluntary_standard",
    "catalog": "catalog",
}

GOVERNANCE_KEYS = {
    "tap_adr": ("governance_charter", "data/tapestry-controls.json"),
    "anti_capture_principle": ("governance_charter", "data/tapestry-controls.json"),
    "work_group_charter": ("governance_charter", "data/tapestry-controls.json"),
    "layers_split": ("governance_charter", "data/layers.json"),
}

LAYERS_SPLIT_CONTROLS = {
    "TAP-SRF-L1-MON-003": "L1",
    "TAP-SRF-L3-MON-001": "L3",
    "TAP-SRF-L4-CON-001": "L4",
}

TAP_PROPOSED = {"TAP-001", "TAP-003", "TAP-004", "TAP-008", "TAP-010"}

G10_FORBIDDEN = "working_" + "internal_gap_status"

TIER_TOKEN_RE = re.compile(r"^TIER_[A-Z0-9_]+$")
BRACE_PLACEHOLDER_RE = re.compile(r"\{[^}]+\}")
TIER_DEFINED_PHRASE_RE = re.compile(r"tier-defined\s*\(", re.IGNORECASE)
NUMERIC_RE = re.compile(r"^-?\d+(\.\d+)?$")
ARTICLE_RE = re.compile(r"Article\s+(\d+)", re.IGNORECASE)
ART_ABBREV_RE = re.compile(r"\bArt\.?\s+(\d+)(?:\s*-\s*(\d+))?", re.IGNORECASE)
ANNEX_RE = re.compile(r"Annex\s+([IVXLC]+)", re.IGNORECASE)
UNNAMED_ARTICLE_RE = re.compile(r"\bArticle\b(?!\s+\d+)", re.IGNORECASE)
UNNAMED_ITEM_RE = re.compile(r"\bitem\s+TBD\b", re.IGNORECASE)
MODAL_RE = re.compile(r"\b(must|shall)\b", re.IGNORECASE)

FRESHNESS_OWNER = "Principal site Data and Knowledge Architect"

_WINDOWS_CACHE = None
_STATES_CACHE = None


def read_json(rel, root=None):
    path = os.path.join(root or ROOT, rel)
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def load_windows(root=None):
    global _WINDOWS_CACHE
    key = root or ROOT
    if _WINDOWS_CACHE is not None and _WINDOWS_CACHE[0] == key:
        return _WINDOWS_CACHE[1]
    doc = read_json("build/standards_windows.json", root=key)
    by_window = {row["window"]: row for row in doc["windows"]}
    _WINDOWS_CACHE = (key, (doc, by_window))
    return _WINDOWS_CACHE[1]


def load_source_states(root=None):
    global _STATES_CACHE
    key = root or ROOT
    if _STATES_CACHE is not None and _STATES_CACHE[0] == key:
        return _STATES_CACHE[1]
    doc = read_json("build/standards_source_states.json", root=key)
    by_id = {row["id"]: row for row in doc["rows"]}
    _STATES_CACHE = (key, (doc, by_id))
    return _STATES_CACHE[1]


def utc_today():
    """Calendar date in Coordinated Universal Time (UTC). Never the local calendar date."""
    return datetime.now(timezone.utc).date()


def hti5_delayed_record(state_doc=None, root=None):
    """Return the Instructions 7, 10, and 12 source record, or None."""
    if state_doc is None:
        state_doc, _by_id = load_source_states(root=root)
    for row in state_doc.get("rows") or []:
        if row.get("id") != "onc-hti-1":
            continue
        for item in row.get("hti5_effective_dates") or []:
            if item.get("instructions") == HTI5_DELAYED_INSTRUCTIONS:
                return item
    return None


def visitor_calendar_date(when=None, time_zone=None):
    """America/Los_Angeles calendar date for visitor-facing HTI-5 labels.

    CI validators keep utc_today() for HTI5_REMOVAL_DATE and freshness.
    Visitor pages compare this date to the record's effective_date.
    A missing or invalid calendar_timezone is an error. There is no
    silent fallback to a default zone.
    """
    if time_zone in (None, ""):
        raise ValueError("hti5 delayed calendar_timezone is missing")
    try:
        zone = ZoneInfo(str(time_zone))
    except Exception as exc:
        raise ValueError(
            f"hti5 delayed calendar_timezone is invalid: {time_zone}"
        ) from exc
    if when is None:
        when = datetime.now(timezone.utc)
    if isinstance(when, datetime):
        if when.tzinfo is None:
            when = when.replace(tzinfo=timezone.utc)
        return when.astimezone(zone).date()
    return when


def hti5_delayed_timezone_errors(record):
    """Reject a missing or invalid calendar_timezone on the delayed record."""
    errs = []
    if not record:
        return errs
    tz = record.get("calendar_timezone")
    if tz in (None, ""):
        errs.append("HTI5_DELAYED_TIMEZONE_MISSING")
        return errs
    try:
        ZoneInfo(str(tz))
    except Exception:
        errs.append(f"HTI5_DELAYED_TIMEZONE_INVALID: {tz}")
    return errs


def hti5_delayed_label(record, when=None):
    """Scheduled label before effective_date; in-effect label from that date."""
    if not record:
        raise ValueError("hti5 delayed record is missing")
    visitor = visitor_calendar_date(when, record.get("calendar_timezone"))
    effective = parse_date(record.get("effective_date"))
    if effective is None:
        raise ValueError("hti5 delayed effective_date is missing")
    if visitor < effective:
        return record["state_label"]
    return record["in_effect_label"]


def parse_date(value):
    if value in (None, ""):
        return None
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    return date.fromisoformat(str(value)[:10])


def classify_window(win_val, root=None):
    """Return (slot_type, schedule_kind, value_status). Unknown raises UNCLASSIFIED_WINDOW."""
    _doc, by_window = load_windows(root=root)
    row = by_window.get(win_val)
    if row is None:
        raise ValueError(f"UNCLASSIFIED_WINDOW: {win_val!r}")
    return row["slot_type"], row["schedule_kind"], row["value_status"]


def expected_tbd_count(domains):
    return sum(TBD_EXPECTED_BY_DOMAIN[d] for d in domains)


def expected_pending_count(domains):
    return sum(PENDING_EXPECTED_BY_DOMAIN[d] for d in domains)


def detect_evidence_status(evidence):
    """Order: unverified-proposal, then any TBD field, else specified."""
    if not isinstance(evidence, dict):
        evidence = {}
    if evidence.get("ocsf_class_status") == "unverified-proposal":
        return "unverified_proposal"
    tbd_fields = ("ocsf_class", "attribute", "ocsf_version", "fhir_resource", "fhir_version")
    for field in tbd_fields:
        val = evidence.get(field)
        if isinstance(val, str) and "TBD" in val:
            return "tbd"
    return "specified"


def evidence_standard_of(ctrl):
    th = ctrl.get("threshold") or {}
    ev = th.get("evidence") or {}
    if th.get("disclosure_tier") or ev.get("disclosure_tier"):
        return "disclosure_tier"
    if ev.get("fhir_resource") or ev.get("fhir_version"):
        return "fhir"
    if ev.get("ocsf_class") or ev.get("ocsf_version") or ev.get("attribute"):
        return "ocsf"
    return "unspecified"


def common_artifact_type(ev, status):
    ocsf_class = str(ev.get("ocsf_class") or "")
    if status == "unverified_proposal":
        return "telemetry"
    if status == "tbd":
        return "records" if "record" in ocsf_class.lower() else "unspecified"
    return "telemetry"


def is_placeholder_mapping(value):
    if value is None:
        return "empty"
    text = str(value).strip()
    if text == "" or text == "N/A":
        return "empty"
    if text.startswith("TBD"):
        return "tbd_prefix"
    if text.startswith("Unmatched"):
        return "unmatched"
    return None


def locator_has_internal_tbd(value):
    text = str(value or "")
    if text.startswith("TBD") or text.startswith("Unmatched"):
        return False
    return "TBD" in text


def split_semicolon_outside_parens(text):
    parts = []
    buf = []
    depth = 0
    for ch in text:
        if ch == "(":
            depth += 1
        elif ch == ")" and depth:
            depth -= 1
        if ch == ";" and depth == 0:
            part = "".join(buf).strip()
            if part:
                parts.append(part)
            buf = []
            continue
        buf.append(ch)
    tail = "".join(buf).strip()
    if tail:
        parts.append(tail)
    return parts or [text]


def collect_eu_articles(citation):
    arts = set()
    for m in ARTICLE_RE.finditer(citation or ""):
        arts.add(int(m.group(1)))
    for m in ART_ABBREV_RE.finditer(citation or ""):
        start = int(m.group(1))
        end = int(m.group(2) or start)
        if end < start:
            start, end = end, start
        arts.update(range(start, end + 1))
    return arts


def eu_provision_bucket(citation):
    """Return ch3, held, active, or None (fail)."""
    arts = collect_eu_articles(citation)
    annexes = {m.group(1).upper() for m in ANNEX_RE.finditer(citation or "")}
    if not arts and not annexes:
        return None
    if arts & EU_HELD_ARTICLES or annexes & EU_HELD_ANNEXES:
        return "held"
    if arts and arts <= EU_ACTIVE_ARTICLES and not annexes:
        return "active"
    if (arts and arts <= EU_CH3_ARTICLES) or (annexes and annexes <= EU_CH3_ANNEXES):
        if arts <= (EU_CH3_ARTICLES | EU_ACTIVE_ARTICLES) and annexes <= EU_CH3_ANNEXES:
            return "ch3"
    if arts <= EU_CH3_ARTICLES and annexes <= EU_CH3_ANNEXES:
        return "ch3"
    return None


def watchlist_for(kind, domain="common"):
    if kind == "requirement":
        note = (
            "Watch for a published external control that states the same duty "
            f"for the {domain} domain."
        )
    else:
        note = (
            "Watch for a published crosswalk that states the same control-to-source link."
        )
    return {
        "flag": True,
        "note": note,
        "last_review_date": None,
        "review_state": "not_reviewed",
    }


def verification_unverified():
    return {
        "status": "unverified",
        "verified_on": None,
        "review_interval_days": 7,
    }


def source_state_fields(row, overrides=None):
    out = {
        "lifecycle_state": row.get("lifecycle_state"),
        "effective_date": row.get("effective_date"),
        "effective_date_status": row.get("effective_date_status"),
        "instrument_publication_status": row.get("instrument_publication_status"),
        "state_label": row.get("state_label"),
    }
    if row.get("successor"):
        out["successor"] = row["successor"]
    if overrides:
        out.update({k: v for k, v in overrides.items() if v is not None or k in overrides})
    return out


def hti5_state_for(control_id, state_as_of):
    as_of = parse_date(state_as_of)
    removal = parse_date(HTI5_REMOVAL_DATE)
    after = as_of is not None and removal is not None and as_of >= removal
    if after and control_id in HTI5_D1:
        fields = {
            "lifecycle_state": "deprecated",
            "successor": None,
            "effective_date": HTI5_REMOVAL_DATE,
            "effective_date_status": "stated",
            "instrument_publication_status": "final",
            "state_label": HTI5_D1_LABELS[
                "unchanged" if control_id == "SRF-L5-DEV-001" else "revised"
            ],
        }
        return fields, ["locator_unverified", "cites_superseded_content"]
    if control_id in HTI5_REMOVED or control_id in HTI5_D1:
        if after:
            fields = {
                "lifecycle_state": "superseded",
                "successor": None,
                "effective_date": HTI5_REMOVAL_DATE,
                "effective_date_status": "stated",
                "instrument_publication_status": "final",
                "state_label": "Removed by HTI-5 effective December 28, 2026 (91 FR 67916)",
            }
            gap = "cites_superseded_content"
        else:
            fields = {
                "lifecycle_state": "active",
                "effective_date": HTI5_REMOVAL_DATE,
                "effective_date_status": "stated",
                "instrument_publication_status": "final",
                "state_label": "Removed effective December 28, 2026 (HTI-5, 91 FR 67916)",
            }
            gap = "cites_superseded_content"
        extra = []
        if control_id in HTI5_D1:
            extra.append("locator_unverified")
        extra.append(gap)
        return fields, extra
    if control_id in ("SRF-L1-HOR-003", "SRF-L3-DEV-001"):
        return (
            {
                "lifecycle_state": "active",
                "effective_date": HTI5_REMOVAL_DATE,
                "effective_date_status": "stated",
                "instrument_publication_status": "final",
                "state_label": "Section 170.315(b)(11) amended effective December 28, 2026; content not yet rechecked",
            },
            ["amended_provision_content_check"],
        )
    return (
        {
            "lifecycle_state": "active",
            "effective_date": HTI5_REMOVAL_DATE,
            "effective_date_status": "stated",
            "instrument_publication_status": "final",
            "state_label": "ONC HTI-1 as amended by HTI-5 (91 FR 67916), Instruction 11 effective December 28, 2026",
        },
        [],
    )


def lookup_register_state(reg_id, citation, control_id, state_as_of, root=None):
    _doc, by_id = load_source_states(root=root)
    gaps = []
    if reg_id == "onc-hti-1":
        fields, extra = hti5_state_for(control_id, state_as_of)
        return fields, extra
    if reg_id == "eu-ai-act":
        row = by_id["eu-ai-act"]
        bucket = eu_provision_bucket(citation or "")
        rules = {r["id"]: r for r in row.get("provision_rules", [])}
        if bucket == "ch3":
            pr = rules["eu-ai-act-ch3-s1-s3"]
            return source_state_fields(pr, {
                "instrument_publication_status": row.get("instrument_publication_status"),
            }), ["cites_pending_instrument"]
        if bucket == "held":
            pr = rules["eu-ai-act-held"]
            return source_state_fields(pr, {
                "instrument_publication_status": row.get("instrument_publication_status"),
            }), ["effective_date_unconfirmed"]
        if bucket == "active":
            pr = rules["eu-ai-act-active"]
            return source_state_fields(pr, {
                "instrument_publication_status": row.get("instrument_publication_status"),
            }), []
        raise ValueError(f"EU_AI_ACT_UNREVIEWED_PROVISION: {control_id} {citation!r}")
    if reg_id == "dodi-5000-89":
        row = by_id[reg_id]
        for seg in row.get("segment_rules", []):
            if control_id in seg.get("controls", []):
                return source_state_fields(seg, {
                    "effective_date": None,
                    "effective_date_status": "stated",
                    "instrument_publication_status": row.get("instrument_publication_status"),
                }), ["cites_superseded_content"]
        return source_state_fields(row), []
    if reg_id in by_id:
        row = by_id[reg_id]
        fields = source_state_fields(row)
        if row.get("gap"):
            gaps.append(row["gap"])
        return fields, gaps
    return (
        {
            "lifecycle_state": "active",
            "effective_date": None,
            "effective_date_status": "stated",
            "instrument_publication_status": "final",
            "state_label": "Register entry treated as current; no reviewed state row",
        },
        [],
    )


def quoted_text_present(row, root=None):
    src = row.get("quote_source") or ""
    quoted = row.get("quoted_text") or ""
    if row.get("id") == "tapestry-proposed-records":
        return True, None
    if not quoted:
        return False, "missing quoted_text"
    base = root or ROOT
    if "data/regulations.json" in src:
        regs = read_json("data/regulations.json", root=base)
        item = next((i for i in regs["items"] if i.get("id") == row["id"]), None)
        if item is None:
            return False, f"register id {row['id']} missing"
        blob = json.dumps(item, ensure_ascii=True)
        if quoted not in blob and quoted not in json.dumps(item, ensure_ascii=False):
            hay = " ".join(str(item.get(k) or "") for k in ("scope", "version", "note", "lifecycle", "name"))
            if quoted not in hay:
                return False, f"quoted text gone for {row['id']}"
    if row.get("secondary_quoted_text"):
        sec = row["secondary_quoted_text"]
        sec_src = row.get("secondary_quote_source") or ""
        if "manufacturing-controls.json" in sec_src:
            text = open(os.path.join(base, "data/manufacturing-controls.json"), encoding="utf-8").read()
            if sec not in text:
                return False, f"secondary quoted text gone for {row['id']}"
    return True, None


def register_needs_state_row(item, by_id):
    rid = item.get("id")
    if rid in by_id:
        return False
    blob = " ".join(str(item.get(k) or "") for k in REGISTER_WATCH_FIELDS).lower()
    return any(word in blob for word in KEYWORD_WATCH)


def param_is_tier_defined(raw, slot_type):
    text = str(raw)
    if TIER_TOKEN_RE.match(text):
        return True
    if BRACE_PLACEHOLDER_RE.search(text):
        return True
    if TIER_DEFINED_PHRASE_RE.search(text) or text.startswith("tier-defined"):
        return True
    if slot_type in ("number", "percentage") and not NUMERIC_RE.match(text):
        return True
    if slot_type == "boolean" and text != "true":
        return True
    return False


def parse_default_value(raw, slot_type, value_status):
    if value_status != "fixed":
        return None
    if slot_type == "boolean":
        if str(raw) != "true":
            raise ValueError("INVENTED_TRUE_DEFAULT")
        return True
    if slot_type in ("number", "percentage"):
        text = str(raw)
        if not NUMERIC_RE.match(text):
            raise ValueError(f"NULL_OR_NON_NUMERIC_DEFAULT: {raw!r}")
        if "." in text:
            return float(text)
        return int(text)
    return str(raw)


def classify_param(ctrl, domain="common"):
    th = ctrl["threshold"]
    desc = th["description"]
    op = th["operator"]
    raw_p = th["param"]
    source_param_type = th.get("param_type")
    if domain != "common" and not source_param_type:
        raise ValueError(f"MISSING_SECTOR_PARAM_TYPE: {ctrl.get('id')}")

    if raw_p == "true" or desc.startswith("Binary:"):
        slot_type = "boolean"
        unit = None
        constraints = {"operator": op}
    elif desc.startswith("Percentage of"):
        slot_type = "percentage"
        unit = "percent"
        constraints = {"operator": op, "minimum": 0, "maximum": 100}
    elif "drift score" in desc.lower():
        slot_type = "number"
        unit = "score"
        constraints = {"operator": op, "minimum": 0}
    elif "measured time" in desc.lower() or "rollback" in desc.lower():
        slot_type = "duration"
        unit = "elapsed_time"
        constraints = {"operator": op}
    else:
        slot_type = "number"
        unit = "value"
        constraints = {"operator": op}

    if param_is_tier_defined(raw_p, slot_type):
        value_status = "tier_defined"
        default_value = None
    else:
        value_status = "fixed"
        default_value = parse_default_value(raw_p, slot_type, value_status)

    out = {
        "type": slot_type,
        "unit": unit,
        "value_status": value_status,
        "default_value": default_value,
        "raw_source_value": str(raw_p),
        "constraints": constraints,
    }
    if source_param_type:
        out["source_param_type"] = source_param_type
    return out


def persona_lookup(personas_doc):
    """Canonical personas plus sector_specializations (field specializes)."""
    by_id = {p["id"]: p for p in personas_doc.get("personas") or []}
    for spec in personas_doc.get("sector_specializations") or []:
        if spec.get("id"):
            by_id[spec["id"]] = spec
    return by_id


def resolve_persona(raw_persona, personas_by_id):
    if raw_persona in personas_by_id:
        rec = personas_by_id[raw_persona]
        if rec.get("specializes"):
            return rec["specializes"], raw_persona
        return raw_persona, None
    if raw_persona in PERSONA_ALIASES:
        return PERSONA_ALIASES[raw_persona], raw_persona
    raise ValueError(f"UNRESOLVED_PERSONA_ALIAS: {raw_persona}")


def tap_source_id(tap_number):
    return f"tap-{int(tap_number):03d}"


def tap_record_name(source_id):
    num = str(source_id).split("-")[-1]
    return f"TAP-{int(num):03d}"


def split_tap_adr(text):
    """One driver per TAP-NNN record named in a tap_adr string."""
    matches = list(TAP_ADR_RECORD_RE.finditer(text or ""))
    if not matches:
        return []
    parts = []
    for i, match in enumerate(matches):
        end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        chunk = text[match.start():end].strip().rstrip(";").strip()
        parts.append((tap_source_id(match.group(1)), chunk))
    return parts


def domain_of_control_id(control_id):
    if control_id.startswith("SRF-COM-"):
        return "common"
    if control_id.startswith("TAP-SRF-"):
        return "tapestry"
    return None


def canonical_control_id(domain, control_id):
    return f"srf.control.{domain}.{control_id}"


def requirement_id_for(domain, control_id):
    if domain == "common":
        return control_id.lower()
    return f"std-{domain}-{control_id.lower()}"


def slot_id_for(domain, control_id, suffix):
    if domain == "common":
        return f"{control_id.lower()}-{suffix}"
    return f"{domain}-{control_id.lower()}-{suffix}"


def map_sector_operating_models(raw_models, sector_map, domain):
    mapped = []
    seen = set()
    unmapped = []
    for name in raw_models:
        if name in ALLOWED_OPERATING_MODELS:
            if name not in seen:
                mapped.append(name)
                seen.add(name)
            continue
        row = sector_map.get(name)
        if not row:
            unmapped.append(name)
            continue
        srf = row.get("srf_model")
        if srf not in ALLOWED_OPERATING_MODELS or srf == FORBIDDEN_SHARED:
            unmapped.append(name)
            continue
        if srf not in seen:
            mapped.append(srf)
            seen.add(srf)
    if unmapped:
        raise ValueError(f"UNMAPPED_SECTOR_MODEL: {unmapped}")
    return mapped


def unmapped_source_fields(ctrl, domain):
    allowed = CORE_CONTROL_KEYS | SECTOR_METADATA_KEYS[domain]
    extra = []
    for key in ctrl.keys():
        if key in CORE_CONTROL_KEYS or key in SECTOR_METADATA_KEYS[domain]:
            continue
        extra.append(key)
    th = ctrl.get("threshold") or {}
    for key in th.keys():
        if key not in CORE_THRESHOLD_KEYS:
            extra.append(f"threshold.{key}")
    ev = th.get("evidence") or {}
    allowed_ev = {
        "ocsf_class",
        "attribute",
        "ocsf_version",
        "ocsf_class_status",
        "fhir_resource",
        "fhir_version",
        "disclosure_tier",
        "supplemental",
    }
    for key in ev.keys():
        if key not in allowed_ev:
            extra.append(f"evidence.{key}")
    return extra


def sector_metadata_from(ctrl, domain):
    meta = {}
    for key in sorted(SECTOR_METADATA_KEYS[domain]):
        if key == "supplemental":
            ev = (ctrl.get("threshold") or {}).get("evidence") or {}
            if "supplemental" in ev:
                meta["supplemental"] = ev["supplemental"]
            continue
        if key in ctrl:
            meta[key] = ctrl[key]
    return meta


def content_digest_of(section_3):
    blob = json.dumps(section_3, ensure_ascii=True, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(blob.encode("utf-8")).hexdigest()


def decode_json_unicode_escapes(text):
    """Decode JSON \\uXXXX escapes so a G10 scan cannot skip an escaped name."""

    def repl(match):
        try:
            return chr(int(match.group(1), 16))
        except ValueError:
            return match.group(0)

    return re.sub(r"\\u([0-9a-fA-F]{4})", repl, text or "")


def text_contains_g10(text):
    """Case-insensitive G10 name match, including JSON unicode escapes."""
    if not text:
        return False
    needle = G10_FORBIDDEN.casefold()
    if needle in text.casefold():
        return True
    decoded = decode_json_unicode_escapes(text)
    return needle in decoded.casefold()


def document_contains_g10(obj):
    blob = json.dumps(obj, ensure_ascii=True)
    return text_contains_g10(blob)


def lifecycle_for_requirement(ctrl):
    status = ctrl.get("common_status")
    if status == "deprecated":
        return "deprecated"
    return "active"


def status_for_control(ctrl, domain):
    if domain == "common":
        status_map = {
            "draft": "draft_control",
            "reviewed": "reviewed_control",
            "deprecated": "deprecated_control",
        }
        return status_map[ctrl.get("common_status", "draft")], "source_field"
    return "draft_control", "default_no_source_field"


def gaps_for_requirement(status, pending, extra, source_statement):
    gaps = [
        "citation_unverified",
        "crosswalk_unreviewed",
        "no_verification_date",
        "watchlist_not_reviewed",
    ]
    if status == "tbd":
        gaps.append("evidence_tbd")
    if status == "unverified_proposal":
        gaps.append("evidence_unverified_proposal")
    if pending:
        gaps.append("mapping_pending")
    if source_statement and not MODAL_RE.search(source_statement):
        gaps.append("no_modal_verb")
    for item in extra:
        if item and item not in gaps:
            gaps.append(item)
    return gaps


def build_pending_mapping(mapping_key, registry_id, source_text, state_fields, domain):
    rec = {
        "mapping_key": mapping_key,
        "registry_id": registry_id,
        "source_text": source_text,
        "mapping_status": "mapping_pending",
        "provenance": "site_synthesized",
        "watchlist": watchlist_for("link", domain),
    }
    rec.update(state_fields)
    rec["instrument_identity_provenance"] = "published_source"
    return rec


def locator_status_for(citation):
    text = str(citation or "")
    if locator_has_internal_tbd(text) or UNNAMED_ITEM_RE.search(text):
        return "unverified"
    if UNNAMED_ARTICLE_RE.search(text) and not ARTICLE_RE.search(text):
        return "unverified"
    if (
        re.search(r"\b(clause|section|article|annex)\b", text, re.IGNORECASE)
        or "\u00a7" in text
        or TAP_ADR_RECORD_RE.search(text)
    ):
        return "approximate"
    return "unverified"


def driver_provenance_fields(state_fields, extra_gaps, citation, domain):
    rec = {
        "provenance": "site_synthesized",
        "instrument_identity_provenance": "published_source",
        "locator_status": locator_status_for(citation),
        "watchlist": watchlist_for("link", domain),
        "gaps": list(extra_gaps),
    }
    if rec["locator_status"] == "unverified" and "locator_unverified" not in rec["gaps"]:
        rec["gaps"].append("locator_unverified")
    elif rec["locator_status"] == "approximate" and "locator_approximate" not in rec["gaps"]:
        rec["gaps"].append("locator_approximate")
    rec.update(state_fields)
    return rec
