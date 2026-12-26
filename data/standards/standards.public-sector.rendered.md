# Artificial Intelligence Shared Responsibility Framework Wave C Public Sector Controls Technical Standard

- Schema version: `0.5.0`
- Export kind: `public_canonical`
- Generation scope: Phase `2`, control sets `['public-sector']`
- Requirement count: `40`

## Section 1. Purpose
Specify measurable technical and operational requirements implementing organizational artificial intelligence (AI) policies.

## Section 2. Scope
Applies to artificial intelligence (AI) systems across the Wave C control set: public sector (40 controls).

## Section 3. Technical Standard Requirements

### SRF-L1-ACQ-001: AI Use-Case Inventory Completeness and Public Posting
- Canonical control identifier: `srf.control.public-sector.SRF-L1-ACQ-001` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_use_case_inventory_coverage_pct >= [public-sector-srf-l1-acq-001-param: tier_defined percentage] within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `2` (instrument identity only)
- Citation state: `Section 3(a)(v) (Update AI Use Case Inventories)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.1 (policies, processes, procedures, and practices across the organization); MAP 1.1 (context is established for the AI risk assessment)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_approximate, locator_unverified`

### SRF-L1-ACQ-002: High-Impact AI Designation with Named Designating Official
- Canonical control identifier: `srf.control.public-sector.SRF-L1-ACQ-002` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that high_impact_designation_documented evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-10 (AI Impact Assessment); GRC-06 (Governance Responsibility Model)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(a) (Determining High-Impact AI); Section 6 (categories presumed high-impact)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.2 (organizational teams document AI risk and benefit); MAP 2.1 (scientific findings, known and foreseeable impacts are characterized)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L1-ACQ-003: CAIO Appointment and AI Governance Board Charter Currency
- Canonical control identifier: `srf.control.public-sector.SRF-L1-ACQ-003` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that caio_and_governance_board_active evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-06 (Governance Responsibility Model)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 3(a)(i) (Chief AI Officers); Section 3(a)(ii) (Agency AI Governance Board)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.1 (policies, processes, procedures documented and in effect); GOVERN 2.1 (roles and responsibilities for AI risk management are designated)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L1-ACQ-004: M-25-21 Compliance Plan Currency
- Canonical control identifier: `srf.control.public-sector.SRF-L1-ACQ-004` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that compliance_plan_current evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-01 (Governance Program Policy and Procedures)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 3(b)(ii) (Develop Compliance Plans)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.1; GOVERN 4.1 (AI risk management is integrated into broader enterprise risk management)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L1-MON-005: Discontinuation and Waiver Process Readiness
- Canonical control identifier: `srf.control.public-sector.SRF-L1-MON-005` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that discontinuation_process_documented evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `2` (instrument identity only)
- Citation state: `Section 4(a)(i) (Implementing Risk Management Practices and Termination of Non-Compliant AI); Section 4(a)(ii) (Authorizing Waivers from Minimum Practices)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.4 (AI risk management frameworks are established for decommissioning); MANAGE 4.1 (post-deployment AI risks are monitored and tracked)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_approximate, locator_unverified`

