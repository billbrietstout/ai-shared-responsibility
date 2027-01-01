#!/usr/bin/env python3
"""Deterministic Policy and Standard generator (schema 0.5.0, Wave C).

Reads checked-out source files from the repository root (derived from this file).
Writes Phase 1 common fixtures under build/fixtures/standards/ and Wave C catalogs
under data/standards/ for all eight domains (common, finance, insurance,
public-sector, defense, manufacturing, healthcare, tapestry).

Blob identifiers come from git hash-object on the checked-out files. No branch
name, remote ref, timestamp, or commit hash is written into outputs.
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import standards_rules as rules  # noqa: E402

ROOT = os.path.dirname(HERE)
FIXTURES = os.path.join(ROOT, "build", "fixtures", "standards")
DATA_STANDARDS = os.path.join(ROOT, "data", "standards")
SCHEMA_VERSION = rules.SCHEMA_VERSION_OUTPUT
BT = chr(96)
WAVE_A_DOMAINS = list(rules.WAVE_A_DOMAINS)
WAVE_B_DOMAINS = list(rules.WAVE_B_DOMAINS)
WAVE_C_ADDED_DOMAINS = list(rules.WAVE_C_ADDED_DOMAINS)
WAVE_C_DOMAINS = list(rules.WAVE_C_DOMAINS)

SOURCE_FILES_POLICY = [
    "tools/policy-pyramid/data.json",
    "data/layers.json",
    "data/common-controls.json",
    "data/personas.json",
    "data/regulations.json",
]

SOURCE_FILES_STANDARD = [
    "data/common-controls.json",
    "data/regulations.json",
    "data/personas.json",
    "data/layers.json",
]

LAYER_CODE_MAP = {
    "L1_BUSINESS": "L1",
    "L2_INFORMATION": "L2",
    "L3_APPLICATION": "L3",
    "L4_PLATFORM": "L4",
    "L5_MODEL": "L5",
}

SOURCE_KIND_MAP = {
    "binding": "binding_instrument",
    "voluntary_standard": "voluntary_standard",
    "catalog": "catalog",
}

POLICY_DRIVER_MAP = {
    "pol1-euaia-provider": [
        {"id": "eu-ai-act", "citation": "EU AI Act Art. 16-27", "kind": "regulation"}
    ],
    "pol2-euaia-deployer": [
        {"id": "eu-ai-act", "citation": "EU AI Act Art. 26", "kind": "regulation"}
    ],
    "pol3-euaia-high-risk": [
        {"id": "eu-ai-act", "citation": "EU AI Act Annex III; Art. 9-15", "kind": "regulation"}
    ],
    "pol4-nist-govern": [
        {"id": "nist-ai-rmf", "citation": "NIST AI RMF GOVERN 1.1-6.2", "kind": "framework"}
    ],
    "pol5-hipaa": [
        {"id": "hipaa-security-rule", "citation": "HIPAA Security Rule \u00a7164.308; \u00a7164.314", "kind": "regulation"}
    ],
    "pol6-fcra": [
        {"id": None, "citation": "FCRA \u00a71681; CFPB Circular 2022-03", "kind": "regulation"}
    ],
    "pol7-sr117": [
        {"id": "sr-26-2", "citation": "Federal Reserve SR 26-2", "kind": "regulation"},
        {"id": None, "citation": "OCC Bulletin 2026-13", "kind": "regulation"},
    ],
    "pol8-gdpr": [
        {"id": "gdpr", "citation": "GDPR Art. 22; Art. 35; Recital 71", "kind": "regulation"}
    ],
    "pol9-iso42001": [
        {"id": "iso-42001", "citation": "ISO/IEC 42001:2023 Clause 5.2", "kind": "framework"}
    ],
    "pol10-eo14110": [
        {"id": "omb-m-25-21", "citation": "OMB M-25-21", "kind": "regulation"},
        {"id": None, "citation": "EO 14148 revokes EO 14110", "kind": "regulation"},
    ],
}

POL5_HIPAA_CORRECTION_NOTE = (
    "Source template pol5-hipaa in tools/policy-pyramid/data.json (line 218) attributes technical safeguards "
    "(access controls, audit controls, integrity controls, and transmission security) to 45 CFR \u00a7164.308 "
    "(Administrative Safeguards). Those technical safeguards belong under 45 CFR \u00a7164.312 (Technical Safeguards) "
    "per United States Department of Health and Human Services (HHS) technical safeguards guidance "
    "(https://www.hhs.gov/sites/default/files/ocr/privacy/hipaa/administrative/securityrule/techsafeguards.pdf). "
    "In addition, the Health Insurance Portability and Accountability Act (HIPAA) Security Rule applies specifically "
    "to electronic Protected Health Information (ePHI), and Business Associate Agreement requirements depend on "
    "whether the vendor is a business associate under 45 CFR \u00a7160.103 and \u00a7164.314 per HHS business associate "
    "guidance (https://www.hhs.gov/hipaa/for-professionals/faq/do-the-hipaa-rules-require-csps/index.html). "
    "Original source text is preserved verbatim; this template is withheld from approved normative output until "
    "the source file is corrected and reviewed."
)


def read_text(rel):
    with open(os.path.join(ROOT, rel), encoding="utf-8") as handle:
        return handle.read()


def read_json(rel):
    return json.loads(read_text(rel))


def git_blob_sha(rel):
    return subprocess.check_output(
        ["git", "-C", ROOT, "hash-object", rel],
        text=True,
    ).strip()


def normalize_must_to_shall(text):
    must_not_re = re.compile(r"\b(must)(\s+not)\b", re.IGNORECASE)
    must_re = re.compile(r"\bmust\b", re.IGNORECASE)

    def repl_must_not(m):
        w = m.group(1)
        sh = "Shall" if w[0].isupper() else "shall"
        return sh + m.group(2)

    def repl_must(m):
        w = m.group(0)
        return "Shall" if w[0].isupper() else "shall"

    step1, n_neg = must_not_re.subn(repl_must_not, text)
    step2, n_pos = must_re.subn(repl_must, step1)

    replacements = []
    if n_pos > 0:
        replacements.append({"from": "must", "to": "shall", "count": n_pos})
    if n_neg > 0:
        replacements.append({"from": "must not", "to": "shall not", "count": n_neg})
    return step2, replacements, n_pos, n_neg


def split_clauses(norm_text, src_text):
    norm_sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+", norm_text.strip()) if s.strip()]
    src_sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+", src_text.strip()) if s.strip()]
    clauses = []
    for idx, (ns, ss) in enumerate(zip(norm_sents, src_sents), start=1):
        if re.search(r"\bshall\s+not\b", ns, re.IGNORECASE):
            verb, pol = "shall_not", "negative"
        elif re.search(r"\bshall\b", ns, re.IGNORECASE):
            verb, pol = "shall", "positive"
        else:
            verb, pol = "undetermined", "neutral"
        clauses.append({
            "clause_index": idx,
            "verb": verb,
            "polarity": pol,
            "text": ns,
            "source_text": ss,
        })
    return clauses


def make_suggestion_revision(statement_id, role, basis, blobs_used):
    payload = json.dumps(
        {"statement_id": statement_id, "role": role, "basis": basis, "blobs": blobs_used},
        sort_keys=True,
    ).encode("utf-8")
    return "rev-" + hashlib.sha256(payload).hexdigest()[:12]


def suggest_persona_for_layer(layer_id, layers_by_id, persona_name_to_id, cc_controls, blobs):
    layer_rec = layers_by_id[layer_id]
    layer_persona_names = layer_rec.get("personas", [])
    resolved_ids = []
    for name in layer_persona_names:
        pid = persona_name_to_id.get(name)
        if not pid:
            raise ValueError(f"Unresolved persona name in data/layers.json: {name}")
        resolved_ids.append(pid)

    if len(resolved_ids) == 1:
        pid = resolved_ids[0]
        basis = "layer_single_persona"
        rationale = (
            f"Layer {layer_id} ({layer_rec['name']}) lists one persona in data/layers.json: "
            f"{layer_persona_names[0]} (resolved via data/personas.json to {pid}). "
            "Candidate suggestion only; non-binding until confirmed by the adopting organization. "
            "Layer membership alone does not establish responsibility for a specific activity."
        )
        src = {
            "file": "data/layers.json",
            "record_id": layer_id,
            "field": "layers[].personas",
            "blob": blobs["data/layers.json"],
        }
        return pid, basis, rationale, src

    counts = Counter(
        c["accountable_persona"] for c in cc_controls if c.get("layer") == layer_id
    )
    if not counts:
        return None, None, None, None
    ranked = counts.most_common()
    if len(ranked) > 1 and ranked[0][1] == ranked[1][1]:
        return None, None, None, None
    pid, top_count = ranked[0]
    total = sum(counts.values())
    basis = "layer_common_controls_majority"
    rationale = (
        f"Layer {layer_id} ({layer_rec['name']}) lists {len(resolved_ids)} personas in data/layers.json "
        f"({', '.join(resolved_ids)}). In data/common-controls.json, {pid} is the accountable persona for "
        f"{top_count} of {total} controls at layer {layer_id}. "
        "Candidate suggestion only; non-binding until confirmed by the adopting organization. "
        "Layer frequency alone cannot establish responsibility for a specific activity."
    )
    src = {
        "file": "data/common-controls.json",
        "record_id": f"layer:{layer_id}",
        "field": "controls[].accountable_persona",
        "blob": blobs["data/common-controls.json"],
    }
    return pid, basis, rationale, src


def build_policies():
    blobs = {f: git_blob_sha(f) for f in SOURCE_FILES_POLICY}
    pyr = read_json("tools/policy-pyramid/data.json")
    layers_data = read_json("data/layers.json")
    cc_data = read_json("data/common-controls.json")
    personas_data = read_json("data/personas.json")
    regs_data = read_json("data/regulations.json")

    layers_by_id = {l["id"]: l for l in layers_data["layers"]}
    persona_name_to_id = {p["name"]: p["id"] for p in personas_data["personas"]}
    regs_by_id = {r["id"]: r for r in regs_data["items"]}
    pyr_version = pyr.get("meta", {}).get("version", "1.0.0")

    statements = []
    for tmpl in pyr["templates"]:
        if tmpl.get("level") != "POLICY":
            continue
        tid = tmpl["id"]
        src_stmt = tmpl["statement"]
        norm_stmt, replacements, n_pos, n_neg = normalize_must_to_shall(src_stmt)

        if replacements:
            ov_status = "normalized_must_to_shall"
            stmt_prov = "normalized_from_source"
            if n_pos > 0 and n_neg > 0:
                ov = "mixed"
                auto_ok = False
                clauses = split_clauses(norm_stmt, src_stmt)
            elif n_neg > 0:
                ov = "shall_not"
                auto_ok = True
                clauses = None
            else:
                ov = "shall"
                auto_ok = True
                clauses = None
        else:
            ov = "undetermined"
            ov_status = "preserved_no_must_review_required"
            stmt_prov = "verbatim_source"
            auto_ok = False
            clauses = None

        layer_id = LAYER_CODE_MAP[tmpl["primaryLayer"]]
        pid, basis, rationale, sug_src = suggest_persona_for_layer(
            layer_id, layers_by_id, persona_name_to_id, cc_data["controls"], blobs
        )

        state_doc, _by = rules.load_source_states(root=ROOT)
        state_as_of = state_doc["state_as_of"]
        driver_specs = POLICY_DRIVER_MAP[tid]
        parent_drivers = []
        for ds in driver_specs:
            if ds["id"] is not None:
                reg = regs_by_id[ds["id"]]
                driver = {
                    "kind": ds["kind"],
                    "id": reg["id"],
                    "registry": "data/regulations.json",
                    "citation": ds["citation"],
                    "driver_type": tmpl["driverType"],
                    "resolution": "resolved",
                    "instrument_classification": SOURCE_KIND_MAP[reg["source_kind"]],
                    "resolution_scope": "instrument_identity_only",
                }
                attach_driver_state(driver, reg["id"], ds["citation"], tid, state_as_of)
                if reg.get("last_verified"):
                    driver["instrument_last_verified"] = reg["last_verified"]
                parent_drivers.append(driver)
            else:
                parent_drivers.append({
                    "kind": ds["kind"],
                    "registry": "none",
                    "citation": ds["citation"],
                    "driver_type": tmpl["driverType"],
                    "resolution": "unresolved",
                    "instrument_classification": "unresolved",
                    "resolution_scope": "unresolved",
                    **rules.driver_provenance_fields(
                        {
                            "lifecycle_state": "active",
                            "effective_date": None,
                            "effective_date_status": "stated",
                            "instrument_publication_status": "unspecified",
                            "state_label": "Unresolved citation; no register identity",
                        },
                        [],
                        ds["citation"],
                        "common",
                    ),
                })

        pub_status = "eligible_for_review"
        src_corr_note = None
        if tid == "pol5-hipaa":
            pub_status = "withheld_source_correction_required"
            src_corr_note = POL5_HIPAA_CORRECTION_NOTE
            auto_ok = False

        rec = {
            "id": tid,
            "title": tmpl["title"],
            "pyramid_level": "POLICY",
            "obligation_verb": ov,
            "obligation_verb_status": ov_status,
            "automated_interpretation_allowed": auto_ok,
        }
        if clauses is not None:
            rec["clauses"] = clauses
        if replacements:
            rec["normalization"] = {
                "rule": "must_to_shall",
                "replacements": replacements,
            }
        rec["statement"] = norm_stmt
        rec["source_statement"] = src_stmt
        rec["statement_provenance"] = stmt_prov
        rec["accountable_role"] = pid
        rec["accountable_role_status"] = "suggested" if pid else "no_candidate"
        rec["accountable_role_binding"] = False
        if pid:
            rev_token = make_suggestion_revision(
                tid,
                pid,
                basis,
                {
                    "layers": blobs["data/layers.json"],
                    "common_controls": blobs["data/common-controls.json"],
                    "personas": blobs["data/personas.json"],
                },
            )
            rec["accountable_role_suggestion"] = {
                "basis": basis,
                "rationale": rationale,
                "text_provenance": "derived_from_source",
                "suggestion_revision": rev_token,
                "source": sug_src,
            }
        rec["scope"] = {"layers": [layer_id]}
        rec["source_driver_text"] = tmpl["driverSource"]
        rec["parent_driver"] = parent_drivers
        rec["pyramid_parent_ids"] = list(tmpl.get("parentIds", []))
        rec["mandatory"] = bool(tmpl.get("mandatory", False))
        rec["implementing_control_ids"] = []
        rec["crosswalk_status"] = "unreviewed"
        rec["publication_status"] = pub_status
        if src_corr_note:
            rec["source_correction_note"] = src_corr_note
        rec["source"] = {
            "file": "tools/policy-pyramid/data.json",
            "record_id": tid,
            "field": "templates[]",
            "blob": blobs["tools/policy-pyramid/data.json"],
            "version": pyr_version,
        }
        statements.append(rec)

    section_3 = {"statements": statements}
    digest = rules.content_digest_of(section_3)
    state_as_of = rules.load_source_states(root=ROOT)[0]["state_as_of"]
    doc = {
        "schema_version": SCHEMA_VERSION,
        "document_type": "policy",
        "document_id": "srf-phase1-canonical-policies",
        "title": "Artificial Intelligence Shared Responsibility Framework Phase 1 Canonical Policy Statements",
        "export_kind": "public_canonical",
        "dataset_version": rules.DATASET_VERSION_WAVE_A,
        "state_as_of": state_as_of,
        "content_digest": digest,
        "generated_from": [
            {"file": f, "blob": blobs[f], **({"version": pyr_version} if f == "tools/policy-pyramid/data.json" else {})}
            for f in SOURCE_FILES_POLICY
        ],
        "canonical": {
            "wrapper_defaults": {
                "purpose": "State the organization's rules for developing, procuring, and using artificial intelligence (AI) systems.",
                "scope": "Applies to artificial intelligence (AI) systems in scope of the statements in Section 3.",
                "enforcement_exceptions": "Exceptions require documented approval by the approval authority. Enforcement follows the organization's own governance policy.",
            },
            "section_3": section_3,
        },
    }
    return doc


def classify_window(win_val):
    return rules.classify_window(win_val, root=ROOT)


def classify_param(ctrl, domain="common"):
    return rules.classify_param(ctrl, domain=domain)


def build_verification_methods(param_type, metric_name):
    if param_type == "boolean":
        return [
            {
                "method": "examine",
                "guidance": (
                    f"Examine the authoritative governance artifact, version history, and review records "
                    f"for metric {metric_name}."
                ),
                "status": "derived_default",
                "text_provenance": "derived_from_source",
                "establishes_control_effectiveness": False,
            },
            {
                "method": "interview",
                "guidance": (
                    f"Interview the designated governance owner to confirm review execution and escalation "
                    f"handling for metric {metric_name}."
                ),
                "status": "derived_default",
                "text_provenance": "derived_from_source",
                "establishes_control_effectiveness": False,
            },
        ]
    return [
        {
            "method": "test",
            "guidance": (
                f"Test the computed {param_type} metric ({metric_name}) against the organization's bound "
                f"threshold value using source records or telemetry."
            ),
            "status": "derived_default",
            "text_provenance": "derived_from_source",
            "establishes_control_effectiveness": False,
        },
        {
            "method": "examine",
            "guidance": (
                f"Examine underlying records, configuration baselines, or telemetry artifacts supporting "
                f"the {metric_name} calculation."
            ),
            "status": "derived_default",
            "text_provenance": "derived_from_source",
            "establishes_control_effectiveness": False,
        },
    ]


def build_evidence(ctrl, domain="common"):
    th = ctrl["threshold"]
    ev = th.get("evidence") or {}
    ev_status = rules.detect_evidence_status(ev)
    std = rules.evidence_standard_of(ctrl)
    if domain != "common" and ev_status == "tbd":
        art_type = "unspecified"
    else:
        art_type = rules.common_artifact_type(ev, ev_status)

    rec = {
        "artifact_type": art_type,
        "source": f"{rules.CONTROL_FILES[domain]} threshold.evidence",
        "retention": None,
        "retention_status": "unknown_not_sourced",
        "measurement_window": th["window"],
        "collection_cadence": None,
        "collection_cadence_note": (
            "Measurement window is taken from threshold.window; evidence collection cadence is not "
            "specified in the source dataset and need not equal the measurement window."
        ),
        "evidence_standard": std,
        "status": ev_status,
        "establishes_control_effectiveness": False,
    }
    if std == "ocsf":
        if "ocsf_class" not in ev:
            raise ValueError(f"MISSING_OCSF_CLASS: {ctrl.get('id')}")
        if "attribute" not in ev:
            raise ValueError(f"MISSING_OCSF_ATTRIBUTE: {ctrl.get('id')}")
        if "ocsf_version" not in ev:
            raise ValueError(f"MISSING_OCSF_VERSION: {ctrl.get('id')}")
        rec["ocsf_class"] = ev["ocsf_class"]
        rec["ocsf_attribute"] = ev["attribute"]
        rec["ocsf_version"] = ev["ocsf_version"]
    elif std == "fhir":
        if "fhir_resource" not in ev or "attribute" not in ev or "fhir_version" not in ev:
            raise ValueError(f"MISSING_FHIR_FIELD: {ctrl.get('id')}")
        rec["fhir_resource"] = ev["fhir_resource"]
        rec["fhir_attribute"] = ev["attribute"]
        rec["fhir_version"] = ev["fhir_version"]
    elif std == "disclosure_tier":
        tier = th.get("disclosure_tier") or ev.get("disclosure_tier")
        if not tier:
            raise ValueError(f"MISSING_DISCLOSURE_TIER: {ctrl.get('id')}")
        rec["disclosure_tier"] = tier
        rec["source"] = f"{rules.CONTROL_FILES[domain]} threshold.disclosure_tier"
    if ev.get("supplemental"):
        rec["supplemental_note"] = ev["supplemental"]
    return [rec]


def attach_driver_state(driver, reg_id, citation, control_id, state_as_of, extra_gaps=None, domain="common"):
    state_fields, gaps = rules.lookup_register_state(
        reg_id, citation, control_id, state_as_of, root=ROOT
    )
    extra = list(extra_gaps or [])
    extra.extend(gaps)
    driver.update(rules.driver_provenance_fields(state_fields, extra, citation, domain))
    return driver


def source_files_for_standard(domains, phase):
    if phase == 1:
        return list(SOURCE_FILES_STANDARD)
    files = []
    for domain in domains:
        rel = rules.CONTROL_FILES[domain]
        if rel not in files:
            files.append(rel)
    for extra in (
        "data/sector-model-map.json",
        "data/layers.json",
        "data/personas.json",
        "data/regulations.json",
    ):
        if extra not in files:
            files.append(extra)
    return files


def catalog_title(domains, phase):
    if phase == 1:
        return "Artificial Intelligence Shared Responsibility Framework Phase 1 Common Controls Technical Standard"
    if domains == ["common"]:
        return "Artificial Intelligence Shared Responsibility Framework Wave C Common Controls Technical Standard"
    if len(domains) == 1:
        label = rules.DOMAIN_LABELS[domains[0]]
        return (
            "Artificial Intelligence Shared Responsibility Framework Wave C "
            f"{label} Controls Technical Standard"
        )
    return "Artificial Intelligence Shared Responsibility Framework Wave C Combined Technical Standard"


def catalog_document_id(domains, phase):
    if phase == 1:
        return "srf-phase1-common-controls-standard"
    if len(domains) == 1:
        return f"srf-wave-c-{domains[0]}-controls-standard"
    return "srf-wave-c-all-controls-standard"


def join_english(parts):
    if not parts:
        return ""
    if len(parts) == 1:
        return parts[0]
    if len(parts) == 2:
        return f"{parts[0]} and {parts[1]}"
    return ", ".join(parts[:-1]) + ", and " + parts[-1]


def catalog_scope(domains, phase, counts):
    if phase == 1:
        return (
            "Applies to artificial intelligence (AI) systems across the Phase 1 common control set "
            "(41 controls). Sector controls (286 controls) remain in Phase 2."
        )
    parts = [
        f"{rules.DOMAIN_LABELS[d].lower()} ({counts[d]} controls)"
        for d in domains
    ]
    total = sum(counts[d] for d in domains)
    sector = total - (counts.get("common", 0) if "common" in domains else 0)
    extra = ""
    if set(domains) == set(WAVE_C_DOMAINS):
        extra = (
            f" Combined total {total} controls, of which {sector} are sector controls."
        )
    return (
        "Applies to artificial intelligence (AI) systems across the Wave C control set: "
        f"{join_english(parts)}.{extra}"
    )


def tapestry_publication_state(doc_id):
    rec = rules.tap_record_name(doc_id) if doc_id else None
    if rec in rules.TAP_PROPOSED:
        return (
            {
                "lifecycle_state": "pending_effective_date",
                "effective_date": None,
                "effective_date_status": "none_proposed",
                "instrument_publication_status": "proposed",
                "state_label": "Status: Proposed",
            },
            ["cites_proposed_document"],
        )
    return (
        {
            "lifecycle_state": "active",
            "effective_date": None,
            "effective_date_status": "stated",
            "instrument_publication_status": "final",
            "state_label": "Tapestry governance document treated as current",
        },
        [],
    )


def build_governance_drivers(mk, val, cid, domain, extra_locator, tapestry_docs):
    kind, registry = rules.GOVERNANCE_KEYS[mk]
    entries = []
    if mk == "tap_adr":
        parts = rules.split_tap_adr(val)
        if not parts:
            parts = [(None, val)]
        for doc_id, citation in parts:
            entries.append((doc_id, citation, "published_source"))
    elif mk == "layers_split":
        layer_id = rules.LAYERS_SPLIT_CONTROLS.get(cid)
        if layer_id is None:
            match = re.search(r"\b(L[1-5])\b", str(val))
            layer_id = match.group(1) if match else None
        entries.append((layer_id, val, "site_defined"))
        registry = "data/layers.json"
    else:
        doc_id = rules.GOVERNANCE_ENTRY_IDS.get(mk)
        entries.append((doc_id, val, "published_source"))
    drivers = []
    for doc_id, citation, ident_prov in entries:
        if registry == "data/tapestry-controls.json" and mk in ("tap_adr",):
            state_fields, gaps = tapestry_publication_state(doc_id)
        elif registry == "data/tapestry-controls.json" and mk in (
            "anti_capture_principle",
            "work_group_charter",
        ):
            state_fields, gaps = tapestry_publication_state(None)
        else:
            state_fields, gaps = (
                {
                    "lifecycle_state": "active",
                    "effective_date": None,
                    "effective_date_status": "stated",
                    "instrument_publication_status": "final",
                    "state_label": "Site layer reference in data/layers.json",
                },
                [],
            )
        extra = list(extra_locator) + list(gaps)
        driver = {
            "kind": kind,
            "registry": registry,
            "citation": citation,
            "resolution": "resolved" if doc_id else "unresolved",
            "instrument_classification": "governance_instrument",
            "resolution_scope": "instrument_identity_only" if doc_id else "unresolved",
        }
        if doc_id:
            driver["id"] = doc_id
            if registry == "data/tapestry-controls.json" and doc_id not in tapestry_docs:
                driver["resolution"] = "unresolved"
                driver["resolution_scope"] = "unresolved"
        driver.update(rules.driver_provenance_fields(state_fields, extra, citation, domain))
        driver["instrument_identity_provenance"] = ident_prov
        drivers.append(driver)
    return drivers


def resolve_accountable(ctrl, domain, personas_by_id):
    raw = ctrl["accountable_persona"]
    role, alias = rules.resolve_persona(raw, personas_by_id)
    if domain == "tapestry":
        return role, alias, {"Federated-Consortium": role}, "derived_single_model"
    raw_abm = dict(ctrl.get("accountable_by_model") or {})
    abm = {}
    for model, persona in raw_abm.items():
        resolved, _alias = rules.resolve_persona(persona, personas_by_id)
        abm[model] = resolved
    return role, alias, abm, "source_field"


def build_requirement(ctrl, domain, blobs, mk_to_reg, state_as_of, sector_map, personas_by_id, tapestry_docs, id_to_reg):
    cid = ctrl["id"]
    unmapped = rules.unmapped_source_fields(ctrl, domain)
    if unmapped:
        raise ValueError(f"UNMAPPED_SOURCE_FIELD: {cid} {unmapped}")
    src_file = rules.CONTROL_FILES[domain]
    slug = rules.requirement_id_for(domain, cid)
    th = ctrl["threshold"]
    p_info = classify_param(ctrl, domain=domain)
    stage_field = rules.STAGE_FIELDS[domain]
    lifecycle_stage = ctrl[stage_field]

    param_id = rules.slot_id_for(domain, cid, "param")
    win_id = rules.slot_id_for(domain, cid, "window")

    param_slot = {
        "id": param_id,
        "label": f"Threshold parameter for {th['metric']}",
        "type": p_info["type"],
        "value_status": p_info["value_status"],
        "raw_source_value": p_info["raw_source_value"],
        "constraints": p_info["constraints"],
        "required": True,
        "source": {
            "file": src_file,
            "record_id": cid,
            "field": "threshold.param",
            "blob": blobs[src_file],
        },
    }
    if p_info["unit"]:
        param_slot["unit"] = p_info["unit"]
    if p_info.get("source_param_type"):
        param_slot["source_param_type"] = p_info["source_param_type"]
    if p_info["value_status"] == "fixed":
        if p_info["default_value"] is None:
            raise ValueError(f"NULL_NUMERIC_DEFAULT: {cid}")
        param_slot["default_value"] = p_info["default_value"]

    w_type, w_kind, w_status = classify_window(th["window"])
    win_slot = {
        "id": win_id,
        "label": f"Measurement window or schedule for {th['metric']}",
        "type": w_type,
        "schedule_kind": w_kind,
        "value_status": w_status,
        "raw_source_value": str(th["window"]),
        "required": True,
        "source": {
            "file": src_file,
            "record_id": cid,
            "field": "threshold.window",
            "blob": blobs[src_file],
        },
    }
    if w_status == "fixed":
        win_slot["default_value"] = str(th["window"])

    op = th["operator"]
    if p_info["type"] == "boolean":
        derived_stmt = (
            f"The organization shall verify that {th['metric']} evaluates to {{{{{param_id}}}}} "
            f"on the {{{{{win_id}}}}} schedule."
        )
    else:
        derived_stmt = (
            f"The organization shall maintain {th['metric']} {op} {{{{{param_id}}}}} "
            f"within the {{{{{win_id}}}}} measurement window or schedule."
        )

    parent_drivers = []
    pending_mappings = []
    extra_gaps = []
    for mk in sorted(ctrl.get("mappings", {}).keys()):
        val = ctrl["mappings"][mk]
        kind_ph = rules.is_placeholder_mapping(val)
        if kind_ph == "empty":
            continue
        if kind_ph in ("tbd_prefix", "unmatched"):
            reg = rules.register_for_mapping(domain, cid, mk, mk_to_reg, id_to_reg)
            reg_id = reg["id"] if reg else None
            if kind_ph == "unmatched":
                state_fields = {
                    "lifecycle_state": "pending_effective_date",
                    "effective_date": None,
                    "effective_date_status": "unconfirmed",
                    "instrument_publication_status": "final" if reg_id else "unspecified",
                    "state_label": "Mapping pending; citation unmatched, no obligation id assigned",
                }
                state_gaps = ["mapping_pending"]
            elif reg_id:
                state_fields, state_gaps = rules.lookup_register_state(
                    reg_id, val, cid, state_as_of, root=ROOT
                )
            else:
                state_fields = {
                    "lifecycle_state": "pending_effective_date",
                    "effective_date": None,
                    "effective_date_status": "unconfirmed",
                    "instrument_publication_status": "unspecified",
                    "state_label": "Mapping pending; no register identity resolved",
                }
                state_gaps = []
            rec = rules.build_pending_mapping(mk, reg_id, val, state_fields, domain)
            if state_gaps:
                rec["gaps"] = state_gaps
            pending_mappings.append(rec)
            extra_gaps.append("mapping_pending")
            continue
        extra_locator = []
        if rules.locator_has_internal_tbd(val):
            extra_locator.append("locator_unverified")
        if mk in rules.GOVERNANCE_KEYS:
            parent_drivers.extend(
                build_governance_drivers(
                    mk, val, cid, domain, extra_locator, tapestry_docs
                )
            )
            continue
        reg = rules.register_for_mapping(domain, cid, mk, mk_to_reg, id_to_reg)
        if reg:
            sk = reg["source_kind"]
            kind = "regulation" if sk == "binding" else "framework"
            citations = [val]
            if (
                domain == "healthcare"
                and reg["id"] == "onc-hti-1"
                and cid in rules.HTI5_D1_CITATIONS
                and rules.parse_date(state_as_of) >= rules.parse_date(rules.HTI5_REMOVAL_DATE)
            ):
                citations = [rules.HTI5_D1_CITATIONS[cid]]
            if reg["id"] == "eu-ai-act":
                citations = rules.split_semicolon_outside_parens(val)
            for citation in citations:
                driver = {
                    "kind": kind,
                    "id": reg["id"],
                    "registry": "data/regulations.json",
                    "citation": citation,
                    "resolution": "resolved",
                    "instrument_classification": SOURCE_KIND_MAP[sk],
                    "resolution_scope": "instrument_identity_only",
                }
                attach_driver_state(
                    driver, reg["id"], citation, cid, state_as_of, list(extra_locator), domain=domain
                )
                if driver.get("instrument_last_verified") is None and reg.get("last_verified"):
                    driver["instrument_last_verified"] = reg.get("last_verified")
                parent_drivers.append(driver)
        else:
            parent_drivers.append({
                "kind": "other",
                "registry": "none",
                "citation": f"{mk}: {val}",
                "resolution": "unresolved",
                "instrument_classification": "unresolved",
                "resolution_scope": "unresolved",
                **rules.driver_provenance_fields(
                    {
                        "lifecycle_state": "active",
                        "effective_date": None,
                        "effective_date_status": "stated",
                        "instrument_publication_status": "unspecified",
                        "state_label": "Unregistered mapping key",
                    },
                    extra_locator,
                    val,
                    domain,
                ),
            })

    ctrl_status, status_prov = rules.status_for_control(ctrl, domain)
    evidence_recs = build_evidence(ctrl, domain=domain)
    ev_status = evidence_recs[0]["status"]
    req_gaps = rules.gaps_for_requirement(
        ev_status, bool(pending_mappings), extra_gaps, ctrl["description"]
    )
    for drv in parent_drivers:
        for g in drv.get("gaps") or []:
            if g not in req_gaps:
                req_gaps.append(g)

    raw_oms = list(ctrl["operating_models"])
    mapped_oms = rules.map_sector_operating_models(raw_oms, sector_map, domain)
    sector_oms = [name for name in raw_oms if name not in rules.ALLOWED_OPERATING_MODELS]
    meta = rules.sector_metadata_from(ctrl, domain)
    role, alias, abm, abm_prov = resolve_accountable(ctrl, domain, personas_by_id)
    req = {
        "id": slug,
        "control_id": cid,
        "canonical_control_id": rules.canonical_control_id(domain, cid),
        "domain": domain,
        "title": ctrl["title"],
        "statement": derived_stmt,
        "statement_provenance": "derived_threshold_summary",
        "covers_full_control_duties": False,
        "omitted_duties_note": (
            "Derived threshold summary covers the quantitative or binary metric only. "
            "Refer to source_statement for complete control duties, including any event-triggered "
            "reviews, escalation paths, or qualitative obligations."
        ),
        "source_statement": ctrl["description"],
        "text_origin": "site_authored",
        "component": ctrl["component"],
        "lifecycle_stage": lifecycle_stage,
        "source_stage_field": stage_field,
        "operating_models": mapped_oms,
        "parameters": [param_slot, win_slot],
        "objective": {
            "metric": th["metric"],
            "description": th["description"],
            "breach_action": th["breach_action"],
        },
        "required_evidence": evidence_recs,
        "verification_method": build_verification_methods(p_info["type"], th["metric"]),
        "parent_policy_statement_ids": [],
        "crosswalk_status": "unreviewed",
        "parent_driver": parent_drivers,
        "layers": [ctrl["layer"]],
        "accountable_role": role,
        "accountable_by_model": abm,
        "accountable_by_model_provenance": abm_prov,
        "status": ctrl_status,
        "status_provenance": status_prov,
        "provenance": "site_synthesized",
        "lifecycle_state": rules.lifecycle_for_requirement(ctrl),
        "verification": rules.verification_unverified(),
        "watchlist": rules.watchlist_for("requirement", domain),
        "gaps": req_gaps,
        "source": {
            "file": src_file,
            "record_id": cid,
            "field": "controls[]",
            "blob": blobs[src_file],
        },
    }
    if alias:
        req["source_persona_alias"] = alias
    if sector_oms:
        req["sector_operating_models"] = sector_oms
    if pending_mappings:
        req["pending_mappings"] = pending_mappings
    if meta:
        req["sector_metadata"] = meta
    return req


def catalog_dataset_version(phase):
    if phase == 1:
        return rules.DATASET_VERSION_WAVE_A
    return rules.DATASET_VERSION_WAVE_C


def build_standards(domains=None, phase=1):
    if domains is None:
        domains = ["common"]
    domains = list(domains)
    if phase == 1:
        domains = ["common"]
    dataset_version = catalog_dataset_version(phase)
    source_files = source_files_for_standard(domains, phase)
    blobs = {f: git_blob_sha(f) for f in source_files}
    regs_data = read_json("data/regulations.json")
    mk_to_reg = {r["mapping_key"]: r for r in regs_data["items"] if r.get("mapping_key")}
    id_to_reg = {r["id"]: r for r in regs_data["items"]}
    state_doc, _by_id = rules.load_source_states(root=ROOT)
    state_as_of = state_doc["state_as_of"]
    map_doc = read_json("data/sector-model-map.json")
    sector_map = {m["sector_model"]: m for m in map_doc.get("mappings", [])}
    personas_doc = read_json("data/personas.json")
    personas_by_id = rules.persona_lookup(personas_doc)
    tapestry_docs = (read_json("data/tapestry-controls.json").get("source_documents") or {})

    requirements = []
    counts = {}
    for domain in domains:
        ctrl_data = read_json(rules.CONTROL_FILES[domain])
        counts[domain] = len(ctrl_data["controls"])
        if rules.CONTROL_FILES[domain] not in blobs:
            blobs[rules.CONTROL_FILES[domain]] = git_blob_sha(rules.CONTROL_FILES[domain])
        for ctrl in ctrl_data["controls"]:
            requirements.append(
                build_requirement(
                    ctrl,
                    domain,
                    blobs,
                    mk_to_reg,
                    state_as_of,
                    sector_map,
                    personas_by_id,
                    tapestry_docs,
                    id_to_reg,
                )
            )

    section_3 = {"requirements": requirements}
    digest = rules.content_digest_of(section_3)
    changelog_note = (
        "Wave A common-control catalog generated from pinned sources."
        if phase == 1
        else "Wave C catalog generated from pinned sources."
    )
    doc = {
        "schema_version": SCHEMA_VERSION,
        "document_type": "standard",
        "document_id": catalog_document_id(domains, phase),
        "title": catalog_title(domains, phase),
        "export_kind": "public_canonical",
        "dataset_version": dataset_version,
        "state_as_of": state_as_of,
        "content_digest": digest,
        "changelog": [
            {
                "version": dataset_version,
                "content_digest": digest,
                "note": changelog_note,
            }
        ],
        "generation_scope": {
            "phase": phase,
            "control_sets": list(domains),
        },
        "generated_from": [
            {"file": f, "blob": blobs[f]} for f in source_files
        ],
        "canonical": {
            "wrapper_defaults": {
                "purpose": "Specify measurable technical and operational requirements implementing organizational artificial intelligence (AI) policies.",
                "scope": catalog_scope(domains, phase, counts),
                "enforcement_exceptions": "Threshold breaches trigger the stated breach_action or the organization's local override. Exceptions require documented approval.",
            },
            "section_3": section_3,
        },
    }
    return doc


def build_worked_examples(pol_doc, std_doc):
    pol_by_id = {s["id"]: s for s in pol_doc["canonical"]["section_3"]["statements"]}
    ex_pol_stmts = [pol_by_id["pol5-hipaa"], pol_by_id["pol6-fcra"], pol_by_id["pol9-iso42001"]]

    pol_section = {"statements": ex_pol_stmts}
    pol_digest = rules.content_digest_of(pol_section)
    pol_example = {
        "schema_version": SCHEMA_VERSION,
        "document_type": "policy",
        "document_id": "example-ai-acceptable-use-and-compliance-policy",
        "title": "Example: Artificial Intelligence Acceptable Use and Compliance Policy (Illustrative Combined Draft)",
        "export_kind": "illustrative_combined_example",
        "dataset_version": rules.DATASET_VERSION_WAVE_A,
        "state_as_of": pol_doc.get("state_as_of"),
        "content_digest": pol_digest,
        "generated_from": pol_doc["generated_from"],
        "canonical": {
            "wrapper_defaults": pol_doc["canonical"]["wrapper_defaults"],
            "section_3": pol_section,
        },
        "customer_local": {
            "document_status": "draft",
            "organization": {
                "name": "Example Organization (Illustrative)",
                "identifier": "org-example-001",
            },
            "document_owner": "Chief Information Security Officer (CISO)",
            "approval_authority": "Artificial Intelligence Governance Committee",
            "effective_date": "2027-01-15",
            "review_date": "2028-01-15",
            "classification": "Internal",
            "purpose": "Define binding internal rules for artificial intelligence (AI) compliance and governance across Example Organization.",
            "scope": {
                "statement": "Applies to all production and pilot artificial intelligence (AI) systems operated by Example Organization.",
                "applies_to": ["Employees", "Contractors", "Third-party artificial intelligence vendors"],
                "exclusions": ["Isolated personal research sandboxes with synthetic data only"],
                "layers": ["L1", "L2"],
                "operating_models": ["AI-SaaS", "AI-PaaS"],
                "domains": ["common"],
            },
            "enforcement_exceptions": {
                "enforcement": "Policy violations follow the corporate disciplinary and vendor management process.",
                "exception_process": "Written exception request with compensating controls and fixed expiration date.",
                "exception_authority": "Chief Information Security Officer (CISO)",
            },
            "revision_history": [
                {
                    "version": SCHEMA_VERSION,
                    "date": "2026-12-21",
                    "author": "Artificial Intelligence Governance Lead",
                    "approved_by": "Pending review",
                    "description": "Illustrative schema 0.5.0 policy draft with six operating models.",
                }
            ],
            "role_bindings": [
                {"persona_id": "ai-system-governance", "organization_role": "Artificial Intelligence Governance Committee"},
                {"persona_id": "data-provider", "organization_role": "Enterprise Data Governance Office"},
            ],
            "accountability_confirmations": [
                {
                    "statement_id": "pol6-fcra",
                    "decision": "confirmed",
                    "confirmed_by": "Chief Compliance Officer",
                    "confirmed_date": "2026-12-21",
                    "reviewed_suggestion_revision": pol_by_id["pol6-fcra"]["accountable_role_suggestion"]["suggestion_revision"],
                    "note": "Confirmed suggested governance persona for credit decisioning policy review.",
                },
                {
                    "statement_id": "pol9-iso42001",
                    "decision": "confirmed",
                    "confirmed_by": "Chief Information Security Officer",
                    "confirmed_date": "2026-12-21",
                    "reviewed_suggestion_revision": pol_by_id["pol9-iso42001"]["accountable_role_suggestion"]["suggestion_revision"],
                    "note": "Confirmed suggested governance persona pending normative verb review.",
                },
            ],
        },
    }

    req_by_cid = {r["control_id"]: r for r in std_doc["canonical"]["section_3"]["requirements"]}
    ex_std_reqs = [req_by_cid["SRF-COM-L1-001"], req_by_cid["SRF-COM-L1-003"], req_by_cid["SRF-COM-L2-004"]]

    std_section = {"requirements": ex_std_reqs}
    std_digest = rules.content_digest_of(std_section)
    std_example = {
        "schema_version": SCHEMA_VERSION,
        "document_type": "standard",
        "document_id": "example-phase1-common-controls-standard",
        "title": "Example: Phase 1 Common Controls Technical Standard (Illustrative Combined Draft)",
        "export_kind": "illustrative_combined_example",
        "dataset_version": rules.DATASET_VERSION_WAVE_A,
        "state_as_of": std_doc.get("state_as_of"),
        "content_digest": std_digest,
        "generation_scope": {"phase": 1, "control_sets": ["common"]},
        "generated_from": std_doc["generated_from"],
        "canonical": {
            "wrapper_defaults": std_doc["canonical"]["wrapper_defaults"],
            "section_3": std_section,
        },
        "customer_local": {
            "document_status": "ready_for_use",
            "required_tiers": ["tier-1", "tier-2", "tier-3"],
            "organization": {
                "name": "Example Organization (Illustrative)",
                "identifier": "org-example-001",
            },
            "document_owner": "Chief Information Security Officer (CISO)",
            "approval_authority": "Artificial Intelligence Governance Committee",
            "effective_date": "2027-01-15",
            "review_date": "2028-01-15",
            "classification": "Internal",
            "revision_history": [
                {
                    "version": SCHEMA_VERSION,
                    "date": "2026-12-21",
                    "author": "Security Architecture Lead",
                    "approved_by": "Artificial Intelligence Governance Committee",
                    "description": "Illustrative schema 0.5.0 standard draft with six operating models, binding tier-defined parameters for three Phase 1 common controls.",
                }
            ],
            "parameter_bindings": [
                {
                    "parameter_id": "srf-com-l1-001-param",
                    "tier_values": {"tier-1": 100, "tier-2": 98, "tier-3": 95},
                    "rationale": "Tier-defined acceptable use policy acknowledgment percentage thresholds under G1.",
                    "approved_by": "Artificial Intelligence Governance Committee",
                },
                {
                    "parameter_id": "srf-com-l1-001-window",
                    "value": "annual-review",
                    "rationale": "Retains canonical annual-review schedule.",
                    "approved_by": "Artificial Intelligence Governance Committee",
                },
                {
                    "parameter_id": "srf-com-l1-003-param",
                    "value": True,
                    "rationale": "Confirms fixed boolean requirement that a current versioned acceptable use policy exists.",
                    "approved_by": "Artificial Intelligence Governance Committee",
                },
                {
                    "parameter_id": "srf-com-l1-003-window",
                    "value": "annual-review",
                    "rationale": "Retains canonical annual-review schedule.",
                    "approved_by": "Artificial Intelligence Governance Committee",
                },
                {
                    "parameter_id": "srf-com-l2-004-param",
                    "tier_values": {"tier-1": 0.1, "tier-2": 0.2, "tier-3": 0.25},
                    "rationale": "Tier-defined Population Stability Index (PSI) drift upper bounds.",
                    "approved_by": "Model Risk Committee",
                },
                {
                    "parameter_id": "srf-com-l2-004-window",
                    "tier_values": {"tier-1": "7d", "tier-2": "30d", "tier-3": "90d"},
                    "rationale": "Tier-defined drift monitoring elapsed duration windows.",
                    "approved_by": "Model Risk Committee",
                },
            ],
        },
    }
    return pol_example, std_example


def render_policies_md(pol_doc):
    lines = [
        f"# {pol_doc['title']}",
        "",
        f"- Schema version: {BT}{pol_doc['schema_version']}{BT}",
        f"- Export kind: {BT}{pol_doc['export_kind']}{BT}",
        f"- Statement count: {BT}{len(pol_doc['canonical']['section_3']['statements'])}{BT}",
        "",
        "## Section 1. Purpose",
        pol_doc["canonical"]["wrapper_defaults"]["purpose"],
        "",
        "## Section 2. Scope",
        pol_doc["canonical"]["wrapper_defaults"]["scope"],
        "",
        "## Section 3. Policy Statements",
        "",
    ]
    for s in pol_doc["canonical"]["section_3"]["statements"]:
        stmt_display = s["statement"].replace("\u2013", "-").replace("\u2014", "-")
        lines.append(f"### {s['id']}: {s['title']}")
        lines.append(f"- Obligation verb: {BT}{s['obligation_verb']}{BT} ({BT}{s['obligation_verb_status']}{BT})")
        lines.append(f"- Automated interpretation allowed: {BT}{s['automated_interpretation_allowed']}{BT}")
        lines.append(f"- Publication status: {BT}{s['publication_status']}{BT}")
        lines.append(f"- Suggested accountable role (non-binding): {BT}{s['accountable_role']}{BT} ({BT}{s['accountable_role_status']}{BT})")
        lines.append(f"- Layers: {BT}{', '.join(s['scope'].get('layers', []))}{BT}")
        lines.append(f"- Source driver text (verbatim): {BT}{s['source_driver_text']}{BT}")
        drivers_str = "; ".join(
            f"{d.get('id', 'UNRESOLVED')} [{d['resolution']}, {d['instrument_classification']}, {d['resolution_scope']}]"
            for d in s["parent_driver"]
        )
        lines.append(f"- Parent drivers: {drivers_str}")
        if s["publication_status"] == "withheld_source_correction_required":
            lines.append(f"- WITHHELD NOTICE: {s['source_correction_note']}")
        lines.append(f"- Statement ({s['statement_provenance']}): {stmt_display}")
        if "clauses" in s:
            lines.append("- Clauses:")
            for cl in s["clauses"]:
                lines.append(f"  - Clause {cl['clause_index']} ({BT}{cl['verb']}{BT}, {BT}{cl['polarity']}{BT}): {cl['text']}")
        lines.append("")
    lines.extend([
        "## Section 4. Enforcement and Exceptions",
        pol_doc["canonical"]["wrapper_defaults"]["enforcement_exceptions"],
        "",
        "## Section 5. Revision History",
        f"Maintained in organization-local overlays ({BT}customer_local.revision_history{BT}).",
        "",
    ])
    return "\n".join(lines)


def render_standards_md(std_doc):
    lines = [
        f"# {std_doc['title']}",
        "",
        f"- Schema version: {BT}{std_doc['schema_version']}{BT}",
        f"- Export kind: {BT}{std_doc['export_kind']}{BT}",
        f"- Generation scope: Phase {BT}{std_doc['generation_scope']['phase']}{BT}, control sets {BT}{std_doc['generation_scope']['control_sets']}{BT}"
        + (
            " (286 sector controls remain in Phase 2)"
            if std_doc["generation_scope"]["phase"] == 1
            else ""
        ),
        f"- Requirement count: {BT}{len(std_doc['canonical']['section_3']['requirements'])}{BT}",
        "",
        "## Section 1. Purpose",
        std_doc["canonical"]["wrapper_defaults"]["purpose"],
        "",
        "## Section 2. Scope",
        std_doc["canonical"]["wrapper_defaults"]["scope"],
        "",
        "## Section 3. Technical Standard Requirements",
        "",
    ]
    for r in std_doc["canonical"]["section_3"]["requirements"]:
        rendered_stmt = r["statement"]
        for p in r["parameters"]:
            tok = "{{" + p["id"] + "}}"
            if p["value_status"] == "fixed":
                rep = f"{p['default_value']} (fixed {p['type']})"
            else:
                rep = f"[{p['id']}: {p['value_status']} {p['type']}]"
            rendered_stmt = rendered_stmt.replace(tok, rep)
        lines.append(f"### {r['control_id']}: {r['title']}")
        lines.append(f"- Canonical control identifier: {BT}{r['canonical_control_id']}{BT} | Status: {BT}{r['status']}{BT}")
        lines.append(f"- Layer: {BT}{', '.join(r['layers'])}{BT} | Accountable role: {BT}{r['accountable_role']}{BT}")
        lines.append(f"- Statement provenance: {BT}{r['statement_provenance']}{BT} | Covers full control duties: {BT}{r['covers_full_control_duties']}{BT}")
        lines.append(f"- Rendered requirement summary: {rendered_stmt}")
        lines.append(f"- Omitted duties notice: {r['omitted_duties_note']}")
        ev = r["required_evidence"][0]
        lines.append(
            f"- Evidence: status={BT}{ev['status']}{BT}, retention={BT}{ev['retention']}{BT} ({BT}{ev['retention_status']}{BT}), "
            f"measurement_window={BT}{ev['measurement_window']}{BT}, collection_cadence={BT}{ev['collection_cadence']}{BT}, "
            f"establishes_control_effectiveness={BT}{ev['establishes_control_effectiveness']}{BT}"
        )
        vm = ", ".join(
            f"{v['method']} ({v['status']}, effectiveness={v['establishes_control_effectiveness']})"
            for v in r["verification_method"]
        )
        lines.append(f"- Verification methods: {vm}")
        lines.append(f"- Parent drivers count: {BT}{len(r['parent_driver'])}{BT} (instrument identity only)")
        for d in r["parent_driver"]:
            label = d.get("state_label") or d.get("lifecycle_state") or "unlabeled"
            lines.append(f"- Citation state: {BT}{d.get('citation')}{BT} -> {BT}{label}{BT}")
        if r.get("pending_mappings"):
            for pm in r["pending_mappings"]:
                lines.append(
                    f"- mapping pending: {BT}{pm['mapping_key']}{BT} {BT}{pm['source_text']}{BT}"
                )
        if r.get("gaps"):
            lines.append(f"- Gaps: {BT}{', '.join(r['gaps'])}{BT}")
        lines.append("")
    lines.extend([
        "## Section 4. Enforcement and Exceptions",
        std_doc["canonical"]["wrapper_defaults"]["enforcement_exceptions"],
        "",
        "## Section 5. Revision History",
        f"Maintained in organization-local overlays ({BT}customer_local.revision_history{BT}).",
        "",
    ])
    return "\n".join(lines)


OUTPUT_FILES = (
    "policies.generated.json",
    "standards.generated.json",
    "policies.rendered.md",
    "standards.rendered.md",
    "policy.example.json",
    "standard.example.json",
)

CATALOG_JSON_NAMES = (
    "standards.all.generated.json",
    *(f"standards.{d}.generated.json" for d in WAVE_C_DOMAINS),
)
CATALOG_MD_NAMES = (
    "standards.all.rendered.md",
    *(f"standards.{d}.rendered.md" for d in WAVE_C_DOMAINS),
)
CATALOG_PROSE_NAMES = ("README.md", "CHANGELOG.md", "manifest.json")
FORBIDDEN_CATALOG_NAMES = ()


def json_text(obj):
    return json.dumps(obj, indent=2, ensure_ascii=True) + "\n"


def sha256_text(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def render_dataset_readme():
    delayed = rules.hti5_delayed_record()
    if not delayed or not delayed.get("static_fallback"):
        raise ValueError("onc-hti-1 delayed HTI-5 static_fallback is missing")
    fallback = delayed["static_fallback"]
    return """# Standards dataset (Wave C)

