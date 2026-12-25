# Artificial Intelligence Shared Responsibility Framework Phase 1 Canonical Policy Statements

- Schema version: `0.5.0`
- Export kind: `public_canonical`
- Statement count: `10`

## Section 1. Purpose
State the organization's rules for developing, procuring, and using artificial intelligence (AI) systems.

## Section 2. Scope
Applies to artificial intelligence (AI) systems in scope of the statements in Section 3.

## Section 3. Policy Statements

### pol1-euaia-provider: EU AI Act Provider Obligations
- Obligation verb: `undetermined` (`preserved_no_must_review_required`)
- Automated interpretation allowed: `False`
- Publication status: `eligible_for_review`
- Suggested accountable role (non-binding): `ai-system-governance` (`suggested`)
- Layers: `L1`
- Source driver text (verbatim): `EU AI Act Art. 16-27`
- Parent drivers: eu-ai-act [resolved, binding_instrument, instrument_identity_only]
- Statement (verbatim_source): As a provider of AI systems placed on the EU market, we comply with all obligations under EU AI Act Articles 16-27: conformity assessment, technical documentation, quality management, post-market monitoring, and incident reporting for high-risk AI systems.

### pol2-euaia-deployer: EU AI Act Deployer Obligations
- Obligation verb: `undetermined` (`preserved_no_must_review_required`)
- Automated interpretation allowed: `False`
- Publication status: `eligible_for_review`
- Suggested accountable role (non-binding): `ai-system-governance` (`suggested`)
- Layers: `L1`
- Source driver text (verbatim): `EU AI Act Art. 26`
- Parent drivers: eu-ai-act [resolved, binding_instrument, instrument_identity_only]
- Statement (verbatim_source): As a deployer of high-risk AI systems we comply with EU AI Act Article 26 obligations: maintaining human oversight, using systems only for intended purposes, ensuring staff competency, and logging operations as required.

### pol3-euaia-high-risk: High-Risk AI System Controls
- Obligation verb: `undetermined` (`preserved_no_must_review_required`)
- Automated interpretation allowed: `False`
- Publication status: `eligible_for_review`
- Suggested accountable role (non-binding): `application-developer` (`suggested`)
- Layers: `L3`
- Source driver text (verbatim): `EU AI Act Annex III; Art. 9-15`
- Parent drivers: eu-ai-act [resolved, binding_instrument, instrument_identity_only]
- Statement (verbatim_source): AI systems classified as high-risk under EU AI Act Annex III require: risk management systems, data governance, technical documentation, transparency to users, human oversight measures, accuracy standards, and cybersecurity controls.

### pol4-nist-govern: AI Risk Governance Policy
- Obligation verb: `undetermined` (`preserved_no_must_review_required`)
- Automated interpretation allowed: `False`
- Publication status: `eligible_for_review`
- Suggested accountable role (non-binding): `ai-system-governance` (`suggested`)
- Layers: `L1`
- Source driver text (verbatim): `NIST AI RMF GOVERN 1.1-6.2`
- Parent drivers: nist-ai-rmf [resolved, voluntary_standard, instrument_identity_only]
- Statement (verbatim_source): We implement an AI risk governance framework aligned with NIST AI RMF GOVERN function. This includes defining AI risk tolerance, establishing roles and responsibilities, creating policies and procedures, and ensuring organizational accountability for AI risk management.

