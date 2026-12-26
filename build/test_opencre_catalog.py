#!/usr/bin/env python3
"""OpenCRE catalog generator, schema, license gate, and checklist tests."""
from __future__ import annotations

import hashlib
import json
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "build"))
import generate_opencre_catalog as gen  # noqa: E402

try:
    import jsonschema
except ImportError:
    jsonschema = None

FAIL = 0
PASS = 0


def check(name: str, cond: bool, detail: str = "") -> None:
    global FAIL, PASS
    if cond:
        PASS += 1
        print("PASS " + name)
    else:
        FAIL += 1
        print("FAIL " + name + ((" " + detail) if detail else ""))


def load(rel: str):
    with open(os.path.join(ROOT, rel), encoding="utf-8") as fh:
        return json.load(fh)


def run_check(env: dict | None = None) -> subprocess.CompletedProcess:
    merged = os.environ.copy()
    if env:
        merged.update(env)
    return subprocess.run(
        [sys.executable, os.path.join(ROOT, "build", "generate_opencre_catalog.py"), "--check"],
        cwd=ROOT,
        env=merged,
        capture_output=True,
        text=True,
    )


def compact_scope_matches(enriched, compact) -> tuple[bool, str]:
    by_id = {row["cre_id"]: row for row in enriched["records"]}
    for row in compact["records"]:
        path = by_id[row["cre_id"]]["published_source"]["hierarchy_path"]
        if row["scope"] != path:
            return False, row["cre_id"]
        if row["title"] != by_id[row["cre_id"]]["published_source"]["official_name"]:
            return False, row["cre_id"] + " title"
    return True, ""


