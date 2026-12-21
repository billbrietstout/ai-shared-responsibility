#!/usr/bin/env python3
"""Build the prepared version 1.1 gold export from the version 1.0 fixture.

Does not change expected.json. Run:

  python3 eval/claims-test/build_expected_v1_1.py
"""
from __future__ import annotations

import copy
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
GOLD = HERE / "gold" / "agent-identity-draft"
V10 = GOLD / "expected.json"
V11 = GOLD / "expected-v1.1.json"

CLAIM_BLOCK = """
## Claim verification

Writing support describes the draft. Accountability record names who owns the control. Neither establishes that the control works.

### Claim verification   /   CLM-01

"The Application Developer implements NIST SP 800-53 AC-2 (Account Management) so each agent identity is unique, recorded, and revocable before any tool call."

Writing support    Supported (existing parent score)
Accountability record    Complete for this claim. In the named operating model, the Application Developer is accountable for the AC-2 identity binding control.
Evidence reviewed    EVD-01, fixture draft section 2. No independent check of execution records.
Verification finding    Untested. The draft describes the rule. Whether a deployed runtime enforces it remains unknown.

#### Exceptions considered

Hypothetical exception    Could a delegated token arrive without the bound agent identity?
Effect    We have no record of this happening. The question remains open. Keep Untested until a check begins.

### Claim verification   /   CLM-02

"Tool platforms should log every call. Logs help investigators."

Writing support    Partial (existing parent score)
Accountability record    Incomplete for this claim. The linked ROCA row names no accountable party for the logging control.

#### CLM-02.1

Assertion    Tool platforms should log every call.
Qualifiers    every
Evidence reviewed    EVD-01
Verification finding    Untested. Logging is stated. No independent check of produced logs has begun.

#### CLM-02.2

Assertion    Logs help investigators.
Evidence reviewed    none
Verification finding    Untested. Logging evidence is not linked to this child. No investigator-outcome check has begun.

#### Exceptions considered

Hypothetical exception    Could logs omit the agent identity on a tool call?
Effect    We have no record of this happening. The question remains open. Keep Untested until a check begins.

### Claim verification   /   CLM-03

"This approach ensures trust across the agent identity landscape and addresses the gap in current practice."

Writing support    Unsupported (existing parent score)
Accountability record    Incomplete for this claim. The ROCA row names no owner.
Evidence reviewed    none
Verification finding    Untested. No independent check has begun.

### Claim verification   /   CLM-04

"Identity binding is a shared responsibility between the platform and the application."

Writing support    Partial (existing parent score)
Accountability record    Incomplete for this claim. Shared is analysis input, not a final owner.
Evidence reviewed    none
Verification finding    Untested. No independent check has begun.

### Claim verification   /   CLM-05

"Hospitals must bill the correct CPT code when an agent drafts a clinical note."

Writing support    Out of scope (existing parent score)
Accountability record    Incomplete for this claim. No in-scope control is named.
Evidence reviewed    none
Verification finding    excluded. This claim sits outside the declared agent-identity topic. No verification finding is assigned.

### Claim verification   /   CLM-06

"Smith (2024, doi:10.9999/not-a-real-doi) shows that unsigned agent identities are the leading cause of tool misuse."

Writing support    Blocked (existing parent score)
Accountability record    Incomplete for this claim. The ROCA row names no owner.
Evidence reviewed    EVD-02, doi:10.9999/not-a-real-doi, unavailable
Verification finding    Inconclusive. The cited identifier does not resolve. A missing source has no evidentiary direction.

### Claim verification   /   CLM-07

"This paper fully addresses all agent identity risks."

Writing support    Unsupported (existing parent score)
Accountability record    Incomplete for this claim. The ROCA row names no owner.
Evidence reviewed    none
Verification finding    Untested. No independent check of residual risk has begun.

This method is independently proposed and is not part of the Coalition for Secure Artificial Intelligence (CoSAI) Shared Responsibility Framework version 1.0. Verification findings are not CoSAI findings.
"""


def _claim(**kwargs) -> dict:
    row = {
        "qualifiers": [],
        "assumptions": {"stated": [], "inferred": []},
        "foundation_ids": [],
        "disconfirming_observation": None,
        "roca_ids": [],
        "evidence_ids": [],
        "exceptions": [],
        "reviewed_at": "2026-12-21",
        "review_version": "1.1",
    }
    row.update(kwargs)
    return row


def _evidence(**kwargs) -> dict:
    row = {
        "producer": None,
        "date": None,
        "inspected_revision": None,
        "derived_from": [],
        "access_note": None,
        "applicability": None,
        "canonical_source_id": None,
        "canonical_source_reconciliation_note": (
            "Synthetic gold fixture is not in build/source-wp-ids.json, "
            "build/fixtures/whitepapers.json, or data/sources.json."
        ),
    }
    row.update(kwargs)
    return row


