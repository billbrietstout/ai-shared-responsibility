# Artificial Intelligence Shared Responsibility Framework Wave B Insurance Controls Technical Standard

- Schema version: `0.5.0`
- Export kind: `public_canonical`
- Generation scope: Phase `2`, control sets `['insurance']`
- Requirement count: `40`

## Section 1. Purpose
Specify measurable technical and operational requirements implementing organizational artificial intelligence (AI) policies.

## Section 2. Scope
Applies to artificial intelligence (AI) systems across the Wave B control set: insurance (40 controls).

## Section 3. Technical Standard Requirements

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

## Section 4. Enforcement and Exceptions
Threshold breaches trigger the stated breach_action or the organization's local override. Exceptions require documented approval.

## Section 5. Revision History
Maintained in organization-local overlays (`customer_local.revision_history`).
