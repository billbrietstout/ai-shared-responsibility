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
from urllib.parse import urlsplit

from obligation_kind import requirement_lifecycle_marker
from s87_external_link_utils import add_external_link_rel

ROOT = Path(__file__).resolve().parents[1]
THREATS_PATH = ROOT / "data" / "threats.json"
PAGE_PATH = ROOT / "framework" / "attack-inventory" / "index.html"
PERSONAS_PATH = ROOT / "data" / "personas.json"
HIERARCHY_PATH = ROOT / "data" / "moral-regulatory-hierarchy.json"
REGULATIONS_PATH = ROOT / "data" / "regulations.json"
IDS_PATH = ROOT / "ids.json"
START = "<!-- threat-entries:start -->"
END = "<!-- threat-entries:end -->"

LAYERS = (
    ("L1", "L1 AI Business & Usage"),
    ("L2", "L2 AI Information"),
    ("L3", "L3 AI Application"),
    ("L4", "L4 AI Platform"),
    ("L5", "L5 AI Model Provider"),
)
MODELS = ("AI-SaaS", "AI-PaaS", "Agent-PaaS", "IaaS")

SITE_BADGE = "Site-defined risk"
SITE_SENTENCE = (
    "aisharedresponsibility.com defined this risk for its Shared Responsibility "
    "Framework (SRF). It is not an identifier from an external threat catalog."
)
LABEL_BADGE = "Site label, source cited"
LABEL_SENTENCE = (
    "This site wrote the label. The threat it describes comes from the source cited below."
)
CROSSWALK_HEADING = "Related taxonomy crosswalk (not a definition of this ID)"
DRIVERS_HEADING = "Regulatory and control drivers"
SOURCE_TYPE = {
    "binding": "Binding law or rule",
    "voluntary_standard": "Voluntary standard or guidance",
}
MAPPING_METHOD = {
    "derived_via_control": "linked through a control",
    "named_citation": "named citation",
    "official_text": "official text",
}
RELATIONSHIP_LABEL = {
    "exact_definition": "exact definition",
    "related": "related",
    "partial_overlap": "partial overlap",
    "nearest_available": "nearest available",
}
SCOPE_NOTES = {
    ("unregisteredclinicalplatform", "onc-hti-1.g10"): (
        "Module registration capability with the authorization server under "
        "45 CFR 170.315(g)(10)(iii); publicly accessible API documentation under "
        "45 CFR 170.315(g)(10)(viii)(B)."
    ),
    ("unregisteredclinicalplatform", "onc-hti-1.d2"): (
        "Audit logging only; supplies no registration evidence."
    ),
}
# Template wording only. It is not stored on a threat record.
NOT_RECORDED = "Not recorded"
SPELLING = (
    "ID means identifier. AI means artificial intelligence. "
    "One rationale on this page uses APIs for application programming interfaces. "
    "Site ID entries cite a related row in the Massachusetts Institute of Technology (MIT) "
    "AI Risk Repository. That row is not a definition of the identifier. "
    "Original-source entries name the Open Worldwide Application Security Project (OWASP), "
    "including OWASP generative artificial intelligence data security (DSGAI), "
    "the National Security Agency (NSA), or the National Institute of Standards and Technology (NIST)."
)

_CONTEXT = None



HTI5_REMOVED_MARKER = "Removed effective December 28, 2026 (HTI-5, 91 FR 67916)"
HTI5_REVISED_MARKER = "Revised effective December 28, 2026 (HTI-5, 91 FR 67916)"
HTI5_REQUIREMENT_MARKERS = {
    "onc-hti-1.b11-iv": HTI5_REMOVED_MARKER,
    "onc-hti-1.b11-v": HTI5_REMOVED_MARKER,
    "onc-hti-1.b11-vi": HTI5_REMOVED_MARKER,
    "onc-hti-1.b11-ii": HTI5_REVISED_MARKER,
    "onc-hti-1.b11-iii": HTI5_REVISED_MARKER,
}


def fail(message):
    print(message, file=sys.stderr)
    raise SystemExit(1)


def esc(value, quote=False):
    return html.escape("" if value is None else str(value), quote=quote)


