# Artificial Intelligence Shared Responsibility Framework Wave B Finance Controls Technical Standard

- Schema version: `0.5.0`
- Export kind: `public_canonical`
- Generation scope: Phase `2`, control sets `['finance']`
- Requirement count: `41`

## Section 1. Purpose
Specify measurable technical and operational requirements implementing organizational artificial intelligence (AI) policies.

## Section 2. Scope
Applies to artificial intelligence (AI) systems across the Wave B control set: finance (41 controls).

## Section 3. Technical Standard Requirements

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

## Section 4. Enforcement and Exceptions
Threshold breaches trigger the stated breach_action or the organization's local override. Exceptions require documented approval.

## Section 5. Revision History
Maintained in organization-local overlays (`customer_local.revision_history`).
