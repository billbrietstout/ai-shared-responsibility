# Artificial Intelligence Shared Responsibility Framework Wave C Healthcare Controls Technical Standard

- Schema version: `0.5.0`
- Export kind: `public_canonical`
- Generation scope: Phase `2`, control sets `['healthcare']`
- Requirement count: `41`

## Section 1. Purpose
Specify measurable technical and operational requirements implementing organizational artificial intelligence (AI) policies.

## Section 2. Scope
Applies to artificial intelligence (AI) systems across the Wave C control set: healthcare (41 controls).

## Section 3. Technical Standard Requirements

### SRF-L1-DEV-001: Clinical AI Risk Classification Policy
- Canonical control identifier: `srf.control.healthcare.SRF-L1-DEV-001` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that risk_classification_policy_approved evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `GRC-02 (Risk Management Program); GRC-10 (AI Impact Assessment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Principle 1: Focused scope with verifiable modifications` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 3.1: Intended Use and Device Description` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§4.3: Software safety classification` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§4: Risk analysis` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.1 (legal and regulatory requirements are understood, managed, and documented); MAP 1.5 (organizational risk tolerances are determined)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument`

### SRF-L1-DEV-002: Clinical AI System Inventory and Registry
- Canonical control identifier: `srf.control.healthcare.SRF-L1-DEV-002` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that ai_system_registry_completeness evaluates to True (fixed boolean) on the at-system-onboarding (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-system-onboarding`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `Article 51 (Registration of high-risk AI systems)` -> `Article in force (Articles 4, 51, 52, 53)`
- Citation state: `Section 3.2: Device Description and Specifications` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§5.1: Software development planning` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.6 (mechanisms are in place to inventory AI systems)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§170.315(b)(11): Decision support interventions` -> `ONC HTI-1 as amended by HTI-5 (91 FR 67916), Instruction 11 effective December 28, 2026`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_approximate, cites_draft_instrument, locator_unverified`

### SRF-L1-DEV-003: Clinical AI Ethics Committee and Oversight Charter
- Canonical control identifier: `srf.control.healthcare.SRF-L1-DEV-003` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that ai_governance_body_chartered evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `GRC-06 (Governance Responsibility Model)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 14 (Human oversight)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Principle 3: Evidence-based with appropriate oversight` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4.1: Organizational governance` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§4.1: Quality management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§3: General requirements` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 2.1 (roles, responsibilities, and lines of communication are documented); GOVERN 3.2 (policies define human-AI configurations and oversight)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument`

### SRF-L1-DEV-004: Third-Party AI Vendor Register with Named Accountable Officer
- Canonical control identifier: `srf.control.healthcare.SRF-L1-DEV-004` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that vendor_register_accountable_officer_coverage evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `10` (instrument identity only)
- Citation state: `STA-14 (Supply Chain Governance Review); STA-11 (Supply Chain Agreement Review); GRC-06 (Governance Responsibility Model)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 15: Service Provider Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 25 (responsibilities along the AI value chain)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 26 (obligations of deployers of high-risk AI systems)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Section 3.2: Cybersecurity and supply chain` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `45 CFR §164.308(b): Business associate contracts; 45 CFR §164.502(e): Disclosures to business associates` -> `HIPAA Privacy Rule in force`
- Citation state: `§8: Software configuration management; SOUP documentation` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§4.2: Hazard identification (from third-party components)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 6.1 (policies address AI risks associated with third-party entities); GOVERN 2.1 (roles and responsibilities are documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03: Supply Chain` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument`

### SRF-L1-HOR-001: Clinical AI Governance Review Cadence
- Canonical control identifier: `srf.control.healthcare.SRF-L1-HOR-001` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that governance_review_completed_on_cadence evaluates to True (fixed boolean) on the per-approved-cadence (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-approved-cadence`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `Article 9(6) (Risk management review)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Principle 5: Lifecycle-oriented oversight` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4.1: Lifecycle management governance` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§4.1: Quality system review` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§3.4: Risk management review` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.5 (ongoing monitoring and periodic review of the risk management process are planned)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, cites_pending_instrument, locator_approximate, locator_unverified, cites_draft_instrument`

### SRF-L1-HOR-002: Acceptable Use Policy for Clinical AI
- Canonical control identifier: `srf.control.healthcare.SRF-L1-HOR-002` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-users`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that aup_current_and_enforced evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `GRC-09 (Acceptable Use of the AI Service)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 13 (Transparency)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 4 (AI literacy)` -> `Article in force (Articles 4, 51, 52, 53)`
- Citation state: `Section 2.4: User interface and intended use` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `45 CFR §164.308(a)(5): Security awareness training` -> `HIPAA Security Rule in force; proposed 2025 update is not final`
- Citation state: `GOVERN 1.2 (characteristics of trustworthy AI are integrated into organizational policies); GOVERN 2.2 (personnel receive AI risk management training)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§170.315(b)(11)(vi): Transparency disclosures [removed/superseded effective December 28, 2026 by ONC HTI-5, 91 FR 67916, Instruction 11]` -> `Removed by HTI-5 effective December 28, 2026 (91 FR 67916)`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument, cites_superseded_content`

### SRF-L1-HOR-003: Clinician Override Documentation Policy
- Canonical control identifier: `srf.control.healthcare.SRF-L1-HOR-003` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that override_documentation_policy_enforced evaluates to True (fixed boolean) on the continuous (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `GRC-15 (Human supervision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 14(4) (Human oversight measures)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Principle 2: Risk-based with patient safety focus` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4.3: Post-market performance feedback` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `GOVERN 3.2 (policies define human-AI configurations and oversight); MANAGE 4.1 (post-deployment monitoring captures input from users)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§170.315(b)(11): DSI transparency including override tracking` -> `Section 170.315(b)(11) amended effective December 28, 2026; content not yet rechecked`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument, amended_provision_content_check`

### SRF-L1-PMS-001: FDA Regulatory Filing Currency
- Canonical control identifier: `srf.control.healthcare.SRF-L1-PMS-001` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that regulatory_filing_current evaluates to True (fixed boolean) on the continuous (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `4` (instrument identity only)
- Citation state: `Article 43 (Conformity assessment)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Section 3: Marketing authorization and lifecycle` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§4.3: Regulatory compliance` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.1 (legal and regulatory requirements are understood, managed, and documented)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, effective_date_unconfirmed, locator_approximate, cites_draft_instrument, locator_unverified`

### SRF-L1-PMS-002: Medical Device Adverse Event Reporting Readiness
- Canonical control identifier: `srf.control.healthcare.SRF-L1-PMS-002` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that mdr_reporting_process_tested evaluates to True (fixed boolean) on the annual-test (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-test`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `Article 73 (Reporting of serious incidents)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Section 4.4: Adverse event reporting` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§6.2: Problem resolution process` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§10: Post-production information` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 4.3 (incidents and errors are communicated to relevant AI actors and authorities)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, effective_date_unconfirmed, locator_approximate, cites_draft_instrument, locator_unverified`

### SRF-L1-PMS-003: PCCP Algorithm Change Governance
- Canonical control identifier: `srf.control.healthcare.SRF-L1-PMS-003` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that pccp_change_governance_active evaluates to True (fixed boolean) on the at-each-model-update (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-each-model-update`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `Article 43 (Conformity of substantially modified systems)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `All five principles` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4: Total lifecycle change management` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§6: Software maintenance` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§10: Post-production feedback` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 1.1 (regulatory change obligations are documented); MANAGE 2.2 (mechanisms are in place to sustain the value of deployed AI systems)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, effective_date_unconfirmed, locator_approximate, locator_unverified, cites_draft_instrument`

### SRF-L2-DEV-001: Training Data Provenance and Consent Documentation
- Canonical control identifier: `srf.control.healthcare.SRF-L2-DEV-001` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that training_data_provenance_documented evaluates to True (fixed boolean) on the at-model-development (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-model-development`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)
- Citation state: `DSP-20 (Data Provenance and Transparency)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10 (Data and data governance)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Principle 3: Evidence-based` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 2.2: Data management for AI/ML SaMD` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `45 CFR §164.514: De-identification standards` -> `HIPAA Privacy Rule in force`
- Citation state: `§4.2: Risk analysis data` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 4.1 (legal and technology risks of third-party data and software are mapped); MEASURE 2.10 (privacy risk is examined and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§170.315(b)(11)(iii): Decision support intervention selection; predictive decision support uses data in (iii)(A), Clinical Notes, and Assessment and Plan of Treatment [revised effective December 28, 2026 by ONC HTI-5, 91 FR 67916, Instruction 11; mislocated paragraph: this control's previous description, training data description, is not covered by (iii); the training data requirements in (iv)(B)(4) were removed effective December 28, 2026 by HTI-5, 91 FR 67916, Instruction 11]` -> `Cited paragraph revised effective December 28, 2026 (HTI-5, 91 FR 67916); mislocated control mapping deprecated`
- Citation state: `LLM03: Supply Chain (training data source and licensing provenance)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument, cites_superseded_content`

### SRF-L2-DEV-002: Demographic Representation Assessment
- Canonical control identifier: `srf.control.healthcare.SRF-L2-DEV-002` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain demographic_representation_rate >= [healthcare-srf-l2-dev-002-param: tier_defined number] within the at-model-development (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-model-development`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `DSP-24 (Data Differentiation and Relevance)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10(2)(f) (Appropriate data governance including bias examination)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Section 2.3: Bias, fairness, and representation` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§4.3: Intended use analysis` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.11 (fairness and bias are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§170.315(b)(11)(ii): Decision support configuration; identified users configure interventions by role; users provide feedback on evidence-based interventions, and identified users can export that feedback [revised effective December 28, 2026 by ONC HTI-5, 91 FR 67916, Instruction 11; mislocated paragraph: this control's previous description, inclusivity and bias description, is not covered by (ii); the demographic and bias requirements in (iv)(B)(4)(iii) and (iv)(B)(5) were removed effective December 28, 2026 by HTI-5, 91 FR 67916, Instruction 11]` -> `Cited paragraph revised effective December 28, 2026 (HTI-5, 91 FR 67916); mislocated control mapping deprecated`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument, cites_superseded_content`

### SRF-L2-DEV-003: PHI Isolation in Non-Production Environments
- Canonical control identifier: `srf.control.healthcare.SRF-L2-DEV-003` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain phi_detected_in_nonprod_rate == 0 (fixed number) within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `DSP-04 (Data Classification)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10(5) (Special categories data in testing)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `45 CFR §164.312(a)(1): Access control; §164.308(a)(3): Workforce access` -> `HIPAA Security Rule in force; proposed 2025 update is not final`
- Citation state: `§5.7: Software testing (data handling)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.10 (privacy risk is examined and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM02: Sensitive Information Disclosure` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L2-VV-001: External Validation Dataset Independence
- Canonical control identifier: `srf.control.healthcare.SRF-L2-VV-001` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that validation_cohort_independence_documented evaluates to True (fixed boolean) on the pre-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`pre-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `Article 10(3) (Testing data relevance and appropriateness)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Principle 4: Transparent with regulator` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 3.4: Performance testing and validation` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§5.7: System and software testing` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§7: Risk evaluation` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 1.3 (independent assessors are involved in TEVV); MEASURE 2.3 (performance is demonstrated for conditions similar to deployment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§170.315(b)(11)(iv): External validation process [removed/superseded effective December 28, 2026 by ONC HTI-5, 91 FR 67916, Instruction 11]` -> `Removed by HTI-5 effective December 28, 2026 (91 FR 67916)`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, cites_pending_instrument, locator_approximate, locator_unverified, cites_draft_instrument, cites_superseded_content`

### SRF-L2-VV-002: Subgroup Performance Equivalence
- Canonical control identifier: `srf.control.healthcare.SRF-L2-VV-002` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain subgroup_performance_gap_rate <= [healthcare-srf-l2-vv-002-param: tier_defined number] within the pre-deployment (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`pre-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `Article 10(2)(f) (Bias examination)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 15 (Accuracy across groups)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Section 3.4: Subgroup analysis` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§5: Risk estimation` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.11 (fairness and bias are evaluated across subgroups)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§170.315(b)(11)(ii): Decision support configuration; identified users configure interventions by role; users provide feedback on evidence-based interventions, and identified users can export that feedback [revised effective December 28, 2026 by ONC HTI-5, 91 FR 67916, Instruction 11; mislocated paragraph: this control's previous description, bias description and fairness, is not covered by (ii); the fairness and bias requirements in (iv)(B)(5) were removed effective December 28, 2026 by HTI-5, 91 FR 67916, Instruction 11]` -> `Cited paragraph revised effective December 28, 2026 (HTI-5, 91 FR 67916); mislocated control mapping deprecated`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, cites_pending_instrument, locator_approximate, cites_draft_instrument, locator_unverified, cites_superseded_content`

### SRF-L2-PMS-001: Input Distribution Drift Monitoring
- Canonical control identifier: `srf.control.healthcare.SRF-L2-PMS-001` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain psi_score <= [healthcare-srf-l2-pms-001-param: tier_defined number] within the rolling-30d (fixed duration) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`rolling-30d`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `MDS-10 (Model Continuous Monitoring)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 72 (Post-market monitoring obligations)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Principle 5: Lifecycle-oriented; monitoring plan required` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4.3: Real-world performance monitoring` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§6.2: Problem and modification process` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§10: Post-production activities` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.4 (the deployed AI system is monitored for changes in behavior and performance)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§170.315(b)(11)(v): Ongoing maintenance [removed/superseded effective December 28, 2026 by ONC HTI-5, 91 FR 67916, Instruction 11]` -> `Removed by HTI-5 effective December 28, 2026 (91 FR 67916)`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, effective_date_unconfirmed, locator_approximate, cites_draft_instrument, cites_superseded_content`

### SRF-L2-PMS-002: Real-World Data Quality Scoring
- Canonical control identifier: `srf.control.healthcare.SRF-L2-PMS-002` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain data_completeness_rate >= [healthcare-srf-l2-pms-002-param: tier_defined number] within the per-inference (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-inference`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `DSP-23 (Data Integrity Check)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 10(3) (Testing data relevance in production)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Section 4.2: Real-world data quality` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§6.2: Software problem resolution` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§10.2: Information from post-production phase` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.4 (deployed system inputs and behavior are monitored)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument`

### SRF-L2-PMS-003: Agent Context Store Integrity
- Canonical control identifier: `srf.control.healthcare.SRF-L2-PMS-003` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that context_store_integrity_verified evaluates to True (fixed boolean) on the per-agent-session (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-agent-session`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `AIS-14 (AI Cache Protection); DSP-23 (Data Integrity Check)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management for agentic AI)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Section 4.2: Data integrity in production` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `45 CFR §164.312(c)(1): Integrity controls` -> `HIPAA Security Rule in force; proposed 2025 update is not final`
- Citation state: `§5.7: Data integrity verification` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM08: Vector and Embedding Weaknesses (session and patient context store integrity)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument`

### SRF-L3-DEV-001: Human-in-the-Loop Gate for High-Stakes Outputs
- Canonical control identifier: `srf.control.healthcare.SRF-L3-DEV-001` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that hitl_gate_enforced evaluates to True (fixed boolean) on the per-high-risk-inference (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-high-risk-inference`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)
- Citation state: `GRC-15 (Human supervision)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 14 (Human oversight)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 14(4)(e) (Intervention capability)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Section 2.4: Human-machine interface design` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§5.2: Software requirements (user interface safety)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§6: Risk control (human oversight as control)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `GOVERN 3.2 (policies define human-AI configurations and oversight); MAP 3.5 (processes for human oversight are assessed)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§170.315(b)(11): DSI transparency and clinician review` -> `Section 170.315(b)(11) amended effective December 28, 2026; content not yet rechecked`
- Citation state: `LLM06: Excessive Agency; LLM09: Misinformation (unwarranted clinician reliance)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument, amended_provision_content_check`

### SRF-L3-DEV-002: AI Explanation Coverage for Clinical Decisions
- Canonical control identifier: `srf.control.healthcare.SRF-L3-DEV-002` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain explanation_coverage_rate >= [healthcare-srf-l3-dev-002-param: tier_defined number] within the rolling-7d (fixed duration) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`rolling-7d`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `Article 13 (Transparency and provision of information)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Principle 4: Transparent` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 2.4: Transparency of AI outputs` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§5.2: Software requirements (output transparency)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.9 (the AI model is explained, validated, and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§170.315(b)(11)(vi)(A): DSI transparency; rationale disclosure [removed/superseded effective December 28, 2026 by ONC HTI-5, 91 FR 67916, Instruction 11]` -> `Removed by HTI-5 effective December 28, 2026 (91 FR 67916)`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, cites_pending_instrument, locator_approximate, locator_unverified, cites_draft_instrument, cites_superseded_content`

### SRF-L3-DEV-003: Adversarial Robustness Testing Before Clinical Deployment
- Canonical control identifier: `srf.control.healthcare.SRF-L3-DEV-003` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that adversarial_testing_completed evaluates to True (fixed boolean) on the pre-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`pre-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `MDS-06 (Adversarial Attack Analysis); AIS-05 (Application Security Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9(5)(b) (Testing of high-risk AI systems)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Principle 2: Risk-based` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 3.3: Algorithmic testing including corner cases` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§5.7: Software testing` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§6.4: Risk control verification` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.6 (safety risks are evaluated and documented); MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM01: Prompt Injection; LLM09: Misinformation` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument`

### SRF-L3-VV-001: Clinical Workflow Usability Validation
- Canonical control identifier: `srf.control.healthcare.SRF-L3-VV-001` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that usability_study_completed evaluates to True (fixed boolean) on the pre-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`pre-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `Article 14(4) (Measures for human oversight)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Section 2.4: Human-machine interface; Human Factors guidance` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§5.7: System testing` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§5.6: Usability risk analysis (per IEC 62366)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.2 (evaluations involving human subjects meet applicable requirements); MAP 3.4 (operator proficiency requirements are defined)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, cites_pending_instrument, locator_approximate, cites_draft_instrument, locator_unverified`

### SRF-L3-VV-002: Prompt Injection and Input Manipulation Defense
- Canonical control identifier: `srf.control.healthcare.SRF-L3-VV-002` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that injection_defense_validated evaluates to True (fixed boolean) on the pre-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`pre-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `AIS-08 (Input Validation); AIS-15 (Prompt Differentiation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9(5)(b) (Testing including cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Section 3.3: Generative AI-specific testing` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `45 CFR §164.308(a)(1): Security risk analysis` -> `HIPAA Security Rule in force; proposed 2025 update is not final`
- Citation state: `§5.7: Software testing (security)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§6.4: Risk control verification` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM01: Prompt Injection` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument`

### SRF-L3-PMS-001: Clinician Override Rate Monitoring
- Canonical control identifier: `srf.control.healthcare.SRF-L3-PMS-001` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain clinician_override_rate <= [healthcare-srf-l3-pms-001-param: tier_defined number] within the rolling-30d (fixed duration) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`rolling-30d`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `Article 72 (Post-market monitoring)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Principle 5: Lifecycle monitoring` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4.3: Real-world performance monitoring` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§6.2: Problem and modification process` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§10.2: Post-production information` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 4.1 (post-deployment monitoring captures input from users and other AI actors)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§170.315(b)(11)(v): Ongoing maintenance assessment [removed/superseded effective December 28, 2026 by ONC HTI-5, 91 FR 67916, Instruction 11]` -> `Removed by HTI-5 effective December 28, 2026 (91 FR 67916)`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, effective_date_unconfirmed, locator_approximate, locator_unverified, cites_draft_instrument, cites_superseded_content`

### SRF-L3-PMS-002: Safety-Critical Output Filter Bypass Rate
- Canonical control identifier: `srf.control.healthcare.SRF-L3-PMS-002` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain output_filter_bypass_rate == 0 (fixed number) within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `AIS-09 (Output Validation); TVM-11 (Guardrails)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 15 (Accuracy and robustness)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Section 4.3: Safety monitoring` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§6.2: Problem resolution` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§9: Residual risk evaluation` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.6 (safety risks are evaluated and documented); MANAGE 2.4 (mechanisms are in place to supersede or disengage systems that deviate from intended use)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM05: Improper Output Handling` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument`

### SRF-L3-PMS-003: Agentic Task Boundary Enforcement
- Canonical control identifier: `srf.control.healthcare.SRF-L3-PMS-003` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain unauthorized_scope_access_rate == 0 (fixed number) within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `AIS-11 (Agents Security Boundaries); IAM-19 (Agent Access Restriction)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management for autonomous AI)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Section 2.4: Intended use boundary enforcement` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `45 CFR §164.312(a)(1): Minimum necessary access` -> `HIPAA Security Rule in force; proposed 2025 update is not final`
- Citation state: `§6: Risk control (scope limitation)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 2.4 (mechanisms are in place to disengage systems that deviate from intended use); MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM06: Excessive Agency` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument`

### SRF-L4-DEV-001: SMART on FHIR Authentication and Scoped Authorization
- Canonical control identifier: `srf.control.healthcare.SRF-L4-DEV-001` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that smart_fhir_auth_enforced evaluates to True (fixed boolean) on the continuous (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `IAM-14 (Strong Authentication); IAM-16 (Authorization Mechanisms)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 6: Access Control Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management, access security)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `45 CFR §164.312(d): Person authentication; §164.312(a)(1): Access control` -> `HIPAA Security Rule in force; proposed 2025 update is not final`
- Citation state: `§5.2: Software requirements (authentication)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§170.315(g)(10): Standardized API (SMART on FHIR)` -> `ONC HTI-1 as amended by HTI-5 (91 FR 67916), Instruction 11 effective December 28, 2026`
- Citation state: `LLM06: Excessive Agency (over-privileged service account scopes)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-DEV-002: FHIR AuditEvent Logging Completeness
- Canonical control identifier: `srf.control.healthcare.SRF-L4-DEV-002` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain audit_log_completeness_rate >= [healthcare-srf-l4-dev-002-param: tier_defined number] within the rolling-24h (fixed duration) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`rolling-24h`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `LOG-03 (Security Monitoring and Alerting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 8: Audit Log Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 12 (Record-keeping)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `45 CFR §164.312(b): Audit controls` -> `HIPAA Security Rule in force; proposed 2025 update is not final`
- Citation state: `MEASURE 2.8 (transparency and accountability are examined and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§170.315(d)(2): Auditable events and tamper-resistance` -> `ONC HTI-1 as amended by HTI-5 (91 FR 67916), Instruction 11 effective December 28, 2026`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-DEV-003: PHI Encryption at Rest and in Transit
- Canonical control identifier: `srf.control.healthcare.SRF-L4-DEV-003` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that phi_encryption_enforced evaluates to True (fixed boolean) on the continuous (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `CEK-03 (Data Encryption, including in-use)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 3: Data Protection` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management, data security)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `45 CFR §164.312(a)(2)(iv): Encryption; §164.312(e)(2)(ii): Encryption in transit` -> `HIPAA Security Rule in force; proposed 2025 update is not final`
- Citation state: `§5.2: Software requirements (data security)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.10 (privacy risk is examined and documented); MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate`

### SRF-L4-VV-001: Platform Security Assessment Before Clinical Deployment
- Canonical control identifier: `srf.control.healthcare.SRF-L4-VV-001` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that platform_pentest_completed evaluates to True (fixed boolean) on the pre-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`pre-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `TVM-06 (Penetration Testing)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 18: Penetration Testing` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9(5)(b) (Testing including cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Section 3.2: Cybersecurity considerations` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `45 CFR §164.308(a)(8): Evaluation standard` -> `HIPAA Security Rule in force; proposed 2025 update is not final`
- Citation state: `§5.7: Software testing (security)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§6.4: Risk control verification` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument`

### SRF-L4-VV-002: Clinical Guardrail Configuration Baseline Verification
- Canonical control identifier: `srf.control.healthcare.SRF-L4-VV-002` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that guardrail_configuration_verified evaluates to True (fixed boolean) on the at-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `TVM-11 (Guardrails)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management controls active)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Principle 1: Focused and verifiable` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 3.2: Safety controls verification` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§5.7: System testing (guardrail verification)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§6.4: Risk control verification` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.6 (safety risks are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM05: Improper Output Handling` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument`

### SRF-L4-PMS-001: Unauthorized Access Attempt Monitoring
- Canonical control identifier: `srf.control.healthcare.SRF-L4-PMS-001` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain confirmed_unauthorized_access_rate == 0 (fixed number) within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)
- Citation state: `LOG-03 (Security Monitoring and Alerting); LOG-13 (Failures and Anomalies Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 72 (Post-market monitoring including security)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Section 4: Post-market cybersecurity monitoring` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `45 CFR §164.308(a)(6)(ii): Response and reporting` -> `HIPAA Security Rule in force; proposed 2025 update is not final`
- Citation state: `§10.2: Post-production information` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented); MANAGE 4.3 (incidents and errors are communicated)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, effective_date_unconfirmed, locator_approximate, cites_draft_instrument`

### SRF-L4-PMS-002: Clinical AI Platform Availability SLA
- Canonical control identifier: `srf.control.healthcare.SRF-L4-PMS-002` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain platform_availability_rate >= [healthcare-srf-l4-pms-002-param: tier_defined number] within the rolling-30d (fixed duration) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`rolling-30d`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)
- Citation state: `Article 15 (Accuracy, robustness, and cybersecurity)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Section 4: Post-market performance` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `45 CFR §164.312(a)(2)(ii): Emergency access; §164.310(a)(2)(i): Contingency plan` -> `HIPAA Security Rule in force; proposed 2025 update is not final`
- Citation state: `§6: Risk control (availability)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.5 (the deployed system is demonstrated to be valid and reliable)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, cites_pending_instrument, locator_approximate, cites_draft_instrument, locator_unverified`

### SRF-L4-PMS-003: Runtime Model Artifact Integrity Verification
- Canonical control identifier: `srf.control.healthcare.SRF-L4-PMS-003` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that model_artifact_integrity_verified evaluates to True (fixed boolean) on the at-each-model-load (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-each-model-load`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `MDS-08 (Model Integrity Checks)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management, integrity controls)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Principle 1: Verifiable modification scope` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4: Post-market integrity assurance` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `45 CFR §164.312(c)(1): Integrity` -> `HIPAA Security Rule in force; proposed 2025 update is not final`
- Citation state: `§6.3: Software modification process` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.7 (security and resilience are evaluated and documented); MANAGE 3.1 (AI risks from third-party resources are monitored)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03: Supply Chain; LLM04: Data and Model Poisoning` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument`

### SRF-L5-DEV-001: Model Card and SaMD Definition Statement
- Canonical control identifier: `srf.control.healthcare.SRF-L5-DEV-001` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that model_card_complete evaluates to True (fixed boolean) on the at-model-development (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-model-development`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `10` (instrument identity only)
- Citation state: `MDS-03 (Model Documentation); MDS-04 (Model Documentation Requirements)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 11 (Technical documentation)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 13 (Transparency)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Principle 4: Transparent documentation` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 2.1: Device description and labeling` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§5.2: Software requirements specification` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§4.2: Intended use description` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 2.2 (information about the AI system knowledge limits is documented); MEASURE 2.8 (transparency and accountability are examined and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§170.315(b)(11)(i): Decision support intervention interaction; interventions occur when a user interacts with the technology [unchanged by ONC HTI-5, 91 FR 67916, Instruction 11, effective December 28, 2026; mislocated paragraph: this control's previous description, DSI source attributes disclosure, is not covered by (i); the source attribute requirements in (iv) and (v) were removed effective December 28, 2026 by HTI-5, 91 FR 67916, Instruction 11]` -> `Cited paragraph (b)(11)(i) unchanged by HTI-5 (91 FR 67916); mislocated control mapping deprecated as of December 28, 2026`
- Citation state: `LLM09: Misinformation (documented limitations counter unwarranted reliance)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument, cites_superseded_content`

### SRF-L5-DEV-002: Software of Unknown Provenance (SOUP) Documentation
- Canonical control identifier: `srf.control.healthcare.SRF-L5-DEV-002` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that soup_documentation_complete evaluates to True (fixed boolean) on the at-model-development (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-model-development`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `STA-11 (Supply Chain Agreement Review); STA-14 (Supply Chain Governance Review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 11 (Technical documentation)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Section 2.2: Algorithm description (component provenance)` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§8: Software configuration management; SOUP documentation` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§4.2: Hazard identification (from third-party components)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MAP 4.1 (legal and technology risks of third-party components are mapped); MANAGE 3.1 (AI risks from third-party resources are monitored)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03: Supply Chain` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument`

### SRF-L5-DEV-003: Pre-Deployment Safety Evaluation (ISO 14971)
- Canonical control identifier: `srf.control.healthcare.SRF-L5-DEV-003` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that iso14971_risk_file_approved evaluates to True (fixed boolean) on the pre-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`pre-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)
- Citation state: `GRC-10 (AI Impact Assessment)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Principle 2: Risk-based` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 3.1: Risk management documentation` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§4.3: Safety classification (informed by risk file)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§7: Risk evaluation; §8: Risk control; §9: Residual risk` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 2.6 (safety risks are evaluated and documented); MAP 5.1 (likelihood and magnitude of impacts are assessed)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument`

### SRF-L5-VV-001: Independent Clinical Validation
- Canonical control identifier: `srf.control.healthcare.SRF-L5-VV-001` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that independent_validation_completed evaluates to True (fixed boolean) on the pre-deployment (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`pre-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `A&A-02 (Independent Assessments)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 43 (Conformity assessment by Notified Body)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Principle 4: Transparent with regulator` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 3.4: Independent testing and validation` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§5.7: System testing (independence requirement)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§7: Risk evaluation (independent review)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MEASURE 1.3 (independent assessors are involved in TEVV)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§170.315(b)(11)(iv): External validation [removed/superseded effective December 28, 2026 by ONC HTI-5, 91 FR 67916, Instruction 11]` -> `Removed by HTI-5 effective December 28, 2026 (91 FR 67916)`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, effective_date_unconfirmed, locator_approximate, cites_draft_instrument, cites_superseded_content`

### SRF-L5-VV-002: Model Artifact Signing and Supply-Chain Provenance
- Canonical control identifier: `srf.control.healthcare.SRF-L5-VV-002` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that model_artifact_signed evaluates to True (fixed boolean) on the at-artifact-build (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`at-artifact-build`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `MDS-09 (Model Signing/Ownership Verification)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 9 (Risk management system)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Article 13 (Transparency and provision of information to deployers)` -> `High-risk Chapter III Sections 1 to 3: Annex III systems from 2 December 2027; Annex I product systems from 2 August 2028`
- Citation state: `Principle 1: Verifiable modification scope` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 3.2: Cybersecurity and supply chain` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§5.5: Software unit implementation (artifact management)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 3.1 (AI risks from third-party resources are monitored); MEASURE 2.7 (security and resilience are evaluated and documented)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03: Supply Chain; LLM04: Data and Model Poisoning` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, cites_pending_instrument, locator_approximate, cites_draft_instrument`

### SRF-L5-PMS-001: Post-Market Performance Monitoring Plan
- Canonical control identifier: `srf.control.healthcare.SRF-L5-PMS-001` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that pms_plan_active evaluates to True (fixed boolean) on the per-monitoring-cadence (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-monitoring-cadence`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)
- Citation state: `MDS-10 (Model Continuous Monitoring)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 72 (Post-market monitoring plan)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Principle 5: Lifecycle-oriented monitoring plan` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Section 4: Post-market monitoring requirements` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `§6.2: Problem and modification process` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§10: Post-production activities` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 4.1 (post-deployment monitoring plans are implemented); MEASURE 2.4 (the deployed AI system is monitored)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§170.315(b)(11)(v): Ongoing maintenance assessment [removed/superseded effective December 28, 2026 by ONC HTI-5, 91 FR 67916, Instruction 11]` -> `Removed by HTI-5 effective December 28, 2026 (91 FR 67916)`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, effective_date_unconfirmed, locator_approximate, cites_draft_instrument, cites_superseded_content`

### SRF-L5-PMS-002: Vulnerability Disclosure and Patch Response SLA
- Canonical control identifier: `srf.control.healthcare.SRF-L5-PMS-002` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain cve_critical_patch_days <= [healthcare-srf-l5-pms-002-param: tier_defined number] within the per-cve (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-cve`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)
- Citation state: `TVM-07 (Vulnerability Remediation Schedule); TVM-09 (Vulnerability Management Reporting)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `CIS Control 7: Continuous Vulnerability Management` -> `Register entry treated as current; no reviewed state row`
- Citation state: `Article 72 (Post-market monitoring including cybersecurity)` -> `Acts on high-risk systems; official date unconfirmed pending reviewer check of Articles 43, 47, 49, 72, 73, and 86`
- Citation state: `Section 4: Post-market cybersecurity obligations` -> `FDA TPLC draft guidance, January 2025`
- Citation state: `45 CFR §164.308(a)(1)(ii)(B): Risk management` -> `HIPAA Security Rule in force; proposed 2025 update is not final`
- Citation state: `§6.2: Software problem resolution` -> `Register entry treated as current; no reviewed state row`
- Citation state: `§10.2: Post-production information (vulnerability feedback)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `MANAGE 3.1 (AI risks from third-party resources are monitored); MANAGE 4.3 (incidents and errors are communicated)` -> `Register entry treated as current; no reviewed state row`
- Citation state: `LLM03: Supply Chain (CVEs in inference frameworks and SOUP libraries)` -> `Register entry treated as current; no reviewed state row`
- Gaps: `citation_unverified, crosswalk_unreviewed, no_verification_date, watchlist_not_reviewed, locator_unverified, effective_date_unconfirmed, locator_approximate, cites_draft_instrument`

## Section 4. Enforcement and Exceptions
Threshold breaches trigger the stated breach_action or the organization's local override. Exceptions require documented approval.

## Section 5. Revision History
Maintained in organization-local overlays (`customer_local.revision_history`).
