# Artificial Intelligence Shared Responsibility Framework Wave A Combined Technical Standard

- Schema version: `0.5.0`
- Export kind: `public_canonical`
- Generation scope: Phase `2`, control sets `['common', 'finance', 'insurance', 'public-sector']`
- Requirement count: `162`

## Section 1. Purpose
Specify measurable technical and operational requirements implementing organizational artificial intelligence (AI) policies.

## Section 2. Scope
Applies to artificial intelligence (AI) systems across the Wave A control set: common (41 controls), finance (41 controls), insurance (40 controls), and public sector (40 controls). Combined total 162 controls, of which 121 are sector controls. Defense, manufacturing, healthcare, and Tapestry catalogs are outside this release.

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

### SRF-L1-DEV-001: AI Risk Appetite Statement with Named Accountable Executive
- Canonical control identifier: `srf.control.finance.SRF-L1-DEV-001` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that risk_appetite_statement_approved evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `GRC-02 (Risk Management Program)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-RC-022 (Regulatory Compliance and Oversight)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 2.3 (executive leadership takes responsibility for AI risk decisions); MAP 1.5 (organizational risk tolerances are determined and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section VI (Governance and Controls)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L1-DEV-002: AI Model Inventory and Tier Classification Policy
- Canonical control identifier: `srf.control.finance.SRF-L1-DEV-002` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that tier_classification_policy_approved evaluates to True (fixed boolean) on the at-model-onboarding (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-model-onboarding`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-10 (AI Impact Assessment); GRC-02 (Risk Management Program)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.6 (mechanisms are in place to inventory AI systems, resourced by risk priority)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section VI (Model Inventory); Section III (model materiality)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L1-DEV-003: Business-Unit Acceptable Use Policy Acknowledgment
- Canonical control identifier: `srf.control.finance.SRF-L1-DEV-003` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-users`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain business_unit_named_aup_signatory_coverage >= [finance-srf-l1-dev-003-param: tier_defined percentage] within the annual-review (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `GRC-09 (Acceptable Use of the AI Service)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 26 (Deployer obligations)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-OP-018 (Model Overreach / Expanded Use)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 2.1 (roles, responsibilities, and lines of communication are documented); GOVERN 1.2 (trustworthy AI characteristics are integrated into policies)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section VI (Roles and Responsibilities)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L1-DEV-004: Agent Business Process Authorization Policy
- Canonical control identifier: `srf.control.finance.SRF-L1-DEV-004` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that agent_process_authorization_policy_exists evaluates to True (fixed boolean) on the at-production-promotion (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-production-promotion`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `AIS-11 (Agents Security Boundaries); GRC-15 (Human supervision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 14 (Human oversight)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-SEC-024 (Agent Action Authorization Bypass); AIR-PREV-018 (Agent Authority Least Privilege Framework)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.3 (level of risk management activity is set by risk tolerance); GOVERN 3.2 (policies define human-AI configurations and oversight)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III footnote 3 (generative and agentic AI out of scope; MRM principles applied by analogy)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L1-DEV-005: Third-Party AI Vendor Register with Named Accountable Officer
- Canonical control identifier: `srf.control.finance.SRF-L1-DEV-005` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that vendor_register_accountable_officer_coverage evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `STA-14 (Supply Chain Governance Review); STA-11 (Supply Chain Agreement Review); GRC-06 (Governance Responsibility Model)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 15: Service Provider Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 25 (responsibilities along the AI value chain)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 26 (obligations of deployers of high-risk AI systems)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-007 (Legal and Contractual Frameworks for AI Systems)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 6.1 (policies address AI risks associated with third-party entities); GOVERN 2.1 (roles and responsibilities are documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section VII (Vendor and Other Third-Party Products)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L1-VAL-001: Independent Review of AI Risk Appetite by Second Line
- Canonical control identifier: `srf.control.finance.SRF-L1-VAL-001` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that independent_review_completed evaluates to True (fixed boolean) on the 12mo (fixed duration) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`12mo`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `MEASURE 1.3 (independent assessors are involved in TEVV); GOVERN 4.1 (practices foster critical thinking about AI risk)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III (effective challenge)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L1-MON-001: Model Tier Classification Coverage Rate
- Canonical control identifier: `srf.control.finance.SRF-L1-MON-001` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain model_tier_classification_coverage_rate >= [finance-srf-l1-mon-001-param: tier_defined percentage] within the 30d (fixed duration) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`30d`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-10 (AI Impact Assessment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.6 (AI system inventory completeness is maintained)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section VI (Model Inventory)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, no_modal_verb, locator_unverified, locator_approximate`

### SRF-L1-MON-002: AI Governance Committee Review Cadence
- Canonical control identifier: `srf.control.finance.SRF-L1-MON-002` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain governance_review_cadence_adherence >= [finance-srf-l1-mon-002-param: tier_defined percentage] within the 90d (fixed duration) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`90d`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-01 (Governance Program Policy and Procedures)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.5 (ongoing monitoring and periodic review of the risk management process are planned)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section VI (Governance and Controls)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L1-MON-003: Governance Role Identity Lifecycle Monitoring
- Canonical control identifier: `srf.control.finance.SRF-L1-MON-003` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain governance_role_vacancy_age <= [finance-srf-l1-mon-003-param: tier_defined number] within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-06 (Governance Responsibility Model)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 2.1 (roles and responsibilities stay documented and current)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section VI (Roles and Responsibilities)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L1-ECH-001: Board-Level Effective Challenge of AI Risk Profile
- Canonical control identifier: `srf.control.finance.SRF-L1-ECH-001` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that board_effective_challenge_documented evaluates to True (fixed boolean) on the 12mo (fixed duration) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`12mo`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments); GRC-02 (Risk Management Program)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 2.3 (executive leadership takes responsibility for AI risk decisions); GOVERN 4.1 (practices foster critical thinking about AI risk)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III (effective challenge)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L2-DEV-001: Training and RAG Data Provenance Documentation
- Canonical control identifier: `srf.control.finance.SRF-L2-DEV-001` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that provenance_record_completeness evaluates to True (fixed boolean) on the at-validation-gate (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-validation-gate`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `DSP-20 (Data Provenance and Transparency)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (Data and data governance)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-006 (Data Quality & Classification/Sensitivity); AIR-RC-023 (Intellectual Property and Copyright)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 4.1 (legal and technology risks of third-party data are mapped); MAP 2.3 (data collection and selection considerations are documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section IV (Model Development)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L2-DEV-002: Data Classification for AI-Accessible Data Stores
- Canonical control identifier: `srf.control.finance.SRF-L2-DEV-002` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_accessible_store_classification_coverage >= [finance-srf-l2-dev-002-param: tier_defined percentage] within the at-production-promotion (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-production-promotion`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `DSP-04 (Data Classification); DSP-03 (Data Inventory)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 3: Data Protection` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (Data and data governance)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-006 (Data Quality & Classification/Sensitivity); AIR-PREV-012 (Role-Based Access Control for AI Data)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.10 (privacy risk is examined and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section IV (Model Development)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L2-DEV-003: Training Data Quality Baseline and PSI Reference Distribution
- Canonical control identifier: `srf.control.finance.SRF-L2-DEV-003` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that psi_reference_distribution_stored evaluates to True (fixed boolean) on the at-validation-gate (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-validation-gate`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `DSP-23 (Data Integrity Check); DSP-24 (Data Differentiation and Relevance)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (Data and data governance)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-OP-019 (Data Quality and Drift)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.3 (performance is demonstrated for conditions similar to deployment); MAP 2.3 (data selection considerations are documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section IV (Model Development)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L2-VAL-001: Independent Validation of Training Data Quality and Representativeness
- Canonical control identifier: `srf.control.finance.SRF-L2-VAL-001` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that data_validation_completed_with_disposition evaluates to True (fixed boolean) on the pre-production-approval (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`pre-production-approval`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `DSP-24 (Data Differentiation and Relevance); DSP-23 (Data Integrity Check)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (Data and data governance)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 9 (Risk management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-OP-019 (Data Quality and Drift); AIR-PREV-005 (System Acceptance Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 1.3 (independent assessors are involved in TEVV); MEASURE 2.11 (fairness and bias are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section V (Conceptual Soundness)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L2-MON-001: Training and RAG Data Drift Monitoring (PSI)
- Canonical control identifier: `srf.control.finance.SRF-L2-MON-001` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain psi_score < [finance-srf-l2-mon-001-param: tier_defined number] within the [finance-srf-l2-mon-001-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`unverified_proposal`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `MDS-10 (Model Continuous Monitoring); DSP-23 (Data Integrity Check)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (Data and data governance)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-OP-019 (Data Quality and Drift); AIR-DET-004 (AI System Observability)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.4 (the deployed AI system is monitored for changes); MANAGE 4.1 (post-deployment monitoring plans are implemented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section V (Ongoing Model Monitoring)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_unverified_proposal, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L2-MON-002: Data Classification Coverage Rate for AI-Accessible Stores
- Canonical control identifier: `srf.control.finance.SRF-L2-MON-002` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_accessible_store_classification_coverage_rate >= [finance-srf-l2-mon-002-param: tier_defined percentage] within the 30d (fixed duration) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`30d`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `DSP-04 (Data Classification)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `AIR-PREV-006 (Data Quality & Classification/Sensitivity)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.10 (privacy risk is examined and documented)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified`

### SRF-L2-MON-003: Agent Runtime Memory Store Integrity Monitoring
- Canonical control identifier: `srf.control.finance.SRF-L2-MON-003` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain memory_anomalous_write_rate == [finance-srf-l2-mon-003-param: tier_defined number] within the per-session (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-session`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `DSP-21 (Data Poisoning Prevention & Detection); AIS-14 (AI Cache Protection)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 10 (Data and data governance)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-SEC-027 (Agent State Persistence Poisoning)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III footnote 3 (generative and agentic AI out of scope; MRM principles applied by analogy)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L2-ECH-001: Effective Challenge of Data Quality Standards and Drift Thresholds
- Canonical control identifier: `srf.control.finance.SRF-L2-ECH-001` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that data_standards_challenge_documented evaluates to True (fixed boolean) on the 12mo (fixed duration) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`12mo`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.13 (effectiveness of the TEVV metrics and processes is evaluated); MEASURE 4.2 (measurement results are informed by domain expert input)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III (effective challenge)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L3-DEV-001: Input Validation and Prompt Injection Defense Design
- Canonical control identifier: `srf.control.finance.SRF-L3-DEV-001` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that input_validation_design_documented evaluates to True (fixed boolean) on the at-validation-gate (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-validation-gate`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `AIS-08 (Input Validation); AIS-15 (Prompt Differentiation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 15 (Accuracy, robustness and cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-SEC-010 (Prompt Injection); AIR-PREV-003 (User/App/Model Firewalling/Filtering)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM01: Prompt Injection` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section IV (Model Development)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L3-DEV-002: Output Filtering and Content Safety Design
- Canonical control identifier: `srf.control.finance.SRF-L3-DEV-002` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that output_filter_design_documented evaluates to True (fixed boolean) on the at-validation-gate (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-validation-gate`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `AIS-09 (Output Validation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (Accuracy, robustness and cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-003 (User/App/Model Firewalling/Filtering); AIR-PREV-017 (AI Firewall Implementation and Management)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.6 (safety risks are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM05: Improper Output Handling; LLM02: Sensitive Information Disclosure` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section IV (Model Development)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L3-DEV-003: Tool-Execution Authorization Design for Agentic Systems
- Canonical control identifier: `srf.control.finance.SRF-L3-DEV-003` | Status: `draft_control`
- Layer: `L3` | Accountable role: `agentic-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that tool_authorization_design_documented evaluates to True (fixed boolean) on the at-validation-gate (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-validation-gate`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `AIS-11 (Agents Security Boundaries); IAM-19 (Agent Access Restriction)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 14 (Human oversight)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 9 (Risk management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-SEC-025 (Tool Chain Manipulation and Injection); AIR-PREV-018 (Agent Authority Least Privilege Framework); AIR-PREV-019 (Tool Chain Validation and Sanitization)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 1.3 (responses to high-priority AI risks are developed); MEASURE 2.7 (security and resilience are evaluated)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM06: Excessive Agency (includes tool and plugin permission scope)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III footnote 3 (generative and agentic AI out of scope; MRM principles applied by analogy)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L3-VAL-001: Independent Validation of Application-Level Security Controls
- Canonical control identifier: `srf.control.finance.SRF-L3-VAL-001` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that adversarial_validation_completed evaluates to True (fixed boolean) on the pre-production-approval (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`pre-production-approval`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `AIS-05 (Application Security Testing); MDS-06 (Adversarial Attack Analysis)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 15 (Accuracy, robustness and cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-005 (System Acceptance Testing); AIR-SEC-010 (Prompt Injection)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 1.3 (independent assessors are involved in TEVV); MEASURE 2.7 (security and resilience are evaluated)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM01 through LLM10: full 2025 top 10 scope for adversarial testing` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section V (Model Validation)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L3-MON-001: Prompt Injection Detection Rate Monitoring
- Canonical control identifier: `srf.control.finance.SRF-L3-MON-001` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain prompt_injection_detection_rate within-control-limits [finance-srf-l3-mon-001-param: tier_defined number] within the [finance-srf-l3-mon-001-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`unverified_proposal`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `LOG-14 (Input Monitoring); AIS-08 (Input Validation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (Accuracy, robustness and cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-SEC-010 (Prompt Injection); AIR-DET-004 (AI System Observability)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated); MANAGE 4.1 (post-deployment monitoring plans are implemented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM01: Prompt Injection` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section V (Ongoing Model Monitoring)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_unverified_proposal, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L3-MON-002: Output Filter Block-Rate Monitoring
- Canonical control identifier: `srf.control.finance.SRF-L3-MON-002` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain output_filter_block_rate_by_category within-control-limits [finance-srf-l3-mon-002-param: tier_defined number] within the [finance-srf-l3-mon-002-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`unverified_proposal`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `LOG-15 (Output Monitoring); AIS-09 (Output Validation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (Accuracy, robustness and cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-003 (User/App/Model Firewalling/Filtering); AIR-DET-004 (AI System Observability)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.6 (safety risks are evaluated); MEASURE 2.4 (the deployed AI system is monitored)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM05: Improper Output Handling; LLM02: Sensitive Information Disclosure` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section V (Ongoing Model Monitoring)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_unverified_proposal, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L3-MON-003: Tool-Execution Authorization Failure Rate Monitoring
- Canonical control identifier: `srf.control.finance.SRF-L3-MON-003` | Status: `draft_control`
- Layer: `L3` | Accountable role: `agentic-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain tool_authorization_failure_rate == [finance-srf-l3-mon-003-param: tier_defined number] within the per-session and rolling-24h (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-session and rolling-24h`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `IAM-19 (Agent Access Restriction); LOG-13 (Failures and Anomalies Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 14 (Human oversight)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-SEC-024 (Agent Action Authorization Bypass); AIR-DET-021 (Agent Decision Audit and Explainability)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated); MANAGE 2.4 (mechanisms are in place to disengage systems that deviate from intended use)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM06: Excessive Agency (includes tool and plugin permission scope)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III footnote 3 (generative and agentic AI out of scope; MRM principles applied by analogy)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L3-ECH-001: Effective Challenge of Application Security Control Thresholds
- Canonical control identifier: `srf.control.finance.SRF-L3-ECH-001` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that application_security_challenge_documented evaluates to True (fixed boolean) on the 12mo (fixed duration) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`12mo`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.13 (effectiveness of the TEVV metrics and processes is evaluated)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III (effective challenge)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L4-DEV-001: Platform-Level Guardrail Design and Configuration Baseline
- Canonical control identifier: `srf.control.finance.SRF-L4-DEV-001` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that guardrail_configuration_baseline_approved evaluates to True (fixed boolean) on the at-validation-gate (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-validation-gate`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `TVM-11 (Guardrails)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 4: Secure Configuration of Enterprise Assets and Software` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (Accuracy, robustness and cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 9 (Risk management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-017 (AI Firewall Implementation and Management); AIR-PREV-003 (User/App/Model Firewalling/Filtering)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.6 (safety risks are evaluated and documented); MANAGE 1.3 (responses to high-priority risks are developed)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section IV (Model Development)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-DEV-002: LLM Gateway Authentication and Authorization Design
- Canonical control identifier: `srf.control.finance.SRF-L4-DEV-002` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that gateway_authn_authz_design_documented evaluates to True (fixed boolean) on the at-validation-gate (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-validation-gate`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `IAM-14 (Strong Authentication); IAM-16 (Authorization Mechanisms)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 6: Access Control Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (Accuracy, robustness and cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-012 (Role-Based Access Control for AI Data)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-DEV-003: Confidential Compute Configuration for Tier-1 Models
- Canonical control identifier: `srf.control.finance.SRF-L4-DEV-003` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that confidential_compute_attestation_stored evaluates to True (fixed boolean) on the at-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `CEK-03 (Data Encryption, including in-use)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (Accuracy, robustness and cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `MEASURE 2.10 (privacy risk is examined and documented); MEASURE 2.7 (security and resilience are evaluated)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-VAL-001: Independent Validation of Platform Security Controls
- Canonical control identifier: `srf.control.finance.SRF-L4-VAL-001` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that platform_validation_completed_bypass_rate_zero evaluates to True (fixed boolean) on the pre-production-approval (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`pre-production-approval`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments); TVM-06 (Penetration Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 15 (Accuracy, robustness and cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-005 (System Acceptance Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 1.3 (independent assessors are involved in TEVV); MEASURE 2.7 (security and resilience are evaluated)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section V (Model Validation)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-MON-001: Guardrail Bypass Rate Monitoring
- Canonical control identifier: `srf.control.finance.SRF-L4-MON-001` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain guardrail_bypass_rate_by_category <= [finance-srf-l4-mon-001-param: tier_defined number] within the 24h (fixed duration) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`unverified_proposal`, retention=`None` (`unknown_not_sourced`), measurement_window=`24h`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `TVM-11 (Guardrails); LOG-03 (Security Monitoring and Alerting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (Accuracy, robustness and cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-017 (AI Firewall Implementation and Management); AIR-DET-004 (AI System Observability)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.6 (safety risks are evaluated); MANAGE 2.4 (mechanisms are in place to disengage systems that deviate from intended use)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section V (Ongoing Model Monitoring)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_unverified_proposal, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-MON-002: Gateway Authentication Failure Rate Monitoring
- Canonical control identifier: `srf.control.finance.SRF-L4-MON-002` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain gateway_authn_failure_rate within-control-limits [finance-srf-l4-mon-002-param: tier_defined number] within the 1h (fixed duration) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`1h`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `LOG-03 (Security Monitoring and Alerting); IAM-14 (Strong Authentication)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 8: Audit Log Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (Accuracy, robustness and cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-DET-004 (AI System Observability)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-MON-003: Confidential Compute Attestation Validity Monitoring
- Canonical control identifier: `srf.control.finance.SRF-L4-MON-003` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain confidential_compute_attestation_valid == [finance-srf-l4-mon-003-param: tier_defined number] within the continuous; polling interval tier-defined (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous; polling interval tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `CEK-03 (Data Encryption, including in-use); LOG-10 (Encryption Monitoring and Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (Accuracy, robustness and cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-ECH-001: Effective Challenge of Platform Security Controls and Thresholds
- Canonical control identifier: `srf.control.finance.SRF-L4-ECH-001` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that platform_security_challenge_documented evaluates to True (fixed boolean) on the 12mo (fixed duration) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`12mo`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.13 (effectiveness of the TEVV metrics and processes is evaluated)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III (effective challenge)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L5-DEV-001: Model Card Completeness and Security Disclosure
- Canonical control identifier: `srf.control.finance.SRF-L5-DEV-001` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that model_card_completeness evaluates to True (fixed boolean) on the at-model-release (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-model-release`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `MDS-03 (Model Documentation); MDS-04 (Model Documentation Requirements)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 11 (Technical documentation)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 53 (General-purpose AI model provider obligations)` -> `Article in force (Articles 4, 51, 52, 53)`
- Citation state: `AIR-OP-018 (Model Overreach / Expanded Use); AIR-OP-017 (Lack of Explainability)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 2.2 (information about the AI system knowledge limits is documented); MEASURE 2.8 (transparency and accountability are examined)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section VII (Vendor and Other Third-Party Products); Section VI (Documentation)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L5-DEV-002: Model Artifact Signing and Supply-Chain Provenance
- Canonical control identifier: `srf.control.finance.SRF-L5-DEV-002` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that model_artifact_signed_and_sbom_published evaluates to True (fixed boolean) on the at-model-release (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-model-release`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `MDS-09 (Model Signing/Ownership Verification); MDS-01 (Training Pipeline Security)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 16: Application Software Security` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 17 (Quality management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 15 (Accuracy, robustness and cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-SEC-008 (Tampering With the Foundational Model)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 3.1 (AI risks from third-party resources are monitored); MEASURE 2.7 (security and resilience are evaluated)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section VII (Vendor and Other Third-Party Products)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L5-DEV-003: Pre-Release Security Evaluation Baseline
- Canonical control identifier: `srf.control.finance.SRF-L5-DEV-003` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that security_evaluation_published evaluates to True (fixed boolean) on the at-model-release (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-model-release`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `MDS-06 (Adversarial Attack Analysis); MDS-07 (Model Hardening)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 15 (Accuracy, robustness and cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-005 (System Acceptance Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated); MEASURE 2.6 (safety risks are evaluated)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM01: Prompt Injection; LLM02: Sensitive Information Disclosure; LLM09: Misinformation` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section IV (Model Development); Section VII (Vendor and Other Third-Party Products)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L5-VAL-001: Independent Evaluation of Model Security Properties
- Canonical control identifier: `srf.control.finance.SRF-L5-VAL-001` | Status: `draft_control`
- Layer: `L5` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that independent_model_evaluation_completed evaluates to True (fixed boolean) on the pre-production-approval (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`pre-production-approval`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `MDS-06 (Adversarial Attack Analysis); A&A-02 (Independent Assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-PREV-005 (System Acceptance Testing); AIR-DET-015 (Using Large Language Models for Automated Evaluation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 1.3 (independent assessors are involved in TEVV); MEASURE 2.7 (security and resilience are evaluated)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section V (Model Validation); Section VII (Vendor and Other Third-Party Products)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L5-MON-001: Model Signature Verification at Load
- Canonical control identifier: `srf.control.finance.SRF-L5-MON-001` | Status: `draft_control`
- Layer: `L5` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain model_signature_verification_success_rate == [finance-srf-l5-mon-001-param: tier_defined percentage] within the per-load-event (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-load-event`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `MDS-09 (Model Signing/Ownership Verification); MDS-08 (Model Integrity Checks)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (Accuracy, robustness and cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `AIR-SEC-008 (Tampering With the Foundational Model)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 3.1 (AI risks from third-party resources are monitored); MEASURE 2.7 (security and resilience are evaluated)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section VII (Vendor and Other Third-Party Products)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L5-MON-002: Vulnerability Disclosure SLA Adherence
- Canonical control identifier: `srf.control.finance.SRF-L5-MON-002` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain vulnerability_disclosure_sla_adherence == [finance-srf-l5-mon-002-param: tier_defined number] within the continuous; checked on disclosure and at SLA boundary (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous; checked on disclosure and at SLA boundary`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `TVM-09 (Vulnerability Management Reporting); TVM-07 (Vulnerability Remediation Schedule)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 7: Continuous Vulnerability Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 73 (Reporting of serious incidents)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Article 72 (Post-market monitoring)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `MANAGE 4.3 (incidents and errors are communicated to relevant AI actors); MANAGE 3.1 (third-party resource risks are monitored)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section VII (Vendor and Other Third-Party Products)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, effective_date_unconfirmed, locator_approximate`

### SRF-L5-ECH-001: Effective Challenge of Model Governance Standards
- Canonical control identifier: `srf.control.finance.SRF-L5-ECH-001` | Status: `draft_control`
- Layer: `L5` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that model_governance_challenge_documented evaluates to True (fixed boolean) on the 12mo (fixed duration) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`12mo`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `STA-14 (Supply Chain Governance Review); STA-11 (Supply Chain Agreement Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 72 (Post-market monitoring)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `AIR-PREV-007 (Legal and Contractual Frameworks for AI Systems)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 6.1 (policies address AI risks associated with third-party entities); MEASURE 2.13 (effectiveness of measurement is evaluated)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section VII (Vendor and Other Third-Party Products); Section III (effective challenge)` -> `SR 26-2 supersedes SR 11-7 and SR 21-8; current MRM guidance`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, effective_date_unconfirmed, locator_approximate`

### SRF-L1-DEV-001: AIS Program Document Currency and Board Approval
- Canonical control identifier: `srf.control.insurance.SRF-L1-DEV-001` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that ais_program_board_approved evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `GRC-01 (Governance Program Policy and Procedures)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(2)-(3) (governance structure overseen by the board or a committee of the board, senior management responsibility and accountability)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (risk management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 17 (quality management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Exhibit B (Checklist), Ref 1 (written AIS Program adopted, frequency of review); Exhibit B (Checklist), Ref 2/2a (Board or management involvement and role)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 1.3 (AIS Program vests responsibility with senior management accountable to the board)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.1 (legal and regulatory requirements are understood, managed, and documented); GOVERN 2.3 (executive leadership takes responsibility for AI risk decisions)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III.A, paragraphs 21-24 (Board and Senior Management Oversight)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate, cites_pending_instrument`

### SRF-L1-DEV-002: AI System Inventory Coverage
- Canonical control identifier: `srf.control.insurance.SRF-L1-DEV-002` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_system_inventory_coverage_pct >= [insurance-srf-l1-dev-002-param: tier_defined percentage] within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `Section 5(A)(9) (documented up-to-date inventory, including version control, of all utilized ECDIS, algorithms, and predictive models)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 17 (quality management system, inventory of high-risk systems)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Exhibit A (quantify AI System model counts currently in use by operations/program area)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 3.3(a) (inventories and descriptions of Predictive Models); Section 4, Item 1.3(c)(i) (inventories and descriptions of Predictive Models and AI Systems)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.6 (mechanisms are in place to inventory AI systems)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_approximate, cites_pending_instrument, locator_unverified`

### SRF-L1-DEV-003: Third-Party AI Vendor Register with Named Accountable Officer
- Canonical control identifier: `srf.control.insurance.SRF-L1-DEV-003` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that vendor_register_accountable_officer_coverage evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `STA-14 (Supply Chain Governance Review); GRC-06 (Governance Responsibility Model)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(13) (documented description of the process for selecting external resources including third-party vendors)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 26 (obligations of deployers of high-risk AI systems)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 25 (responsibilities along the AI value chain)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Exhibit B (Checklist), Ref 3l (standards and guidance for procuring and engaging AI System vendors)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 4.1 (due diligence on third parties to ensure decisions meet the legal standards imposed on the insurer)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 6.1 (policies address AI risks associated with third-party entities); GOVERN 2.1 (roles and responsibilities are documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III.D, paragraphs 35-37 (Third-Party Vendors: oversight of tools, ECDIS, or AIS developed or deployed by third-party vendors)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate, cites_pending_instrument`

### SRF-L1-DEV-004: Adverse-Decision Appeal Process Documentation
- Canonical control identifier: `srf.control.insurance.SRF-L1-DEV-004` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that adverse_decision_appeal_process_documented evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `GRC-15 (Human supervision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(7) (documented processes and protocols for addressing applicant, policyholder, beneficiary, or covered person complaints and providing information necessary to take meaningful action on an adverse decision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 86 (right to explanation of individual decision-making for high-risk AI systems)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Exhibit B (Checklist), Ref 3m (consumer complaints from AI Systems identified, tracked, addressed); Exhibit B (Checklist), Ref 3n (consumer awareness through disclosures and notification procedures)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 1.9 (notice to consumers that AI Systems are in use and access to appropriate levels of information)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 5.1 (policies are in place to collect and integrate feedback from those outside the team); GOVERN 3.2 (policies define human-AI configurations and oversight)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section IV.E, paragraphs 38-41 (Disclosure and Notice: right to request information and specific reasons for an adverse underwriting or pricing decision)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate, effective_date_unconfirmed`

### SRF-L1-DEV-005: Governance Framework Availability Readiness for CO Regulation 10-1-1
- Canonical control identifier: `srf.control.insurance.SRF-L1-DEV-005` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that co_framework_package_availability_ready evaluates to True (fixed boolean) on the continuous (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `GRC-01 (Governance Program Policy and Procedures)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(C) (governance and risk management framework must be available to the Division on request, auto and health benefit plan insurers, July 1, 2026)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.1 (legal and regulatory requirements are understood, managed, and documented)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L1-MON-001: AI Risk Appetite Statement Review Cadence
- Canonical control identifier: `srf.control.insurance.SRF-L1-MON-001` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that risk_appetite_statement_reviewed evaluates to True (fixed boolean) on the 12mo (fixed duration) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`12mo`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `GRC-02 (Risk Management Program)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(14) (documented comprehensive annual reviews of the governance structure and risk management framework)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Exhibit B (Checklist), Ref 1 (frequency of review for updating the AIS Program)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 1.3 (senior management accountable to the board for AI System strategy - no fixed review cadence specified in the bulletin)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 1.5 (organizational risk tolerances are determined); GOVERN 1.5 (periodic review of the risk management process is planned)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III.B, paragraph 26 (board, governing body, or senior management reviews and approves ECDIS/AIS policies and procedures at least annually)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L1-MON-002: Senior Management Accountability Designation for AI Governance
- Canonical control identifier: `srf.control.insurance.SRF-L1-MON-002` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that senior_officer_designation_current evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `GRC-06 (Governance Responsibility Model)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(3) (senior management responsibility and accountability for setting and monitoring the overall strategy)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Exhibit B (Checklist), Ref 2/2a (Board or management involvement and role in the AI Systems Governance Framework)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 1.3 (AIS Program vests responsibility with senior management accountable to the board)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 2.1 (roles, responsibilities, and lines of communication are documented); GOVERN 2.3 (executive leadership takes responsibility)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III.A, paragraphs 21-24 (Board and Senior Management Oversight)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate`

### SRF-L1-TPO-001: Third-Party AIS Program Alignment Review
- Canonical control identifier: `srf.control.insurance.SRF-L1-TPO-001` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that vendor_ais_program_review_completed evaluates to True (fixed boolean) on the 12mo (fixed duration) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`12mo`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `STA-14 (Supply Chain Governance Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(13) (process for selecting external resources and third-party vendors); Section 5(B) (insurer remains responsible for Section 5(A) requirements when using third-party vendors)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 25 (responsibilities along the AI value chain)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Exhibit B (Narrative), Q3 (policy for, and oversight of, material AI System vendors, model design and testing)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 4.1 (due diligence on third-party AI Systems and data); Section 4, Item 2.1 (due diligence conducted on third parties)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 6.1 (policies address AI risks associated with third-party entities); MANAGE 3.1 (AI risks from third-party resources are monitored)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III.D, paragraphs 35-37 (Third-Party Vendors)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate, cites_pending_instrument`

### SRF-L1-TPO-002: Market Conduct Exam Readiness Documentation Package
- Canonical control identifier: `srf.control.insurance.SRF-L1-TPO-002` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that exam_readiness_package_current evaluates to True (fixed boolean) on the 6mo (fixed duration) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`6mo`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `Section 5(C) (governance and risk management framework must be available to the Division on request)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Exhibits A-D (full evaluation submission package used to supplement market conduct, financial analysis, and financial examination review)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 4 (Regulatory Oversight and Examination Considerations, Items 1.1-2.4: documentation the Department may request in an investigation or market conduct action)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.1 (regulatory requirements are documented); MEASURE 2.8 (transparency and accountability are examined)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_approximate, locator_unverified`

### SRF-L2-DEV-001: ECDIS Source Documentation and Permissible-Purpose Verification
- Canonical control identifier: `srf.control.insurance.SRF-L2-DEV-001` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that ecdis_permissible_purpose_documented evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `DSP-20 (Data Provenance and Transparency)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4(D) (ECDIS definition); Section 5(A)(1) (governing principles ensuring ECDIS, algorithms, and predictive models are designed, developed, used, and monitored to achieve effective oversight and prevent unfair discrimination)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (data and data governance for high-risk AI systems)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Exhibit D (AI Systems Data Details: data element type, internal vs. third-party source)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 3.2 (data practices and accountability procedures covering currency, lineage, quality, integrity, bias analysis and minimization, and suitability - the bulletin does not define or use the term ECDIS)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 4.1 (legal and technology risks of third-party data are mapped); MEASURE 2.10 (privacy risk is examined)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section II.A, paragraphs 11-12 (Data Actuarial Validity, Proxy Assessment)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate, cites_pending_instrument`

### SRF-L2-DEV-002: Protected-Class Proxy Variable Screening
- Canonical control identifier: `srf.control.insurance.SRF-L2-DEV-002` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that proxy_variable_screen_completed evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `DSP-24 (Data Differentiation and Relevance)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(1)(b) (governing principles reasonably designed to prevent unfair discrimination); Section 5(A)(11) (quantitative testing to detect unfair discrimination with respect to race)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (data governance, examination of possible biases and discriminatory data processing for high-risk AI)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Exhibit D, Ref 2 (Age, Gender, Ethnicity/Race data element); Exhibit B (Checklist) Ref 3a (assesses, mitigates, evaluates residual AI System risks of unfair trade practices)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 3.2 (data bias analysis and minimization)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.11 (fairness and bias are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section II.A, paragraph 12 (Proxy Assessment); Section II.B-C, paragraphs 13-19 (Unfair and Unlawful Discrimination, Analyzing for Unfair or Unlawful Discrimination)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate, cites_pending_instrument`

### SRF-L2-DEV-003: Training Data Representativeness by Line of Business
- Canonical control identifier: `srf.control.insurance.SRF-L2-DEV-003` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that training_data_representativeness_documented evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `DSP-24 (Data Differentiation and Relevance)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(11) (documented description of quantitative testing methodology, assumptions, and results - scoped to race, not general representativeness)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (training data requirements for high-risk AI systems)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Exhibit D (data element details, e.g. Geo-Demographics, Household Composition, enabling representativeness assessment by line of business)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 3.2 (data currency, lineage, quality, integrity, bias analysis and minimization, and suitability)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.11 (fairness and bias are evaluated); MAP 2.3 (data collection and selection considerations are documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section II.C, paragraph 18 (Quantitative Assessment metrics: Adverse Impact Ratio, Denial Odds Ratios, Standardized Mean Differences)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate, cites_pending_instrument`

### SRF-L2-VAL-001: External Data Source Permissible Use Audit
- Canonical control identifier: `srf.control.insurance.SRF-L2-VAL-001` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that external_data_permissible_use_audited evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `DSP-20 (Data Provenance and Transparency)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(13) (process for selecting external resources including third-party vendors that supply ECDIS)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (data governance for high-risk AI)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Section 3, Guideline 4.1 (due diligence on third-party data sources)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 4.1 (legal and technology risks of third-party data are mapped)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III.B, paragraph 29(c) (documentation describing how each AIS operates, including ECDIS or other inputs and their sources)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate, cites_pending_instrument`

### SRF-L2-MON-001: Input Drift Monitoring via Population Stability Index
- Canonical control identifier: `srf.control.insurance.SRF-L2-MON-001` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain input_psi_max < [insurance-srf-l2-mon-001-param: tier_defined number] within the monthly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`monthly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `MDS-10 (Model Continuous Monitoring)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(12) (documented description of ongoing monitoring regarding the performance of algorithms and predictive models, including model drift)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 72 (post-market monitoring, performance drift reporting)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Exhibit C, Ref 8 (testing model outputs including model drift, accuracy, performance degradation, and how model performance is monitored on an ongoing basis)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 3.3(c) (Model Drift, auditability of these measurements where appropriate)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.4 (the deployed AI system is monitored for changes)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, locator_approximate, effective_date_unconfirmed`

### SRF-L2-MON-002: Consumer Data Minimization in Agent Context Stores
- Canonical control identifier: `srf.control.insurance.SRF-L2-MON-002` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain agent_context_pii_retention_violation_count == 0 (fixed number) within the per-session (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-session`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `DSP-04 (Data Classification); AIS-14 (AI Cache Protection)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (data governance and minimization for high-risk AI systems)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `MEASURE 2.10 (privacy risk is examined and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM02 (Sensitive Information Disclosure)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L2-MON-003: Algorithmic Model Input Completeness Monitoring
- Canonical control identifier: `srf.control.insurance.SRF-L2-MON-003` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain model_input_missing_rate_pct < [insurance-srf-l2-mon-003-param: tier_defined percentage] within the monthly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`monthly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `DSP-23 (Data Integrity Check)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 72 (post-market monitoring, performance indicators)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Exhibit C, Ref 8 (testing model outputs including performance degradation - general nexus, not an input-completeness-specific field)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 3.2 (data quality and integrity)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.4 (deployed system inputs are monitored); MEASURE 2.5 (validity and reliability are documented)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, effective_date_unconfirmed, locator_approximate`

### SRF-L2-TPO-001: Vendor Data Lineage Documentation
- Canonical control identifier: `srf.control.insurance.SRF-L2-TPO-001` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that vendor_data_lineage_documented evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `DSP-20 (Data Provenance and Transparency); STA-11 (Supply Chain Agreement Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(13) (process for selecting external resources and third-party vendors); Section 5(B) (insurer oversight of external resources)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 11 (technical documentation for high-risk AI including training data description)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Exhibit D (Internal Data Source / Third Party Data Source-Vendor Name columns); Exhibit C, Ref 4 (model development internal or third party, including vendor name)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 3.2 (data lineage); Section 3, Guideline 4.1 (due diligence on third-party data)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 4.1 (legal and technology risks of third-party data are mapped); GOVERN 6.1 (third-party policies are in place)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III.B, paragraph 29(c) (description of ECDIS or other inputs and their sources)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate, cites_pending_instrument`

### SRF-L3-DEV-001: Prompt Injection Defense for Consumer-Facing AI
- Canonical control identifier: `srf.control.insurance.SRF-L3-DEV-001` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain prompt_injection_defense_validated == 0 (fixed number) within the per-deployment (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `AIS-08 (Input Validation); AIS-15 (Prompt Differentiation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (accuracy, robustness and cybersecurity for high-risk AI systems)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM01 (Prompt Injection)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L3-DEV-002: Agentic Task Boundary Enforcement for Claims Automation
- Canonical control identifier: `srf.control.insurance.SRF-L3-DEV-002` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain agent_boundary_enforcement_validated == 0 (fixed number) within the per-deployment (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `AIS-11 (Agents Security Boundaries); IAM-19 (Agent Access Restriction)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 14 (human oversight for high-risk AI)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 15 (robustness)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Section 3 (AIS Program should address governance, risk management controls, and internal audit functions for AI-assisted decisions - general internal-controls nexus, not an agent-boundary-specific provision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.4 (mechanisms are in place to disengage systems that deviate from intended use); MEASURE 2.7 (security and resilience are evaluated)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM06 (Excessive Agency)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L3-VAL-001: Adverse-Action Explanation Coverage with Reason Codes
- Canonical control identifier: `srf.control.insurance.SRF-L3-VAL-001` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain adverse_action_explanation_coverage_pct == 100 (fixed number) within the per-decision (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-decision`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `Section 5(A)(7) (information necessary for the applicant, policyholder, beneficiary, or covered person to take meaningful action in the event of an adverse decision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 86 (right to explanation of individual decision-making for high-risk AI systems)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Exhibit B (Checklist), Ref 3n (promotes consumer awareness of AI System use through disclosures and notification procedures)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `MEASURE 2.9 (the AI model is explained, validated, and documented); MEASURE 2.8 (transparency and accountability are examined)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section IV.E, paragraphs 38-41 (Disclosure and Notice: details about all information upon which the insurer based an adverse underwriting or pricing decision)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_approximate, effective_date_unconfirmed, locator_unverified`

### SRF-L3-VAL-002: Human Review Gate for Adverse Underwriting and Claims Decisions
- Canonical control identifier: `srf.control.insurance.SRF-L3-VAL-002` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain adverse_decision_human_review_gate_bypass_count == 0 (fixed number) within the per-decision (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-decision`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `GRC-15 (Human supervision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(5) (health benefit plan insurers only: a provider acting on behalf of the insurer is ultimately responsible for decisions to modify or deny requests for authorization - the regulation does not extend an equivalent explicit requirement to auto or life lines)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 14 (human oversight for high-risk AI systems)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Exhibit C, Ref 7 (AI type: automate, augment, support); Exhibit B (Narrative) Q1g (how the company assesses autonomy, reversibility, and reporting impact risk of AI Systems)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 2.3(c) (independence of decision-makers and lines of defense at successive stages of the AI System life cycle - general governance nexus, not an explicit human-review-gate mandate)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 3.2 (policies define human-AI configurations and oversight); MAP 3.5 (processes for human oversight are assessed)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, locator_approximate, cites_pending_instrument`

### SRF-L3-VAL-003: Explainability Validation for Rate and Underwriting Models
- Canonical control identifier: `srf.control.insurance.SRF-L3-VAL-003` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that explainability_validation_completed evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `Article 13 (transparency and provision of information to deployers)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 86 (right to explanation)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Exhibit C, Ref 6 (model risks and limitations - general nexus, the Tool has no explicit explainability-methodology field)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 3.7 (narrative description of the model's intended goals and objectives and how the model is developed and validated to ensure correct and efficient implementation of those goals)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.9 (the AI model is explained, validated, and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section II.C, paragraph 19 (Qualitative Assessment: explain how the insurer's AIS operates and articulate a logical relationship between ECDIS/model variables and risk)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, cites_pending_instrument, locator_approximate, effective_date_unconfirmed, locator_unverified`

### SRF-L3-MON-001: Unfair-Discrimination Outcome Testing Cadence
- Canonical control identifier: `srf.control.insurance.SRF-L3-MON-001` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain adverse_impact_ratio_max >= [insurance-srf-l3-mon-001-param: tier_defined number] within the [insurance-srf-l3-mon-001-window: tier_defined schedule] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`TIER_FAIRNESS_TESTING_CADENCE`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `GRC-10 (AI Impact Assessment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(11) (documented description of quantitative testing to detect unfair discrimination with respect to race)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 72 (post-market monitoring, fairness indicators)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Exhibit C, Ref 8 (testing for unfair trade practices and unfair discrimination); Exhibit C, Ref 9 (last date of model testing)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3 (Department encourages verification and testing methods to identify errors and bias, and the potential for unfair discrimination); Section 3, Guideline 3.4 (validating, testing, and retesting AI System outputs)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.11 (fairness and bias are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section II.C, paragraph 17 (Frequency of Testing: administered prior to production and on a regular cadence thereafter, and after material updates)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, locator_approximate, effective_date_unconfirmed`

### SRF-L3-MON-002: Consumer Complaint Monitoring for AI-Driven Decisions
- Canonical control identifier: `srf.control.insurance.SRF-L3-MON-002` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_complaint_rate_per_1000_decisions < [insurance-srf-l3-mon-002-param: tier_defined number] within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `Article 72 (post-market monitoring, user feedback and complaints)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Exhibit B (Checklist), Ref 3m (considers consumer complaints resulting from AI Systems and whether they are identified, tracked, and addressed)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 1 (Market Conduct Surveillance Model Law #693: market conduct actions may result from individual consumer complaints)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 4.1 (post-deployment monitoring captures input from users); GOVERN 5.1 (external feedback policies are in place)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, effective_date_unconfirmed, locator_approximate, locator_unverified`

### SRF-L3-TPO-001: Vendor Application Interface Security Testing
- Canonical control identifier: `srf.control.insurance.SRF-L3-TPO-001` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that vendor_interface_security_test_completed evaluates to [insurance-srf-l3-tpo-001-param: tier_defined boolean] on the per-integration (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-integration`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `AIS-05 (Application Security Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (accuracy, robustness and cybersecurity for high-risk AI)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated); MANAGE 3.1 (AI risks from third-party resources are monitored)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM01 (Prompt Injection); LLM05 (Improper Output Handling)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-DEV-001: Model Gateway Authentication Configuration
- Canonical control identifier: `srf.control.insurance.SRF-L4-DEV-001` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain unauthenticated_model_gateway_access_count == 0 (fixed number) within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `IAM-14 (Strong Authentication)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 6: Access Control Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (accuracy, robustness and cybersecurity for high-risk AI systems)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM05 (Improper Output Handling, also relevant to authentication bypass vectors)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-DEV-002: Guardrail Configuration Baseline Documentation
- Canonical control identifier: `srf.control.insurance.SRF-L4-DEV-002` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that guardrail_baseline_documented_and_current evaluates to True (fixed boolean) on the per-change (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-change`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `TVM-11 (Guardrails)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (risk management system, technical safeguards)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Section 3, Guideline 3.1 (identification of constraints and controls on automation and design to align and balance function with risk)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.6 (safety risks are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-DEV-003: PII Encryption at Rest and in Transit
- Canonical control identifier: `srf.control.insurance.SRF-L4-DEV-003` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain pii_unencrypted_at_rest_or_in_transit_count == 0 (fixed number) within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `CEK-03 (Data Encryption, including in-use)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 3: Data Protection` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (cybersecurity, data protection for high-risk AI)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `MEASURE 2.10 (privacy risk is examined); MEASURE 2.7 (security and resilience are evaluated)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-VAL-001: Platform Security Assessment
- Canonical control identifier: `srf.control.insurance.SRF-L4-VAL-001` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that platform_security_assessment_completed evaluates to [insurance-srf-l4-val-001-param: tier_defined boolean] on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `TVM-06 (Penetration Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 18: Penetration Testing` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (accuracy, robustness and cybersecurity for high-risk AI)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-MON-001: Vendor-Model Isolation and Egress Control
- Canonical control identifier: `srf.control.insurance.SRF-L4-MON-001` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain vendor_model_egress_violation_count == 0 (fixed number) within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `Article 15 (cybersecurity, data integrity and confidentiality)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated); MANAGE 3.1 (AI risks from third-party resources are monitored)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM02 (Sensitive Information Disclosure)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, cites_pending_instrument, locator_approximate, locator_unverified`

### SRF-L4-MON-002: Audit Log Completeness for AI-Assisted Decisions
- Canonical control identifier: `srf.control.insurance.SRF-L4-MON-002` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain audit_log_completeness_pct >= [insurance-srf-l4-mon-002-param: tier_defined percentage] within the daily (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`daily`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `LOG-03 (Security Monitoring and Alerting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 8: Audit Log Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(C) (governance and risk management framework components must be available to the Division on request - general availability nexus, not a decision-level tamper-evident audit log requirement)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 12 (record-keeping, automatically generated logs for high-risk AI systems)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Section 3, Guideline 2.3(d) (monitoring, auditing, escalation, and reporting protocols and requirements)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.8 (transparency and accountability are examined and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III.C, paragraph 34(b) (internal audit verifying records of AIS use and validation)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, locator_approximate, cites_pending_instrument`

### SRF-L4-MON-003: Runtime Anomaly Detection for AI Workloads
- Canonical control identifier: `srf.control.insurance.SRF-L4-MON-003` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain runtime_anomaly_mean_time_to_detect_hours <= [insurance-srf-l4-mon-003-param: tier_defined number] within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `LOG-13 (Failures and Anomalies Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (robustness and resilience, detection of anomalous behavior for high-risk AI)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated); MEASURE 2.4 (the deployed AI system is monitored)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM04 (Data and Model Poisoning, detected via runtime behavior)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-TPO-001: Third-Party Platform Access Review
- Canonical control identifier: `srf.control.insurance.SRF-L4-TPO-001` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain stale_vendor_access_count == 0 (fixed number) within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `3` (instrument identity only)
- Citation state: `IAM-16 (Authorization Mechanisms); STA-14 (Supply Chain Governance Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 26 (obligations of deployers of high-risk AI systems, general oversight only, no provision addresses API credential or access review specifically)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `MANAGE 3.1 (AI risks from third-party resources are monitored); GOVERN 6.1 (third-party policies are in place)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L5-DEV-001: Model Card with Intended Line-of-Business Statement
- Canonical control identifier: `srf.control.insurance.SRF-L5-DEV-001` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that model_card_current evaluates to True (fixed boolean) on the per-material-change (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-material-change`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `MDS-03 (Model Documentation); MDS-04 (Model Documentation Requirements)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(9) (detailed description of each ECDIS, algorithm, and predictive model, their clearly stated purposes, and the outputs generated through their use)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 11 (technical documentation for high-risk AI systems)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 13 (transparency and provision of information to deployers)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Exhibit C, Ref 1 (AI System model name and version number); Exhibit C, Ref 10 (use cases and purpose of model)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 3.7 (narrative description of the model's intended goals and objectives); Section 4, Item 1.3(c)(i) (inventories and descriptions of Predictive Models and AI Systems)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 2.2 (information about the AI system knowledge limits is documented); MEASURE 2.8 (transparency and accountability are examined)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III.B, paragraph 29(b)-(c) (up-to-date inventory of AIS, description of how each AIS operates)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate, cites_pending_instrument`

### SRF-L5-DEV-002: Model Artifact Signing and Supply-Chain Provenance
- Canonical control identifier: `srf.control.insurance.SRF-L5-DEV-002` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain unsigned_model_artifact_deployment_count == 0 (fixed number) within the per-deployment (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `MDS-09 (Model Signing/Ownership Verification)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 15 (cybersecurity, model integrity and supply-chain security)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `MANAGE 3.1 (AI risks from third-party resources are monitored); MEASURE 2.7 (security and resilience are evaluated)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03 (Supply Chain)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L5-VAL-001: Pre-Deployment Fairness Evaluation by Line of Business
- Canonical control identifier: `srf.control.insurance.SRF-L5-VAL-001` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that pre_deployment_fairness_eval_completed evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `GRC-10 (AI Impact Assessment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(11) (quantitative testing to detect unfair discrimination with respect to race, prior to and during use)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (risk management system, pre-deployment risk assessment for high-risk AI)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Exhibit C, Ref 8 (testing model outputs for unfair discrimination prior to deployment)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 3.4 (validating and testing AI System outputs upon implementation); Section 3, Guideline 1.7 (AIS Program addresses all life-cycle phases including validation before implementation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.11 (fairness and bias are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section II.C, paragraph 17 (testing prior to production); Section II.B, paragraph 15 (comprehensive three-step assessment)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate, cites_pending_instrument`

### SRF-L5-VAL-002: Independent Model Validation
- Canonical control identifier: `srf.control.insurance.SRF-L5-VAL-002` | Status: `draft_control`
- Layer: `L5` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that independent_model_validation_completed evaluates to True (fixed boolean) on the per-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(6) (documented policies and processes ensuring ECDIS, algorithms, and predictive models are documented, tested, and validated - independence of the reviewing function is not specified)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (risk management system, testing procedures for high-risk AI - not itself the conformity-assessment provision)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Exhibit B (Narrative), Q3a (validation and testing procedures on internally-developed AI Systems); Exhibit B (Narrative), Q3b (validation and testing procedures on third-party vendor-supplied AI Systems)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 2.3(c) (independence of decision-makers and lines of defense at successive stages of the AI System life cycle)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 1.3 (independent assessors are involved in TEVV)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III.C, paragraph 32 (standards for model development, implementation, use, and validation, independent review and effective challenge)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate, cites_pending_instrument`

### SRF-L5-MON-001: Post-Deployment Performance and Drift Disclosure SLA from Vendors
- Canonical control identifier: `srf.control.insurance.SRF-L5-MON-001` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain vendor_perf_disclosure_sla_breach_count == 0 (fixed number) within the [insurance-srf-l5-mon-001-window: tier_defined schedule] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`TIER_VENDOR_DISCLOSURE_WINDOW`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `MDS-10 (Model Continuous Monitoring); STA-11 (Supply Chain Agreement Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(12) (ongoing monitoring of algorithm and predictive model performance, including model drift)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 72 (post-market monitoring obligations, reporting to deployers)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Exhibit C, Ref 8 (how model performance is monitored on an ongoing basis)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 3.3(c) (Model Drift); Section 3, Guideline 4.1 (third-party due diligence)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 6.1 (policies address AI risks associated with third-party entities); MANAGE 4.1 (post-deployment monitoring plans are implemented)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, locator_approximate, effective_date_unconfirmed`

### SRF-L5-MON-002: CVE Vulnerability Disclosure SLA from Model Provider
- Canonical control identifier: `srf.control.insurance.SRF-L5-MON-002` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain cve_disclosure_sla_breach_count == 0 (fixed number) within the [insurance-srf-l5-mon-002-window: tier_defined schedule] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`TIER_CVE_DISCLOSURE_WINDOW`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `TVM-07 (Vulnerability Remediation Schedule); TVM-09 (Vulnerability Management Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 7: Continuous Vulnerability Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 72 (post-market monitoring, vulnerability disclosure obligations)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `MANAGE 3.1 (AI risks from third-party resources are monitored); MANAGE 4.3 (incidents and errors are communicated)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, effective_date_unconfirmed, locator_approximate`

### SRF-L5-TPO-001: Vendor Model Due-Diligence Evidence Package (NAIC Third-Party Oversight)
- Canonical control identifier: `srf.control.insurance.SRF-L5-TPO-001` | Status: `draft_control`
- Layer: `L5` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that vendor_model_due_diligence_package_complete evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)
- Citation state: `STA-11 (Supply Chain Agreement Review); STA-14 (Supply Chain Governance Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 15: Service Provider Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 5(A)(13) (process for selecting external resources and third-party vendors); Section 5(B) (insurer remains responsible for Section 5(A) requirements)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 11 (technical documentation)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 25 (responsibilities along the AI value chain)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Exhibit C (model development, vendor name, risk classification, testing); Exhibit D (third-party data source and vendor name fields)` -> `NAIC AI Risk Evaluation Supplement 7.0 adopted 14 December 2026; optional examiner supplement, not a model law`
- Citation state: `Section 3, Guideline 4.1-4.3 (third-party due diligence, contract terms, performance of contractual audit rights); Section 4, Item 2.1-2.3 (third-party due diligence, contracts, and audit documentation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 6.1 (policies address AI risks associated with third-party entities); MANAGE 3.1 (third-party resource risks are monitored)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section III.B, paragraph 29 (comprehensive documentation for AIS and ECDIS, whether developed internally or supplied by third parties)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, locator_unverified, locator_approximate, cites_pending_instrument`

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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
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
- mapping pending: `cosais` `TBD: COSAiS overlays are pre-draft as of January 2026 (annotated outline of the Predictive AI overlay only; csrc.nist.gov/projects/cosais). Bind on initial public drafts. Do not substitute invented IDs.`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, evidence_tbd, mapping_pending, locator_unverified, locator_approximate`

## Section 4. Enforcement and Exceptions
Threshold breaches trigger the stated breach_action or the organization's local override. Exceptions require documented approval.

## Section 5. Revision History
Maintained in organization-local overlays (`customer_local.revision_history`).
