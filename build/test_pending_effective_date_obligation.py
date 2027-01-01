#!/usr/bin/env python3
"""Pending source-state instruments must not be current obligations (S86).

A standards source-state row with lifecycle_state pending_effective_date,
final publication, and a stated instrument-level effective date is not a
current duty. Generated framework, ontology, and provenance records copy
that pending indicator. The check is data-driven, not clock-driven. A
mutation that drops the pending check, or that sets current_obligation
true on a pending node, fails.

Live EU Machinery Regulation data is active from January 20, 2027. Negative
pending checks use a fixture instrument, not the live machinery row.
"""
from __future__ import annotations

import inspect
import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import obligation_kind as ok  # noqa: E402
import roca_opencre_lib as roca  # noqa: E402

ROOT = os.path.dirname(HERE)
failed = 0


def check(name, cond, detail=""):
    global failed
    if cond:
        print("PASS", name)
        return
    failed += 1
    extra = f" {detail}" if detail else ""
    print("FAIL", name + extra)


def load_json(rel):
    path = os.path.join(ROOT, rel)
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


PENDING_FIXTURE_ID = "fixture-pending-instrument"
PENDING_FIXTURE_ITEM = {
    "id": PENDING_FIXTURE_ID,
    "source_kind": "binding",
}
PENDING_FIXTURE_ROW = {
    "id": PENDING_FIXTURE_ID,
    "lifecycle_state": "pending_effective_date",
    "instrument_publication_status": "final",
    "effective_date": "2027-01-20",
}
PENDING_FIXTURE_NODE = {
    "id": "ext.framework.fixture-pending-instrument",
    "lifecycle_state": "pending_effective_date",
    "current_obligation": False,
}


def pending_node_must_not_be_current(node):
    """Fail when a pending_effective_date instrument is marked current."""
    if not isinstance(node, dict):
        return True
    if node.get("lifecycle_state") != ok.PENDING_EFFECTIVE_DATE:
        return True
    return node.get("current_obligation") is not True


def install_pending_fixture():
    """Add a pending instrument to the source-state cache for negative checks."""
    rows = dict(ok.load_source_states_by_id())
    rows[PENDING_FIXTURE_ID] = PENDING_FIXTURE_ROW
    ok._SOURCE_STATES_BY_ID = rows
    return PENDING_FIXTURE_ITEM