### pol5-hipaa: AI & HIPAA Compliance
- Obligation verb: `shall` (`normalized_must_to_shall`)
- Automated interpretation allowed: `False`
- Publication status: `withheld_source_correction_required`
- Suggested accountable role (non-binding): `data-provider` (`suggested`)
- Layers: `L2`
- Source driver text (verbatim): `HIPAA Security Rule §164.308; §164.314`
- Parent drivers: hipaa-security-rule [resolved, binding_instrument, instrument_identity_only]
- WITHHELD NOTICE: Source template pol5-hipaa in tools/policy-pyramid/data.json (line 218) attributes technical safeguards (access controls, audit controls, integrity controls, and transmission security) to 45 CFR §164.308 (Administrative Safeguards). Those technical safeguards belong under 45 CFR §164.312 (Technical Safeguards) per United States Department of Health and Human Services (HHS) technical safeguards guidance (https://www.hhs.gov/sites/default/files/ocr/privacy/hipaa/administrative/securityrule/techsafeguards.pdf). In addition, the Health Insurance Portability and Accountability Act (HIPAA) Security Rule applies specifically to electronic Protected Health Information (ePHI), and Business Associate Agreement requirements depend on whether the vendor is a business associate under 45 CFR §160.103 and §164.314 per HHS business associate guidance (https://www.hhs.gov/hipaa/for-professionals/faq/do-the-hipaa-rules-require-csps/index.html). Original source text is preserved verbatim; this template is withheld from approved normative output until the source file is corrected and reviewed.
- Statement (normalized_from_source): AI systems that access, process, or generate Protected Health Information (PHI) shall comply with HIPAA Security Rule §164.308: access controls, audit controls, integrity controls, and transmission security. All AI vendors with PHI access require a Business Associate Agreement (BAA).

### pol6-fcra: AI & Fair Credit Reporting
- Obligation verb: `mixed` (`normalized_must_to_shall`)
- Automated interpretation allowed: `False`
- Publication status: `eligible_for_review`
- Suggested accountable role (non-binding): `ai-system-governance` (`suggested`)
- Layers: `L1`
- Source driver text (verbatim): `FCRA §1681; CFPB Circular 2022-03`
- Parent drivers: UNRESOLVED [unresolved, unresolved, unresolved]
- Statement (normalized_from_source): AI systems used in credit decisioning shall comply with the Fair Credit Reporting Act. Adverse action notices shall be provided when AI contributes to credit denials. AI models shall not use prohibited data as proxy variables for credit decisions.
- Clauses:
  - Clause 1 (`shall`, `positive`): AI systems used in credit decisioning shall comply with the Fair Credit Reporting Act.
  - Clause 2 (`shall`, `positive`): Adverse action notices shall be provided when AI contributes to credit denials.
  - Clause 3 (`shall_not`, `negative`): AI models shall not use prohibited data as proxy variables for credit decisions.

### pol7-sr117: Model Risk Management (SR 26-2)
- Obligation verb: `shall` (`normalized_must_to_shall`)
- Automated interpretation allowed: `True`
- Publication status: `eligible_for_review`
- Suggested accountable role (non-binding): `ai-system-governance` (`suggested`)
- Layers: `L1`
- Source driver text (verbatim): `Federal Reserve SR 26-2; OCC Bulletin 2026-13`
- Parent drivers: sr-26-2 [resolved, binding_instrument, instrument_identity_only]; UNRESOLVED [unresolved, unresolved, unresolved]
- Statement (normalized_from_source): AI and ML models used in financial decision-making shall follow model risk management practices per Federal Reserve SR 26-2 (April 17, 2026), which supersedes SR 11-7 and SR 21-8: model validation, documentation, ongoing monitoring, and board-level oversight of material model risk.

### pol8-gdpr: AI & GDPR Obligations
- Obligation verb: `shall` (`normalized_must_to_shall`)
- Automated interpretation allowed: `True`
- Publication status: `eligible_for_review`
- Suggested accountable role (non-binding): `data-provider` (`suggested`)
- Layers: `L2`
- Source driver text (verbatim): `GDPR Art. 22; Art. 35; Recital 71`
- Parent drivers: gdpr [resolved, binding_instrument, instrument_identity_only]
- Statement (normalized_from_source): AI systems processing personal data of EU/UK residents shall comply with GDPR. Article 22 restrictions on solely automated decision-making apply. DPIAs are required for high-risk AI processing. Data subjects retain rights to explanation and human review.

### pol9-iso42001: ISO 42001 AI Management System Policy
- Obligation verb: `undetermined` (`preserved_no_must_review_required`)
- Automated interpretation allowed: `False`
- Publication status: `eligible_for_review`
- Suggested accountable role (non-binding): `ai-system-governance` (`suggested`)
- Layers: `L1`
- Source driver text (verbatim): `ISO/IEC 42001:2023 Clause 5.2`
- Parent drivers: iso-42001 [resolved, voluntary_standard, instrument_identity_only]
- Statement (verbatim_source): The organization commits to establishing, implementing, maintaining, and continually improving an AI Management System (AIMS) aligned with ISO/IEC 42001. Top management establishes an AI policy appropriate to the organization's purpose and supporting strategic direction.

### pol10-eo14110: Federal AI Use (OMB M-25-21)
- Obligation verb: `shall` (`normalized_must_to_shall`)
- Automated interpretation allowed: `True`
- Publication status: `eligible_for_review`
- Suggested accountable role (non-binding): `ai-system-governance` (`suggested`)
- Layers: `L1`
- Source driver text (verbatim): `OMB M-25-21; EO 14148 revokes EO 14110`
- Parent drivers: omb-m-25-21 [resolved, binding_instrument, instrument_identity_only]; UNRESOLVED [unresolved, unresolved, unresolved]
- Statement (normalized_from_source): Executive Order 14110 is revoked (EO 14148, "Initial Rescissions of Harmful Executive Orders and Actions", January 20, 2025). OMB M-24-10 was rescinded and replaced by OMB M-25-21 (April 3, 2025). Federal agencies shall follow M-25-21 for AI governance, high-impact use cases, and minimum risk management practices.

## Section 4. Enforcement and Exceptions
Exceptions require documented approval by the approval authority. Enforcement follows the organization's own governance policy.

## Section 5. Revision History
Maintained in organization-local overlays (`customer_local.revision_history`).
