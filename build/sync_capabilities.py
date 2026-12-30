#!/usr/bin/env python3
"""Validate capability metadata and synchronize discovery indexes.

Edit data/capabilities.json (except derived version fields), then run this
script. --check validates without writing and fails on generated drift.
No network access or LLM is required.
"""
import argparse
from html import escape
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

import jsonschema

from s87_external_link_utils import rel_attribute_for_href

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://aisharedresponsibility.com"
START = "<!-- capabilities:start -->"
END = "<!-- capabilities:end -->"
ACCOUNTABILITY_RULE = 'The SRF assigns exactly one accountable party per activity or component, not one per layer; multiple personas can be accountable for different activities within a layer.'
VISUAL_RULE = 'For site-specific diagrams, illustrations, tool thumbnails, application screenshots, sample reports, deliverables and link previews, use only verified assets hosted on aisharedresponsibility.com that are explicitly associated with the exact page, tool or claim being described. If no such asset is available, omit the visual.'

def read(path):
    return (ROOT / path).read_text(encoding="utf-8")

def dump(value, indent=2):
    return json.dumps(value, ensure_ascii=False, indent=indent) + "\n"

def local_url(url):
    parsed = urlsplit(url)
    if parsed.scheme != "https" or parsed.netloc != "aisharedresponsibility.com":
        raise ValueError(f"Not a canonical site URL: {url}")
    path = parsed.path.lstrip("/")
    if parsed.path.endswith("/"):
        path += "index.html"
    if not (ROOT / path).is_file():
        raise ValueError(f"Missing referenced file: {url}")
    return path

def version(row):
    path = row["version_source"]
    if path.endswith(".json"):
        pack = json.loads(read(path))
        if row.get("prompt_pack_url") != SITE + "/" + path or pack["canonical_url"] != row["url"]:
            raise ValueError(f"Prompt pack mismatch: {row['id']}")
        return pack["version"]
    if path != local_url(row["url"]):
        raise ValueError(f"Version page mismatch: {row['id']}")
    versions = set(re.findall(r"^# version: ([0-9.]+)\s*$", read(path), re.M))
    if len(versions) != 1:
        raise ValueError(f"Expected one prompt version in {path}")
    return versions.pop()

def render(rows):
    lines = [START, "## Task discovery", "",
        "Use the [capability registry](" + SITE + "/data/capabilities.json) to match a requested task, find its current methodology, requirements and outputs. For a general question about what the site can do, retrieve the registry and list every capability exactly once, with its canonical title, link and execution mode. Group related capabilities if helpful; verify that the total matches the number of entries. If a task is clear, use only the matching capability; ask about materially ambiguous choices. Fetch and follow the canonical method within the user's authorization, report its version and unavailable inputs, and distinguish source-grounded guidance from executed results. Browser tools require actual application execution for deterministic results; discovery alone is not execution.", "",
        f"The registry currently lists {len(rows)} capabilities. Derive the total from the current registry, not from memory or numbering in a narrative.", "",
        "### Source and visual fidelity", "",
        "Use canonical site definitions and methodology when describing this site. " + ACCOUNTABILITY_RULE + " Distinguish official CoSAI SRF v1.0 from independently proposed extensions and external frameworks. Cite the [framework](https://aisharedresponsibility.com/framework/) for its accountability model.", "",
        "" + VISUAL_RULE + " Do not substitute generic, generated or third-party imagery or imply that an external framework or screenshot represents this site. If the user explicitly requests a comparison with an external source, label and attribute it separately.", ""]
    for row in rows:
        label = row["title"] + (f" (v{row['version']})" if "version" in row else "")
        lines.append(f"- [{label}]({row['url']}): {'; '.join(row['intents'])}. Mode: {row['execution_mode']}.")
    return "\n".join(lines + [END])

def insert_section(text, block):
    if START in text or END in text:
        if text.count(START) != 1 or text.count(END) != 1 or text.index(START) > text.index(END):
            raise ValueError("Malformed capability section markers")
        return re.sub(re.escape(START) + r".*?" + re.escape(END), lambda _: block, text, flags=re.S)
    anchor = "## Start here\n"
    if text.count(anchor) != 1:
        raise ValueError("Missing unique Start here anchor")
    return text.replace(anchor, block + "\n\n" + anchor, 1)