def main():
    pending_item = install_pending_fixture()
    regs = load_json("data/regulations.json")
    by_id = {i["id"]: i for i in regs["items"]}
    machinery = by_id["eu-machinery-regulation"]
    ai_act = by_id["eu-ai-act"]
    tplc = by_id["fda-tplc"]
    machinery_facts = roca.lifecycle_facts({"id": "eu-machinery-regulation"})
    check(
        "lifecycle_facts records source-state active for EU Machinery",
        machinery_facts.get("lifecycle_state") == "active",
        machinery_facts,
    )

    verifier = os.path.join(HERE, "verify_knowledge_layer.py")
    bad_lifecycle_fixture = {
        "regulations": {
            "items": [{"id": "fixture-active-instrument"}],
        },
        "ontology_nodes": {
            "nodes": [
                {
                    "id": "ext.framework.fixture-active-instrument",
                    "lifecycle_state": "pending_effective_date",
                }
            ],
        },
    }
    with tempfile.NamedTemporaryFile(
        mode="w", suffix=".json", encoding="utf-8"
    ) as fixture_file:
        json.dump(bad_lifecycle_fixture, fixture_file)
        fixture_file.flush()
        fixture_proc = subprocess.run(
            [
                sys.executable,
                verifier,
                "--lifecycle-fixture",
                fixture_file.name,
            ],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
    fixture_output = fixture_proc.stdout + fixture_proc.stderr
    check(
        "knowledge layer verifier rejects pending state on a non-pending fixture",
        fixture_proc.returncode != 0
        and "fixture-active-instrument:lifecycle_state" in fixture_output,
        fixture_output,
    )

    check(
        "EU Machinery source state no longer defers the current duty",
        ok.source_state_defers_current_obligation(machinery) is False,
    )
    check(
        "EU Machinery current_obligation is true",
        ok.current_obligation(machinery) is True,
    )
    check(
        "EU Machinery pending indicator is absent",
        ok.pending_lifecycle_state(machinery) is None,
    )
    check(
        "pending fixture source state defers the current duty",
        ok.source_state_defers_current_obligation(pending_item),
    )
    check(
        "pending fixture current_obligation is false",
        ok.current_obligation(pending_item) is False,
    )
    check(
        "pending fixture pending indicator is pending_effective_date",
        ok.pending_lifecycle_state(pending_item) == ok.PENDING_EFFECTIVE_DATE,
    )
    check(
        "EU AI Act is not deferred by the instrument-level pending rule",
        ok.source_state_defers_current_obligation(ai_act) is False,
    )
    check(
        "EU AI Act current_obligation stays true",
        ok.current_obligation(ai_act) is True,
    )
    check(
        "FDA TPLC is not deferred by the instrument-level pending rule",
        ok.source_state_defers_current_obligation(tplc) is False,
    )
    check(
        "FDA TPLC current_obligation stays true",
        ok.current_obligation(tplc) is True,
    )

    flipped = []
    for item in regs["items"]:
        if ok.source_state_defers_current_obligation(item):
            flipped.append(item["id"])
    check(
        "no live instrument is deferred by the pending source-state rule",
        not flipped,
        ",".join(flipped),
    )

    src = inspect.getsource(ok.current_obligation)
    check(
        "current_obligation consults the pending source-state helper",
        "if source_state_defers_current_obligation(item):" in src,
    )
    mutated_src = src.replace(
        "if source_state_defers_current_obligation(item):",
        "if False:",
        1,
    )
    check("mutation rewrites the pending check", mutated_src != src)
    ns = {
        "source_state_defers_current_obligation": ok.source_state_defers_current_obligation,
    }
    exec(mutated_src, ns)
    mutated_value = ns["current_obligation"](pending_item)
    check(
        "mutation treats a pending_effective_date instrument as a current obligation",
        mutated_value is True,
        mutated_value,
    )
    check(
        "unmutated pending instrument is not a current obligation",
        ok.current_obligation(pending_item) is not True,
    )

    framework = load_json("export/framework.json")
    ontology = load_json("export/ontology.json")
    nodes = load_json("ontology/nodes.json")
    nid = "ext.framework.eu-machinery-regulation"
    fw_node = next((c for c in framework["concepts"] if c["id"] == nid), None)
    ont_node = next((n for n in ontology["nodes"] if n["id"] == nid), None)
    graph_node = next((n for n in nodes["nodes"] if n["id"] == nid), None)
    for label, node in (
        ("framework.json", fw_node),
        ("ontology.json", ont_node),
        ("ontology/nodes.json", graph_node),
    ):
        check(f"{label} has the EU Machinery node", node is not None)
        check(
            f"{label} current_obligation is true",
            node and node.get("current_obligation") is True,
        )
        check(
            f"{label} lifecycle_state is omitted for the active instrument",
            node is not None and "lifecycle_state" not in node,
        )
        check(
            f"{label} pending fixture with current_obligation true fails",
            pending_node_must_not_be_current(
                {
                    **PENDING_FIXTURE_NODE,
                    "current_obligation": True,
                }
            )
            is False,
        )
        check(
            f"{label} pending fixture with current_obligation false passes",
            pending_node_must_not_be_current(PENDING_FIXTURE_NODE),
        )
        mutated = dict(PENDING_FIXTURE_NODE)
        mutated["current_obligation"] = True
        mutated["lifecycle_state"] = ok.PENDING_EFFECTIVE_DATE
        check(
            f"{label} mutation of pending plus current_obligation true fails",
            pending_node_must_not_be_current(mutated) is False,
        )

    other_true = []
    for item in regs["items"]:
        if item["id"] == "eu-machinery-regulation":
            continue
        node = next(
            (c for c in framework["concepts"] if c["id"] == f"ext.framework.{item['id']}"),
            None,
        )
        if not node:
            continue
        if node.get("current_obligation") is not ok.current_obligation(item):
            other_true.append(item["id"])
    check(
        "no other framework current_obligation disagrees with the helper",
        not other_true,
        ",".join(other_true),
    )

    registry = load_json("data/research-provenance-registry.json")
    pending_records = [
        r
        for r in registry["records"]
        if r.get("canonical_source_id") == "src-reg-eu-machinery-regulation"
    ]
    public_pending = [
        r
        for r in registry.get("public_records") or []
        if r.get("canonical_source_id") == "src-reg-eu-machinery-regulation"
    ]
    check("provenance registry has EU Machinery records", bool(pending_records))
    for rec in pending_records + public_pending:
        check(
            "provenance EU Machinery lifecycle_state is active",
            rec.get("lifecycle_state") == "active",
        )
        check(
            "provenance EU Machinery effective_date is omitted",
            "effective_date" not in rec,
        )
        check(
            "provenance EU Machinery is not shown as current by a leftover flag",
            rec.get("shown_as_current") is not True,
        )

    ai_act_recs = [
        r
        for r in registry["records"]
        if r.get("canonical_source_id") == "src-reg-eu-ai-act"
    ]
    tplc_recs = [
        r
        for r in registry["records"]
        if r.get("canonical_source_id") == "src-reg-fda-tplc"
    ]
    check(
        "provenance EU AI Act lifecycle_state stays active",
        ai_act_recs and all(r.get("lifecycle_state") == "active" for r in ai_act_recs),
    )
    check(
        "provenance FDA TPLC lifecycle_state stays active",
        tplc_recs and all(r.get("lifecycle_state") == "active" for r in tplc_recs),
    )

    helper_src = inspect.getsource(ok.source_state_defers_current_obligation)
    check(
        "pending helper does not compare a build date",
        "utc_today" not in helper_src and "date.today" not in helper_src
        and "datetime.now" not in helper_src,
    )
    check(
        "current_obligation does not compare a build date",
        "utc_today" not in src and "date.today" not in src
        and "datetime.now" not in src,
    )

    print("failed" if failed else "ok", failed)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
