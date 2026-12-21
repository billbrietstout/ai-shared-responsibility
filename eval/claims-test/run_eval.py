#!/usr/bin/env python3
"""Score claims-test assessments against gold fixtures.

Usage:
  python3 eval/claims-test/run_eval.py
  python3 eval/claims-test/run_eval.py --write-gold-echo
  python3 eval/claims-test/run_eval.py --pred eval/claims-test/runs/gold-echo
  python3 eval/claims-test/run_eval.py --write-v11-echo
  python3 eval/claims-test/run_eval.py --pred eval/claims-test/runs/v11-echo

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


def schema_issues(obj: dict) -> list[str]:
    issues = []
    if not isinstance(obj, dict):
        return ["root is not an object"]
    for key in REQUIRED:
        if key not in obj:
            issues.append(f"missing {key}")
    intake = obj.get("intake") or {}
    if intake.get("channel") not in CHANNELS:
        issues.append("intake.channel invalid")
    if intake.get("mode") not in {"full", "map-only", "suggest-only"}:
        issues.append("intake.mode invalid")
    claims = obj.get("claims") or []
    ids = []
    for c in claims:
        cid = c.get("id")
        if not cid or not re.match(r"^CLM-[0-9]+$", str(cid)):
            issues.append(f"bad claim id {cid}")
        else:
            ids.append(cid)
        if not (c.get("text") or "").strip():
            issues.append(f"{cid} missing text")
        if not (c.get("anchor") or {}).get("heading"):
            issues.append(f"{cid} missing anchor.heading")
    scores = {s.get("claim_id"): s for s in obj.get("scores") or []}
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
    for row in (obj.get("attacks") or {}).get("items") or []:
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
    gold_scores = {s["claim_id"]: s["score"] for s in gold.get("scores") or []}
    pred_scores = {s.get("claim_id"): s.get("score") for s in pred.get("scores") or []}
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
    ver = obj.get("verification") or {}
    evidence_ids = {e.get("id") for e in ver.get("evidence") or []}
    roca_ids = {r.get("id") for r in obj.get("roca") or []}
    writing_ids = {s.get("claim_id") for s in obj.get("scores") or []}
    for claim in ver.get("claims") or []:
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
    return issues


def verification_report_parity(obj: dict) -> list[str]:
    md = (obj.get("report") or {}).get("markdown") or ""
    issues = []
    if "Claim verification" not in md:
        issues.append("report missing Claim verification heading")
    if "Writing support" not in md:
        issues.append("report missing Writing support row")
    ver = obj.get("verification") or {}
    for claim in ver.get("claims") or []:
        cid = claim.get("id")
        if cid and cid not in md:
            issues.append(f"report missing verification claim {cid}")
        finding = claim.get("finding")
        if finding and finding not in md:
            issues.append(f"report missing finding {finding} for {cid}")
        for eid in claim.get("evidence_ids") or []:
            if eid not in md:
                issues.append(f"report missing evidence reference {eid} for {cid}")
    for item in ver.get("evidence") or []:
        eid = item.get("id")
        if eid and eid not in md:
            issues.append(f"report missing evidence id {eid}")
    return issues


def verification_finding_match(pred: dict, gold: dict) -> dict:
    gold_rows = {
        c["id"]: c.get("finding")
        for c in (gold.get("verification") or {}).get("claims") or []
    }
    pred_rows = {
        c.get("id"): c.get("finding")
        for c in (pred.get("verification") or {}).get("claims") or []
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


def skipped_verification() -> dict:
    return {
        "enabled": False,
        "schema_ok": True,
        "schema_issues": [],
        "link_ok": True,
        "link_issues": [],
        "report_parity_ok": True,
        "report_parity_issues": [],
        "findings": {
            "gold_claims": 0,
            "matched": 0,
            "missing": [],
            "mismatched": [],
            "accuracy": None,
        },
    }


def score_verification(pred: dict, gold_v11: dict | None, mode: str) -> dict:
    enabled_pred = verification_on(pred)
    if mode == "off" or (mode == "auto" and not enabled_pred):
        return skipped_verification()
    if not enabled_pred:
        return {
            "enabled": True,
            "schema_ok": False,
            "schema_issues": ["verification_enabled is not true"],
            "link_ok": False,
            "link_issues": [],
            "report_parity_ok": False,
            "report_parity_issues": [],
            "findings": {
                "gold_claims": len((gold_v11 or {}).get("verification", {}).get("claims") or [])
                if gold_v11
                else 0,
                "matched": 0,
                "missing": [
                    c["id"]
                    for c in ((gold_v11 or {}).get("verification") or {}).get("claims") or []
                ],
                "mismatched": [],
                "accuracy": 0.0,
            },
        }
    schema = schema_v11_issues(pred)
    links = verification_link_issues(pred)
    parity = verification_report_parity(pred)
    findings = (
        verification_finding_match(pred, gold_v11)
        if gold_v11
        else {
            "gold_claims": 0,
            "matched": 0,
            "missing": [],
            "mismatched": [],
            "accuracy": None,
        }
    )
    return {
        "enabled": True,
        "schema_ok": not schema,
        "schema_issues": schema,
        "link_ok": not links,
        "link_issues": links,
        "report_parity_ok": not parity,
        "report_parity_issues": parity,
        "findings": findings,
    }


def score_fixture(pred: dict, gold: dict, gold_v11: dict | None = None, verification_mode: str = "auto") -> dict:
    schema = schema_issues(pred)
    roca = roca_issues(pred)
    sug = suggestion_issues(pred)
    repro = reproduction_issues(pred)
    report = report_id_issues(pred, gold)
    tags_ok = not any("illegal tag" in i for i in schema)
    verification = score_verification(pred, gold_v11, verification_mode)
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
        "scores": score_match(pred, gold),
        "verification": verification,
        "absolute_coverage_gold": (gold.get("qa") or {}).get("absolute_coverage_ids") or [],
        "absolute_coverage_pred": (pred.get("qa") or {}).get("absolute_coverage_ids") or [],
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
    for row in systems:
        ver = row.get("verification") or {}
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
    if v_scored:
        summary["verification_fixtures"] = v_scored
        summary["verification_accuracy_mean"] = (
            round(sum(v_acc) / len(v_acc), 4) if v_acc else None
        )
        summary["verification_fail"] = v_fail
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
        row = score_fixture(
            pred,
            gold,
            golds_v11.get(fixture_id),
            args.verification,
        )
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