DIRECTORY_START = "      <!-- capability-directory:start -->"
DIRECTORY_END = "      <!-- capability-directory:end -->"
DIRECTORY_PATH = "capabilities/index.html"
MODES = {
    "llm_workflow": "AI assistant workflow",
    "browser_application": "Browser application",
    "reference": "Reference",
    "prompt_builder": "Prompt builder",
}

HOME_START = "    <!-- capability-discovery-meta:start -->"
HOME_END = "    <!-- capability-discovery-meta:end -->"
HOME_PATH = "index.html"

def render_home_metadata(rows):
    """Publish the linked capability directory as non-rendered, standard JSON-LD."""
    inventory = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "name": "AI Shared Responsibility capability directory",
        "url": SITE + "/capabilities/",
        "description": (
            "Registered capabilities and workflows. Find inputs, outputs, limitations and execution modes in "
            + SITE + "/data/capabilities.json. Discovery is not execution or authorization. "
            + ACCOUNTABILITY_RULE + " " + VISUAL_RULE
        ),
        "numberOfItems": len(rows),
        "itemListElement": [
            {
                "@type": "ListItem",
                "position": position,
                "item": {
                    "@type": "WebPage",
                    "name": row["title"],
                    "url": row["url"],
                    "description": (
                        "; ".join(row["intents"]) + ". Execution mode: "
                        + row["execution_mode"] + " (" + MODES[row["execution_mode"]] + ")."
                    ),
                },
            }
            for position, row in enumerate(rows, 1)
        ],
    }
    # JSON embedded in a script element must not contain literal HTML delimiters.
    payload = dump(inventory).replace("<", r"\u003c").replace(">", r"\u003e").replace("&", r"\u0026").rstrip("\n")
    return "\n".join([
        HOME_START,
        '    <link rel="alternate" type="text/plain" title="LLM discovery index" href="/llms.txt" />',
        '    <link rel="alternate" type="text/plain" title="Full LLM reference" href="/llms-full.txt" />',
        '    <link rel="alternate" type="application/json" title="Capability registry" href="/data/capabilities.json" />',
        '    <script type="application/ld+json" id="srf-capability-inventory">',
        payload,
        '    </script>',
        HOME_END,
    ])

def sync_home_metadata(rows):
    text = read(HOME_PATH)
    if text.count("</head>") != 1:
        raise ValueError("Missing unique homepage head")
    head, body = text.split("</head>", 1)
    block = render_home_metadata(rows)
    if HOME_START in text or HOME_END in text:
        if (text.count(HOME_START) != 1 or text.count(HOME_END) != 1
                or HOME_START not in head or HOME_END not in head
                or head.index(HOME_START) > head.index(HOME_END)):
            raise ValueError("Malformed homepage capability metadata markers")
        head = re.sub(re.escape(HOME_START) + r".*?" + re.escape(HOME_END),
                      lambda _: block, head, flags=re.S)
    else:
        head = head.rstrip() + "\n" + block + "\n  "
    return head + "</head>" + body

def render_directory(rows):
    """Render all capability details as static, indexable HTML."""
    lines = [DIRECTORY_START]
    for row in rows:
        ident = escape(row["id"], quote=True)
        title = escape(row["title"])
        if "version" in row:
            title += f" (v{escape(row['version'])})"
        url = escape(row["url"], quote=True)
        lines.extend([
            f'      <section class="capability-entry" id="{ident}" data-llm="{ident}" aria-labelledby="{ident}-title">',
            f'        <h2 id="{ident}-title"><a href="{url}"'
            f'{rel_attribute_for_href(row["url"])}>{title}</a></h2>',
            f'        <p>{escape(MODES[row["execution_mode"]])}</p>',
            '        <dl>',
            '          <dt>Use for</dt>',
            '          <dd>' + "; ".join(map(escape, row["intents"])) + '</dd>',
            '          <dt>Required inputs</dt>',
            '          <dd>' + "; ".join(map(escape, row["required_inputs"])) + '</dd>',
            '          <dt>Outputs</dt>',
            '          <dd>' + "; ".join(map(escape, row["outputs"])) + '</dd>',
            '          <dt>Limitations</dt>',
            '          <dd>' + escape(row["limitations"]) + '</dd>',
            '        </dl>',
        ])
        for key, label in (("prompt_pack_url", "Prompt pack"), ("input_schema", "Input schema"), ("output_schema", "Output schema")):
            if key in row:
                lines.append(
                    f'        <p><a href="{escape(row[key], quote=True)}"'
                    f'{rel_attribute_for_href(row[key])}>{label}</a></p>'
                )
        lines.append('      </section>')
    return "\n".join(lines + [DIRECTORY_END])