This directory holds the public canonical technical standard catalogs for the
Artificial Intelligence (AI) Shared Responsibility Framework.

## Scope

Wave C covers eight domains: common (41 controls), finance (41 controls),
insurance (40 controls), public sector (40 controls), defense (53 controls),
manufacturing (45 controls), healthcare (41 controls), and Tapestry
(26 controls). Combined total: 327 controls, of which 286 are sector controls.

Each requirement names the component that is owned and the layer where it sits.
Responsibility uses Risk, Obligation, Control, Accountable (ROCA).

## Health Data, Technology, and Interoperability (HTI-5) effective dates

The HTI-5 final rule, 91 FR 67916, is effective December 28, 2026, except
amendatory instructions 7, 10, and 12, which are effective January 1, 2027.
The delayed instructions remove 45 CFR 170.207(r) and (s); 170.299(c)(3),
(c)(4), and (p); and 170.315(a)(12), (c)(4), (e)(3), and (g)(1), (2), (7),
and (9). """ + fallback + """
The correction at 91 FR 81404 changes neither effective date.
Source: https://www.federalregister.gov/documents/2026/10/28/2026-21943

## Release status

`release_status` is `released`. JSON catalogs and the dataset manifest are
listed in `data/index.json` and `sitemap.xml`. `llms.txt` lists the manifest
and the combined catalog. No site HTML page is added in this card.

