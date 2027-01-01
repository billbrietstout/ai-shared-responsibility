# Artificial Intelligence Shared Responsibility Framework Wave C Manufacturing Controls Technical Standard

- Schema version: `0.5.0`
- Export kind: `public_canonical`
- Generation scope: Phase `2`, control sets `['manufacturing']`
- Requirement count: `45`

## Section 1. Purpose
Specify measurable technical and operational requirements implementing organizational artificial intelligence (AI) policies.

## Section 2. Scope
Applies to artificial intelligence (AI) systems across the Wave C control set: manufacturing (45 controls).

## Section 3. Technical Standard Requirements

### SRF-L1-DES-001: EU AI Act Risk Classification and Registry
- Canonical control identifier: `srf.control.manufacturing.SRF-L1-DES-001` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that all_high_risk_systems_registered evaluates to True (fixed boolean) on the per-market-placement (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-market-placement`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `GRC-02 (Risk Management Program)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 16 (provider obligations)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 49 (registration)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Annex III (high-risk categories)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.1` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate, effective_date_unconfirmed`

### SRF-L1-DES-002: AI Governance Committee with OT and Safety Representation
- Canonical control identifier: `srf.control.manufacturing.SRF-L1-DES-002` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that governance_committee_active evaluates to True (fixed boolean) on the quarterly (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `GRC-06 (Governance Responsibility Model)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 17 (quality management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 26 (deployer obligations)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISA/IEC 62443-2-1 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.2` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L1-DES-003: AI Use Case Inventory with Operating Model and Risk Tier
- Canonical control identifier: `srf.control.manufacturing.SRF-L1-DES-003` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain inventory_staleness_days <= [manufacturing-srf-l1-des-003-param: tier_defined number] within the monthly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`monthly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `Article 17 (quality management system, inventory element)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISA/IEC 62443-2-1 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.1` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, cites_pending_instrument, locator_approximate, locator_unverified`

### SRF-L1-VAL-004: Conformity Assessment Program Management
- Canonical control identifier: `srf.control.manufacturing.SRF-L1-VAL-004` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that conformity_assessment_register_complete evaluates to True (fixed boolean) on the quarterly (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 43 (conformity assessment procedures)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Annex VII (third-party assessment)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Article TBD` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.4` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, effective_date_unconfirmed, locator_approximate`

### SRF-L1-OPS-005: Incident Reporting Plan to Market Surveillance Authority
- Canonical control identifier: `srf.control.manufacturing.SRF-L1-OPS-005` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that incident_plan_tested evaluates to True (fixed boolean) on the annual (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `LOG-13 (Failures and Anomalies Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 73 (serious incident reporting)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Article 72 (post-market monitoring)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 5.1` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, effective_date_unconfirmed, locator_approximate`

### SRF-L1-DES-006: Third-Party AI System Procurement Policy
- Canonical control identifier: `srf.control.manufacturing.SRF-L1-DES-006` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that procurement_policy_active evaluates to True (fixed boolean) on the annual (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `STA-11 (Supply Chain Agreement Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 15: Service Provider Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 16 (Obligations of providers of high-risk AI systems)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 25 (Responsibilities along the AI value chain)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 26 (Obligations of deployers of high-risk AI systems)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISA/IEC 62443-2-1 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 6.1` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L1-OPS-007: Post-Market Monitoring Plan per EU AI Act Article 72
- Canonical control identifier: `srf.control.manufacturing.SRF-L1-OPS-007` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that post_market_plan_active evaluates to True (fixed boolean) on the annual (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `MDS-10 (Model Continuous Monitoring)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 72 (post-market monitoring system)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Article 17 (quality management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 4.1` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, effective_date_unconfirmed, locator_approximate, cites_pending_instrument`

### SRF-L1-DES-008: Fundamental Rights Impact Assessment (FRIA)
- Canonical control identifier: `srf.control.manufacturing.SRF-L1-DES-008` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that fria_completed evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `GRC-10 (AI Impact Assessment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 27 (fundamental rights impact assessment for deployers)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 5.1` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L1-CHG-009: AI Discontinuation and Decommission Procedure
- Canonical control identifier: `srf.control.manufacturing.SRF-L1-CHG-009` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that decommission_procedure_documented evaluates to True (fixed boolean) on the annual (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `Article 49 (registration and de-registration)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `ISA/IEC 62443-2-1 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 3.1` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, effective_date_unconfirmed, locator_approximate, locator_unverified`

### SRF-L1-CHG-010: OT Change Management Policy for AI Systems
- Canonical control identifier: `srf.control.manufacturing.SRF-L1-CHG-010` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that ot_change_policy_active evaluates to True (fixed boolean) on the annual (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `GRC-01 (Governance Program Policy and Procedures)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 17 (quality management system, change control element)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex I item TBD` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `IEC 61508 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISA/IEC 62443-2-1 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.2` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L2-DES-001: Sensor and Historian Data Provenance Documentation
- Canonical control identifier: `srf.control.manufacturing.SRF-L2-DES-001` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that data_provenance_documented evaluates to True (fixed boolean) on the per-model-version (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-model-version`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `DSP-20 (Data Provenance and Transparency)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (data and data governance)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex IV (technical documentation data section)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISA/IEC 62443-2-1 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 3.1` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L2-DES-002: Training Data Authority-to-Use for Production Data
- Canonical control identifier: `srf.control.manufacturing.SRF-L2-DES-002` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that training_atu_documented evaluates to True (fixed boolean) on the per-training-run (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-training-run`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `DSP-20 (Data Provenance and Transparency)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (data governance, legal basis for data use)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 3.2` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L2-OPS-003: OT/IT Data Boundary Enforcement
- Canonical control identifier: `srf.control.manufacturing.SRF-L2-OPS-003` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ot_data_boundary_violations == 0 (fixed number) within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `DSP-04 (Data Classification)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (data governance)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISA/IEC 62443-3-3 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 3.5` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L2-OPS-004: Input Data Drift Monitoring
- Canonical control identifier: `srf.control.manufacturing.SRF-L2-OPS-004` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain input_psi_score <= [manufacturing-srf-l2-ops-004-param: tier_defined number] within the [manufacturing-srf-l2-ops-004-window: tier_defined schedule] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`TIER_DRIFT_MONITORING_WINDOW`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `MDS-10 (Model Continuous Monitoring); LOG-14 (Input Monitoring)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 72 (post-market monitoring)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Article 9 (risk management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISA/IEC 62443-2-1 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.5` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, effective_date_unconfirmed, locator_approximate, cites_pending_instrument`

### SRF-L2-VAL-005: Training Data Bias Assessment for Consequential AI
- Canonical control identifier: `srf.control.manufacturing.SRF-L2-VAL-005` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that bias_assessment_completed evaluates to True (fixed boolean) on the per-model-version (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-model-version`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `DSP-24 (Data Differentiation and Relevance)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (data governance, bias examination)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex IV (bias documentation)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.11` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L2-OPS-006: Adversarial Input Detection for OT-Edge AI
- Canonical control identifier: `srf.control.manufacturing.SRF-L2-OPS-006` | Status: `draft_control`
- Layer: `L2` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain adversarial_input_alert_coverage >= [manufacturing-srf-l2-ops-006-param: tier_defined percentage] within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `AIS-08 (Input Validation); DSP-21 (Data Poisoning Prevention & Detection)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (risk management, security robustness)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex I item TBD (protection against third-party attacks)` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `IEC 61508 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISA/IEC 62443-3-3 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.6` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM07 (System Prompt Leakage, adapted to sensor input manipulation)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L2-OPS-007: AI Decision Log Retention per EU AI Act Article 12
- Canonical control identifier: `srf.control.manufacturing.SRF-L2-OPS-007` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_log_retention_days >= [manufacturing-srf-l2-ops-007-param: tier_defined number] within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `Article 12 (record-keeping)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 26 (deployer logging obligations)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISA/IEC 62443-2-1 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 4.2` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, cites_pending_instrument, locator_approximate, locator_unverified`

### SRF-L2-OPS-008: Production Data Egress Audit for Cloud AI Services
- Canonical control identifier: `srf.control.manufacturing.SRF-L2-OPS-008` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain undocumented_egress_events == 0 (fixed number) within the monthly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`monthly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `LOG-15 (Output Monitoring)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (data governance)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 3.5` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L3-VAL-001: EU AI Act Technical Documentation Completeness
- Canonical control identifier: `srf.control.manufacturing.SRF-L3-VAL-001` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that technical_documentation_complete evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `MDS-04 (Model Documentation Requirements)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 11 (technical documentation)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex IV (technical documentation content)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article TBD (technical file requirements)` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.3` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L3-VAL-002: Pre-Deployment Testing for Safety-Critical AI
- Canonical control identifier: `srf.control.manufacturing.SRF-L3-VAL-002` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that safety_critical_test_completed evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `AIS-05 (Application Security Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (risk management, testing)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex IV (testing and validation documentation)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex I item TBD` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `IEC 61508 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISA/IEC 62443-2-1 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.2` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L3-OPS-003: Human Oversight Gate for Safety-Critical AI Outputs
- Canonical control identifier: `srf.control.manufacturing.SRF-L3-OPS-003` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain safety_gate_bypass_count == 0 (fixed number) within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `GRC-15 (Human supervision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 14 (human oversight)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 9 (risk management)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex I item TBD` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `IEC 61508 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISA/IEC 62443-3-3 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 4.1` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L3-VAL-004: Safety Interlock Integration Verification
- Canonical control identifier: `srf.control.manufacturing.SRF-L3-VAL-004` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that sis_integration_verified evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `TVM-11 (Guardrails)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (risk management)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex IV (safety testing documentation)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex I item 5 (safety components with self-evolving behaviour)` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `IEC 61508 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISA/IEC 62443-3-3 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.2` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L3-VAL-005: EU AI Act Conformity Assessment Completed Before Market Placement
- Canonical control identifier: `srf.control.manufacturing.SRF-L3-VAL-005` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that conformity_assessment_completed evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 43 (conformity assessment procedures)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Annex VI (internal control)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Annex VII (third-party assessment)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Article 47 (EU declaration of conformity)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Article TBD` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.4` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, effective_date_unconfirmed, locator_approximate`

### SRF-L3-VAL-006: FAT/SAT Test Coverage for AI-Enabled Machinery
- Canonical control identifier: `srf.control.manufacturing.SRF-L3-VAL-006` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that fat_sat_ai_coverage_complete evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `AIS-05 (Application Security Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Annex IV (testing information)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 9 (risk management testing)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex I item 5 (safety component validation)` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `IEC 61508 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISA/IEC 62443-2-1 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.2` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L3-VAL-007: Operator Override Interface Verification
- Canonical control identifier: `srf.control.manufacturing.SRF-L3-VAL-007` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that override_interface_tested evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `GRC-15 (Human supervision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 14 (human oversight measures, override capability)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex I item TBD` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `IEC 61508 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISA/IEC 62443-3-3 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 4.1` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L3-OPS-008: Agentic Task Boundary Enforcement for Autonomous Systems
- Canonical control identifier: `srf.control.manufacturing.SRF-L3-OPS-008` | Status: `draft_control`
- Layer: `L3` | Accountable role: `agentic-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain authority_boundary_violation_count == 0 (fixed number) within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)
- Citation state: `AIS-11 (Agents Security Boundaries); IAM-19 (Agent Access Restriction)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 14 (human oversight)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 9 (risk management)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex I item 5` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `IEC 61508 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISA/IEC 62443-3-3 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 4.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM06 (Excessive Agency)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L3-OPS-009: Prompt Injection and Adversarial Input Detection for AI Assistants
- Canonical control identifier: `srf.control.manufacturing.SRF-L3-OPS-009` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that prompt_injection_detection_active evaluates to True (fixed boolean) on the continuous (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `AIS-08 (Input Validation); AIS-15 (Prompt Differentiation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 52 (transparency obligations for certain AI systems)` -> `Article in force (Articles 4, 51, 52, 53)`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.6` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM01 (Prompt Injection)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, locator_approximate`

### SRF-L3-OPS-010: Explanation Availability for AI-Assisted Quality and Safety Decisions
- Canonical control identifier: `srf.control.manufacturing.SRF-L3-OPS-010` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that explanation_capability_available evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `Article 13 (transparency and provision of information to deployers)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 14 (human oversight, explainability)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.9` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, cites_pending_instrument, locator_approximate, locator_unverified`

### SRF-L4-DES-001: OT Network Zone Segmentation per IEC 62443
- Canonical control identifier: `srf.control.manufacturing.SRF-L4-DES-001` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that ot_zone_assignment_documented evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `Article 9 (risk management, security measures)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex I item TBD (protection against third-party attacks)` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `ISA/IEC 62443-3-2 (part-level; zone and conduit design); ISA/IEC 62443-3-3 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 1.5` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, cites_pending_instrument, locator_approximate, locator_unverified`

### SRF-L4-DES-002: OT-Edge AI Hardware Security Baseline
- Canonical control identifier: `srf.control.manufacturing.SRF-L4-DES-002` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that ot_hw_baseline_applied evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `CIS Control 4: Secure Configuration of Enterprise Assets and Software` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (risk management, cybersecurity measures)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex I item TBD` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `ISA/IEC 62443-4-2 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 1.5` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-OPS-003: Air-Gap or Approved-Conduit Enforcement for Safety-Critical OT AI
- Canonical control identifier: `srf.control.manufacturing.SRF-L4-OPS-003` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain unapproved_ot_connection_count == 0 (fixed number) within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `Article 9 (risk management, security measures for high-risk AI)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex I item TBD (protection against third-party attacks for the operational lifetime)` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `IEC 61508 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISA/IEC 62443-3-3 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 1.5` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, cites_pending_instrument, locator_approximate, locator_unverified`

### SRF-L4-CHG-004: Patch and Update Change Management for OT AI
- Canonical control identifier: `srf.control.manufacturing.SRF-L4-CHG-004` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ot_patch_change_record_completeness >= [manufacturing-srf-l4-chg-004-param: tier_defined percentage] within the per-change (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-change`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `TVM-07 (Vulnerability Remediation Schedule)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 7: Continuous Vulnerability Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 17 (quality management system, change control)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex I item TBD` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `IEC 61508 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISA/IEC 62443-2-1 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.2` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-OPS-005: OT SIEM and Anomaly Detection Coverage
- Canonical control identifier: `srf.control.manufacturing.SRF-L4-OPS-005` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ot_siem_coverage_pct >= [manufacturing-srf-l4-ops-005-param: tier_defined percentage] within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `LOG-03 (Security Monitoring and Alerting); LOG-13 (Failures and Anomalies Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (risk management, monitoring measures)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISA/IEC 62443-3-3 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.8` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-OPS-006: Remote Access Security for OT AI Maintenance
- Canonical control identifier: `srf.control.manufacturing.SRF-L4-OPS-006` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain unauthenticated_remote_session_count == 0 (fixed number) within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `IAM-14 (Strong Authentication); IAM-16 (Authorization Mechanisms)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (risk management, access control measures)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex I item TBD` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `ISA/IEC 62443-3-3 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 1.5` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-OPS-007: Encrypted Communication for AI Data in Transit
- Canonical control identifier: `srf.control.manufacturing.SRF-L4-OPS-007` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain unencrypted_ai_data_in_transit_count <= [manufacturing-srf-l4-ops-007-param: tier_defined number] within the monthly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`monthly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `CEK-03 (Data Encryption, including in-use)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 3: Data Protection` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (risk management, security measures)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex I item TBD` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `ISA/IEC 62443-3-3 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 1.5` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-DES-008: AI Software Bill of Materials (SBOM/AIBOM) for OT AI Components
- Canonical control identifier: `srf.control.manufacturing.SRF-L4-DES-008` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that aibom_current evaluates to True (fixed boolean) on the per-change (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-change`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `STA-14 (Supply Chain Governance Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 16: Application Software Security` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Annex IV (technical documentation, component inventory element)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISA/IEC 62443-2-1 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 5.2` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-OPS-009: Availability SLA for AI in Critical Production Processes
- Canonical control identifier: `srf.control.manufacturing.SRF-L4-OPS-009` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_availability_pct >= [manufacturing-srf-l4-ops-009-param: tier_defined number] within the monthly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`monthly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `Article 9 (risk management, continuity measures)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 4.1` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, cites_pending_instrument, locator_approximate, locator_unverified`

### SRF-L5-VAL-001: EU AI Act Technical File Completeness - Model Supplier Obligations
- Canonical control identifier: `srf.control.manufacturing.SRF-L5-VAL-001` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that supplier_technical_file_complete evaluates to True (fixed boolean) on the per-supplier-engagement (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-supplier-engagement`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `MDS-04 (Model Documentation Requirements)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 11 (technical documentation)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 47 (EU declaration of conformity)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Annex IV` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article TBD (technical file requirements)` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.3` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate, effective_date_unconfirmed`

### SRF-L5-OPS-002: Model Drift and Performance Degradation Monitoring
- Canonical control identifier: `srf.control.manufacturing.SRF-L5-OPS-002` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain model_performance_vs_baseline >= [manufacturing-srf-l5-ops-002-param: tier_defined number] within the [manufacturing-srf-l5-ops-002-window: tier_defined schedule] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`TIER_MODEL_MONITORING_WINDOW`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `MDS-10 (Model Continuous Monitoring)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 72 (post-market monitoring)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Article 9 (risk management, ongoing monitoring)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.5` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, effective_date_unconfirmed, locator_approximate, cites_pending_instrument`

### SRF-L5-CHG-003: Model Version Change Management Trigger
- Canonical control identifier: `srf.control.manufacturing.SRF-L5-CHG-003` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that model_change_record_completeness evaluates to True (fixed boolean) on the per-change (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-change`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `MDS-10 (Model Continuous Monitoring)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 43 (conformity assessment re-evaluation trigger)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Article 17 (quality management, change control)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `IEC 61508 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISA/IEC 62443-2-1 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.2` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, effective_date_unconfirmed, locator_approximate, cites_pending_instrument`

### SRF-L5-OPS-004: Vulnerability Disclosure SLA for AI Model Supplier
- Canonical control identifier: `srf.control.manufacturing.SRF-L5-OPS-004` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain vuln_sla_days_critical <= [manufacturing-srf-l5-ops-004-param: tier_defined number] within the per-vulnerability (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-vulnerability`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `TVM-07 (Vulnerability Remediation Schedule); TVM-09 (Vulnerability Management Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 7: Continuous Vulnerability Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (risk management, security vulnerability management)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISA/IEC 62443-2-1 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 3.1` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L5-DES-005: BoAIM and Model Artifact Signing
- Canonical control identifier: `srf.control.manufacturing.SRF-L5-DES-005` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that model_artifact_signed evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `MDS-09 (Model Signing/Ownership Verification); MDS-08 (Model Integrity Checks)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Annex IV (technical documentation, model description)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISA/IEC 62443-2-1 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 5.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03 (Supply Chain)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L5-VAL-006: Functional Safety Validation for AI in Safety-Instrumented Systems
- Canonical control identifier: `srf.control.manufacturing.SRF-L5-VAL-006` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that sil_validation_completed evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (risk management, safety validation)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex IV (safety testing documentation)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Annex I item 5 (safety components with self-evolving behaviour)` -> `In application since January 20, 2027 (EU Machinery Regulation)`
- Citation state: `IEC 61508 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISA/IEC 62443-3-3 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.2` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L5-DES-007: Model Portability and Lock-In Avoidance Documentation
- Canonical control identifier: `srf.control.manufacturing.SRF-L5-DES-007` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that portability_documentation_provided evaluates to True (fixed boolean) on the per-supplier-engagement (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-supplier-engagement`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `2` (instrument identity only)
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 6.2` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified`

### SRF-L5-DES-008: Model Supplier Due Diligence and Supply Chain Risk Assessment
- Canonical control identifier: `srf.control.manufacturing.SRF-L5-DES-008` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that supplier_due_diligence_completed evaluates to True (fixed boolean) on the per-supplier-engagement (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-supplier-engagement`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `STA-14 (Supply Chain Governance Review); STA-11 (Supply Chain Agreement Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 16 (Obligations of providers of high-risk AI systems)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 25 (Responsibilities along the AI value chain)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISA/IEC 62443-2-1 (part-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 6.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03 (Supply Chain)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `nist_cyber_ai` `TBD`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, cites_pending_instrument, locator_approximate`

## Section 4. Enforcement and Exceptions
Threshold breaches trigger the stated breach_action or the organization's local override. Exceptions require documented approval.

## Section 5. Revision History
Maintained in organization-local overlays (`customer_local.revision_history`).
