#!/usr/bin/env python3
"""S73 Security 2: page assertions for visible persona origin labels.

Fails if the Rule H1 origin labels are removed from the personas page,
the healthcare pages, or the relationship map. Run in CI in the
verify-data shard right after the OpenCRE determinism step.
"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fail = []


def check(cond, msg):
    print(("ok  " if cond else "FAIL") + "  " + msg)
    if not cond:
        fail.append(msg)


def read(rel):
    return open(os.path.join(ROOT, rel), encoding="utf-8").read()


personas_page = read("personas/index.html")
check('origin_class === "site_defined"' in personas_page,
      "personas page chooses cards by origin_class")
check("Site extension persona (proposed extension). Not part of the official CoSAI SRF release." in personas_page,
      "personas page extension label text present")
check("provisional until governance ratification" in personas_page,
      "personas page provisional extension wording present")
check("Eight Official Stakeholder Roles and Two Site Extensions" in personas_page,
      "personas structured data name corrected")
check("CoSAI Shared Responsibility Framework (SRF) Personas: Eight Official Stakeholder Roles and Two Site Extensions" in personas_page,
      "personas structured data spells out SRF on first use")
check("CoSAI Shared Responsibility Framework (SRF)" in personas_page,
      "personas page spells out SRF on first use")

howto = read("healthcare/how-to/index.html")
for core in ["AI System Governance", "Data Provider", "Application Developer", "AI Platform Provider"]:
    label = f"Site-defined healthcare specialization of {core}. Not a CoSAI SRF persona."
    check(label in howto, f"healthcare how-to label present: {core}")

health_index = read("healthcare/index.html")
check(health_index.count("(site-defined healthcare specialization)") >= 4,
      "healthcare index labels all four sector names")

controls = read("healthcare/controls/index.html")
check(controls.count("(site-defined, not CoSAI)") >= 4,
      "healthcare controls filter labels all four sector names")
check("origin-suffix" in controls, "healthcare controls suffix kept on one line")

app_js = read("tools/relationship-map/app.js")
check("function personaOriginLabel" in app_js,
      "relationship map origin helper reads origin_class")
check('a.origin_class !== "site_defined"' in app_js,
      "relationship map origin helper keys off origin_class")
check("appendPersonaOriginLabel" in app_js,
      "relationship map origin helper is appended on the details panel")
check(app_js.count("appendPersonaOriginLabel") >= 3,
      "relationship map origin helper is used on chain and non-chain details paths")
check("Not a CoSAI Shared Responsibility Framework (SRF) persona." in app_js,
      "relationship map origin label spells out SRF")
check("Not part of the official CoSAI Shared Responsibility Framework (SRF) release." in app_js,
      "relationship map extension origin label spells out SRF")
check("sectorOriginLabel" in app_js,
      "relationship map sector origin helper present")

if fail:
    print(f"\nFAILED: {len(fail)} check(s) failed")
    sys.exit(1)
print("\nPASSED: persona origin labels present on all checked surfaces")