Provenance is `site_synthesized`. Control-to-source links are assembled from
site-authored control text and short citations. They are not customer-local
overlays and they are not claimed as independently verified.

## Checklist exception

Owner decision `t1301s4458` lets Waves A, B, and C proceed without review dates
and verification dates, and with unverified citations. Gaps stay visible. The
exception does not turn a gap into a pass and does not allow an invented date.

## Inter-wave promotion hold

Owner decision `t1290s4423`: once Wave A lands on `develop`, no promotion from
`develop` to `main` happens until Wave C completes. Wave C completes the
catalog required by that hold. Only Bill Stout merges to `develop` or promotes
to `main`.

## Dataset version

- `dataset_version`: `1.2.0`
- `schema_version`: `0.5.0`
- 175 evidence records with status To Be Determined (TBD) (17 common, 28 finance,
  19 insurance, 27 public sector, 53 defense, 31 manufacturing, 0 healthcare,
  0 Tapestry)
- 86 pending mappings (1 common unmatched locator, 40 public-sector National
  Institute of Standards and Technology (NIST) SP 800-53 Control Overlays for
  Super Intelligence Systems (COSIS) prefixes, and 45 manufacturing NIST Cyber
  AI Profile prefixes)

## Regeneration and validation

From the repository root, with the same Python interpreter used to run other
build scripts:

```
python3 build/generate_standards.py --mode release
python3 build/generate_standards.py --check
python3 build/validate_standards.py --mode release
python3 build/validate_standards.py --mode fixture
python3 build/test_standards.py
python3 build/check_standards_freshness.py --skip-network
```

`--check` regenerates in memory and fails if committed files differ. Outputs
hold no timestamps or commit hashes, so repeat runs are byte-identical.
"""


def render_dataset_changelog():
    return """# Changelog

## 1.2.0

- January 20, 2027: EU Machinery Regulation (EU) 2023/1230 is recorded as
  in application since January 20, 2027. Lifecycle is active.
  `instrument_last_verified` is 2027-01-20. The pending_effective_date
  label and the cites_pending_instrument gap are removed.

## 1.1.0

- December 29, 2026: Recorded date-driven labels for HTI-5 Instructions 7,
  10, and 12 (`calendar_timezone`, `in_effect_label`, and `static_fallback`).
  Visitor pages switch from scheduled to removed on January 1, 2027 using
  the America/Los_Angeles calendar date. Recorded EU Machinery Regulation
  (EU) 2023/1230 `instrument_last_verified` as 2026-12-29. The January 20,
  2027 lifecycle switch remains pending. Served manifest fields added in
  this version.

## 1.0.0

