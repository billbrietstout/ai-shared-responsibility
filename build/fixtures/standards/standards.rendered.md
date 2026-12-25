# Artificial Intelligence Shared Responsibility Framework Phase 1 Common Controls Technical Standard

- Schema version: `0.5.0`
- Export kind: `public_canonical`
- Generation scope: Phase `1`, control sets `['common']` (286 sector controls remain in Phase 2)
- Requirement count: `41`

## Section 1. Purpose
Specify measurable technical and operational requirements implementing organizational artificial intelligence (AI) policies.

## Section 2. Scope
Applies to artificial intelligence (AI) systems across the Phase 1 common control set (41 controls). Sector controls (286 controls) remain in Phase 2.

## Section 3. Technical Standard Requirements

### SRF-COM-L1-001: Acceptable Use Policy Acknowledgment by AI System Users
- Canonical control identifier: `srf.control.common.SRF-COM-L1-001` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-users`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain aup_user_acknowledgment_currency >= [srf-com-l1-001-param: tier_defined percentage] within the annual-review (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)
- Citation state: `GRC-09 (Acceptable Use of the AI Service)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), E010` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 4 (AI literacy; requires providers and deployers to take measures to support AI literacy; sets no required level)` -> `Article in force (Articles 4, 51, 52, 53)`
- Citation state: `AIR-OP-018 (Model Overreach / Expanded Use)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 27001:2022, Clause 7.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Clause 7.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.2 (trustworthy AI characteristics are integrated into policies)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirement 12.6.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC1.1, CC5.3` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-COM-L1-002: AI Use Within the Acceptable Use Policy
- Canonical control identifier: `srf.control.common.SRF-COM-L1-002` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-users`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_use_conformance_review_coverage >= [srf-com-l1-002-param: tier_defined percentage] within the annual-review (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `GRC-09 (Acceptable Use of the AI Service)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), C004, E010` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 26 (deployer obligations; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-OP-018 (Model Overreach / Expanded Use)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.3.3 and A.9.4` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.2 (trustworthy AI characteristics are integrated into policies); MANAGE 4.3 (incidents and errors are communicated to relevant AI actors, including affected communities)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC1.1, CC5.1, CC5.3, PI1.4` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L1-003: Acceptable Use Policy Issued, Versioned, and Reviewed
- Canonical control identifier: `srf.control.common.SRF-COM-L1-003` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that aup_issued_versioned_and_reviewed evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)
- Citation state: `GRC-09 (Acceptable Use of the AI Service)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), E010, E013, E017` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 26 (deployer obligations; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.5.1, A.5.37; Clauses 5.2, 7.5.1, 7.5.2, 7.5.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Clause 5.2 and Annex A, A.2.2 and A.2.4` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, AC-1, AT-1, AU-1, CA-1, CM-1, CP-1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.2 (trustworthy AI characteristics are integrated into policies); GOVERN 1.4 (the risk management process and its outcomes are set through transparent policies and procedures); GOVERN 1.5 (ongoing monitoring and periodic review of the risk management process are planned)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 1.1.1, 2.1.1, 3.1.1, 4.1.1, 5.1.1, 6.1.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC1.2, CC1.4, CC2.2, CC5.3` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L1-004: AI Use-Case and System Inventory with Risk Tier
- Canonical control identifier: `srf.control.common.SRF-COM-L1-004` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_inventory_entry_completeness >= [srf-com-l1-004-param: tier_defined percentage] within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `11` (instrument identity only)
- Citation state: `GRC-02 (Risk Management Program)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), C001, E013` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 6 (classification of high-risk AI systems; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 49 (registration; where in scope)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Annex III (high-risk use cases; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.5.9` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Clause 6.1.2 and Annex A, A.4.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, CM-8` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.6 (mechanisms are in place to inventory AI systems); MAP 1.5 (organizational risk tolerances are determined and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 6.3.2, 9.5.1, 11.2, 11.2.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC1.3, CC2.1, CC3.1, CC6.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate, effective_date_unconfirmed`