def is_safe_href(value):
    """Allow only HTTPS addresses, same-site absolute paths, and fragments."""
    if not isinstance(value, str) or not value or value != value.strip():
        return False
    if any(ord(char) < 0x20 or char == "\\" for char in value):
        return False
    if value.startswith("#"):
        return True
    if value.startswith("/") and not value.startswith("//"):
        return True
    try:
        parsed = urlsplit(value)
        return (
            parsed.scheme.lower() == "https"
            and bool(parsed.hostname)
            and parsed.username is None
            and parsed.password is None
        )
    except ValueError:
        return False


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
    if not is_safe_href(url):
        fail(f"{record['id']}: original source has an unsafe source.url")
    pairs.append(("Web address", f'<a href="{esc(url, True)}">{esc(url)}</a>'))
    if source.get("retrieved"):
        pairs.append(("Retrieved", esc(long_date(source["retrieved"]))))
    return "<h4>Original source</h4>\n" + definition_rows(pairs)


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
        if not is_safe_href(path):
            fail(f"{record['id']}: related threat {related_id} has an unsafe site_entry.path")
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
            if not is_safe_href(path):
                fail(f"{record['id']}: related risk {risk_id} has an unsafe site_entry.path")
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
        label_clause = "1 is a site label for a threat described in a cited source (NSA, NIST, or a published paper)"
    else:
        label_clause = (
            f"{site_label} are site labels for threats described in a cited source (NSA, NIST, or a published paper)"
        )
    if site_draft == 1:
        draft_clause = "1 is a site-defined risk"
    else:
        draft_clause = f"{site_draft} are site-defined risks"
    return (
        f"This section lists the {total} threat IDs that the Red Team Scoping tool uses. "
        f"{catalog_clause}. {label_clause}. {draft_clause}."
    )


def load_context():
    global _CONTEXT
    if _CONTEXT is not None:
        return _CONTEXT
    personas = {
        row["id"]: row["name"]
        for row in json.loads(PERSONAS_PATH.read_text(encoding="utf-8")).get("personas") or []
    }
    requirements = {
        row["id"]: row
        for row in json.loads(HIERARCHY_PATH.read_text(encoding="utf-8")).get("requirements") or []
    }
    regulations = {
        row["id"]: row
        for row in json.loads(REGULATIONS_PATH.read_text(encoding="utf-8")).get("items") or []
    }
    controls = {
        row["id"]: row
        for row in json.loads(IDS_PATH.read_text(encoding="utf-8")).get("ids") or []
        if str(row.get("id") or "").startswith("srf.control.")
    }
    _CONTEXT = {
        "personas": personas,
        "requirements": requirements,
        "regulations": regulations,
        "controls": controls,
    }
    return _CONTEXT


def site_rationale(record):
    text = record.get("layer_rationale_short")
    if not isinstance(text, str) or not text.strip():
        fail(f"{record['id']}: site-defined risk is missing layer_rationale_short")
    return text.strip()


def basis_block(record):
    origin = record.get("site_defined_risk") or {}
    if origin.get("label") != SITE_BADGE:
        fail(f"{record['id']}: site_defined_risk.label must be Site-defined risk")
    purpose = origin.get("purpose") or ""
    if not purpose or re.search(r"\bdraft\b", purpose, re.I):
        fail(f"{record['id']}: site_defined_risk.purpose is missing or contains draft")
    evidence = origin.get("evidence") or []
    if not evidence:
        fail(f"{record['id']}: site_defined_risk.evidence is empty")
    authored = origin.get("authored_on") or ""
    pairs = [
        ("Defined by", esc(f"{origin.get('drafted_by') or ''} on {long_date(authored)}.")),
        ("Purpose", esc(purpose)),
    ]
    links = []
    for item in evidence:
        url = item.get("url") or ""
        label = item.get("label") or ""
        if not is_safe_href(url) or not label:
            fail(f"{record['id']}: evidence entry is missing an https URL or label")
        links.append(f'<a href="{esc(url, True)}">{esc(label)}</a>')
    pairs.append(("Evidence", "; ".join(links)))
    return "<h4>Basis</h4>\n" + definition_rows(pairs)


def obligation_line(record, link, ctx):
    req_id = link.get("requirement")
    req = ctx["requirements"].get(req_id)
    if not req or not req.get("url"):
        fail(f"{record['id']}: obligation {req_id} does not resolve with a URL")
    if not is_safe_href(req["url"]):
        fail(f"{record['id']}: obligation {req_id} has an unsafe URL")
    instrument = ctx["regulations"].get(req.get("instrument"))
    if not instrument or not instrument.get("source_kind"):
        fail(f"{record['id']}: obligation {req_id} has no regulations.json source_kind")
    source_kind = instrument["source_kind"]
    source_label = SOURCE_TYPE.get(source_kind)
    if not source_label:
        fail(f"{record['id']}: unsupported source_kind {source_kind} on {req_id}")
    method = MAPPING_METHOD.get(link.get("basis"))
    if not method:
        fail(f"{record['id']}: unsupported obligation basis {link.get('basis')}")
    short = instrument.get("short") or instrument.get("name") or req.get("instrument")
    citation = req.get("citation") or ""
    title = req.get("title") or ""
    text = f"{short}, {citation}: {title} ({source_label}; {method})"
    marker = requirement_lifecycle_marker(req, HTI5_REQUIREMENT_MARKERS)
    if marker:
        text = f"{text} [{marker}]"
    href = req["url"]
    line = f'<a href="{esc(href, True)}">{esc(text)}</a>'
    note = SCOPE_NOTES.get((record["id"], req_id))
    if note:
        line += " " + esc(note)
    return "<li>" + line + "</li>"