Wave C public canonical catalogs add the healthcare and Tapestry domains
and publish dataset version 1.0.0.

- 327 controls total (41 common, 41 finance, 40 insurance, 40 public sector,
  53 defense, 45 manufacturing, 41 healthcare, 26 Tapestry)
- 286 sector controls
- 175 To Be Determined (TBD) evidence records (17 common, 28 finance, 19 insurance,
  27 public sector, 53 defense, 31 manufacturing, 0 healthcare, 0 Tapestry)
- 86 pending mappings (1 common unmatched locator, 40 public-sector COSIS
  prefixes, 45 manufacturing NIST Cyber AI Profile prefixes)
- eight domains: common, finance, insurance, public-sector, defense,
  manufacturing, healthcare, tapestry
- `release_status`: `released` (transition from `partial_not_released`)
- `provenance`: `site_synthesized`
- `schema_version`: `0.5.0`
- JSON catalogs and the manifest are listed in `data/index.json` and
  `sitemap.xml`; `llms.txt` lists the manifest and the combined catalog
- Wave B security review notes M1 through M6: outbound address pinning and
  proxy disable, hermetic address-policy tests, per-source link errors,
  exact 12 manufacturing notes, threshold and mappings object-type check
  first, and structural freshness workflow lint
- Healthcare SRF-L1-DEV-004 and SRF-L2-DEV-001 cite the HIPAA Privacy Rule
  register entry with no registry_entry_mismatch gap