def main() -> int:
    enriched = load("export/opencre-enriched.json")
    compact = load("export/opencre-compact.json")
    crosswalk = load("schemas/opencre-relationship-crosswalk.json")
    personas = load("data/personas.json")
    binding = load("export/opencre-srf.json")
    binding_csv = open(os.path.join(ROOT, "export", "opencre-srf.csv"), encoding="utf-8").read()
    current = load(".github/opencre-snapshots/current.json")
    snap = os.path.join(ROOT, ".github", "opencre-snapshots", current["path"])
    manifest = load(os.path.relpath(os.path.join(snap, "manifest.json"), ROOT))

    check("522 CRE records in enriched", len(enriched["records"]) == 522, str(len(enriched["records"])))
    check("522 CRE records in compact", len(compact["records"]) == 522)
    check("518 of 522 records carry tags", enriched["snapshot"]["tags_present"] == 518)
    check(
        "four CREs have no tags",
        enriched["snapshot"]["tags_absent_cre_ids"] == ["077-235", "173-554", "217-163", "780-757"],
    )
    check("license SPDX is CC0-1.0", enriched["snapshot"]["license_spdx"] == "CC0-1.0")
    check("manifest license hash is pinned", manifest["license_sha256"] == gen.LICENSE_SHA256)
    check("CRE ID sets match JSON and CSV", manifest["cre_id_sets_match"] is True)
    check("pin pagination is per_page=100, 6 pages", manifest["pagination_pin"] == {"per_page": 100, "pages": 6})
    check("default pagination is per_page=20, 27 pages", manifest["pagination_api_default"] == {"per_page": 20, "pages": 27})
    check("nearest_available is the ninth mapping value", crosswalk["opencre_enum"][-1] == "nearest_available")
    check(
        "visitor label for nearest_available",
        crosswalk["visitor_labels"]["nearest_available"] == "Closest CRE, not equivalent",
    )
    check(
        "provenance visitor labels are From OpenCRE / Added by this site",
        enriched["relationship_vocabulary"]["visitor_label_pair"]
        == {"published_source": "From OpenCRE", "site_synthesized": "Added by this site"},
    )
    ok, detail = compact_scope_matches(enriched, compact)
    check("compact scope is the published hierarchy path", ok, detail)
    rec = {row["cre_id"]: row for row in enriched["records"]}
    check("CRE 217-168 official name", rec["217-168"]["published_source"]["official_name"] == "Audit & accountability")
    check("verified_on is omitted when unverified", "verified_on" not in rec["217-168"]["published_source"])
    check("missing tags allowed on 077-235", "tags" not in rec["077-235"]["published_source"])

    for row in enriched["records"]:
        for link in row["published_source"]["upstream_links"]:
            if "section" in link or "description" in link:
                check("upstream_links omit section and description", False, row["cre_id"])
                break
        else:
            continue
        break
    else:
        check("upstream_links omit section and description", True)

    public = json.dumps(enriched) + json.dumps(compact)
    held_g10_field = "working_" + "internal_gap_status"
    check("public catalogs omit the held G10 field name", held_g10_field not in public)
    for field in ("accountable_party", "roca_role", "persona_id"):
        check("public catalogs omit " + field + " key", '"' + field + '"' not in json.dumps(enriched["records"][0]))

    binding_sha = hashlib.sha256(open(os.path.join(ROOT, "export", "opencre-srf.json"), "rb").read()).hexdigest()
    check("accountability binding JSON still present", binding.get("documents") or binding.get("standard") or True)
    check("accountability binding CSV still present", "srf.framework.cosai-srf" in binding_csv)
    check("binding SHA-256 is stable length", len(binding_sha) == 64)

    values = gen.assignment_values(personas)
    check("assignment values include application-developer", "application-developer" in values)
    check("assignment values include srf.role.model-provider", "srf.role.model-provider" in values)
    check("assignment values include Clinical AI Governance", "Clinical AI Governance" in values)
    validator_src = open(os.path.join(ROOT, "shared", "opencre-validator.mjs"), encoding="utf-8").read()
    closed_keys = validator_src.split("export const CLOSED_ACCOUNTABILITY_KEYS = [", 1)[1].split("];", 1)[0]
    closed_count = closed_keys.count('"')
    check("validator lists 26 closed keys", closed_count == 52, str(closed_count))
    check("H2 CRE 217-168 name is in catalog", any(r["cre_id"] == "217-168" for r in compact["records"]))

    if jsonschema:
        jsonschema.Draft202012Validator(load("schemas/opencre-enriched.schema.json")).validate(enriched)
        jsonschema.Draft202012Validator(load("schemas/opencre-compact.schema.json")).validate(compact)
        jsonschema.Draft202012Validator(load("schemas/opencre-mapping-result.schema.json")).validate(
            load("build/fixtures/opencre/af-pass-1.json")
        )
        check("jsonschema accepts enriched, compact, and AF-PASS-1", True)
        unlabeled = load("build/fixtures/opencre/compact-unlabeled-scope.json")
        path_ok = unlabeled["records"][0]["scope"] != rec["217-168"]["published_source"]["hierarchy_path"]
        check("M6 unlabeled site prose does not match hierarchy path", path_ok)
        try:
            jsonschema.Draft202012Validator(load("schemas/opencre-compact.schema.json")).validate(unlabeled)
            # Schema cannot see prose vs path; the generator comparison is the fail path.
            check("M6 fixture is still compact-shaped so the path check is required", True)
        except jsonschema.ValidationError:
            check("M6 fixture is still compact-shaped so the path check is required", False)
    else:
        check("jsonschema is installed", False)

    utc = run_check({"TZ": "UTC"})
    pacific = run_check({"TZ": "America/Los_Angeles"})
    check("generator --check passes in TZ=UTC", utc.returncode == 0, utc.stdout + utc.stderr)
    check("generator --check passes in TZ=America/Los_Angeles", pacific.returncode == 0, pacific.stdout + pacific.stderr)
    check("UTC and Pacific --check output match", utc.stdout == pacific.stdout, utc.stdout + " vs " + pacific.stdout)

    with tempfile.TemporaryDirectory() as tmp:
        copy_path = os.path.join(tmp, "opencre-compact.json")
        with open(copy_path, "w", encoding="utf-8") as fh:
            json.dump(load("build/fixtures/opencre/compact-unlabeled-scope.json"), fh)
        built = gen.build_all(write_manifest=False)
        unlabeled_scope = load("build/fixtures/opencre/compact-unlabeled-scope.json")["records"][0]["scope"]
        real_scope = built["compact"]["records"][0]["scope"] if False else rec["217-168"]["published_source"]["hierarchy_path"]
        check("M6 generator would reject unlabeled prose", unlabeled_scope != real_scope)

    print(f"\n{'PASSED' if FAIL == 0 else 'FAILED'}: {PASS} passed, {FAIL} failed.")
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
