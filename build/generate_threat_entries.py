#!/usr/bin/env python3
"""Write the threat-id section on the Attack Inventory page.

Reads data/threats.json and rewrites only the region between
<!-- threat-entries:start --> and <!-- threat-entries:end --> in
framework/attack-inventory/index.html. The entries are static HTML.
This script does not draw them with a browser script.

Usage:
    python3 build/generate_threat_entries.py
    python3 build/generate_threat_entries.py --check
"""

import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
THREATS_PATH = ROOT / "data" / "threats.json"
PAGE_PATH = ROOT / "framework" / "attack-inventory" / "index.html"
START = "<!-- threat-entries:start -->"
END = "<!-- threat-entries:end -->"

LAYERS = (
    ("L1", "L1 AI Business & Usage"),
    ("L2", "L2 AI Information"),
    ("L3", "L3 AI Application"),
    ("L4", "L4 AI Platform"),
    ("L5", "L5 AI Model Provider"),
)

DRAFT_BADGE = "Site draft ID"
DRAFT_SENTENCE = (
    "aisharedresponsibility.com created this ID for its draft Shared Responsibility "
    "Framework (SRF). It has no official source. It is not from the Coalition for "
    "Secure AI (CoSAI), the Open Worldwide Application Security Project (OWASP) or "
    "any other standards body."
)
LABEL_BADGE = "Site label, source cited"
LABEL_SENTENCE = (
    "This site wrote the label. The threat it describes comes from the source cited below."
)
MIT_HEADING = "Related entry in another taxonomy (not a definition of this ID)"
# Template wording only. It is not stored on a threat record.
NOT_RECORDED = "Not recorded"
SPELLING = (
    "ID means identifier. AI means artificial intelligence. "
    "One rationale on this page uses APIs for application programming interfaces. "
    "Draft entries cite a related row in the Massachusetts Institute of Technology (MIT) "
    "AI Risk Repository. That row is not a definition of the identifier. "
    "Original-source entries name the Open Worldwide Application Security Project (OWASP), "
    "including OWASP generative artificial intelligence data security (DSGAI), "
    "the National Security Agency (NSA), or the National Institute of Standards and Technology (NIST)."
)


def fail(message):
    print(message, file=sys.stderr)
    raise SystemExit(1)


def esc(value, quote=False):
    return html.escape("" if value is None else str(value), quote=quote)


def recorded_value(value):
    """Use NOT_RECORDED when Impact or Attack surface was not supplied."""
    text = "" if value is None else str(value)
    if text.strip() == "":
        return NOT_RECORDED
    return text


def month_name(number):
    names = (
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
    )
    if number < 1 or number > 12:
        fail(f"month {number} is outside 1 to 12")
    return names[number - 1]


def long_date(iso):
    parts = str(iso).split("-")
    if len(parts) != 3 or not all(part.isdigit() for part in parts):
        fail(f"retrieved date is not YYYY-MM-DD: {iso}")
    year, month, day = (int(part) for part in parts)
    return f"{month_name(month)} {day}, {year}"


def replace_region(text, body):
    pattern = re.compile(
        r"(^[ \t]*)" + re.escape(START) + r"\n.*?\n\1" + re.escape(END),
        re.S | re.M,
    )

    def repl(match):
        pad = match.group(1)
        lines = []
        for line in body.split("\n"):
            lines.append(pad + line if line else "")
        inner = "\n".join(lines)
        return f"{pad}{START}\n{inner}\n{pad}{END}"

    new, count = pattern.subn(repl, text, count=1)
    if count != 1:
        fail(f"{PAGE_PATH.name} is missing the threat-entries markers")
    return new


def definition_rows(pairs):
    rows = []
    for label, value in pairs:
        rows.append(f"<dt>{esc(label)}</dt>")
        rows.append(f"<dd>{value}</dd>")
    return "<dl>\n" + "\n".join(rows) + "\n</dl>"


