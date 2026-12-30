#!/usr/bin/env python3
"""S29 T-3 and Section 6.2 negative fixtures for origin_class.

Feeds mutated persona data to build/verify_knowledge_layer.py and requires
a non-zero exit. Restores every file from its original bytes.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERIFIER = os.path.join(ROOT, "build", "verify_knowledge_layer.py")
PERSONAS = os.path.join(ROOT, "data", "personas.json")
SCHEMA = os.path.join(ROOT, "schemas", "personas.schema.json")
IDS = os.path.join(ROOT, "ids.json")
FRAMEWORK = os.path.join(ROOT, "export", "framework.json")
NODES = os.path.join(ROOT, "ontology", "nodes.json")
ONTOLOGY = os.path.join(ROOT, "export", "ontology.json")

fail = []
passed = 0


def check(cond, msg, detail=""):
    global passed
    print(("ok  " if cond else "FAIL") + "  " + msg + (("  " + detail[:400]) if (detail and not cond) else ""))
    if cond:
        passed += 1
    else:
        fail.append(msg)


def load(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def run_verifier(env=None, extra_pythonpath=None):
    merged = os.environ.copy()
    if env:
        merged.update(env)
    if extra_pythonpath:
        merged["PYTHONPATH"] = extra_pythonpath + os.pathsep + merged.get("PYTHONPATH", "")
    return subprocess.run(
        [sys.executable, VERIFIER],
        cwd=ROOT,
        env=merged,
        capture_output=True,
        text=True,
    )


class RestoringMutations:
    def __init__(self):
        self.saved = {}

    def snapshot(self, path):
        if path not in self.saved:
            with open(path, "rb") as fh:
                self.saved[path] = fh.read()

    def write_json(self, path, data):
        self.snapshot(path)
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(data, fh, indent=2)
            fh.write("\n")

    def write_text(self, path, text):
        self.snapshot(path)
        with open(path, "w", encoding="utf-8") as fh:
            fh.write(text)

    def restore(self):
        for path, blob in self.saved.items():
            with open(path, "wb") as fh:
                fh.write(blob)
        self.saved.clear()


def expect_fail(name, mutator, extra_pythonpath=None):
    box = RestoringMutations()
    try:
        mutator(box)
        proc = run_verifier(extra_pythonpath=extra_pythonpath)
        out = (proc.stdout or "") + (proc.stderr or "")
        check(proc.returncode != 0, name, out[-800:])
    finally:
        box.restore()


def mutate_persona(box, persona_id, patch, sector=False):
    data = load(PERSONAS)
    key = "sector_specializations" if sector else "personas"
    hit = False
    for rec in data[key]:
        if rec.get("id") == persona_id:
            for field, value in patch.items():
                if value is _DELETE:
                    rec.pop(field, None)
                else:
                    rec[field] = value
            hit = True
            break
    if not hit:
        raise AssertionError("persona not found: " + persona_id)
    box.write_json(PERSONAS, data)


_DELETE = object()


def mutate_role_origin(box, path, role_id, value):
    data = load(path)
    key = "ids" if "ids" in data else ("concepts" if "concepts" in data else "nodes")
    found = False
    for rec in data[key]:
        rid = rec.get("id", "")
        if rid == "srf.role." + role_id or rid.endswith("." + role_id):
            rec["origin_class"] = value
            found = True
            break
    if not found:
        raise AssertionError("role not found in " + path + ": " + role_id)
    box.write_json(path, data)


def main():
    baseline = run_verifier()
    check(baseline.returncode == 0, "unmutated verifier passes", (baseline.stdout or "")[-400:])

    expect_fail(
        "6.2.1 missing origin_class fails",
        lambda box: mutate_persona(box, "data-provider", {"origin_class": _DELETE}),
    )
    expect_fail(
        "T-3 cosai-core in origin_class fails",
        lambda box: mutate_persona(box, "data-provider", {"origin_class": "cosai-core"}),
    )
    expect_fail(
        "6.2.2 proposed-extension in origin_class fails",
        lambda box: mutate_persona(box, "data-provider", {"origin_class": "proposed-extension"}),
    )
    expect_fail(
        "6.2.2 unknown origin_class value fails",
        lambda box: mutate_persona(box, "data-provider", {"origin_class": "not-a-rule-h1-value"}),
    )
    expect_fail(
        "6.2.3 proposed-extension with published_source fails",
        lambda box: mutate_persona(
            box, "sovereign-participant-node", {"origin_class": "published_source"}
        ),
    )
    expect_fail(
        "6.2.4 / T-3 published_source on a specialization fails",
        lambda box: mutate_persona(
            box, "clinical-ai-governance", {"origin_class": "published_source"}, sector=True
        ),
    )
    expect_fail(
        "6.2.5 cosai-core without published_source fails",
        lambda box: mutate_persona(box, "data-provider", {"origin_class": "site_defined"}),
    )
    expect_fail(
        "6.2.6 ids.json origin_class mismatch fails",
        lambda box: mutate_role_origin(box, IDS, "data-provider", "site_defined"),
    )
    expect_fail(
        "6.2.6 export/framework.json origin_class mismatch fails",
        lambda box: mutate_role_origin(box, FRAMEWORK, "data-provider", "site_defined"),
    )
    expect_fail(
        "6.2.6 ontology/nodes.json origin_class mismatch fails",
        lambda box: mutate_role_origin(box, NODES, "data-provider", "site_defined"),
    )
    expect_fail(
        "6.2.6 export/ontology.json origin_class mismatch fails",
        lambda box: mutate_role_origin(box, ONTOLOGY, "data-provider", "site_defined"),
    )
    expect_fail(
        "extension origin_class site_synthesized fails",
        lambda box: mutate_persona(
            box, "sovereign-participant-node", {"origin_class": "site_synthesized"}
        ),
    )
    expect_fail(
        "specialization origin_class site_synthesized fails",
        lambda box: mutate_persona(
            box, "clinical-ai-governance", {"origin_class": "site_synthesized"}, sector=True
        ),
    )
    expect_fail(
        "gutted personas schema fails",
        lambda box: box.write_text(SCHEMA, "{}\n"),
    )
    expect_fail(
        "deleted personas schema fails",
        lambda box: (box.snapshot(SCHEMA), os.remove(SCHEMA)),
    )

    hide = tempfile.mkdtemp(prefix="s73-hide-jsonschema-")
    try:
        with open(os.path.join(hide, "jsonschema.py"), "w", encoding="utf-8") as fh:
            fh.write("raise ImportError('hidden for S29 negative fixture')\n")
        expect_fail(
            "jsonschema missing fails",
            lambda box: None,
            extra_pythonpath=hide,
        )
    finally:
        shutil.rmtree(hide, ignore_errors=True)

    leftover = run_verifier()
    check(leftover.returncode == 0, "verifier still passes after mutations were restored", (leftover.stdout or "")[-400:])

    if fail:
        print(f"\nFAILED: {len(fail)} check(s), {passed} passed")
        sys.exit(1)
    print(f"\nPASSED: {passed} negative origin fixtures")


if __name__ == "__main__":
    main()