- Public-sector COSIS pending mappings record the December 11, 2026 NISTIR
  8605 and 8605A initial public drafts; comments close February 12, 2027
- December 28, 2026: Recorded the Health Data, Technology, and
  Interoperability (HTI-5) Instruction 11 effective date. Seven control
  mappings to removed 45 CFR 170.315(b)(11) paragraphs are superseded. Four
  mislocated mappings are deprecated with corrected citations. Delayed
  Instructions 7, 10, and 12 remain scheduled for January 1, 2027.

Checklist exception `t1301s4458` applies: proceed without review and
verification dates and with unverified citations across Waves A, B, and C.

Promotion hold `t1290s4423`: Wave C completes the catalog required before any
promotion from `develop` to `main`. Only Bill Stout merges and promotes.

## 0.2.0

Wave B public canonical catalogs add the defense and manufacturing domains.

- 260 controls total (41 common, 41 finance, 40 insurance, 40 public sector,
  53 defense, 45 manufacturing)
- 219 sector controls
- 175 To Be Determined (TBD) evidence records (17 common, 28 finance, 19 insurance,
  27 public sector, 53 defense, 31 manufacturing)
- 86 pending mappings (1 common unmatched locator, 40 public-sector COSIS
  prefixes, 45 manufacturing NIST Cyber AI Profile prefixes)