### SRF-L1-OVR-006: Public Feedback Channel for High-Impact AI
- Canonical control identifier: `srf.control.public-sector.SRF-L1-OVR-006` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that public_feedback_channel_operational evaluates to True (fixed boolean) on the quarterly (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `2` (instrument identity only)
- Citation state: `Section 4(b)(vii) (Consult and Incorporate Feedback from End Users and the Public)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 4.2 (mechanisms are in place to collect and analyze feedback); GOVERN 6.1 (policies for engaging AI actors across life cycle)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_approximate, locator_unverified`

### SRF-L1-ACQ-007: AI Acquisition Contract Compliance with M-25-22
- Canonical control identifier: `srf.control.public-sector.SRF-L1-ACQ-007` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain m_25_22_contract_compliance_pct == 1.0 (fixed percentage) within the annual-review (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `STA-11 (Supply Chain Agreement Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(d)(iii) (Contract Terms); Section 4(c)(ii) (Protections Against Vendor Lock-In)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 5.1 (organizational risk policies include supply chain risk); GOVERN 5.2 (risk management frameworks include third-party AI providers)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L1-ACQ-010: Third-Party AI Vendor Register and Supply Chain Risk Assessment
- Canonical control identifier: `srf.control.public-sector.SRF-L1-ACQ-010` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that supply_chain_risk_assessment_current evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `STA-14 (Supply Chain Governance Review); STA-11 (Supply Chain Agreement Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 15: Service Provider Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `KSI-SCR-MIT (persistent supply chain risk identification and mitigation); KSI-SCR-MON (automated monitoring of third-party software for upstream vulnerabilities)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(d)(ii) (Opportunity and Risk Re-Evaluation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 5.1 (supply chain risk management); MAP 4.1 (risks from third-party AI enumerated)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L1-ACQ-008: AI Staff Training and Assessment Coverage
- Canonical control identifier: `srf.control.public-sector.SRF-L1-ACQ-008` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_staff_training_completion_pct >= [public-sector-srf-l1-acq-008-param: tier_defined percentage] within the annual-review (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `2` (instrument identity only)
- Citation state: `Section 4(b)(iv) (Ensure Adequate Human Training and Assessment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 3.1 (AI risk and benefit management is reflected in workforce and capacity planning); GOVERN 3.2 (AI risk awareness training is provided)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_approximate, locator_unverified`

### SRF-L1-MON-009: AI Governance Board Review Cadence for High-Impact Use Cases
- Canonical control identifier: `srf.control.public-sector.SRF-L1-MON-009` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that governance_board_review_on_cadence evaluates to True (fixed boolean) on the quarterly (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-01 (Governance Program Policy and Procedures)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 3(a)(ii) (Agency AI Governance Board); Section 4(b)(iii) (Conduct Ongoing Monitoring for Performance and Potential Adverse Impacts)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 2.2 (AI risk management accountability is maintained); MANAGE 4.1 (post-deployment AI risks are monitored)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L2-ACQ-001: Authority-to-Use Verification for Training and RAG Data
- Canonical control identifier: `srf.control.public-sector.SRF-L2-ACQ-001` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that training_rag_data_authority_verified evaluates to True (fixed boolean) on the per-ingestion (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-ingestion`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `DSP-20 (Data Provenance and Transparency)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(b)(ii) (Complete AI Impact Assessment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 3(d) (Protect IP Rights and Use of Government Data)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 2.2 (scientific rigor and data quality are characterized for intended context); MAP 3.5 (organizational risk tolerances are considered)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM04: Data and Model Poisoning` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L2-ACQ-002: Agency Data Egress Block to Commercial Model Training
- Canonical control identifier: `srf.control.public-sector.SRF-L2-ACQ-002` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that vendor_training_data_sharing_disabled evaluates to True (fixed boolean) on the per-onboarding-and-after-tos-changes (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-onboarding-and-after-tos-changes`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `KSI-CNA-ULN (logical networking enforces traffic flow controls)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 3(d)(iv) (Use of Government Data: contracts permanently prohibit training publicly or commercially available AI on nonpublic agency data absent consent)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 5.2 (risk management includes third-party AI providers and data practices); MAP 5.1 (likelihood of impacts on individuals is assessed)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM10: Unbounded Consumption` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L2-ACQ-003: PII and CUI Classification Coverage for AI-Accessible Data Stores
- Canonical control identifier: `srf.control.public-sector.SRF-L2-ACQ-003` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_accessible_data_store_classification_coverage_pct >= [public-sector-srf-l2-acq-003-param: tier_defined percentage] within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `DSP-04 (Data Classification); DSP-03 (Data Inventory)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `KSI-PIY-GIV (automated real-time inventories of information resources)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(b)(ii) (Complete AI Impact Assessment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 3(c) (Protect Privacy)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 2.2 (data quality and sensitivity characterized); MAP 5.1 (impacts on individuals assessed)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM02: Sensitive Information Disclosure` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L2-MON-004: Input Distribution Shift Monitoring (PSI)
- Canonical control identifier: `srf.control.public-sector.SRF-L2-MON-004` | Status: `draft_control`
- Layer: `L2` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain input_psi < [public-sector-srf-l2-mon-004-param: tier_defined number] within the rolling-30d (fixed duration) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`rolling-30d`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `MDS-10 (Model Continuous Monitoring)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(b)(iii) (Conduct Ongoing Monitoring for Performance and Potential Adverse Impacts)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.4 (AI risk treatments are tracked); MEASURE 2.5 (ongoing monitoring tracks fairness and performance)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM09: Misinformation` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, locator_approximate`

### SRF-L2-ACQ-005: AI Interaction Log Retention Compliance (NARA)
- Canonical control identifier: `srf.control.public-sector.SRF-L2-ACQ-005` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that ai_interaction_log_retention_compliant evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `KSI-MLA-LET (maintained list of logged event types); KSI-MLA-RVL (logs persistently reviewed and audited)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(b)(iii) (Conduct Ongoing Monitoring for Performance and Potential Adverse Impacts)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.3 (organizational policies include recordkeeping); MANAGE 4.1 (monitoring includes log completeness)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L2-MON-006: AI Output Accuracy Monitoring Against Human Baseline
- Canonical control identifier: `srf.control.public-sector.SRF-L2-MON-006` | Status: `draft_control`
- Layer: `L2` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_output_accuracy_delta_vs_baseline <= [public-sector-srf-l2-mon-006-param: tier_defined number] within the rolling-30d (fixed duration) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`rolling-30d`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `LOG-15 (Output Monitoring); MDS-10 (Model Continuous Monitoring)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(b)(iii) (Conduct Ongoing Monitoring for Performance and Potential Adverse Impacts)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.5 (ongoing monitoring tracks performance); MANAGE 2.4 (risk treatments tracked)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM09: Misinformation` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, locator_approximate`

### SRF-L2-MON-007: Bias and Disparate Impact Monitoring for Citizen-Facing Use Cases
- Canonical control identifier: `srf.control.public-sector.SRF-L2-MON-007` | Status: `draft_control`
- Layer: `L2` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain disparate_impact_ratio >= [public-sector-srf-l2-mon-007-param: tier_defined number] within the rolling-90d (fixed duration) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`rolling-90d`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-10 (AI Impact Assessment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(b)(ii) (Complete AI Impact Assessment); Section 4(b)(iii) (Conduct Ongoing Monitoring for Performance and Potential Adverse Impacts)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.2 (AI system trustworthiness characteristics are evaluated for relevant population groups); MEASURE 2.5 (ongoing monitoring tracks fairness)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, locator_approximate`

### SRF-L2-ACQ-008: FedRAMP Authorization Status Verification for AI Data Services
- Canonical control identifier: `srf.control.public-sector.SRF-L2-ACQ-008` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that fedramp_authorization_current evaluates to True (fixed boolean) on the quarterly (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments); STA-14 (Supply Chain Governance Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(e)(i) (Authorization To Operate Compliance)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 5.1 (supply chain risk management); MAP 1.5 (organizational risk tolerances for AI supply chain are established)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L3-VAL-001: Pre-Deployment Testing Coverage for High-Impact Use Cases
- Canonical control identifier: `srf.control.public-sector.SRF-L3-VAL-001` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that pre_deployment_test_plan_completed evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `AIS-05 (Application Security Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `KSI-CMT-VTD (automated testing and validation of changes)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(b)(i) (Conduct Pre-Deployment Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(d)(i) (Testing and Evaluation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.1 (approaches for evaluating AI system trustworthiness are established); MEASURE 2.6 (evaluations are completed and results documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM09: Misinformation; LLM05: Improper Output Handling` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L3-VAL-002: AI Impact Assessment Completion for High-Impact Use Cases
- Canonical control identifier: `srf.control.public-sector.SRF-L3-VAL-002` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that ai_impact_assessment_completed evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-10 (AI Impact Assessment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(b)(ii) (Complete AI Impact Assessment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 5.1 (likelihood of impacts on individuals is assessed); MAP 5.2 (practices for risk assessment are in use); MEASURE 2.6 (evaluations are completed and results documented)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L3-VAL-003: Prompt Injection Detection for Citizen-Facing AI Systems
- Canonical control identifier: `srf.control.public-sector.SRF-L3-VAL-003` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that prompt_injection_detection_deployed evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `AIS-08 (Input Validation); AIS-15 (Prompt Differentiation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(b)(i) (Conduct Pre-Deployment Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.1 (trustworthiness evaluation includes security); MEASURE 2.6` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM01: Prompt Injection` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, locator_approximate`

### SRF-L3-OVR-004: Human Oversight Gate for Adverse Citizen-Facing Decisions
- Canonical control identifier: `srf.control.public-sector.SRF-L3-OVR-004` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that human_oversight_gate_operational evaluates to True (fixed boolean) on the continuous (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-15 (Human supervision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(b)(v) (Provide Additional Human Oversight, Intervention, and Accountability)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 3.2 (AI risks are tracked and overseen by designated individuals); GOVERN 6.2 (policies for human oversight are established)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L3-OVR-005: Remedy and Appeal Mechanism Coverage
- Canonical control identifier: `srf.control.public-sector.SRF-L3-OVR-005` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that remedy_appeal_mechanism_documented evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `2` (instrument identity only)
- Citation state: `Section 4(b)(vi) (Offer Consistent Remedies or Appeals)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 3.2; GOVERN 6.2 (policies for human oversight and remedy)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_approximate, locator_unverified`

### SRF-L3-MON-006: Agentic Task Boundary Enforcement for Casework Automation
- Canonical control identifier: `srf.control.public-sector.SRF-L3-MON-006` | Status: `draft_control`
- Layer: `L3` | Accountable role: `agentic-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain agent_task_boundary_violations_per_session == 0 (fixed number) within the per-session (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-session`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `AIS-11 (Agents Security Boundaries); IAM-19 (Agent Access Restriction)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `KSI-CNA-DFP (strictly defined functionality and privileges)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(b)(v) (Provide Additional Human Oversight, Intervention, and Accountability)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 3.2; MEASURE 2.7 (AI system trustworthiness is evaluated for agentic contexts)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM02: Sensitive Information Disclosure; LLM06: Excessive Agency` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, locator_approximate`

### SRF-L3-VAL-007: Shared-Service AI Inheritance Chain Documentation
- Canonical control identifier: `srf.control.public-sector.SRF-L3-VAL-007` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that inheritance_chain_documented evaluates to True (fixed boolean) on the ato-renewal-cycle (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`ato-renewal-cycle`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `STA-14 (Supply Chain Governance Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `KSI-SCR-MIT (persistent supply chain risk identification and mitigation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 5.1 (supply chain risk includes shared-service providers); GOVERN 5.2` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified`

### SRF-L3-OVR-008: AI Output Explanation for Adverse Citizen Decisions
- Canonical control identifier: `srf.control.public-sector.SRF-L3-OVR-008` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that adverse_decision_explanation_provided evaluates to True (fixed boolean) on the per-decision (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-decision`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `Section 4(b)(vi) (Offer Consistent Remedies or Appeals)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 3(d)(v) (Documentation, Transparency, and Accessibility)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 3.2; GOVERN 6.2` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_approximate, locator_unverified`

### SRF-L4-ACQ-001: AI Service FedRAMP Authorization at Required Impact Level
- Canonical control identifier: `srf.control.public-sector.SRF-L4-ACQ-001` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that ai_service_fedramp_authorization_level_met evaluates to True (fixed boolean) on the per-onboarding-and-quarterly (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-onboarding-and-quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(e)(i) (Authorization To Operate Compliance)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 5.1 (supply chain risk management); MAP 1.5` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L4-ACQ-002: Guardrail Configuration Baseline and Change Control
- Canonical control identifier: `srf.control.public-sector.SRF-L4-ACQ-002` | Status: `draft_control`
- Layer: `L4` | Accountable role: `agentic-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that guardrail_baseline_documented_and_change_controlled evaluates to True (fixed boolean) on the continuous (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `TVM-11 (Guardrails)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `KSI-SVC-ACM (automated configuration management); KSI-CMT-RMV (version-controlled change deployment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(b)(i) (Conduct Pre-Deployment Testing); Section 4(b)(iii) (Conduct Ongoing Monitoring for Performance and Potential Adverse Impacts)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 1.3 (responses to AI risks are selected); MEASURE 2.6` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM07: System Prompt Leakage; LLM06: Excessive Agency` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, locator_approximate`

### SRF-L4-ACQ-003: Gateway Authentication and Authorization for AI API Access
- Canonical control identifier: `srf.control.public-sector.SRF-L4-ACQ-003` | Status: `draft_control`
- Layer: `L4` | Accountable role: `agentic-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that ai_api_gateway_enforced evaluates to True (fixed boolean) on the continuous (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `IAM-14 (Strong Authentication); IAM-16 (Authorization Mechanisms)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 6: Access Control Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `KSI-IAM-JIT (least-privileged, role- and attribute-based, just-in-time authorization); KSI-IAM-SNU (secure authentication for non-user accounts)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 5.1 (supply chain access controls); MAP 1.5` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM04: Data and Model Poisoning; LLM02: Sensitive Information Disclosure` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified`

### SRF-L4-MON-004: CUI Encryption and Access Monitoring for AI Workloads
- Canonical control identifier: `srf.control.public-sector.SRF-L4-MON-004` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that cui_encryption_and_access_logging_compliant evaluates to True (fixed boolean) on the continuous (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `CEK-03 (Data Encryption, including in-use); LOG-10 (Encryption Monitoring and Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 3: Data Protection` -> `Register entry treated as current; no reviewed state row`
- Citation state: `KSI-SVC-SIN (information encrypted or otherwise secured); KSI-MLA-RVL (logs persistently reviewed and audited)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.5 (ongoing monitoring tracks security controls); MAP 1.5` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM02: Sensitive Information Disclosure` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified`

### SRF-L4-MON-005: Audit Log Completeness Aligned to FedRAMP 20x KSI Evidence
- Canonical control identifier: `srf.control.public-sector.SRF-L4-MON-005` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain audit_log_completeness_pct >= [public-sector-srf-l4-mon-005-param: tier_defined percentage] within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `LOG-03 (Security Monitoring and Alerting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 8: Audit Log Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `KSI-MLA-LET (maintained list of logged event types); KSI-MLA-OSM (SIEM or similar persistently reviewed)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.5 (ongoing monitoring includes audit capabilities); MANAGE 4.1` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified`

### SRF-L4-MON-006: Model Serving Availability SLA for Mission-Critical Use Cases
- Canonical control identifier: `srf.control.public-sector.SRF-L4-MON-006` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain model_serving_availability_pct >= [public-sector-srf-l4-mon-006-param: tier_defined number] within the rolling-30d (fixed duration) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`rolling-30d`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `KSI-CNA-RVP (denial of service protection persistently reviewed)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(b)(iii) (Conduct Ongoing Monitoring for Performance and Potential Adverse Impacts)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(d)(iii)(F) (Vendor Performance Requirements)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.4 (risk treatments are tracked); MEASURE 2.5` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM10: Unbounded Consumption` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified, locator_approximate`

### SRF-L4-VAL-007: Security Control Inheritance Verification at ATO Boundary
- Canonical control identifier: `srf.control.public-sector.SRF-L4-VAL-007` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that ato_crm_completed_for_ai_controls evaluates to True (fixed boolean) on the per-ato (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-ato`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `KSI-SCR-MIT (persistent supply chain risk identification and mitigation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(b)(i) (Conduct Pre-Deployment Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 5.1 (supply chain risk); GOVERN 5.2` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L4-MON-008: Continuous Vulnerability Scanning for AI Platform Components
- Canonical control identifier: `srf.control.public-sector.SRF-L4-MON-008` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain critical_high_vuln_remediation_within_sla_pct == 1.0 (fixed percentage) within the continuous-monitoring-cycle (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous-monitoring-cycle`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `TVM-07 (Vulnerability Remediation Schedule); TVM-09 (Vulnerability Management Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 7: Continuous Vulnerability Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `KSI-SCR-MON (automated monitoring of third-party software for upstream vulnerabilities); KSI-CNA-MAT (minimal attack surface persistently reviewed)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.4 (risk treatments tracked); MEASURE 2.5` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM09: Misinformation; LLM04: Data and Model Poisoning` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified`

### SRF-L5-ACQ-001: Model Documentation Completeness per M-25-22 Transparency Terms
- Canonical control identifier: `srf.control.public-sector.SRF-L5-ACQ-001` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that model_documentation_complete evaluates to True (fixed boolean) on the per-contract (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-contract`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `MDS-03 (Model Documentation); MDS-04 (Model Documentation Requirements)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 3(d)(v) (Documentation, Transparency, and Accessibility); Section 4(c)(i) (AI Use Transparency Requirements)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 5.2 (third-party AI provider transparency); MAP 4.1 (risks of receiving AI from third parties are enumerated)` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L5-MON-002: Vendor Performance and Drift Disclosure SLA
- Canonical control identifier: `srf.control.public-sector.SRF-L5-MON-002` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that vendor_drift_disclosure_within_sla evaluates to True (fixed boolean) on the contract-review-cycle (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`contract-review-cycle`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `MDS-10 (Model Continuous Monitoring); STA-11 (Supply Chain Agreement Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(b)(iii) (Conduct Ongoing Monitoring for Performance and Potential Adverse Impacts)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(d)(iii)(E) (Ongoing Testing and Monitoring); Section 4(d)(iii)(F) (Vendor Performance Requirements)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.4 (risk treatments tracked); MAP 4.1` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

### SRF-L5-ACQ-003: Model Artifact Signing and Provenance Verification
- Canonical control identifier: `srf.control.public-sector.SRF-L5-ACQ-003` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that model_artifact_signature_verified evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `MDS-09 (Model Signing/Ownership Verification); MDS-08 (Model Integrity Checks)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `KSI-SVC-VRI (cryptographic validation of resource integrity)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 5.1 (supply chain risk management includes artifact integrity); MAP 4.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM04: Data and Model Poisoning` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified`

### SRF-L5-MON-004: Vendor Vulnerability Disclosure SLA
- Canonical control identifier: `srf.control.public-sector.SRF-L5-MON-004` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that vendor_vuln_disclosure_within_sla evaluates to True (fixed boolean) on the continuous (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `TVM-07 (Vulnerability Remediation Schedule); TVM-09 (Vulnerability Management Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `KSI-PIY-RVD (vulnerability disclosure program effectiveness persistently reviewed)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.4 (risk treatments tracked); GOVERN 5.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM04: Data and Model Poisoning` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, mapping_pending, locator_unverified`

### SRF-L5-ACQ-005: Model Portability Evidence for Vendor Lock-In Avoidance
- Canonical control identifier: `srf.control.public-sector.SRF-L5-ACQ-005` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that model_portability_evidence_on_file evaluates to True (fixed boolean) on the per-contract (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-contract`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `2` (instrument identity only)
- Citation state: `Section 4(c)(ii) (Protections Against Vendor Lock-In); Section 4(d)(iii)(C) (Vendor Lock-In Protections)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 5.1 (supply chain risk includes lock-in); MAP 4.1` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_approximate, locator_unverified`

### SRF-L5-MON-006: AI Model Version Change Notification and Re-Validation Trigger
- Canonical control identifier: `srf.control.public-sector.SRF-L5-MON-006` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that model_version_change_revalidation_completed evaluates to True (fixed boolean) on the per-model-version-change (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-model-version-change`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `MDS-10 (Model Continuous Monitoring)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `KSI-CMT-LMC (modifications logged and monitored)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(b)(iii) (Conduct Ongoing Monitoring for Performance and Potential Adverse Impacts)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(d)(iii)(G) (New Feature Notification)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.4 (post-deployment risk tracking); MEASURE 2.6` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `cosais` `TBD: COSIS NISTIR 8605 and 8605A initial public drafts dated December 11, 2026 (csrc.nist.gov/pubs/ir/8605/ipd and csrc.nist.gov/pubs/ir/8605/a/ipd). Public comments close February 12, 2027. Overlay control IDs stay unbound until comment resolution. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

## Section 4. Enforcement and Exceptions
Threshold breaches trigger the stated breach_action or the organization's local override. Exceptions require documented approval.

## Section 5. Revision History
Maintained in organization-local overlays (`customer_local.revision_history`).
