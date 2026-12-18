#!/usr/bin/env python3
"""Validate capability metadata and synchronize discovery indexes.

Edit data/capabilities.json (except derived version fields), then run this
script. --check validates without writing and fails on generated drift.
No network access or LLM is required.
"""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

import jsonschema

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://aisharedresponsibility.com"
START = "<!-- capabilities:start -->"
END = "<!-- capabilities:end -->"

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
        "Use the [capability registry](" + SITE + "/data/capabilities.json) to match a requested task, find its current methodology, requirements and outputs. If no task is specified, offer relevant capabilities. If a task is clear, use only the matching capability; ask about materially ambiguous choices. Fetch and follow the canonical method within the user's authorization, report its version and unavailable inputs, and distinguish source-grounded guidance from executed results. Browser tools require actual application execution for deterministic results; discovery alone is not execution.", ""]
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
    results = {path: dump(reg)}
    for filename in ("llms.txt", "llms-full.txt"):
        content = read(filename)
        # Reconcile the existing prose's legacy version labels from canonical sources.
        for cap, marker in (("claims-test", r"Independently proposed prompt pack v[0-9.]+\."), ("diagram-threat-model", r"Pack v[0-9.]+ reads a system representation"), ("whitepaper-assessment", r"Copy-ready prompt v[0-9.]+ for reviewing an AI security whitepaper")):
            v = by_id[cap]["version"]
            content = re.sub(marker, lambda m: re.sub(r"v[0-9]+(?:\.[0-9]+)+", f"v{v}", m[0], count=1), content)
        results[filename] = insert_section(content, block)
    index_path = "data/index.json"
    index = json.loads(read(index_path))
    entry = {"file":"capabilities.json","url":SITE+"/data/capabilities.json","description":"Intent-to-capability discovery registry with execution modes, requirements, outputs and methodology version sources. Discovery is not execution.","schema_keys":list(schema["properties"]["capabilities"]["items"]["properties"]),"record_count":len(rows),"related_page":SITE+"/tools/"}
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