def cited_provision_line(item):
    if not is_safe_href(item.get("url")):
        fail("cited provision has an unsafe URL")
    text = (
        "Cited provision (not a linked obligation): ONC, "
        f"{item['citation']}, {item['title']} (Binding law or rule; {item['regulated_actor']}). "
        f"{item['scope_note']}"
    )
    return (
        "<li><a href=\"" + esc(item["url"], True) + "\">" + esc(text) + "</a></li>"
    )


def control_href(control_id):
    parts = control_id.split(".")
    if len(parts) != 4 or parts[0] != "srf" or parts[1] != "control":
        fail(f"control id {control_id} is not srf.control.<vertical>.<id>")
    vertical, short = parts[2], parts[3]
    if vertical == "common":
        return f"/tools/relationship-map/#state=control={short}"
    return f"/{vertical}/controls/#{short}"


def drivers_block(record, ctx):
    items = []
    for link in record.get("obligations") or []:
        items.append(obligation_line(record, link, ctx))
    for item in record.get("cited_provisions") or []:
        items.append(cited_provision_line(item))
    if items:
        obligations = "<ul class=\"threat-drivers\">\n" + "\n".join(items) + "\n</ul>"
    else:
        obligations = "<p class=\"threat-drivers\">None linked.</p>"
    controls = record.get("related_controls") or []
    control_items = []
    for control_id in controls:
        if control_id not in ctx["controls"]:
            fail(f"{record['id']}: control {control_id} is not in ids.json")
        href = control_href(control_id)
        short = control_id.split(".")[-1]
        control_items.append(
            "<li><a href=\"" + esc(href, True) + "\"><code>" + esc(short) + "</code></a></li>"
        )
    if control_items:
        controls_html = "<ul class=\"threat-drivers\">\n" + "\n".join(control_items) + "\n</ul>"
    else:
        controls_html = "<p class=\"threat-drivers\">None linked.</p>"
    return (
        f"<h4>{esc(DRIVERS_HEADING)}</h4>\n"
        "<p class=\"threat-drivers__label\">Obligations</p>\n"
        f"{obligations}\n"
        "<p class=\"threat-drivers__label\">Controls</p>\n"
        f"{controls_html}"
    )


def roca_block(record, ctx):
    lines = ["ROCA chain: risk, obligation, control, accountable persona."]
    if not record.get("obligations"):
        lines.append("Gap: no obligation linked.")
    related = record.get("related_controls") or []
    accountability = record.get("accountability") or {}
    flagged = [
        model for model in MODELS
        if isinstance(accountability.get(model), dict)
        and accountability[model].get("no_linked_control_in_model")
    ]
    if not related:
        lines.append("Gap: no control linked in any operating model.")
    elif len(flagged) == len(MODELS):
        lines.append("Gap: no linked control in any operating model.")
    else:
        for model in flagged:
            lines.append(f"Gap: no linked control in {model}.")
    persona_bits = []
    for model in MODELS:
        cell = accountability.get(model) or {}
        persona_id = cell.get("accountable_persona")
        if not persona_id:
            continue
        name = ctx["personas"].get(persona_id)
        if not name:
            fail(f"{record['id']}: persona {persona_id} is not in data/personas.json")
        persona_bits.append(f"{model}: {name}")
    if persona_bits:
        lines.append(
            "Accountable persona (legacy derived summary, not authoritative): "
            + "; ".join(persona_bits)
            + "."
        )
    items = "\n".join(f"<li>{esc(line)}</li>" for line in lines)
    return "<h4>ROCA status</h4>\n<ul class=\"threat-roca\">\n" + items + "\n</ul>"


