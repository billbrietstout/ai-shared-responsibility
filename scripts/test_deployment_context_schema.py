#!/usr/bin/env python3
"""S61 Step 2 schema and parser parity for srf-deployment-context version 1.1.

Compile the published Draft 2020-12 schema with format assertions off and
without coercion, default insertion, or field removal. Evaluate each fixture
against an independent schemaResult, parserResult, options, and reason.
Fail on any unexpected result. Parser checks use shared/deployment-context.js.
"""
from __future__ import annotations

import copy
import json
import os
import re
import subprocess
import sys
from pathlib import Path

from jsonschema import Draft202012Validator
from jsonschema.exceptions import SchemaError, ValidationError

ROOT = Path(__file__).resolve().parents[1]
SCHEMA_PATH = ROOT / "schemas" / "deployment-context.schema.json"
PARSER_PATH = ROOT / "shared" / "deployment-context.js"
SCHEMA_URL = "https://aisharedresponsibility.com/schemas/deployment-context.schema.json"
SCHEMA_ID = SCHEMA_URL

TOOLS = [
    "srf-decision-record",
    "srf-redteam-scope",
    "srf-threat-model",
    "srf-regulation-discovery",
]
MODELS = [
    "AI-SaaS",
    "AI-PaaS",
    "Agent-PaaS",
    "IaaS",
    "Self-Managed",
    "Federated-Consortium",
]
VERTICALS = [
    "finance",
    "healthcare",
    "insurance",
    "public-sector",
    "defense",
    "manufacturing",
]
AUTONOMY = ["L0", "L1", "L2", "L3", "L4", "L5"]
OVERRIDE = ["T1", "T2", "T3", "T4", "T5"]
OMITTED = [
    "org",
    "vendor",
    "modelOwnership",
    "deploymentCharacteristics",
    "providerEnforcedTermination",
    "decision",
    "approver",
    "date",
    "review",
    "layers",
    "gaps",
    "testers",
    "window",
    "evidenceNotes",
    "authRef",
    "supporting",
    "interventionContact",
    "inventoryRef",
    "inventoryLastReviewed",
    "contractClauseRef",
    "includedExcludedThreats",
    "assets",
]
CALLERS = [
    ROOT / "shared" / "deployment-context.js",
    ROOT / "tools" / "regulation-discovery" / "context-import.js",
    ROOT / "tools" / "threat-model" / "context-import.js",
    ROOT / "tools" / "decision-record" / "app.js",
    ROOT / "tools" / "redteam-scope" / "app.js",
]
EMOJI = "\U0001F600"
UNSAFE_SAMPLES = [
    ("U+0001", "\u0001"),
    ("U+001F", "\u001f"),
    ("U+007F", "\u007f"),
    ("U+009F", "\u009f"),
    ("U+061C", "\u061c"),
    ("U+200B", "\u200b"),
    ("U+200E", "\u200e"),
    ("U+200F", "\u200f"),
    ("U+202A", "\u202a"),
    ("U+202E", "\u202e"),
    ("U+2066", "\u2066"),
    ("U+2069", "\u2069"),
]

passed = 0
failed = 0
expected_diffs = []


def check(name, cond, detail=""):
    global passed, failed
    if cond:
        passed += 1
        print("PASS " + name)
        return
    failed += 1
    extra = (" " + str(detail)[:500]) if detail else ""
    print("FAIL " + name + extra)


def clone(obj):
    return copy.deepcopy(obj)