### SRF-COM-L1-005: AI Governance Body, Named Accountable Executive, and Risk Appetite
- Canonical control identifier: `srf.control.common.SRF-COM-L1-005` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that governance_body_executive_and_appetite_current evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)
- Citation state: `GRC-06 (Governance Responsibility Model); GRC-02 (Risk Management Program)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), C001, E004` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 17 (quality management system; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.5.2; Clauses 5.1, 5.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Clauses 5.1, 5.3, and 9.3, and Annex A, A.3.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, PL-9, PM-2, PM-6, PM-29` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 2.1 (roles, responsibilities, and lines of communication for AI risk are documented); GOVERN 2.3 (executive leadership takes responsibility for decisions about AI risk)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 1.1.2, 2.1.2, 3.1.2, 4.1.2, 5.1.2, 6.1.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC1.1, CC1.3, CC1.4, CC5.3` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L1-006: Third-Party AI Supplier Register, Due Diligence, and Contract Terms
- Canonical control identifier: `srf.control.common.SRF-COM-L1-006` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_supplier_register_coverage >= [srf-com-l1-006-param: tier_defined percentage] within the annual-review (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `12` (instrument identity only)
- Citation state: `STA-14 (Supply Chain Governance Review); STA-11 (Supply Chain Agreement Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), E006, E009` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 15: Service Provider Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 25 (responsibilities along the AI value chain; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-007 (Legal and Contractual Frameworks for AI Systems)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.5.19, A.5.20, A.5.21, A.5.22, A.8.30` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.10.2 and A.10.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, SA-4, SA-9(1), SR-2, SR-2(1), SR-3(3)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 6.1 (policies address AI risks associated with third-party entities); GOVERN 6.2 (contingency processes cover failures or incidents in third-party AI systems); MAP 4.1 (legal risks of AI components, including third-party data and software, are mapped)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03: Supply Chain` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 8.2.3, 12.8, 12.8.1, 12.9, 12.9.1, 12.9.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC1.1, CC2.3, CC9.1, CC9.2` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L1-007: AI Impact Assessment Before Deployment and on Material Change
- Canonical control identifier: `srf.control.common.SRF-COM-L1-007` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain impact_assessment_before_go_live_coverage >= [srf-com-l1-007-param: tier_defined percentage] within the per-deployment (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)
- Citation state: `GRC-10 (AI Impact Assessment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), C001, E012, E013` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 27 (fundamental rights impact assessment for deployers; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.5.33` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Clauses 6.1.4 and 8.4, and Annex A, A.5.2 to A.5.5` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, RA-8` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 1.1 (the intended purpose, context of use, and prospective settings of the AI system are understood and documented); MAP 5.1 (the likelihood and magnitude of each identified impact are identified and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirement A3.2.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC1.3, CC3.2, CC5.2, PI1.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L1-008: AI Incident Response and Reporting
- Canonical control identifier: `srf.control.common.SRF-COM-L1-008` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_incident_deadline_adherence >= [srf-com-l1-008-param: tier_defined percentage] within the annual (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)
- Citation state: `LOG-13 (Failures and Anomalies Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), E001, E002, E003` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 73 (reporting of serious incidents; where in scope)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.5.24, A.6.8` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Clause 10.2 and Annex A, A.8.4` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, IR-6` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 4.1 (post-deployment monitoring plans are implemented, including incident response and recovery); MANAGE 4.3 (incidents and errors are communicated to relevant AI actors, including affected communities)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 10.7, 10.7.1, 10.7.2, 10.7.3, 12.10, A3.5` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC2.2, CC2.3, CC7.3, CC7.4` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, effective_date_unconfirmed, locator_approximate`

### SRF-COM-L1-009: AI Training and Literacy by Role
- Canonical control identifier: `srf.control.common.SRF-COM-L1-009` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_role_training_currency >= [srf-com-l1-009-param: tier_defined percentage] within the annual (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `Article 4 (AI literacy, as amended; consolidated text of July 27, 2026; requires providers and deployers to take measures to support AI literacy and sets no required level)` -> `Article in force (Articles 4, 51, 52, 53)`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.5.4, A.6.3; Clause 7.4` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Clauses 7.2 and 7.3, and Annex A, A.4.6` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, AT-2, AT-3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 2.2 (personnel and partners receive AI risk management training for their duties)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 1.1.2, 8.3.8, 9.5.1, 12.6, 12.6.1, 12.6.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC1.4, CC2.2, CC5.3` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_approximate, locator_unverified`

### SRF-COM-L1-010: AI Change Management, Monitoring Plan, and Decommission
- Canonical control identifier: `srf.control.common.SRF-COM-L1-010` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_lifecycle_control_coverage >= [srf-com-l1-010-param: tier_defined percentage] within the annual-review (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `10` (instrument identity only)
- Citation state: `MDS-10 (Model Continuous Monitoring); GRC-01 (Governance Program Policy and Procedures)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), C008, E008, E013` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 43 (conformity assessment of substantially modified systems; where in scope)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Article 72 (post-market monitoring; where in scope)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.8.19, A.8.32; Clause 6.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Clause 6.3 and Annex A, A.6.2.6` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, CM-3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.7 (processes are in place for decommissioning and phasing out AI systems safely); MANAGE 4.1 (post-deployment monitoring plans are implemented, including change management and decommissioning)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 1.2.2, 6.5, 6.5.1, 6.5.2, 6.5.3, 12.4.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC2.2, CC3.4, CC6.8, CC8.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, effective_date_unconfirmed, locator_approximate`

### SRF-COM-L2-001: Training, Fine-Tuning, and RAG Data Provenance and Authority to Use
- Canonical control identifier: `srf.control.common.SRF-COM-L2-001` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain dataset_provenance_record_coverage >= [srf-com-l2-001-param: tier_defined percentage] within the annual-review (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `10` (instrument identity only)
- Citation state: `DSP-20 (Data Provenance and Transparency)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), A001, A007` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (data and data governance; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-RC-023 (Intellectual Property and Copyright)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.5.21` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.7.3 and A.7.5` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, PM-22, SA-10(5), SI-18, SR-4, SR-4(1), SR-4(2)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 4.1 (legal and technology risks of third-party data are mapped); GOVERN 6.1 (third-party policies are in place)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03: Supply Chain` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), C1.1, C1.2, CC2.1, CC3.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L2-002: Classification and Labeling of AI-Accessible Data
- Canonical control identifier: `srf.control.common.SRF-COM-L2-002` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_accessible_store_label_coverage >= [srf-com-l2-002-param: tier_defined percentage] within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `12` (instrument identity only)
- Citation state: `DSP-04 (Data Classification); DSP-03 (Data Inventory)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), A001, A006` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 3: Data Protection` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (data and data governance; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-006 (Data Quality & Classification/Sensitivity)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.5.9, A.5.12` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, PM-23, PM-24` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.10 (privacy risk is examined and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM02: Sensitive Information Disclosure` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 9.4.2, A3.2.5` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), C1.1, CC1.2, CC2.1, CC6.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L2-003: Data Quality, Representativeness, and Bias Assessment
- Canonical control identifier: `srf.control.common.SRF-COM-L2-003` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain data_quality_and_bias_assessment_currency >= [srf-com-l2-003-param: tier_defined percentage] within the annual (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `DSP-24 (Data Differentiation and Relevance)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (data and data governance, including examination for bias; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-OP-019 (Data Quality and Drift)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.7.4, A.7.6, and A.5.4` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, PM-22, SI-18, SI-18(1)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 2.3 (data collection and selection considerations are documented); MEASURE 2.11 (fairness and bias are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC2.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L2-004: Input and Data Drift Monitoring
- Canonical control identifier: `srf.control.common.SRF-COM-L2-004` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain input_drift_score <= [srf-com-l2-004-param: tier_defined number] within the [srf-com-l2-004-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`unverified_proposal`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `MDS-10 (Model Continuous Monitoring)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), C008, E015` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 72 (post-market monitoring; where in scope)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `AIR-OP-019 (Data Quality and Drift); AIR-DET-004 (AI System Observability)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.6.2.6` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.4 (the deployed AI system is monitored for changes); MANAGE 4.1 (post-deployment monitoring plans are implemented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC2.1, CC3.2, CC7.2, CC7.3` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_unverified_proposal, locator_unverified, effective_date_unconfirmed, locator_approximate`

### SRF-COM-L2-005: AI Decision and Interaction Log Retention
- Canonical control identifier: `srf.control.common.SRF-COM-L2-005` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_log_retention_compliance >= [srf-com-l2-005-param: tier_defined percentage] within the annual-review (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `AIUC-1 (October 2026), E015` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 12 (record-keeping; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 26 (deployer obligations, including log retention; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.6.2.8` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, AU-11` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.8 (risks associated with transparency and accountability are examined and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 10.5, 10.5.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), C1.2, CC2.1, P4.2, PI1.5` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L2-006: Data Boundary, Minimization, and Egress Control
- Canonical control identifier: `srf.control.common.SRF-COM-L2-006` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain data_boundary_verification_currency >= [srf-com-l2-006-param: tier_defined percentage] within the annual (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `11` (instrument identity only)
- Citation state: `DSP-04 (Data Classification)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), A001, A003, A005, A006` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (data and data governance, including data minimization; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 5 (principles for processing personal data, including purpose limitation and data minimization; where in scope)` -> `GDPR in force; Digital Omnibus proposals are not law`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.5.14, A.8.3, A.8.12, A.8.20, A.8.21` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, AC-4, SC-7, SI-4(18)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.10 (privacy risk is examined and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM02: Sensitive Information Disclosure` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 1.3.3, 1.4, 1.4.1, 1.4.2, 11.5.1, A3.2.6` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC6.1, CC6.6, CC6.7, CC6.8` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L2-007: Poisoning Checks Before Training, Fine-Tuning, or RAG Ingestion
- Canonical control identifier: `srf.control.common.SRF-COM-L2-007` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ingestion_poisoning_check_coverage >= [srf-com-l2-007-param: tier_defined percentage] within the per-system (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-system`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `DSP-21 (Data Poisoning Prevention & Detection)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), B001, B002` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (accuracy, robustness, and cybersecurity, including measures against data poisoning; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM04: Data and Model Poisoning` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC2.3, CC4.1, CC4.2, CC6.6` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L2-008: Runtime Protection of RAG Stores, Agent Memory, and Context Stores
- Canonical control identifier: `srf.control.common.SRF-COM-L2-008` | Status: `draft_control`
- Layer: `L2` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain runtime_store_protection_coverage >= [srf-com-l2-008-param: tier_defined percentage] within the per-system (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-system`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `11` (instrument identity only)
- Citation state: `AIS-14 (AI Cache Protection); DSP-23 (Data Integrity Check)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), A003, A005, B008` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (accuracy, robustness, and cybersecurity; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-SEC-027 (Agent State Persistence Poisoning)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.8.24` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, SC-13, SC-28, SC-28(1)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM08: Vector and Embedding Weaknesses` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 3.3.2, 3.5, 8.3.2, 9.4` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC5.2, CC6.1, CC6.3, CC6.7` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L3-001: Prompt Injection Defense and Detection
- Canonical control identifier: `srf.control.common.SRF-COM-L3-001` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain prompt_injection_defense_coverage >= [srf-com-l3-001-param: tier_defined percentage] within the [srf-com-l3-001-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)
- Citation state: `AIS-08 (Input Validation); AIS-15 (Prompt Differentiation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), B001, B002, B005` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (accuracy, robustness, and cybersecurity; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-SEC-010 (Prompt Injection); AIR-PREV-003 (User/App/Model Firewalling/Filtering); AIR-DET-004 (AI System Observability)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, SI-10(6)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM01: Prompt Injection` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC2.3, CC4.1, CC4.2, CC6.6` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L3-002: Agent Task Boundary and Tool-Execution Authorization
- Canonical control identifier: `srf.control.common.SRF-COM-L3-002` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain agent_scope_and_tool_check_coverage >= [srf-com-l3-002-param: tier_defined percentage] within the per-deployment (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)
- Citation state: `AIS-11 (Agents Security Boundaries); IAM-19 (Agent Access Restriction)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), A003, B006, D003` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 14 (human oversight; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 15 (accuracy, robustness, and cybersecurity; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-018 (Agent Authority Least Privilege Framework); AIR-SEC-024 (Agent Action Authorization Bypass); AIR-SEC-025 (Tool Chain Manipulation and Injection)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 3.2 (policies define human-AI configurations and oversight); MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM06: Excessive Agency` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC5.1, CC6.1, CC6.3, P4.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L3-003: Human Oversight Gate for High-Impact Outputs and Actions
- Canonical control identifier: `srf.control.common.SRF-COM-L3-003` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain high_impact_approval_coverage >= [srf-com-l3-003-param: tier_defined percentage] within the annual (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `GRC-15 (Human supervision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), C007, C009` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 14 (human oversight; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.9.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 3.2 (policies define human-AI configurations and oversight); MAP 3.5 (processes for human oversight are assessed)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), PI1.1, PI1.3` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L3-004: Operator Override and Stop Capability, Tested
- Canonical control identifier: `srf.control.common.SRF-COM-L3-004` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain stop_test_coverage >= [srf-com-l3-004-param: tier_defined percentage] within the annual (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `GRC-15 (Human supervision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), C009` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 14 (human oversight; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.4 (mechanisms are in place to disengage systems that deviate from intended use)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), PI1.1, PI1.3` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L3-005: Explanation, Notice, and Appeal for Adverse Decisions
- Canonical control identifier: `srf.control.common.SRF-COM-L3-005` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain adverse_decision_notice_and_appeal_coverage >= [srf-com-l3-005-param: tier_defined percentage] within the annual-review (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `GRC-15 (Human supervision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), C009, E016, E017` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 13 (transparency and provision of information; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 86 (right to explanation of individual decision-making; where in scope)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.8.2 and A.8.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.9 (the AI model is explained, validated, and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC2.2, CC2.3, CC6.1, PI1.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, no_modal_verb, locator_unverified, cites_pending_instrument, locator_approximate, effective_date_unconfirmed`

### SRF-COM-L3-006: Output Filtering and Content Safety
- Canonical control identifier: `srf.control.common.SRF-COM-L3-006` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain output_filter_measurement_coverage >= [srf-com-l3-006-param: tier_defined percentage] within the [srf-com-l3-006-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)
- Citation state: `AIS-09 (Output Validation); TVM-11 (Guardrails)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), C003, C004, C006` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (accuracy, robustness, and cybersecurity; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-003 (User/App/Model Firewalling/Filtering)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, SI-15` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.6 (safety risks are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM05: Improper Output Handling` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC5.1, CC6.8, PI1.4` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, no_modal_verb, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L3-007: Pre-Deployment Testing, Red Teaming, and Adversarial Robustness
- Canonical control identifier: `srf.control.common.SRF-COM-L3-007` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain pre_deployment_test_coverage >= [srf-com-l3-007-param: tier_defined percentage] within the per-deployment (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `10` (instrument identity only)
- Citation state: `AIS-05 (Application Security Testing); MDS-06 (Adversarial Attack Analysis); TVM-06 (Penetration Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), B001, C002, C010, D004` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (risk management system; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 15 (accuracy, robustness, and cybersecurity; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.6.2.4` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, CA-8, CA-8(2)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.1 (approaches for evaluating AI system trustworthiness are established); MEASURE 2.7 (security and resilience are evaluated and documented); MAP 2.3 (scientific integrity and TEVV considerations are identified and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM01: Prompt Injection` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 11.4, 11.4.1, 11.4.2, 11.4.3, 11.4.4, 11.4.5` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC2.3, CC3.2, CC4.1, CC4.2` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, no_modal_verb, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L3-008: AI Interaction Disclosure and Content Labeling
- Canonical control identifier: `srf.control.common.SRF-COM-L3-008` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_disclosure_and_label_coverage >= [srf-com-l3-008-param: tier_defined percentage] within the per-system (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-system`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `AIUC-1 (October 2026), E016, E017` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.8.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.8 (risks associated with transparency and accountability are examined and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC2.2, CC2.3, CC6.1` -> `Register entry treated as current; no reviewed state row`
- mapping pending: `eu_ai_act` `Unmatched (no obligation record for the transparency duty named in the control text; no obligation id is assigned)`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, no_modal_verb, locator_unverified, locator_approximate`

### SRF-COM-L4-001: Model gateway authentication and authorization, including agent identities
- Canonical control identifier: `srf.control.common.SRF-COM-L4-001` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain model_endpoint_auth_coverage >= [srf-com-l4-001-param: tier_defined percentage] within the [srf-com-l4-001-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `12` (instrument identity only)
- Citation state: `IAM-14 (Strong Authentication); IAM-16 (Authorization Mechanisms)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), B006, B007` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 6: Access Control Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (accuracy, robustness, and cybersecurity; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-012 (Role-Based Access Control for AI Data); AIR-DET-004 (AI System Observability)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.5.15, A.5.17, A.5.18` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, IA-4, IA-4(4), IA-5, IA-5(1)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-63B-4 (volume level; section IDs not verified)` -> `NIST SP 800-63-4 current; supersedes SP 800-63-3`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 7.1, 7.2, 7.2.1, 7.3, 7.3.1, 8.3.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC5.1, CC5.2, CC6.1, CC6.6` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L4-002: Guardrail configuration baseline, change control, and bypass monitoring
- Canonical control identifier: `srf.control.common.SRF-COM-L4-002` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain guardrail_baseline_change_and_bypass_coverage >= [srf-com-l4-002-param: tier_defined percentage] within the [srf-com-l4-002-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `11` (instrument identity only)
- Citation state: `TVM-11 (Guardrails)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), C003, C004, C005` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 4: Secure Configuration of Enterprise Assets and Software` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (accuracy, robustness, and cybersecurity; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-017 (AI Firewall Implementation and Management); AIR-PREV-003 (User/App/Model Firewalling/Filtering); AIR-DET-004 (AI System Observability)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.8.3, A.8.9, A.8.12, A.8.19, A.8.32; Clause 6.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, CM-3, CM-9` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.6 (safety risks are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 1.2.2, 2.1, 2.2, 6.5, 6.5.1, 8.5` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC2.2, CC3.4, CC7.1, CC8.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L4-003: Audit logging and runtime anomaly monitoring
- Canonical control identifier: `srf.control.common.SRF-COM-L4-003` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_request_log_and_alert_review_coverage >= [srf-com-l4-003-param: tier_defined percentage] within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `10` (instrument identity only)
- Citation state: `LOG-03 (Security Monitoring and Alerting); LOG-13 (Failures and Anomalies Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), B002, C008, E015` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 8: Audit Log Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 12 (record-keeping; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.8.15, A.8.16` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.6.2.8` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, AC-2(12), AU-2, AU-3, SI-4` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.4 (the deployed AI system is monitored for changes); MEASURE 2.8 (risks associated with transparency and accountability are examined and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 10.1, 10.4.3, 10.7, 10.7.1, 10.7.2, 10.7.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC2.1, CC3.2, CC7.2, PI1.4` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L4-004: Encryption of AI data and model weights at rest and in transit
- Canonical control identifier: `srf.control.common.SRF-COM-L4-004` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_data_and_weight_encryption_coverage >= [srf-com-l4-004-param: tier_defined percentage] within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `11` (instrument identity only)
- Citation state: `CEK-03 (Data Encryption, including in-use); LOG-10 (Encryption Monitoring and Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), B008, E005` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 3: Data Protection` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (accuracy, robustness, and cybersecurity; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.5.14, A.8.24, A.8.26` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, IA-13(1), SC-8, SC-8(1), SC-13, SC-28, SC-28(1)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented); MEASURE 2.10 (privacy risk is examined and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM02: Sensitive Information Disclosure` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 4.2, 4.2.1, 8.3.2, A2.1, A2.1.1, A2.1.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), C1.1, CC5.2, CC6.1, CC6.7` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L4-005: Model serving availability and capacity target
- Canonical control identifier: `srf.control.common.SRF-COM-L4-005` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain serving_availability_capacity_and_failover_coverage >= [srf-com-l4-005-param: tier_defined percentage] within the monthly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`monthly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `Article 15 (accuracy, robustness, and cybersecurity; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.8.6` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.4.5` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, SC-5` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM10: Unbounded Consumption` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), A1.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, cites_pending_instrument, locator_approximate, locator_unverified`

### SRF-COM-L4-006: Model artifact integrity verification at load
- Canonical control identifier: `srf.control.common.SRF-COM-L4-006` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-model-serving`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain signed_safe_artifact_load_coverage >= [srf-com-l4-006-param: tier_defined percentage] within the per-load (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-load`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `10` (instrument identity only)
- Citation state: `MDS-08 (Model Integrity Checks); MDS-09 (Model Signing/Ownership Verification)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), B008` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (accuracy, robustness, and cybersecurity; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-SEC-008 (Tampering With the Foundational Model)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, CM-14, SA-9(7), SI-4(24), SI-7(15), SR-10, SR-11` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03: Supply Chain; LLM04: Data and Model Poisoning` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 10.3.4, 10.4, 11.5, 11.5.2, 11.6.1` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC5.2, CC6.1, CC6.8, CC7.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L4-007: Model version pinning, staged rollout, and rollback
- Canonical control identifier: `srf.control.common.SRF-COM-L4-007` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-model-serving`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain measured_rollback_time <= [srf-com-l4-007-param: tier_defined duration] within the per-rollout (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-rollout`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `AIUC-1 (October 2026), C002, C008` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (accuracy, robustness, and cybersecurity; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.8.19, A.8.32; Clause 6.3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.6.2.5` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, CM-2(3), CM-3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.4 (mechanisms are in place to disengage systems that deviate from intended use); MANAGE 4.1 (post-deployment monitoring plans are implemented, including change management and decommissioning)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 1.2.2, 6.5, 6.5.1, 6.5.2, 6.5.3, 12.4.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC2.2, CC3.4, CC6.8, CC8.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, no_modal_verb, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L4-008: Inference endpoint isolation, tenant separation, and egress control
- Canonical control identifier: `srf.control.common.SRF-COM-L4-008` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain tenant_isolation_and_default_deny_egress_coverage >= [srf-com-l4-008-param: tier_defined percentage] within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)
- Citation state: `AIUC-1 (October 2026), A005, B004, B008` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (accuracy, robustness, and cybersecurity; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.5.14, A.5.23, A.8.3, A.8.20, A.8.22` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, AC-4, AC-4(21)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented); MEASURE 2.10 (privacy risk is examined and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM02: Sensitive Information Disclosure` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 1.3, 1.3.1, 1.3.2, 1.4.2, A1.1, A1.1.4` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC5.2, CC6.1, CC6.6, CC6.7` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L4-009: Platform security assessment and vulnerability management
- Canonical control identifier: `srf.control.common.SRF-COM-L4-009` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain platform_assessment_and_patch_coverage >= [srf-com-l4-009-param: tier_defined percentage] within the [srf-com-l4-009-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `11` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments); TVM-06 (Penetration Testing); TVM-07 (Vulnerability Remediation Schedule); TVM-09 (Vulnerability Management Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), B001, B008, C010` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 7: Continuous Vulnerability Management; CIS Control 18: Penetration Testing` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (accuracy, robustness, and cybersecurity; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-005 (System Acceptance Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.8.8` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.6.2.4` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, PM-4, RA-5, SA-15(7), SC-18(1), SI-2, SI-3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 1.3 (independent assessors are involved in TEVV); MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 6.3, 6.3.1, 6.3.3, 11.3, 11.3.1, 11.3.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC3.2, CC3.4, CC7.1, CC8.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L5-001: Model card and model documentation
- Canonical control identifier: `srf.control.common.SRF-COM-L5-001` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain model_card_coverage >= [srf-com-l5-001-param: tier_defined percentage] within the [srf-com-l5-001-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `11` (instrument identity only)
- Citation state: `MDS-03 (Model Documentation); MDS-04 (Model Documentation Requirements)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), E013, E017` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 11 (technical documentation; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 13 (transparency and provision of information; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 53 (obligations of providers of general-purpose AI models; where in scope)` -> `Article in force (Articles 4, 51, 52, 53)`
- Citation state: `Annex IV (technical documentation; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-OP-018 (Model Overreach / Expanded Use); AIR-OP-017 (Lack of Explainability)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.6.2.7 and A.8.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.9 (the AI model is explained, validated, and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM09: Misinformation` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC1.3, CC2.3, CC4.1, CC5.3` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L5-002: Model artifact signing and provenance at release
- Canonical control identifier: `srf.control.common.SRF-COM-L5-002` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain signed_release_and_ai_bill_of_materials_coverage >= [srf-com-l5-002-param: tier_defined percentage] within the annual (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `11` (instrument identity only)
- Citation state: `MDS-08 (Model Integrity Checks); MDS-09 (Model Signing/Ownership Verification)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), B008` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 16: Application Software Security` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (accuracy, robustness, and cybersecurity; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-SEC-008 (Tampering With the Foundational Model)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.5.21` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, CM-14, SA-10(5), SI-7(15), SR-4, SR-4(1), SR-4(2)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 6.1 (policies address AI risks associated with third-party entities); MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03: Supply Chain; LLM04: Data and Model Poisoning` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC5.2, CC6.1, CC6.6, CC6.7` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L5-003: Vulnerability disclosure and patch time limits
- Canonical control identifier: `srf.control.common.SRF-COM-L5-003` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain vulnerability_notice_and_fix_coverage >= [srf-com-l5-003-param: tier_defined percentage] within the per-vulnerability (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-vulnerability`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `11` (instrument identity only)
- Citation state: `TVM-07 (Vulnerability Remediation Schedule); TVM-09 (Vulnerability Management Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), B001, C008` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 7: Continuous Vulnerability Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (accuracy, robustness, and cybersecurity; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.8.8` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023 (edition-level)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, PM-4, RA-5(11), SA-15(7), SC-18(1), SI-2, SI-3` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 4.1 (post-deployment monitoring plans are implemented, including incident response and recovery); MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03: Supply Chain; LLM04: Data and Model Poisoning` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 6.3, 6.3.1, 6.3.3, 11.3, 11.3.1, 11.3.2` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC3.2, CC3.4, CC4.2, CC8.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L5-004: Pre-release safety, security, and fairness evaluation
- Canonical control identifier: `srf.control.common.SRF-COM-L5-004` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain prerelease_evaluation_and_baseline_coverage >= [srf-com-l5-004-param: tier_defined percentage] within the per-release (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-release`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `10` (instrument identity only)
- Citation state: `MDS-06 (Adversarial Attack Analysis); MDS-07 (Model Hardening); GRC-10 (AI Impact Assessment); MDS-03 (Model Documentation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), B001, C002, C010, D004` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (risk management system; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 15 (accuracy, robustness, and cybersecurity; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 53 (obligations of providers of general-purpose AI models; where in scope)` -> `Article in force (Articles 4, 51, 52, 53)`
- Citation state: `AIR-PREV-005 (System Acceptance Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.6.2.4` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.3 (performance is demonstrated for conditions similar to deployment); MEASURE 2.6 (safety risks are evaluated and documented); MEASURE 2.7 (security and resilience are evaluated and documented); MEASURE 2.11 (fairness and bias are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM01: Prompt Injection; LLM02: Sensitive Information Disclosure; LLM09: Misinformation` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC2.3, CC3.2, CC4.1, CC4.2` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-COM-L5-005: Model change, drift, and performance notice to deployers
- Canonical control identifier: `srf.control.common.SRF-COM-L5-005` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain deployer_notice_within_recorded_period >= [srf-com-l5-005-param: tier_defined percentage] within the [srf-com-l5-005-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)
- Citation state: `MDS-10 (Model Continuous Monitoring); STA-11 (Supply Chain Agreement Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), C008` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 13 (transparency and provision of information; where in scope)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 43 (conformity assessment; where in scope)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Article 72 (post-market monitoring; where in scope)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.8.5` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, CM-9` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.4 (the deployed AI system is monitored for changes); MANAGE 4.1 (post-deployment monitoring plans are implemented, including change management and decommissioning); MANAGE 3.2 (pre-trained models used for development are monitored as part of regular monitoring and maintenance)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC2.1, CC2.2, CC3.2, CC8.1` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, effective_date_unconfirmed`

### SRF-COM-L5-006: Independent model validation
- Canonical control identifier: `srf.control.common.SRF-COM-L5-006` | Status: `draft_control`
- Layer: `L5` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain independent_validation_coverage >= [srf-com-l5-006-param: tier_defined percentage] within the [srf-com-l5-006-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `10` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments); MDS-06 (Adversarial Attack Analysis)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIUC-1 (October 2026), C010, D004, E018` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 43 (conformity assessment; where in scope)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `AIR-PREV-005 (System Acceptance Testing); AIR-DET-015 (Using Large Language Models for Automated Evaluation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 27001:2022, Annex A, A.5.35` -> `Register entry treated as current; no reviewed state row`
- Citation state: `ISO/IEC 42001:2023, Annex A, A.6.2.4` -> `Register entry treated as current; no reviewed state row`
- Citation state: `NIST SP 800-53 Rev. 5, CA-2(1), CA-7(1), CA-8(1)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 1.3 (independent assessors are involved in TEVV)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `PCI DSS v4.0.1, Requirements 11.4.1, 11.4.2, 11.4.3, 11.4.5, 11.4.6` -> `Register entry treated as current; no reviewed state row`
- Citation state: `SOC 2 TSC 2017 (revised points of focus 2022), CC2.3, CC4.1, PI1.3, PI1.4` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, effective_date_unconfirmed, locator_approximate`

## Section 4. Enforcement and Exceptions
Threshold breaches trigger the stated breach_action or the organization's local override. Exceptions require documented approval.

## Section 5. Revision History
Maintained in organization-local overlays (`customer_local.revision_history`).
