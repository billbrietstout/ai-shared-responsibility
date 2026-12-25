# Artificial Intelligence Shared Responsibility Framework Wave B Defense Controls Technical Standard

- Schema version: `0.5.0`
- Export kind: `public_canonical`
- Generation scope: Phase `2`, control sets `['defense']`
- Requirement count: `53`

## Section 1. Purpose
Specify measurable technical and operational requirements implementing organizational artificial intelligence (AI) policies.

## Section 2. Scope
Applies to artificial intelligence (AI) systems across the Wave B control set: defense (53 controls).

## Section 3. Technical Standard Requirements

### SRF-L1-ACQ-001: AI Use Case Registry and CDAO Reporting
- Canonical control identifier: `srf.control.defense.SRF-L1-ACQ-001` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_registry_coverage_pct >= [defense-srf-l1-acq-001-param: tier_defined percentage] within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `2` (instrument identity only)
- Citation state: `Governable principle; LOE 1.2.4 (DoD AI Inventory reporting to CDAO)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `GOVERN 1.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L1-ACQ-002: Responsible AI Officer Designation
- Canonical control identifier: `srf.control.defense.SRF-L1-ACQ-002` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that rai_officer_designation_current evaluates to True (fixed boolean) on the annual (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-06 (Governance Responsibility Model)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Governable principle; LOE 1.1.2 (designate DoD Component RAI Leads)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `GOVERN 1.2` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L1-ACQ-003: AI Governance Board with CDAO Oversight Link
- Canonical control identifier: `srf.control.defense.SRF-L1-ACQ-003` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that governance_board_meeting_cadence_met evaluates to True (fixed boolean) on the quarterly (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-06 (Governance Responsibility Model)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Governable principle; LOE 1.1.7 (update DoD governance framework for AI development and delivery)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `GOVERN 2.2` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L1-ACQ-004: DoD RAI Compliance Plan (Five-Principle Assessment)
- Canonical control identifier: `srf.control.defense.SRF-L1-ACQ-004` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that rai_compliance_plan_complete evaluates to True (fixed boolean) on the annual (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-01 (Governance Program Policy and Procedures)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `All five RAI principles; Tenet 3 goal (AI risks considered from the outset with robust documentation)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `GOVERN 1.3` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L1-ACQ-005: AI Acquisition Requirements per DoDI 5000.90
- Canonical control identifier: `srf.control.defense.SRF-L1-ACQ-005` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that ai_acq_requirements_documented evaluates to True (fixed boolean) on the per-contract (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-contract`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `STA-11 (Supply Chain Agreement Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Responsible principle; LOE 3.1.1 (Acquisition Toolkit: standard AI contract language for T&E access, vendor documentation, and data rights)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `GOVERN 1.6` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L1-ACQ-006: AI Supply Chain Risk Assessment
- Canonical control identifier: `srf.control.defense.SRF-L1-ACQ-006` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that supply_chain_risk_assessment_complete evaluates to True (fixed boolean) on the per-acquisition (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-acquisition`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `STA-14 (Supply Chain Governance Review); STA-11 (Supply Chain Agreement Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 15: Service Provider Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `RA.L2-3.11.1 (periodic risk assessments); RA.L3-3.11.6e (assess, respond to, and monitor supply chain risks - Level 3)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Reliable principle; LOE 2.1.7 (DoD-wide AI security guidance leveraging supply chain security best practices)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `Section 3.4 (Cybersecurity in the Supply Chain)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `3.11.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 5.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03: Supply Chain` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L1-ACQ-007: Operator and Commander AI Training Program
- Canonical control identifier: `srf.control.defense.SRF-L1-ACQ-007` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_training_completion_pct >= [defense-srf-l1-acq-007-param: tier_defined percentage] within the annual (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `AT.L2-3.2.1 (security awareness training); AT.L2-3.2.2 (personnel trained for assigned security duties)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Responsible principle; Equitable principle; LOE 2.2.1 (vendor training and documentation before fielding); LOE 6.2.2 (integrate RAI curricula into Component AI training programs)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.2.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 4.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L1-OPS-008: AI Incident Reporting to CDAO
- Canonical control identifier: `srf.control.defense.SRF-L1-OPS-008` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain incident_report_timeliness_pct >= [defense-srf-l1-ops-008-param: tier_defined percentage] within the rolling-90-day (fixed duration) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`rolling-90-day`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `LOG-13 (Failures and Anomalies Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `IR.L2-3.6.1 (operational incident-handling capability); IR.L2-3.6.2 (track, document, and report incidents)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Governable principle; LOE 1.1.6 (methods to report AI Ethical Principles concerns); LOE 2.2.3 (operator processes to report changes in capability performance and emergent behavior)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.6.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `RESPOND 1.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L1-ACQ-009: NSS Boundary Classification Determination
- Canonical control identifier: `srf.control.defense.SRF-L1-ACQ-009` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that nss_determination_memo_exists evaluates to True (fixed boolean) on the per-system (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-system`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `DSP-04 (Data Classification)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Mission Owner SRG Section 3.3.3 (Choosing the Information Impact Level: IL5 includes unclassified NSS)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Responsible principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `GOVERN 1.7` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L1-TEVV-010: TEVV Plan Existence and Approval Before Operational Deployment
- Canonical control identifier: `srf.control.defense.SRF-L1-TEVV-010` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that tevv_plan_approved_before_deployment evaluates to True (fixed boolean) on the per-system (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-system`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `GRC-02 (Risk Management Program)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Reliable principle; Traceable principle; LOE 2.1.1 (TEVV framework across the AI capability lifecycle)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `Section 3.4 (T&E Program Planning: TEMP and test strategy documentation and approval)` -> `DoDI 5000.89 remains for non-OT&E/LFT&E segments; OT&E and LFT&E superseded by DoDI 5000.98 (9 December 2024)`
- Citation state: `MEASURE 2.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L2-ACQ-001: CUI Classification and Marking on AI Inputs and Outputs
- Canonical control identifier: `srf.control.defense.SRF-L2-ACQ-001` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain cui_marking_compliance_pct >= [defense-srf-l2-acq-001-param: tier_defined percentage] within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `DSP-04 (Data Classification)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Mission Owner SRG Section 3.3.3 (CUI assignment to Impact Levels 4 and 5)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AC.L2-3.1.3 (control the flow of CUI)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Traceable principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.1.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 1.6` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM02: Sensitive Information Disclosure` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L2-OPS-002: IL-Level Data Boundary Enforcement and Tenant Isolation
- Canonical control identifier: `srf.control.defense.SRF-L2-OPS-002` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain cross_boundary_data_flow_alerts == [defense-srf-l2-ops-002-param: tier_defined number] within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `DSP-04 (Data Classification)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CSP SRG Section 5.2.2 (Impact Level Separation Requirements)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AC.L2-3.1.3 (control the flow of CUI); SC.L2-3.13.1 (boundary protection)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Reliable principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.1.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.6` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM02: Sensitive Information Disclosure` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L2-ACQ-003: Training Data Authority-to-Use Documentation
- Canonical control identifier: `srf.control.defense.SRF-L2-ACQ-003` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain training_data_atu_documented_pct >= [defense-srf-l2-acq-003-param: tier_defined percentage] within the annual (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `DSP-20 (Data Provenance and Transparency)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Traceable principle; LOE 3.1.3 (government IP and data rights best practices in AI acquisition)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `MAP 1.6` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03: Supply Chain` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L2-OPS-004: Data Egress Controls per Classification Level
- Canonical control identifier: `srf.control.defense.SRF-L2-OPS-004` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain unauthorized_egress_events == [defense-srf-l2-ops-004-param: tier_defined number] within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `LOG-15 (Output Monitoring); DSP-04 (Data Classification)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Mission Owner SRG Section 3.3.2 (VDSS security stack and DMZ zone data flow requirements)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AC.L2-3.1.3 (control the flow of CUI); SC.L2-3.13.5 (subnetworks for publicly accessible components)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Responsible principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.1.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.4` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM02: Sensitive Information Disclosure` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L2-OPS-005: Adversarial Input Detection (Prompt Injection and Data Poisoning)
- Canonical control identifier: `srf.control.defense.SRF-L2-OPS-005` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain adversarial_detection_coverage_pct >= [defense-srf-l2-ops-005-param: tier_defined percentage] within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `AIS-08 (Input Validation); DSP-21 (Data Poisoning Prevention & Detection)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SI.L2-3.14.1 (identify, report, and correct system flaws); SI.L2-3.14.2 (malicious code protection at designated locations)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Reliable principle; LOE 2.1.2 (AI T&E Toolkit: tools to detect adversarial attacks and natural degradation)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.14.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.6` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM01: Prompt Injection; LLM04: Data and Model Poisoning` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L2-OPS-006: Bias and Disparate Impact Monitoring on Consequential Decisions
- Canonical control identifier: `srf.control.defense.SRF-L2-OPS-006` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that bias_analysis_current evaluates to [defense-srf-l2-ops-006-param: tier_defined boolean] on the annual (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-10 (AI Impact Assessment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Equitable principle; LOE 3.2.5 (best practices to avoid unintended bias in AI capabilities using personal information)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `MEASURE 2.5` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L2-OPS-007: AI Decision Log Retention per NARA Requirements
- Canonical control identifier: `srf.control.defense.SRF-L2-OPS-007` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that decision_log_retention_compliant evaluates to True (fixed boolean) on the annual (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `AU.L2-3.3.1 (create and retain system audit logs and records)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Traceable principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.3.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.5` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L2-ACQ-008: Contractor Data Isolation from DoD Data Planes
- Canonical control identifier: `srf.control.defense.SRF-L2-ACQ-008` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that contractor_data_isolation_verified evaluates to True (fixed boolean) on the annual (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `IAM-16 (Authorization Mechanisms)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Mission Owner SRG Section 3.3.3 (third-party developers prohibited from storing DOD CUI in unauthorized impact levels or corporate networks)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AC.L2-3.1.3 (control the flow of CUI); SC.L2-3.13.1 (boundary protection)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Responsible principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.1.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 5.2` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L3-TEVV-001: TEVV Plan Execution per DoDI 5000.89
- Canonical control identifier: `srf.control.defense.SRF-L3-TEVV-001` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that tevv_report_signed_before_deployment evaluates to True (fixed boolean) on the per-system (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-system`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Reliable principle; Traceable principle; LOE 2.1.1 (TEVV framework: continuous testing with documentation and reporting standards)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `Section 5.3 (DT&E Execution, Evaluation, and Reporting); Section 6.4 (Operational and Live Fire Execution)` -> `OT&E and LFT&E content superseded by DoDI 5000.98 (9 December 2024)`
- Citation state: `MEASURE 2.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_superseded_content, locator_approximate`

### SRF-L3-TEVV-002: AI Impact Assessment Before Operational Deployment
- Canonical control identifier: `srf.control.defense.SRF-L3-TEVV-002` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that impact_assessment_approved evaluates to True (fixed boolean) on the per-system (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-system`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-10 (AI Impact Assessment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Responsible principle; Equitable principle; Tenet 3 goal (identify and mitigate AI risks and unintended consequences from the outset)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `MAP 2.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L3-OVR-003: Human Oversight Gate for Use-of-Force-Adjacent Decisions
- Canonical control identifier: `srf.control.defense.SRF-L3-OVR-003` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain human_gate_bypass_events == [defense-srf-l3-ovr-003-param: tier_defined number] within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-15 (Human supervision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Governable principle; Responsible principle; LOE 1.4.2 (update or supplement DoDD 3000.09 with DoD AI Ethical Principles guidance)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `MANAGE 1.3` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L3-OVR-004: Operator Interface Override Capability
- Canonical control identifier: `srf.control.defense.SRF-L3-OVR-004` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that override_capability_verified evaluates to True (fixed boolean) on the per-TEVV-cycle (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-TEVV-cycle`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-15 (Human supervision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Governable principle; LOE 2.2.2 (traceable feedback on system status and clear operator procedures to activate and deactivate system functions)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `MANAGE 1.3` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L3-OVR-005: Remedy and Appeal Mechanism for Adverse Administrative Decisions
- Canonical control identifier: `srf.control.defense.SRF-L3-OVR-005` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that remedy_mechanism_documented evaluates to True (fixed boolean) on the per-system (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-system`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `2` (instrument identity only)
- Citation state: `Equitable principle; Governable principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `MANAGE 4.2` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L3-OPS-006: Agentic Task Boundary Enforcement
- Canonical control identifier: `srf.control.defense.SRF-L3-OPS-006` | Status: `draft_control`
- Layer: `L3` | Accountable role: `agentic-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain boundary_violation_events == [defense-srf-l3-ops-006-param: tier_defined number] within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `AIS-11 (Agents Security Boundaries); IAM-19 (Agent Access Restriction)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AC.L2-3.1.1 (limit system access to authorized users, processes, and devices); AC.L2-3.1.2 (limit system access to permitted transactions and functions)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Governable principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.1.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 1.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM06: Excessive Agency` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L3-OPS-007: Prompt Injection Detection at Application Layer
- Canonical control identifier: `srf.control.defense.SRF-L3-OPS-007` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain prompt_injection_detection_coverage_pct >= [defense-srf-l3-ops-007-param: tier_defined percentage] within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `AIS-08 (Input Validation); AIS-15 (Prompt Differentiation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SI.L2-3.14.2 (malicious code protection at designated locations)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Reliable principle; LOE 2.1.2 (AI T&E Toolkit: adversarial attack detection tools with operator notification)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.14.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.6` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM01: Prompt Injection` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L3-ACQ-008: Shared Service Inheritance Chain Documentation
- Canonical control identifier: `srf.control.defense.SRF-L3-ACQ-008` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that inheritance_chain_documented evaluates to True (fixed boolean) on the per-ATO-cycle (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-ATO-cycle`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `STA-14 (Supply Chain Governance Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Mission Owner SRG Section 3.3.3 (inheritance of CSP security controls and CSO residual risk)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Traceable principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `GOVERN 1.6` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L3-OPS-009: Plain-Language Output Explanation for Operators
- Canonical control identifier: `srf.control.defense.SRF-L3-OPS-009` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain explanation_availability_pct >= [defense-srf-l3-ops-009-param: tier_defined percentage] within the per-TEVV-cycle (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-TEVV-cycle`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `2` (instrument identity only)
- Citation state: `Traceable principle; Equitable principle; LOE 2.2.1 (documentation ensuring warfighter understanding of capability function, risks, and performance expectations)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `MANAGE 2.2` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L4-ACQ-001: DISA Provisional Authorization at Required IL Before Deployment
- Canonical control identifier: `srf.control.defense.SRF-L4-ACQ-001` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that disa_pa_current evaluates to [defense-srf-l4-acq-001-param: tier_defined boolean] on the annual (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Mission Owner SRG Section 3.2 (CSP/CSO Approval Process: DOD Provisional Authorization required)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Responsible principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `GOVERN 1.6` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L4-ACQ-002: STIG Baseline Configuration Enforcement
- Canonical control identifier: `srf.control.defense.SRF-L4-ACQ-002` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain stig_open_findings_cat1 == [defense-srf-l4-acq-002-param: tier_defined number] within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `Mission Owner SRG Section 3.3.2 (VM OS and applications configured IAW applicable STIGs)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 4: Secure Configuration of Enterprise Assets and Software` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CM.L2-3.4.1 (baseline configurations and system inventories); CM.L2-3.4.2 (security configuration settings)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Reliable principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.4.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.4` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_approximate, locator_unverified`

### SRF-L4-ACQ-003: IL-Appropriate Cloud Region Enforcement
- Canonical control identifier: `srf.control.defense.SRF-L4-ACQ-003` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain out_of_region_processing_events == [defense-srf-l4-acq-003-param: tier_defined number] within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `CSP SRG Section 5.2.2 (location and separation requirements by impact level); Mission Owner SRG Section 3.3.3 (IL6 restricted to DOD private/community or federal government community cloud)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Responsible principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `MANAGE 2.4` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_approximate, locator_unverified`

### SRF-L4-OPS-004: CUI and Classified Data Encryption to NSA-Approved Standards
- Canonical control identifier: `srf.control.defense.SRF-L4-OPS-004` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain encryption_compliance_pct >= [defense-srf-l4-ops-004-param: tier_defined percentage] within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `CEK-03 (Data Encryption, including in-use)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Mission Owner SRG Section 3.3.4 (Encryption of Data at Rest: FIPS 140-2/3 with Mission Owner key control)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 3: Data Protection` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SC.L2-3.13.8 (cryptography to prevent unauthorized disclosure of CUI in transit); SC.L2-3.13.10 (cryptographic key management)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Responsible principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.13.8` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.4` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L4-OPS-005: Audit Log Completeness per DISA Requirements
- Canonical control identifier: `srf.control.defense.SRF-L4-OPS-005` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain audit_log_completeness_pct >= [defense-srf-l4-ops-005-param: tier_defined percentage] within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `LOG-03 (Security Monitoring and Alerting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Mission Owner SRG Section 3.3 (CSSP collaboration to ensure required security-relevant data is accessible)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 8: Audit Log Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AU.L2-3.3.1 (create and retain system audit logs and records); AU.L2-3.3.2 (trace actions to individual users)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Traceable principle; LOE 1.2.3 (identify infrastructure gaps for traceability, auditability, risk analysis, and forensics)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.3.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.5` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L4-OPS-006: API Gateway Authentication and Authorization
- Canonical control identifier: `srf.control.defense.SRF-L4-OPS-006` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain unauthenticated_api_request_pct == [defense-srf-l4-ops-006-param: tier_defined percentage] within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `IAM-14 (Strong Authentication); IAM-16 (Authorization Mechanisms)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Mission Owner SRG Section 3.3.2 (DOD CAC/PKI authentication for cloud system access)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 6: Access Control Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `IA.L2-3.5.3 (multifactor authentication for local and network access)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Responsible principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.5.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.4` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L4-ACQ-007: CMMC Level 2 Assessment for Contractor-Owned CUI Platforms
- Canonical control identifier: `srf.control.defense.SRF-L4-ACQ-007` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that cmmc_l2_assessment_current evaluates to [defense-srf-l4-acq-007-param: tier_defined boolean] on the triennial (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`triennial`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `32 CFR Part 170, Level 2 requirements` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Responsible principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `Section 3.4.a(3) (vendor CMMC certification level assessed in market research)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `3.12.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.6` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L4-ACQ-008: CMMC Level 3 Assessment for Higher-Value Contractor Platforms
- Canonical control identifier: `srf.control.defense.SRF-L4-ACQ-008` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that cmmc_l3_assessment_current evaluates to [defense-srf-l4-acq-008-param: tier_defined boolean] on the triennial (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`triennial`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `32 CFR Part 170, Level 3 requirements` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Responsible principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `Section 3.4.a(3) (vendor CMMC certification level assessed in market research)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `3.12.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.6` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L4-OPS-009: Continuous Vulnerability Scanning via DISA ACAS
- Canonical control identifier: `srf.control.defense.SRF-L4-OPS-009` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain acas_scan_coverage_pct >= [defense-srf-l4-ops-009-param: tier_defined percentage] within the weekly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`weekly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `TVM-07 (Vulnerability Remediation Schedule); TVM-09 (Vulnerability Management Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Mission Owner SRG Section 3.3.2 (vulnerability scanning and VDMS endpoint protections including ACAS)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 7: Continuous Vulnerability Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `RA.L2-3.11.2 (periodic vulnerability scanning); RA.L2-3.11.3 (remediate vulnerabilities per risk assessments)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Reliable principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `Section 3.3.c (dedicated resources to monitor and mitigate exploitable cyber vulnerabilities)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `3.11.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.4` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L4-OPS-010: Mission-Critical AI Availability SLA
- Canonical control identifier: `srf.control.defense.SRF-L4-OPS-010` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain availability_sla_compliance_pct >= [defense-srf-l4-ops-010-param: tier_defined percentage] within the monthly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`monthly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `Mission Owner SRG Section 3.3.7 (Contract/SLA Requirements: availability-related security controls)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Reliable principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `MEASURE 2.7` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_approximate, locator_unverified`

### SRF-L5-ACQ-001: Model Transparency Card per DoDI 5000.90
- Canonical control identifier: `srf.control.defense.SRF-L5-ACQ-001` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that transparency_card_delivered evaluates to True (fixed boolean) on the per-model-version (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-model-version`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `MDS-03 (Model Documentation); MDS-04 (Model Documentation Requirements)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Traceable principle; LOE 3.2.1 (Product Toolkit: AI Data Cards and Model Cards with detailed instructions)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `GOVERN 1.6` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L5-OPS-002: Vendor Model Drift Disclosure SLA
- Canonical control identifier: `srf.control.defense.SRF-L5-OPS-002` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain drift_disclosure_sla_compliance_pct >= [defense-srf-l5-ops-002-param: tier_defined percentage] within the rolling-12-month (fixed duration) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`rolling-12-month`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `MDS-10 (Model Continuous Monitoring); STA-11 (Supply Chain Agreement Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Reliable principle; LOE 2.2.3 (guidance for monitoring AI system performance after fielding)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `MEASURE 2.8` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L5-ACQ-003: Model Artifact Signing and Bill of AI Materials
- Canonical control identifier: `srf.control.defense.SRF-L5-ACQ-003` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that boaim_current_and_signed evaluates to True (fixed boolean) on the annual (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `MDS-09 (Model Signing/Ownership Verification); MDS-08 (Model Integrity Checks)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SI.L2-3.14.3 (monitor security alerts and advisories and take action); SI.L3-3.14.1e (verify software integrity using root of trust mechanisms or cryptographic signatures - Level 3)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Traceable principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `Section 3.4.c(4) (software assurance and anti-counterfeit practices for mission-critical functions per DoDI 5200.44)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `3.14.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 5.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03: Supply Chain` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L5-OPS-004: Vulnerability Disclosure SLA and Patch Cadence
- Canonical control identifier: `srf.control.defense.SRF-L5-OPS-004` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain critical_vuln_patch_timeliness_pct >= [defense-srf-l5-ops-004-param: tier_defined percentage] within the rolling-90-day (fixed duration) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`rolling-90-day`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `TVM-07 (Vulnerability Remediation Schedule); TVM-09 (Vulnerability Management Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SI.L2-3.14.1 (identify, report, and correct system flaws in a timely manner)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Reliable principle; LOE 3.1.1 (standard AI contract language including immediate remediation methods)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.14.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.4` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L5-ACQ-005: Model Portability to Avoid Vendor Lock-In
- Canonical control identifier: `srf.control.defense.SRF-L5-ACQ-005` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that portability_plan_approved evaluates to [defense-srf-l5-acq-005-param: tier_defined boolean] on the per-contract (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-contract`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `2` (instrument identity only)
- Citation state: `Governable principle; LOE 3.1.3 (open architecture, data rights, and avoidance of proprietary lock-in)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `GOVERN 1.6` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L5-OPS-006: Re-Validation Trigger on Model Version Change
- Canonical control identifier: `srf.control.defense.SRF-L5-OPS-006` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that revalidation_completed_before_deployment evaluates to True (fixed boolean) on the per-model-version (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-model-version`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `MDS-10 (Model Continuous Monitoring)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Reliable principle; LOE 4.2.2 (continuous testing and validation consistent with iterative acquisition)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `Section 4.4.d (OTA testing of capability upgrades and alterations that materially change system performance after initial fielding)` -> `OT&E and LFT&E content superseded by DoDI 5000.98 (9 December 2024)`
- Citation state: `MANAGE 3.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_superseded_content, locator_approximate`

### SRF-L5-ACQ-007: Personnel Security Clearance for IL6 Model Infrastructure Access
- Canonical control identifier: `srf.control.defense.SRF-L5-ACQ-007` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain uncleared_il6_access_events == [defense-srf-l5-acq-007-param: tier_defined number] within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `IAM-16 (Authorization Mechanisms)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CSP SRG Section 4.1 (IL6 facility and personnel clearances authorized by DCSA); CSP SRG Section 5.5.2 (CSP Personnel Requirements)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PS.L2-3.9.1 (screen individuals prior to authorizing access); PS.L2-3.9.2 (protect CUI during and after personnel actions)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Responsible principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.9.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.6` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L5-ACQ-008: Supply Chain Risk Assessment for AI Components and Foundation Model Providers
- Canonical control identifier: `srf.control.defense.SRF-L5-ACQ-008` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that model_scrm_assessment_complete evaluates to True (fixed boolean) on the annual (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `STA-14 (Supply Chain Governance Review); STA-11 (Supply Chain Agreement Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `RA.L2-3.11.1 (periodic risk assessments); RA.L3-3.11.6e (assess, respond to, and monitor supply chain risks - Level 3)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Responsible principle; LOE 2.1.7 (AI security guidance leveraging supply chain security best practices)` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `Section 3.4.c(1)-(2) (foreign ownership, control, or influence in supplier risk management)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `3.11.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 5.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03: Supply Chain` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L1-OVR-011: Human Oversight Escalation Chain Documented and Rehearsed
- Canonical control identifier: `srf.control.defense.SRF-L1-OVR-011` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that oversight_escalation_chain_rehearsed evaluates to True (fixed boolean) on the annual (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-15 (Human supervision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Responsible principle; Governable principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `GOVERN 5.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L2-TEVV-009: Training and RAG Data Integrity Verification Before Deployment
- Canonical control identifier: `srf.control.defense.SRF-L2-TEVV-009` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that data_integrity_signoff_before_deployment evaluates to True (fixed boolean) on the per-system (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-system`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `DSP-23 (Data Integrity Check); DSP-21 (Data Poisoning Prevention & Detection)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `RA.L2-3.11.1 (periodic risk assessments)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Traceable principle; Reliable principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.11.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 2.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03: Supply Chain; LLM04: Data and Model Poisoning` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L2-OVR-010: AI Decision Log Human Review Cadence for High-Stakes Operations
- Canonical control identifier: `srf.control.defense.SRF-L2-OVR-010` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain decision_log_review_cadence_met >= [defense-srf-l2-ovr-010-param: tier_defined percentage] within the annual (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `GRC-15 (Human supervision); LOG-15 (Output Monitoring)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AU.L2-3.3.1 (audit logs enabling monitoring, analysis, and investigation); AU.L2-3.3.2 (trace actions to individual users)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Equitable principle; Traceable principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.3.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.5` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L3-TEVV-010: Red Team and Adversarial Robustness Test Before Deployment
- Canonical control identifier: `srf.control.defense.SRF-L3-TEVV-010` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that adversarial_robustness_assessment_complete evaluates to True (fixed boolean) on the per-system (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-system`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `MDS-06 (Adversarial Attack Analysis); TVM-06 (Penetration Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `RA.L2-3.11.2 (periodic vulnerability scanning); CA.L3-3.12.1e (penetration testing leveraging automated tools and subject matter experts - Level 3)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Reliable principle; Traceable principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `Section 3.5 (Cybersecurity T&E: cooperative vulnerability and penetration assessment and adversarial assessment)` -> `DoDI 5000.89 remains for non-OT&E/LFT&E segments; OT&E and LFT&E superseded by DoDI 5000.98 (9 December 2024)`
- Citation state: `Section 3.3.b(2) (periodic threat-representative adversarial assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `3.11.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.6` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM01: Prompt Injection` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L3-TEVV-011: Bias and Equitable Treatment Assessment Before Deployment
- Canonical control identifier: `srf.control.defense.SRF-L3-TEVV-011` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that bias_assessment_complete_before_ioc evaluates to True (fixed boolean) on the per-system (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-system`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-10 (AI Impact Assessment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Equitable principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `MEASURE 2.2` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L4-TEVV-011: Platform Security Configuration Validated Against CC SRG Baseline Before ATO
- Canonical control identifier: `srf.control.defense.SRF-L4-TEVV-011` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that cc_srg_baseline_validation_complete evaluates to True (fixed boolean) on the per-ATO-cycle (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-ATO-cycle`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Mission Owner SRG Section 2.3 (Security Assessment Information: required STIG and SRG assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CM.L2-3.4.1 (baseline configurations and system inventories); CM.L2-3.4.2 (security configuration settings); CA.L2-3.12.1 (periodic security control assessments)` -> `Phase II suspended July 13, 2026; Phase I self-assessment requirements remain`
- Citation state: `Reliable principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.4.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.2` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L4-OVR-012: Platform-Level Emergency Stop Capability Tested
- Canonical control identifier: `srf.control.defense.SRF-L4-OVR-012` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that emergency_stop_test_current evaluates to True (fixed boolean) on the annual (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `GRC-15 (Human supervision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Governable principle; Responsible principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `3.1.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 5.2` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified`

### SRF-L5-TEVV-009: Model Behavioral Baseline Documented Before Initial Deployment
- Canonical control identifier: `srf.control.defense.SRF-L5-TEVV-009` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that model_behavioral_baseline_documented evaluates to True (fixed boolean) on the per-model-version (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-model-version`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `MDS-03 (Model Documentation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Reliable principle; Traceable principle` -> `2022 pathway; treat as historical context while a January 2026 strategy is put into effect`
- Citation state: `Section 5.2 (DT&E Activities: characterize system capabilities, limitations, and deficiencies)` -> `DoDI 5000.89 remains for non-OT&E/LFT&E segments; OT&E and LFT&E superseded by DoDI 5000.98 (9 December 2024)`
- Citation state: `MEASURE 1.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

## Section 4. Enforcement and Exceptions
Threshold breaches trigger the stated breach_action or the organization's local override. Exceptions require documented approval.

## Section 5. Revision History
Maintained in organization-local overlays (`customer_local.revision_history`).
