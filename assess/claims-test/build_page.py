#!/usr/bin/env python3
"""Authoring helper: rebuild index.html from prompts.json.

After writing index.html, run ``python3 build/inject_social_metadata.py`` so the
Open Graph block stays in sync with the page title.

Usage:
    python3 assess/claims-test/build_page.py
    python3 assess/claims-test/build_page.py --check
"""
from __future__ import annotations

import argparse
import html
import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
if str(REPO / "build") not in sys.path:
    sys.path.insert(0, str(REPO / "build"))
import inject_url_state  # noqa: E402

HERE = Path(__file__).resolve().parent
OUT = HERE / "index.html"

SOCIAL_BLOCK_RE = re.compile(
    r"\n[ \t]*<!-- social:meta -->.*?<!-- /social:meta -->\n?",
    re.DOTALL,
)

# Theme tokens the committed page must keep (regression guard for dark mode).
REQUIRED_STYLE_TOKENS = (
    "var(--fill-navy)",
    "var(--surface)",
    "var(--dm-fg-047857)",
    "var(--dm-bd-6ee7b7)",
)


def load_pack() -> dict:
    return json.loads((HERE / "prompts.json").read_text(encoding="utf-8"))


def strip_social_block(text: str) -> str:
    return SOCIAL_BLOCK_RE.sub("\n", text)


def esc(s: str) -> str:
    return html.escape(s, quote=False)


PACK_URL = "https://aisharedresponsibility.com/assess/claims-test/prompts.json"
INVENTORY_URL = "https://aisharedresponsibility.com/data/attack-inventory.json"


def pack_load_block() -> str:
    return f"""Load the claims-test pack.
If this message already contains prompts.json (paste or attachment), use that copy and ignore an older fetched file.
Else fetch {PACK_URL}. That fetch is required. The pack is not a pinned_source. Empty pinned_sources does not block the chain.
If a fetched pack version is older than this shortcut, still obey this shortcut, including C-attacks.
For C-attacks, also read the attack inventory: use an attached copy or export, else fetch {INVENTORY_URL} once. Build attack rows from it first and keep its ids. If it cannot be read, note that in the report QA section and continue.
Do not fetch any other URL. Citation, catalog, and SRF URLs stay unread unless they appear in pinned_sources in this message."""


def chain_run_output_block() -> str:
    return """Execute every required step internally. Do not print intermediate JSON or prompt-id headings.
Reply with the markdown report only. Start at the title heading. No JSON wrapper. No fences around the document.
Required headings: Scorecard, ROCA, Published attack classes, Inventory, Suggestion packets. When verification_enabled is true, also include Claim verification after the ROCA table. When it is false or omitted, omit that heading.
Published attack classes is a table of ATT-01 rows with name, family, draft overlap (named, implied, or omitted), and catalog or paper. Do not replace it with a short list of draft-only failure modes. Empty topics does not skip C-attacks.
Write every suggestion packet in full in that report (anchor, why it fails, and the replacement or review comment and diff). Save this reply as a .md file.
Emit schema JSON only if this message asks for JSON."""


def shortcut_text_a(pack: dict) -> str:
    version = pack["version"]
    return f"""Paste the draft body in this message.
{pack_load_block()}

Use pack version {version}, runtime_defaults, chain_execution, and operator_initial_inputs. Run required Track A internally in this order: C-intake, C-claims, C-screen, C-foundations, C-attacks, C-inventory, C-tag, C-roca, C-score, C-qa, C-suggest, C-report. After C-score, run C-verify only when verification_enabled is true. Default verification_enabled is false. C-attacks is required. Channel: google-docs unless this message names github-md or published. Mode: full unless this message names map-only or suggest-only.

{chain_run_output_block()}

Treat omitted operator fields as empty and continue. Do not ask for dimension_profile, pinned sources, SRF data, or continue. If this message already contains dimension_profile, pinned_sources, srf_inputs, or vertical_source_rows, use those values.

Do not skip a step. If a stop_condition fails, record the gap in the report QA section and continue later steps that can run. Halt the remaining chain only when C-intake cannot find an anchorable draft_body.

Track B runs only when this message includes srf_inputs. Track C runs only after Track B when this message includes vertical_source_rows.

Leave report.reviewer empty.
Do not merge this run with the whitepaper-assessment catalog grader. Do not write reproduction steps."""


def shortcut_text_b(pack: dict) -> str:
    version = pack["version"]
    return f"""Paste the draft body in this message.
{pack_load_block()}

Use pack version {version}, runtime_defaults, chain_execution, and operator_initial_inputs. Run required Track A internally in this order: C-intake, C-claims, C-screen, C-foundations, C-attacks, C-inventory, C-tag, C-roca, C-score, then Track B from C-srf-join through C-srf-coverage, then C-qa, C-suggest, and C-report. After C-score, run C-verify only when verification_enabled is true. Default verification_enabled is false. C-attacks is required. Channel: google-docs unless this message names github-md or published.

{chain_run_output_block()}

Treat omitted operator fields as empty and continue. Do not ask for dimension_profile, pinned sources, SRF data, or continue. Use srf_inputs already in this message. If srf_inputs or operating_model is missing, mark Track B incomplete and continue to C-qa. Do not ask.

Do not skip a step. If a stop_condition fails, record the gap in the report QA section and continue later steps that can run. Halt the remaining chain only when C-intake cannot find an anchorable draft_body.

Track C runs only after Track B when this message also includes vertical_source_rows.

Leave report.reviewer empty.
Do not merge this run with the whitepaper-assessment catalog grader. Do not write reproduction steps."""


