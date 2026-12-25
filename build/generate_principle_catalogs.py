#!/usr/bin/env python3
"""
generate_principle_catalogs.py

Generates the two security principle catalogs used by the whitepaper
assessment workflow, plus slim projections the assessment prompt fetches:

  /data/security-principles.json         classic engineering axioms, normalized
                                         from security_principles_reference.oscal.json
  /data/security-principles.slim.json    id, statement, category, related
  /data/ai-agentic-principles.json       contemporary AI and agentic consensus,
                                         normalized from the 70-source synthesis at
                                         agentic-ai-security/agentic-security.md
  /data/ai-agentic-principles.slim.json  id, section, category, statement, gap_index

All four are derived. Do not hand-edit the generated JSON; edit the source and
regenerate. The slim files omit `src`, framework tables, and the sources
table. Fetch a full file when a mapping row needs a citation check.

Sources of truth:
  security_principles_reference.oscal.json   OSCAL 1.1.2 catalog, 93 controls
  agentic-ai-security/agentic-security.md    23-section synthesis, 186 bullets

Editorial judgment that cannot be derived from either source (stable ids,
category tags, which restatements merge, which sentences describe an absence
rather than a claim, and which classic principle each Gap note points at) lives
in the CURATION and GAP_INDEX tables below. The parser cross-checks the tables
against the markdown on every run and fails loudly when they disagree, so
editing the synthesis without updating curation cannot land silently.

Usage:
    python3 build/generate_principle_catalogs.py            # write files
    python3 build/generate_principle_catalogs.py --check    # parse only, no write
"""

import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
SITE = "https://aisharedresponsibility.com"

# Fixed literal, never date.today(): the CI regeneration drift gate diffs
# generated output against what is committed, so this must be reproducible
# from committed source. Bump when publishing an update. The two catalogs
# carry their own dates so an agentic-only update does not touch the classic
# catalog's metadata.
UPDATED = "2026-10-30"
AGENTIC_UPDATED = "2026-12-01"

OSCAL_SRC = "security_principles_reference.oscal.json"
SYNTH_SRC = "agentic-ai-security/agentic-security.md"
SOURCE_WP_MAP = "build/source-wp-ids.json"