def badge(title, sentence):
    return (
        f'<p class="threat-badge">{esc(title)}</p>\n'
        f'<p class="threat-badge__note">{esc(sentence)}</p>'
    )


def original_source(record):
    source = record["source"]
    pairs = [("Authority", esc(source.get("authority") or ""))]
    if source.get("external_id"):
        pairs.append(("External identifier", f"<code>{esc(source['external_id'])}</code>"))
    if source.get("catalog_version"):
        pairs.append(("Catalog version", esc(source["catalog_version"])))
    url = source.get("url")
    if not url:
        fail(f"{record['id']}: original source is missing source.url")
    pairs.append(("Web address", f'<a href="{esc(url, True)}">{esc(url)}</a>'))
    if source.get("retrieved"):
        pairs.append(("Retrieved", esc(long_date(source["retrieved"]))))
    return "<h4>Original source</h4>\n" + definition_rows(pairs)


def mit_block(record):
    text = ((record.get("mappings") or {}).get("mit_ai_risk_repository")) or ""
    url = record.get("source_url") or ""
    if not text or not url.startswith("https://"):
        fail(f"{record['id']}: draft entry is missing the MIT taxonomy string or source_url")
    line = "MIT AI Risk Repository: " + text
    return (
        f"<h4>{esc(MIT_HEADING)}</h4>\n"
        f'<p class="threat-mit"><a href="{esc(url, True)}">{esc(line)}</a></p>'
    )


def related_threats(record, by_id):
    related = record.get("related_threats") or []
    if not related:
        return ""
    items = []
    for related_id in related:
        other = by_id.get(related_id)
        entry = (other or {}).get("site_entry") or {}
        path = entry.get("path")
        if not other or not path:
            fail(f"{record['id']}: related threat {related_id} has no stored site_entry.path")
        items.append(
            "<li><a href=\"" + esc(path, True) + "\">" + esc(other["name"]) +
            "</a> (<code>" + esc(related_id) + "</code>)</li>"
        )
    return "<h4>Related threats</h4>\n<ul class=\"threat-related\">\n" + "\n".join(items) + "\n</ul>"


def related_risks_line(record, by_id, page_ids):
    related = record.get("related_risks") or []
    if not related:
        return ""
    parts = []
    for risk_id in related:
        other = by_id.get(risk_id)
        entry = (other or {}).get("site_entry") or {}
        path = entry.get("path")
        if risk_id in page_ids and other and path:
            parts.append(
                '<a href="' + esc(path, True) + '"><code>' + esc(risk_id) + "</code></a>"
            )
        else:
            parts.append("<code>" + esc(risk_id) + "</code>")
    return "<p>Related risks: " + ", ".join(parts) + "</p>"


def threat_provenance_counts(threats):
    modes = {}
    for record in threats:
        mode = record["source"]["link_mode"]
        modes[mode] = modes.get(mode, 0) + 1
    total = len(threats)
    catalog = modes.get("link", 0)
    site_label = modes.get("link-labelled", 0)
    site_draft = modes.get("site-entry-labelled", 0)
    if catalog + site_label + site_draft != total:
        fail(f"intro counts do not cover every record: {modes}")
    return total, catalog, site_label, site_draft


def threat_ids_intro(total, catalog, site_label, site_draft):
    if catalog == 1:
        catalog_clause = "1 comes from published catalogs and links to its original source"
    else:
        catalog_clause = (
            f"{catalog} come from published catalogs and link to their original source"
        )
    if site_label == 1:
        label_clause = "1 is a site label for a threat described in a cited source (NSA or NIST)"
    else:
        label_clause = (
            f"{site_label} are site labels for threats described in a cited source (NSA or NIST)"
        )
    if site_draft == 1:
        draft_clause = (
            "1 is a site draft ID, which this site created and which has no official source"
        )
    else:
        draft_clause = (
            f"{site_draft} are site draft IDs, which this site created and which have no "
            "official source"
        )
    return (
        f"This section lists the {total} threat IDs that the Red Team Scoping tool uses. "
        f"{catalog_clause}. {label_clause}. {draft_clause}."
    )