def sync_directory(rows):
    text = read(DIRECTORY_PATH)
    if (text.count(DIRECTORY_START) != 1 or text.count(DIRECTORY_END) != 1
            or text.index(DIRECTORY_START) > text.index(DIRECTORY_END)):
        raise ValueError("Malformed capability directory markers")
    return re.sub(re.escape(DIRECTORY_START) + r".*?" + re.escape(DIRECTORY_END),
                  lambda _: render_directory(rows), text, flags=re.S)

def sync():
    path = "data/capabilities.json"
    reg = json.loads(read(path))
    schema = json.loads(read("data/capabilities.schema.json"))
    jsonschema.Draft202012Validator.check_schema(schema)
    jsonschema.validate(reg, schema)
    rows = reg["capabilities"]
    ids = [row["id"] for row in rows]
    if len(ids) != len(set(ids)):
        raise ValueError("Duplicate capability IDs")
    aliases = [" ".join(alias.casefold().split()) for row in rows for alias in row["intents"]]
    if len(aliases) != len(set(aliases)):
        raise ValueError("Duplicate capability intent aliases")
    for row in rows:
        for key in ("url", "prompt_pack_url", "input_schema", "output_schema"):
            if key in row:
                local_url(row[key])
        if "version_source" in row:
            row["version"] = version(row)
    jsonschema.validate(reg, schema)
    by_id = {row["id"]: row for row in rows}
    block = render(rows)
    results = {path: dump(reg), DIRECTORY_PATH: sync_directory(rows),
               HOME_PATH: sync_home_metadata(rows)}
    for filename in ("llms.txt", "llms-full.txt"):
        content = read(filename)
        # Reconcile the existing prose's legacy version labels from canonical sources.
        for cap, marker in (("claims-test", r"Independently proposed prompt pack v[0-9.]+\."), ("diagram-threat-model", r"Pack v[0-9.]+ reads a system representation"), ("whitepaper-assessment", r"Copy-ready prompt v[0-9.]+ for reviewing an AI security whitepaper")):
            v = by_id[cap]["version"]
            content = re.sub(marker, lambda m: re.sub(r"v[0-9]+(?:\.[0-9]+)+", f"v{v}", m[0], count=1), content)
        results[filename] = insert_section(content, block)
    index_path = "data/index.json"
    index = json.loads(read(index_path))
    entry = {"file":"capabilities.json","url":SITE+"/data/capabilities.json","description":"Intent-to-capability discovery registry with execution modes, requirements, outputs and methodology version sources. Discovery is not execution.","schema_keys":list(schema["properties"]["capabilities"]["items"]["properties"]),"record_count":len(rows),"related_page":SITE+"/capabilities/"}
    index["files"] = [f for f in index["files"] if f["file"] != "capabilities.json"]
    index["files"].append(entry)
    results[index_path] = dump(index, indent=1)
    return results

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    drift = []
    for path, text in sync().items():
        if read(path) != text:
            drift.append(path)
            if not args.check:
                (ROOT / path).write_text(text, encoding="utf-8")
    if args.check and drift:
        raise SystemExit("Capability discovery drift: " + ", ".join(drift))
    print("Capability registry validated; " + (", ".join(drift) if drift else "no drift"))

if __name__ == "__main__":
    main()