def crosswalk_block(record):
    entries = record.get("taxonomy_crosswalk") or []
    if not entries:
        fail(f"{record['id']}: taxonomy_crosswalk is missing")
    parts = [f"<h4>{esc(CROSSWALK_HEADING)}</h4>"]
    for entry in entries:
        rel = entry.get("relationship")
        fallback = entry.get("fallback_url") or ""
        if (
            not is_safe_href(fallback)
            or not fallback.endswith("#Domain-Taxonomy-of-AI-Risks")
        ):
            fail(f"{record['id']}: fallback_url is missing the Domain Taxonomy anchor")
        if rel == "no_suitable_match":
            reason = entry.get("reason") or ""
            if not reason or entry.get("subdomain_code") is not None or entry.get("url") is not None:
                fail(f"{record['id']}: no_suitable_match crosswalk is incomplete")
            parts.append(
                '<p class="threat-crosswalk">MIT AI Risk Repository V5 (Domain Taxonomy v1): '
                "no suitable match. " + esc(reason) + "</p>"
            )
        else:
            url = entry.get("url") or ""
            if not is_safe_href(url) or not url.endswith("edit?gid=1760303638"):
                fail(f"{record['id']}: crosswalk URL must end with edit?gid=1760303638")
            label = RELATIONSHIP_LABEL.get(rel)
            if not label:
                fail(f"{record['id']}: unknown crosswalk relationship {rel}")
            text = (
                "MIT AI Risk Repository V5 (Domain Taxonomy v1), Subdomain "
                f"{entry.get('subdomain_code')} {entry.get('subdomain_name')}"
            )
            parts.append(
                f'<p class="threat-crosswalk"><a href="{esc(url, True)}">{esc(text)}</a> '
                f"{esc(label)}</p>"
            )
        parts.append(
            '<p class="threat-crosswalk"><a href="' + esc(fallback, True) +
            '">Repository site: Domain Taxonomy section</a></p>'
        )
    return "\n".join(parts)


def catalog_entry_html(record, by_id, page_ids):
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
    if mode == "link-labelled":
        parts.append(badge(LABEL_BADGE, LABEL_SENTENCE))
    parts.append(definition_rows(pairs))
    if mode in ("link", "link-labelled"):
        parts.append(original_source(record))
    else:
        fail(f"{record['id']}: no page treatment for link_mode {mode}")
    if record.get("scope_qualification"):
        parts.append(
            "<h4>Basis</h4>\n<p class=\"threat-basis\">"
            + esc(record.get("scope_qualification"))
            + " Site interpretation.</p>"
        )
    scenarios = record.get("test_scenarios") or []
    if scenarios:
        items = []
        for scenario in scenarios:
            label = "site-defined"
            if scenario.get("provenance") == "published_source":
                cites = scenario.get("citations") or []
                label = "; ".join(cites) if cites else "published source"
            line = esc(scenario.get("text") or "") + " (" + esc(label) + ")"
            if scenario.get("related_context"):
                line += " Related context (not a direct source): " + esc(scenario["related_context"])
            if scenario.get("site_extension"):
                line += " " + esc(scenario["site_extension"])
            items.append("<li>" + line + "</li>")
        parts.append("<h4>Test scenarios</h4>\n<ol class=\"threat-scenarios\">\n" + "\n".join(items) + "\n</ol>")
        if record.get("pass_fail_rule"):
            parts.append("<p class=\"threat-pass-fail\">" + esc(record["pass_fail_rule"]) + "</p>")
        if record.get("observed_continuation_rule"):
            parts.append("<p class=\"threat-observed\">" + esc(record["observed_continuation_rule"]) + "</p>")
    risks = related_risks_line(record, by_id, page_ids)
    if risks:
        parts.append(risks)
    related = related_threats(record, by_id)
    if related:
        parts.append(related)
    parts.append("</article>")
    return "\n".join(parts)


def site_entry_html(record, by_id, page_ids, ctx):
    pairs = [
        ("Impact", esc(recorded_value(record.get("impact")))),
        ("Attack surface", esc(recorded_value(record.get("attack_surface")))),
        ("Primary layer", esc(record.get("srf_layer") or "")),
        ("Affected layers", esc(", ".join(record.get("affected_layers") or []))),
        ("Why this layer", esc(site_rationale(record))),
    ]
    parts = [
        f'<article class="threat-entry" id="{esc(record["id"], True)}">',
        f'<h3 class="threat-entry__name">{esc(record.get("name") or "")}</h3>',
        f'<p class="threat-entry__id"><code>{esc(record["id"])}</code></p>',
        badge(SITE_BADGE, SITE_SENTENCE),
        basis_block(record),
        definition_rows(pairs),
        drivers_block(record, ctx),
        roca_block(record, ctx),
        crosswalk_block(record),
    ]
    risks = related_risks_line(record, by_id, page_ids)
    if risks:
        parts.append(risks)
    related = related_threats(record, by_id)
    if related:
        parts.append(related)
    parts.append("</article>")
    return "\n".join(parts)


def entry_html(record, by_id, page_ids, ctx):
    mode = record["source"]["link_mode"]
    if mode == "site-entry-labelled":
        return site_entry_html(record, by_id, page_ids, ctx)
    return catalog_entry_html(record, by_id, page_ids)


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
    ctx = load_context()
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
            lines.append(entry_html(record, by_id, page_ids, ctx))
        lines.append("</div>")
    return add_external_link_rel("\n".join(lines))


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