def shortcut_text_c(pack: dict) -> str:
    version = pack["version"]
    return f"""Paste the draft body in this message.
{pack_load_block()}

Use pack version {version}, runtime_defaults, chain_execution, and operator_initial_inputs. Run required Track A internally in this order: C-intake, C-claims, C-screen, C-foundations, C-attacks, C-inventory, C-tag, C-roca, C-score, then Track B from C-srf-join through C-srf-coverage, then Track C from C-vertical-join through C-vertical-route, then C-qa, C-suggest, and C-report. After C-score, run C-verify only when verification_enabled is true. Default verification_enabled is false. C-attacks is required. Channel: google-docs unless this message names github-md or published.

{chain_run_output_block()}

Treat omitted operator fields as empty and continue. Do not ask for dimension_profile, pinned sources, SRF data, or continue. Use srf_inputs and vertical_source_rows already in this message. If Track B cannot close, skip Track C, record the gap, and continue to C-qa. Do not ask.

Do not skip a step. If a stop_condition fails, record the gap in the report QA section and continue later steps that can run. Halt the remaining chain only when C-intake cannot find an anchorable draft_body.

Leave report.reviewer empty.
Do not merge this run with the whitepaper-assessment catalog grader. Do not write reproduction steps."""


def shortcut_paste(pre_id: str, text: str, *, label: str, aria_label: str) -> str:
    return f"""        <div class="shortcut-paste">
          <button type="button" data-shortcut-target="{esc(pre_id)}" data-copy-label="{esc(label)}" aria-label="{esc(aria_label)}">{esc(label)}</button>
          <pre id="{esc(pre_id)}">{esc(text)}</pre>
        </div>"""


def chain_entry(pack: dict, pid: str) -> dict | None:
    return next((c for c in pack["chain"] if c["id"] == pid), None)


def _chain_next_cell(c: dict) -> str:
    nxt = c.get("next") or ""
    opt = c.get("optional_next") or ""
    if nxt and opt:
        return f"{nxt} (optional {opt})"
    if nxt:
        return nxt
    if opt:
        return f"end (optional {opt})"
    return "end"


def operator_banner(p: dict, pack: dict) -> str:
    entry = chain_entry(pack, p["id"])
    nxt = (entry or {}).get("next")
    nxt_opt = (entry or {}).get("optional_next")
    title = p["title"]
    if nxt and nxt_opt:
        trail = f" Next prompt: {nxt}. Optional route: {nxt_opt}."
    elif nxt:
        trail = f" Next prompt: {nxt}."
    else:
        trail = " The chain ends after this step."
    return (
        f"[chain] This prompt is {p['id']} ({title}).{trail} "
        "Do not echo this line in the reply.\n\n"
    )


def prompt_block(p: dict, pack: dict, *, collapsed: bool = True) -> str:
    tmpl = p["template"].replace("{{shared_rules}}", pack["shared_rules"])
    tmpl = tmpl.replace("{{pack_version}}", pack["version"])
    tmpl = operator_banner(p, pack) + tmpl
    pid = p["id"]
    entry = chain_entry(pack, pid)
    nxt_req = (entry or {}).get("next")
    nxt_opt = (entry or {}).get("optional_next")
    track = p.get("track", "A")
    if track == "export":
        track_label = "Export"
    elif track == "eval":
        track_label = "Eval"
    else:
        track_label = f"Track {track}"
    if nxt_req and nxt_opt:
        label = (
            f"{pid} · {p['title']} · {track_label} · next {nxt_req} "
            f"or optional {nxt_opt}"
        )
    elif nxt_req:
        label = f"{pid} · {p['title']} · {track_label} · next {nxt_req}"
    elif nxt_opt:
        label = f"{pid} · {p['title']} · {track_label} · optional next {nxt_opt}"
    else:
        label = f"{pid} · {p['title']} · {track_label}"
    collapsed_cls = " is-collapsed" if collapsed else ""
    toggle = "Show" if collapsed else "Hide"
    expanded = "false" if collapsed else "true"
    return f"""      <div class="prompt-block{collapsed_cls}" id="{esc(pid)}-block" data-prompt-id="{esc(pid)}">
        <div class="prompt-block__header">
          <span class="prompt-block__label">{esc(label)}</span>
          <div class="prompt-block__actions">
            <button class="prompt-block__toggle" type="button" onclick="togglePrompt('{esc(pid)}-block', this)" aria-expanded="{expanded}">{toggle}</button>
            <button class="prompt-block__copy" type="button" onclick="copyPrompt('{esc(pid)}-block', this)" aria-label="Copy {esc(pid)} prompt">Copy</button>
          </div>
        </div>
        <pre>{esc(tmpl)}</pre>
      </div>"""