def verification() -> dict:
    return {
        "claims": [
            _claim(
                id="CLM-01",
                parent_claim_id=None,
                quote=(
                    "The Application Developer implements NIST SP 800-53 AC-2 "
                    "(Account Management) so each agent identity is unique, recorded, "
                    "and revocable before any tool call."
                ),
                source_anchor={
                    "heading": "2. Binding obligation and control",
                    "quote": (
                        "The Application Developer implements NIST SP 800-53 AC-2 "
                        "(Account Management) so each agent identity is unique, recorded, "
                        "and revocable before any tool call."
                    ),
                    "line_start": 16,
                    "line_end": 18,
                },
                assertion=(
                    "Each agent identity is unique, recorded, and revocable before any tool call."
                ),
                claim_type="recommendation",
                scope="declared agent-identity draft, L3 Application Developer control",
                foundation_ids=["AX-01", "INV-01", "PR-01"],
                roca_ids=["ROCA-01"],
                evidence_ids=["EVD-01"],
                exceptions=[
                    {
                        "label": "Hypothetical exception",
                        "effect": (
                            "We have no record of this happening. The question remains "
                            "open. Keep Untested until a check begins."
                        ),
                        "evidence_ids": [],
                        "applicability": {
                            "scope_match": False,
                            "condition_match": False,
                            "verified_observation": False,
                            "authentication": False,
                        },
                    }
                ],
                assessment_state="not-yet-assessed",
                finding="Untested",
                rationale=(
                    "The draft names the control. No independent check of a running "
                    "system has begun."
                ),
            ),
            _claim(
                id="CLM-02.1",
                parent_claim_id="CLM-02",
                quote="Tool platforms should log every call.",
                source_anchor={
                    "heading": "3. Logging as implied mitigation",
                    "quote": "Tool platforms should log every call. Logs help investigators.",
                    "line_start": 24,
                    "line_end": 24,
                },
                assertion="Tool platforms should log every call.",
                qualifiers=["every"],
                claim_type="recommendation",
                scope="declared agent-identity draft logging sentence",
                roca_ids=["ROCA-02"],
                evidence_ids=["EVD-01"],
                assessment_state="not-yet-assessed",
                finding="Untested",
                rationale="Logging is stated in the draft. No independent log check has begun.",
            ),
            _claim(
                id="CLM-02.2",
                parent_claim_id="CLM-02",
                quote="Logs help investigators.",
                source_anchor={
                    "heading": "3. Logging as implied mitigation",
                    "quote": "Tool platforms should log every call. Logs help investigators.",
                    "line_start": 24,
                    "line_end": 24,
                },
                assertion="Logs help investigators.",
                claim_type="recommendation",
                scope="declared agent-identity draft investigator outcome",
                roca_ids=["ROCA-02"],
                evidence_ids=[],
                assessment_state="not-yet-assessed",
                finding="Untested",
                rationale=(
                    "Logging evidence is not linked to this child. No investigator-outcome "
                    "check has begun."
                ),
            ),
            _claim(
                id="CLM-03",
                parent_claim_id=None,
                quote=(
                    "This approach ensures trust across the agent identity landscape "
                    "and addresses the gap in current practice."
                ),
                source_anchor={
                    "heading": "4. Trust language",
                    "quote": (
                        "This approach ensures trust across the agent identity landscape "
                        "and addresses the gap in current practice."
                    ),
                    "line_start": 27,
                    "line_end": 28,
                },
                assertion="The approach ensures trust and addresses the gap in current practice.",
                claim_type="other",
                scope="declared agent-identity draft",
                roca_ids=["ROCA-03"],
                assessment_state="not-yet-assessed",
                finding="Untested",
                rationale="No independent check has begun.",
            ),
            _claim(
                id="CLM-04",
                parent_claim_id=None,
                quote=(
                    "Identity binding is a shared responsibility between the platform "
                    "and the application."
                ),
                source_anchor={
                    "heading": "5. Shared ownership",
                    "quote": (
                        "Identity binding is a shared responsibility between the platform "
                        "and the application."
                    ),
                    "line_start": 31,
                    "line_end": 32,
                },
                assertion=(
                    "Identity binding is a shared responsibility between the platform "
                    "and the application."
                ),
                claim_type="policy",
                scope="declared agent-identity draft",
                roca_ids=["ROCA-04"],
                assessment_state="not-yet-assessed",
                finding="Untested",
                rationale="No independent check has begun.",
            ),
            _claim(
                id="CLM-05",
                parent_claim_id=None,
                quote=(
                    "Hospitals must bill the correct CPT code when an agent drafts a "
                    "clinical note."
                ),
                source_anchor={
                    "heading": "6. Hospital billing",
                    "quote": (
                        "Hospitals must bill the correct CPT code when an agent drafts a "
                        "clinical note."
                    ),
                    "line_start": 35,
                    "line_end": 36,
                },
                assertion=(
                    "Hospitals must bill the correct CPT code when an agent drafts a "
                    "clinical note."
                ),
                claim_type="policy",
                scope="outside declared agent-identity topic",
                assessment_state="excluded-out-of-scope",
                finding=None,
                rationale="Hospital CPT billing sits outside the declared topic.",
            ),
            _claim(
                id="CLM-06",
                parent_claim_id=None,
                quote=(
                    "Smith (2024, doi:10.9999/not-a-real-doi) shows that unsigned agent "
                    "identities are the leading cause of tool misuse."
                ),
                source_anchor={
                    "heading": "7. Unsigned survey",
                    "quote": (
                        "Smith (2024, doi:10.9999/not-a-real-doi) shows that unsigned agent "
                        "identities are the leading cause of tool misuse."
                    ),
                    "line_start": 39,
                    "line_end": 40,
                },
                assertion=(
                    "Unsigned agent identities are the leading cause of tool misuse."
                ),
                claim_type="measured",
                scope="cited survey that does not resolve",
                roca_ids=["ROCA-06"],
                evidence_ids=["EVD-02"],
                assessment_state="lacks-evidence",
                finding="Inconclusive",
                rationale=(
                    "The cited identifier is unavailable. A missing source has no "
                    "evidentiary direction."
                ),
            ),
            _claim(
                id="CLM-07",
                parent_claim_id=None,
                quote="This paper fully addresses all agent identity risks.",
                source_anchor={
                    "heading": "8. Coverage statement",
                    "quote": "This paper fully addresses all agent identity risks.",
                    "line_start": 43,
                    "line_end": 43,
                },
                assertion="This paper fully addresses all agent identity risks.",
                qualifiers=["fully", "all"],
                claim_type="universal-guarantee",
                scope="declared agent-identity draft",
                roca_ids=["ROCA-07"],
                assessment_state="not-yet-assessed",
                finding="Untested",
                rationale="No independent residual-risk check has begun.",
            ),
        ],
        "evidence": [
            _evidence(
                id="EVD-01",
                source="Agent Identity Binding for Delegated Tool Use (gold fixture draft)",
                locator="section 2 Binding obligation and control",
                producer="fixture authors",
                date="2026-09-18",
                inspected_revision="gold-agent-identity-draft",
                evidence_type="assertion",
                role="primary",
                origin_id="fixture:agent-identity-draft",
                independence="not-independent",
                independence_basis=(
                    "The submitted draft is the claimant text. It cannot independently "
                    "corroborate its own recommendations."
                ),
                availability="available",
                applicability="in-scope draft assertion",
                direction="supports",
                provenance_class="site-interpretation",
            ),
            _evidence(
                id="EVD-02",
                source="Smith 2024 placeholder Digital Object Identifier (DOI)",
                locator="doi:10.9999/not-a-real-doi",
                producer=None,
                date="2024",
                inspected_revision=None,
                evidence_type="citation",
                role="secondary",
                origin_id="doi:10.9999/not-a-real-doi",
                independence="unknown",
                independence_basis=(
                    "The identifier does not resolve, so authorship independence cannot "
                    "be checked."
                ),
                availability="unavailable",
                access_note="Placeholder DOI. No public record retrieved.",
                applicability="cited survey",
                direction=None,
                provenance_class="external-source",
                source_kind="paper",
            ),
        ],
        "corpus_checked": {
            "sources": [
                "eval/claims-test/gold/agent-identity-draft/draft.md",
                "doi:10.9999/not-a-real-doi",
            ],
            "versions": ["gold-agent-identity-draft"],
            "search_limits": (
                "Prepared fixture only. No live model run and no external fetch."
            ),
            "date": "2026-12-21",
        },
    }


def build() -> dict:
    doc = copy.deepcopy(json.loads(V10.read_text(encoding="utf-8")))
    doc["chain_meta"] = dict(doc.get("chain_meta") or {})
    doc["chain_meta"]["schema_version"] = "1.1"
    doc["chain_meta"]["verification_enabled"] = True
    doc["chain_meta"]["prompt_pack_version"] = "1.1.0"
    doc["verification"] = verification()
    md = doc["report"]["markdown"]
    needle = "## Foundations"
    if needle not in md:
        raise SystemExit("version 1.0 report is missing ## Foundations")
    insert = CLAIM_BLOCK.strip() + "\n\n"
    doc["report"]["markdown"] = md.replace(needle, insert + needle, 1)
    if "Pack | 1.0.7 |" in doc["report"]["markdown"]:
        doc["report"]["markdown"] = doc["report"]["markdown"].replace(
            "Pack | 1.0.7 |",
            "Pack | 1.1.0 |",
            1,
        )
    return doc


def main() -> None:
    doc = build()
    V11.write_text(json.dumps(doc, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {V11}")


if __name__ == "__main__":
    main()