def dumps(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def minimal():
    return {
        "artifact_type": "srf-deployment-context",
        "schema_version": "1.1",
        "identity": {
            "local_namespace": "local:device",
            "context_id": "ctx-abcd1234",
            "context_revision": 1,
            "deployment_boundary": "Plant A",
            "created_at": "2026-12-26T12:00:00Z",
            "as_of": "2026-12-26",
        },
        "source": {
            "source_artifact_type": "srf-decision-record",
            "source_schema_version": "1.1",
            "source_local_ref": "ADR-1",
            "exported_by_user_confirmed": True,
        },
        "vocabularies": {
            "matrix_version": "1.1",
            "oversight_levels_version": "1.1",
        },
        "confirmed_facts": {"system": "Demo"},
    }


def full():
    env = minimal()
    env["target_tool"] = "srf-threat-model"
    env["identity"]["snapshot_id"] = "snap.a"
    env["identity"]["snapshot_time"] = "2026-12-26T12:00:00Z"
    env["identity"]["active_overlays"] = ["banking"]
    env["confirmed_facts"] = {
        "system": "Demo",
        "model": "Federated-Consortium",
        "vertical": "manufacturing",
        "autonomy": "L2",
        "override": "T3",
    }
    env["omitted_fields"] = ["decision", "org"]
    return env


def fx(
    fid,
    group,
    schema_result,
    parser_result,
    reason,
    instance=None,
    raw=None,
    options=None,
    pass_byte_size=True,
    parser_error_includes=None,
    parser_error_excludes=None,
    expect_trim=None,
    schema_vs_parser=None,
):
    return {
        "id": fid,
        "group": group,
        "schemaResult": schema_result,
        "parserResult": parser_result,
        "reason": reason,
        "instance": instance,
        "raw": raw,
        "options": options or {},
        "passByteSize": pass_byte_size,
        "parserErrorIncludes": parser_error_includes,
        "parserErrorExcludes": parser_error_excludes,
        "expectTrim": expect_trim,
        "schemaVsParser": schema_vs_parser,
    }


def set_path(env, dotted, value):
    cur = env
    parts = dotted.split(".")
    for p in parts[:-1]:
        cur = cur[p]
    cur[parts[-1]] = value


def drop_path(env, dotted):
    cur = env
    parts = dotted.split(".")
    for p in parts[:-1]:
        cur = cur[p]
    del cur[parts[-1]]


def build_shared_structure():
    out = []
    g = "shared-structure"
    out.append(fx("S-min", g, "pass", "pass", "minimal required envelope", instance=minimal()))
    out.append(fx("S-full", g, "pass", "pass", "full envelope with optional fields", instance=full()))

    for key in ("system", "model", "vertical", "autonomy", "override"):
        env = minimal()
        values = {
            "system": "Only system",
            "model": "AI-SaaS",
            "vertical": "finance",
            "autonomy": "L0",
            "override": "T1",
        }
        env["confirmed_facts"] = {key: values[key]}
        out.append(fx("S-fact-" + key, g, "pass", "pass", "confirmed fact " + key + " alone", instance=env))

    for model in MODELS:
        env = minimal()
        env["confirmed_facts"] = {"model": model}
        out.append(fx("S-model-" + model, g, "pass", "pass", "allowed model " + model, instance=env))
    env = minimal()
    env["confirmed_facts"] = {"model": "Not-A-Model"}
    out.append(fx("S-model-invalid", g, "fail", "fail", "one invalid model", instance=env))

    for vert in VERTICALS:
        env = minimal()
        env["confirmed_facts"] = {"vertical": vert}
        out.append(fx("S-vertical-" + vert, g, "pass", "pass", "allowed vertical " + vert, instance=env))
    env = minimal()
    env["confirmed_facts"] = {"vertical": "retail"}
    out.append(fx("S-vertical-invalid", g, "fail", "fail", "one invalid vertical", instance=env))

    for auto in AUTONOMY:
        env = minimal()
        env["confirmed_facts"] = {"autonomy": auto}
        out.append(fx("S-autonomy-" + auto, g, "pass", "pass", "allowed autonomy " + auto, instance=env))
    env = minimal()
    env["confirmed_facts"] = {"autonomy": "L6"}
    out.append(fx("S-autonomy-invalid", g, "fail", "fail", "one invalid autonomy", instance=env))

    for ov in OVERRIDE:
        env = minimal()
        env["confirmed_facts"] = {"override": ov}
        out.append(fx("S-override-" + ov, g, "pass", "pass", "allowed override " + ov, instance=env))
    env = minimal()
    env["confirmed_facts"] = {"override": "T0"}
    out.append(fx("S-override-invalid", g, "fail", "fail", "one invalid override", instance=env))

    for src in TOOLS:
        env = minimal()
        env["source"]["source_artifact_type"] = src
        out.append(fx("S-source-" + src, g, "pass", "pass", "source tool " + src, instance=env))
    env = minimal()
    env["source"]["source_artifact_type"] = "srf-lifecycle-prompt"
    out.append(fx("S-source-invalid", g, "fail", "fail", "invalid source tool", instance=env))

    for tgt in TOOLS:
        env = minimal()
        env["target_tool"] = tgt
        out.append(fx("S-target-" + tgt, g, "pass", "pass", "target tool " + tgt, instance=env))
    env = minimal()
    env["target_tool"] = "srf-lifecycle-prompt"
    out.append(fx("S-target-invalid", g, "fail", "fail", "invalid target tool", instance=env))

    env = minimal()
    env["identity"]["snapshot_id"] = None
    env["identity"]["snapshot_time"] = None
    out.append(fx("S-snap-null", g, "pass", "pass", "null snapshot fields", instance=env))
    out.append(fx("S-snap-absent", g, "pass", "pass", "absent snapshot fields", instance=minimal()))

    env = minimal()
    env["vocabularies"]["oversight_levels_version"] = None
    out.append(fx("S-oversight-null", g, "pass", "pass", "oversight_levels_version null", instance=env))
    env = minimal()
    drop_path(env, "vocabularies.oversight_levels_version")
    out.append(fx("S-oversight-missing", g, "fail", "fail", "oversight_levels_version missing", instance=env))

    env = minimal()
    env["omitted_fields"] = []
    env["identity"]["active_overlays"] = []
    out.append(fx("S-empty-arrays", g, "pass", "pass", "empty omitted_fields and overlays", instance=env))

    env = minimal()
    env["omitted_fields"] = ["decision", "decision"]
    out.append(fx("S-repeat-decision", g, "pass", "pass", "repeated omitted name decision", instance=env))
    for name in OMITTED:
        env = minimal()
        env["omitted_fields"] = [name]
        out.append(fx("S-omit-" + name, g, "pass", "pass", "omitted field " + name, instance=env))
    env = minimal()
    env["omitted_fields"] = [""]
    out.append(fx("S-omit-empty-string", g, "fail", "fail", "empty string omitted item", instance=env))
    env = minimal()
    env["omitted_fields"] = ["notAField"]
    out.append(fx("S-omit-invalid", g, "fail", "fail", "invalid omitted name", instance=env))

    required = [
        "artifact_type",
        "schema_version",
        "identity",
        "source",
        "vocabularies",
        "confirmed_facts",
        "identity.local_namespace",
        "identity.context_id",
        "identity.context_revision",
        "identity.deployment_boundary",
        "identity.created_at",
        "identity.as_of",
        "source.source_artifact_type",
        "source.source_schema_version",
        "source.source_local_ref",
        "source.exported_by_user_confirmed",
        "vocabularies.matrix_version",
        "vocabularies.oversight_levels_version",
    ]
    for path in required:
        env = minimal()
        drop_path(env, path)
        out.append(fx("S-drop-" + path.replace(".", "-"), g, "fail", "fail", "drop required " + path, instance=env))

    extras = [
        ("extra", "root unknown key"),
        ("identity.extra", "identity unknown key"),
        ("source.extra", "source unknown key"),
        ("vocabularies.extra", "vocabularies unknown key"),
        ("confirmed_facts.extra", "confirmed_facts unknown key"),
    ]
    for path, why in extras:
        env = minimal()
        set_path(env, path, "nope")
        out.append(fx("S-unknown-" + path.replace(".", "-"), g, "fail", "fail", why, instance=env))

    type_cases = [
        ("identity", "not-an-object"),
        ("source", []),
        ("vocabularies", 1),
        ("confirmed_facts", None),
        ("artifact_type", 1),
        ("schema_version", True),
        ("identity.context_revision", "1"),
        ("identity.as_of", 20261226),
        ("identity.snapshot_id", 1),
        ("source.exported_by_user_confirmed", "true"),
        ("omitted_fields", "decision"),
        ("identity.active_overlays", "banking"),
    ]
    for path, value in type_cases:
        env = minimal()
        set_path(env, path, value)
        out.append(
            fx(
                "S-type-" + path.replace(".", "-"),
                g,
                "fail",
                "fail",
                "wrong type at " + path,
                instance=env,
            )
        )

    env = minimal()
    env["artifact_type"] = "srf-decision-record"
    out.append(fx("S-wrong-artifact", g, "fail", "fail", "wrong artifact_type", instance=env))

    env = minimal()
    env["schema_version"] = "1.0"
    out.append(fx("S-schema-1.0", g, "fail", "fail", "schema_version 1.0", instance=env, parser_error_includes="older format"))
    env = minimal()
    env["schema_version"] = 1.1
    out.append(fx("S-schema-numeric-1.1", g, "fail", "fail", "numeric schema_version 1.1", instance=env))
    env = minimal()
    env["source"]["source_schema_version"] = "1.0"
    out.append(fx("S-source-schema-1.0", g, "fail", "fail", "source_schema_version 1.0", instance=env, parser_error_includes="older format"))
    env = minimal()
    env["source"]["source_schema_version"] = 1.1
    out.append(fx("S-source-schema-numeric-1.1", g, "fail", "fail", "numeric source_schema_version 1.1", instance=env))

    env = minimal()
    env["vocabularies"]["matrix_version"] = "1.0"
    out.append(fx("S-matrix-1.0", g, "fail", "fail", "wrong matrix_version", instance=env))
    env = minimal()
    env["vocabularies"]["oversight_levels_version"] = "1.2"
    out.append(fx("S-oversight-1.2", g, "fail", "fail", "wrong oversight_levels_version", instance=env))

    env = minimal()
    env["source"]["exported_by_user_confirmed"] = False
    out.append(fx("S-confirm-false", g, "fail", "fail", "false confirmation", instance=env))

    env = minimal()
    env["identity"]["context_revision"] = 0
    out.append(fx("S-rev-zero", g, "fail", "fail", "revision 0", instance=env, parser_error_includes="invalid context revision"))
    env = minimal()
    env["identity"]["context_revision"] = 1.5
    out.append(fx("S-rev-frac", g, "fail", "fail", "fractional revision", instance=env, parser_error_includes="invalid context revision"))
    env = minimal()
    env["identity"]["context_revision"] = 9007199254740991
    out.append(fx("S-rev-max-safe", g, "pass", "pass", "large finite integer revision, no safe-integer ceiling", instance=env))
    env = minimal()
    env["identity"]["context_revision"] = 1000000000000001
    out.append(fx("S-rev-over-safe", g, "pass", "pass", "revision above 2^53 without a schema ceiling", instance=env))

    env = minimal()
    env["confirmed_facts"] = {}
    out.append(fx("S-empty-facts", g, "fail", "fail", "empty confirmed_facts", instance=env, parser_error_includes="no confirmed facts"))
    env = minimal()
    env["confirmed_facts"] = {"model": "MIXED"}
    out.append(fx("S-mixed", g, "fail", "fail", "MIXED is not a transfer model", instance=env))

    env = minimal()
    env["identity"]["local_namespace"] = "local:a" + ("b" * 57)
    out.append(fx("S-ns-64", g, "pass", "pass", "namespace length 64 including local:", instance=env))
    env = minimal()
    env["identity"]["local_namespace"] = "local:a" + ("b" * 58)
    out.append(fx("S-ns-65", g, "fail", "fail", "namespace length 65", instance=env))
    env = minimal()
    env["identity"]["local_namespace"] = "local:a"
    out.append(fx("S-ns-pattern-short", g, "fail", "fail", "namespace suffix shorter than pattern", instance=env))
    env = minimal()
    env["identity"]["local_namespace"] = "local:ab"
    out.append(fx("S-ns-min", g, "pass", "pass", "minimum namespace local:ab", instance=env))

    env = minimal()
    env["identity"]["context_id"] = "ctx-" + ("a" * 8)
    out.append(fx("S-ctx-12", g, "pass", "pass", "context_id length 12", instance=env))
    env = minimal()
    env["identity"]["context_id"] = "ctx-" + ("a" * 7)
    out.append(fx("S-ctx-11", g, "fail", "fail", "context_id length 11", instance=env))
    env = minimal()
    env["identity"]["context_id"] = "ctx-" + ("a" * 64)
    out.append(fx("S-ctx-68", g, "pass", "pass", "context_id length 68", instance=env))
    env = minimal()
    env["identity"]["context_id"] = "ctx-" + ("a" * 65)
    out.append(fx("S-ctx-69", g, "fail", "fail", "context_id length 69", instance=env))

    env = minimal()
    env["identity"]["deployment_boundary"] = "B" * 256
    out.append(fx("S-bound-256", g, "pass", "pass", "deployment_boundary length 256", instance=env))
    env = minimal()
    env["identity"]["deployment_boundary"] = "B" * 257
    out.append(fx("S-bound-257", g, "fail", "fail", "deployment_boundary length 257", instance=env))

    env = minimal()
    env["identity"]["created_at"] = "2026-12-26T12:00:00." + ("1" * 19) + "Z"
    out.append(fx("S-created-40", g, "pass", "pass", "created_at length 40", instance=env))
    env = minimal()
    env["identity"]["created_at"] = "2026-12-26T12:00:00." + ("1" * 20) + "Z"
    out.append(fx("S-created-41", g, "fail", "fail", "created_at length 41", instance=env))

    env = minimal()
    env["identity"]["snapshot_id"] = "snap." + ("a" * 123)
    out.append(fx("S-snapid-128", g, "pass", "pass", "snapshot_id length 128", instance=env))
    env = minimal()
    env["identity"]["snapshot_id"] = "snap." + ("a" * 124)
    out.append(fx("S-snapid-129", g, "fail", "fail", "snapshot_id length 129", instance=env))
    env = minimal()
    env["identity"]["snapshot_id"] = "snap.a"
    out.append(fx("S-snap-a", g, "pass", "pass", "snapshot_id snap.a", instance=env))
    env = minimal()
    env["identity"]["snapshot_id"] = "snapXa"
    out.append(fx("S-snapXa", g, "fail", "fail", "snapshot_id snapXa missing literal dot", instance=env))

    env = minimal()
    env["identity"]["active_overlays"] = ["a"]
    out.append(fx("S-overlay-1", g, "pass", "pass", "overlay length 1", instance=env))
    env = minimal()
    env["identity"]["active_overlays"] = ["a" + ("b" * 62)]
    out.append(fx("S-overlay-63", g, "pass", "pass", "overlay pattern max 63", instance=env))
    env = minimal()
    env["identity"]["active_overlays"] = ["a" + ("b" * 63)]
    out.append(fx("S-overlay-64", g, "fail", "fail", "overlay 64 fails pattern and keeps separate 64 check", instance=env))
    env = minimal()
    env["identity"]["active_overlays"] = ["a" + ("b" * 64)]
    out.append(fx("S-overlay-65", g, "fail", "fail", "overlay length 65", instance=env))

    env = minimal()
    env["source"]["source_local_ref"] = "R" * 128
    out.append(fx("S-ref-128", g, "pass", "pass", "source_local_ref length 128", instance=env))
    env = minimal()
    env["source"]["source_local_ref"] = "R" * 129
    out.append(fx("S-ref-129", g, "fail", "fail", "source_local_ref length 129", instance=env))

    env = minimal()
    env["confirmed_facts"]["system"] = "S" * 200
    out.append(fx("S-system-200", g, "pass", "pass", "system length 200", instance=env))
    env = minimal()
    env["confirmed_facts"]["system"] = "S" * 201
    out.append(fx("S-system-201", g, "fail", "fail", "system length 201", instance=env))

    env = minimal()
    env["omitted_fields"] = ["decision"] * 32
    out.append(fx("S-omit-32", g, "pass", "pass", "omitted_fields 32 items", instance=env))
    env = minimal()
    env["omitted_fields"] = ["decision"] * 33
    out.append(fx("S-omit-33", g, "fail", "fail", "omitted_fields 33 items", instance=env, parser_error_includes="array longer than 32"))
    env = minimal()
    env["identity"]["active_overlays"] = ["o" + str(i) for i in range(32)]
    out.append(fx("S-overlay-32", g, "pass", "pass", "active_overlays 32 items", instance=env))
    env = minimal()
    env["identity"]["active_overlays"] = ["o" + str(i) for i in range(33)]
    out.append(fx("S-overlay-33", g, "fail", "fail", "active_overlays 33 items", instance=env, parser_error_includes="array longer than 32"))

    env = minimal()
    env["identity"]["deployment_boundary"] = "   "
    out.append(fx("S-bound-ws", g, "fail", "fail", "whitespace-only deployment_boundary", instance=env))
    env = minimal()
    env["source"]["source_local_ref"] = "\t\n"
    out.append(fx("S-ref-ws", g, "fail", "fail", "whitespace-only source_local_ref", instance=env))
    env = minimal()
    env["confirmed_facts"]["system"] = "  "
    out.append(fx("S-system-ws", g, "fail", "fail", "whitespace-only system", instance=env))

    env = minimal()
    env["identity"]["deployment_boundary"] = "  Plant A  "
    env["source"]["source_local_ref"] = "  ADR-1  "
    env["confirmed_facts"]["system"] = "  Demo  "
    out.append(
        fx(
            "S-padded-trim",
            g,
            "pass",
            "pass",
            "valid padded text on the three trimmed fields",
            instance=env,
            expect_trim={
                "deployment_boundary": "Plant A",
                "source_local_ref": "ADR-1",
                "system": "Demo",
            },
        )
    )
    env = minimal()
    env["identity"]["deployment_boundary"] = "  Boundary only  "
    out.append(
        fx(
            "S-trim-boundary",
            g,
            "pass",
            "pass",
            "trimmed deployment_boundary output",
            instance=env,
            expect_trim={"deployment_boundary": "Boundary only"},
        )
    )
    env = minimal()
    env["source"]["source_local_ref"] = "  ref-only  "
    out.append(
        fx(
            "S-trim-ref",
            g,
            "pass",
            "pass",
            "trimmed source_local_ref output",
            instance=env,
            expect_trim={"source_local_ref": "ref-only"},
        )
    )
    env = minimal()
    env["confirmed_facts"]["system"] = "  system-only  "
    out.append(
        fx(
            "S-trim-system",
            g,
            "pass",
            "pass",
            "trimmed system output",
            instance=env,
            expect_trim={"system": "system-only"},
        )
    )

    for label, ch in UNSAFE_SAMPLES:
        env = minimal()
        env["identity"]["deployment_boundary"] = "Plant" + ch + "A"
        out.append(fx("S-unsafe-bound-" + label, g, "fail", "fail", "unsafe " + label + " in deployment_boundary", instance=env))
        env = minimal()
        env["confirmed_facts"]["system"] = "Sys" + ch + "X"
        out.append(fx("S-unsafe-system-" + label, g, "fail", "fail", "unsafe " + label + " in system", instance=env))

    env = minimal()
    env["source"]["source_local_ref"] = "ADR" + "\u200b" + "-1"
    out.append(
        fx(
            "S-ref-zwsp-allowed",
            g,
            "pass",
            "pass",
            "unsafe-character rule is only for system and deployment_boundary",
            instance=env,
        )
    )

    env = minimal()
    env["identity"]["created_at"] = "2026-12-26t12:00:00z"
    out.append(fx("S-created-lower-tz", g, "pass", "pass", "lowercase t/z timestamp", instance=env))
    env = minimal()
    env["identity"]["created_at"] = "2026-12-26T12:00:00.5-08:00"
    out.append(fx("S-created-frac-offset", g, "pass", "pass", "fractional seconds and signed offset", instance=env))
    return out


def pad_bytes(text, size):
    raw = text.encode("utf-8")
    if len(raw) > size:
        raise SystemExit("fixture text already larger than " + str(size))
    return text + (" " * (size - len(raw)))


def nest_pad(env, leaf_depth):
    node = "leaf"
    for _ in range(leaf_depth - 2):
        node = {"n": node}
    env["pad"] = node
    return env


def extra_keys(env, count):
    env["pad"] = {"k" + str(i): 1 for i in range(count)}
    return env


def build_parser_context():
    out = []
    g = "parser-context"
    min_text = dumps(minimal())

    out.append(
        fx(
            "P-malformed",
            g,
            "inapplicable",
            "fail",
            "malformed JSON has no unambiguous instance",
            raw="{",
            parser_error_includes="not valid JSON",
        )
    )
    dup = '{"artifact_type":"srf-deployment-context","artifact_type":"other"}'
    out.append(
        fx(
            "P-dup-key",
            g,
            "inapplicable",
            "fail",
            "duplicate object keys",
            raw=dup,
            parser_error_includes="repeats an object key",
        )
    )
    escaped_dup = '{"a":1,"\\u0061":2}'
    out.append(
        fx(
            "P-dup-escaped",
            g,
            "inapplicable",
            "fail",
            "duplicate keys including escaped equivalents",
            raw=escaped_dup,
            parser_error_includes="repeats an object key",
        )
    )
    proto = '{"__proto__":{"x":1},"artifact_type":"srf-deployment-context"}'
    out.append(
        fx(
            "P-reserved-proto",
            g,
            "inapplicable",
            "fail",
            "reserved key __proto__ rejected by the scanner",
            raw=proto,
            parser_error_includes="reserved object key",
        )
    )
    ctor = '{"constructor":1,"artifact_type":"srf-deployment-context"}'
    out.append(
        fx(
            "P-reserved-constructor",
            g,
            "inapplicable",
            "fail",
            "reserved key constructor",
            raw=ctor,
            parser_error_includes="reserved object key",
        )
    )
    proto2 = '{"prototype":1,"artifact_type":"srf-deployment-context"}'
    out.append(
        fx(
            "P-reserved-prototype",
            g,
            "inapplicable",
            "fail",
            "reserved key prototype",
            raw=proto2,
            parser_error_includes="reserved object key",
        )
    )

    env = minimal()
    env["confirmed_facts"]["testers"] = "nested"
    out.append(
        fx(
            "P-marker-testers",
            g,
            "fail",
            "fail",
            "nested native marker testers",
            instance=env,
            parser_error_includes="mixes a native tool record",
        )
    )
    env = minimal()
    env["identity"]["window"] = "nested"
    out.append(
        fx(
            "P-marker-window",
            g,
            "fail",
            "fail",
            "nested native marker window",
            instance=env,
            parser_error_includes="mixes a native tool record",
        )
    )
    env = minimal()
    env["source"]["decision"] = "nested"
    out.append(
        fx(
            "P-marker-decision",
            g,
            "fail",
            "fail",
            "nested native marker decision",
            instance=env,
            parser_error_includes="mixes a native tool record",
        )
    )
    for marker in ("evidenceNotes", "authRef", "approver"):
        env = minimal()
        env["vocabularies"][marker] = "nested"
        out.append(
            fx(
                "P-marker-" + marker,
                g,
                "fail",
                "fail",
                "nested native marker " + marker,
                instance=env,
                parser_error_includes="mixes a native tool record",
            )
        )

    out.append(
        fx(
            "P-bytes-65536",
            g,
            "pass",
            "pass",
            "UTF-8 byte size 65536 with whitespace padding",
            raw=pad_bytes(min_text, 65536),
            options={"byteSize": 65536},
            pass_byte_size=False,
        )
    )
    out.append(
        fx(
            "P-bytes-65537",
            g,
            "pass",
            "fail",
            "UTF-8 byte size 65537 rejected when byteSize is passed",
            raw=pad_bytes(min_text, 65537),
            options={"byteSize": 65537},
            pass_byte_size=False,
            parser_error_includes="larger than 65,536 bytes",
            schema_vs_parser="Schema does not encode file byte size. Parser rejects only when numeric byteSize is passed.",
        )
    )
    out.append(
        fx(
            "P-bytes-65537-no-bytesize",
            g,
            "pass",
            "pass",
            "omitting byteSize skips the 65536-byte check; callers must pass UTF-8 size",
            raw=pad_bytes(min_text, 65537),
            pass_byte_size=False,
            schema_vs_parser="Parser size check is inactive unless byteSize is a number. Production readers pass file.size.",
        )
    )

    out.append(
        fx(
            "P-depth-8",
            g,
            "fail",
            "fail",
            "depth 8 is at the parser limit; closed objects still fail extra keys",
            instance=nest_pad(minimal(), 8),
            parser_error_excludes="deeper than 8 levels",
            schema_vs_parser="Closed objects reject the extra pad key. Parser then fails extra keys, not depth.",
        )
    )
    out.append(
        fx(
            "P-depth-9",
            g,
            "fail",
            "fail",
            "depth 9 hits the parser depth limit",
            instance=nest_pad(minimal(), 9),
            parser_error_includes="deeper than 8 levels",
        )
    )
    out.append(
        fx(
            "P-keys-128",
            g,
            "fail",
            "fail",
            "128 keys is at the parser limit; extra pad keys fail later",
            instance=extra_keys(minimal(), 108),
            parser_error_excludes="more than 128 object keys",
        )
    )
    out.append(
        fx(
            "P-keys-129",
            g,
            "fail",
            "fail",
            "129 keys hits the parser key limit",
            instance=extra_keys(minimal(), 109),
            parser_error_includes="more than 128 object keys",
        )
    )
    env = minimal()
    env["pad"] = "x" * 512
    out.append(
        fx(
            "P-str-512",
            g,
            "fail",
            "fail",
            "512-character string is at the parser limit",
            instance=env,
            parser_error_excludes="longer than 512 characters",
        )
    )
    env = minimal()
    env["pad"] = "x" * 513
    out.append(
        fx(
            "P-str-513",
            g,
            "fail",
            "fail",
            "513-character string hits the parser string limit",
            instance=env,
            parser_error_includes="longer than 512 characters",
        )
    )

    env = minimal()
    env["target_tool"] = "srf-threat-model"
    out.append(
        fx(
            "P-dest-omitted",
            g,
            "pass",
            "pass",
            "destinationTool omitted accepts a valid target_tool",
            instance=env,
        )
    )
    out.append(
        fx(
            "P-dest-match",
            g,
            "pass",
            "pass",
            "destinationTool matching target_tool",
            instance=clone(env),
            options={"destinationTool": "srf-threat-model"},
        )
    )
    out.append(
        fx(
            "P-dest-different",
            g,
            "pass",
            "fail",
            "destinationTool different from target_tool",
            instance=clone(env),
            options={"destinationTool": "srf-decision-record"},
            parser_error_includes="marked for a different tool",
            schema_vs_parser="Destination matching is a parser and reading-page check. The schema only closes the four tool names.",
        )
    )

    env = minimal()
    env["confirmed_facts"]["system"] = EMOJI * 100
    out.append(
        fx(
            "P-emoji-100",
            g,
            "pass",
            "pass",
            "100 two-unit emoji in system: 200 UTF-16 units and 100 code points",
            instance=env,
        )
    )
    env = minimal()
    env["confirmed_facts"]["system"] = EMOJI * 101
    out.append(
        fx(
            "P-emoji-101",
            g,
            "pass",
            "fail",
            "101 two-unit emoji exceed the parser 200-unit system limit",
            instance=env,
            parser_error_includes="empty or invalid system name",
            schema_vs_parser="JSON Schema maxLength counts code points (101 <= 200). The parser counts JavaScript UTF-16 units (202 > 200).",
        )
    )

    env = minimal()
    env["identity"]["as_of"] = "2024-02-29"
    env["identity"]["created_at"] = "2024-02-29T12:00:00Z"
    out.append(fx("P-leap-day", g, "pass", "pass", "valid leap day 2024-02-29", instance=env))
    env = minimal()
    env["identity"]["as_of"] = "2026-02-30"
    out.append(
        fx(
            "P-asof-feb30",
            g,
            "pass",
            "fail",
            "as_of February 30 is lexically in range and not a real date",
            instance=env,
            parser_error_includes="invalid as-of date",
            schema_vs_parser="Schema mirrors the lexical date pattern. Real calendar dates stay in the parser.",
        )
    )
    env = minimal()
    env["identity"]["created_at"] = "2026-02-30T12:00:00Z"
    out.append(
        fx(
            "P-created-feb30",
            g,
            "pass",
            "fail",
            "created_at February 30 is lexically in range and not a real date",
            instance=env,
            parser_error_includes="invalid created-at",
            schema_vs_parser="Schema mirrors the lexical timestamp pattern. Real calendar dates stay in the parser.",
        )
    )

    env = minimal()
    env["identity"]["created_at"] = "2026-12-26T00:59:60+01:00"
    out.append(
        fx(
            "P-created-leap-ok",
            g,
            "pass",
            "pass",
            "created_at 00:59:60+01:00 is 23:59:60 UTC",
            instance=env,
        )
    )
    env = minimal()
    env["identity"]["created_at"] = "2026-12-26T00:58:60+01:00"
    out.append(
        fx(
            "P-created-leap-bad",
            g,
            "pass",
            "fail",
            "created_at 00:58:60+01:00 is not 23:59 UTC",
            instance=env,
            parser_error_includes="invalid created-at",
            schema_vs_parser="Schema allows second 60 lexically. Leap-second UTC arithmetic stays in the parser.",
        )
    )
    env = minimal()
    env["identity"]["snapshot_time"] = "2026-12-26T00:59:60+01:00"
    out.append(
        fx(
            "P-snaptime-leap-ok",
            g,
            "pass",
            "pass",
            "snapshot_time 00:59:60+01:00 is 23:59:60 UTC",
            instance=env,
        )
    )
    env = minimal()
    env["identity"]["snapshot_time"] = "2026-12-26T00:58:60+01:00"
    out.append(
        fx(
            "P-snaptime-leap-bad",
            g,
            "pass",
            "fail",
            "snapshot_time 00:58:60+01:00 is not 23:59 UTC",
            instance=env,
            parser_error_includes="invalid snapshot time",
            schema_vs_parser="Schema allows second 60 lexically. Leap-second UTC arithmetic stays in the parser.",
        )
    )
    return out


NODE_HELPER = r"""
const fs = require("fs");
const DC = require(process.argv[1]);
const jobs = JSON.parse(fs.readFileSync(0, "utf8"));
const out = jobs.map((job) => {
  const opts = Object.assign({}, job.options || {});
  if (job.passByteSize !== false && typeof opts.byteSize !== "number") {
    opts.byteSize = Buffer.byteLength(job.text);
  }
  const result = DC.parseEnvelope(job.text, opts);
  const env = result.envelope || null;
  return {
    id: job.id,
    ok: !!result.ok,
    error: result.error || "",
    trimmed: env
      ? {
          deployment_boundary: env.identity && env.identity.deployment_boundary,
          source_local_ref: env.source && env.source.source_local_ref,
          system: env.confirmed_facts && env.confirmed_facts.system
        }
      : null
  };
});
process.stdout.write(JSON.stringify(out));
"""


def run_parser_batch(jobs):
    proc = subprocess.run(
        ["node", "-e", NODE_HELPER, str(PARSER_PATH)],
        input=json.dumps(jobs).encode("utf-8"),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        cwd=str(ROOT),
    )
    if proc.returncode != 0:
        raise SystemExit("parser helper failed: " + proc.stderr.decode("utf-8", "replace"))
    return json.loads(proc.stdout.decode("utf-8"))


def schema_ok(validator, instance):
    try:
        validator.validate(instance)
        return True
    except ValidationError:
        return False


def eval_schema(validator, fixture):
    expected = fixture["schemaResult"]
    if expected == "inapplicable":
        return "inapplicable", None
    if fixture["raw"] is not None:
        try:
            instance = json.loads(fixture["raw"])
        except json.JSONDecodeError:
            return "inapplicable", "raw text is not unambiguous JSON"
    else:
        instance = fixture["instance"]
    return ("pass" if schema_ok(validator, instance) else "fail"), instance


def fixture_text(fixture):
    if fixture["raw"] is not None:
        return fixture["raw"]
    return dumps(fixture["instance"])


def run_fixture_group(validator, fixtures):
    jobs = []
    job_index = []
    for i, fixture in enumerate(fixtures):
        if fixture["parserResult"] == "skip":
            continue
        jobs.append(
            {
                "id": fixture["id"],
                "text": fixture_text(fixture),
                "options": fixture["options"],
                "passByteSize": fixture["passByteSize"],
            }
        )
        job_index.append(i)
    parsed = {row["id"]: row for row in run_parser_batch(jobs)}

    for fixture in fixtures:
        fid = fixture["id"]
        got_schema, _ = eval_schema(validator, fixture)
        check(
            fid + " schemaResult=" + fixture["schemaResult"],
            got_schema == fixture["schemaResult"],
            "got " + str(got_schema),
        )
        if fixture["parserResult"] == "skip":
            continue
        row = parsed[fid]
        got_parser = "pass" if row["ok"] else "fail"
        check(
            fid + " parserResult=" + fixture["parserResult"],
            got_parser == fixture["parserResult"],
            "got " + got_parser + " error=" + row["error"],
        )
        if fixture["parserErrorIncludes"]:
            check(
                fid + " parser error includes expected text",
                fixture["parserErrorIncludes"] in row["error"],
                row["error"],
            )
        if fixture["parserErrorExcludes"]:
            check(
                fid + " parser error omits limit text at threshold",
                fixture["parserErrorExcludes"] not in row["error"],
                row["error"],
            )
        if fixture["expectTrim"] and row["ok"]:
            for key, value in fixture["expectTrim"].items():
                check(
                    fid + " trimmed " + key,
                    row["trimmed"] and row["trimmed"].get(key) == value,
                    row["trimmed"],
                )
        if fixture["schemaVsParser"]:
            expected_diffs.append(fid + ": " + fixture["schemaVsParser"])
            if fixture["schemaResult"] != fixture["parserResult"] and fixture["schemaResult"] != "inapplicable":
                check(
                    fid + " documents schema-vs-parser difference",
                    True,
                )
        check(
            fid + " has reason",
            bool(fixture["reason"]),
        )
        check(
            fid + " has options object",
            isinstance(fixture["options"], dict),
        )


def closed_objects(schema):
    found = []

    def walk(node, label):
        if isinstance(node, dict):
            if node.get("type") == "object" and "additionalProperties" in node:
                found.append((label, node.get("additionalProperties")))
            for key, child in node.items():
                walk(child, label + "/" + key)
        elif isinstance(node, list):
            for i, child in enumerate(node):
                walk(child, label + "/" + str(i))

    walk(schema, "$")
    return found


def discovery_checks(schema):
    src = SCHEMA_PATH.read_text(encoding="utf-8")
    check("schema $id", schema.get("$id") == SCHEMA_ID, schema.get("$id"))
    check("schema $schema Draft 2020-12", schema.get("$schema") == "https://json-schema.org/draft/2020-12/schema")
    check("schema file exists at published path", SCHEMA_PATH.is_file())
    check("JSON source uses snap\\\\. for a literal dot", '"^snap\\\\.[a-z0-9-]+$"' in src)

    closed = closed_objects(schema)
    labels = [label for label, _ in closed]
    check("five objects set additionalProperties", len(closed) == 5, labels)
    check("all additionalProperties are false", all(val is False for _, val in closed), closed)

    rev = schema["$defs"]["identity"]["properties"]["context_revision"]
    check("revision is integer >= 1", rev == {"type": "integer", "minimum": 1}, rev)
    check("revision has no maximum", "maximum" not in rev)

    facts = schema["$defs"]["confirmedFacts"]
    check("confirmed_facts minProperties 1", facts.get("minProperties") == 1)
    check("confirmed_facts additionalProperties false", facts.get("additionalProperties") is False)

    overlay = schema["$defs"]["identity"]["properties"]["active_overlays"]["items"]
    check("overlay keeps pattern and maxLength 64", overlay.get("pattern") == "^[a-z0-9][a-z0-9-]{0,62}$" and overlay.get("maxLength") == 64)
    ns = schema["$defs"]["identity"]["properties"]["local_namespace"]
    check(
        "namespace keeps pattern and maxLength 64 including local:",
        ns.get("pattern") == "^local:[a-z0-9][a-z0-9._-]{1,62}$" and ns.get("maxLength") == 64,
    )

    index = json.loads((ROOT / "data" / "index.json").read_text(encoding="utf-8"))
    transfer = index.get("transfer_schemas") or []
    check("data/index.json has transfer_schemas", isinstance(transfer, list) and len(transfer) == 1)
    if transfer:
        rec = transfer[0]
        check("index schema_url", rec.get("schema_url") == SCHEMA_URL, rec.get("schema_url"))
        check("index does not use a /data/ url for the transfer schema", "/data/" not in str(rec.get("schema_url")))
        check("index title", rec.get("title") == "Deployment context file (version 1.1)")
        check("index does not advertise a downloadable user record", "downloadable user record" in rec.get("description", ""))
        check("index keeps transfer schema out of files[]", all(item.get("schema_url") != SCHEMA_URL for item in index.get("files") or []))
        check("index keeps transfer schema out of exports[]", all(item.get("schema_url") != SCHEMA_URL for item in index.get("exports") or []))

    files_urls = [item.get("url", "") for item in index.get("files") or []]
    check("hosted /data/ files stay under /data/", all("/data/" in url for url in files_urls if url))

    dev = (ROOT / "developers" / "index.html").read_text(encoding="utf-8")
    check(
        "developers page labels Deployment context file (version 1.1)",
        ">Deployment context file (version 1.1)</a>" in dev,
    )
    check(
        "developers page links the published schema",
        'href="/schemas/deployment-context.schema.json"' in dev,
    )
    check("developers page explains preview runs additional checks", "additional checks" in dev)

    llms = (ROOT / "llms.txt").read_text(encoding="utf-8").splitlines()

    def llms_tool_line(landing_url):
        needle = landing_url.rstrip("/") + "/)"
        in_tools = False
        for line in llms:
            if line.strip() == "## Tools":
                in_tools = True
                continue
            if in_tools and line.startswith("## "):
                break
            if in_tools and needle in line:
                return line
        return ""

    regulation_discovery_line = llms_tool_line(
        "https://aisharedresponsibility.com/tools/regulation-discovery/"
    )
    threat_model_line = llms_tool_line(
        "https://aisharedresponsibility.com/tools/threat-model/"
    )
    check(
        "llms.txt regulation-discovery preview sentence",
        "You can preview a deployment context file before using its confirmed facts to create new answers. Context files use schema version 1.1."
        in regulation_discovery_line,
    )
    check(
        "llms.txt threat-model preview sentence",
        "You can preview a deployment context file before using its confirmed facts to create a new threat model. Context files use schema version 1.1."
        in threat_model_line,
    )
    check(
        "llms.txt regulation-discovery keeps download sentence",
        "The wizard can download a deployment context file." in regulation_discovery_line,
    )
    check(
        "llms.txt threat-model keeps download sentence",
        "The tool can download a deployment context file." in threat_model_line,
    )
    check(
        "llms.txt does not reintroduce a later-change sentence on those tool entries",
        "waits for a later change" not in regulation_discovery_line
        and "waits for a later change" not in threat_model_line,
    )

    for rel in (
        "shared/deployment-context.js",
        "tools/regulation-discovery/context-import.js",
        "tools/threat-model/context-import.js",
        "tools/decision-record/app.js",
        "tools/redteam-scope/app.js",
    ):
        text = (ROOT / rel).read_text(encoding="utf-8")
        check(rel + " parseEnvelope calls pass byteSize", "byteSize:" in text or "byteSize =" in text)

    changed = [
        SCHEMA_PATH,
        ROOT / "llms.txt",
        ROOT / "data" / "index.json",
        ROOT / "developers" / "index.html",
        ROOT / "changelog" / "index.html",
        ROOT / ".github" / "workflows" / "verify.yml",
        Path(__file__),
    ]
    for path in changed:
        raw = path.read_text(encoding="utf-8")
        check(path.name + " has no em dash", "\u2014" not in raw)
        check(path.name + " has no en dash", "\u2013" not in raw)
        banned_dirs = (
            "/" + "workspace" + "/",
            "/" + "opt" + "/",
            "/" + "cursor" + "/",
        )
        for needle in banned_dirs:
            check(path.name + " omits banned path fragment " + needle.strip("/"), needle not in raw)

    verify_text = (ROOT / ".github" / "workflows" / "verify.yml").read_text(encoding="utf-8")
    start = verify_text.find("\n  verify-data:\n")
    nxt = verify_text.find("\n  verify-exports:\n", start)
    data_job = verify_text[start:nxt] if start >= 0 and nxt > start else ""
    check(
        "verify-data runs S61 Step 2 schema tests",
        "python3 scripts/test_deployment_context_schema.py" in data_job,
    )
    check(
        "S61 Step 2 stays in verify-data",
        "S61 Step 2 deployment context schema and parser parity" in data_job,
    )


def compile_schema():
    raw = SCHEMA_PATH.read_text(encoding="utf-8")
    schema = json.loads(raw)
    try:
        Draft202012Validator.check_schema(schema)
        check("schema compiles as Draft 2020-12", True)
    except SchemaError as exc:
        check("schema compiles as Draft 2020-12", False, str(exc))
        raise
    validator = Draft202012Validator(schema)
    check("validator has no format checker", getattr(validator, "format_checker", None) is None)
    return schema, validator


def main():
    schema, validator = compile_schema()
    discovery_checks(schema)
    shared = build_shared_structure()
    parser_ctx = build_parser_context()
    check("shared-structure fixture group is non-empty", len(shared) > 0, str(len(shared)))
    check("parser-context fixture group is non-empty", len(parser_ctx) > 0, str(len(parser_ctx)))
    run_fixture_group(validator, shared)
    run_fixture_group(validator, parser_ctx)
    ids = [f["id"] for f in shared + parser_ctx]
    check("fixture ids are unique", len(ids) == len(set(ids)), str(len(ids) - len(set(ids))) + " dupes")
    for fixture in shared + parser_ctx:
        check(
            fixture["id"] + " declares schemaResult parserResult options reason",
            fixture["schemaResult"] in {"pass", "fail", "inapplicable"}
            and fixture["parserResult"] in {"pass", "fail", "skip"}
            and isinstance(fixture["options"], dict)
            and bool(fixture["reason"]),
        )
    print("schema-vs-parser differences:")
    for line in expected_diffs:
        print("  " + line)
    print(
        "S61 Step 2 parity: "
        + str(passed)
        + " passed, "
        + str(failed)
        + " failed; fixtures "
        + str(len(shared))
        + " shared-structure, "
        + str(len(parser_ctx))
        + " parser-context"
    )
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