def js_steps(pack: dict) -> str:
    rows = []
    titles = {}
    for p in pack["prompts"]:
        titles[p["id"]] = p["title"]
        entry = chain_entry(pack, p["id"]) or {}
        rows.append(
            {
                "id": p["id"],
                "title": p["title"],
                "next": entry.get("next"),
                "optional_next": entry.get("optional_next"),
                "track": p.get("track", "A"),
            }
        )
    for h in pack.get("helper_prompts", []):
        titles[h["id"]] = h["title"]
    for b in pack.get("baseline_prompts", []):
        titles[b["id"]] = b["title"]
    return (
        json.dumps(rows, ensure_ascii=True)
        + ";\n      const CT_TITLES = "
        + json.dumps(titles, ensure_ascii=True)
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Rebuild assess/claims-test/index.html from prompts.json.")
    parser.add_argument(
        "--check",
        action="store_true",
        help="fail if index.html differs from generator output (ignoring social:meta) or lacks theme tokens",
    )
    args = parser.parse_args()
    pack = load_pack()
    by_id = {p["id"]: p for p in pack["prompts"]}
    track_a_ids = [
        "C-intake",
        "C-claims",
        "C-screen",
        "C-foundations",
        "C-attacks",
        "C-inventory",
        "C-tag",
        "C-roca",
        "C-score",
        "C-verify",
        "C-qa",
        "C-suggest",
        "C-report",
    ]
    track_a_html = "\n".join(prompt_block(by_id[i], pack) for i in track_a_ids)
    track_b_html = "\n".join(
        prompt_block(p, pack) for p in pack["prompts"] if p["track"] == "B"
    )
    track_c_html = "\n".join(
        prompt_block(p, pack) for p in pack["prompts"] if p["track"] == "C"
    )
    export_html = "\n".join(
        prompt_block(p, pack) for p in pack["prompts"] if p["track"] == "export"
    )
    helper_html = "\n".join(
        prompt_block(dict(h, track="A"), pack)
        for h in pack.get("helper_prompts", [])
    )
    baseline_html = "\n".join(
        prompt_block(dict(b, track="eval"), pack)
        for b in pack.get("baseline_prompts", [])
    )
    score_rows = "".join(
        f"<tr><td class=\"tier\">{esc(s['id'])}</td><td>{esc(s['meaning'])}</td></tr>"
        for s in pack["scoring"]["scores"]
    )
    tag_rows = "".join(
        f"<tr><td class=\"tier\">{esc(t['id'])}</td><td>{esc(t['use_when'])}</td></tr>"
        for t in pack["ai_tags"]
    )
    channel_rows = "".join(
        (
            f"<tr><td class=\"tier\">{esc(c['id'])}</td>"
            f"<td>{esc(c['edit_surface'])}</td>"
            f"<td>{esc(c['emit'])}</td></tr>"
        )
        for c in pack["channels"]
    )
    chain_rows = "".join(
        (
            f"<tr><td class=\"tier\">{esc(c['id'])}</td>"
            f"<td>{esc(by_id[c['id']]['title'])}</td>"
            f"<td>{esc(c['track'])}</td>"
            f"<td>{esc(_chain_next_cell(c))}</td></tr>"
        )
        for c in pack["chain"]
        if c["id"] in by_id
    )
    intake_example = pack["intake_example"]
    version = pack["version"]
    html_out = f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Claims test · AI Shared Responsibility</title>
    <meta
      name="description"
      content="Non-interactive prompt pack that scores draft AI security whitepaper claims on risk, obligation, control, and one accountable party, then emits Google Docs or GitHub suggestion packets."
    />
    <meta name="color-scheme" content="light dark" />
    <link rel="stylesheet" href="/shared/styles.css" />
    <link rel="preload" href="/assets/fonts/SourceSerif4-Regular.woff2" as="font" type="font/woff2" crossorigin>
    <style>
      .prompt-block {{
        background: var(--fill-navy);
        border-radius: var(--radius-lg);
        overflow: hidden;
        margin-bottom: var(--sp-6);
      }}
      .prompt-block__header {{
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: var(--sp-3) var(--sp-5);
        border-bottom: 1px solid rgba(255,255,255,0.08);
        gap: var(--sp-3);
      }}
      .prompt-block__label {{
        font-size: var(--text-xs);
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: rgba(255,255,255,0.45);
      }}
      .prompt-block__copy, .prompt-block__toggle {{
        font-size: var(--text-xs);
        font-weight: 600;
        color: rgba(255,255,255,0.55);
        background: rgba(255,255,255,0.08);
        border: 1px solid rgba(255,255,255,0.12);
        border-radius: var(--radius);
        padding: 4px 10px;
        cursor: pointer;
      }}
      .prompt-block__actions {{ display: flex; gap: var(--sp-2); }}
      .prompt-block__copy--copied {{ color: #6ee7b7 !important; border-color: rgba(110,231,183,0.3) !important; }}
      .prompt-block.is-last-copied {{ box-shadow: 0 0 0 2px #6ee7b7; }}
      .prompt-block.is-next {{ box-shadow: 0 0 0 2px var(--cosai-blue); }}
      .chain-status {{
        position: sticky;
        top: 56px;
        z-index: 4;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: var(--sp-3);
        max-width: 720px;
        margin: 0 0 var(--sp-8);
        padding: var(--sp-3) var(--sp-4);
        background: var(--surface);
        border: 1px solid var(--slate-200);
        border-radius: var(--radius);
      }}
      .chain-status__text {{
        margin: 0;
        font-size: var(--text-sm);
        color: var(--slate-700);
        line-height: var(--leading-normal);
      }}
      .chain-status__btn {{
        font-size: var(--text-xs);
        font-weight: 600;
        color: #fff;
        background: var(--fill-navy);
        border: 0;
        border-radius: var(--radius);
        padding: 6px 12px;
        cursor: pointer;
      }}
      .deliverable {{
        max-width: 720px;
        margin: 0 0 var(--sp-10);
        padding: var(--sp-5);
        border: 1px solid var(--slate-200);
        border-radius: var(--radius);
        background: var(--surface);
      }}
      .deliverable__title {{
        font-size: var(--text-xs);
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: var(--slate-600);
        margin: 0 0 var(--sp-3);
        line-height: var(--leading-normal);
      }}
      .deliverable p, .deliverable ul, .deliverable ol, .deliverable h3 {{
        margin: 0 0 var(--sp-3);
        font-size: var(--text-sm);
        color: var(--slate-700);
        line-height: var(--leading-normal);
      }}
      .deliverable h3 {{
        font-weight: 700;
        color: var(--slate-800);
        letter-spacing: 0;
        text-transform: none;
      }}
      .deliverable ul, .deliverable ol {{ padding-left: 1.2rem; }}
      .deliverable :last-child {{ margin-bottom: 0; }}
      .shortcut-paste {{ position: relative; margin: 0 0 var(--sp-6); }}
      .shortcut-paste pre {{
        margin: 0;
        padding: var(--sp-4);
        padding-top: 2.8rem;
        background: var(--slate-50);
        border: 1px solid var(--slate-200);
        border-radius: var(--radius);
        font-size: 0.8rem;
        line-height: 1.55;
        color: var(--slate-800);
        white-space: pre-wrap;
        word-break: break-word;
        font-family: ui-monospace, "Cascadia Code", "Source Code Pro", Menlo, Consolas, monospace;
        max-height: 50vh;
        overflow-y: auto;
        overscroll-behavior: contain;
      }}
      .shortcut-paste button {{
        position: absolute;
        top: 8px;
        right: 8px;
        font-size: var(--text-xs);
        font-weight: 600;
        color: var(--slate-600);
        background: var(--surface);
        border: 1px solid var(--slate-200);
        border-radius: var(--radius);
        padding: 4px 10px;
        cursor: pointer;
      }}
      .shortcut-paste button.is-copied {{
        color: var(--dm-fg-047857);
        border-color: var(--dm-bd-6ee7b7);
      }}
      .shortcut-more {{
        margin: 0 0 var(--sp-5);
        padding: var(--sp-3) var(--sp-4);
        border: 1px dashed var(--slate-300);
        border-radius: var(--radius);
        background: var(--surface);
      }}
      .shortcut-more > summary {{
        cursor: pointer;
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--slate-800);
        line-height: var(--leading-normal);
      }}
      .shortcut-more[open] > summary {{ margin-bottom: var(--sp-3); }}
      .prompt-block pre {{
        margin: 0;
        padding: var(--sp-6);
        font-size: 0.8rem;
        line-height: 1.65;
        color: #e2e8f0;
        white-space: pre-wrap;
        word-break: break-word;
        font-family: ui-monospace, "Cascadia Code", "Source Code Pro", Menlo, Consolas, monospace;
        max-height: 70vh;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-color: rgba(255,255,255,0.35) transparent;
      }}
      .prompt-block.is-collapsed pre {{
        max-height: 0;
        padding-top: 0;
        padding-bottom: 0;
        opacity: 0;
        overflow: hidden;
      }}
      h2.section-label, h3.section-label {{
        font-size: var(--text-xs);
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: var(--slate-600);
        margin: var(--sp-10) 0 var(--sp-3);
        line-height: var(--leading-normal);
      }}
      .section-note {{
        font-size: var(--text-sm);
        color: var(--slate-600);
        max-width: 720px;
        margin: 0 0 var(--sp-5);
        line-height: var(--leading-normal);
      }}
      .q-list {{
        max-width: 720px;
        margin: 0 0 var(--sp-8);
        padding-left: 1.2rem;
        color: var(--slate-700);
        font-size: var(--text-sm);
        line-height: var(--leading-normal);
      }}
      .table-scroll {{ overflow-x: auto; margin-bottom: var(--sp-8); max-width: 960px; }}
      .tier-table {{ width: 100%; border-collapse: collapse; font-size: var(--text-sm); }}
      .tier-table th {{
        text-align: left;
        font-size: var(--text-xs);
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--slate-600);
        font-weight: 700;
        padding: var(--sp-2) var(--sp-3);
        border-bottom: 2px solid var(--slate-200);
      }}
      .tier-table td {{
        padding: var(--sp-3);
        border-bottom: 1px solid var(--slate-100);
        color: var(--slate-700);
        vertical-align: top;
        line-height: var(--leading-snug);
      }}
      .tier-table tr:last-child td {{ border-bottom: none; }}
      .tier-table .tier {{ font-weight: 700; color: var(--slate-800); white-space: nowrap; }}
    </style>
    <script type="application/ld+json">
{{
  "@context": "https://schema.org",
  "@type": "TechArticle",
  "name": "Draft whitepaper claims test",
  "url": "https://aisharedresponsibility.com/assess/claims-test/",
  "description": "Non-interactive prompt pack that scores draft AI security whitepaper claims and emits Google Docs or GitHub suggestion packets.",
  "publisher": {{
    "@type": "Organization",
    "name": "AI Shared Responsibility",
    "url": "https://aisharedresponsibility.com/"
  }}
}}
    </script>
    <!-- llm:meta -->
    <meta name="llm:type" content="tool" />
    <meta name="llm:canonical-id" content="srf.page.assess-claims-test" />
    <meta name="llm:concepts" content="srf.framework.cosai-srf, srf.concept.accountability, srf.concept.responsibility-cascade, srf.layer.L1, srf.layer.L2, srf.layer.L3, srf.layer.L4, srf.layer.L5" />
    <!-- /llm:meta -->
  </head>
  <body>
    <a class="skip-link" href="#main">Skip to content</a>
    <script type="module" src="/shared/components.js"></script>
    <site-nav current="assess"></site-nav>

    <header class="page-hero" data-llm="summary">
      <div class="page-hero__inner">
        <span class="page-hero__eyebrow"><a href="/assess/">Assess</a> / Claims test / Pack v{esc(version)}</span>
        <h1 class="page-hero__title">Test draft paper claims</h1>
        <p class="page-hero__lede">
          Paste a draft once. The pack does five jobs in order:
        </p>
        <ol class="page-hero__lede" style="margin-top:0;max-width:42rem;">
          <li>Extract claims from the draft.</li>
          <li>Collect published topic attacks.</li>
          <li>Bind each claim to a risk, an obligation, a control, and one accountable party.</li>
          <li>Reply with a markdown report.</li>
          <li>Include Google Docs or GitHub suggestion packets.</li>
        </ol>
        <p class="page-hero__lede">
          Editorial: Independently proposed companion method.
          Templates:
          <a href="/assess/claims-test/prompts.json">prompts.json</a>.
        </p>
      </div>
    </header>

    <main id="main" class="page-body" data-llm="claims-test-prompts">

      <div class="callout callout--warn prompt-injection-warning" role="note">
        <strong>Prompt injection warning</strong>
        Always review prompts before referencing or copying them into an assistant, agent, or production system.
      </div>

      <div class="callout" role="note">
        <strong>Cousin, not a merge.</strong>
        <a href="/assess/whitepaper-assessment/">Whitepaper assessment</a>
        grades a paper against the principle catalogs. This pack scores draft
        claims on <a href="#roca">ROCA</a> and writes suggestion packets. Keep them as two prompts.
      </div>

      <p class="section-note" id="schema-select">
        Schema (select by mode):
        <a href="/eval/claims-test/schema.json">eval/claims-test/schema.json</a>
        for version 1.0 when verification is off;
        <a href="/eval/claims-test/schema-v1.1.json">eval/claims-test/schema-v1.1.json</a>
        for version 1.1 when verification is on.
      </p>

      <h2 class="section-label">On this page</h2>
      <ul class="q-list">
        <li><a href="#roca">What ROCA means</a></li>
        <li><a href="#shortcut">Start here</a> (<a href="#shortcut-a">Track A</a>, <a href="#shortcut-b">Track B</a>, <a href="#shortcut-c">Track C</a>)</li>
        <li><a href="#intake">Intake packet</a></li>
        <li><a href="#preflight">Pre-flight helper</a></li>
        <li><a href="#copy-one-block">Run one prompt at a time</a></li>
        <li><a href="#track-a">Track A</a></li>
        <li><a href="#track-b">Track B (optional)</a></li>
        <li><a href="#track-c">Track C (optional)</a></li>
        <li><a href="#export-report">Export the report</a></li>
      </ul>

      <h2 class="section-label" id="roca">What ROCA means</h2>
      <p class="section-note">
        ROCA is the chain this pack uses to test a draft claim:
        <strong>Risk → Obligation → Control → Accountable</strong>.
        Step <code>C-roca</code> builds that binding for each claim. Later
        scoring asks whether the draft text plus that chain backs the claim.
      </p>
      <ol class="q-list">
        <li><strong>Risk</strong>: a named risk or attack class (what can go wrong).</li>
        <li><strong>Obligation</strong>: a statute, regulation, or contract duty that responds to that risk.</li>
        <li><strong>Control</strong>: a concrete control that implements the obligation (prefer NIST SP 800-53).</li>
        <li><strong>Accountable</strong>: one owner (job title or SRF persona).</li>
      </ol>
      <p class="section-note">
        One owner per activity. &quot;Shared&quot; is analysis input, not a final
        owner. Obligation is not a control.
      </p>

      <div class="deliverable" id="shortcut">
        <h2 class="deliverable__title">Start here: one chat</h2>
        <ol>
          <li>Paste the draft body. Set <code>channel</code> to <code>google-docs</code>, <code>github-md</code>, or <code>published</code>. For ChatGPT or Grok, also attach <a href="/assess/claims-test/prompts.json">prompts.json</a>.</li>
          <li>Copy the Track A shortcut. Send it once with the draft, the pack file if attached, and the intake fields you have.</li>
          <li>Save the reply as a <code>.md</code> file. Apply the suggestion packets in Docs or the PR, not in the chat. Ask for JSON only if a machine eval needs it.</li>
        </ol>
        <p>
          The model loads
          <a href="/assess/claims-test/prompts.json">prompts.json</a>
          (fetch or attach that file), runs Track A, and replies with the
          markdown report.
        </p>
        <ul class="q-list">
          <li>The report must include a Published attack classes table of ATT-xx rows.</li>
          <li>Intermediate JSON stays internal.</li>
          <li>ChatGPT and Grok file upload cannot fetch the pack URL. Attach <code>prompts.json</code> as a second file with the draft.</li>
          <li>If a fetch returns an older pack, still run C-attacks.</li>
          <li>The pack is not a pinned source. Omitted fields stay empty.</li>
          <li>SRF and vertical mapping without injected data are not applicable.</li>
          <li>If neither fetch nor attach is possible, use <a href="#copy-one-block">Run one prompt at a time</a>.</li>
        </ul>
        <h3 id="shortcut-a">Track A</h3>
        <p>
          Default path. <code>draft_body</code> and <code>channel</code> are
          enough. Default mode is <code>full</code>.
        </p>
        <p>Required Track A steps, in order:</p>
        <ol class="q-list">
          <li>C-intake</li>
          <li>C-claims</li>
          <li>C-screen</li>
          <li>C-foundations</li>
          <li>C-attacks (required)</li>
          <li>C-inventory</li>
          <li>C-tag</li>
          <li>C-roca</li>
          <li>C-score</li>
          <li>C-verify (optional, off by default)</li>
          <li>C-qa</li>
          <li>C-suggest</li>
          <li>C-report</li>
        </ol>
        <p>
          C-attacks reads the
          <a href="/framework/attack-inventory/">attack inventory</a> by
          default and builds rows from it first. It keeps catalog and paper ids
          that match pinned catalog versions.
        </p>
        <p>
          The run judges draft overlap and stage. It adds
          <code>training_memory</code> rows only for classes the inventory
          lacks. The report names the inventory version it read.
        </p>
        <p>
          To narrow the inventory to the draft's topics, attach an export:
          <code>python3 build/export_attack_inventory.py --topics telemetry,MCP</code>.
        </p>
{shortcut_paste("shortcut-text-a", shortcut_text_a(pack), label="Copy shortcut", aria_label="Copy Track A one-chat shortcut")}
        <details class="shortcut-more" id="shortcut-b">
          <summary>Track B: join SRF persona and layer</summary>
          <p>
            Use this when the first message already includes an operating model
            plus the full <a href="/data/personas.json">personas</a> and
            <a href="/data/matrix.json">matrix</a> objects. The pack does not
            fetch those files.
          </p>
{shortcut_paste("shortcut-text-b", shortcut_text_b(pack), label="Copy shortcut", aria_label="Copy Track B one-chat shortcut")}
        </details>
        <details class="shortcut-more" id="shortcut-c">
          <summary>Track C: join vertical obligations</summary>
          <p>
            Use this after Track B inputs are in the first message, plus
            <code>vertical_source_rows</code>. Vertical schemas are
            independently proposed extensions.
          </p>
{shortcut_paste("shortcut-text-c", shortcut_text_c(pack), label="Copy shortcut", aria_label="Copy Track C one-chat shortcut")}
        </details>
      </div>

      <h2 class="section-label" id="intake">Intake packet</h2>
      <p class="section-note">
        Optional extras for the first message. Bracketed values are examples.
        Replace each with one choice, or omit the field. Add B to
        <code>tracks</code> only with <code>srf_inputs</code>. Add C only with
        B plus <code>vertical_source_rows</code>. Then write
        <code>Run the claims-test chain.</code>
      </p>
{shortcut_paste("intake-example", intake_example, label="Copy packet", aria_label="Copy intake packet example")}

      <h2 class="section-label">What a testable claim needs</h2>
      <p class="section-note">
        A claim is testable when the reader can point to each link in the
        <a href="#roca">ROCA</a> chain. The score meanings below use that chain.
      </p>
      <div class="table-scroll">
        <table class="tier-table">
          <caption>ROCA score meanings for draft claims</caption>
          <thead>
            <tr><th scope="col">Score</th><th scope="col">Meaning</th></tr>
          </thead>
          <tbody>
            {score_rows}
          </tbody>
        </table>
      </div>

      <h2 class="section-label">Channels</h2>
      <div class="table-scroll">
        <table class="tier-table">
          <caption>Output channels and what the pack emits</caption>
          <thead>
            <tr><th scope="col">Channel</th><th scope="col">How humans edit</th><th scope="col">What this pack emits</th></tr>
          </thead>
          <tbody>
            {channel_rows}
          </tbody>
        </table>
      </div>

      <h2 class="section-label">AI surface tags</h2>
      <p class="section-note">
        Model and agent surfaces are subsets of supporting infrastructure.
        Keep stage and layer on the same row when the draft names them.
      </p>
      <div class="table-scroll">
        <table class="tier-table">
          <caption>AI surface tags used on claim rows</caption>
          <thead>
            <tr><th scope="col">Tag</th><th scope="col">Use when</th></tr>
          </thead>
          <tbody>
            {tag_rows}
          </tbody>
        </table>
      </div>

      <h2 class="section-label" id="preflight">Pre-flight helper</h2>
      <p class="section-note">
        Optional and separate from the chain. Paste a messy draft into its
        own chat, copy the packet it emits, then start a chain run. The helper
        does not score claims.
      </p>
{helper_html}

      <h2 class="section-label" id="copy-one-block">Run one prompt at a time</h2>
      <p class="section-note">
        Use this when the chat cannot fetch or attach
        <a href="/assess/claims-test/prompts.json">prompts.json</a>.
        Copy C-intake first, then use Copy next. Intake fields still belong
        in the first message. Copy-one-block JSON steps still return JSON.
        Copy-one-block text starts with a <code>[chain]</code> line. After
        C-report, copy <a href="#export-report">C-export-md</a> to get the
        readable file. C-export-json is optional.
      </p>

      <div class="chain-status" id="chain-status">
        <p class="chain-status__text" aria-live="polite">
          Last copied: <strong id="chain-last">none</strong>.
          Next: <strong id="chain-next">C-intake (Record intake and halt if the body is not anchorable)</strong>.
        </p>
        <button type="button" class="chain-status__btn" id="chain-copy-next">Copy next</button>
      </div>

      <h2 class="section-label">Chain</h2>
      <div class="table-scroll">
        <table class="tier-table">
          <caption>Prompt chain steps, tracks, and next actions</caption>
          <thead>
            <tr><th scope="col">Step</th><th scope="col">Purpose</th><th scope="col">Track</th><th scope="col">Next</th></tr>
          </thead>
          <tbody>
            {chain_rows}
          </tbody>
        </table>
      </div>

      <h2 class="section-label" id="track-a">Track A</h2>
      <p class="section-note">
        Required. Dimension profile swaps topic vocabulary; it does not fork
        the process. C-attacks collects published ATLAS, OWASP, BIML, and
        related-paper classes for that topic so coverage claims can be scored
        against omitted rows. Claims outside declared topics are Out of
        scope or scope creep.
      </p>
{track_a_html}

      <h2 class="section-label" id="track-b">Track B (optional)</h2>
      <p class="section-note">
        Runs after C-score (and after C-verify when verification is on) and
        before C-qa when <code>srf_inputs</code> is in the first message.
        Assigns layer and one persona from injected registries. Shared is not
        a final answer.
      </p>
{track_b_html}

      <h2 class="section-label" id="track-c">Track C (optional)</h2>
      <p class="section-note">
        Runs after Track B when <code>vertical_source_rows</code> is in the
        first message. Joins injected vertical obligations. Those schemas are
        independently proposed extensions to CoSAI SRF v1.0.
      </p>
{track_c_html}

      <h2 class="section-label" id="export-report">Export the report</h2>
      <p class="section-note">
        A chain run replies with the markdown report only. Save that reply as
        a <code>.md</code> file. C-report authors the document once. C-export-md
        copies it. C-export-json is optional for machine eval. Exports do not
        re-author judgment.
      </p>
{export_html}

      <h2 class="section-label">Evaluation baseline</h2>
      <p class="section-note">
        Gold fixture and schema checks live in
        <code>eval/claims-test/</code>. A claim that Track A beats zero-shot
        stays open until a second fixture and a human review of suggestion
        packets exist. Machine scores:
        <code>python3 eval/claims-test/run_eval.py --write-gold-echo</code>
        then
        <code>python3 eval/claims-test/run_eval.py --pred eval/claims-test/runs/gold-echo</code>.
      </p>
{baseline_html}

      <h2 class="section-label">Output schema</h2>
      <p class="section-note">
        Select the schema by mode. Version 1.0 (verification off):
        <a href="/eval/claims-test/schema.json">eval/claims-test/schema.json</a>.
        Version 1.1 (verification on):
        <a href="/eval/claims-test/schema-v1.1.json">eval/claims-test/schema-v1.1.json</a>.
        Both locations are first-class. The gold draft is an agent-identity
        fixture under
        <code>eval/claims-test/gold/agent-identity-draft/</code>.
      </p>
    </main>
    <site-footer></site-footer>
    <script>
      const CT_STORAGE = 'srf.ct.lastPrompt';
      const CT_STEPS = {js_steps(pack)};

      function stepById(id) {{
        return CT_STEPS.find((s) => s.id === id) || null;
      }}
      function titleOf(id) {{
        const s = stepById(id);
        if (s) return s.title;
        return CT_TITLES[id] || id;
      }}
      function nextId(id) {{
        if (!id) return 'C-intake';
        const s = stepById(id);
        if (!s) return null;
        return s.next || s.optional_next || null;
      }}
      function markChain(lastId) {{
        document.querySelectorAll('.prompt-block').forEach((el) => {{
          el.classList.remove('is-last-copied', 'is-next');
        }});
        const lastLabel = document.getElementById('chain-last');
        const nextLabel = document.getElementById('chain-next');
        const copyNextBtn = document.getElementById('chain-copy-next');
        if (!lastLabel || !nextLabel || !copyNextBtn) return;
        const nxt = nextId(lastId);
        if (lastId) {{
          const lastEl = document.getElementById(lastId + '-block');
          if (lastEl) lastEl.classList.add('is-last-copied');
          lastLabel.textContent = lastId + ' (' + titleOf(lastId) + ')';
        }} else {{
          lastLabel.textContent = 'none';
        }}
        if (nxt) {{
          const nextEl = document.getElementById(nxt + '-block');
          if (nextEl) nextEl.classList.add('is-next');
          const step = lastId && stepById(lastId);
          const optional = step && step.optional_next;
          let suffix = '';
          if (optional) {{
            suffix += ', optional route ' + optional + ' (' + titleOf(optional) + ')';
          }}
          nextLabel.textContent = nxt + ' (' + titleOf(nxt) + ')' + suffix;
          copyNextBtn.hidden = false;
        }} else {{
          nextLabel.textContent = 'none; the chain ends here';
          copyNextBtn.hidden = true;
        }}
      }}
      function togglePrompt(blockId, btn) {{
        const block = document.getElementById(blockId);
        if (!block) return;
        const collapsed = block.classList.toggle('is-collapsed');
        btn.textContent = collapsed ? 'Show' : 'Hide';
        btn.setAttribute('aria-expanded', String(!collapsed));
      }}
      function copyPrompt(blockId, btn) {{
        const pre = document.querySelector('#' + blockId + ' pre');
        if (!pre) return;
        const id = blockId.replace(/-block$/, '');
        navigator.clipboard.writeText(pre.textContent).then(() => {{
          try {{ localStorage.setItem(CT_STORAGE, id); }} catch (err) {{}}
          markChain(id);
          btn.textContent = 'Copied';
          btn.classList.add('prompt-block__copy--copied');
          setTimeout(() => {{
            btn.textContent = 'Copy';
            btn.classList.remove('prompt-block__copy--copied');
          }}, 2000);
        }});
      }}
      function copyNext() {{
        let last = null;
        try {{ last = localStorage.getItem(CT_STORAGE); }} catch (err) {{}}
        const nxt = nextId(last);
        if (!nxt) return;
        const block = document.getElementById(nxt + '-block');
        const btn = block && block.querySelector('.prompt-block__copy');
        if (!block || !btn) return;
        if (block.classList.contains('is-collapsed')) {{
          const tog = block.querySelector('.prompt-block__toggle');
          if (tog) togglePrompt(nxt + '-block', tog);
        }}
        copyPrompt(nxt + '-block', btn);
        block.scrollIntoView({{ block: 'center' }});
      }}
      function copyShortcut(btn) {{
        const preId = btn.getAttribute('data-shortcut-target');
        const pre = preId && document.getElementById(preId);
        if (!pre || !btn) return;
        const original = btn.getAttribute('data-copy-label') || btn.textContent;
        navigator.clipboard.writeText(pre.textContent).then(() => {{
          btn.textContent = 'Copied';
          btn.classList.add('is-copied');
          setTimeout(() => {{
            btn.textContent = original;
            btn.classList.remove('is-copied');
          }}, 2000);
        }});
      }}
      function openHashDetails() {{
        const id = (location.hash || '').replace(/^#/, '');
        if (!id) return;
        const el = document.getElementById(id);
        if (!el) return;
        const details = el.closest('details');
        if (details) details.open = true;
      }}
      document.addEventListener('DOMContentLoaded', () => {{
        const copyNextBtn = document.getElementById('chain-copy-next');
        if (copyNextBtn) copyNextBtn.addEventListener('click', copyNext);
        document.querySelectorAll('[data-shortcut-target]').forEach((btn) => {{
          btn.addEventListener('click', () => copyShortcut(btn));
        }});
        let last = null;
        try {{ last = localStorage.getItem(CT_STORAGE); }} catch (err) {{}}
        markChain(last);
        openHashDetails();
      }});
      window.addEventListener('hashchange', openHashDetails);
    </script>
  </body>
</html>
"""
    pin = inject_url_state.file_pin(str(REPO / "shared" / "url-state.js"))
    html_out = inject_url_state.transform(html_out, pin)
    errors: list[str] = []
    for tok in REQUIRED_STYLE_TOKENS:
        if tok not in html_out:
            errors.append(f"generator output missing required style token: {tok}")
    if not OUT.is_file():
        errors.append(f"missing committed page: {OUT}")
    else:
        committed = OUT.read_text(encoding="utf-8")
        if strip_social_block(committed) != strip_social_block(html_out):
            errors.append(
                "assess/claims-test/index.html differs from build_page.py "
                "(comparison excludes the social:meta block; re-run build_page.py and "
                "build/inject_social_metadata.py)"
            )
        for tok in REQUIRED_STYLE_TOKENS:
            if tok not in committed:
                errors.append(f"committed index.html missing required style token: {tok}")

    if args.check:
        if errors:
            print("FAILED")
            for err in errors:
                print(" -", err)
            sys.exit(1)
        print("ok")
        return

    if errors:
        print("WARNING: committed page drift before write:")
        for err in errors:
            print(" -", err)

    OUT.write_text(html_out, encoding="utf-8")
    print(f"Wrote {OUT}")


if __name__ == "__main__":
    main()
