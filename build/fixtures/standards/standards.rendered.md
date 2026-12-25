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

### SRF-COM-L1-002: AI Use Within the Acceptable Use Policy
- Canonical control identifier: `srf.control.common.SRF-COM-L1-002` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-users`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_use_conformance_review_coverage >= [srf-com-l1-002-param: tier_defined percentage] within the annual-review (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)

### SRF-COM-L1-003: Acceptable Use Policy Issued, Versioned, and Reviewed
- Canonical control identifier: `srf.control.common.SRF-COM-L1-003` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that aup_issued_versioned_and_reviewed evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)

### SRF-COM-L1-004: AI Use-Case and System Inventory with Risk Tier
- Canonical control identifier: `srf.control.common.SRF-COM-L1-004` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_inventory_entry_completeness >= [srf-com-l1-004-param: tier_defined percentage] within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)

### SRF-COM-L1-005: AI Governance Body, Named Accountable Executive, and Risk Appetite
- Canonical control identifier: `srf.control.common.SRF-COM-L1-005` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall verify that governance_body_executive_and_appetite_current evaluates to True (fixed boolean) on the annual-review (fixed schedule) schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: examine (derived_default, effectiveness=False), interview (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)

### SRF-COM-L1-006: Third-Party AI Supplier Register, Due Diligence, and Contract Terms
- Canonical control identifier: `srf.control.common.SRF-COM-L1-006` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_supplier_register_coverage >= [srf-com-l1-006-param: tier_defined percentage] within the annual-review (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `12` (instrument identity only)

### SRF-COM-L1-007: AI Impact Assessment Before Deployment and on Material Change
- Canonical control identifier: `srf.control.common.SRF-COM-L1-007` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain impact_assessment_before_go_live_coverage >= [srf-com-l1-007-param: tier_defined percentage] within the per-deployment (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)

### SRF-COM-L1-008: AI Incident Response and Reporting
- Canonical control identifier: `srf.control.common.SRF-COM-L1-008` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_incident_deadline_adherence >= [srf-com-l1-008-param: tier_defined percentage] within the annual (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)

### SRF-COM-L1-009: AI Training and Literacy by Role
- Canonical control identifier: `srf.control.common.SRF-COM-L1-009` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_role_training_currency >= [srf-com-l1-009-param: tier_defined percentage] within the annual (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)

### SRF-COM-L1-010: AI Change Management, Monitoring Plan, and Decommission
- Canonical control identifier: `srf.control.common.SRF-COM-L1-010` | Status: `draft_control`
- Layer: `L1` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_lifecycle_control_coverage >= [srf-com-l1-010-param: tier_defined percentage] within the annual-review (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)

### SRF-COM-L2-001: Training, Fine-Tuning, and RAG Data Provenance and Authority to Use
- Canonical control identifier: `srf.control.common.SRF-COM-L2-001` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain dataset_provenance_record_coverage >= [srf-com-l2-001-param: tier_defined percentage] within the annual-review (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `10` (instrument identity only)

### SRF-COM-L2-002: Classification and Labeling of AI-Accessible Data
- Canonical control identifier: `srf.control.common.SRF-COM-L2-002` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_accessible_store_label_coverage >= [srf-com-l2-002-param: tier_defined percentage] within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `12` (instrument identity only)

### SRF-COM-L2-003: Data Quality, Representativeness, and Bias Assessment
- Canonical control identifier: `srf.control.common.SRF-COM-L2-003` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain data_quality_and_bias_assessment_currency >= [srf-com-l2-003-param: tier_defined percentage] within the annual (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)

### SRF-COM-L2-004: Input and Data Drift Monitoring
- Canonical control identifier: `srf.control.common.SRF-COM-L2-004` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain input_drift_score <= [srf-com-l2-004-param: tier_defined number] within the [srf-com-l2-004-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`unverified_proposal`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)

### SRF-COM-L2-005: AI Decision and Interaction Log Retention
- Canonical control identifier: `srf.control.common.SRF-COM-L2-005` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_log_retention_compliance >= [srf-com-l2-005-param: tier_defined percentage] within the annual-review (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)

### SRF-COM-L2-006: Data Boundary, Minimization, and Egress Control
- Canonical control identifier: `srf.control.common.SRF-COM-L2-006` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain data_boundary_verification_currency >= [srf-com-l2-006-param: tier_defined percentage] within the annual (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `11` (instrument identity only)

### SRF-COM-L2-007: Poisoning Checks Before Training, Fine-Tuning, or RAG Ingestion
- Canonical control identifier: `srf.control.common.SRF-COM-L2-007` | Status: `draft_control`
- Layer: `L2` | Accountable role: `data-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ingestion_poisoning_check_coverage >= [srf-com-l2-007-param: tier_defined percentage] within the per-system (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-system`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)

### SRF-COM-L2-008: Runtime Protection of RAG Stores, Agent Memory, and Context Stores
- Canonical control identifier: `srf.control.common.SRF-COM-L2-008` | Status: `draft_control`
- Layer: `L2` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain runtime_store_protection_coverage >= [srf-com-l2-008-param: tier_defined percentage] within the per-system (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-system`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `11` (instrument identity only)

### SRF-COM-L3-001: Prompt Injection Defense and Detection
- Canonical control identifier: `srf.control.common.SRF-COM-L3-001` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain prompt_injection_defense_coverage >= [srf-com-l3-001-param: tier_defined percentage] within the [srf-com-l3-001-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)

### SRF-COM-L3-002: Agent Task Boundary and Tool-Execution Authorization
- Canonical control identifier: `srf.control.common.SRF-COM-L3-002` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain agent_scope_and_tool_check_coverage >= [srf-com-l3-002-param: tier_defined percentage] within the per-deployment (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)

### SRF-COM-L3-003: Human Oversight Gate for High-Impact Outputs and Actions
- Canonical control identifier: `srf.control.common.SRF-COM-L3-003` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain high_impact_approval_coverage >= [srf-com-l3-003-param: tier_defined percentage] within the annual (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)

### SRF-COM-L3-004: Operator Override and Stop Capability, Tested
- Canonical control identifier: `srf.control.common.SRF-COM-L3-004` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain stop_test_coverage >= [srf-com-l3-004-param: tier_defined percentage] within the annual (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)

### SRF-COM-L3-005: Explanation, Notice, and Appeal for Adverse Decisions
- Canonical control identifier: `srf.control.common.SRF-COM-L3-005` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain adverse_decision_notice_and_appeal_coverage >= [srf-com-l3-005-param: tier_defined percentage] within the annual-review (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual-review`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `6` (instrument identity only)

### SRF-COM-L3-006: Output Filtering and Content Safety
- Canonical control identifier: `srf.control.common.SRF-COM-L3-006` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain output_filter_measurement_coverage >= [srf-com-l3-006-param: tier_defined percentage] within the [srf-com-l3-006-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)

### SRF-COM-L3-007: Pre-Deployment Testing, Red Teaming, and Adversarial Robustness
- Canonical control identifier: `srf.control.common.SRF-COM-L3-007` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain pre_deployment_test_coverage >= [srf-com-l3-007-param: tier_defined percentage] within the per-deployment (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-deployment`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)

### SRF-COM-L3-008: AI Interaction Disclosure and Content Labeling
- Canonical control identifier: `srf.control.common.SRF-COM-L3-008` | Status: `draft_control`
- Layer: `L3` | Accountable role: `application-developer`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_disclosure_and_label_coverage >= [srf-com-l3-008-param: tier_defined percentage] within the per-system (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-system`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `5` (instrument identity only)

### SRF-COM-L4-001: Model gateway authentication and authorization, including agent identities
- Canonical control identifier: `srf.control.common.SRF-COM-L4-001` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain model_endpoint_auth_coverage >= [srf-com-l4-001-param: tier_defined percentage] within the [srf-com-l4-001-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `12` (instrument identity only)

### SRF-COM-L4-002: Guardrail configuration baseline, change control, and bypass monitoring
- Canonical control identifier: `srf.control.common.SRF-COM-L4-002` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain guardrail_baseline_change_and_bypass_coverage >= [srf-com-l4-002-param: tier_defined percentage] within the [srf-com-l4-002-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `11` (instrument identity only)

### SRF-COM-L4-003: Audit logging and runtime anomaly monitoring
- Canonical control identifier: `srf.control.common.SRF-COM-L4-003` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_request_log_and_alert_review_coverage >= [srf-com-l4-003-param: tier_defined percentage] within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `10` (instrument identity only)

### SRF-COM-L4-004: Encryption of AI data and model weights at rest and in transit
- Canonical control identifier: `srf.control.common.SRF-COM-L4-004` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain ai_data_and_weight_encryption_coverage >= [srf-com-l4-004-param: tier_defined percentage] within the quarterly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`quarterly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `11` (instrument identity only)

### SRF-COM-L4-005: Model serving availability and capacity target
- Canonical control identifier: `srf.control.common.SRF-COM-L4-005` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain serving_availability_capacity_and_failover_coverage >= [srf-com-l4-005-param: tier_defined percentage] within the monthly (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`monthly`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)

### SRF-COM-L4-006: Model artifact integrity verification at load
- Canonical control identifier: `srf.control.common.SRF-COM-L4-006` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-model-serving`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain signed_safe_artifact_load_coverage >= [srf-com-l4-006-param: tier_defined percentage] within the per-load (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-load`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `10` (instrument identity only)

### SRF-COM-L4-007: Model version pinning, staged rollout, and rollback
- Canonical control identifier: `srf.control.common.SRF-COM-L4-007` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-model-serving`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain measured_rollback_time <= [srf-com-l4-007-param: tier_defined duration] within the per-rollout (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-rollout`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)

### SRF-COM-L4-008: Inference endpoint isolation, tenant separation, and egress control
- Canonical control identifier: `srf.control.common.SRF-COM-L4-008` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain tenant_isolation_and_default_deny_egress_coverage >= [srf-com-l4-008-param: tier_defined percentage] within the continuous (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`continuous`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `9` (instrument identity only)

### SRF-COM-L4-009: Platform security assessment and vulnerability management
- Canonical control identifier: `srf.control.common.SRF-COM-L4-009` | Status: `draft_control`
- Layer: `L4` | Accountable role: `ai-platform-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain platform_assessment_and_patch_coverage >= [srf-com-l4-009-param: tier_defined percentage] within the [srf-com-l4-009-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `11` (instrument identity only)

### SRF-COM-L5-001: Model card and model documentation
- Canonical control identifier: `srf.control.common.SRF-COM-L5-001` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain model_card_coverage >= [srf-com-l5-001-param: tier_defined percentage] within the [srf-com-l5-001-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)

### SRF-COM-L5-002: Model artifact signing and provenance at release
- Canonical control identifier: `srf.control.common.SRF-COM-L5-002` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain signed_release_and_ai_bill_of_materials_coverage >= [srf-com-l5-002-param: tier_defined percentage] within the annual (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`annual`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `11` (instrument identity only)

### SRF-COM-L5-003: Vulnerability disclosure and patch time limits
- Canonical control identifier: `srf.control.common.SRF-COM-L5-003` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain vulnerability_notice_and_fix_coverage >= [srf-com-l5-003-param: tier_defined percentage] within the per-vulnerability (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-vulnerability`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `11` (instrument identity only)

### SRF-COM-L5-004: Pre-release safety, security, and fairness evaluation
- Canonical control identifier: `srf.control.common.SRF-COM-L5-004` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain prerelease_evaluation_and_baseline_coverage >= [srf-com-l5-004-param: tier_defined percentage] within the per-release (fixed schedule) measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`per-release`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `8` (instrument identity only)

### SRF-COM-L5-005: Model change, drift, and performance notice to deployers
- Canonical control identifier: `srf.control.common.SRF-COM-L5-005` | Status: `draft_control`
- Layer: `L5` | Accountable role: `model-provider`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain deployer_notice_within_recorded_period >= [srf-com-l5-005-param: tier_defined percentage] within the [srf-com-l5-005-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`specified`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `7` (instrument identity only)

### SRF-COM-L5-006: Independent model validation
- Canonical control identifier: `srf.control.common.SRF-COM-L5-006` | Status: `draft_control`
- Layer: `L5` | Accountable role: `ai-system-governance`
- Statement provenance: `derived_threshold_summary` | Covers full control duties: `False`
- Rendered requirement summary: The organization shall maintain independent_validation_coverage >= [srf-com-l5-006-param: tier_defined percentage] within the [srf-com-l5-006-window: tier_defined duration] measurement window or schedule.
- Omitted duties notice: Derived threshold summary covers the quantitative or binary metric only. Refer to source_statement for complete control duties, including any event-triggered reviews, escalation paths, or qualitative obligations.
- Evidence: status=`tbd`, retention=`None` (`unknown_not_sourced`), measurement_window=`tier-defined`, collection_cadence=`None`, establishes_control_effectiveness=`False`
- Verification methods: test (derived_default, effectiveness=False), examine (derived_default, effectiveness=False)
- Parent drivers count: `10` (instrument identity only)

## Section 4. Enforcement and Exceptions
Threshold breaches trigger the stated breach_action or the organization's local override. Exceptions require documented approval.

## Section 5. Revision History
Maintained in organization-local overlays (`customer_local.revision_history`).