def entry_html(record, by_id, page_ids):
    mode = record["source"]["link_mode"]
    pairs = [
        ("Impact", esc(recorded_value(record.get("impact")))),
        ("Attack surface", esc(recorded_value(record.get("attack_surface")))),
        ("Primary layer", esc(record.get("srf_layer") or "")),
        ("Affected layers", esc(", ".join(record.get("affected_layers") or []))),
    ]
    rationale = record.get("layer_rationale")
    if rationale:
        pairs.append(("Why this layer", esc(rationale)))
    parts = [
        f'<article class="threat-entry" id="{esc(record["id"], True)}">',
        f'<h3 class="threat-entry__name">{esc(record.get("name") or "")}</h3>',
        f'<p class="threat-entry__id"><code>{esc(record["id"])}</code></p>',
    ]
    if mode == "site-entry-labelled":
        parts.append(badge(DRAFT_BADGE, DRAFT_SENTENCE))
    elif mode == "link-labelled":
        parts.append(badge(LABEL_BADGE, LABEL_SENTENCE))
    parts.append(definition_rows(pairs))
    if mode == "site-entry-labelled":
        parts.append(mit_block(record))
    elif mode in ("link", "link-labelled"):
        parts.append(original_source(record))
    else:
        fail(f"{record['id']}: no page treatment for link_mode {mode}")
    risks = related_risks_line(record, by_id, page_ids)
    if risks:
        parts.append(risks)
    related = related_threats(record, by_id)
    if related:
        parts.append(related)
    parts.append("</article>")
    return "\n".join(parts)


def render(data):
    threats = data["threats"]
    by_id = {}
    for record in threats:
        if record["id"] in by_id:
            fail(f"duplicate threat id {record['id']}")
        by_id[record["id"]] = record
    page_ids = set(by_id)
    grouped = {layer: [] for layer, _name in LAYERS}
    for record in threats:
        layer = record.get("srf_layer")
        if layer not in grouped:
            fail(f"{record['id']}: srf_layer {layer} is outside L1 to L5")
        grouped[layer].append(record)
    total, catalog, site_label, site_draft = threat_provenance_counts(threats)
    intro = threat_ids_intro(total, catalog, site_label, site_draft)
    lines = [
        f'<p class="section__body">{esc(SPELLING)}</p>',
        f'<p class="section__body">{esc(intro)}</p>',
        '<nav class="threat-jump" aria-label="Threat identifiers by layer">',
    ]
    links = []
    for layer, _name in LAYERS:
        count = len(grouped[layer])
        if count == 0:
            fail(f"{layer} has no threat entries")
        links.append(f'<a href="#threat-layer-{layer.lower()}">{esc(layer)} ({count})</a>')
    lines.append('<span aria-hidden="true"> · </span>'.join(links))
    lines.append("</nav>")
    for layer, name in LAYERS:
        records = sorted(grouped[layer], key=lambda record: record["id"])
        lines.append(f'<div class="threat-layer" id="threat-layer-{layer.lower()}">')
        lines.append(
            f'<h3 class="threat-layer__title">{esc(name)} ({len(records)})</h3>'
        )
        for record in records:
            lines.append(entry_html(record, by_id, page_ids))
        lines.append("</div>")
    return "\n".join(lines)


def main():
    check = "--check" in sys.argv
    data = json.loads(THREATS_PATH.read_text(encoding="utf-8"))
    page = PAGE_PATH.read_text(encoding="utf-8")
    updated = replace_region(page, render(data))
    if check:
        if updated != page:
            fail(
                "framework/attack-inventory/index.html threat entries are out of date. "
                "Run python3 build/generate_threat_entries.py"
            )
        print("CHECK OK")
        return
    PAGE_PATH.write_text(updated, encoding="utf-8")
    print(f"Wrote threat entries into {PAGE_PATH.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