- `release_status`: `partial_not_released`
- `provenance`: `site_synthesized`
- `schema_version`: `0.5.0`

Checklist exception `t1301s4458` applies: proceed without review and
verification dates and with unverified citations across Waves A, B, and C.

Promotion hold `t1290s4423`: once Wave A lands on `develop`, no promotion from
`develop` to `main` happens until Wave C completes. The hold stays active
through Wave B.

## 0.1.0

Wave A public canonical catalogs for the common, finance, insurance, and
public-sector domains.

- 162 controls total (41 common, 41 finance, 40 insurance, 40 public sector)
- 121 sector controls
- 91 To Be Determined (TBD) evidence records (17 common, 28 finance, 19 insurance,
  27 public sector)
- 41 pending mappings
- `release_status`: `partial_not_released`
- `provenance`: `site_synthesized`
- `schema_version`: `0.5.0`

Checklist exception `t1301s4458` applies: proceed without review and
verification dates and with unverified citations across Waves A, B, and C.

Promotion hold `t1290s4423`: once Wave A lands on `develop`, no promotion from
`develop` to `main` happens until Wave C completes.
"""


def hti5_effective_dates_for_manifest(state_doc=None):
    if state_doc is None:
        state_doc, _by_id = rules.load_source_states(root=ROOT)
    for row in state_doc.get("rows") or []:
        if row.get("id") == "onc-hti-1":
            return row.get("hti5_effective_dates")
    return None


def build_manifest(file_entries, state_as_of, counts, hti5_effective_dates=None):
    declared = list(WAVE_C_DOMAINS)
    tbd_by_domain = {d: rules.TBD_EXPECTED_BY_DOMAIN[d] for d in declared}
    pending_by_domain = {d: rules.PENDING_EXPECTED_BY_DOMAIN[d] for d in declared}
    total = sum(counts[d] for d in declared)
    sector = total - counts["common"]
    manifest = {
        "dataset_version": rules.DATASET_VERSION_WAVE_C,
        "schema_version": SCHEMA_VERSION,
        "release_status": rules.RELEASE_STATUS_WAVE_C,
        "provenance": "site_synthesized",
        "declared_domains": declared,
        "state_as_of": state_as_of,
        "control_counts": {
            "total": total,
            "sector": sector,
            "by_domain": {d: counts[d] for d in declared},
        },
        "expected_tbd_count": rules.expected_tbd_count(declared),
        "expected_tbd_by_domain": tbd_by_domain,
        "expected_pending_mapping_count": rules.expected_pending_count(declared),
        "expected_pending_mapping_by_domain": pending_by_domain,
        "checklist_exception": {
            "decision": "t1301s4458",
            "note": (
                "Proceed without review and verification dates and with unverified "
                "citations across Waves A, B, and C. The exception does not turn a "
                "gap into a pass and does not allow an invented date."
            ),
        },
        "promotion_hold": {
            "decision": "t1290s4423",
            "note": (
                "Once Wave A lands on develop, no promotion from develop to main "
                "happens until Wave C completes."
            ),
        },
        "files": file_entries,
    }
    if hti5_effective_dates is not None:
        manifest["hti5_effective_dates"] = hti5_effective_dates
    return manifest


def generate_outputs():
    pol_doc = build_policies()
    std_doc = build_standards()
    pol_ex, std_ex = build_worked_examples(pol_doc, std_doc)
    return {
        "policies.generated.json": json_text(pol_doc),
        "standards.generated.json": json_text(std_doc),
        "policies.rendered.md": render_policies_md(pol_doc),
        "standards.rendered.md": render_standards_md(std_doc),
        "policy.example.json": json_text(pol_ex),
        "standard.example.json": json_text(std_ex),
    }


def generate_catalog_outputs():
    docs = {"all": build_standards(WAVE_C_DOMAINS, phase=2)}
    for domain in WAVE_C_DOMAINS:
        docs[domain] = build_standards([domain], phase=2)

    outputs = {
        "standards.all.generated.json": json_text(docs["all"]),
        "standards.all.rendered.md": render_standards_md(docs["all"]),
    }
    counts = {}
    for domain in WAVE_C_DOMAINS:
        reqs = docs[domain]["canonical"]["section_3"]["requirements"]
        counts[domain] = len(reqs)
        outputs[f"standards.{domain}.generated.json"] = json_text(docs[domain])
        outputs[f"standards.{domain}.rendered.md"] = render_standards_md(docs[domain])

    outputs["README.md"] = render_dataset_readme()
    outputs["CHANGELOG.md"] = render_dataset_changelog()

    file_entries = []
    for name in (
        "standards.all.generated.json",
        "standards.all.rendered.md",
        *[item for d in WAVE_C_DOMAINS for item in (
            f"standards.{d}.generated.json",
            f"standards.{d}.rendered.md",
        )],
        "README.md",
        "CHANGELOG.md",
    ):
        rec = None
        if name == "standards.all.generated.json" or name == "standards.all.rendered.md":
            rec = len(docs["all"]["canonical"]["section_3"]["requirements"])
        else:
            for domain in WAVE_C_DOMAINS:
                if name == f"standards.{domain}.generated.json" or name == f"standards.{domain}.rendered.md":
                    rec = counts[domain]
                    break
        entry = {
            "path": name,
            "sha256": sha256_text(outputs[name]),
        }
        if rec is not None:
            entry["record_count"] = rec
        file_entries.append(entry)

    manifest = build_manifest(
        file_entries,
        docs["all"]["state_as_of"],
        counts,
        hti5_effective_dates=hti5_effective_dates_for_manifest(),
    )
    outputs["manifest.json"] = json_text(manifest)
    return outputs


def write_outputs(outputs, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    for name, content in outputs.items():
        with open(os.path.join(out_dir, name), "w", encoding="utf-8", newline="\n") as handle:
            handle.write(content)


def check_outputs(outputs, out_dir, expected_names=None):
    diffs = []
    if expected_names is None:
        expected_names = OUTPUT_FILES
    for name, content in outputs.items():
        path = os.path.join(out_dir, name)
        if not os.path.exists(path):
            diffs.append(f"missing {name}")
            continue
        with open(path, encoding="utf-8") as handle:
            existing = handle.read()
        if existing != content:
            diffs.append(f"differs {name}")
    if os.path.isdir(out_dir):
        extra = sorted(
            fn for fn in os.listdir(out_dir)
            if fn in expected_names and fn not in outputs
        )
        diffs.extend(f"unexpected {fn}" for fn in extra)
        forbidden = sorted(
            fn for fn in os.listdir(out_dir) if fn in FORBIDDEN_CATALOG_NAMES
        )
        diffs.extend(f"forbidden {fn}" for fn in forbidden)
    return diffs


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Deterministic Policy and Standard generator (schema 0.5.0, Wave C)"
    )
    parser.add_argument(
        "--mode",
        choices=("release", "fixture"),
        default="release",
        help="release writes Wave C catalogs and Phase 1 fixtures; fixture is an alias for the same write",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Regenerate in memory and fail if committed fixtures or catalogs differ",
    )
    parser.add_argument(
        "--out-dir",
        default=FIXTURES,
        help="Directory for common outputs and worked examples",
    )
    parser.add_argument(
        "--catalog-dir",
        default=DATA_STANDARDS,
        help="Directory for Wave C catalogs under data/standards/",
    )
    args = parser.parse_args(argv)

    outputs = generate_outputs()
    catalogs = generate_catalog_outputs()
    catalog_names = tuple(catalogs.keys())
    if args.check:
        diffs = check_outputs(outputs, args.out_dir)
        diffs.extend(check_outputs(catalogs, args.catalog_dir, expected_names=catalog_names))
        if diffs:
            print("FAILED")
            for item in diffs:
                print(" -", item)
            return 1
        print("ok")
        return 0

    write_outputs(outputs, args.out_dir)
    write_outputs(catalogs, args.catalog_dir)
    pol_doc = json.loads(outputs["policies.generated.json"])
    std_doc = json.loads(outputs["standards.generated.json"])
    all_doc = json.loads(catalogs["standards.all.generated.json"])
    print(
        json.dumps(
            {
                "out_dir": args.out_dir,
                "catalog_dir": args.catalog_dir,
                "schema_version": SCHEMA_VERSION,
                "policies_generated": len(pol_doc["canonical"]["section_3"]["statements"]),
                "standards_generated": len(std_doc["canonical"]["section_3"]["requirements"]),
                "mode": args.mode,
                "wave_c_controls": len(all_doc["canonical"]["section_3"]["requirements"]),
                "examples_written": True,
                "catalogs_written": True,
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