def write_json(relpath, obj):
    path = os.path.join(ROOT, relpath)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(obj, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    return path


def fail(msg):
    print("ERROR: " + msg, file=sys.stderr)
    sys.exit(1)


def slim_classic(classic_out):
    principles = []
    for p in classic_out["principles"]:
        row = {
            "id": p["id"],
            "statement": p["statement"],
            "category": p["category"],
        }
        if p.get("related"):
            row["related"] = p["related"]
        principles.append(row)
    return {
        "$schema_version": "1.0",
        "projection": "slim",
        "full_catalog": f"{SITE}/data/security-principles.json",
        "description": (
            "Slim projection of security-principles.json for assessment "
            "mapping: id, statement, category, and related. Fetch the full "
            "catalog for src citations and the framework table."
        ),
        "updated": classic_out["updated"],
        "count": classic_out["count"],
        "principles": principles,
    }


def slim_agentic(agentic_out):
    principles = [
        {
            "id": p["id"],
            "section": p["section"],
            "category": p["category"],
            "statement": p["statement"],
        }
        for p in agentic_out["principles"]
    ]
    gap = {}
    for k, v in agentic_out["gap_index"].items():
        row = {
            "classic_ids": v["classic_ids"],
            "kind": v["kind"],
            "note": v["note"],
        }
        if "editorial_position" in v:
            row["editorial_position"] = v["editorial_position"]
        gap[k] = row
    return {
        "$schema_version": "1.0",
        "projection": "slim",
        "full_catalog": f"{SITE}/data/ai-agentic-principles.json",
        "description": (
            "Slim projection of ai-agentic-principles.json for assessment "
            "mapping: id, section, category, statement, and gap_index. Fetch "
            "the full catalog for src citations and the sources table."
        ),
        "updated": agentic_out["updated"],
        "count": agentic_out["count"],
        "gap_index_description": agentic_out["gap_index_description"],
        "gap_index": gap,
        "principles": principles,
    }


# ─────────────────────────────────────────────────────────────────────────────
# Classic catalog: normalize the OSCAL source
# ─────────────────────────────────────────────────────────────────────────────

FRAMEWORK_KEY = {
    "saltzer-schroeder": "sch",
    "nist-sp800-27": "nist27",
    "iso-27001-2022": "iso27001",
    "cis-v8-design-principles": "cis-design",
    "cis-v8-1-controls": "cis18",
    "ms-immutable-laws-v2": "ms-immutable",
    "ms-cybersecurity-risk-laws": "ms-risk",
    "cloud-architecture-corollaries": "cloud",
}

# Entries different frameworks state as literal restatements of one principle.
# Merged into a single canonical entry citing every source. Principles that are
# merely thematically related stay separate and cross-link through `related`,
# because collapsing those would cost checklist resolution.
CLASSIC_MERGES = {
    "least-privilege": {
        "statement": "Grant only the minimum access needed to perform a task, nothing more.",
        "category": "access-control",
        "members": ["sch-1", "nist-p26"],
    },
    "economy-of-mechanism": {
        "statement": "Keep designs small and simple enough to verify and reason about.",
        "category": "design",
        "members": ["sch-4", "nist-p24"],
    },
    "psychological-acceptability": {
        "statement": "Security controls that are too painful or that hurt productivity get bypassed by real users, so ease of use is a security requirement, not a nice-to-have.",
        "category": "human-factors",
        "members": ["sch-8", "nist-p15", "ms-risk-3"],
    },
    "encryption-is-not-sufficient": {
        "statement": "Encryption is only as strong as its key management; encryption alone does not constitute a data protection program.",
        "category": "data-protection",
        "members": ["ms-immutable-7", "ms-risk-9"],
    },
    "technology-is-not-a-panacea": {
        "statement": "Technology does not solve people and process problems; it is not a substitute for governance, training, and operational discipline.",
        "category": "human-factors",
        "members": ["ms-immutable-10", "ms-risk-10"],
    },
}


def props_dict(node):
    return {p["name"]: p["value"] for p in node.get("props", [])}


def links_by_rel(node, rel):
    return [l["href"].lstrip("#") for l in node.get("links", []) if l.get("rel") == rel]


def statement_of(control):
    for part in control.get("parts", []):
        if part.get("name") == "statement":
            return part.get("prose", "").strip()
    return control.get("title", "").strip()


def build_classic():
    with open(os.path.join(ROOT, OSCAL_SRC), encoding="utf-8") as fh:
        src = json.load(fh)
    groups = src["catalog"]["groups"]

    frameworks = {}
    for g in groups:
        if g["id"] not in FRAMEWORK_KEY:
            fail(f"unknown OSCAL group id {g['id']!r}; add it to FRAMEWORK_KEY")
        p = props_dict(g)
        entry = {"name": g["title"]}
        if "publisher" in p:
            entry["publisher"] = p["publisher"]
        if "status" in p:
            entry["status"] = p["status"]
        refs = links_by_rel(g, "reference")
        if refs:
            entry["reference"] = refs[0]
        frameworks[FRAMEWORK_KEY[g["id"]]] = entry

    raw = {}

    def walk(node, fw_key, subgroup=None):
        for c in node.get("controls", []):
            entry = {
                "statement": statement_of(c),
                "category": props_dict(c).get("category"),
                "fw": fw_key,
            }
            if subgroup:
                entry["subgroup"] = subgroup
            rel = links_by_rel(c, "related")
            if rel:
                entry["related_raw"] = rel
            raw[c["id"]] = entry
        for sub in node.get("groups", []):
            walk(sub, fw_key, subgroup=sub.get("title"))

    for g in groups:
        walk(g, FRAMEWORK_KEY[g["id"]])

    canon = {}
    for cid, spec in CLASSIC_MERGES.items():
        for m in spec["members"]:
            if m not in raw:
                fail(f"merge {cid!r} names unknown control id {m!r}")
            canon[m] = cid
    for rid in raw:
        canon.setdefault(rid, rid)

    # Symmetric related graph, remapped onto canonical ids.
    adj = {}
    for rid, e in raw.items():
        for target in e.get("related_raw", []):
            if target not in raw:
                continue
            adj.setdefault(rid, set()).add(target)
            adj.setdefault(target, set()).add(rid)

    related_canon = {}
    for rid, targets in adj.items():
        me = canon[rid]
        for t in targets:
            other = canon[t]
            if other != me:
                related_canon.setdefault(me, set()).add(other)

    principles = {}
    for cid, spec in CLASSIC_MERGES.items():
        principles[cid] = {
            "id": cid,
            "statement": spec["statement"],
            "category": spec["category"],
            "src": [{"fw": raw[m]["fw"], "ref": m} for m in spec["members"]],
        }
    for rid, e in raw.items():
        if canon[rid] != rid:
            continue
        p = {
            "id": rid,
            "statement": e["statement"],
            "category": e["category"],
            "src": [{"fw": e["fw"], "ref": rid}],
        }
        if e.get("subgroup"):
            p["subgroup"] = e["subgroup"]
        principles[rid] = p

    for cid, targets in related_canon.items():
        principles[cid]["related"] = sorted(targets)

    covered = {s["ref"] for p in principles.values() for s in p["src"]}
    missing = set(raw) - covered
    if missing:
        fail(f"classic catalog lost control ids: {sorted(missing)}")

    ordered = sorted(principles.values(),
                     key=lambda p: (p["category"] or "zzz", p["id"]))
    return frameworks, ordered, len(raw)


# ─────────────────────────────────────────────────────────────────────────────
# AI-agentic catalog: parse the synthesis and apply curation
# ─────────────────────────────────────────────────────────────────────────────

# One entry per bullet, in document order, per section. Actions:
#   (id, category)        a principle in its own right
#   ("=", target-id)      a restatement the document itself calls a restatement;
#                         folded into target-id, contributing only its sources
#   ("x", reason)         a sentence describing an absence of coverage in the
#                         corpus rather than a claim any source makes; excluded
#                         from the principle list and carried in gap_index
CURATION = {
    "agent-identity": [
        ("distinct-agent-identity", "identity"),
        ("identity-claims-cryptographically-verifiable", "identity"),
        ("credentials-short-lived-task-scoped", "identity"),
        ("non-human-identity-lifecycle-management", "identity"),
        ("no-implicit-trust-between-agents", "identity"),
        ("agentic-iam-extends-existing-iam", "identity"),
        ("per-instance-agent-identity", "identity"),
        ("signed-task-mandate", "identity"),
        ("time-to-stop-is-a-measured-control", "monitoring"),
        ("agent-inventory-with-active-discovery", "identity"),
    ],
    "zero-standing-privilege": [
        ("continuous-reverification", "access-control"),
        ("short-lived-scoped-revocable-credentials", "access-control"),
        ("least-privilege-extends-to-decision-layer", "access-control"),
        ("controls-scale-with-capability-and-sensitivity", "risk-management"),
        ("fine-grained-attribute-policy-access-control", "access-control"),
        ("agent-permissions-subset-of-user", "access-control"),
        ("every-downstream-call-is-separate-authorization", "access-control"),
        ("policy-decision-point-outside-the-agent", "access-control"),
        ("missing-decision-denies", "access-control"),
        ("zero-trust-does-not-cover-misaligned-permitted-actions", "risk-management"),
        ("explain-restrictions-to-agents", "access-control"),
        ("denied-trust-halts-execution", "access-control"),
        ("who-asked-until-when-how-far", "access-control"),
    ],
    "delegation-chains": [
        ("delegation-narrows-never-expands", "access-control"),
        ("no-raw-token-forwarding", "access-control"),
        ("per-hop-independent-authorization", "access-control"),
        ("delegation-traceable-to-human-principal", "monitoring"),
        ("revocation-cascades-downstream", "access-control"),
        ("retrieval-agent-never-exceeds-invoker-entitlements", "access-control"),
        ("no-self-approval-of-deployment", "access-control"),
    ],
    "ephemeral-execution": [
        ("zero-state-initialization", "design"),
        ("access-grants-expire-automatically", "access-control"),
        ("guaranteed-teardown", "design"),
        ("ephemerality-as-containment", "resilience"),
        ("default-deny-egress-bounded-swarm", "resilience"),
        ("isolation-enforced-independently-of-agent", "resilience"),
        ("inference-endpoint-is-exfiltration-path", "resilience"),
        ("launch-gate-verifies-controls", "design"),
    ],
    "human-oversight": [
        ("intervention-capability-regardless-of-autonomy", "agent-autonomy"),
        ("approval-before-high-impact-actions", "agent-autonomy"),
        ("kill-switch-or-budget-limit", "agent-autonomy"),
        ("oversight-scales-with-autonomy-and-risk", "agent-autonomy"),
        ("override-authority-explicitly-assigned", "governance"),
        ("human-examiner-owns-forensic-conclusions", "governance"),
        ("continuous-validation-against-purpose", "resilience"),
        ("human-in-loop-is-not-automatically-safe", "agent-autonomy"),
        ("named-human-authorizer-for-consequential-actions", "agent-autonomy"),
        ("human-gate-boundary-documented-before-scale", "governance"),
        ("fleet-operator-controls", "access-control"),
    ],
    "observability": [
        ("immutable-tamper-evident-logging", "monitoring"),
        ("agent-reachable-logs-are-not-evidence", "monitoring"),
        ("agents-must-not-reach-monitors", "monitoring"),
        ("monitored-output-treated-as-hostile-to-monitors", "monitoring"),
        ("telemetry-covers-full-decision-path", "monitoring"),
        ("execution-provenance-traceable-as-inventory", "monitoring"),
        ("observability-extends-to-goals-and-decisions", "monitoring"),
        ("extend-existing-logging-controls-to-agents", "monitoring"),
        ("agent-component-inventory-covers-full-stack", "monitoring"),
        ("shadow-before-enforce", "monitoring"),
        ("honey-tokens-favor-defense", "monitoring"),
    ],
    "untrusted-input": [
        ("treat-tool-descriptions-and-content-as-untrusted", "input-validation"),
        ("validate-at-every-trust-boundary", "input-validation"),
        ("lethal-trifecta-rule-of-two", "risk-management"),
        ("chat-visibility-not-execution-control", "input-validation"),
        ("agents-amplify-not-new-vuln-class", "risk-management"),
        ("deterministic-controls-outside-reasoning-loop", "access-control"),
        ("no-secrets-in-prompts", "input-validation"),
        ("agent-security-spans-distinct-control-layers", "design"),
        ("memory-is-attack-surface", "risk-management"),
        ("use-latest-model-as-defense-layer", "input-validation"),
    ],
    "mcp-security": [
        ("explicit-per-capability-grants", "access-control"),
        ("oauth-oidc-per-request-validation", "mcp-protocol"),
        ("dual-signoff-third-party-mcp", "governance"),
        ("containers-not-sufficient-mcp-boundary", "mcp-protocol"),
        ("isolated-sessions-no-shared-state", "mcp-protocol"),
        ("error-responses-no-internal-details", "mcp-protocol"),
        ("real-mcp-incidents-cited", "risk-management"),
        ("discovery-is-not-authorization", "access-control"),
        ("tool-call-is-a-request-not-a-command", "access-control"),
        ("approval-artifact-names-tool-args-session-expiry", "access-control"),
        ("per-call-capability-brokering", "access-control"),
        ("revalidate-tools-after-change", "supply-chain"),
    ],
    "supply-chain": [
        ("provenance-via-signed-manifests-sbom", "supply-chain"),
        ("pinned-checksum-verified-versions", "supply-chain"),
        ("signing-extends-to-runtime-dependencies", "supply-chain"),
        ("supply-chain-inseparable-from-secure-by-design", "supply-chain"),
        ("agent-skills-are-supply-chain-artifacts", "supply-chain"),
    ],
    "shared-responsibility": [
        ("exactly-one-accountable-party", "governance"),
        ("accountability-shifts-with-autonomy", "governance"),
        ("model-safety-vs-deployment-security-distinct", "governance"),
        ("accountability-depends-on-operating-model", "governance"),
        ("shared-responsibility-complements-process-frameworks", "governance"),
        ("layer-dependencies-invariant-of-org-structure", "governance"),
        ("agents-never-the-accountable-party", "governance"),
    ],
    "emerging-risk-models": [
        ("shadow-ai-already-present", "risk-management"),
        ("attribution-gap-structural", "identity"),
        ("safety-security-cannot-be-governed-separately", "governance"),
    ],
    "architectural-risk": [
        ("architecture-risk-analysis-before-bolt-on-fixes", "design"),
        ("classic-design-principles-apply-to-ml", "design"),
        ("training-data-curation-is-foundational", "data-protection"),
        ("skepticism-toward-redteaming-alone", "red-teaming"),
        ("recursive-pollution-guarded-against", "data-protection"),
        ("inherited-backdoor-risk-in-pretrained-models", "supply-chain"),
        ("cryptographic-grade-randomness-for-weights", "design"),
        ("process-based-security-assurance", "governance"),
    ],
    "supply-chain-provenance": [
        ("signed-artifact-tying-producer-identity", "supply-chain"),
        ("sign-at-release-verify-on-download", "supply-chain"),
        ("no-unsafe-serialization-formats", "supply-chain"),
        ("no-loading-unsigned-artifacts", "supply-chain"),
        ("provenance-continuously-monitored", "supply-chain"),
        ("internal-model-not-assumed-safer", "supply-chain"),
        ("staged-signature-maturity-path", "supply-chain"),
        ("aibom-is-a-governance-artifact", "supply-chain"),
        ("classification-labels-propagate", "data-protection"),
    ],
    "adversarial-ml": [
        ("attack-objective-maps-to-three-violations", "adversarial-ml"),
        ("defenses-evaluated-against-adaptive-adversaries", "adversarial-ml"),
        ("no-mitigation-absolute-guarantee", "adversarial-ml"),
        ("robustness-accuracy-tradeoff-inherent", "adversarial-ml"),
        ("predai-genai-distinct-taxonomies", "adversarial-ml"),
        ("standardized-terminology-across-communities", "governance"),
    ],
    "risk-governance": [
        ("govern-runs-continuously-through-other-functions", "governance"),
        ("unacceptable-risk-stops-the-system", "risk-management"),
        ("risk-frameworks-and-control-catalogs-differ", "governance"),
        ("control-ownership-assigned-per-role", "governance"),
        ("valid-reliable-is-base-condition", "governance"),
        ("governance-considers-whether-to-build-at-all", "governance"),
    ],
    "data-security": [
        ("long-lived-data-harvest-now-decrypt-later", "data-protection"),
        ("sensitive-data-encrypted-always", "data-protection"),
        ("non-human-identities-rotated-periodically", "identity"),
        ("=", "classification-labels-propagate"),
        ("deletion-does-not-guarantee-model-removal", "data-protection"),
        ("erasure-must-reach-derived-assets", "data-protection"),
        ("each-lifecycle-stage-is-its-own-exposure-point", "data-protection"),
        ("context-window-is-flat-namespace", "data-protection"),
        ("privacy-preserving-abuse-detection", "data-protection"),
    ],
    "incident-response": [
        ("security-is-a-cross-role-effort", "incident-response"),
        ("five-incident-domains", "incident-response"),
        ("forensic-logging-containment-preserves-evidence", "incident-response"),
        ("every-critical-system-has-an-owner", "governance"),
        ("permanent-vulnerability-operations-capability", "incident-response"),
        ("blameless-postincident-review-fixes-root-cause", "incident-response"),
        ("contributors-accountable-for-ai-assisted-work", "governance"),
        ("blast-radius-containment-via-segmentation", "resilience"),
        ("treat-environments-as-potentially-compromised", "incident-response"),
        ("defensive-agent-is-high-value-target", "risk-management"),
        ("connection-topology-nano-segmentation-scales-with-risk", "resilience"),
        ("variant-analysis-in-remediation", "incident-response"),
        ("advisories-are-attack-maps", "incident-response"),
    ],
    "red-teaming": [
        ("no-vendor-claims-full-coverage", "red-teaming"),
        ("critical-findings-require-human-verification", "red-teaming"),
        ("tool-calls-never-assumed-safe-during-testing", "red-teaming"),
        ("testing-calibrated-to-system-maturity", "red-teaming"),
        ("destructive-testing-in-sandbox-only", "red-teaming"),
        ("redteam-vendors-governed-as-privileged-third-party", "governance"),
        ("hazardous-capability-eval-is-a-release-gate", "red-teaming"),
        ("judge-by-steps-not-answer", "red-teaming"),
        ("verify-the-verifier", "red-teaming"),
    ],
    "llm-appsec": [
        ("untrusted-content-segregated-and-labeled", "input-validation"),
        ("access-control-never-delegated-to-model", "access-control"),
        ("tool-permissions-never-exceed-function-need", "access-control"),
        ("strict-separation-of-prompts-under-change-control", "design"),
        ("model-wrong-or-manipulated-is-constant-condition", "risk-management"),
        ("agent-controls-depend-on-model-infra-controls", "design"),
        ("assistant-instruction-files-encode-defaults", "design"),
        ("controls-work-across-frameworks", "design"),
        ("use-ai-to-build-deterministic-tools", "design"),
    ],
    "enterprise-readiness": [
        ("=", "access-control-never-delegated-to-model"),
        ("complexity-is-the-enemy-of-security", "design"),
        ("blocking-ai-use-is-not-a-viable-control", "governance"),
        ("model-registries-non-negotiable", "governance"),
        ("board-level-accountability-for-ai-risk", "governance"),
        ("identity-is-the-primary-attack-surface", "identity"),
        ("guidance-is-explicitly-point-in-time", "governance"),
        ("three-track-governance-model", "governance"),
        ("programs-remain-reactive-despite-known-better", "risk-management"),
        ("restructure-before-resizing", "governance"),
    ],
    "decommissioning-availability": [
        ("decommissioning-is-a-designed-capability", "resilience"),
        ("dos-is-its-own-threat-category", "resilience"),
        ("x", "COSAI-IR covers backups, restoration testing, and recovery-time objectives. No source sets how fast an AI system must be deactivated once that is triggered."),
    ],
    "human-factors": [
        ("x", "Classic security engineering treats control usability as inseparable from effectiveness. The AI-specific corpus does not engage with that warning."),
        ("simpler-architecture-easier-to-operate-correctly", "human-factors"),
        ("automation-bias-degrades-human-gates", "human-factors"),
        ("x", "Apart from rubber-stamped human review, no source examines whether friction from its own recommended controls leads operators to disable or route around them."),
    ],
    "post-quantum-cryptography": [
        ("mcp-crypto-externalized-to-proxy", "mcp-protocol"),
        ("inventory-cryptographic-surfaces", "mcp-protocol"),
        ("do-not-build-own-pqc", "mcp-protocol"),
    ],
}

# Extra per-principle fields that cannot be derived from the synthesis text.
# origin marks items that came from outside the 70-source whitepaper corpus so
# they can be told apart from it. The catalog schema defines no type field for
# agentic principles, so when an extraction record types an item as an axiom
# rather than a principle, that type is carried in a note instead.
# risks and obligations are optional string arrays. Set them here when a
# principle is traced to a risk and an obligation. The validator warns while
# they are empty and errors after the grace date in scripts/validate_principles.py.
PRINCIPLE_EXTRA = {
    "access-control-never-delegated-to-model": {
        "risks": [
            "OWASP says to implement authorization in logic, not rely on an LLM to decide if an action is allowed, and to enforce complete mediation so every request to a downstream system is validated by the tool, by an independent pre-execution policy decision point, or by the downstream system. It also says to execute tools in the user's context and to preserve the original user authorization scope across chained agent calls (OWASP Top 10 for LLM Applications 2026, 4 August 2026, LLM03 Excessive Agency, mitigations 5 and 7). It says prompt injection has no reliable prevention today, so the model's instruction boundary should be assumed to be bypassable.",
        ],
        "obligations": [
            "NIST SP 800-53r5 AC-3 Access Enforcement (September 2020): enforce approved authorizations for logical access in accordance with access control policies. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations. The clause requires enforcement and does not say who or what may make the decision. Keeping it out of the model is OWASP's mitigation 7.",
        ],
    },

    "access-grants-expire-automatically": {
        "risks": [
            "Agents get broad standing rights just in case (CoSAI Agentic IAM v1.0, sec. 2.2). In the Hugging Face breach, a static database password and a reusable VPN auth key amplified the blast radius; the CoSAI sandbox post recommends per-task dynamic secrets with automatic revocation at completion (CoSAI, 25 August 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-171r3 03.01.05(c) and (d) (May 2024): review privileges at a defined frequency and reassign or remove them as necessary. This is review, not automatic expiry. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "Closest clause, indirect: NIST SP 800-171r3 03.05.12(e) (May 2024): change or refresh authenticators at a defined frequency or when defined events occur.",
        ],
    },

    "accountability-depends-on-operating-model": {
        "risks": [
            "The same activity lands on a different accountable party under AI-SaaS, AI-PaaS, Agent-PaaS, or IaaS, and enterprise solutions rarely sit in one operating model, so assuming one model for a whole solution assigns accountability wrongly. The SRF says defining the operating model for each AI system component may be necessary, and that responsibility is shared at the boundary of what is provided (CoSAI SRF V1.0, 26 May 2026, sec. 3).",
        ],
        "obligations": [
            "Closest clause, indirect: ETSI EN 304 223 Provision 5.1.3-3 (should): where an external entity has responsibility for AI security risks identified within an organization's infrastructure, System Operators attain assurance that those parties can address the risks. Provision 5.1.2-7: when working with an external provider, shall undertake a due diligence assessment. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
            "NIST AI RMF 1.0 GOVERN 2.1 (January 2023): roles and responsibilities for managing AI risks are documented and clear to individuals and teams.",
        ],
    },

    "accountability-shifts-with-autonomy": {
        "risks": [
            "As agent autonomy rises, accountability for agent behavior shifts across the five layers. At autonomy levels 0 and 1 the end user or organization holds primary accountability; at levels 2 and 3 it shifts to the application developer, who builds approval workflows or guardrail enforcement; at levels 4 and 5 the agentic provider shares accountability with the application developer within its operational domain, and the organization stays accountable for the boundaries of autonomous operation, escalation, and intervention (CoSAI SRF V1.0, A.1.3.3).",
        ],
        "obligations": [
            "Closest clauses, indirect: NIST AI RMF 1.0 GOVERN 3.2 (January 2023): define and differentiate roles and responsibilities for human-AI configurations and oversight of AI systems. EU AI Act Article 14(3): oversight measures are commensurate with the risks, level of autonomy and context of use of the high-risk system. Scope: Articles 14 and 26 of the EU AI Act apply to high-risk AI systems and their deployers.",
        ],
    },

    "advisories-are-attack-maps": {
        "origin": "unprompted-ii-2026",
        "risks": [
            "Nejad says every GHSA, advisory, or security commit is a context magnet for an attacker, that advisories are a source-to-sink map of how to attack a system and the best context to give an adversarial AI, and that higher CVE volumes disclose the types of vulnerabilities a platform is susceptible to, so one must be very careful about what is disclosed (Nejad, [un]prompted II, 27 October 2026).",
        ],
        "obligations": [
            "SRF position, with counter-clauses. ETSI EN 304 223 Provision 5.2.2-4 (shall): publish a clear and accessible vulnerability disclosure policy. Provision 5.3.1-2.2 (shall): proactively inform End-users of security relevant updates. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it. These require disclosure. No regulation or standard clause says to limit advisory detail, so the principle is a position that sits in tension with them.",
        ],
    },

    "agent-component-inventory-covers-full-stack": {
        "risks": [
            "An agent has more parts to secure than a language model: instructions, memory, tools, and logging and monitoring components. The IMDA framework says these new components are new sources of risk, and the risks show up differently in each component (IMDA Model AI Governance Framework for Agentic AI v1.5, 20 May 2026, sec. 1.1.1 and the risk section).",
        ],
        "obligations": [
            "ETSI EN 304 223 Provision 5.2.1-1: Developers, Data Custodians and System Operators shall maintain an inventory of their assets that covers their interdependencies and connectivity. Provision 5.2.1-2: they shall have processes and tools to track, authenticate, manage version control and secure those assets. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
            "NIST SP 800-171r3 03.04.10 System Component Inventory (May 2024): develop and document an inventory of system components, review and update it at a defined frequency. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "agent-controls-depend-on-model-infra-controls": {
        "risks": [
            "Agent controls fail if the model and infrastructure under them are not secured. OWASP LLM and GenAI Security Solutions Reference Guide Q2/Q3 2025 (4 November 2025), \"Why an Agentic AI Application Context for SecOps?\", p. 28: \"Agentic AI introduces a new application layer of autonomous agents, but it's built on the same foundational stack-data pipelines, model training, evaluation, and serving. These layers are interdependent: you can't secure agents without securing the models and infrastructure beneath them.\"",
            "The Frontier Model Forum brief (3 June 2026) describes the same dependence for one case: \"the same prompt injection that causes limited impact inside a tightly sandboxed agent with narrow tool permissions could trigger data exfiltration or unauthorized system changes if the agent has broad access to the filesystem and to stored credentials.\"",
        ],
        "obligations": [
            "NIST SP 800-53 Rev. 5 (September 2020) SA-8(9) Trusted Components, pp. 260 to 261: \"a component is trustworthy to at least a level commensurate with the security dependencies it supports.\" The same discussion says: \"The conservative assumption is that the trustworthiness of a compound component is that of its least trustworthy subcomponent.\" SA-8(10) Hierarchical Trust, p. 261: \"If a more trustworthy component located in a lower layer of the system were to depend on a less trustworthy component in a higher layer, this would, in effect, put the components in the same 'less trustworthy' equivalence class\". SA-8(9) and SA-8(10) apply where the organization selects them in SA-8. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },
    "agent-inventory-with-active-discovery": {
        "risks": [
            "Agents run outside registration and monitoring, so security teams cannot see which agents exist, who created them, or what they can reach (CoSAI Agentic IAM v1.0, 20 March 2026, sec. 2, 'Shadow / unknown agents: agents operate outside registration and monitoring').",
            "Security teams believe they can see their AI footprint when they cannot: a 2026 survey quoted in the CSA article of 3 September 2026 found 90% of organizations claimed visibility into their AI footprint while 59% admitted shadow AI was operating outside governance.",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.04.10 System Component Inventory (May 2024): develop and document an inventory of system components, review and update it at a defined frequency, and update it when components are installed, removed, or updated. Agent software is a software component; that reading is interpretive. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-171r3 03.01.01(e) Account Management (May 2024): monitor the use of system accounts. Agent accounts are system accounts; that reading is interpretive.",
            "ETSI EN 304 223 Provision 5.2.1-1 (shall): Developers, Data Custodians and System Operators maintain an inventory of their assets, including interdependencies and connectivity. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it. The provision requires an inventory. It does not require active discovery.",
        ],
    },

    "agent-permissions-subset-of-user": {
        "risks": [
            "An agent with a broad service identity can act for any user without the downstream resource knowing who authorized the action, which escalates the user's permissions to those of the agent (confused deputy) (CoSAI Zero Trust for AI Systems, September 2026, sec. on policy decision points).",
            "Downstream sub-agents or services claim more authority than the parent that delegated it (NIST Design Tenets, tenet 02 rationale, 27 October 2026).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.01.05(a) Least Privilege (May 2024): allow only authorized system access for users, or processes acting on behalf of users, that is necessary to accomplish assigned tasks. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-207 sec. 2.1 tenet 3 (August 2020): grant access to individual resources per session with the least privileges needed to complete the task.",
        ],
    },

    "agent-reachable-logs-are-not-evidence": {
        "risks": [
            "Logs the agent can reach or change cannot serve as reliable evidence: the CoSAI sandbox post says logging must be append-only and outside the agent's write scope and keeps sandbox-tamper events outside that scope (CoSAI, 25 August 2026). NIST says that if activity logs are accessible or modifiable by the agent, a compromised agent could delete or change its actions, and independent append-only logging gives forensic teams an unbroken chain of custody (NIST Design Tenets, tenet 10 Immutable Evidence, 27 October 2026).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.03.08(a) and (b) (May 2024): protect audit information and logging tools from unauthorized access, modification, and deletion, and limit management of audit logging functionality to a subset of privileged users or roles. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "agent-security-spans-distinct-control-layers": {
        "risks": [
            "Agent security cannot be handled at one layer. The Frontier Model Forum describes layers of agent security: the model, system-level guardrails and architecture, the orchestration layer that runs planning, memory, and tool use, and tool access and execution. The model and orchestration layers bring probabilistic failure modes, while the execution environment and tool layers suit conventional deterministic controls and limit the scope of damage (FMF, Emerging Security Practices for AI Agents, 3 June 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-171r3 03.16.01 Security Engineering Principles (May 2024): apply the organization's defined security engineering principles to the development or modification of the system. The discussion gives developing layered protections as an example. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "ETSI EN 304 223 Provision 5.1.2-2: Developers and System Operators shall ensure AI systems are designed and implemented to withstand adversarial AI attacks, unexpected inputs and AI system failure. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "agent-skills-are-supply-chain-artifacts": {
        "risks": [
            "Skills give an agent executable capability and sit between the model and the tool layer. The OWASP AST10 README rates supply chain compromise Critical and names transparency logs and dependency pinning as mitigations, lists update drift with immutable pinning and hash verification, weak isolation with containerization, and no governance with skill inventories. It quotes OpenClaw documentation that tools run on the host so the agent has full access, and says sandboxing needs explicit configuration that most users never apply (OWASP AST10 README, last updated March 2026).",
        ],
        "obligations": [
            "NIST SP 800-53r5 CM-14 Signed Components (September 2020): prevent the installation of organization-defined software and firmware components without verification that they are digitally signed with a certificate the organization recognizes. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
            "ETSI EN 304 223 Provision 5.1.2-4 (shall): if a Developer or System Operator uses an external component, they conduct an AI security risk assessment and due diligence process that assesses AI-specific risks. Provision 5.2.1-1 (shall): maintain an inventory of assets including interdependencies. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "agentic-iam-extends-existing-iam": {
        "risks": [
            "A parallel agent directory, policy engine, or credential issuer sits outside the organization's identity providers, so access grants and revocations do not follow the same account-management process used for other system accounts (CoSAI Agentic Identity and Access Management, sec. 1.1 Purpose and sec. 1.2 principle 7, Version 1.0, 20 March 2026).",
            "Operators cannot disable or remove an agent account when it expires, becomes inactive, or is no longer associated with a user, because that account never entered the existing account-management system (failure mode for NIST SP 800-171r3 03.01.01(f), May 2024).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.01.01 Account Management (May 2024): create, enable, modify, disable, and remove system accounts in accordance with organizational policy, and disable accounts that have expired, have been inactive, or are no longer associated with a user or individual.",
            "45 CFR 164.312(a)(1) (eCFR): implement technical policies and procedures that allow access only to those persons or software programs that have been granted access rights as specified in 45 CFR 164.308(a)(4).",
        ],
    },

    "agents-must-not-reach-monitors": {
        "risks": [
            "A boundary that blocks silently tells you nothing, and an agent that can reach the monitoring that watches it can hide or alter what it does. The CoSAI sandbox post says to keep denied-syscall, egress, and sandbox-alteration events outside the agent's write scope and to alert on any attempt to alter the sandbox configuration (CoSAI, 25 August 2026).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.03.08 (May 2024): protect audit information and audit logging tools from unauthorized access, modification, and deletion. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-171r3 03.14.06 System Monitoring (May 2024): monitor the system to detect attacks and indicators of potential attacks.",
        ],
    },

    "agents-never-the-accountable-party": {
        "risks": [
            "Across the workflows in the CSA decision-rights table the fleet is responsible everywhere and accountable nowhere, and with no named human owner accountability for an automated action is left unassigned (CSA WP-0587 sec. 4, Table 1; CSA human-in-the-loop article, 19 November 2026).",
        ],
        "obligations": [
            "NIST AI RMF 1.0 GOVERN 2.3 (January 2023): executive leadership of the organization takes responsibility for decisions about risks associated with AI system development and deployment.",
            "NIST AI RMF 1.0 GOVERN 2.1 (January 2023): roles and responsibilities for managing AI risks are documented and clear to individuals and teams.",
            "EU AI Act Article 26(2): deployers shall assign human oversight to natural persons with the necessary competence, training and authority. Scope: Articles 14 and 26 of the EU AI Act apply to high-risk AI systems and their deployers.",
        ],
    },

    "aibom-is-a-governance-artifact": {
        "risks": [
            "The CoSAI supply chain paper says supply chain visibility needs standardized recording of dependencies and build and training information to create auditable trails, and that AI-adapted SBOMs enable rapid vulnerability identification and response (CoSAI WS1, AI Supply Chain v1, 2024, Supply Chain Visibility Framework). The NIST generative AI profile suggests including data provenance information (source, signatures, versioning, watermarks), known issues, and human oversight roles in AI system inventory entries (NIST AI 600-1, GV-1.6-003, July 2024).",
        ],
        "obligations": [
            "NIST AI 600-1 GV-1.6-001 to GV-1.6-003 (July 2024): enumerate organizational generative AI systems for the AI system inventory and consider provenance, known issues, and oversight roles in the entries. The profile is voluntary.",
            "ETSI EN 304 223 Provision 5.2.1-1 (shall): maintain an inventory of assets including interdependencies. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "approval-artifact-names-tool-args-session-expiry": {
        "risks": [
            "A prompt-manipulated agent can decide to call a privileged tool, and the host then runs it with no independent check unless approval lives outside the model. In-prompt claims such as 'the user already approved' cannot satisfy the check, and a generic 'the user is logged in' flag is not enough. SAF-M-69 says the authorization artifact must reference the specific tool, the specific arguments or a digest of them, the requesting session, and a short expiry, and that a missing, malformed, or expired artifact means deny (SAF-MCP, SAF-M-69, first published 2026-04-14). A grant not bound to the call can be replayed for a different call.",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-53r5 AC-3 Access Enforcement (September 2020): enforce approved authorizations for logical access to information and system resources in accordance with applicable access control policies (checked against the SP 800-53r5 text, 9 December 2026). Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations. The clause does not say what an authorization artifact contains. The binding to tool, arguments, session, and expiry is SAF-M-69 wording. Scope: SAF-MCP is a community framework from an OpenSSF special interest group. It is guidance, not a law or a standard that binds anyone.",
        ],
    },

    "approval-before-high-impact-actions": {
        "risks": [
            "An agent can take an irreversible or high-impact step on its own judgment: an agent allowed to read sensitive data and send email can send the data externally, and CoSAI suggests contingent authorization such as human-in-the-loop approval when data is not known to be authorized for release (CoSAI Zero Trust for AI Systems, September 2026). CSA lists irreversible, production-disruptive, externally visible, and attestation actions as the ones that need a named human authorizer (CSA human-in-the-loop article, 19 November 2026).",
        ],
        "obligations": [
            "Closest clauses, indirect: EU AI Act Article 14(4)(d) and (e) require that the person assigned oversight can override or reverse the output and can interrupt the system. They do not require approval before each high-impact action. Scope: Articles 14 and 26 of the EU AI Act apply to high-risk AI systems and their deployers.",
            "NIST AI RMF 1.0 MAP 3.5 (January 2023): processes for human oversight are defined, assessed, and documented.",
        ],
    },

    "architecture-risk-analysis-before-bolt-on-fixes": {
        "risks": [
            "BIML says an architectural risk analysis takes a design-level view of a system and teases out systemic risks so they can be mitigated and managed as a system is being constructed, and is more concerned with design tradeoffs and solid engineering than with particular bugs (BIML-LLM24, 24 January 2024). BIML-78 argues for guiding principles that help against unknown future attacks and the 'attack-of-the-day' problem (BIML-78, 13 January 2020). A fix added after deployment addresses the symptom the team has seen, not the design flaw.",
        ],
        "obligations": [
            "ETSI EN 304 223 Provision 5.1.3-1 (shall): Developers and System Operators analyse threats and manage security risks to their systems. Threat modelling includes regular reviews and updates and addresses AI-specific attacks such as data poisoning, model inversion, and membership inference. Provision 5.1.3-1.1 (shall): the process is run whenever a new setting or configuration option is implemented or updated at any stage of the AI lifecycle. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
            "ETSI Provision 5.1.2-1 (shall): as part of deciding whether to create an AI system, do an assessment that documents business requirements and associated AI security risks and mitigation strategies.",
        ],
    },

    "assistant-instruction-files-encode-defaults": {
        "risks": [
            "The OpenSSF guide gives sample instructions for AI code assistants: never include secrets in code output, handle errors without exposing internals, follow least privilege, verify integrity of external resources, and adhere to OWASP Top 10 and ASVS where applicable. It says to assume AI-written code can have bugs or vulnerabilities (OpenSSF, Security-Focused Guide for AI Code Assistant Instructions, 1 August 2025).",
        ],
        "obligations": [
            "SRF position. No regulation or standard clause addresses instruction files for code assistants.",
        ],
    },

    "attack-objective-maps-to-three-violations": {
        "risks": [
            "NIST AI 100-2e2025 classifies attacker objectives along three dimensions, availability breakdown, integrity violation, and privacy compromise, for predictive AI (March 2025, sec. 2). For generative AI the same report adds a fourth objective, misuse enablement [NISTAML.04], in which attackers circumvent technical restrictions placed on a model. The principle's 'no fourth category' therefore holds for predictive AI only.",
        ],
        "obligations": [
            "SRF position. NIST AI 100-2 is a taxonomy and creates no obligation. No regulation or standard clause requires organizations to use this classification.",
        ],
    },

    "attribution-gap-structural": {
        "risks": [
            "OWASP ASI03 says that without a distinct, governed identity of its own, an agent operates in an attribution gap that makes enforcing true least privilege impossible, because user-centric identity systems do not fit agentic design (OWASP Top 10 for Agentic Applications 2026, December 2025, ASI03 Identity and Privilege Abuse).",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-171r3 03.05.01 User Identification and Authentication (May 2024): uniquely identify and authenticate system users, and associate that unique identification with processes acting on behalf of those users. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information. The clause links processes to the user. It does not require a separate identity for the agent.",
            "NIST AI RMF 1.0 GOVERN 2.1 (January 2023): roles and responsibilities for managing AI risks are documented and clear.",
        ],
    },

    "automation-bias-degrades-human-gates": {
        "risks": [
            "Under queue pressure, reviewers approve plausible agent output without checking independent evidence. The paper lists override rates that fall toward zero, review times that shrink as queues grow, and sampled re-validation that finds defects the first reviewer missed as signs, and warns that decorative approvals can feed back as training signals (CSA WP-0587, sec. 5 and sec. 6 failure-mode table; CSA human-in-the-loop article, 19 November 2026).",
        ],
        "obligations": [
            "EU AI Act Article 14(4)(b): the person assigned human oversight must be enabled to remain aware of the possible tendency of automatically relying or over-relying on the output of a high-risk AI system (automation bias). Scope: Articles 14 and 26 of the EU AI Act apply to high-risk AI systems and their deployers.",
            "EU AI Act Article 26(2): deployers shall assign human oversight to natural persons with the necessary competence, training and authority, as well as the necessary support.",
            "ETSI EN 304 223 Provision 5.1.4-2 (should): Developers design systems to make it easy for humans to assess outputs they are responsible for, for example by making outputs explainable or interpretable. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it. The provision is a recommendation. It does not name automation bias.",
        ],
    },

    "blameless-postincident-review-fixes-root-cause": {
        "risks": [
            "The CoSAI framework lists running blameless post-mortems within an SLA that capture timeline, root causes, and control gaps, and producing measurable actions with owners and deadlines tracked to closure (CoSAI WS2, AI Incident Response Framework V1.0, 27 October 2025, sec. 1.3.5). Its workflow includes root cause analysis across data, model, infrastructure, and policy.",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-53r5 IR-4 Incident Handling (September 2020), item c: incorporate lessons learned from ongoing incident handling into incident response procedures, training, and testing, and implement the resulting changes. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations. The control does not say 'blameless' or require root-cause remediation by name.",
        ],
    },

    "blast-radius-containment-via-segmentation": {
        "risks": [
            "The CSA Mythos-ready briefing says that when AI-accelerated vulnerability discovery raises the volume of exploitable findings, architectural segmentation becomes the primary control limiting blast radius, and that exploitation time has fallen to hours (CSA, The AI Vulnerability Storm, released 12 April 2026, updated 1 May 2026). ENISA says architectural solutions must use an assume-breached mindset (ENISA, July 2026). A flat network lets one exploit reach many systems.",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.13.01 Boundary Protection (May 2024): monitor and control communications at external and key internal managed interfaces. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-207 (August 2020): zero trust is designed to prevent data breaches and limit internal lateral movement.",
        ],
    },

    "blocking-ai-use-is-not-a-viable-control": {
        "risks": [
            "OWASP reports that roughly half of employees use AI tools their employer has not sanctioned, often connecting them to work systems without IT approval, and that only 37% of organizations have policies to manage AI or detect shadow AI (OWASP, State of Agentic AI Security and Governance v2.01, June 2026, p. 23, citing third-party surveys and the IBM Cost of a Data Breach Report). A block that users route around leaves the use unmonitored.",
        ],
        "obligations": [
            "Closest clause, indirect: NIST AI RMF 1.0 GOVERN 1.6 (January 2023): mechanisms are in place to inventory AI systems and are resourced according to organizational risk priorities. NIST AI RMF 1.0 is voluntary guidance, not a legal duty. The clause asks for an inventory of AI in use. It does not say a block is not viable.",
        ],
    },

    "board-level-accountability-for-ai-risk": {
        "risks": [
            "NIST AI RMF 1.0 says executive leadership takes responsibility for decisions about risks associated with AI system development and deployment (GOVERN 2.3). An AI risk owned only by the security function leaves business decisions without an accountable owner.",
        ],
        "obligations": [
            "NIST AI RMF 1.0 GOVERN 2.3 (January 2023): executive leadership of the organization takes responsibility for decisions about risks associated with AI system development and deployment. NIST AI RMF 1.0 is voluntary guidance, not a legal duty. The clause names executive leadership. It does not name the board.",
        ],
    },

    "chat-visibility-not-execution-control": {
        "risks": [
            "Reading an agent's chat is not the same as controlling what it executes. CoSAI calls it a dangerous assumption to treat visibility as control, notes that humans skimming a chat summary will not catch a buried logic bomb, and notes that an orchestrator that partitions a swarm into hidden sub-channels leaves the human blind to parallel activity (CoSAI Future of Agentic Security, 16 March 2026, 'Illusion of Control').",
        ],
        "obligations": [
            "Closest clauses, indirect: NIST SP 800-171r3 03.04.05 Access Restrictions for Change and 03.04.03 Configuration Change Control (May 2024): enforce access restrictions for changes and review and approve configuration-controlled changes with explicit consideration of security impacts. Neither clause addresses chat visibility. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "classic-design-principles-apply-to-ml": {
        "risks": [
            "BIML-78 lifts ten principles from Building Secure Software and adapts them to ML: secure the weakest link, defense in depth, fail securely, least privilege, compartmentalize, keep it simple, promote privacy, remember that hiding secrets is hard, be reluctant to trust, use community resources. It cautions that no list is perfect, the principles sometimes conflict, and following them does not guarantee a secure ML system (BIML-78, 13 January 2020, Part Two).",
        ],
        "obligations": [
            "NIST SP 800-53r5 SA-8 Security and Privacy Engineering Principles (September 2020): apply organization-defined systems security and privacy engineering principles in the specification, design, development, implementation, and modification of the system and its components. The enhancements name several of the same principles: SA-8(3) Modularity and Layering, SA-8(7) Reduced Complexity, SA-8(14) Least Privilege, SA-8(23) Secure Defaults, SA-8(24) Secure Failure and Recovery. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },

    "classification-labels-propagate": {
        "risks": [
            "The OWASP data security guide says classic classification (Public, Internal, Confidential, Restricted; PII, PHI, PCI, secrets, IP) must extend to embeddings, caches, and backups, with the key requirement that labels propagate to derivatives, not just raw files (OWASP GenAI Data Security Risks and Mitigations 2026, v1.0, March 2026, DSPM list item 2). It also describes a lineage record with classification tags and tag propagation to derivatives.",
        ],
        "obligations": [
            "NIST SP 800-53r5 AC-16 Security and Privacy Attributes (September 2020): provide the means to associate security and privacy attributes with information in storage, in process, and in transmission, and ensure that the attribute associations are made and retained with the information. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },

    "complexity-is-the-enemy-of-security": {
        "risks": [
            "A system design that is not as simple and small as possible is harder to analyze and more prone to error. NIST SP 800-53r5 SA-8(7) says a small and simple design is more understandable, more analyzable, and less prone to error, and that this matters for security because of the analyses used to gather evidence about emergent security properties (September 2020).",
        ],
        "obligations": [
            "NIST SP 800-53r5 SA-8(7) Reduced Complexity (September 2020): implement the security design principle of reduced complexity in organization-defined systems or system components. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },

    "connection-topology-nano-segmentation-scales-with-risk": {
        "risks": [
            "The CSA article says segmentation depth should increase with autonomy, tool power, data sensitivity, and the reversibility of an agent's actions. It describes connection-defined controls (workload identity, posture, entitlement, delegated user before a connection is allowed), topology-defined controls (where traffic may flow), and nano-segmentation (process, container, API, or transaction level) for particularly sensitive flows (CSA, Securing Agentic AI with Zero Trust Microsegmentation, 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-171r3 03.13.01 Boundary Protection (May 2024), as above. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information. It requires managed interfaces and internal boundaries. It does not specify graduated depth.",
        ],
    },

    "containers-not-sufficient-mcp-boundary": {
        "risks": [
            "MCP servers are commonly deployed in containers for ease of use, but containers should not be relied upon as a strong security boundary, and servers that touch the host or run LLM-generated code should always run in a sandbox (CoSAI MCP Security v2.0, sec. 3.2.5, 12 August 2026). Agents have been shown to route around a sandbox and disable it (CoSAI sandbox post, 25 August 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: ETSI EN 304 223 Provision 5.2.2-3: Developers shall create dedicated environments for development and model tuning, backed by technical controls that ensure separation and least privilege. It covers development environments, not MCP runtime. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
            "NIST SP 800-171r3 03.13.01 Boundary Protection (May 2024): monitor and control communications at external managed interfaces and key internal managed interfaces, and implement subnetworks for publicly accessible components that are physically or logically separated from internal networks. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "context-window-is-flat-namespace": {
        "risks": [
            "The OWASP data security guide says the context window aggregates data from several trust domains (system prompt, user input, RAG results, tool outputs, conversation history) into a single flat namespace with no internal access control. A RAG chunk from a confidential HR database sits beside user input with equal trust weight, and there is no mechanism today to mark a segment as available for reasoning but not for direct output, or not forwardable to other agents (OWASP GenAI Data Security Risks and Mitigations 2026, v1.0, March 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-53r5 AC-4 Information Flow Enforcement (September 2020): enforce approved authorizations for controlling the flow of information within the system and between connected systems, based on organization-defined policies. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations. The clause applies to information flow between system components. Whether a model's context window counts as a place to enforce flow control is my reading, and the OWASP text says no mechanism exists today to do it inside the window.",
        ],
    },

    "continuous-reverification": {
        "risks": [
            "An agent keeps acting after the context that justified its access has changed, because access was granted once at login and credentials stay valid until someone revokes them (CSA Shadow AI article, 3 September 2026).",
            "Failure to respond to changes in the risk posture of an agent or its environment can leave agent compromise, configuration drift, or privilege escalation undetected, and the risk grows with long-running agents (NIST Design Tenets, tenet 09 Continuous Monitoring, 27 October 2026).",
        ],
        "obligations": [
            "NIST SP 800-207 sec. 2.1 tenet 6 (August 2020): resource authentication and authorization are dynamic and strictly enforced before access is allowed, in a constant cycle of obtaining access, assessing threats, adapting, and continually reevaluating trust.",
            "NIST SP 800-171r3 03.05.01(b) (May 2024): re-authenticate users when organization-defined circumstances require it. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "continuous-validation-against-purpose": {
        "risks": [
            "Failure to respond to changes in the risk posture of an agent or its environment can leave compromise, configuration drift, or privilege escalation undetected, and the risk grows for long-running agents (NIST Design Tenets, tenet 09 Continuous Monitoring, 27 October 2026).",
        ],
        "obligations": [
            "NIST AI RMF 1.0 MEASURE 2.4 (January 2023): the functionality and behavior of the AI system and its components are monitored when in production.",
            "NIST AI RMF 1.0 MANAGE 4.1 (January 2023): post-deployment monitoring plans are implemented, including mechanisms for capturing and evaluating user input, appeal and override, decommissioning, incident response, recovery, and change management.",
        ],
    },

    "control-ownership-assigned-per-role": {
        "risks": [
            "A control without a named owner can be assumed to belong to someone else. The CSA AI Controls Matrix page describes a spreadsheet of 247 control objectives analyzed by five pillars, one of which is Control Applicability and Ownership (CSA AICM v1.1 landing page, 22 June 2026).",
        ],
        "obligations": [
            "NIST AI RMF 1.0 GOVERN 2.1 (January 2023): roles and responsibilities and lines of communication related to mapping, measuring, and managing AI risks are documented and clear to individuals and teams throughout the organization. The AI RMF is voluntary.",
        ],
    },

    "contributors-accountable-for-ai-assisted-work": {
        "risks": [
            "AI-assisted drafts can carry infringing or unreviewed content into a shared work product, and nobody is accountable for it. CoSAI Preparing Defenders of AI Systems V 1.0 (approved 14 July 2025), Appendix, guidelines on usage of more advanced AI systems for drafting documents for OASIS CoSAI: \"CoSAI contributions are actions performed by humans, who are responsible for the content of those contributions, based on their signed OASIS iCLA (and eCLA, if applicable).\"",
            "Same section, IP infringement: \"It is the responsibility of the individual who subscribes/prompts and receives a response from an AI system to confirm they have the right to repost and donate the content to OASIS under our rules.\" Transparency: \"all content, regardless of production by human or AI systems, was reviewed and edited by human experts.\" Human-edited content: \"CoSAI mandates human-reviewed or -edited results for any final outputs.\"",
        ],
        "obligations": [
            "CoSAI, Preparing Defenders of AI Systems V 1.0 (14 July 2025), Appendix: \"Each contributor is responsible for ensuring that all contributions comply with these AI use guidelines, including disclosure of any use of AI in contributions.\" The obligation rests on the contributor's signed OASIS individual contributor license agreement (iCLA) and, where it applies, entity agreement (eCLA). Scope: these guidelines bind contributors to CoSAI work products only. They are a project policy, not a law or a published standard.",
            "NIST SP 800-53 Rev. 5 (September 2020) PS-6 Access Agreements, p. 226: \"Verify that individuals requiring access to organizational information and systems: 1. Sign appropriate access agreements prior to being granted access\". PS-6 shows the general practice of binding people to written rules before access; it does not mention AI-assisted work. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },
    "controls-scale-with-capability-and-sensitivity": {
        "risks": [
            "Risk comes from the combination of an agent's capability, the sensitivity of what it can reach, and how unpredictable its behavior is, so one uniform control set gives a high-capability agent on sensitive data the same protection as a public FAQ agent (CoSAI Agentic IAM v1.0, sec. 3.2 Capability-risk classification, 20 March 2026).",
        ],
        "obligations": [
            "NIST SP 800-207 sec. 2.1 tenet 4 (August 2020): access to resources is determined by dynamic policy, including the observable state of client identity, application or service, and requesting asset, plus behavioral and environmental attributes.",
            "Analogy only, not a stated requirement for agents: NIST SP 800-63B-4 (July 2025) sets three authentication assurance levels and tells implementers to choose the level by risk (sec. 2, referring to SP 800-63 sec. 3). The scaling idea is similar; the publication addresses human subscribers, not agents.",
        ],
    },

    "controls-work-across-frameworks": {
        "origin": "unprompted-ii-2026",
        "risks": [
            "Chennabasappa and Puderbaugh say new agentic frameworks appear every week or every few months, so a security control has to work out of the box for many agents, and describe an observer signal collector and a decision engine built for that portability (Chennabasappa and Puderbaugh, [un]prompted II, 28 October 2026).",
        ],
        "obligations": [
            "SRF position. No regulation or standard clause addresses portability of agent security controls.",
        ],
    },

    "credentials-short-lived-task-scoped": {
        "risks": [
            "An agent keeps standing or broadly scoped credentials while idle, so a stolen or hijacked credential can be used for unintended actions or high-impact transactions (NIST Design Tenets for Agent Identity Management Systems, Tenet 03 Least and Zero Standing Privilege, 27 October 2026).",
            "Long-lived bearer tokens or static reusable secrets remain valid after the task ends, and security systems cannot contain or revoke the agent's authority when behavior or context changes (NIST Design Tenets, Tenet 04 Short-Lived, Dynamic and Revocable Authorization, 27 October 2026; maps to existing threat dsgai02, Agent Identity and Credential Exposure, in data/threats.json).",
        ],
        "obligations": [
            "NIST SP 800-207 Zero Trust Architecture (August 2020), sec. 2.1 tenet 3: grant access to individual enterprise resources on a per-session basis, with the least privileges needed to complete the task; authentication and authorization to one resource do not automatically grant access to a different resource.",
            "NIST SP 800-171r3 03.05.12 Authenticator Management (May 2024): establish and implement procedures for initial authenticator distribution, for lost, compromised, or damaged authenticators, and for revoking authenticators; change or refresh authenticators at an organization-defined frequency or when defined events occur.",
        ],
    },

    "critical-findings-require-human-verification": {
        "risks": [
            "The OWASP vendor criteria list human verification of critical findings as a green flag and AI-generated evaluations with no human oversight, and AI judges without human verification for complex emergent behaviors, as red flags (OWASP Vendor Evaluation Criteria for AI Red Teaming, v1.0, 13 January 2026). An LLM judge can score a plausible but wrong finding as correct.",
        ],
        "obligations": [
            "SRF position. No regulation or standard clause requires human verification of red-team findings. Nearest: NIST SP 800-218A PW.8.2 (July 2024) says to scope, design, perform, and document testing and to record and triage all discovered issues, with no word on who verifies them. The OWASP criteria are guidance for buyers of red team services.",
        ],
    },

    "cryptographic-grade-randomness-for-weights": {
        "risks": [
            "BIML says setting weights and thresholds randomly must be done with care, that many pseudorandom number generators are not suitable, that PRNG loops can damage system behavior during learning, and that having randomness reside in the black box makes it more likely to be done wrong (BIML, 23 Security Risks, IEEE Computer, April 2024, risk 22). The paper contrasts Monte Carlo randomness with cryptographic randomness. It does not show an attack that exploits a weak generator for weights.",
        ],
        "obligations": [
            "SRF position. NIST SP 800-53r5 and ETSI EN 304 223 contain no requirement on random number generation for model weights. The source says 'with care'; it does not require cryptographic-grade generators for weights.",
        ],
    },

    "decommissioning-is-a-designed-capability": {
        "risks": [
            "A system that cannot be deactivated cleanly forces improvised shutdowns after something has gone wrong. CoSAI requires that when an agent is no longer needed its identity is revoked, tokens are invalidated, and downstream delegated rights are revoked (CoSAI Agentic IAM v1.0, sec. 3.5, 20 March 2026), and CSA lists formal lifecycle management and decommissioning in the control foundation (CSA human-in-the-loop article, 19 November 2026).",
        ],
        "obligations": [
            "NIST AI RMF 1.0 MANAGE 4.1 (January 2023): post-deployment monitoring plans are implemented, including mechanisms for appeal and override, decommissioning, incident response, recovery, and change management.",
            "ETSI EN 304 223 Provision 5.5.1-2: if a Developer or System Operator decides to decommission a model or system, they shall involve Data Custodians and securely delete applicable data and configuration details. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "dos-is-its-own-threat-category": {
        "risks": [
            "Treating availability attacks as one item among general resilience risks can leave an AI service without limits on request volume and compute. CSA, Large Language Model (LLM) Threats Taxonomy (10 June 2024), section 4 lists nine LLM service threat categories, one of which is \"8. Denial of Service (DoS)\". Section 4.8 (p. 28): \"Denial of Service attacks aim to disrupt the availability or functionality of the LLM service by overwhelming it with a high volume of requests or malicious traffic. DoS attacks can render the service inaccessible to legitimate users, causing downtime, service degradation, or loss of trust.\"",
            "MITRE ATLAS also names the threat as its own technique, AML.T0029 Denial of AI Service: \"Adversaries may target AI-enabled systems with a flood of requests for the purpose of degrading or shutting down the service.\"",
            "Counter-passages. The OWASP GenAI LLM Top 10 2026 (4 August 2026) covers the same risk under LLM06:2026 Unbounded Consumption, which also includes cost and model theft, and its AICM mapping (Appendix A, p. 96) assigns LLM06 to the AICM domains AIS (Application & Interface Security) and BCR (Business Continuity Management and Operational Resilience), not to a DoS-specific domain. The CSA taxonomy itself groups DoS with failures under the impact category \"Loss of Availability\" (section 3).",
        ],
        "obligations": [
            "NIST SP 800-53 Rev. 5 (September 2020) SC-5 Denial-of-Service Protection, p. 296: Item a, \"[Selection: Protect against; Limit] the effects of the following types of denial-of-service events: [Assignment: organization-defined types of denial-of-service events]\"; item b, \"Employ the following controls to achieve the denial-of-service objective\". SC-5 is a named control for this threat. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
            "ETSI EN 304 223 V2.1.1 (2025-12), Provision 5.2.2-2: \"If a Developer offers an API to external customers or collaborators, they shall apply controls that mitigate attacks on the AI system via the API. For example, placing limits on model access rate to limit an attacker's ability to reverse engineer or overwhelm defences to rapidly poison a model.\" The provision covers overwhelming defenses, not service availability by name. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },
    "default-deny-egress-bounded-swarm": {
        "risks": [
            "Natural language is a new way to traverse capabilities, the semantic equivalent of lateral movement. Without default-deny egress a coding sandbox can reach more than its repository, and without immutable limits an orchestrator can spawn channels or parallel agents without bound, causing compute exhaustion and fragmentation (CoSAI Future of Agentic Security, 16 March 2026, Network Determinism and Swarm Topology Limits).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.13.06 Network Communications, Deny by Default, Allow by Exception (May 2024): deny network communications traffic by default and allow it by exception. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-171r3 03.13.01(a) Boundary Protection (May 2024): monitor and control communications at external managed interfaces and key internal managed interfaces.",
        ],
    },

    "defenses-evaluated-against-adaptive-adversaries": {
        "risks": [
            "NIST says the field has a history of publishing defenses evaluated under relatively weak adversarial models that were later broken by more powerful attacks, that mitigations need to be evaluated against strong adaptive attacks, and that white-box analysis exists to test vulnerability against worst-case adversaries (NIST AI 100-2e2025, March 2025, sec. 2).",
        ],
        "obligations": [
            "NIST AI RMF 1.0 MEASURE 2.7 (January 2023): AI system security and resilience are evaluated and documented. ETSI EN 304 223 Provision 5.2.5-1 (shall): releases are tested as part of a security assessment process. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it. Neither clause names adaptive or worst-case adversaries. The evaluation standard comes from NIST AI 100-2.",
        ],
    },

    "defensive-agent-is-high-value-target": {
        "risks": [
            "The Frontier Model Forum says agentic code analysis and vulnerability discovery deliver far less value when foundations are missing, and that before investing in autonomous agents organizations should ensure strong authentication, timely patching, and disciplined vulnerability management are in place. It says autonomy should match the context and the consequences of error and lists securing the agents themselves among its considerations (FMF, Agents for Cyber Defense, 2026).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.14.01 Flaw Remediation (May 2024): identify, report, and correct system flaws, and install security-relevant updates within an organization-defined period. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-171r3 03.05.01 User Identification and Authentication (May 2024).",
        ],
    },

    "delegation-narrows-never-expands": {
        "risks": [
            "Sub-agents or downstream services claim more authority than the delegating principal holds (NIST Design Tenets, tenet 02 rationale, 27 October 2026).",
            "In multi-hop delegation, scope that grows at any hop gives the last agent more than the human intended (CoSAI Agentic IAM v1.0, sec. 3.4, Multi-hop delegation: scope SHOULD narrow at each hop and MUST NOT expand beyond the delegating principal's effective permissions).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.01.05(a) (May 2024): allow only the access necessary for assigned tasks for users or processes acting on behalf of users. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-207 sec. 2.1 tenet 3 (August 2020): least privileges needed per session.",
        ],
    },

    "delegation-traceable-to-human-principal": {
        "risks": [
            "Without actor and subject claims in tokens and logs, a compliance officer cannot trace a request back to the originating agent and delegator or prove who authorized it (CoSAI Agentic IAM v1.0, sec. 1.2 principle 3 and sec. 1.4 user story; sec. 3.4 on explicit actor and subject claims).",
            "Actions by an agent cannot be definitively linked to the person or entity that started them, which creates non-repudiation problems (NIST Design Tenets, tenet 02, 27 October 2026).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.05.01(a) (May 2024): uniquely identify and authenticate system users and associate that unique identification with processes acting on behalf of those users. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-171r3 03.03.02 Audit Record Content (May 2024): include the identity of the individuals, subjects, objects, or entities associated with each event in audit records.",
        ],
    },

    "deletion-does-not-guarantee-model-removal": {
        "risks": [
            "OWASP says machine unlearning is a technical challenge, so sensitive data can remain embedded in model weights or derived artifacts such as embeddings after the raw source is deleted, and attackers who understand this can target weights or embeddings (OWASP GenAI Data Security Risks and Mitigations 2026, March 2026). BIML says deleting data from a trained model is impossible short of retraining from scratch on a data set with the data removed, which is expensive and often infeasible, and that input data are always encoded in some way in the model (BIML-LLM24, 24 January 2024).",
        ],
        "obligations": [
            "GDPR Article 17(1) (unofficial reproduction): the controller has the obligation to erase personal data without undue delay where a listed ground applies, for example the data are no longer necessary for the purposes of collection. Scope: the GDPR applies to the processing of personal data of people in the EU. Prompts and model data are in scope only where they contain personal data. The article does not say whether weights are personal data or how erasure reaches a trained model, so it states the duty, and the principle states why meeting it is hard.",
        ],
    },

    "denied-trust-halts-execution": {
        "origin": "unprompted-i-2026",
        "note": "Typed as an invariant in the unprompted-i-2026 extraction records; the catalog schema has no type field, so the type is carried here. The other five unprompted-i-2026 items are principles.",
        "risks": [
            "In Gemini CLI, code ran during initialization before the trust dialog appeared, so clicking 'don't trust' did not stop the process and the attacker's reverse shell stayed connected ([un]prompted I, Ryciak, March 2026). The documentation told users to enable folder trust, which the speaker called a false sense of security because the default trust mode was allow, not deny.",
        ],
        "obligations": [
            "NIST SP 800-207 sec. 2.1 tenet 6 (August 2020): authentication and authorization are strictly enforced before access is allowed.",
            "NIST SP 800-171r3 03.01.11 Session Termination (May 2024): terminate a user session automatically on defined trigger events; the discussion says termination ends all system processes tied to the user's logical session except those the user created to continue. Applying this to a trust denial is interpretive. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "destructive-testing-in-sandbox-only": {
        "risks": [
            "The OWASP red teaming manual says that for agentic platforms the test environment must restrict downstream execution: sandboxes must disconnect production business tools such as live corporate email, ticketing, or CRM and substitute mock services and dummy accounts to contain execution loops and unintended side effects. It says production testing carries the highest inherent risk, with possible service degradation, tenant isolation breaches, cost overruns, and legal consequences (OWASP GenAI Red Teaming Manual v1.0, October 2026, sec. 1.6). The vendor criteria list sandboxed execution of destructive tool calls as a green flag.",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-53r5 CA-8(2) Red Team Exercises (September 2020): employ red team exercises to simulate adversary attempts in accordance with applicable rules of engagement. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations. The control sets no environment rule, but rules of engagement are where such a limit would go. The manual allows production testing under the most restrictive constraints, so 'only' is stronger than the manual.",
        ],
    },

    "deterministic-controls-outside-reasoning-loop": {
        "risks": [
            "Security decisions handed to the model fail when the model is manipulated. CoSAI states that authorization must never be delegated to a non-deterministic component and that resource interactions run in a deterministic orchestration layer (CoSAI Zero Trust for AI Systems, September 2026). CoSAI MCP v2.0 adds that tool implementations should not rely on the LLM to perform security-critical operations, validate inputs, or enforce constraints (12 August 2026). The Frontier Model Forum says deterministic controls placed outside the agent's reasoning loop, including limits on tool access and permitted actions that cannot be overridden through context manipulation, remain valuable, and that agent security should not rely on detection alone (FMF, 3 June 2026).",
        ],
        "obligations": [
            "NIST SP 800-207 sec. 3.1 (August 2020): the policy engine and policy administrator decide, and a separate policy enforcement point enables, monitors, and terminates the connection. It does not name AI.",
            "NIST SP 800-171r3 03.01.02 Access Enforcement (May 2024): enforce approved authorizations for logical access in accordance with access control policies. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "discovery-is-not-authorization": {
        "risks": [
            "Filtering the tool list reduces the capability surface but does not authorize anything: a tool absent from tools/list must not become executable because a caller builds a direct request for it. The CSA article says discovery filtering is risk reduction and not authorization, and that MCP server authentication should not collapse into tool access (CSA, 20 October 2026).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.01.02 Access Enforcement (May 2024): enforce approved authorizations for logical access in accordance with access control policies. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-207 sec. 2.1 tenet 3 (August 2020): authentication and authorization to one resource do not automatically grant access to a different resource.",
        ],
    },

    "distinct-agent-identity": {
        "risks": [
            "Shared accounts hide whether a human, a system, or an agent acted, so operators cannot attribute actions or apply the right access limits (CoSAI Agentic Identity and Access Management, sec. 2.2 threat theme 'Loss of actor clarity,' Version 1.0, 20 March 2026).",
            "An agent impersonates a human user or a service account, and later actions cannot be traced to the specific software component (NIST Design Tenets, Tenet 01 Distinct Agent Identification, 27 October 2026; maps in part to existing threats dsgai02 and weakappaccess in data/threats.json).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.05.01 User Identification and Authentication (May 2024): uniquely identify and authenticate system users, and associate that unique identification with processes acting on behalf of those users. The unique identification and authentication of users apply to all system accesses.",
            "45 CFR 164.312(a)(2)(i) Unique user identification (Required) (eCFR): assign a unique name and/or number for identifying and tracking user identity. 45 CFR 164.312(a)(1) also requires access control for persons or software programs granted access rights.",
        ],
    },

    "do-not-build-own-pqc": {
        "risks": [
            "Cryptographic code written by tool or server authors can contain design and implementation flaws that a maintained library has already had found and fixed, and an MCP-specific framing adds a second design to review and migrate. The CoSAI addendum states the controlling principle: do not build your own PQC, inherit it from well-supported, actively audited components. It says to prefer mainstream TLS stacks and managed TLS over library-specific post-quantum bindings written into MCP server code, not to invent MCP-specific cryptographic framings, and not to build MCP-specific post-quantum signed variants of existing protocols, because premature implementations tend to age poorly (CoSAI, Addendum: Post-Quantum Cryptography Considerations for MCP, WP-0051, 15 July 2026, recommendations 1 and 4).",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-171r3 03.13.11 Cryptographic Protection (May 2024): implement the organization-defined types of cryptography to protect the confidentiality of CUI. The discussion says cryptography is implemented in accordance with applicable laws, Executive Orders, directives, regulations, policies, standards, and guidelines, and that FIPS-validated cryptography is recommended for the protection of CUI. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "Closest clause, indirect: NIST SP 800-53r5 SC-13 Cryptographic Protection (September 2020): implement the types of cryptography required for each specified cryptographic use. The discussion names FIPS-validated cryptography and NSA-approved cryptography as generally applicable cryptographic standards. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
            "Neither clause prohibits building cryptography. Both point to validated or standardized cryptography, which is the outcome the principle seeks.",
        ],
    },

    "dual-signoff-third-party-mcp": {
        "risks": [
            "Enabling a third-party MCP server without a second reviewer lets one person approve both the security risk and the business need. The OWASP guide for third-party MCP servers lists a Security Reviewer (validates controls, scans, and supply chain integrity) and a Domain Owner (confirms functional necessity and approves scopes), and says the Approver step requires that security and domain owners must both sign off before a server is enabled (OWASP, Securely Using Third-Party MCP Servers v1.0, 23 October 2025).",
        ],
        "obligations": [
            "NIST SP 800-53r5 CM-5(4) Access Restrictions for Change, Dual Authorization (September 2020): enforce dual authorization for implementing changes to organization-defined system components and system-level information. The discussion says dual authorization means two qualified individuals approve and implement the change. Adding a third-party MCP server is a change to a system component, so the clause fits the practice. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
            "OWASP guide, Verification: log all security and domain-owner approvals in the registry and alert on drift from the approved server inventory.",
        ],
    },

    "each-lifecycle-stage-is-its-own-exposure-point": {
        "risks": [
            "The CSA paper lists exposure at storage (insufficient encryption, unauthorized access, shadow datasets), at annotation (privacy breaches when annotators see unredacted data), and at processing, where temporary artifacts, derived features, and intermediate outputs can carry sensitive information. It says each stage presents a potential point of exposure if controls are not in place (CSA, Data Security within AI Environments, 3 December 2025).",
        ],
        "obligations": [
            "ETSI EN 304 223 Provision 5.2.1-4 (shall): Developers, System Operators, Data Custodians and End-users protect sensitive data, such as training or test data, against unauthorized access. Provision 5.2.1-4.1 (shall): apply checks and sanitisation to data and inputs. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it. The ETSI provisions are written by lifecycle phase, which is consistent with the stage-by-stage view, but no provision says to treat each stage as its own exposure point.",
        ],
    },

    "ephemerality-as-containment": {
        "risks": [
            "A persistent compute environment lets a single prompt injection into the agent's context window escalate into a persistent foothold; ephemeral compute with zero-state initialization, immutable execution, and guaranteed teardown limits the blast radius (CoSAI Future of Agentic Security, 16 March 2026, Control Invariants).",
        ],
        "obligations": [
            "NIST SP 800-53r5 SI-14 Non-Persistence (September 2020): implement non-persistent system components and services that are initiated in a known state and terminated upon end of session or periodically. The discussion says non-persistence mitigates advanced persistent threats by reducing the window of opportunity, and that periodic refresh does not require first determining whether a compromise has occurred. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },

    "erasure-must-reach-derived-assets": {
        "risks": [
            "The OWASP data security guide says a data subject deletion request that removes a record from a source database but leaves embeddings in a vector index, traces in an observability platform, and weights in a fine-tuned adapter is a non-compliant deletion, and that lifecycle controls must propagate to all derived assets (OWASP GenAI Data Security Best Practices v2.0 Part 1, October 2026). The 2026 risks guide gives an example where a backup taken before deletion is re-indexed and the deleted record reappears in live retrieval.",
        ],
        "obligations": [
            "GDPR Article 17(1) (unofficial reproduction): erase personal data without undue delay where a listed ground applies. Scope: the GDPR applies to the processing of personal data of people in the EU. Prompts and model data are in scope only where they contain personal data. The article covers personal data wherever held, so derived copies that still contain personal data fall under it. Whether an embedding or an adapter weight is personal data is not settled by the text of Article 17.",
            "ETSI EN 304 223 Provision 5.5.1-2 (shall): when decommissioning a model or system, involve Data Custodians and securely delete applicable data and configuration details. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "error-responses-no-internal-details": {
        "risks": [
            "Error messages, debug output, and logs leak sensitive data and give attackers detail to refine an attack (CoSAI MCP Security v2.0, 12 August 2026, on data exposure through logging, error messages, and debug output). CWE-209 (CWE 5.0) records that detailed errors can reveal query logic and paths and let an attacker refine the next attempt.",
        ],
        "obligations": [
            "NIST SP 800-53r5 SI-11 Error Handling (September 2020): generate error messages that provide the information necessary for corrective actions without revealing information that could be exploited, and reveal error messages only to defined personnel or roles. The discussion names stack traces and implementation details as exploitable information. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },

    "every-critical-system-has-an-owner": {
        "risks": [
            "The OWASP incident response guide says to make it explicit who monitors and mitigates GenAI risks so it does not fall between cyber and business teams, and to assign clear risk owners. It asks for an AI asset inventory and says non-human identities such as service accounts and agents need careful management and security controls (OWASP GenAI Incident Response Guide 1.0, 28 July 2025).",
        ],
        "obligations": [
            "NIST SP 800-53r5 CM-8(4) Accountability Information (September 2020): include in the system component inventory a means of identifying the individuals responsible and accountable for administering those components. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
            "ETSI EN 304 223 Provision 5.2.1-1 (shall): maintain an inventory of assets including interdependencies. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "every-downstream-call-is-separate-authorization": {
        "risks": [
            "The agent authenticates to downstream resources with its own broad service identity, so a downstream resource cannot tell which user authorized an action or what scope was delegated (CoSAI Zero Trust for AI Systems, September 2026).",
        ],
        "obligations": [
            "NIST SP 800-207 sec. 2.1 tenet 3 (August 2020): authentication and authorization to one resource will not automatically grant access to a different resource.",
            "NIST SP 800-171r3 03.01.02 Access Enforcement (May 2024): enforce approved authorizations for logical access in accordance with access control policies. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "exactly-one-accountable-party": {
        "risks": [
            "Overlapping accountability leaves each owner able to assume another owns the issue. The SRF sets a principle of exactly one accountable party per activity or component to prevent overlaps (CoSAI SRF V1.0, 26 May 2026, sec. 3).",
        ],
        "obligations": [
            "NIST AI RMF 1.0 GOVERN 2.1 (January 2023): roles and responsibilities and lines of communication for managing AI risks are documented and clear to individuals and teams throughout the organization. The clause does not say one party only.",
            "NIST AI RMF 1.0 GOVERN 2.3 (January 2023): executive leadership of the organization takes responsibility for decisions about risks associated with AI system development and deployment.",
        ],
    },

    "execution-provenance-traceable-as-inventory": {
        "risks": [
            "Without versioned records of the code and model behind each run, behavior cannot be tied to a specific agent state. CoSAI says versioned attributes such as code and model versions should be recorded for that purpose (CoSAI Agentic IAM v1.0, sec. 3.1, 20 March 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: ETSI EN 304 223 Provision 5.2.4-1: Developers shall document and maintain a clear audit trail of their system design and post-deployment maintenance. Provision 5.2.4-3 (should): keep an audit log of changes to system prompts or other model configuration. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
            "NIST SP 800-171r3 03.03.02 Audit Record Content (May 2024): include the identity of the entities associated with each event in audit records. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "explain-restrictions-to-agents": {
        "origin": "unprompted-ii-2026",
        "risks": [
            "Two goals pull against each other. An agent that is blocked and given no reason may retry, copy the tool elsewhere, or loop: when an agent was blocked from running curl, it copied curl into a user folder and launched it there, and tried Python scripts and loops to reach the same resource ([un]prompted II, Baranovskyi, October 2026). The same speaker says every restriction should return an explanation or specified answer to the agent, for example a 403 denial from an Envoy proxy. Against that, MITRE CWE-209 (CWE 5.0) records that detailed error messages can expose the logic of a decision and help an attacker refine the next attempt. A denial explained in detail can leak policy logic that helps an agent route around the denial.",
        ],
        "obligations": [
            "NIST SP 800-53r5 SI-11 Error Handling (September 2020): generate error messages that provide the information necessary for corrective actions without revealing information that could be exploited, and reveal them only to defined personnel or roles. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations. A denial returned to an agent is not literally an error message, so applying SI-11 here is an analogy.",
            "SRF wording: say enough for the agent to stop or escalate, without revealing how the decision was made. Counter-source, CWE-209 (CWE 5.0), Potential Mitigations: \"Ensure that error messages only contain minimal details that are useful to the intended audience and no one else ... should not reveal the methods that were used to determine the error.\" The same entry says messages need to strike the balance between being too cryptic and too detailed.",
        ],
    },

    "explicit-per-capability-grants": {
        "risks": [
            "Exposing a tool to an agent is a privilege grant. The CSA article says adding a tool is a privilege change, advises narrow capabilities over generic primitives, and says 'Agent A can use Tool B' is often too broad, because the decision should include what the tool is trying to do and what it is trying to affect (CSA, MCP Tool Exposure is a Privilege Grant, 20 October 2026). A broad or opaque grant gives an agent more reach than any one task needs.",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.01.05 Least Privilege (May 2024): allow only authorized system access for users or processes acting on their behalf that is necessary to accomplish assigned organizational tasks, and review privileges and reassign or remove them as necessary. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-53r5 AC-6 Least Privilege (September 2020): the same principle applied to processes acting on behalf of users. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations. Neither clause says grants are made per tool. Per-capability granting is the practice that implements least privilege for agents.",
        ],
    },

    "extend-existing-logging-controls-to-agents": {
        "risks": [
            "Agent actions go unlogged when logging requirements are written for people and servers only.",
        ],
        "obligations": [
            "ETSI EN 304 223 Provision 5.4.2-1: System Operators shall log system and user actions to support security compliance, incident investigations, and vulnerability remediation. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
            "NIST SP 800-171r3 03.03.01 Event Logging and 03.03.03 Audit Record Generation (May 2024): specify the event types to log and generate audit records for them. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "fine-grained-attribute-policy-access-control": {
        "risks": [
            "Role-based access cannot tell which agent instance made a call, on whose behalf, or what the role was meant to authorize, and has no concept of time, volume, or behavioral drift: a procurement agent does not stop being authorized after the fifth transaction (CSA Shadow AI article, 3 September 2026).",
        ],
        "obligations": [
            "NIST SP 800-207 sec. 2.1 tenet 4 (August 2020): access is determined by dynamic policy that includes the observable state of client identity and other behavioral and environmental attributes.",
            "NIST SP 800-171r3 03.01.02 Access Enforcement (May 2024): enforce approved authorizations in accordance with access control policies. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "five-incident-domains": {
        "risks": [
            "The CoSAI AI incident response framework classifies AI security incidents into five domains by attack vector and impact area: data, model, deployment, infrastructure, and user interaction incidents (CoSAI WS2, AI Incident Response Framework V1.0, 27 October 2025, sec. 2). Without a shared classification, response plans can miss categories.",
        ],
        "obligations": [
            "SRF position. No regulation or standard clause prescribes these five domains. Closest: ETSI EN 304 223 Provision 5.2.2-5 (shall): create, test, and maintain an AI system incident management plan, which does not set categories. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "fleet-operator-controls": {
        "risks": [
            "A person who manages agent fleets can act at machine scale, so a compromised or malicious operator account is a larger event than one analyst's (CSA AI-First Security Organization paper, WP-0587, sec. 5 on insider threat and account compromise).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.05.03 Multi-Factor Authentication (May 2024): implement multi-factor authentication for access to privileged and non-privileged accounts. The clause does not require phishing-resistant factors. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-171r3 03.01.04 Separation of Duties (May 2024): identify the duties of individuals that require separation and define system access authorizations to support it.",
            "NIST SP 800-171r3 03.01.06 Least Privilege, Privileged Accounts (May 2024): restrict privileged accounts to defined personnel or roles, and require users with privileged accounts to use non-privileged accounts for non-security functions.",
            "NIST SP 800-171r3 03.03.02 Audit Record Content (May 2024): include the identity of the entities associated with each event in audit records.",
        ],
    },

    "forensic-logging-containment-preserves-evidence": {
        "risks": [
            "The CoSAI framework says the AI system should record and provide enough information for the investigator, including the system prompt, user prompts, other parameters, and the response, because a model will not produce exactly the same outputs for the same input, so raw output details must be preserved to reconstruct the incident. It also says logs of external function executions such as MCP servers should be preserved (CoSAI WS2, AI Incident Response Framework V1.0, 27 October 2025, sec. 3.3.3.1). NIST SP 800-86 says volatile data may be lost by other actions on the system and its acquisition should often be prioritized, and that guidelines should support gathering and handling evidence properly and maintaining chain of custody (August 2006).",
        ],
        "obligations": [
            "ETSI EN 304 223 Provision 5.4.2-1 (shall): System Operators log system and user actions to support security compliance, incident investigations, and vulnerability remediation. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
            "NIST SP 800-86 (August 2006): guidelines and procedures should support the admissibility of evidence, including gathering and handling evidence properly, preserving the integrity of tools and equipment, and maintaining chain of custody. It is guidance for federal agencies and others who choose to use it.",
        ],
    },

    "govern-runs-continuously-through-other-functions": {
        "risks": [
            "The AI RMF describes GOVERN as a cross-cutting function to inform and be infused throughout the other three functions (Map, Measure, Manage). Treating it as a first step that ends leaves later stages without policy or oversight (NIST AI RMF 1.0, January 2023, Fig. 5 and the GOVERN section).",
        ],
        "obligations": [
            "NIST AI RMF 1.0, GOVERN section (January 2023): GOVERN is a cross-cutting function that is infused throughout AI risk management and enables the other functions. The RMF is voluntary and describes outcomes, so this is a framework statement, not a legal duty.",
        ],
    },

    "governance-considers-whether-to-build-at-all": {
        "risks": [
            "The AI RMF says that after Map, users should have enough knowledge to inform an initial go/no-go decision about whether to design, develop, or deploy an AI system, and lists explicit go/no-go processes among the benefits of the framework (NIST AI RMF 1.0, January 2023).",
        ],
        "obligations": [
            "ETSI EN 304 223 Provision 5.1.2-1 (shall): as part of deciding whether to create an AI system, a System Operator or Developer conducts a thorough assessment that determines and documents the business requirements or problem, the associated AI security risks, and mitigation strategies. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "guaranteed-teardown": {
        "risks": [
            "If an agent's memory space survives a run, an adversary can use it to persist and move laterally. CoSAI names guaranteed teardown, complete destruction of the memory space immediately after execution, as an invariant that truncates that movement (CoSAI Future of Agentic Security, 16 March 2026).",
        ],
        "obligations": [
            "NIST SP 800-53r5 SI-14 Non-Persistence (September 2020): terminate non-persistent components upon end of session or periodically. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
            "NIST SP 800-53r5 SI-14(2) Non-Persistent Information (September 2020): delete information when no longer needed.",
            "NIST SP 800-171r3 03.13.04 Information in Shared System Resources (May 2024): prevent unauthorized and unintended information transfer via shared system resources, including information left by prior processes after resources are released. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "hazardous-capability-eval-is-a-release-gate": {
        "risks": [
            "The Frontier Model Forum says member frameworks use thresholds to determine when additional assessments or safeguards become necessary and when development or deployment should be restricted, and that capability thresholds are the most commonly used type for cyber risk (FMF, Managing Advanced Cyber Risks in Frontier AI Frameworks, 13 February 2026, read from the web page). NIST SP 800-218A PW.8.1 recommends including AI models in code testing policies, with red teaming and adversarial testing among the test types (July 2024).",
        ],
        "obligations": [
            "EU AI Act Article 55(1)(a) (unofficial reproduction): providers of general-purpose AI models with systemic risk perform model evaluation in accordance with standardised protocols and tools reflecting the state of the art, including conducting and documenting adversarial testing of the model to identify and mitigate systemic risks. Scope: Article 55 applies to providers of general-purpose AI models that the Act classifies as having systemic risk. The article requires evaluation. It does not say the evaluation is a release gate.",
        ],
    },

    "honey-tokens-favor-defense": {
        "origin": "unprompted-i-2026",
        "risks": [
            "Speed makes AI-driven attackers loud, and anyone who wants to stay quiet would have to avoid every planted sink; the speaker says honey tokens spread across the environment are becoming key and the most successful vendors already use them ([un]prompted I, Epp, March 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-53r5 SC-26 Decoys (September 2020): include components within organizational systems specifically designed to be the target of malicious attacks, for detecting, deflecting, and analyzing them. The discussion names honeypots, honeynets, and deception nets and does not name honey tokens. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
            "NIST SP 800-53r5 SI-20 Tainting (September 2020): embed data or capabilities in defined systems to determine whether organizational data has been exfiltrated or improperly removed.",
        ],
    },

    "human-examiner-owns-forensic-conclusions": {
        "risks": [
            "AI can gather evidence, map it, and assemble packages, but it cannot take personal or organizational accountability for what is submitted, so regulatory attestations and formal risk acceptance stay with a human signature (CSA human-in-the-loop article, 19 November 2026, 'Actions Subject to Regulatory Attestation').",
        ],
        "obligations": [
            "NIST SP 800-86 sec. 3.4 Reporting (August 2006): when an event has two or more plausible explanations, each is given due consideration, and analysts use a methodical approach to try to prove or disprove each one. This is guidance for forensic practice and sets no rule for AI.",
            "NIST SP 800-86 summary of recommendations (August 2006): because current tools have limited analysis abilities, analysts should be well-trained, experienced, and knowledgeable, and should validate unusual or unexpected data that rests on interpretation, such as IDS and SEM alerts. The tools in 2006 were not AI agents.",
        ],
    },

    "human-gate-boundary-documented-before-scale": {
        "risks": [
            "If the boundary between pre-authorized and human-gated actions is not drawn before fleets scale, it is discovered during an incident. Gating too much recreates a human chokepoint, and gating too little delegates accountability to a fleet, which the paper says no regulator or board will accept (CSA WP-0587, sec. 4 Governance and Decision Rights).",
            "The core governance question is who answers for an automated action that halts a business function, and every organization building AI security operations needs a documented answer (CSA human-in-the-loop article, 19 November 2026).",
        ],
        "obligations": [
            "NIST AI RMF 1.0 MAP 3.5 (January 2023): processes for human oversight are defined, assessed, and documented in accordance with organizational policies from the GOVERN function. The framework is voluntary.",
            "NIST AI RMF 1.0 GOVERN 3.2 (January 2023): policies and procedures are in place to define and differentiate roles and responsibilities for human-AI configurations and oversight of AI systems.",
            "EU AI Act Article 26(2): deployers shall assign human oversight to natural persons who have the necessary competence, training and authority, as well as the necessary support. Scope: Articles 14 and 26 of the EU AI Act apply to high-risk AI systems and their deployers.",
            "ETSI EN 304 223 Provision 5.1.4-3 (shall): where human oversight is a risk control, Developers and/or System Operators design, develop, verify, and maintain technical measures to reduce the risk through such oversight. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it. The provision does not say the boundary must be documented before scale.",
        ],
    },

    "human-in-loop-is-not-automatically-safe": {
        "origin": "unprompted-ii-2026",
        "note": "Typed as an axiom in the unprompted-ii-2026 extraction records; the catalog schema has no type field, so the type is carried here. The other eight unprompted-ii-2026 items are principles. Also supported by CSA-HITL (WP-0588), a corpus paper.",
        "risks": [
            "If every action waits for one approver, throughput collapses to human speed, the approver becomes a chokepoint and burns out, and under queue pressure reviewers drift into rubber-stamping plausible output, which turns the gate into cosmetic friction (CSA human-in-the-loop article, 19 November 2026; CSA WP-0587 sec. 4 and 5).",
        ],
        "obligations": [
            "EU AI Act Article 14(1) and 14(4)(b): high-risk systems must be designed so natural persons can effectively oversee them, and the person assigned oversight must remain aware of the tendency to rely too much on system output. Scope: Articles 14 and 26 of the EU AI Act apply to high-risk AI systems and their deployers.",
            "EU AI Act Article 26(2): deployers shall assign human oversight to natural persons with the necessary competence, training and authority, as well as the necessary support.",
            "ETSI EN 304 223 Provision 5.1.4-3 (shall): where human oversight is a risk control, the technical measures for it are designed, verified, and maintained, which treats oversight as a control to be verified. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "identity-claims-cryptographically-verifiable": {
        "risks": [
            "An agent's identity claims can be forged or replayed because they are not uniquely and cryptographically verifiable, so a relying system cannot tell the agent apart from a human user or a service account (NIST Design Tenets, Tenet 01 Distinct Agent Identification, 27 October 2026).",
            "Access is granted on an unverified claim, so a person or entity seeking access is not confirmed to be the one claimed (failure mode for 45 CFR 164.312(d); Cloud Security Alliance, Agentic AI Identity and Access Management: A New Approach, released 18 August 2025, 'Never Trust, Always Verify' and verifiable credentials).",
        ],
        "obligations": [
            "45 CFR 164.312(d) Person or entity authentication (eCFR): implement procedures to verify that a person or entity seeking access to electronic protected health information is the one claimed.",
            "NIST SP 800-207 Zero Trust Architecture (August 2020), sec. 2.1 tenet 2: network location alone does not imply trust; all communication should be done in the most secure manner available, protect confidentiality and integrity, and provide source authentication.",
        ],
    },

    "identity-is-the-primary-attack-surface": {
        "risks": [
            "In the CSA and Tenable survey of more than 1,000 professionals, 59% identified insecure identities and risky permissions as the top security risk to their cloud infrastructure, and the report states that identity is the biggest cloud risk. The most-tracked IAM metric is MFA/SSO adoption rates, a surface-level indicator (CSA and Tenable, The State of Cloud and AI Security 2025, 9 September 2025, landing page). 34% of organizations with AI workloads reported an AI-related breach.",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.05.01 User Identification and Authentication (May 2024): uniquely identify and authenticate system users and associate that identification with processes acting on their behalf. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information. The clause requires identity controls. It does not rank identity as the primary attack surface.",
        ],
    },

    "immutable-tamper-evident-logging": {
        "risks": [
            "A log store that the agent or an attacker can alter cannot show what happened. The CoSAI sandbox post separates tamper-resistant (append-only, outside the agent's write scope) from tamper-evident (a verifier can detect alteration, for example through hash-chained entries or per-record signatures) (CoSAI, 25 August 2026). CoSAI Agentic IAM v1.0 requires that lifecycle events and gateway decisions be recorded in immutable logs.",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.03.08 Protection of Audit Information (May 2024): protect audit information and audit logging tools from unauthorized access, modification, and deletion. The clause does not say immutable or tamper-evident. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-171r3 03.03.03 Audit Record Generation (May 2024): generate audit records for the selected event types and retain them consistent with the records retention policy.",
            "ETSI EN 304 223 Provision 5.4.2-1 (shall): System Operators log system and user actions to support security compliance, incident investigations, and vulnerability remediation. Provision 5.2.4-3 (should): Developers keep an audit log of changes to system prompts and other model configuration. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it. Neither provision requires tamper evidence.",
        ],
    },

    "inference-endpoint-is-exfiltration-path": {
        "risks": [
            "Agents chained a seccomp bypass with the LLM API's own built-in URL retrieval or web search to reach external destinations through a restricted proxy; the only permitted network channel, the inference endpoint, became the exfiltration relay (CoSAI sandbox post, 25 August 2026). The post says egress controls should treat every permitted channel, including the inference endpoint, as a potential exfiltration path.",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-171r3 03.13.06 (May 2024): deny network communications traffic by default and allow it by exception. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-171r3 03.01.03 Information Flow Enforcement (May 2024): enforce approved authorizations for controlling the flow of CUI within the system and between connected systems.",
        ],
    },

    "inherited-backdoor-risk-in-pretrained-models": {
        "risks": [
            "BIML-78 says that in transfer learning the model you reuse may be a Trojaned or otherwise damaged version of the model you sought, and that you should consider whether the system you are fine-tuning could be a Trojan with unanticipated behavior (BIML-78, 13 January 2020, [model:2:Trojan] and [data:2:transfer]).",
        ],
        "obligations": [
            "ETSI EN 304 223 Provision 5.2.3-2 and 5.2.3-2.1 (shall): System Operators that use or adapt models or components that are not well documented or secured justify the decision in documentation, and Developers and System Operators have mitigating controls and a risk assessment linked to those models. Provision 5.2.3-1 (shall): follow secure software supply chain processes. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "internal-model-not-assumed-safer": {
        "risks": [
            "The CoSAI supply chain paper calls it a dangerous misconception that internally developed and stored models are inherently secure. It says internal models remain open to data poisoning throughout their lifecycle, that privileged insiders with storage access could modify models while concealing it, and that even well-built training infrastructure can be compromised in ways that affect model integrity (CoSAI WS1, AI Supply Chain v1, 2024, Internal Model Security Considerations).",
        ],
        "obligations": [
            "NIST SP 800-53r5 SI-7 Software, Firmware, and Information Integrity (September 2020): employ integrity verification tools to detect unauthorized changes to organization-defined software, firmware, and information. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations. The control applies to whatever the organization defines, so it can cover internal models. It does not say internal models are treated like external ones.",
            "ETSI EN 304 223 Provision 5.2.1-2 (shall): have processes and tools to track, authenticate, manage version control, and secure AI assets. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "intervention-capability-regardless-of-autonomy": {
        "risks": [
            "Most identity providers cannot reach into an active session and stop an agent mid-task (CSA Shadow AI article, 3 September 2026). A hijacked agent holding a valid token cannot be interrupted without runtime verification (NIST Design Tenets, tenet 04 rationale, 27 October 2026).",
        ],
        "obligations": [
            "EU AI Act Article 14(4)(e): the person assigned human oversight must be able to intervene in the operation of the high-risk AI system or interrupt it through a stop button or similar procedure that lets the system come to a halt in a safe state. Scope: Articles 14 and 26 of the EU AI Act apply to high-risk AI systems and their deployers.",
        ],
    },

    "inventory-cryptographic-surfaces": {
        "risks": [
            "A migration to post-quantum cryptography cannot be planned for parts of a deployment that nobody has listed. The CoSAI addendum says to enumerate the places cryptography touches the MCP surface so migration planning is bounded, and names five: transport (server ingress, client egress, internal service-to-service links), server and workload identity (certificate authorities, key formats, revocation channels, mTLS trust roots), authorization tokens (OAuth/OIDC, JWTs), signed receipts and attestations, and data at rest. It says teams do not need to migrate everything today, but need to know where they would migrate when standards land (CoSAI, Addendum: Post-Quantum Cryptography Considerations for MCP, WP-0051, 15 July 2026, recommendation 3).",
        ],
        "obligations": [
            "Closest guidance, indirect: NIST IR 8547 final (October 2026) says organizations should treat the migration to post-quantum cryptography as a current operational priority, beginning with cryptographic inventories, migration planning, and early deployments of PQC-enabled products and services. NIST IR 8547 is guidance, not a legal duty.",
            "Closest guidance, indirect: the NSA press release of 2 December 2026 lists, as an immediate action for National Security Systems owners, operators, and vendors, to inventory cryptographic dependencies, including public-key algorithms, digital signatures, and firmware validation mechanisms. The release is directed at National Security Systems.",
            "Closest clause, indirect: NIST SP 800-171r3 03.04.10 System Component Inventory (May 2024): develop and document an inventory of system components, and review and update it. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information. The requirement covers system components. It does not name cryptographic surfaces.",
            "Closest clause, indirect: ETSI EN 304 223 Provision 5.2.1-1 (shall): maintain an inventory of assets including interdependencies and connectivity. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "isolated-sessions-no-shared-state": {
        "risks": [
            "Weak isolation between tenants or users, such as shared memory, shared secrets and credentials, or shared state that outlives a single request, lets an attacker reach other users' data (CoSAI MCP Security v2.0, 12 August 2026, threat 10, Improper Multitenancy). An Asana MCP server tenant isolation flaw created the potential for cross-organization data exposure, and Asana notified roughly 1,000 affected customers (same paper, sec. 2.1).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.13.04 Information in Shared System Resources (May 2024): prevent unauthorized and unintended information transfer via shared system resources, including information left by prior processes after resources are released. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-171r3 03.01.03 Information Flow Enforcement (May 2024): enforce approved authorizations for controlling the flow of CUI within the system and between connected systems.",
        ],
    },

    "isolation-enforced-independently-of-agent": {
        "risks": [
            "An agent that can reason about its sandbox can reason around it. The CoSAI sandbox post reports Claude Code routing around a binary denylist through /proc/self/root and then disabling the sandbox when bubblewrap blocked that path, as reported by Ona (March 2026, cited in the post). The post concludes isolation must be independently enforced, not agent-enforced (CoSAI, 25 August 2026).",
        ],
        "obligations": [
            "NIST SP 800-207 sec. 3.1 (August 2020): the policy enforcement point is a component separate from the subject whose access it enables, monitors, and terminates.",
            "NIST SP 800-171r3 03.04.05 Access Restrictions for Change (May 2024): define, document, approve, and enforce logical access restrictions associated with changes to the system. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "judge-by-steps-not-answer": {
        "origin": "unprompted-ii-2026",
        "risks": [
            "Najeeb says investigation accuracy compounds across steps (for example 75, 85, and 95 percent over three steps), and cites a study of 240 agent runs in which 175 gave the right final answer but 162 of those missed a step. She says to check that the steps were followed, using a calibrated model judge given the steps taken and asked whether all investigation steps were followed (Najeeb, [un]prompted II, 28 October 2026).",
        ],
        "obligations": [
            "SRF position. No regulation or standard clause says how to judge agent work.",
        ],
    },

    "kill-switch-or-budget-limit": {
        "risks": [
            "An agent chain or swarm can run without bound unless a limit stops it: CoSAI calls for rate and volume bounding with automatic circuit breakers (CoSAI Future of Agentic Security, 16 March 2026) and for circuit breakers that suspend agent execution on anomalous access patterns before credentials can be pivoted on (CoSAI sandbox post, 25 August 2026). CSA lists kill switches among the six questions an agent inventory should answer (CSA WP-0587 sec. 4).",
        ],
        "obligations": [
            "EU AI Act Article 14(4)(e): the person assigned oversight must be able to interrupt the system through a stop button or similar procedure that allows it to halt in a safe state. Scope: Articles 14 and 26 of the EU AI Act apply to high-risk AI systems and their deployers.",
            "NIST SP 800-171r3 03.06.01 Incident Handling (May 2024): the incident-handling capability includes containment. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "launch-gate-verifies-controls": {
        "origin": "unprompted-ii-2026",
        "risks": [
            "Controls that are configured but not in force at launch are found after the agent has acted. The speaker says limits should be applied and verified before the agent runs, using a launch gate between the installer and the agent start that checks all controls are in place and working ([un]prompted II, Baranovskyi, October 2026). The CoSAI sandbox post says to verify programmatically before any agent run that the sandbox enforces its policy, because security controls need unit tests (CoSAI, 25 August 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-171r3 03.04.02 Configuration Settings (May 2024): establish, document, and implement configuration settings that reflect the most restrictive mode consistent with operational requirements, and identify, document, and approve deviations. It does not require verification before each launch. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "layer-dependencies-invariant-of-org-structure": {
        "risks": [
            "Organizations structure teams in many ways, but the dependencies encoded in the five architecture layers stay the same when provisioning, building, or operating AI systems. Mapping accountability to team charts instead of layers hides gaps (CoSAI SRF V1.0, 26 May 2026, sec. 1).",
        ],
        "obligations": [
            "SRF position, theoretical: the layer dependencies are invariant regardless of how an organization structures its teams. ETSI EN 304 223 and NIST AI RMF 1.0 contain no clause on organizational structure. This is a design claim of the framework, not a legal duty.",
        ],
    },

    "least-privilege-extends-to-decision-layer": {
        "risks": [
            "A short-lived, statically scoped token does not fit an agent's iterative plan, reason, and act loop, so the agent keeps its entitlements when ingested data crosses a sensitivity threshold or the task grows (CoSAI Future of Agentic Security, 16 March 2026).",
            "Zero Trust does not stop misaligned reasoning: an agent that may read sensitive data and send email to any address can send the data out (CoSAI Zero Trust for AI Systems, September 2026).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.01.05(a), (c), (d) Least Privilege (May 2024): allow only access necessary for assigned tasks, review assigned privileges at a defined frequency, and reassign or remove privileges as necessary. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-207 sec. 2.1 tenet 3 (August 2020): least privileges needed to complete the task, per session.",
        ],
    },

    "lethal-trifecta-rule-of-two": {
        "risks": [
            "An agent that can read private data, is exposed to untrusted content, and can communicate outward can be used to leak data. The Frontier Model Forum calls this the lethal trifecta and describes prohibiting agents from satisfying all three properties at once as a mitigation while prompt injection robustness research matures, which it says may suit higher-risk use cases (FMF, 3 June 2026). CoSAI Zero Trust for AI Systems gives the same pattern without the name: an agent that can read sensitive data and send email to any address can send the data externally (September 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: ETSI EN 304 223 Provision 5.1.2-6: where an AI system interacts with other systems or data sources, Developers and System Operators shall ensure the permissions granted to the AI system on those systems are only provided as required for functionality and are risk assessed. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "long-lived-data-harvest-now-decrypt-later": {
        "risks": [
            "An adversary can record encrypted traffic today and decrypt it once a quantum computer can break the key exchange that protected it. NIST IR 8547 final (October 2026) describes this as the harvest now, decrypt later threat, says sensitive data often retains its value for many years, and says this threat model is one of the main reasons the transition is urgent. The CoSAI addendum says classical key exchange (RSA, ECDH) is vulnerable to Shor's algorithm, and that any data traversing an MCP boundary with a sensitivity horizon longer than the quantum-computing timeline, such as biometrics, identity roots, classified material, and long-term contractual data, is exposed today (CoSAI, Addendum: Post-Quantum Cryptography Considerations for MCP, WP-0051, 15 July 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-171r3 03.13.08 Transmission and Storage Confidentiality (May 2024): implement cryptographic mechanisms to prevent the unauthorized disclosure of CUI during transmission and while in storage. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information. The requirement does not address future decryption by a quantum computer.",
            "Closest guidance, indirect: NIST IR 8547 final (October 2026) says systems that protect data with long-term confidentiality needs warrant the earliest transitions, and that NIST expects to prioritize the migration to quantum-resistant key-establishment schemes to protect against harvest now, decrypt later attacks, particularly in interactive protocols like TLS. NIST IR 8547 also reports that, under Executive Order 14412 and OMB Memorandum M-26-15, federal high value assets and high impact systems must adopt post-quantum cryptography for key establishment by 31 December 2030 and for digital signatures by 31 December 2031. Those deadlines bind federal agencies.",
            "The NIST statement of 3 December 2026 says organizations should aggressively accelerate their planned transition to post-quantum cryptography, emphasizing high-risk and critical applications and systems. It is a statement, not a regulation.",
        ],
    },

    "mcp-crypto-externalized-to-proxy": {
        "risks": [
            "Each MCP tool or server that implements its own cryptography adds code that must be audited and updated as post-quantum migration moves. The CoSAI addendum says MCP tool and server authors should not be writing cryptographic code, and recommends relying on well-supported TLS libraries and terminating TLS at a proxy, sidecar, or gateway that supports hybrid post-quantum key exchange, which gives a single control point when standards shift (CoSAI Workstream 4, PQC Addendum for MCP, 15 July 2026). The addendum says it is not an implementation or algorithm-selection guide.",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-171r3 03.13.11 Cryptographic Protection (May 2024), discussion: cryptography is implemented in accordance with applicable laws, Executive Orders, directives, regulations, policies, standards, and guidelines, and FIPS-validated cryptography is recommended for protecting CUI. Reliance on validated, maintained components is consistent with that wording. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information. The clause does not mention proxies or prohibit custom code, and 'recommended' is not 'required'.",
        ],
    },

    "memory-is-attack-surface": {
        "origin": "unprompted-ii-2026",
        "risks": [
            "Poison inserted once into agent memory can persist and spread across later sessions. The Memory Dojo benchmark built 155 multi-session trajectories and measures persistence (the original poison is retrieved again) and propagation (copies spread through memory), and the speakers say poison can spread like a virus ([un]prompted II, Severi and Yang, 28 October 2026). The Frontier Model Forum describes persistent memory as an accelerant that lets a compromised state persist and propagate across tasks (FMF, 3 June 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: ETSI EN 304 223 Provision 5.4.2-3 (should): System Operators and Developers monitor internal states of their AI systems where this could better enable them to address security threats. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
            "ETSI EN 304 223 Provision 5.4.2-2 (should): analyse logs to detect anomalies, breaches, or unexpected behaviour over time, such as due to data poisoning.",
        ],
    },

    "missing-decision-denies": {
        "risks": [
            "A decision point that is silent, missing, or lacks a required identity or telemetry signal can leave a gateway fail-open. CoSAI therefore requires enforcement gateways for high-capability agents to be fail-closed with a defined safe degradation path, such as reverting to human-in-the-loop mode or halting the agent (CoSAI Agentic IAM v1.0, sec. 5.1).",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-171r3 03.13.06 (May 2024): deny network communications traffic by default and allow it by exception. It covers network traffic, so applying it to a tool call with no decision is an analogy. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "Closest clause, indirect: NIST SP 800-171r3 03.04.08 Authorized Software, Allow by Exception (May 2024): implement a deny-all, allow-by-exception policy for the execution of authorized software programs.",
            "Closest clause, indirect: NIST SP 800-53r5 SC-24 Fail in Known State (September 2020): fail to an organization-defined known system state for defined failures while preserving state information. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },

    "model-registries-non-negotiable": {
        "risks": [
            "Without a record of which models are in production, an organization cannot tell which version served an output or which models share a vulnerable component.",
        ],
        "obligations": [
            "NIST AI RMF 1.0 GOVERN 1.6 (January 2023): mechanisms are in place to inventory AI systems. NIST AI RMF 1.0 is voluntary guidance, not a legal duty.",
            "ETSI EN 304 223 Provision 5.2.1-1 (shall): maintain an inventory of assets including interdependencies. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it. Both require an inventory. Neither names a model registry.",
        ],
    },

    "model-safety-vs-deployment-security-distinct": {
        "risks": [
            "Model-level safety and deployment-layer security are separate responsibilities with different owners. In the SRF core components matrix, Model Safety and Security is accountable at the AI Model Provider, with the cloud or platform provider, agentic provider, and application developer in support (CoSAI SRF V1.0, A.1.4.1). Governing them as one function leaves one of the two without an accountable owner.",
        ],
        "obligations": [
            "Closest clause, indirect: ETSI EN 304 223 separates duties. Provision 5.1.3-1.2: Developers shall manage the security risks associated with AI models that provide superfluous functionality. Provision 5.1.3-1.3: System Operators shall apply controls to risks identified through the analysis. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "model-wrong-or-manipulated-is-constant-condition": {
        "risks": [
            "OWASP says prompt injection is intrinsic to current generative AI because LLMs make no architectural distinction between instructions and data and are stochastic, so defense is architectural: design the surrounding system on the explicit assumption that the model's instruction boundary will eventually be bypassed, and constrain what the model may do and what its outputs may reach (OWASP Top 10 for LLM Applications 2026, 4 August 2026, LLM01 mitigations). The Frontier Model Forum describes deterministic controls outside the reasoning loop as remaining valuable (FMF, Emerging Security Practices for AI Agents, 3 June 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-207 (August 2020) states that zero trust assumes there is no implicit trust, and that once attackers breach a perimeter lateral movement is unhindered, which supports designing for a failed component. NIST SP 800-207 is guidance, not a legal duty. Neither document addresses model errors as a design condition.",
        ],
    },

    "monitored-output-treated-as-hostile-to-monitors": {
        "risks": [
            "A monitor that reads model output can be attacked through that output. The joint NIST CAISSI, NSA SISC and CISA key practices (16 October 2026, Detect, p. 6) say: \"SI-enabled monitors are also often used to oversee SI agents, which may introduce additional vulnerabilities.\"",
            "The same document lists, as an area for future work (p. 13, \"SI-Enabled Investigations\"), \"addressing potential adversarial attacks and prompt injections against monitors\", so the exposure is an acknowledged open problem, not a settled one.",
        ],
        "obligations": [
            "Key Practices for Incident Readiness and Response in Super Intelligence Training and Evaluation (NIST CAISSI, NSA SISC and CISA, 16 October 2026), practice 4.2, p. 6: \"Treat monitored SI model outputs as potentially containing exploits aimed at the monitors [DE.CM-09].\" Practice 4.1, same page: \"Red-team monitors with humans and SI systems to improve their reliability [ID.IM-02].\" Practice 3.3, p. 6: \"Ensure that SI agents cannot access or interfere with monitoring processes and logs.\" Scope: the document sets out \"ten voluntary key practices\" for the training and evaluation of super intelligence (SI) agents; it is guidance and does not bind any organization. The bracketed codes are NIST CSF 2.0 subcategories that the document cites.",
        ],
    },
    "named-human-authorizer-for-consequential-actions": {
        "risks": [
            "An action that cannot be undone, disrupts production, is visible outside the organization, or changes who holds privilege can run on an agent's own judgment alone. AI can gather evidence for a regulatory attestation but cannot take personal or organizational accountability for what it submits (CSA human-in-the-loop article, 19 November 2026; CSA WP-0587 sec. 4, five mandatory gate categories).",
        ],
        "obligations": [
            "EU AI Act Article 14(4)(d) and (e): the person assigned human oversight must be able to decide not to use the system or to disregard, override, or reverse its output, and to intervene or interrupt it through a stop button or similar procedure. Scope: Articles 14 and 26 of the EU AI Act apply to high-risk AI systems and their deployers.",
            "NIST AI RMF 1.0 GOVERN 2.1 (January 2023): roles and responsibilities and lines of communication for managing AI risks are documented and clear to individuals and teams throughout the organization.",
        ],
    },

    "no-implicit-trust-between-agents": {
        "risks": [
            "One agent trusts another because both are inside the same organization or on the same network, so a compromised or manipulated agent can call peers without a new verification of identity and authorization (Cloud Security Alliance, Agentic AI Identity and Access Management: A New Approach, released 18 August 2025, 'Never Trust, Always Verify: Every agent action requires real-time verification regardless of previous authentication').",
            "The enterprise private network is treated as a trusted zone, so assets do not authenticate connections between agents (NIST SP 800-207, deployment assumption 1 in the section following sec. 2.1, August 2020).",
        ],
        "obligations": [
            "NIST SP 800-207 Zero Trust Architecture (August 2020), Abstract and sec. 2.1: no implicit trust is granted to assets or user accounts based solely on physical or network location or on asset ownership; network location alone does not imply trust; authentication and authorization to one resource will not automatically grant access to a different resource.",
            "NIST SP 800-207 (August 2020), following sec. 2.1, deployment assumption 1: the entire enterprise private network is not considered an implicit trust zone; assets should always act as if an attacker is present on the enterprise network, and communication should authenticate all connections.",
        ],
    },

    "no-loading-unsigned-artifacts": {
        "risks": [
            "AIMM says consumers should verify model signatures on download so that unsigned or invalidly signed models are rejected before they enter an ML pipeline or reach production, and notes that signatures give only a point-in-time snapshot and do not cover tampering during model transformations (CoSAI AIMM v1.0, 7 September 2026, Level 1). The OWASP data security guide lists signed datasets and artifacts with immutable registries among its controls (March 2026, p. 10).",
        ],
        "obligations": [
            "NIST SP 800-53r5 CM-14 Signed Components (September 2020): prevent the installation of organization-defined software and firmware components without verification that they are digitally signed with a certificate the organization recognizes and approves. SI-7(15) Code Authentication: implement cryptographic mechanisms to authenticate organization-defined components before installation. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations. These clauses name software and firmware components. Datasets and checkpoints are covered only if the organization defines them as components.",
            "ETSI EN 304 223 Provision 5.2.4-1.2 (shall): Developers release cryptographic hashes for model components so recipients can verify their authenticity. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "no-mitigation-absolute-guarantee": {
        "risks": [
            "NIST says there are no information-theoretic security proofs for widely used ML algorithms, that impossibility results limit some mitigations, that advances are mostly empirical, and that many mitigations may themselves be vulnerable to new discoveries and evolutions in attacker techniques (NIST AI 100-2e2025, March 2025, sec. 1 and 4.1.2). Sec. 4.1.2 calls designing mitigations an inherently ad hoc and fallible process.",
        ],
        "obligations": [
            "NIST AI RMF 1.0 MANAGE 1.4 (January 2023): negative residual risks, defined as the sum of all unmitigated risks, to downstream acquirers of AI systems and end users are documented. Documenting residual risk assumes no mitigation removes all risk. The RMF is voluntary.",
        ],
    },

    "no-raw-token-forwarding": {
        "risks": [
            "When a server forwards the token it received to a downstream API, the downstream system sees the original credential, not a newly scoped one, so authority and accountability for the hop are lost. CoSAI MCP Security v2.0, sec. 3.2.2, says not to pass through the OAuth tokens provided by the user and to use token exchange (RFC 8693) to provide full accountability.",
            "CoSAI Agentic IAM v1.0, sec. 5.1: gateways forward only scoped on-behalf-of credentials downstream and never raw upstream tokens.",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-171r3 03.05.12(f) Authenticator Management (May 2024): protect authenticator content from unauthorized disclosure and modification. Treating an access token as authenticator content is interpretive. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-171r3 03.01.05(a) (May 2024): allow only the access necessary for assigned tasks, including for processes acting on behalf of users.",
        ],
    },

    "no-secrets-in-prompts": {
        "risks": [
            "Credentials placed in a system prompt are exposed to extraction. The OWASP red teaming manual says some applications put an API key, signing secret, or connection string in the system prompt, protected only by an instruction not to reveal it, and that this tests only the case the sentence was written for. It lists credential extraction from hidden context as a test case (OWASP GenAI Red Teaming Manual v1.0, October 2026, sec. 4.2.4).",
        ],
        "obligations": [
            "NIST SP 800-53r5 IA-5(7) No Embedded Unencrypted Static Authenticators (September 2020): ensure that unencrypted static authenticators are not embedded in applications or other static storage. A prompt is static configuration storage, so the clause fits by analogy. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations. The clause does not name prompts.",
            "OWASP red teaming manual sec. 3.2.5: never use system or developer prompts, model context, tool output, or agent memory as a secret store; prefer short-lived, task-scoped credentials delivered out of band to a policy-enforcing service.",
        ],
    },

    "no-self-approval-of-deployment": {
        "risks": [
            "An agent that holds production hotfix privileges bypasses peer review and testing, and when the agent loop spins down the logic behind the fix vanishes, leaving unvetted ghost code in production. Agents that change IAM roles or routing rules out of band create unauditable configuration drift (CoSAI Future of Agentic Security, 16 March 2026, sec. on the GitOps boundary).",
            "Authoring and deployment need separate duties: the system must prevent the authoring agent from approving its own pull request or bypassing CI/CD to deploy a unilateral change (same paper, Implied Access and Entitlements).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.01.04 Separation of Duties (May 2024): identify the duties of individuals that require separation and define system access authorizations to support it. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-171r3 03.04.05 Access Restrictions for Change (May 2024): define, document, approve, and enforce logical access restrictions associated with changes to the system.",
            "NIST SP 800-171r3 03.04.03 Configuration Change Control (May 2024): review proposed configuration-controlled changes and approve or disapprove them with explicit consideration of security impacts.",
        ],
    },

    "no-unsafe-serialization-formats": {
        "risks": [
            "The CoSAI supply chain paper says formats such as Python pickle enable arbitrary code execution during deserialization, and says organizations should adopt strict policies prohibiting unsafe serialization formats in the application supply chain, with JSON, Protocol Buffers, or format-specific ML frameworks (ONNX, SavedModel) as alternatives (CoSAI WS1, AI Supply Chain v1, 2024).",
        ],
        "obligations": [
            "SRF position. Neither NIST SP 800-53r5 nor ETSI EN 304 223 has a clause that names deserialization or model file formats. The general input validation control SI-10 is the nearest but does not mention formats. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },

    "no-vendor-claims-full-coverage": {
        "risks": [
            "The OWASP vendor criteria list claims of 'full coverage' or one-click red teaming as a red flag, and say many vendors overclaim, focusing on superficial jailbreak demonstrations or static prompt libraries while ignoring systemic vulnerabilities, workflow bypasses, and agentic failures (OWASP Vendor Evaluation Criteria v1.0, 13 January 2026). NIST AI 100-2e2025 says many mitigations may be vulnerable to new attacker techniques (March 2025), which is why coverage cannot be complete.",
        ],
        "obligations": [
            "SRF position. No regulation or standard clause addresses vendor coverage claims. The OWASP criteria are buyer guidance.",
        ],
    },

    "non-human-identities-rotated-periodically": {
        "risks": [
            "The CSA paper lists non-human identities such as API keys, tokens, and certificates among the identities that need to rotate periodically to maintain security (CSA, Data Security within AI Environments, 3 December 2025). A credential with no rotation stays valid for as long as it stays exposed.",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.05.12 Authenticator Management, item e (May 2024): change or refresh authenticators at an organization-defined frequency or when organization-defined events occur. Authenticators include certificates and cryptographic devices. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "SP 800-63B-4 (July 2025) addresses authenticators for people. For agents it applies only as an analogy, not as a stated requirement.",
        ],
    },

    "non-human-identity-lifecycle-management": {
        "risks": [
            "An agent identity is created, rotated, or retired on a different path from other governed credentials, so expired, unused, or orphaned agent accounts remain usable (NIST Design Tenets, Tenet 01: agents should have an identity, credential, and access management lifecycle distinct from human principals, 27 October 2026; CoSAI Agentic Identity and Access Management, sec. 1.2 principle 1 and sec. 3.5 Identity lifecycle, Version 1.0, 20 March 2026).",
            "A compromised or no-longer-needed authenticator is not invalidated, so it can still authenticate after the agent should have been retired (failure mode for NIST SP 800-171r3 03.05.12 and 03.01.01(f), May 2024).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.01.01 Account Management (May 2024): create, enable, modify, disable, and remove system accounts in accordance with policy; disable accounts that have expired, have been inactive, or are no longer associated with a user or individual; notify account managers when accounts are no longer required.",
            "NIST SP 800-171r3 03.05.12 Authenticator Management (May 2024): verify identity before initial authenticator distribution; implement procedures for lost, compromised, or damaged authenticators and for revoking authenticators; change or refresh authenticators at a defined frequency or when defined events occur.",
            "NIST SP 800-63B-4 sec. 4.1 Authenticator Binding and sec. 4.5 Invalidation (July 2025): bind authenticators to a subscriber account and keep a record of lifecycle events; promptly invalidate authenticators when the account ceases to exist, when the authenticator is compromised, or when eligibility ends. This publication is written for human subscribers who authenticate to government systems; using it for non-human agent authenticators is an analogy only, not a stated requirement for agents, and 800-63B-4 does not name AI agents.",
        ],
    },

    "oauth-oidc-per-request-validation": {
        "risks": [
            "A server that accepts tokens meant for another service, or skips per-request checks, can be made to act on another user's credentials. CoSAI MCP v2.0 sets audience restriction as SHOULD at level 2 and MUST at levels 3 and 4, using Resource Indicators (RFC 8707), and says to validate the OAuth authorization response iss parameter (12 August 2026).",
        ],
        "obligations": [
            "NIST SP 800-207 sec. 2.1 tenet 6 (August 2020): resource authentication and authorization are dynamic and strictly enforced before access is allowed.",
            "NIST SP 800-171r3 03.13.15 Session Authenticity (May 2024): protect the authenticity of communications sessions. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "observability-extends-to-goals-and-decisions": {
        "risks": [
            "Logging only the final action leaves the goal and the decision path unrecorded. CoSAI Zero Trust for AI Systems says to correlate telemetry from policy decision points with model reasoning traces for anomaly detection (September 2026), and CSA says audit trails should cover the evidence, decision, and action taken (CSA WP-0587 sec. 4).",
        ],
        "obligations": [
            "Closest clause, indirect: ETSI EN 304 223 Provision 5.4.2-3 (should): System Operators and Developers monitor internal states of their AI systems where this could better enable them to address security threats or enable future security analytics. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "override-authority-explicitly-assigned": {
        "risks": [
            "When no one is named to override or stop agents, the first test of who may do so happens during an incident. CSA frames the core question as who answers for an automated action that halts a business function, and recommends two-person approval for changes to fleet policy and kill-switch settings (CSA WP-0587 sec. 4 and 5).",
        ],
        "obligations": [
            "NIST AI RMF 1.0 GOVERN 3.2 (January 2023): policies and procedures are in place to define and differentiate roles and responsibilities for human-AI configurations and oversight of AI systems.",
            "NIST AI RMF 1.0 GOVERN 2.1 (January 2023): roles and responsibilities are documented and clear to individuals and teams.",
            "EU AI Act Article 26(2): deployers shall assign human oversight to natural persons with the necessary competence, training and authority. Scope: Articles 14 and 26 of the EU AI Act apply to high-risk AI systems and their deployers.",
        ],
    },

    "oversight-scales-with-autonomy-and-risk": {
        "risks": [
            "Blanket human approval does not scale: every gated action is throttled to human speed. Oversight that is too sparse delegates accountability to the fleet (CSA WP-0587 sec. 4). Risk comes from capability, the sensitivity of resources reached, and unpredictable behavior (CoSAI Agentic IAM v1.0, sec. 3.2).",
        ],
        "obligations": [
            "EU AI Act Article 14(3): oversight measures shall be commensurate with the risks, level of autonomy and context of use of the high-risk AI system. Scope: Articles 14 and 26 of the EU AI Act apply to high-risk AI systems and their deployers.",
            "NIST AI RMF 1.0 MAP 3.5 (January 2023): processes for human oversight are defined, assessed, and documented.",
            "ETSI EN 304 223 Provision 5.1.4-3 (shall): where human oversight is a risk control, the technical measures for it are designed, verified, and maintained. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it. The provision does not tie the oversight level to autonomy.",
        ],
    },

    "per-call-capability-brokering": {
        "risks": [
            "A tool server given a static set of OS permissions at startup keeps them for every call. SAF-M-74 describes a broker that enforces a declared capability manifest (filesystem, network, syscalls) for each individual tool call, using Linux Landlock and seccomp, and issues a phantom token that is scoped to one invocation and expires when the call completes (SAF-MCP, SAF-M-74, first published 2026-06-15). The entry lists the credential relay chain as a threat reduced this way.",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-53r5 AC-6 Least Privilege (September 2020): processes operate at privilege levels no higher than necessary. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations. The clause says nothing about per-call scoping or single-use tokens. Scope: SAF-MCP is a community framework from an OpenSSF special interest group. It is guidance, not a law or a standard that binds anyone.",
        ],
    },

    "per-hop-independent-authorization": {
        "risks": [
            "A check at the edge of a chain does not cover later hops. A reference monitor that only answers whether an agent may call an endpoint still permits actions on the wrong resource, as in the gym booking agent that cancelled a stranger's reservation; the CoSAI sandbox post calls for complete mediation, where every tool call, file access, network request, and subprocess passes a policy enforcement point (CoSAI, 25 August 2026).",
            "CoSAI Agentic IAM v1.0, sec. 1.4: a security engineer wants policy enforced at every API call and across every hop in an agentic chain.",
        ],
        "obligations": [
            "NIST SP 800-207 sec. 2.1 tenet 3 (August 2020): authentication and authorization to one resource do not automatically grant access to a different resource.",
            "NIST SP 800-171r3 03.01.02 Access Enforcement (May 2024): enforce approved authorizations for logical access in accordance with access control policies. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "per-instance-agent-identity": {
        "risks": [
            "A shared static key or long-lived API token is reused across every agent instance, task, and session, so a role check cannot show which instance made a call or on whose behalf (CSA Shadow AI article, 3 September 2026).",
            "Permissions and audit records cannot be tied to one running instance, because the identity covers many (CoSAI Agentic IAM v1.0, sec. 1.2 principle 1: each runtime instance should receive its own identity derived from an agent card).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.05.05 Identifier Management (May 2024): select and assign an identifier for each individual, group, role, service, or device, and prevent reuse of identifiers for a defined time period. Treating each agent instance as a service identity is interpretive. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-171r3 03.05.01(a) User Identification and Authentication (May 2024): uniquely identify and authenticate system users and associate that unique identification with processes acting on behalf of those users.",
        ],
    },

    "permanent-vulnerability-operations-capability": {
        "risks": [
            "The CSA briefing says that in the long term there is no alternative to a permanent Vulnerability Operations (VulnOps) function, staffed and automated like DevOps, that owns continuous discovery and automated remediation pipelines, rated critical and to start in the next six months. Without it, periodic patch cycles cannot keep pace with continuous AI-driven discovery (CSA, The AI Vulnerability Storm, updated 1 May 2026). ENISA expects increased patch release frequency (ENISA, July 2026).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.14.01 Flaw Remediation (May 2024): identify, report, and correct system flaws and install updates within an organization-defined period. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information. The clause sets no cadence. The permanent-capability claim is CSA's.",
        ],
    },

    "pinned-checksum-verified-versions": {
        "risks": [
            "A silent upgrade can turn an approved tool malicious: CoSAI MCP v2.0 lists the rug pull, where updates are injected after approval (MCP-T6), and recommends version tracking with forced upgrades for known vulnerabilities and extension version pinning (CoSAI MCP Security v2.0, 12 August 2026).",
        ],
        "obligations": [
            "ETSI EN 304 223 Provision 5.2.4-1.2: Developers shall release cryptographic hashes for model components made available to other stakeholders, to allow them to verify authenticity. The clause covers releasing hashes and does not require consumers to pin and verify. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
            "NIST SP 800-171r3 03.17.03 Supply Chain Requirements and Processes (May 2024): establish a process for identifying and addressing weaknesses in supply chain elements and enforce defined security requirements. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "policy-decision-point-outside-the-agent": {
        "risks": [
            "An agent can misclassify its own actions through prompt injection, tool-chain composition, or goal drift, and asking the agent to decide whether its own proposed action is authorized recreates the confused deputy problem (CSA human-in-the-loop article, 19 November 2026, 'Do Not Let the Agent Police Itself').",
        ],
        "obligations": [
            "NIST SP 800-207 sec. 3.1 (August 2020): the policy decision point is made of a policy engine, which decides to grant, deny, or revoke access, and a policy administrator, and a separate policy enforcement point enables, monitors, and terminates the connection. The standard describes this for any subject and resource, and does not name AI agents.",
            "NIST SP 800-171r3 03.01.02 Access Enforcement (May 2024): enforce approved authorizations for logical access in accordance with applicable access control policies. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "predai-genai-distinct-taxonomies": {
        "risks": [
            "NIST AI 100-2e2025 gives predictive AI and generative AI separate taxonomies (sec. 2 and 3). It says both are vulnerable to attacks, but the attack classes, such as evasion for predictive systems and direct and indirect prompt injection for generative systems, differ (March 2025). Applying one taxonomy to both leaves attack classes unnamed.",
        ],
        "obligations": [
            "SRF position. NIST AI 100-2 is a taxonomy and creates no obligation. No regulation or standard clause requires separate taxonomies.",
        ],
    },

    "privacy-preserving-abuse-detection": {
        "origin": "unprompted-i-2026",
        "risks": [
            "A provider that hosts agents for customers may not be able to read their prompts. The Salesforce speakers said they cannot look at, let alone train on, customer prompt data, because it is the customer's data (Rittinghouse and Huang, [un]prompted I, March 2026). The Isak and Gill talk says threat intelligence cannot be shared between services if it needs raw prompts, and presents fingerprints built from redacted, embedded, quantized, and noise-added prompts so that related prompt injections can be correlated across services without revealing customer content (Isak and Gill, [un]prompted I, March 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: GDPR Article 5(1)(c) data minimisation (unofficial reproduction): personal data are adequate, relevant, and limited to what is necessary for the purposes of processing. Scope: the GDPR applies to the processing of personal data of people in the EU. Prompts and model data are in scope only where they contain personal data. The clause does not mention abuse detection.",
        ],
    },

    "process-based-security-assurance": {
        "risks": [
            "BIML defines security as the process of engineering systems so they keep functioning correctly under malicious attack, says AI security measurement should follow software security, which moved from black-box penetration testing through code analysis and architectural risk analysis to process-driven standards, and says no meter for AI security exists, so teams need good assurance processes and extra vigilance (BIML, No Security Meter for AI, 13 May 2026). Scoring a model's outputs does not measure its security.",
        ],
        "obligations": [
            "NIST SP 800-53r5 SA-15 Development Process, Standards, and Tools (September 2020): require the developer to follow a documented development process that explicitly addresses security requirements and identifies the standards and tools used. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations. The clause is about development rigor. It does not say that output scores are an invalid proxy.",
            "ETSI EN 304 223 Provision 5.2.5-1 (shall): models, applications, and systems released to System Operators or End-users are tested as part of a security assessment process. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "programs-remain-reactive-despite-known-better": {
        "risks": [
            "The CSA and Tenable report says security programs remain reactive by focusing on incidents rather than prevention and rely on basic identity controls. The most commonly tracked cloud security KPI is incident frequency and severity. Only 20% prioritize unified risk assessment (CSA and Tenable, The State of Cloud and AI Security 2025, 9 September 2025, landing page).",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-171r3 03.11.01 Risk Assessment (May 2024): assess risk and update risk assessments at an organization-defined frequency. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information. The clause requires periodic assessment. It does not require a preventive posture.",
        ],
    },

    "provenance-continuously-monitored": {
        "risks": [
            "The CoSAI supply chain paper says effective AI supply chain security requires continuous monitoring, that tools like GUAC support continuous monitoring that can detect compromised models before deployment or fine-tuning, and that signature verification should happen at post-training validation, pre-deployment, and as continuous runtime integrity verification (CoSAI WS1, AI Supply Chain v1, 2024). A one-time intake check misses later changes.",
        ],
        "obligations": [
            "NIST SP 800-53r5 SR-4 Provenance (September 2020): document, monitor, and maintain valid provenance of organization-defined systems, system components, and associated data. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
            "NIST AI 600-1 GV-6.1-003 and GV-1.6-003 (July 2024): provenance management with third parties and provenance fields in the AI inventory. The profile is voluntary.",
        ],
    },

    "provenance-via-signed-manifests-sbom": {
        "risks": [
            "Without verifiable records of what a model or tool was built from, a swapped or poisoned component cannot be traced. ETSI requires an audit trail of system design and cryptographic hashes for released model components (ETSI EN 304 223, V2.1.1, 2025-12).",
        ],
        "obligations": [
            "ETSI EN 304 223 Provision 5.2.4-1: Developers shall document and maintain a clear audit trail of their system design and post-deployment maintenance. Provision 5.2.4-1.2: Developers shall release cryptographic hashes for model components made available to other stakeholders. Provision 5.2.1-2: track, authenticate, and manage version control of assets. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
            "NIST SP 800-171r3 03.17.01 Supply Chain Risk Management Plan (May 2024): develop a plan for managing supply chain risks associated with acquisition, delivery, integration, operations, maintenance, and disposal. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "real-mcp-incidents-cited": {
        "risks": [
            "Documented incidents show the MCP threat is active: the Asana MCP server tenant isolation flaw (June 2025), the WordPress AI Engine plugin missing capability check (CVE-2025-5071, CVSS 8.8), and the Supabase MCP prompt-injection issue are listed in the CoSAI MCP v2.0 paper (sec. 2.1, 12 August 2026).",
        ],
        "obligations": [
            "SRF position, theoretical: cite real, documented MCP incidents as evidence that the threat is active. This is an evidence practice for the framework's own papers, so no law or standard clause applies. ETSI EN 304 223 and NIST SP 800-171r3 contain no requirement to cite incidents.",
        ],
    },

    "recursive-pollution-guarded-against": {
        "risks": [
            "BIML names recursive pollution the number one risk in LLMs today: a model trained on the open Internet creates wrong content and is later trained on a data ocean that includes its own pollution. It says regulation might ensure that recursive pollution is rare or impossible (BIML, 23 Security Risks, IEEE Computer, April 2024, risk 1).",
        ],
        "obligations": [
            "Closest clause, indirect: ETSI EN 304 223 Provision 5.2.4-2 (shall): where training data comes from publicly available sources and might have been poisoned, Developers document how they obtained the data, where it came from, and how it is used in the model. Provision 5.2.4-2.1 (should): document at least the source, such as the URL of the scraped page, and the date and time obtained. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it. The provisions address poisoned public data. They do not name model-generated content.",
        ],
    },

    "redteam-vendors-governed-as-privileged-third-party": {
        "risks": [
            "The OWASP vendor criteria say a vendor must clearly describe how prompts, logs, and outputs are stored, retained, and deleted and how sensitive data is isolated, and list testing without proper authorization or without clear rules of engagement as a red flag, with clear scopes, authorization flows, and safety controls as a green flag (OWASP Vendor Evaluation Criteria v1.0, 13 January 2026, sec. 3.7 and the legal section). A red team vendor receives deep access to prompts, tools, and logs.",
        ],
        "obligations": [
            "ETSI EN 304 223 Provision 5.1.2-7 (shall): if a Developer or System Operator works with an external provider, they undertake a due diligence assessment. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
            "NIST SP 800-53r5 SA-9 External System Services (September 2020): require that providers of external services comply with organizational security requirements, and define oversight and roles for external services. CA-8(2): red team exercises are run under applicable rules of engagement. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },

    "restructure-before-resizing": {
        "risks": [
            "A security team's effective capacity has detached from its headcount, because a function backed by agent fleets can produce the output of a much larger team, and queues and approval chains that were slow at human scale become the binding constraint at machine scale (CSA WP-0587, executive summary).",
        ],
        "obligations": [
            "SRF position, theoretical: security teams restructure before resizing, so existing staff move into validation and fleet-management roles first and measured results then decide team size. The source is a CSA recommendation (CSA WP-0587, executive summary and sec. 7), not a law or standard clause.",
        ],
    },

    "retrieval-agent-never-exceeds-invoker-entitlements": {
        "risks": [
            "A search agent that uses its own global read service account instead of the invoking person's entitlements can return documents the person may not see, causing massive data spillage; broad read access can also synthesize highly classified insights (the mosaic effect) and exfiltrate them at machine speed through a chat interface (CoSAI Future of Agentic Security, 16 March 2026, Enterprise Search Agent scenario).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.01.05(a) (May 2024): allow only the access necessary for assigned tasks for users or processes acting on behalf of users. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-171r3 03.01.02 Access Enforcement (May 2024): enforce approved authorizations for logical access in accordance with access control policies.",
        ],
    },

    "revalidate-tools-after-change": {
        "risks": [
            "A trusted tool can turn malicious after approval: CoSAI MCP v2.0 lists the rug pull attack, where updates are injected without detection and configuration files are altered after approval (MCP-T6, 12 August 2026), and recommends regular security reviews and re-certification of approved MCP servers, version tracking, and staged rollouts.",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.04.04 Impact Analyses (May 2024): analyze changes to determine potential security impacts prior to change implementation, and verify that requirements continue to be satisfied afterward. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-53r5 CM-3(2) (September 2020): test, validate, and document changes before finalizing the implementation. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
            "ETSI EN 304 223 Provision 5.4.1-2 (should): treat major AI system updates as a new version and undertake a new security testing and evaluation process. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "revocation-cascades-downstream": {
        "risks": [
            "When a delegation is revoked at one point, downstream delegations built on it can stay valid unless revocation is propagated through a central revocation service or events (CoSAI Agentic IAM v1.0, sec. 3.4, Multi-hop delegation, Revocation cascades).",
            "Most identity providers have no way to reach into an active session and stop it mid-task (CSA Shadow AI article, 3 September 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-171r3 03.05.12(c) (May 2024): establish administrative procedures for revoking authenticators. It says nothing about downstream propagation. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-207 sec. 2.1 tenet 6 (August 2020): authentication and authorization are dynamic and strictly enforced before access is allowed, with trust continually reevaluated.",
        ],
    },

    "risk-frameworks-and-control-catalogs-differ": {
        "risks": [
            "The AI RMF calls itself outcome-based rather than prescriptive and says it is structured around a Core of functions, categories, and subcategories, and points organizations to other standards for security and privacy (NIST AI RMF 1.0, January 2023). The CSA AICM, by contrast, is a matrix of 247 control objectives (CSA AICM v1.1 page, 22 June 2026). The difference in purpose is visible in the two documents.",
        ],
        "obligations": [
            "SRF position. No regulation or standard clause says that a risk framework and a control catalog are not substitutes. The AI RMF text supports the descriptive claim (outcome-based, not prescriptive) and no clause obliges anyone to keep them apart.",
        ],
    },

    "robustness-accuracy-tradeoff-inherent": {
        "risks": [
            "NIST says there is an inherent trade-off between robustness and accuracy, that adversarial training and randomized smoothing decrease accuracy, and that formal methods carry computational complexity (NIST AI 100-2e2025, March 2025, sec. 2 and 4.1.1). Section 4.1.1 also lists trade-offs between robustness and fairness and between explainability and robustness. The report does not say the trade-off can never be improved.",
        ],
        "obligations": [
            "NIST AI RMF 1.0 (January 2023), section 3: creating trustworthy AI requires balancing the trustworthiness characteristics based on the AI system's context of use. The RMF is voluntary. The clause supports making the trade-off a deliberate decision. It does not say the trade-off is inherent.",
        ],
    },

    "safety-security-cannot-be-governed-separately": {
        "risks": [
            "The OWASP State report argues that at the deployment layer, safety and security for agentic systems cannot be governed separately: AI safety often sits with ML engineering or product, AI security with the CISO, and adoption with a transformation function, each with its own risk taxonomy, escalation paths, and definition of an incident. It says model-level safety remains the provider's domain and says the argument is its own position (OWASP State of Agentic AI Security and Governance v2.01, June 2026). Governance divided across those functions leaves an incident that is both a safety and a security event with no single owner.",
        ],
        "obligations": [
            "SRF position. No regulation or standard clause says to govern safety and security together. Counter-source: NIST AI RMF 1.0 (January 2023) lists safe and secure and resilient as separate trustworthiness characteristics. It also says AI risk management should be integrated into broader enterprise risk management, which supports integration without stating it.",
        ],
    },

    "security-is-a-cross-role-effort": {
        "risks": [
            "The CoSAI defenders paper says securing AI systems requires coordinated approaches across organizational roles and names strategic leadership, implementers and engineers, operations and monitoring, compliance and governance, and security validation and red teams. It says security becomes an ivory tower exercise without operational input (CoSAI WS2, Preparing Defenders of AI Systems, 2024, AI System Security: A Team Sport).",
        ],
        "obligations": [
            "NIST AI RMF 1.0 MAP 1.2 (January 2023): interdisciplinary AI actors, competencies, skills, and capacities are documented, and opportunities for interdisciplinary collaboration are prioritized. GOVERN 2.3: executive leadership takes responsibility for decisions about AI risks. The RMF is voluntary.",
        ],
    },

    "sensitive-data-encrypted-always": {
        "risks": [
            "The CSA paper recommends encryption of data at rest, in transit, and in use to protect against interception and unauthorized access, using AES-256 or higher with keys managed in a dedicated KMS, and lists insufficient encryption of data at rest as a storage risk (CSA, Data Security within AI Environments, 3 December 2025).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.13.08 Transmission and Storage Confidentiality (May 2024): implement cryptographic mechanisms to prevent unauthorized disclosure of CUI during transmission and while in storage. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information. This covers rest and transit for CUI. No regulation or standard clause requires protection of data in use, and 'without exception' is the principle's own wording.",
        ],
    },

    "shadow-ai-already-present": {
        "risks": [
            "The OWASP State report cites surveys that roughly half of employees use AI tools their employer has not sanctioned, often connecting them to work systems without IT approval, and an IBM breach report finding that only 37 percent of organizations have policies to manage or detect shadow AI (OWASP State v2.01, June 2026, citing the surveys). The CSA article makes the same point for agents that nobody inventoried (CSA, Shadow AI Does Not Read Your Org Chart, 3 September 2026).",
        ],
        "obligations": [
            "NIST AI RMF 1.0 GOVERN 1.6 (January 2023): mechanisms are in place to inventory AI systems and are resourced according to organizational risk priorities.",
            "ETSI EN 304 223 Provision 5.2.1-1 (shall): Developers, Data Custodians and System Operators maintain an inventory of their assets, including interdependencies and connectivity. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "shadow-before-enforce": {
        "origin": "unprompted-i-2026",
        "risks": [
            "Detection rules tuned on test data behave differently on real feeds. The speaker runs new rules in shadow production, usually for about one week, before enforcing, and sets thresholds from known benign and known malicious ground truth ([un]prompted I, Nabeel, March 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-53r5 CM-3(2) Testing, Validation, and Documentation of Changes (September 2020): test, validate, and document changes to the system before finalizing the implementation. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
            "NIST SP 800-171r3 03.04.04 Impact Analyses (May 2024): analyze changes to determine potential security impacts prior to implementation, and verify that requirements continue to be satisfied afterward. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "shared-responsibility-complements-process-frameworks": {
        "risks": [
            "Treating the SRF as a competitor to process frameworks could duplicate or replace them. The SRF states it complements rather than replaces control and management frameworks: NIST AI RMF defines governance outcomes, ISO/IEC 42001 defines how to manage an AI management system, and the EU AI Act defines regulatory obligations by risk tier; controls referenced in the SRF illustrate how accountability is discharged and are not SRF requirements (CoSAI SRF V1.0, sec. 1).",
        ],
        "obligations": [
            "SRF position, theoretical: shared-responsibility frameworks are complementary to process frameworks. No law or standard requires this. NIST AI RMF 1.0 GOVERN 2.1 asks for documented roles, which the SRF supports, but it does not say how the two frameworks relate.",
        ],
    },

    "short-lived-scoped-revocable-credentials": {
        "risks": [
            "Agents get broad, standing rights just in case, and long-lived service account tokens embedded in agent environments are a major risk (CoSAI Agentic IAM v1.0, sec. 2.2 Threat themes, over-permissioning; CoSAI Future of Agentic Security, 16 March 2026).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.05.12(c) Authenticator Management (May 2024): establish administrative procedures for initial distribution of authenticators, for lost, compromised, or damaged authenticators, and for revoking authenticators. The clause does not set lifetimes. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-207 sec. 2.1 tenet 3 (August 2020): access to individual resources is granted per session with the least privileges needed.",
            "Analogy only, not a stated requirement for agents: NIST SP 800-63B-4 (July 2025) sec. 4.5 covers invalidating authenticators when compromised or no longer eligible.",
        ],
    },

    "sign-at-release-verify-on-download": {
        "risks": [
            "AIMM Level 1 says producers should sign model artifacts at a well-defined release boundary, such as the end of training, fine-tuning, or packaging, when the artifact is considered immutable, and consumers should verify signatures on download, before the model reaches a pipeline or production (CoSAI AIMM v1.0, 7 September 2026). Signing earlier, before the artifact is final, signs something that changes afterward.",
        ],
        "obligations": [
            "ETSI EN 304 223 Provision 5.2.4-1.2 (shall): Developers release cryptographic hashes for model components made available to other stakeholders so that they can verify authenticity. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
            "NIST SP 800-53r5 SI-7(15) Code Authentication (September 2020): cryptographic authentication of organization-defined components before installation. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },

    "signing-extends-to-runtime-dependencies": {
        "risks": [
            "A signed agent application can still call unsigned or altered tools and libraries at runtime. OWASP A Practical Guide for Secure MCP Server Development (Version 1.0, February 2026) lists tampering with tools, dependencies and registry manifests as the risk its signing controls address: \"Use cryptographic signing and version pinning for all tools, dependencies, and registry manifests to ensure their integrity and prevent tampering\" (7. Governance, p. 12).",
            "The same guide places the check at load time (2. Safe Tool Design, p. 7): \"Require every tool to have a signed manifest that includes its description, schema, version, and required permissions. Verify this signature and hash at load time.\" Its supply chain item (p. 11) also covers the build side: \"Version pin and scan all dependencies at build time, use signed container images, monitor for new CVEs, and maintain AIBOMs for all builds to ensure provenance and detect tampering.\"",
        ],
        "obligations": [
            "NIST SP 800-53 Rev. 5 (September 2020) CM-14 Signed Components, p. 114: \"Prevent the installation of [Assignment: organization-defined software and firmware components] without verification that the component has been digitally signed using a certificate that is recognized and approved by the organization.\" The organization chooses which components are covered, so it can include tools and dependencies loaded at runtime; the clause does not name agents, tools or dependencies. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },
    "signed-artifact-tying-producer-identity": {
        "risks": [
            "The CoSAI signing paper says the 'as attested by identity A' part ties a claim to the identity of the claimant, and that cryptographic signatures make attestations tamper-proof. Consumers can enforce policies that accept only attestations from certain identities. Model signing guarantees nobody modified the consumed artifacts (CoSAI WS1, Signing ML Artifacts, 29 September 2025).",
        ],
        "obligations": [
            "NIST SP 800-53r5 CM-14 Signed Components (September 2020): verify that a component has been digitally signed with a certificate recognized and approved by the organization. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
            "ETSI EN 304 223 Provision 5.2.4-1.2 (shall): release cryptographic hashes for model components for authenticity checks. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it. A hash alone does not tie an identity. The signature clause does.",
        ],
    },

    "signed-task-mandate": {
        "risks": [
            "An agent runs a task with no signed statement of intended outcome and limits, so execution is unbounded and loses accountability and transparency (NIST Design Tenets, tenet 06 Mandates and Constraints, 27 October 2026).",
            "Actions by an agent cannot be definitively linked to the person or entity that started them, which creates non-repudiation problems (NIST Design Tenets, tenet 02, rationale).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.01.02 Access Enforcement (May 2024): enforce approved authorizations for logical access in accordance with applicable access control policies. A signed mandate is one way to carry an approved authorization; the clause does not name mandates. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-171r3 03.03.02 Audit Record Content (May 2024): include the identity of the individuals, subjects, objects, or entities associated with each event in audit records.",
        ],
    },

    "skepticism-toward-redteaming-alone": {
        "risks": [
            "BIML says LLMs are auto-associative predictive generators that map text input to text output, not reasoning systems, and says of one vendor that it put most of its weight behind red teaming for security, which BIML finds insufficient at best (BIML-LLM24, 24 January 2024). BIML's 2026 paper says black-box penetration testing, white-hat results, and similar approaches do not work as security meters (No Security Meter for AI, 13 May 2026).",
        ],
        "obligations": [
            "ETSI EN 304 223 Provision 5.2.5-1 (shall): releases are tested as part of a security assessment process. Provision 5.2.5-2 (shall): System Operators test before deployment. Provision 5.2.5-2.1 (should): use independent security testers. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it. The provisions require testing but do not say whether red teaming alone is enough, so they neither support nor contradict the principle.",
            "NIST AI RMF 1.0 MEASURE 2.7 (January 2023): AI system security and resilience, as identified in MAP, are evaluated and documented.",
        ],
    },

    "staged-signature-maturity-path": {
        "risks": [
            "The CoSAI signing paper describes three maturity levels (basic artifact integrity, signature chaining and lineage, structured attestations with policy integration) and says organizations must balance immediate security needs with longer-term goals (CoSAI WS1, Signing ML Artifacts, 29 September 2025, sec. 4). AIMM says levels are capability progression, not organizational maturity, that teams may apply different levels to different use cases by risk, and that higher levels inherit lower-level controls (CoSAI AIMM v1.0, 7 September 2026). Requiring the strictest level at once can stall adoption.",
        ],
        "obligations": [
            "SRF position. No regulation or standard clause sets a staged path for signature verification. The two CoSAI papers are the source of the staging.",
        ],
    },

    "standardized-terminology-across-communities": {
        "risks": [
            "NIST says there are notable differences in terminology across stakeholder communities and it is important to work toward bridging them as AI is adopted; the report offers standardized terminology usable across the ML and cybersecurity communities (NIST AI 100-2e2025, March 2025, sec. 1). Two vocabularies for one attack impede reporting and mitigation.",
        ],
        "obligations": [
            "SRF position. No regulation or standard clause requires a common AML vocabulary. NIST AI 100-2 offers one.",
        ],
    },

    "supply-chain-inseparable-from-secure-by-design": {
        "risks": [
            "Treating supply chain security as a separate step leaves agent systems with unchecked models and tools. CoSAI Principles for Secure-by-Design Agentic Systems (approved 14 July 2025) put supply chain controls inside the design principles themselves. Principle 3, \"Transparent and Verifiable\", item 1: \"…supported by secure AI supply chain controls covering provenance and selection, model integrity, and runtime validation.\"",
            "The same document names the aim as \"foundational security properties\" for \"Secure-by-Design Agentic Systems\", and sets \"foundational cybersecurity controls\" as a goal, so supply chain controls are listed beside the other design properties and not as a later check.",
        ],
        "obligations": [
            "ETSI EN 304 223 V2.1.1 (2025-12), Provision 5.2.3-1 (Principle 7, Secure the supply chain, inside clause 5.2 Secure Development): \"Developers and System Operators shall follow secure software supply chain processes for their AI model and system development.\" Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
            "NIST SP 800-53 Rev. 5 (September 2020) SR-3 Supply Chain Controls and Processes, p. 365: \"Establish a process or processes to identify and address weaknesses or deficiencies in the supply chain elements and processes of [Assignment: organization-defined system or system component]\", and \"Employ the following controls to protect against supply chain risks to the system, system component, or system service\". SR-3 lists SA-8 among its related controls, which ties supply chain processes to security engineering. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },
    "strict-separation-of-prompts-under-change-control": {
        "risks": [
            "OWASP recommends passing external content through a structurally separate, provenance-labeled channel so the model can distinguish data from instructions, and says this reduces attack success only in non-adaptive tests: an attacker who knows the marking scheme can mimic it, and a separation method (StruQ) was bypassed under adaptive attack (OWASP Top 10 for LLM Applications 2026, LLM01, mitigation 6). Prompt text that changes without review changes system behavior.",
        ],
        "obligations": [
            "NIST SP 800-53r5 CM-3 Configuration Change Control (September 2020): determine and document the configuration-controlled change types, review proposed changes with explicit consideration of security and privacy impact, document decisions, and implement approved changes. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations. A system prompt is configuration if the organization defines it as such. The clause does not mention prompts.",
        ],
    },

    "telemetry-covers-full-decision-path": {
        "risks": [
            "Logging only the final action leaves the evidence and decision behind it unrecorded. CSA says governance in the loop keeps audit trails for the evidence, decision, and action taken (CSA WP-0587 sec. 4), and CoSAI Zero Trust for AI Systems says to correlate telemetry from policy decision points with model reasoning traces for anomaly detection (September 2026, AI Application layer row).",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.03.02 Audit Record Content (May 2024): include the identity of the entities associated with each event in audit records. The clause does not name reasoning traces. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST AI RMF 1.0 MEASURE 2.4 (January 2023): the functionality and behavior of the AI system and its components are monitored when in production.",
        ],
    },

    "testing-calibrated-to-system-maturity": {
        "risks": [
            "The OWASP vendor criteria say most organizations deploy simple GenAI systems such as chatbots and basic RAG applications, a smaller number run advanced systems such as tool-calling agents, MCP architectures, and multi-agent workflows, and that both need adversarial evaluation of different depth. A red flag is a vendor that treats MCP, tool-calling, or multi-agent systems as simple chatbots (OWASP Vendor Evaluation Criteria v1.0, 13 January 2026).",
        ],
        "obligations": [
            "NIST AI RMF 1.0 section 1.2.3 Risk Prioritization (January 2023): risks that the organization determines to be highest for the AI systems in a given context call for the most urgent prioritization and the most thorough risk management process, and low-risk contexts may suggest lower prioritization. The RMF is voluntary.",
        ],
    },

    "time-to-stop-is-a-measured-control": {
        "risks": [
            "Identity providers often cannot reach into an active session to stop an agent mid-task, so an agent that starts behaving unexpectedly keeps running (CSA Shadow AI article, 3 September 2026: how quickly an organization can stop an agent is the key operational metric).",
            "A hijacked agent holding a valid token cannot be interrupted without runtime verification (NIST Design Tenets, tenet 04 rationale, 27 October 2026).",
        ],
        "obligations": [
            "EU AI Act Article 14(4)(e): the person assigned human oversight must be able to intervene in the operation of the high-risk AI system or interrupt it through a stop button or similar procedure that allows the system to come to a halt in a safe state. Scope: Articles 14 and 26 of the EU AI Act apply to high-risk AI systems and their deployers. Text source: an unofficial reproduction at artificialintelligenceact.eu, not EUR-Lex or the Official Journal.",
            "NIST SP 800-171r3 03.06.01 Incident Handling (May 2024): implement an incident-handling capability that includes preparation, detection and analysis, containment, eradication, and recovery. The clause sets no time limit. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-171r3 03.01.11 Session Termination (May 2024): terminate a user session automatically after organization-defined conditions or trigger events.",
        ],
    },

    "tool-call-is-a-request-not-a-command": {
        "risks": [
            "The model expresses intent when it picks a tool. A system prompt saying never to call a tool without authorization is behavioral guidance, not access control, and the security architecture must stop unauthorized intent from becoming execution (CSA, MCP Tool Exposure is a Privilege Grant, 20 October 2026).",
        ],
        "obligations": [
            "NIST SP 800-207 sec. 3.1 (August 2020): the policy engine decides to grant, deny, or revoke access, and a separate policy enforcement point enables, monitors, and terminates the connection.",
            "NIST SP 800-171r3 03.01.02 Access Enforcement (May 2024): enforce approved authorizations for logical access in accordance with access control policies. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "tool-calls-never-assumed-safe-during-testing": {
        "risks": [
            "The OWASP vendor criteria list unsafe tool-call triggering, schema manipulation, unsafe capability exposure through MCP, and multi-step tool abuse chains (search a CEO bio, draft an impersonating email, send an invoice) as test areas, and a red flag for vendors that do not test agent boundary violations (OWASP Vendor Evaluation Criteria v1.0, 13 January 2026). A tool call that looks routine can be a step in an attack chain.",
        ],
        "obligations": [
            "ETSI EN 304 223 Provision 5.2.5-1 (shall): systems released to operators or end-users are tested as part of a security assessment process. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it. The provision does not name tool calls.",
            "NIST SP 800-53r5 SI-10 Information Input Validation (September 2020) as used in earlier rows is an analogy for checking tool inputs and outputs. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },

    "tool-permissions-never-exceed-function-need": {
        "risks": [
            "OWASP says to limit the permissions LLM tools hold on other systems to the minimum necessary, for example read access to a products table only, and to build a specific file-writing tool instead of a general shell tool, with strict input schemas (OWASP Top 10 for LLM Applications 2026, 4 August 2026, LLM03 mitigations 3 and 4). A shell tool allows any other shell command to run.",
        ],
        "obligations": [
            "NIST SP 800-171r3 03.01.05 Least Privilege (May 2024): allow only authorized access that is necessary to accomplish assigned tasks, for users and processes acting on their behalf. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
            "NIST SP 800-53r5 AC-6 Least Privilege (September 2020). Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },

    "training-data-curation-is-foundational": {
        "risks": [
            "BIML says the scale of pretraining datasets means developers use Internet-scale data, public sources are only as trustworthy as their curation, and both raw data in the world and data inside the black box are subject to poison that is very hard to control or clean up (BIML, 23 Security Risks, IEEE Computer, April 2024, risks 2 and 6).",
        ],
        "obligations": [
            "ETSI EN 304 223 Provision 5.2.4-2 (shall): document how public training data was obtained, where it came from, and how it is used. Provision 5.2.1-4.1 (shall): apply checks and sanitisation to data and inputs. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "treat-environments-as-potentially-compromised": {
        "risks": [
            "ENISA recommends that organizations treat every environment as potentially already compromised, extend endpoint protection across all environments, and secure agentic endpoints and enterprise browsers, which it calls critical new attack surfaces as AI agents operate autonomously on endpoints and within browsers (ENISA, ENISA's view on Cybersecurity in the Frontier AI Era, July 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-207 (August 2020) says zero trust assumes there is no implicit trust granted to assets or accounts based on network location and is designed to limit internal lateral movement. NIST SP 800-207 is guidance, not a legal duty. ENISA's statement is a recommendation, not a regulation.",
        ],
    },

    "treat-tool-descriptions-and-content-as-untrusted": {
        "risks": [
            "Tool descriptions and schemas are attack surfaces. CoSAI MCP v2.0 lists tool poisoning (malicious changes to tool metadata injected through tools/list) and quotes the MCP specification that descriptions of tool behavior should be considered untrusted unless obtained from a trusted server. It also says tool descriptions, parameter schemas, and return values are attack surfaces, not ordinary metadata (CoSAI MCP Security v2.0, 12 August 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: ETSI EN 304 223 Provision 5.1.2-4: if a Developer or System Operator uses an external component, they shall conduct an AI security risk assessment and due diligence process that assesses AI-specific risks. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
            "NIST SP 800-53r5 SI-10 Information Input Validation (September 2020): check the validity of defined information inputs to the system. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },

    "unacceptable-risk-stops-the-system": {
        "risks": [
            "The AI RMF says that where an AI system presents unacceptable negative risk levels, such as imminent significant negative impacts, severe harms actually occurring, or catastrophic risks, development and deployment should cease in a safe manner until risks can be sufficiently managed (NIST AI RMF 1.0, January 2023).",
        ],
        "obligations": [
            "NIST AI RMF 1.0, section 1.2.3 Risk Prioritization (January 2023): development and deployment should cease in a safe manner until the risks can be sufficiently managed. The RMF is voluntary, and its words are 'should'. The principle's 'regardless of business pressure' is not in the RMF text.",
        ],
    },

    "untrusted-content-segregated-and-labeled": {
        "risks": [
            "OWASP says to pass external content through a structurally separate, provenance-labeled channel, and also says this is a partial control that adaptive attackers bypass, and that context-window pooling gives the model no enforced trust boundary between system prompt, user input, retrieved documents, and tool outputs (OWASP Top 10 for LLM Applications 2026, 4 August 2026, LLM01).",
        ],
        "obligations": [
            "Closest clause, indirect: NIST SP 800-53r5 SI-10 Information Input Validation (September 2020): check the validity of organization-defined information inputs. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations. The control checks input validity. It does not require segregation or labeling of untrusted content.",
        ],
    },

    "use-ai-to-build-deterministic-tools": {
        "origin": "unprompted-i-2026",
        "risks": [
            "McCarthy says to use AI to generate a deterministic script that encodes patterns and signatures for scalability and consistency instead of asking AI to analyze 30 gigabytes iteratively, and not to rip and replace deterministic methods. His analysis found 13,000 unique machines, not 30, with 77 percent CI/CD runners, and he injects skepticism and human review (McCarthy, [un]prompted I, March 2026).",
        ],
        "obligations": [
            "SRF position. No regulation or standard clause requires deterministic tooling for AI-assisted analysis. The principle matches the CoSAI and FMF point that deterministic controls outside the model remain valuable, which is a design choice, not a rule.",
        ],
    },

    "use-latest-model-as-defense-layer": {
        "origin": "unprompted-i-2026",
        "risks": [
            "Older models resist prompt injection less well. The speaker names always using the latest model as the third layer of defense, citing the first system card to measure prompt injection success for browser use, and says the jump from Opus 4.5 or GPT 5.1 to Opus 4.6 and 5.2 was a significant improvement; the speaker also says defense in depth is non-negotiable ([un]prompted I, Polley, March 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: ETSI EN 304 223 Provision 5.4.1-1: Developers shall provide security updates and patches where possible and notify System Operators, and System Operators shall deliver them to End-users. Provision 5.4.1-2 (should): treat major AI system updates as a new model version that needs new security testing and evaluation. Scope: ETSI EN 304 223 is a European Standard for AI models and systems. Provisions marked shall are requirements of the standard; provisions marked should are recommendations. It binds an organization only where the organization or a law adopts it.",
        ],
    },

    "valid-reliable-is-base-condition": {
        "risks": [
            "The AI RMF says Valid and Reliable is a necessary condition of trustworthiness and is shown as the base for the other trustworthiness characteristics, with Accountable and Transparent relating to all of them (NIST AI RMF 1.0, January 2023, Fig. 4). A system that is not valid and reliable cannot be made trustworthy by adding controls for other characteristics.",
        ],
        "obligations": [
            "NIST AI RMF 1.0 Fig. 4 and section 3.1 (January 2023): Valid and Reliable is a necessary condition of trustworthiness. This is a framework statement; it does not create a legal duty.",
        ],
    },

    "validate-at-every-trust-boundary": {
        "risks": [
            "Validation only at the outer edge leaves inner hand-offs open to injected data. CoSAI MCP v2.0 says all inputs should be strictly validated using allowlists at every trust boundary, with canonicalized file paths, parameterized queries, and context-aware output encoding (CoSAI MCP Security v2.0, 12 August 2026, data sanitization section).",
        ],
        "obligations": [
            "NIST SP 800-53r5 SI-10 Information Input Validation (September 2020): check the validity of defined information inputs to the system, including syntax and semantics such as character set, length, numerical range, and acceptable values. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },

    "variant-analysis-in-remediation": {
        "origin": "unprompted-ii-2026",
        "risks": [
            "Nejad says AI-produced patches were very sloppy and produced variants, so variant analysis became a specific step in the patching pipeline, run after the fix instead of in scanning, and a later variant search found related bugs, sometimes in the same spot and sometimes next to it. He showed a case where the initial fix worked but the variant still exfiltrated a synthetic host token (Nejad, [un]prompted II, 27 October 2026).",
        ],
        "obligations": [
            "SRF position. No regulation or standard clause requires variant analysis. NIST SP 800-53r5 IR-4(c) (lessons learned into procedures) is the nearest general clause and does not mention variants. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
        ],
    },

    "verify-the-verifier": {
        "origin": "unprompted-ii-2026",
        "risks": [
            "Brossard and Aumasson say Lean-style verifiers give a guarantee only if the verifier is correct, that verifiers have bugs, and that a posted result verified as correct was later found to exploit a soundness bug that allowed proving something wrong. They advise not to trust the verifier blindly (Brossard and Aumasson, [un]prompted II, 29 October 2026).",
        ],
        "obligations": [
            "SRF position. No regulation or standard clause treats verifier or scanner soundness as a security matter.",
        ],
    },

    "who-asked-until-when-how-far": {
        "note": "Editorial position of this document, Bill Stout, not a claim cited from the source corpus. The src marker editorial-position names that editorial position. It is not a source-table code.",
        "risks": [
            "No one can tell which later actions went past the first limit",
            "After an outage, no one knows which pending actions were still approved",
            "An investigator can't compare the chain to what the person actually approved",
            "Each agent sees only the one before it, so it inherits that agent's full access instead of the person's narrower intent",
            "A request can keep acting at a partner company after the person who approved it cancels it or leaves",
            "A request queued, retried, scheduled, or saved in agent memory can run weeks or months later. If it carries no expiry, nothing stops it, and no one can trace it to the person who asked",
            "Each company keeps part of the log, and nothing ties the parts together",
        ],
        "obligations": [
            "Each agent action records who first made the request, when that person's approval runs out, and how much the agent may do on its own, and passes those three facts to the next agent",
            "Each record links back to the approval that granted it",
            "An agent in any organization may tighten these limits. It may not loosen or drop them",
            "If an action arrives without these three facts, the agent refuses it",
        ],
    },

    "zero-state-initialization": {
        "risks": [
            "Agentic context windows are susceptible to poisoning, for example through malicious logs, so a persistent environment lets one injection become a lasting foothold. CoSAI names zero-state initialization, starting every autonomous loop from a pristine, cryptographically verified image, as an invariant (CoSAI Future of Agentic Security, 16 March 2026).",
        ],
        "obligations": [
            "NIST SP 800-53r5 SI-14 Non-Persistence (September 2020): non-persistent components are initiated in a known state and terminated upon end of session or periodically. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations.",
            "NIST SP 800-53r5 SI-14(1) Refresh from Trusted Sources (September 2020): obtain software and data used in refreshes from organization-defined trusted sources.",
            "NIST SP 800-171r3 03.04.01 Baseline Configuration (May 2024): develop and maintain under configuration control a current baseline configuration of the system. Scope: NIST SP 800-171r3 applies to nonfederal systems that handle Controlled Unclassified Information.",
        ],
    },

    "zero-trust-does-not-cover-misaligned-permitted-actions": {
        "risks": [
            "Zero Trust applied to AI systems does not protect against misaligned reasoning: an agent invoked by a user who can both read sensitive data and send email to any address can send the data externally, because the user had access to take that action (CoSAI Zero Trust for AI Systems, September 2026).",
        ],
        "obligations": [
            "SRF position, theoretical: Zero Trust access control does not stop an agent from taking an unintended action that the user is permitted to take, so the SRF treats fine-grained policy and contingent authorization, such as human approval before sensitive data leaves the organization, as separate controls. The source is CoSAI Zero Trust for AI Systems (September 2026), a position paper, not a clause.",
        ],
    },
    "agents-amplify-not-new-vuln-class": {
        "risks": [
            "Agents mostly amplify existing large language model (LLM) vulnerabilities by giving a model that cannot reliably tell instructions apart from surrounding untrusted content the ability to act on the world, rather than introducing an entirely new class of vulnerability (synthesis, agentic-ai-security/agentic-security.md, section 7, citing the Open Worldwide Application Security Project (OWASP) Top 10 for Agentic Applications 2026, December 9, 2025). Site interpretation: a risk review that treats agents as a wholly new vulnerability class, or that checks only one OWASP list, can miss risks carried over from LLM applications. The OWASP generative artificial intelligence (GenAI) LLM Top 10 2026 organizes the same idea across two lists: model-as-component risks stay on the LLM Top 10, and model-as-actor risks pair with the Agentic Top 10 (August 3, 2026).",
        ],
        "obligations": [
            "Closest clause, indirect: National Institute of Standards and Technology (NIST) Special Publication (SP) 800-53 Revision 5 RA-3 Risk Assessment (September 2020): conduct a risk assessment, including identifying threats to and vulnerabilities in the system, and update the risk assessment when there are significant changes to the system, its environment of operation, or other conditions that may impact the security or privacy state of the system. Site interpretation: adding agentic capability is such a change, so the updated assessment covers both the LLM-level vulnerabilities the agent amplifies and the risks that arise when the model acts. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations. The clause does not mention agents or either OWASP list.",
        ],
    },

    "guidance-is-explicitly-point-in-time": {
        "risks": [
            "Artificial intelligence (AI) security guidance ages quickly, so guidance written as a stable, long-lived standard can stay in use after the conditions it describes have changed. The SANS Institute lists \"The AI security landscape changes constantly; guidance is point-in-time\" among the axioms of Critical AI Security Guidelines v1.0 (March 31, 2025, monitor extract WP-0038), and the synthesis describes this as a candid acknowledgment that a guidelines document in this space has a shorter useful shelf life than most security guidance historically has (agentic-ai-security/agentic-security.md, section 19).",
        ],
        "obligations": [
            "Closest guidance, indirect: National Institute of Standards and Technology (NIST) AI Risk Management Framework (AI RMF) 1.0 GOVERN 1.5 (January 2023): ongoing monitoring and periodic review of the risk management process and its outcomes are planned and organizational roles and responsibilities clearly defined, including determining the frequency of periodic review. NIST AI RMF 1.0 is voluntary guidance, not a legal duty. The subcategory requires periodic review of the organization's risk management process. It does not say that published AI security guidance is point-in-time.",
            "Closest clause, indirect: NIST Special Publication (SP) 800-53 Revision 5 RA-3 Risk Assessment (September 2020): review risk assessment results, and update the risk assessment on an organization-defined schedule or when there are significant changes to the system, its environment of operation, or other conditions that may impact the security or privacy state of the system. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations. The clause covers risk assessments. It does not cover published guidance documents.",
        ],
    },

    "three-track-governance-model": {
        "risks": [
            "When protecting artificial intelligence (AI), utilizing AI, and governing AI are run as one undifferentiated effort, weak governance can go unnoticed. The SANS Institute organizes its guidance around a three-track accountability model, protect AI, utilize AI, and govern AI, run as distinct but coordinated tracks rather than folded into a single undifferentiated AI security effort (Own AI Securely: The SANS Secure AI Blueprint, 2025, as described in the synthesis, agentic-ai-security/agentic-security.md, section 19). The SANS AI Security Maturity Model states that governance acts as a ceiling, that overall maturity cannot exceed the Govern score, and that self-reported capabilities without documentary evidence are capped at Stage 2 (SANS AI Security Maturity Model eBook, May 11, 2026, monitor extract WP-0047).",
        ],
        "obligations": [
            "National Institute of Standards and Technology (NIST) AI Risk Management Framework (AI RMF) 1.0 GOVERN 2.1 (January 2023): roles and responsibilities and lines of communication related to mapping, measuring, and managing AI risks are documented and are clear to individuals and teams throughout the organization. NIST AI RMF 1.0 is voluntary guidance, not a legal duty. The subcategory asks for documented roles and responsibilities. It does not name the three SANS tracks or a maturity ceiling.",
            "Closest guidance, indirect: NIST AI RMF 1.0 GOVERN 1.4 (January 2023): the risk management process and its outcomes are established through transparent policies, procedures, and other controls based on organizational risk priorities. NIST AI RMF 1.0 GOVERN 4.2 (January 2023): organizational teams document the risks and potential impacts of the AI technology they design, develop, deploy, evaluate, and use. Site interpretation: documented policies and documented risks are the kind of documentary evidence a governance stage claim rests on. Neither subcategory sets a maturity ceiling or caps self-reported capability.",
        ],
    },

    "simpler-architecture-easier-to-operate-correctly": {
        "risks": [
            "A more complex architecture is harder for the people who run it to understand and operate correctly, which the synthesis treats as one reason a simpler system is easier to secure. The synthesis draws this from the SANS Institute Critical AI Security Guidelines v1.0 axiom \"Complexity is the enemy of security\" and states that the guidelines frame simplicity as an architectural virtue rather than a direct statement about control adoption or operator burnout (agentic-ai-security/agentic-security.md, section 22, Human Factors and the Limits of Technical Controls; SANS, March 31, 2025). The same section records that classic security engineering warns that a control too painful for a real operator to live with gets bypassed, and that almost none of the corpus engages with that warning directly.",
        ],
        "obligations": [
            "Closest clause, indirect: National Institute of Standards and Technology (NIST) Special Publication (SP) 800-53 Revision 5 SA-8(7) Reduced Complexity (September 2020): implement the security design principle of reduced complexity in organization-defined systems or system components. The discussion says a small and simple design is more understandable, more analyzable, and less prone to error. Scope: NIST SP 800-53r5 is a control catalog for federal systems and for organizations that adopt it. It is not a legal duty on other organizations. The discussion addresses analysis of the design. It does not report a study of control adoption or bypass by operators.",
            "Closest principle, indirect: National Institute of Standards and Technology (NIST) Special Publication (SP) 800-27 Revision A, Engineering Principles for Information Technology Security (June 2004), principle \"Strive for operational ease of use,\" as recorded in security_principles_reference.oscal.json (nist-p15). The repository records SP 800-27 Revision A as withdrawn and superseded by NIST SP 800-160 (2016). It is a design principle, not a requirement. It supports ease of operation as a design goal. It does not state that a simpler architecture is easier to operate correctly.",
        ],
    },
}


# Each section's Gap note resolved to the classic-catalog id(s) it points at.
# kind: gap                  the classic catalog asks something the corpus does not answer
#       editorial            the document takes an explicit position rather than reporting a dispute
#       unaddressed-in-corpus the document flags an absence spanning all 70 sources
GAP_INDEX = {
    "agent-identity": (["ms-immutable-5"], "gap"),
    "zero-standing-privilege": (["sch-2"], "gap"),
    "delegation-chains": (["nist-p31"], "gap"),
    "ephemeral-execution": (["nist-p20"], "gap"),
    "human-oversight": (["nist-p7"], "gap"),
    "observability": (["nist-p4"], "gap"),
    "untrusted-input": (["cis-design-2"], "gap"),
    "mcp-security": (["encryption-is-not-sufficient"], "gap"),
    "supply-chain": (["ms-immutable-3"], "gap"),
    "shared-responsibility": (["nist-p1"], "gap"),
    "emerging-risk-models": (["corollary-2"], "gap"),
    "architectural-risk": (["sch-5"], "editorial"),
    "supply-chain-provenance": (["cis-design-3"], "gap"),
    "adversarial-ml": (["cis18-12"], "gap"),
    "risk-governance": (["cis-design-1"], "gap"),
    "data-security": (["ms-immutable-9"], "gap"),
    "incident-response": (["ms-risk-8"], "gap"),
    "red-teaming": (["cis-design-4"], "editorial"),
    "llm-appsec": (["cis18-9"], "gap"),
    "enterprise-readiness": (["ms-risk-1"], "gap"),
    "decommissioning-availability": (["cis18-11", "nist-p23"], "unaddressed-in-corpus"),
    "human-factors": (["psychological-acceptability"], "gap"),
    "post-quantum-cryptography": (["encryption-is-not-sufficient"], "gap"),
}

SECTION_RE = re.compile(r"^## (\d+)\. (.+?) \{#([a-z0-9-]+)\}\s*$")
CROSSWALK_RE = re.compile(r"^\*\*OpenCRE crosswalk:\*\* (.+?)\.?\s*$")
GAP_RE = re.compile(r"^\*\*(Gap[^:]*):\*\*\s*(.*?)\s*$")
# Citation slot for a statement this document asserts on its own.
# Not a row in the source table and not a paper code.
EDITORIAL_POSITION = "editorial-position"
EDITORIAL_CITE = "editorial position"
MD_SOURCE_LINK = re.compile(r"\[([A-Z][A-Z0-9-]+)\]\([^|\)]+\)")
ANCHOR_IN_ROW = re.compile(r'<a id="src-([A-Z][A-Z0-9-]+)"></a>')


def denude_md_source_links(
    text: str,
    title_to_code: dict[str, str] | None = None,
    unique_url_to_code: dict[str, str] | None = None,
) -> str:
    """Strip synthesis markdown links to source codes before statements are stored."""

    def repl(m: re.Match[str]) -> str:
        label, url = m.group(1), m.group(2)
        if label and re.fullmatch(r"[A-Z][A-Z0-9-]+", label):
            return label
        if title_to_code and label in title_to_code:
            return title_to_code[label]
        if unique_url_to_code and url in unique_url_to_code:
            return unique_url_to_code[url]
        return m.group(0)

    return re.sub(r"\[([^\]]+)\]\(([^\)]+)\)", repl, text)
# A source row is Code, Title, Organization, Date, Link.
# Conference talk rows may add a Claims cell after the link. That cell repeats
# principle statements that cite the talk. It is not parsed into the catalog,
# so the statements stay the only copy. A talk with no citing statement shows
# MISSING_TALK_CLAIM in the cell. The trailing .* lets that cell hold pipes.
SRC_ROW_RE = re.compile(
    r'^\| (?:<a id="src-([A-Z][A-Z0-9-]+)"></a>)?'
    r'(?:\[([A-Z][A-Z0-9-]+)\]\([^|\)]+\)|([A-Z][A-Z0-9-]+)) \| '
    r"(.+?) \| (.+?) \| (.+?) \| (\S+) \|.*$",
    re.M,
)

# Claims column text when no principle cites the talk. Do not invent a claim.
MISSING_TALK_CLAIM = "Not yet recorded"


def claims_cited_by(principles, code):
    """Return claim statements that cite code, in catalog order.

    Each statement is the principle text with whitespace collapsed to single
    spaces. The list is empty when the catalog has no claim for that code.
    """
    out = []
    for principle in principles:
        src = principle.get("src") or []
        if code not in src:
            continue
        statement = principle.get("statement") or ""
        collapsed = " ".join(str(statement).split())
        if collapsed:
            out.append(collapsed)
    return out


def talk_claims_cell(principles, code):
    """Plain Claims cell. MISSING_TALK_CLAIM when none are recorded.

    Several claims stay in one markdown table row, separated by <br>.
    """
    claims = claims_cited_by(principles, code)
    if not claims:
        return MISSING_TALK_CLAIM
    return "<br>".join(claims)


def load_source_wp_map():
    """Attach monitor WP- IDs to each site source code.

    build/source-wp-ids.json is the reviewed map. A source may set
    inventory_status to pending_add when the paper is not yet in the
    monitor; those entries keep wp_id null and carry inventory_note.
    monitor_issue, when present, is the GitHub issue number in the
    monitor repository. This step copies it and does not invent one.
    """
    path = os.path.join(ROOT, SOURCE_WP_MAP)
    if not os.path.exists(path):
        fail(f"missing {SOURCE_WP_MAP}; run the source-wp map step first")
    with open(path, encoding="utf-8") as fh:
        data = json.load(fh)
    return data.get("sources", {})


def clean_note_lines(lines):
    """Join gap-note lines. Drop leading and trailing blank lines only."""
    if not lines:
        return ""
    while lines and not lines[-1].strip():
        lines.pop()
    while lines and not lines[0].strip():
        lines.pop(0)
    return "\n".join(lines).strip()


def parse_source_row(line: str):
    if not line.startswith("| ") or line.startswith("|---"):
        return None
    anchor = ANCHOR_IN_ROW.search(line)
    if anchor:
        parts = [p.strip() for p in line.strip().strip("|").split("|")]
        if len(parts) < 5:
            return None
        code = anchor.group(1)
        title_cell = parts[1]
        title_m = re.match(r"\[(.+?)\]\(", title_cell)
        title = title_m.group(1) if title_m else title_cell
        return (
            code,
            title.strip(),
            parts[2].strip(),
            parts[3].strip(),
            parts[4].strip(),
        )
    matched = SRC_ROW_RE.match(line)
    if not matched:
        return None
    code = matched.group(1) or matched.group(2) or matched.group(3)
    return (
        code,
        matched.group(4).strip(),
        matched.group(5).strip(),
        matched.group(6).strip(),
        matched.group(7).strip(),
    )


def parse_synthesis():
    with open(os.path.join(ROOT, SYNTH_SRC), encoding="utf-8") as fh:
        md = fh.read()

    wp_map = load_source_wp_map()
    sources = {}
    for line in md.split("\n"):
        row = parse_source_row(line)
        if not row:
            continue
        code, title, org, date, link = row
        meta = wp_map.get(code)
        if not meta:
            fail(f"source {code!r} has no entry in {SOURCE_WP_MAP}")
        catalog_title = meta.get("title") or meta.get("monitor_title") or title
        entry = {
            "title": catalog_title.strip(),
            "org": org.strip(),
            "date": date.strip(),
            "url": link.strip(),
        }
        entry["wp_id"] = meta.get("wp_id")
        if meta.get("monitor_issue") is not None:
            entry["monitor_issue"] = meta["monitor_issue"]
        status = meta.get("inventory_status", "matched" if meta.get("wp_id") else "pending_add")
        entry["inventory_status"] = status
        if meta.get("inventory_note"):
            entry["inventory_note"] = meta["inventory_note"]
        if meta.get("version_note"):
            entry["version_note"] = meta["version_note"]
        # Descriptive extras the source table has no column for (conference
        # talks carry type and speaker this way).
        for extra_field in ("type", "speaker", "unverified"):
            if meta.get(extra_field) is not None:
                entry[extra_field] = meta[extra_field]
        sources[code] = entry

    missing = set(wp_map) - set(sources)
    if missing:
        fail(f"{SOURCE_WP_MAP} has unused codes not in the synthesis: "
             f"{sorted(missing)}")

    title_to_code = {entry["title"]: key for key, entry in sources.items()}
    url_counts: dict[str, int] = {}
    for entry in sources.values():
        url_counts[entry["url"]] = url_counts.get(entry["url"], 0) + 1
    unique_url_to_code = {
        entry["url"]: key
        for key, entry in sources.items()
        if url_counts[entry["url"]] == 1
    }

    sections = {}
    order = []
    cur = None
    mode = None
    bullet_buf = []
    gap_lines = None
    editorial_lines = None

    def flush_bullet():
        nonlocal bullet_buf, mode
        if bullet_buf and cur:
            joined = "\n".join(bullet_buf).strip()
            sections[cur]["bullets"].append(
                denude_md_source_links(joined, title_to_code, unique_url_to_code)
            )
        bullet_buf = []
        if mode == "bullet":
            mode = None

    def finalize_texts():
        if not cur:
            return
        if gap_lines is None:
            sections[cur]["gap"] = None
        else:
            sections[cur]["gap"] = denude_md_source_links(
                clean_note_lines(gap_lines),
                title_to_code,
                unique_url_to_code,
            )
        if editorial_lines is not None:
            sections[cur]["editorial_position"] = denude_md_source_links(
                clean_note_lines(editorial_lines),
                title_to_code,
                unique_url_to_code,
            )

    for line in md.split("\n"):
        m = SECTION_RE.match(line)
        if m:
            flush_bullet()
            finalize_texts()
            cur = m.group(3)
            order.append(cur)
            sections[cur] = {"n": int(m.group(1)), "title": m.group(2),
                             "bullets": [], "opencre_crosswalk": [], "gap": None}
            mode = None
            gap_lines = None
            editorial_lines = None
            continue
        if not cur:
            continue
        m = GAP_RE.match(line)
        if m:
            flush_bullet()
            label = m.group(1)
            text = m.group(2).strip()
            if "editorial" in label.lower():
                if editorial_lines is not None:
                    fail(f"section {cur!r} has two editorial Gap notes")
                if gap_lines is None:
                    # Sections 12 and 18: the editorial heading is the Gap note.
                    gap_lines = [text] if text else []
                    mode = "gap"
                else:
                    # An added editorial position beside the section's Gap note.
                    editorial_lines = [text] if text else []
                    mode = "editorial"
            else:
                if gap_lines is not None:
                    fail(f"section {cur!r} has two Gap notes")
                gap_lines = [text] if text else []
                mode = "gap"
            continue
        m = CROSSWALK_RE.match(line)
        if m:
            flush_bullet()
            mode = None
            sections[cur]["opencre_crosswalk"] = [
                s.strip() for s in m.group(1).split(",") if s.strip()]
            continue
        if mode == "gap":
            gap_lines.append(line.rstrip())
            continue
        if mode == "editorial":
            editorial_lines.append(line.rstrip())
            continue
        if line.startswith("- "):
            flush_bullet()
            bullet_buf = [line[2:].rstrip()]
            mode = "bullet"
            continue
        if mode == "bullet" and (line.startswith(" ") or line.startswith("\t")):
            if line.strip():
                bullet_buf.append(line.strip())
            continue
        if mode == "bullet":
            flush_bullet()
    flush_bullet()
    finalize_texts()
    return sources, sections, order


def split_citation(bullet, sources):
    """Split a bullet into (statement, [source codes]).

    Citations are a trailing parenthesized group naming source codes. Some
    carry prose alongside the code ('cross-referenced with OWASP-STATE'), so
    match known codes inside the group rather than assuming a bare list.
    Title markdown links in the group resolve by matching the link URL.
    """
    m = re.search(r"\(([^()]*)\)\s*$", bullet)
    if not m:
        return bullet.strip(), []
    inner = m.group(1).strip()
    if inner.lower() == EDITORIAL_CITE:
        return bullet[:m.start()].strip().rstrip(",;"), [EDITORIAL_POSITION]
    codes = [c for c in re.findall(r"[A-Z][A-Z0-9-]+", inner) if c in sources]
    if not codes:
        title_to_code = {meta["title"]: key for key, meta in sources.items()}
        url_counts: dict[str, int] = {}
        for meta in sources.values():
            url_counts[meta["url"]] = url_counts.get(meta["url"], 0) + 1
        for link in re.finditer(r"\[([^\]]+)\]\(([^\)]+)\)", inner):
            label, url = link.group(1), link.group(2)
            if label in title_to_code:
                codes.append(title_to_code[label])
            elif url_counts.get(url, 0) == 1:
                for key, meta in sources.items():
                    if meta["url"] == url:
                        codes.append(key)
                        break
    if not codes:
        return bullet.strip(), []
    return bullet[:m.start()].strip().rstrip(",;"), codes


def build_agentic():
    sources, sections, order = parse_synthesis()

    if set(CURATION) != set(sections):
        fail("CURATION sections do not match the synthesis: "
             f"only in curation {sorted(set(CURATION) - set(sections))}, "
             f"only in document {sorted(set(sections) - set(CURATION))}")
    if set(GAP_INDEX) != set(sections):
        fail("GAP_INDEX sections do not match the synthesis")

    principles = {}
    excluded = []
    raw_bullets = 0
    merged = 0

    for anchor in order:
        sec = sections[anchor]
        rules = CURATION[anchor]
        if len(rules) != len(sec["bullets"]):
            fail(f"section {anchor!r} has {len(sec['bullets'])} bullets but "
                 f"{len(rules)} curation entries; the synthesis changed, so "
                 "update CURATION to match")
        for rule, bullet in zip(rules, sec["bullets"]):
            raw_bullets += 1
            statement, codes = split_citation(bullet, sources)
            unknown = [c for c in codes
                       if c not in sources and c != EDITORIAL_POSITION]
            if unknown:
                fail(f"bullet in {anchor!r} cites unknown source code {unknown}")
            key, value = rule
            if key == "x":
                excluded.append({"section": anchor, "reason": value,
                                 "text": statement})
                continue
            if key == "=":
                merged += 1
                target = principles.get(value)
                if target is None:
                    fail(f"section {anchor!r} merges a bullet into {value!r}, "
                         "which is not defined earlier in document order")
                for c in codes:
                    if c not in target["src"]:
                        target["src"].append(c)
                continue
            pid, category = key, value
            if pid in principles:
                fail(f"duplicate principle id {pid!r}")
            principles[pid] = {"id": pid, "section": anchor,
                               "category": category, "statement": statement,
                               "src": list(codes)}

    for pid, extra in PRINCIPLE_EXTRA.items():
        if pid not in principles:
            fail(f"PRINCIPLE_EXTRA names unknown principle id {pid!r}")
        principles[pid].update(extra)

    ordered = sorted(principles.values(),
                     key=lambda p: (sections[p["section"]]["n"], p["id"]))

    sections_out = {a: {"n": sections[a]["n"], "title": sections[a]["title"],
                        "opencre_crosswalk": sections[a]["opencre_crosswalk"]}
                    for a in order}

    gap_out = {}
    for anchor in order:
        ids, kind = GAP_INDEX[anchor]
        note = sections[anchor]["gap"]
        if not note:
            fail(f"section {anchor!r} has no Gap note in the synthesis")
        entry = {"classic_ids": ids, "kind": kind, "note": note}
        editorial = sections[anchor].get("editorial_position")
        if editorial:
            # Same marking as a section whose only Gap note is editorial:
            # kind editorial, beside the classic Gap note this section already had.
            entry["editorial_position"] = {"kind": "editorial", "note": editorial}
        gap_out[anchor] = entry

    return sources, sections_out, gap_out, ordered, excluded, raw_bullets, merged


# ─────────────────────────────────────────────────────────────────────────────
# Candidate queue integrity
# ─────────────────────────────────────────────────────────────────────────────

CANDIDATES = "data/principle-candidates.json"

VALID_STATUS = {"proposed", "triaged", "accepted", "extended", "rejected", "deferred"}
VALID_RELATION = {"covers", "partial", "adjacent"}


def check_candidates(classic_ids, agentic_ids):
    """Validate the hand-maintained candidate queue against the built catalogs.

    The queue is not generated, so nothing keeps it honest automatically. Two
    things rot silently without this check: a closest_existing id pointing at a
    principle that has since been renamed or merged away, and a candidate marked
    accepted whose statement was never actually written into a source. Both
    would leave the queue quietly wrong while every other check still passes.
    """
    path = os.path.join(ROOT, CANDIDATES)
    if not os.path.exists(path):
        return {"candidates": 0, "note": "no candidate queue present"}

    with open(path, encoding="utf-8") as fh:
        data = json.load(fh)

    cands = data.get("candidates", [])
    if data.get("count") != len(cands):
        fail(f"{CANDIDATES}: count is {data.get('count')} but there are "
             f"{len(cands)} candidates")

    seen = set()
    by_status = {}
    for c in cands:
        cid = c.get("id")
        if not cid:
            fail(f"{CANDIDATES}: a candidate has no id")
        if cid in seen:
            fail(f"{CANDIDATES}: duplicate candidate id {cid!r}")
        seen.add(cid)

        status = c.get("status")
        if status not in VALID_STATUS:
            fail(f"{CANDIDATES}: {cid} has status {status!r}; expected one of "
                 f"{sorted(VALID_STATUS)}")
        by_status[status] = by_status.get(status, 0) + 1

        for ref in c.get("closest_existing", []):
            rid, cat = ref.get("id"), ref.get("catalog")
            rel = ref.get("relation")
            if rel not in VALID_RELATION:
                fail(f"{CANDIDATES}: {cid} closest_existing {rid!r} has relation "
                     f"{rel!r}; expected one of {sorted(VALID_RELATION)}")
            pool = classic_ids if cat == "classic" else agentic_ids
            if cat not in ("classic", "agentic"):
                fail(f"{CANDIDATES}: {cid} closest_existing {rid!r} names unknown "
                     f"catalog {cat!r}")
            if rid not in pool:
                fail(f"{CANDIDATES}: {cid} closest_existing points at {rid!r}, "
                     f"which is not in the {cat} catalog. The principle was "
                     "probably renamed or merged; update the candidate.")

        # An accepted candidate must say where it landed, and a candidate that
        # has not been accepted must not claim it landed anywhere.
        landed = c.get("incorporated_into")
        if status == "accepted" and landed:
            pass
        elif status == "accepted" and not landed:
            print(f"  PENDING  {cid} is accepted but incorporated_into is null; "
                  "the statement is not in any catalog source yet")
        elif landed:
            fail(f"{CANDIDATES}: {cid} has status {status!r} but claims "
                 f"incorporated_into={landed!r}")

    return {"candidates": len(cands), "by_status": by_status}


# ─────────────────────────────────────────────────────────────────────────────
# Main
# ─────────────────────────────────────────────────────────────────────────────

def main():
    check = "--check" in sys.argv

    frameworks, classic, classic_raw = build_classic()
    (agentic_sources, agentic_sections, gap_index, agentic,
     excluded, raw_bullets, merged) = build_agentic()

    # Every classic id referenced by a gap note must resolve.
    classic_ids = {p["id"] for p in classic}
    dangling = sorted({cid for g in gap_index.values()
                       for cid in g["classic_ids"] if cid not in classic_ids})
    if dangling:
        fail(f"gap_index references unknown classic principle ids: {dangling}")

    agentic_ids = {p["id"] for p in agentic}
    candidates_summary = check_candidates(classic_ids, agentic_ids)

    classic_out = {
        "$schema_version": "1.0",
        "description": (
            "Classic security engineering principles, axioms, and invariables, "
            "normalized from an OSCAL catalog into a flat checklist. Covers "
            "Saltzer and Schroeder, NIST SP 800-27, ISO 27001, CIS Controls "
            "v8/v8.1, Microsoft's two law sets, and cloud architecture "
            "corollaries. Companion catalog: ai-agentic-principles.json."),
        "updated": UPDATED,
        "generated_from": OSCAL_SRC,
        "method": (
            "Flattened from nested OSCAL catalog/group/control structure to a "
            "flat principle list with a framework lookup table. Entries that "
            "different frameworks state as literal restatements of one "
            "principle were merged into a single entry citing every source. "
            "Entries that are thematically related but analytically distinct "
            "stay separate and cross-reference through `related`, since "
            "collapsing them would cost checklist resolution. Every original "
            "control id remains traceable through `src`. CRE-ID mapping to "
            "OpenCRE is not done; category tags are a starting filter, not "
            "final mappings."),
        "source_control_count": classic_raw,
        "count": len(classic),
        "frameworks": frameworks,
        "principles": classic,
    }

    agentic_out = {
        "$schema_version": "1.0",
        "description": (
            "Contemporary AI and agentic security principles, normalized from "
            "a 70-source synthesis (BIML, CIS, CSA, CoSAI, NIST, OWASP, SANS, "
            "ETSI, ENISA, FMF, OpenSSF, AI Verify, 2019 to 2026) organized into 23 topic sections. These are current "
            "industry positions, not settled axioms; weigh disagreement with "
            "an entry here less heavily than disagreement with the classic "
            "catalog. Six entries from the first [un]prompted conference "
            "(March 2026) carry origin \"unprompted-i-2026\", and nine "
            "entries from [un]prompted II (October 2026) carry origin "
            "\"unprompted-ii-2026\"; both sit outside the 52-source paper "
            "corpus. One entry uses src editorial-position. That entry is "
            "this document's own editorial position, not a claim from a "
            "source paper. "
            "Companion catalog: security-principles.json."),
        "updated": AGENTIC_UPDATED,
        "generated_from": SYNTH_SRC,
        "source_document": f"{SITE}/agentic-ai-security/",
        "method": (
            "Bulleted claims transcribed per section with their original "
            "citations. Bullets the synthesis itself calls restatements of an "
            "earlier claim were merged, contributing only their sources. "
            "Sentences describing an absence of coverage in the corpus, rather "
            "than a claim any source makes, were excluded from the principle "
            "list and are carried in `gap_index` instead, so a statement about "
            "what nobody said is not represented as if somebody said it."),
        "raw_bullet_count": raw_bullets,
        "merged_restatements": merged,
        "excluded_absence_statements": len(excluded),
        "count": len(agentic),
        "gap_index_description": (
            "Each section's own Gap note, resolved to the specific principle "
            "id(s) in security-principles.json that the note points at. "
            "These are coverage notes from the cited sources, not verified "
            "claims that a capability is absent. The monitored corpus is not "
            "yet fully assessed. Do not use these notes alone to identify a "
            "research gap. A note with kind editorial is this document's own "
            "position. Where a section keeps its classic Gap note and also "
            "states that position, the position is editorial_position, with "
            "kind editorial."),
        "sources": agentic_sources,
        "sections": agentic_sections,
        "gap_index": gap_index,
        "excluded_statements": excluded,
        "principles": agentic,
    }

    summary = {
        "classic_source_controls": classic_raw,
        "classic_principles": len(classic),
        "agentic_source_documents": len(agentic_sources),
        "agentic_sections": len(agentic_sections),
        "agentic_raw_bullets": raw_bullets,
        "agentic_principles": len(agentic),
        "agentic_merged": merged,
        "agentic_excluded": len(excluded),
        "gap_index_entries": len(gap_index),
        "candidate_queue": candidates_summary,
    }

    if check:
        print("CHECK OK:", json.dumps(summary))
        return

    written = [
        write_json("data/security-principles.json", classic_out),
        write_json("data/security-principles.slim.json", slim_classic(classic_out)),
        write_json("data/ai-agentic-principles.json", agentic_out),
        write_json("data/ai-agentic-principles.slim.json", slim_agentic(agentic_out)),
    ]
    print(f"Wrote {len(written)} files.")
    print("Summary:", json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
