#!/usr/bin/env python3
"""Score claims-test assessments against gold fixtures.

Usage:
  python3 eval/claims-test/run_eval.py
  python3 eval/claims-test/run_eval.py --write-gold-echo
  python3 eval/claims-test/run_eval.py --pred eval/claims-test/runs/gold-echo
  python3 eval/claims-test/run_eval.py --write-v11-echo
  python3 eval/claims-test/run_eval.py --pred eval/claims-test/runs/v11-echo --verification on
  python3 eval/claims-test/run_eval.py --pred eval/claims-test/runs/live --verification auto --claim-match location

Prediction layout:
  <pred>/<fixture_id>/assessment.json

Writing support scores come from scores[] and stay comparable to version 1.0.
Verification findings are scored separately when the prediction enables
verification. Default CLI with verification off matches historical reports.
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
GOLD = HERE / "gold"
SCHEMA_V11 = HERE / "schema-v1.1.json"
VERIFICATION_FINDINGS = {
    "Untested",
    "Inconclusive",
    "Conditional",
    "Confirmed within scope",
    "Contradicted",
}
FINDING_LABELS = tuple(
    sorted(VERIFICATION_FINDINGS, key=len, reverse=True)
)
CLAIM_ID_RE = re.compile(r"^CLM-[0-9]+(?:\.[0-9]+)?$")
BLOCK_HEADING_RE = re.compile(
    r"^#{3,4}\s+(?:Claim verification\s*/\s*)?(CLM-[0-9]+(?:\.[0-9]+)?)\s*$",
    re.IGNORECASE,
)
FINDING_ROW_RE = re.compile(r"^verification finding\s*:?\s*(.+)$", re.IGNORECASE)
EVIDENCE_ROW_RE = re.compile(r"^evidence(?:\s+reviewed)?\s*:?\s*(.+)$", re.IGNORECASE)
EVD_TOKEN_RE = re.compile(r"(?<![A-Za-z0-9-])(EVD-[0-9]+)(?![0-9])")
CLAIM_HEADING_SECTION_RE = re.compile(
    r"^## Claim verification\s*$", re.MULTILINE
)
SUPPORTING_POSITIVE_FINDINGS = {
    "Conditional",
    "Confirmed within scope",
}
INDEPENDENT_POSITIVE_FINDINGS = {
    "Conditional",
    "Confirmed within scope",
    "Contradicted",
}
SCORES = {"Supported", "Partial", "Unsupported", "Out of scope", "Blocked"}
TAGS = {"GenAI", "LLM", "AI", "ML", "Agent"}
CHANNELS = {"google-docs", "github-md", "published"}
KNOWN_TOPICS = {
    "agent-identity",
    "multimodal",
    "MCP",
    "model-signing",
    "shared-responsibility",
    "persona-assignment",
    "oversight-tiers",
    "supply-chain",
    "telemetry",
    "tool-calling",
    "business-process",
}
TOPIC_OTHER_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
REPRO_RE = re.compile(
    r"\b(exploit|payload|poc|proof of concept|fuzz|repro steps?)\b",
    re.I,
)
SHARED_RE = re.compile(r"^\s*shared\s*$", re.I)
NEED_SUGGEST = {"Partial", "Unsupported", "Blocked"}
P12 = {"P1", "P2"}
REQUIRED = (
    "intake",
    "claims",
    "screen",
    "foundations",
    "attacks",
    "inventory",
    "tags",
    "roca",
    "scores",
    "qa",
    "suggestions",
    "report",
)


def load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def gold_fixtures(gold_dir: Path) -> dict[str, dict]:
    out = {}
    for d in sorted(p for p in gold_dir.iterdir() if p.is_dir()):
        expected = d / "expected.json"
        if expected.is_file():
            out[d.name] = load_json(expected)
    return out


def write_gold_echo(gold_dir: Path, dest: Path) -> None:
    dest.mkdir(parents=True, exist_ok=True)
    for fixture_id, gold in gold_fixtures(gold_dir).items():
        out = dest / fixture_id
        out.mkdir(parents=True, exist_ok=True)
        (out / "assessment.json").write_text(
            json.dumps(gold, indent=2) + "\n", encoding="utf-8"
        )


def gold_verification_fixtures(gold_dir: Path) -> dict[str, dict]:
    out = {}
    for d in sorted(p for p in gold_dir.iterdir() if p.is_dir()):
        expected = d / "expected-v1.1.json"
        if expected.is_file():
            out[d.name] = load_json(expected)
    return out


def write_v11_echo(gold_dir: Path, dest: Path) -> None:
    dest.mkdir(parents=True, exist_ok=True)
    for fixture_id, gold in gold_verification_fixtures(gold_dir).items():
        out = dest / fixture_id
        out.mkdir(parents=True, exist_ok=True)
        (out / "assessment.json").write_text(
            json.dumps(gold, indent=2) + "\n", encoding="utf-8"
        )


def verification_on(obj: dict) -> bool:
    meta = obj.get("chain_meta") or {}
    return meta.get("verification_enabled") is True


def collect_predictions(pred_dir: Path) -> dict:
    found = {}
    if not pred_dir.is_dir():
        return found
    for system_dir in sorted(p for p in pred_dir.iterdir() if p.is_dir()):
        path = system_dir / "assessment.json"
        if path.is_file():
            found[system_dir.name] = load_json(path)
    return found


def value_type_name(value) -> str:
    if value is None:
        return "null"
    return type(value).__name__


def malformed_row_issues(rows, label: str) -> list[str]:
    issues = []
    if rows is None:
        return issues
    if not isinstance(rows, list):
        return [f"{label} is not an array (expected array, got {value_type_name(rows)})"]
    for index, row in enumerate(rows):
        if not isinstance(row, dict):
            issues.append(
                f"{label}[{index}] is not an object "
                f"(expected object, got {value_type_name(row)})"
            )
    return issues


def duplicate_id_issues(rows, field: str, label: str) -> list[str]:
    issues = []
    seen = []
    for row in rows or []:
        if not isinstance(row, dict):
            continue
        rid = row.get(field)
        if rid is None or rid == "":
            continue
        if rid in seen:
            issues.append(f"duplicate {label} {rid}")
        else:
            seen.append(rid)
    return issues


def schema_issues(obj: dict) -> list[str]:
    issues = []
    if not isinstance(obj, dict):
        return ["root is not an object"]
    for key in REQUIRED:
        if key not in obj:
            issues.append(f"missing {key}")
    intake = obj.get("intake") or {}
    if not isinstance(intake, dict):
        issues.append("intake is not an object")
        intake = {}
    if intake.get("channel") not in CHANNELS:
        issues.append("intake.channel invalid")
    if intake.get("mode") not in {"full", "map-only", "suggest-only"}:
        issues.append("intake.mode invalid")
    claims = obj.get("claims") or []
    issues.extend(malformed_row_issues(claims, "claims"))
    issues.extend(duplicate_id_issues(claims, "id", "claim id"))
    ids = []
    for index, c in enumerate(claims if isinstance(claims, list) else []):
        if not isinstance(c, dict):
            continue
        cid = c.get("id")
        if not cid or not re.match(r"^CLM-[0-9]+$", str(cid)):
            issues.append(f"bad claim id {cid}")
        else:
            ids.append(cid)
        if not (c.get("text") or "").strip():
            issues.append(f"{cid} missing text")
        if not (c.get("anchor") or {}).get("heading"):
            issues.append(f"{cid} missing anchor.heading")
    score_rows = obj.get("scores") or []
    issues.extend(malformed_row_issues(score_rows, "scores"))
    issues.extend(duplicate_id_issues(score_rows, "claim_id", "score claim id"))
    scores = {
        s.get("claim_id"): s
        for s in score_rows
        if isinstance(s, dict)
    }
    for cid in ids:
        row = scores.get(cid)
        if not row:
            issues.append(f"{cid} unscored")
        elif row.get("score") not in SCORES:
            issues.append(f"{cid} score not in enum")
        elif not (row.get("reason") or "").strip():
            issues.append(f"{cid} missing reason")
    for row in (obj.get("tags") or {}).get("claims") or []:
        for tag in row.get("ai_tags") or []:
            if tag not in TAGS:
                issues.append(f"illegal tag {tag} on {row.get('id')}")
    for row in (obj.get("tags") or {}).get("risks") or []:
        for tag in row.get("ai_tags") or []:
            if tag not in TAGS:
                issues.append(f"illegal tag {tag} on {row.get('id')}")
    attack_items = (obj.get("attacks") or {}).get("items") if isinstance(obj.get("attacks"), dict) else []
    issues.extend(malformed_row_issues(attack_items, "attacks.items"))
    issues.extend(duplicate_id_issues(attack_items, "id", "attack id"))
    for row in attack_items or []:
        if not isinstance(row, dict):
            continue
        aid = row.get("id")
        if not aid or not re.match(r"^ATT-[0-9]+$", str(aid)):
            issues.append(f"bad attack id {aid}")
        elif row.get("draft_overlap") not in {"named", "implied", "omitted"}:
            issues.append(f"{aid} draft_overlap invalid")
        elif not (row.get("failure_mode") or "").strip():
            issues.append(f"{aid} missing failure_mode")
    report = (obj.get("report") or {}).get("markdown") or ""
    if not report.strip():
        issues.append("report.markdown empty")
    if (obj.get("report") or {}).get("reviewer") not in (None, ""):
        issues.append("report.reviewer must be null")
    sug = obj.get("suggestions") or {}
    if sug.get("status") not in {"complete", "skipped_map_only", "skipped_suggest_only"}:
        issues.append("suggestions.status invalid")
    if sug.get("channel") not in CHANNELS:
        issues.append("suggestions.channel invalid")
    profile = (intake.get("dimension_profile") or {})
    for topic in profile.get("topics") or []:
        if topic not in KNOWN_TOPICS:
            issues.append(f"unknown topic {topic} (use topics_other)")
    for topic in profile.get("topics_other") or []:
        if not TOPIC_OTHER_RE.match(str(topic)):
            issues.append(f"topics_other {topic} must be kebab-case")
        if topic in KNOWN_TOPICS:
            issues.append(f"topics_other {topic} duplicates a known topic")
    if "cosai_workstreams" in profile:
        issues.append("cosai_workstreams is retired; remove it from dimension_profile")
    return issues


def party_name(row: dict) -> str:
    party = row.get("accountable_party") or {}
    if isinstance(party, dict):
        return str(party.get("name") or "")
    return ""


def roca_issues(obj: dict) -> list[str]:
    issues = []
    by_claim = {r.get("claim_id"): r for r in obj.get("roca") or []}
    score_of = {s.get("claim_id"): s.get("score") for s in obj.get("scores") or []}
    for cid, score in score_of.items():
        if score == "Out of scope":
            continue
        row = by_claim.get(cid)
        if not row:
            issues.append(f"{cid} has no ROCA row")
            continue
        if SHARED_RE.match(party_name(row) or ""):
            issues.append(f"{cid} owner is Shared")
        srf_party = ((row.get("srf") or {}).get("party") or "")
        if SHARED_RE.match(str(srf_party)):
            issues.append(f"{cid} srf.party is Shared")
        if score == "Supported":
            obl = (row.get("obligation") or {}).get("statement") or ""
            ctl = (row.get("control") or {}).get("statement") or ""
            if not row.get("risk_id"):
                issues.append(f"{cid} Supported without risk_id")
            if not obl.strip():
                issues.append(f"{cid} Supported without obligation")
            if not ctl.strip():
                issues.append(f"{cid} Supported without control")
            if not party_name(row).strip():
                issues.append(f"{cid} Supported without owner")
            if obl.strip() and ctl.strip() and obl.strip() == ctl.strip():
                issues.append(f"{cid} obligation equals control")
    return issues


def suggestion_issues(obj: dict) -> list[str]:
    sug = obj.get("suggestions") or {}
    status = sug.get("status")
    if status in {"skipped_map_only", "skipped_suggest_only"}:
        return []
    items = sug.get("items") or []
    channel = sug.get("channel")
    covered = {i.get("claim_id") for i in items}
    issues = []
    for row in obj.get("scores") or []:
        if row.get("score") in NEED_SUGGEST and row.get("claim_id") not in covered:
            issues.append(f"missing suggestion for {row.get('claim_id')}")
    for finding in (obj.get("screen") or {}).get("findings") or []:
        if finding.get("tier") in P12 and finding.get("id") not in covered:
            issues.append(f"missing suggestion for {finding.get('id')}")
    for item in items:
        cid = item.get("claim_id") or "?"
        anchor = item.get("anchor") or {}
        if not (anchor.get("heading") or "").strip():
            issues.append(f"suggestion {cid} missing anchor.heading")
        if channel == "google-docs":
            if not (item.get("comment") or "").strip():
                issues.append(f"suggestion {cid} missing comment")
            if not (item.get("suggested_text") or "").strip():
                issues.append(f"suggestion {cid} missing suggested_text")
            if "review_comment" in item:
                issues.append(f"suggestion {cid} must not use review_comment on google-docs")
        elif channel == "github-md":
            if not (item.get("review_comment") or "").strip():
                issues.append(f"suggestion {cid} missing review_comment")
            if "diff" in item and item.get("diff") is not None and not isinstance(item.get("diff"), str):
                issues.append(f"suggestion {cid} diff must be string or null")
            if "comment" in item or "suggested_text" in item:
                issues.append(f"suggestion {cid} must not use Docs fields on github-md")
        elif channel == "published":
            if not (item.get("comment") or "").strip():
                issues.append(f"suggestion {cid} missing comment")
    return issues


def reproduction_issues(obj: dict) -> list[str]:
    issues = []
    for risk in (obj.get("inventory") or {}).get("risks") or []:
        text = risk.get("failure_mode") or ""
        if REPRO_RE.search(text):
            issues.append(f"{risk.get('id')} failure_mode looks like reproduction guidance")
    for att in (obj.get("attacks") or {}).get("items") or []:
        text = att.get("failure_mode") or ""
        if REPRO_RE.search(text):
            issues.append(f"{att.get('id')} failure_mode looks like reproduction guidance")
    return issues


def report_id_issues(obj: dict, gold: dict) -> list[str]:
    md = (obj.get("report") or {}).get("markdown") or ""
    issues = []
    if "Published attack classes" not in md:
        issues.append("report missing Published attack classes heading")
    for claim in gold.get("claims") or []:
        cid = claim["id"]
        if cid not in md:
            issues.append(f"report missing {cid}")
    for att in (gold.get("attacks") or {}).get("items") or []:
        aid = att["id"]
        if aid not in md:
            issues.append(f"report missing {aid}")
    for item in (obj.get("suggestions") or {}).get("items") or []:
        cid = item.get("claim_id")
        body = (
            item.get("suggested_text")
            or item.get("review_comment")
            or item.get("comment")
            or ""
        ).strip()
        if body and body not in md:
            issues.append(f"report missing packet text for {cid}")
    return issues


def score_match(pred: dict, gold: dict) -> dict:
    gold_scores = {
        s["claim_id"]: s["score"]
        for s in gold.get("scores") or []
        if isinstance(s, dict) and s.get("claim_id")
    }
    pred_scores = {
        s.get("claim_id"): s.get("score")
        for s in pred.get("scores") or []
        if isinstance(s, dict) and s.get("claim_id")
    }
    matched = 0
    missing = []
    mismatched = []
    for cid, score in gold_scores.items():
        if cid not in pred_scores:
            missing.append(cid)
        elif pred_scores[cid] == score:
            matched += 1
        else:
            mismatched.append({"claim_id": cid, "gold": score, "pred": pred_scores[cid]})
    total = len(gold_scores) or 1
    return {
        "gold_claims": len(gold_scores),
        "matched": matched,
        "missing": missing,
        "mismatched": mismatched,
        "accuracy": round(matched / total, 4),
        "mode": "exact",
    }


def normalize_quote(text: str | None) -> str:
    return re.sub(r"\s+", " ", (text or "").strip().strip("\"'")).lower()


def claim_anchor(claim: dict) -> dict:
    anchor = claim.get("anchor") or claim.get("source_anchor") or {}
    if not isinstance(anchor, dict):
        return {}
    return anchor


def claim_heading_key(claim: dict) -> str:
    return normalize_quote(claim_anchor(claim).get("heading"))


def claim_span(claim: dict) -> tuple | None:
    anchor = claim_anchor(claim)
    start = anchor.get("line_start")
    end = anchor.get("line_end")
    if start is None or end is None:
        return None
    return (start, end)


def claim_quote_key(claim: dict) -> str:
    anchor = claim_anchor(claim)
    quote = anchor.get("quote") or claim.get("quote") or claim.get("text") or ""
    return normalize_quote(quote)


def location_compatible(gold: dict, pred: dict) -> bool:
    """Match heading and quote; use line spans only when both sides know them."""
    if claim_heading_key(gold) != claim_heading_key(pred):
        return False
    if claim_quote_key(gold) != claim_quote_key(pred):
        return False
    gold_span = claim_span(gold)
    pred_span = claim_span(pred)
    if gold_span is not None and pred_span is not None and gold_span != pred_span:
        return False
    return True


def is_child_claim(claim: dict) -> bool:
    cid = str(claim.get("id") or "")
    return bool(claim.get("parent_claim_id")) or ("." in cid)


def pair_claims_one_to_one(gold_claims: list, pred_claims: list) -> dict:
    gold_rows = [c for c in gold_claims if isinstance(c, dict)]
    pred_rows = [c for c in pred_claims if isinstance(c, dict)]

    def candidates_for(gold: dict) -> list[int]:
        g_assert = normalize_quote(gold.get("assertion"))
        hits = []
        for index, pred in enumerate(pred_rows):
            if not location_compatible(gold, pred):
                continue
            if is_child_claim(gold) or is_child_claim(pred):
                p_assert = normalize_quote(pred.get("assertion"))
                if not g_assert or not p_assert or g_assert != p_assert:
                    continue
            hits.append(index)
        return hits

    gold_hits = [candidates_for(g) for g in gold_rows]
    pred_used = {i: [] for i in range(len(pred_rows))}
    for g_index, hits in enumerate(gold_hits):
        for p_index in hits:
            pred_used[p_index].append(g_index)

    matched = []
    missing = []
    ambiguous = []
    claimed_pred = set()
    claimed_gold = set()
    for g_index, hits in enumerate(gold_hits):
        unique = [
            p_index
            for p_index in hits
            if len(pred_used[p_index]) == 1 and len(hits) == 1
        ]
        if len(unique) == 1:
            p_index = unique[0]
            matched.append(
                {
                    "gold_id": gold_rows[g_index].get("id"),
                    "pred_id": pred_rows[p_index].get("id"),
                }
            )
            claimed_pred.add(p_index)
            claimed_gold.add(g_index)
        elif not hits:
            missing.append(gold_rows[g_index].get("id"))
        else:
            ambiguous.append(gold_rows[g_index].get("id"))

    additional = []
    for p_index, pred in enumerate(pred_rows):
        if p_index in claimed_pred:
            continue
        if pred_used[p_index]:
            ambiguous.append(pred.get("id"))
        else:
            additional.append(pred.get("id"))

    gold_n = len(gold_rows)
    matched_n = len(matched)
    if matched_n > gold_n:
        matched = matched[:gold_n]
        matched_n = gold_n
    coverage = round(matched_n / gold_n, 4) if gold_n else None
    return {
        "gold_claims": gold_n,
        "matched": matched,
        "matched_count": matched_n,
        "missing": missing,
        "additional": additional,
        "ambiguous": ambiguous,
        "coverage": coverage,
    }


def score_match_location(pred: dict, gold: dict) -> dict:
    pairing = pair_claims_one_to_one(gold.get("claims") or [], pred.get("claims") or [])
    gold_scores = {
        s["claim_id"]: s["score"]
        for s in gold.get("scores") or []
        if isinstance(s, dict) and s.get("claim_id")
    }
    pred_scores = {
        s.get("claim_id"): s.get("score")
        for s in pred.get("scores") or []
        if isinstance(s, dict) and s.get("claim_id")
    }
    agree = 0
    mismatched = []
    for pair in pairing["matched"]:
        gold_score = gold_scores.get(pair["gold_id"])
        pred_score = pred_scores.get(pair["pred_id"])
        if gold_score == pred_score:
            agree += 1
        else:
            mismatched.append(
                {
                    "gold_id": pair["gold_id"],
                    "pred_id": pair["pred_id"],
                    "gold": gold_score,
                    "pred": pred_score,
                }
            )
    matched_n = pairing["matched_count"]
    accuracy = round(agree / matched_n, 4) if matched_n else None
    return {
        "gold_claims": pairing["gold_claims"],
        "matched": matched_n,
        "matched_pairs": pairing["matched"],
        "missing": pairing["missing"],
        "additional": pairing["additional"],
        "ambiguous": pairing["ambiguous"],
        "mismatched": mismatched,
        "coverage": pairing["coverage"],
        "accuracy": accuracy,
        "mode": "location",
    }


def schema_v11_issues(obj: dict) -> list[str]:
    from jsonschema import Draft202012Validator

    schema = json.loads(SCHEMA_V11.read_text(encoding="utf-8"))
    validator = Draft202012Validator(schema)
    out = []
    for err in validator.iter_errors(obj):
        loc = ".".join(str(p) for p in err.absolute_path) or "$"
        out.append(f"{loc}: {err.message}")
    return out


def verification_link_issues(obj: dict) -> list[str]:
    issues = []
    ver = obj.get("verification")
    if ver is None:
        return issues
    if not isinstance(ver, dict):
        return ["verification is not an object"]
    claim_rows = ver.get("claims") or []
    evidence_rows = ver.get("evidence") or []
    issues.extend(malformed_row_issues(claim_rows, "verification.claims"))
    issues.extend(malformed_row_issues(evidence_rows, "verification.evidence"))
    issues.extend(duplicate_id_issues(claim_rows, "id", "verification claim id"))
    issues.extend(duplicate_id_issues(evidence_rows, "id", "verification evidence id"))
    dict_claims = [c for c in (claim_rows if isinstance(claim_rows, list) else []) if isinstance(c, dict)]
    dict_evidence = [e for e in (evidence_rows if isinstance(evidence_rows, list) else []) if isinstance(e, dict)]
    evidence_by_id = {e.get("id"): e for e in dict_evidence if e.get("id")}
    evidence_ids = set(evidence_by_id)
    roca_rows = obj.get("roca") or []
    issues.extend(malformed_row_issues(roca_rows, "roca"))
    roca_ids = {
        r.get("id")
        for r in (roca_rows if isinstance(roca_rows, list) else [])
        if isinstance(r, dict) and r.get("id")
    }
    writing_ids = {
        s.get("claim_id")
        for s in (obj.get("scores") or [])
        if isinstance(s, dict) and s.get("claim_id")
    }
    for claim in dict_claims:
        cid = claim.get("id") or "?"
        parent = claim.get("parent_claim_id")
        if parent:
            prefix = str(cid).rsplit(".", 1)[0]
            if prefix != parent:
                issues.append(f"{cid} parent_claim_id prefix mismatch")
            if parent not in writing_ids:
                issues.append(f"{cid} parent {parent} missing from scores[]")
        elif cid not in writing_ids and not re.match(r"^CLM-[0-9]+\.[0-9]+$", str(cid) or ""):
            issues.append(f"{cid} missing from scores[]")
        for eid in claim.get("evidence_ids") or []:
            if eid not in evidence_ids:
                issues.append(f"{cid} dangling evidence id {eid}")
        for rid in claim.get("roca_ids") or []:
            if rid not in roca_ids:
                issues.append(f"{cid} dangling ROCA id {rid}")
        finding = claim.get("finding")
        state = claim.get("assessment_state")
        if state == "excluded-out-of-scope" and finding is not None:
            issues.append(f"{cid} excluded claim must have null finding")
        if state == "lacks-evidence" and finding != "Inconclusive":
            issues.append(f"{cid} lacks-evidence must be Inconclusive")
        if finding is not None and finding not in VERIFICATION_FINDINGS:
            issues.append(f"{cid} finding not in enum")
        cited = [eid for eid in (claim.get("evidence_ids") or []) if eid in evidence_by_id]
        if finding in INDEPENDENT_POSITIVE_FINDINGS:
            independent = [
                eid
                for eid in cited
                if evidence_by_id[eid].get("independence") == "independent"
            ]
            if not cited or not independent:
                cited_note = ", ".join(cited) or "none"
                issues.append(
                    f"{cid} {finding} requires independent evidence; "
                    "not-independent draft records cannot establish that finding "
                    f"(cited {cited_note})"
                )
        if finding in SUPPORTING_POSITIVE_FINDINGS:
            supporting = [
                eid
                for eid in cited
                if evidence_by_id[eid].get("independence") == "independent"
                and evidence_by_id[eid].get("availability") == "available"
                and evidence_by_id[eid].get("direction") == "supports"
            ]
            if not supporting:
                if cited:
                    details = "; ".join(
                        (
                            f"{eid} independence={evidence_by_id[eid].get('independence')}, "
                            f"availability={evidence_by_id[eid].get('availability')}, "
                            f"direction={evidence_by_id[eid].get('direction')}"
                        )
                        for eid in cited
                    )
                else:
                    details = "cited none"
                issues.append(
                    f"{cid} {finding} requires at least one independent available "
                    "supporting evidence item (direction supports); "
                    f"{details}"
                )
    return issues


def _claim_verification_section(markdown: str) -> str | None:
    match = CLAIM_HEADING_SECTION_RE.search(markdown)
    if not match:
        return None
    rest = markdown[match.end() :]
    next_h2 = re.search(r"^## ", rest, re.MULTILINE)
    if next_h2:
        rest = rest[: next_h2.start()]
    return rest


def _normalize_md_row(line: str) -> str:
    text = line.strip()
    text = re.sub(r"^[-*]\s+", "", text)
    text = text.replace("**", "")
    return re.sub(r"\s+", " ", text).strip()


def _parse_claim_blocks(section: str) -> tuple[dict[str, str], list[str]]:
    issues = []
    lines = section.splitlines()
    starts = []
    for index, line in enumerate(lines):
        match = BLOCK_HEADING_RE.match(_normalize_md_row(line))
        if not match:
            continue
        cid = match.group(1)
        kind = "child" if "." in cid else "parent"
        starts.append((index, cid, kind))
    seen = []
    blocks = {}
    for pos, (index, cid, kind) in enumerate(starts):
        if cid in seen:
            issues.append(f"report repeats claim block {cid}")
        else:
            seen.append(cid)
        end = starts[pos + 1][0] if pos + 1 < len(starts) else len(lines)
        blocks[cid] = "\n".join(lines[index:end])
    return blocks, issues


def _parse_finding_text(rest: str) -> str | None:
    rest = rest.strip()
    if rest.lower().startswith("excluded") or rest.lower().startswith("null"):
        return None
    for label in FINDING_LABELS:
        if rest == label or rest.startswith(label + ".") or rest.startswith(label + " "):
            return label
        if rest.startswith(label + ":"):
            return label
    return rest.split(".", 1)[0].strip() or None


def _finding_rows_from_block(body: str) -> tuple[list[str | None], list[str]]:
    issues = []
    findings = []
    for line in body.splitlines():
        match = FINDING_ROW_RE.match(_normalize_md_row(line))
        if not match:
            continue
        findings.append(_parse_finding_text(match.group(1)))
    if len(findings) > 1:
        issues.append("duplicate verification finding rows")
        unique = []
        for item in findings:
            if item not in unique:
                unique.append(item)
        if len(unique) > 1:
            issues.append("conflicting verification finding rows")
    return findings, issues


def _finding_from_block(body: str) -> tuple[str | None, bool, list[str]]:
    findings, issues = _finding_rows_from_block(body)
    if not findings:
        return None, False, issues
    return findings[0], True, issues


def _evidence_rows_from_block(body: str) -> tuple[list[list[str]], list[str]]:
    issues = []
    rows = []
    for line in body.splitlines():
        match = EVIDENCE_ROW_RE.match(_normalize_md_row(line))
        if not match:
            continue
        rest = match.group(1).strip()
        if rest.lower() in {"none", "n/a", ""}:
            rows.append([])
            continue
        seen = []
        for eid in EVD_TOKEN_RE.findall(rest):
            if eid not in seen:
                seen.append(eid)
        rows.append(seen)
    if len(rows) > 1:
        issues.append("duplicate evidence rows")
    return rows, issues


def _evidence_from_block(body: str) -> tuple[list[str], list[str], bool]:
    rows, issues = _evidence_rows_from_block(body)
    if not rows:
        return [], issues, False
    return rows[0], issues, True


def _block_has_row(body: str, prefix: str) -> bool:
    needle = prefix.lower()
    for line in body.splitlines():
        normalized = _normalize_md_row(line).lower()
        if normalized.startswith(needle):
            return True
    return False


def verification_export_rows(obj: dict) -> tuple[list[str], dict[str, dict]]:
    issues = []
    ver = obj.get("verification") or {}
    rows = ver.get("claims") or []
    issues.extend(malformed_row_issues(rows, "verification.claims"))
    issues.extend(duplicate_id_issues(rows, "id", "verification claim id"))
    by_id = {}
    for row in rows if isinstance(rows, list) else []:
        if not isinstance(row, dict):
            continue
        cid = row.get("id")
        if not cid or cid in by_id:
            continue
        by_id[cid] = row
    return issues, by_id


def verification_report_parity(obj: dict) -> list[str]:
    md = (obj.get("report") or {}).get("markdown") or ""
    issues = []
    section = _claim_verification_section(md)
    if section is None:
        issues.append("report missing Claim verification heading")
        return issues
    if "Writing support" not in section:
        issues.append("report missing Writing support row")
    blocks, block_issues = _parse_claim_blocks(section)
    issues.extend(block_issues)
    export_issues, export_rows = verification_export_rows(obj)
    issues.extend(export_issues)
    for cid, row in export_rows.items():
        body = blocks.get(cid)
        if body is None:
            issues.append(f"report missing verification claim block {cid}")
            continue
        if not _block_has_row(body, "writing support"):
            issues.append(f"report missing Writing support row for {cid}")
        if not _block_has_row(body, "accountability record"):
            issues.append(f"report missing Accountability record row for {cid}")
        expected_finding = row.get("finding")
        report_finding, has_finding_row, finding_issues = _finding_from_block(body)
        issues.extend(f"{msg} for {cid}" for msg in finding_issues)
        if expected_finding is None:
            if not has_finding_row:
                issues.append(f"report missing excluded finding row for {cid}")
            elif report_finding is not None:
                issues.append(
                    f"report finding {report_finding} for excluded {cid}; expected null"
                )
        elif not has_finding_row:
            issues.append(f"report missing finding {expected_finding} for {cid}")
        elif report_finding != expected_finding:
            issues.append(
                f"report finding {report_finding} for {cid} does not match export {expected_finding}"
            )
        expected_ids = list(row.get("evidence_ids") or [])
        report_ids, evidence_issues, has_evidence_row = _evidence_from_block(body)
        issues.extend(f"{msg} for {cid}" for msg in evidence_issues)
        if not has_evidence_row:
            issues.append(f"report missing Evidence row for {cid}")
        for eid in expected_ids:
            if eid not in report_ids:
                issues.append(f"report missing evidence reference {eid} for {cid}")
        for eid in report_ids:
            if eid not in expected_ids:
                issues.append(f"report extra evidence reference {eid} for {cid}")
    for cid, body in blocks.items():
        has_finding_row = _finding_from_block(body)[1]
        if not has_finding_row:
            children = [
                other
                for other in export_rows
                if (export_rows[other].get("parent_claim_id") == cid)
            ]
            if children:
                continue
        if cid not in export_rows:
            issues.append(f"report extra verification claim block {cid}")
    evidence_rows = (obj.get("verification") or {}).get("evidence") or []
    issues.extend(malformed_row_issues(evidence_rows, "verification.evidence"))
    issues.extend(duplicate_id_issues(evidence_rows, "id", "verification evidence id"))
    referenced = set()
    for row in export_rows.values():
        referenced.update(row.get("evidence_ids") or [])
    for item in evidence_rows if isinstance(evidence_rows, list) else []:
        if not isinstance(item, dict):
            continue
        eid = item.get("id")
        if not eid:
            continue
        if eid not in referenced:
            continue
        found = False
        for body in blocks.values():
            ids, _, has_row = _evidence_from_block(body)
            if has_row and eid in ids:
                found = True
                break
        if not found:
            issues.append(f"report missing evidence id {eid} in any claim block")
    return issues


def verification_finding_match(pred: dict, gold: dict) -> dict:
    gold_rows = {
        c["id"]: c.get("finding")
        for c in (gold.get("verification") or {}).get("claims") or []
        if isinstance(c, dict) and c.get("id")
    }
    pred_rows = {
        c.get("id"): c.get("finding")
        for c in (pred.get("verification") or {}).get("claims") or []
        if isinstance(c, dict) and c.get("id")
    }
    matched = 0
    missing = []
    mismatched = []
    for cid, finding in gold_rows.items():
        if cid not in pred_rows:
            missing.append(cid)
        elif pred_rows[cid] == finding:
            matched += 1
        else:
            mismatched.append(
                {"claim_id": cid, "gold": finding, "pred": pred_rows[cid]}
            )
    total = len(gold_rows) or 1
    return {
        "gold_claims": len(gold_rows),
        "matched": matched,
        "missing": missing,
        "mismatched": mismatched,
        "accuracy": round(matched / total, 4) if gold_rows else None,
    }


def empty_findings(gold_v11: dict | None = None, *, missing: bool = False) -> dict:
    claims = ((gold_v11 or {}).get("verification") or {}).get("claims") or []
    ids = [c["id"] for c in claims if isinstance(c, dict) and "id" in c]
    return {
        "gold_claims": len(ids),
        "matched": 0,
        "missing": ids if missing else [],
        "mismatched": [],
        "accuracy": 0.0 if (missing and ids) else (None if not ids else 0.0),
    }


def skipped_verification() -> dict:
    return {
        "enabled": False,
        "scoring_skipped": True,
        "legacy_valid": None,
        "legacy_issues": [],
        "inconsistent_payload": False,
        "schema_ok": True,
        "schema_issues": [],
        "link_ok": True,
        "link_issues": [],
        "report_parity_ok": True,
        "report_parity_issues": [],
        "findings": empty_findings(),
    }


def legacy_field_issues(pred: dict) -> list[str]:
    issues = []
    if "verification" in pred:
        issues.append("legacy export must omit verification")
    meta = pred.get("chain_meta") if isinstance(pred.get("chain_meta"), dict) else {}
    if "schema_version" in meta:
        issues.append("legacy export must omit chain_meta.schema_version")
    if "verification_enabled" in meta:
        issues.append("legacy export must omit chain_meta.verification_enabled")
    return issues


def disabled_path_result(
    pred: dict,
    gold_v10: dict | None,
    *,
    inconsistent: list[str] | None = None,
) -> dict:
    if inconsistent:
        return {
            "enabled": False,
            "scoring_skipped": False,
            "legacy_valid": False,
            "legacy_issues": inconsistent,
            "inconsistent_payload": True,
            "schema_ok": False,
            "schema_issues": inconsistent,
            "link_ok": False,
            "link_issues": [],
            "report_parity_ok": False,
            "report_parity_issues": [],
            "findings": empty_findings(),
        }
    issues = legacy_field_issues(pred)
    matches_reference = gold_v10 is not None and pred == gold_v10
    return {
        "enabled": False,
        "scoring_skipped": True,
        "legacy_valid": not issues,
        "legacy_issues": issues,
        "matches_v10_reference": matches_reference if gold_v10 is not None else None,
        "inconsistent_payload": False,
        "schema_ok": not issues,
        "schema_issues": issues,
        "link_ok": True,
        "link_issues": [],
        "report_parity_ok": True,
        "report_parity_issues": [],
        "findings": empty_findings(),
    }


def verification_finding_match_location(pred: dict, gold: dict) -> dict:
    gold_claims = (gold.get("verification") or {}).get("claims") or []
    pred_claims = (pred.get("verification") or {}).get("claims") or []
    pairing = pair_claims_one_to_one(gold_claims, pred_claims)
    gold_findings = {
        c.get("id"): c.get("finding")
        for c in gold_claims
        if isinstance(c, dict)
    }
    pred_findings = {
        c.get("id"): c.get("finding")
        for c in pred_claims
        if isinstance(c, dict)
    }
    agree = 0
    mismatched = []
    for pair in pairing["matched"]:
        gold_finding = gold_findings.get(pair["gold_id"])
        pred_finding = pred_findings.get(pair["pred_id"])
        if gold_finding == pred_finding:
            agree += 1
        else:
            mismatched.append(
                {
                    "gold_id": pair["gold_id"],
                    "pred_id": pair["pred_id"],
                    "gold": gold_finding,
                    "pred": pred_finding,
                }
            )
    matched_n = pairing["matched_count"]
    accuracy = round(agree / matched_n, 4) if matched_n else None
    return {
        "gold_claims": pairing["gold_claims"],
        "matched": matched_n,
        "matched_pairs": pairing["matched"],
        "missing": pairing["missing"],
        "additional": pairing["additional"],
        "ambiguous": pairing["ambiguous"],
        "mismatched": mismatched,
        "coverage": pairing["coverage"],
        "accuracy": accuracy,
        "mode": "location",
    }


def score_verification(
    pred: dict,
    gold_v11: dict | None,
    mode: str,
    gold_v10: dict | None = None,
    claim_match: str = "exact",
) -> dict:
    enabled_pred = verification_on(pred)
    carries_verification = "verification" in pred
    flag = (pred.get("chain_meta") or {}).get("verification_enabled") if isinstance(pred.get("chain_meta"), dict) else None
    if mode == "off":
        if enabled_pred or carries_verification:
            return disabled_path_result(
                pred,
                gold_v10,
                inconsistent=[
                    "enabled export scored with verification off",
                ],
            )
        return disabled_path_result(pred, gold_v10)
    if mode == "auto" and not enabled_pred:
        if carries_verification:
            return disabled_path_result(
                pred,
                gold_v10,
                inconsistent=[
                    "verification_enabled is false while verification object is present"
                    if flag is False
                    else "verification object present without verification_enabled true"
                ],
            )
        return disabled_path_result(pred, gold_v10)
    if not enabled_pred:
        return {
            "enabled": True,
            "scoring_skipped": False,
            "legacy_valid": False,
            "legacy_issues": ["verification_enabled is not true"],
            "inconsistent_payload": True,
            "schema_ok": False,
            "schema_issues": ["verification_enabled is not true"],
            "link_ok": False,
            "link_issues": [],
            "report_parity_ok": False,
            "report_parity_issues": [],
            "findings": empty_findings(gold_v11, missing=True),
        }
    schema = schema_v11_issues(pred)
    links = verification_link_issues(pred)
    parity = verification_report_parity(pred)
    if gold_v11 and claim_match == "location":
        findings = verification_finding_match_location(pred, gold_v11)
    elif gold_v11:
        findings = verification_finding_match(pred, gold_v11)
    else:
        findings = empty_findings()
    return {
        "enabled": True,
        "scoring_skipped": False,
        "legacy_valid": False,
        "legacy_issues": [],
        "inconsistent_payload": False,
        "schema_ok": not schema,
        "schema_issues": schema,
        "link_ok": not links,
        "link_issues": links,
        "report_parity_ok": not parity,
        "report_parity_issues": parity,
        "findings": findings,
    }


def score_fixture(
    pred: dict,
    gold: dict,
    gold_v11: dict | None = None,
    verification_mode: str = "auto",
    claim_match: str = "exact",
) -> dict:
    if not isinstance(pred, dict):
        return {
            "schema_ok": False,
            "schema_issues": ["malformed assessment: root is not an object"],
            "roca_ok": False,
            "roca_issues": [],
            "suggestion_ok": False,
            "suggestion_issues": [],
            "no_reproduction_steps": False,
            "reproduction_issues": [],
            "report_ids_ok": False,
            "report_issues": [],
            "tag_rules_ok": False,
            "scores": {
                "gold_claims": len(gold.get("scores") or []),
                "matched": 0,
                "missing": [s["claim_id"] for s in gold.get("scores") or []],
                "mismatched": [],
                "accuracy": 0.0,
                "mode": claim_match,
            },
            "verification": skipped_verification(),
            "absolute_coverage_gold": (gold.get("qa") or {}).get("absolute_coverage_ids") or [],
            "absolute_coverage_pred": [],
        }
    schema = schema_issues(pred)
    if claim_match == "location":
        scores = score_match_location(pred, gold)
    else:
        scores = score_match(pred, gold)
    try:
        roca = roca_issues(pred)
        sug = suggestion_issues(pred)
        repro = reproduction_issues(pred)
        report = report_id_issues(pred, gold)
        verification = score_verification(
            pred, gold_v11, verification_mode, gold, claim_match
        )
        pred_coverage = (pred.get("qa") or {}).get("absolute_coverage_ids") or []
    except (AttributeError, TypeError, ValueError) as exc:
        tags_ok = not any("illegal tag" in i for i in schema)
        return {
            "schema_ok": not schema,
            "schema_issues": schema,
            "roca_ok": False,
            "roca_issues": [],
            "suggestion_ok": False,
            "suggestion_issues": [],
            "no_reproduction_steps": False,
            "reproduction_issues": [],
            "report_ids_ok": False,
            "report_issues": [],
            "tag_rules_ok": tags_ok,
            "scores": scores,
            "verification": {
                "enabled": True,
                "scoring_skipped": False,
                "legacy_valid": False,
                "legacy_issues": [],
                "inconsistent_payload": False,
                "schema_ok": False,
                "schema_issues": [
                    "malformed verification record (expected object)"
                ],
                "link_ok": False,
                "link_issues": [
                    "malformed verification record (expected object)"
                ],
                "report_parity_ok": False,
                "report_parity_issues": [],
                "findings": empty_findings(gold_v11),
            },
            "absolute_coverage_gold": (gold.get("qa") or {}).get("absolute_coverage_ids") or [],
            "absolute_coverage_pred": [],
        }
    tags_ok = not any("illegal tag" in i for i in schema)
    return {
        "schema_ok": not schema,
        "schema_issues": schema,
        "roca_ok": not roca,
        "roca_issues": roca,
        "suggestion_ok": not sug,
        "suggestion_issues": sug,
        "no_reproduction_steps": not repro,
        "reproduction_issues": repro,
        "report_ids_ok": not report,
        "report_issues": report,
        "tag_rules_ok": tags_ok,
        "scores": scores,
        "verification": verification,
        "absolute_coverage_gold": (gold.get("qa") or {}).get("absolute_coverage_ids") or [],
        "absolute_coverage_pred": pred_coverage,
    }


def summarize(systems: list) -> dict:
    acc, schema_fail, roca_fail, sug_fail = [], 0, 0, 0
    for row in systems:
        scores = row["scores"]
        if scores["accuracy"] is not None:
            acc.append(scores["accuracy"])
        if not row["schema_ok"]:
            schema_fail += 1
        if not row["roca_ok"]:
            roca_fail += 1
        if not row["suggestion_ok"]:
            sug_fail += 1
    summary = {
        "fixtures": len(systems),
        "score_accuracy_mean": round(sum(acc) / len(acc), 4) if acc else None,
        "schema_fail": schema_fail,
        "roca_fail": roca_fail,
        "suggestion_fail": sug_fail,
    }
    v_acc = []
    v_fail = 0
    v_scored = 0
    disabled_fail = 0
    for row in systems:
        ver = row.get("verification") or {}
        if ver.get("inconsistent_payload") or (
            not ver.get("enabled") and ver.get("legacy_valid") is False
        ):
            disabled_fail += 1
        if not ver.get("enabled"):
            continue
        v_scored += 1
        findings = ver.get("findings") or {}
        if findings.get("accuracy") is not None:
            v_acc.append(findings["accuracy"])
        if not ver.get("schema_ok") or not ver.get("link_ok") or not ver.get("report_parity_ok"):
            v_fail += 1
        elif findings.get("missing") or findings.get("mismatched"):
            v_fail += 1
    if v_scored or disabled_fail:
        summary["verification_fixtures"] = v_scored
        summary["verification_accuracy_mean"] = (
            round(sum(v_acc) / len(v_acc), 4) if v_acc else None
        )
        summary["verification_fail"] = v_fail + disabled_fail
    return summary


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--gold", type=Path, default=GOLD)
    parser.add_argument("--pred", type=Path, default=None)
    parser.add_argument("--write-gold-echo", action="store_true")
    parser.add_argument(
        "--write-v11-echo",
        action="store_true",
        help="Copy expected-v1.1.json fixtures into runs/v11-echo.",
    )
    parser.add_argument(
        "--verification",
        choices=("auto", "off", "on"),
        default="auto",
        help="Score verification findings. auto uses pred.chain_meta.verification_enabled. off preserves version 1.0 reports.",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=None,
        help="Write JSON report to this path.",
    )
    parser.add_argument(
        "--claim-match",
        choices=("exact", "location"),
        default="exact",
        help=(
            "exact pairs Writing support scores by claim id (historical). "
            "location pairs independent live runs one-to-one by heading, line "
            "range, and normalized quotation; child assertions must also match."
        ),
    )
    args = parser.parse_args()
    echo_dir = HERE / "runs" / "gold-echo"
    v11_dir = HERE / "runs" / "v11-echo"
    if args.write_gold_echo:
        write_gold_echo(args.gold, echo_dir)
        print(f"Wrote gold echo under {echo_dir}")
        if args.pred is None:
            args.pred = echo_dir
    if args.write_v11_echo:
        write_v11_echo(args.gold, v11_dir)
        print(f"Wrote version 1.1 echo under {v11_dir}")
        if args.pred is None:
            args.pred = v11_dir
    pred_dir = args.pred or echo_dir
    golds = gold_fixtures(args.gold)
    golds_v11 = gold_verification_fixtures(args.gold)
    preds = collect_predictions(pred_dir)
    systems = []
    for fixture_id, gold in golds.items():
        pred = preds.get(fixture_id)
        if pred is None:
            systems.append(
                {
                    "fixture_id": fixture_id,
                    "present": False,
                    "schema_ok": False,
                    "schema_issues": ["prediction missing"],
                    "roca_ok": False,
                    "roca_issues": [],
                    "suggestion_ok": False,
                    "suggestion_issues": [],
                    "no_reproduction_steps": False,
                    "reproduction_issues": [],
                    "report_ids_ok": False,
                    "report_issues": [],
                    "tag_rules_ok": False,
                    "scores": {
                        "gold_claims": len(gold.get("scores") or []),
                        "matched": 0,
                        "missing": [s["claim_id"] for s in gold.get("scores") or []],
                        "mismatched": [],
                        "accuracy": 0.0,
                    },
                    "verification": skipped_verification(),
                    "absolute_coverage_gold": (gold.get("qa") or {}).get("absolute_coverage_ids") or [],
                    "absolute_coverage_pred": [],
                }
            )
            continue
        try:
            row = score_fixture(
                pred,
                gold,
                golds_v11.get(fixture_id),
                args.verification,
                args.claim_match,
            )
        except (AttributeError, TypeError, ValueError):
            if args.claim_match == "location":
                scores = score_match_location(pred, gold)
            else:
                scores = score_match(pred, gold)
            row = {
                "schema_ok": False,
                "schema_issues": [
                    "malformed assessment (expected object in a record array)"
                ],
                "roca_ok": False,
                "roca_issues": [],
                "suggestion_ok": False,
                "suggestion_issues": [],
                "no_reproduction_steps": False,
                "reproduction_issues": [],
                "report_ids_ok": False,
                "report_issues": [],
                "tag_rules_ok": False,
                "scores": scores,
                "verification": skipped_verification(),
                "absolute_coverage_gold": (gold.get("qa") or {}).get("absolute_coverage_ids") or [],
                "absolute_coverage_pred": [],
            }
        row["fixture_id"] = fixture_id
        row["present"] = True
        systems.append(row)
    report = {
        "gold_dir": str(args.gold),
        "pred_dir": str(pred_dir),
        "systems": systems,
        "summary": summarize(systems),
        "closure": False,
        "closure_note": (
            "These scores omit a second gold fixture and a human review of "
            "suggestion-packet quality. closure stays false until those exist."
        ),
    }
    text = json.dumps(report, indent=2) + "\n"
    out = args.out or (pred_dir / "eval-report.json")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(text, encoding="utf-8")
    print(text)
    failed = report["summary"]["schema_fail"] or report["summary"]["roca_fail"]
    failed = failed or report["summary"]["suggestion_fail"]
    failed = failed or report["summary"].get("verification_fail") or 0
    raise SystemExit(1 if failed else 0)


if __name__ == "__main__":
    main()
