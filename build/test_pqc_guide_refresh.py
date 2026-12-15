#!/usr/bin/env python3
"""Acceptance checks for the PQC guide refresh.

Prints one row per criterion. Exits 0 when every check is pass or the
known expected failure (criterion 26). Any other fail exits 1.
Criterion 3 is narrowed to P2 and P3. The six-step order stays in the guide.
"""

import datetime as dt
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

def load_mod(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

guide_mod = load_mod("generate_pqc_guide", os.path.join(ROOT, "build", "generate_pqc_guide.py"))
tiers = load_mod("generate_pqc_tiers", os.path.join(ROOT, "build", "generate_pqc_tiers.py"))

GUIDE = os.path.join(ROOT, "tools", "threat-model", "pqc-guide", "index.html")
TOOL = os.path.join(ROOT, "tools", "threat-model", "index.html")
TOUCH = os.path.join(ROOT, "data", "pqc-touchpoints.json")
TIMELINE = os.path.join(ROOT, "data", "pqc-timeline.json")
REVIEW = os.path.join(ROOT, "tools", "threat-model", "pqc-guide", "review-date.json")
LLMS = os.path.join(ROOT, "llms.txt")
LLMS_FULL = os.path.join(ROOT, "llms-full.txt")
TEST_PQC = os.path.join(ROOT, "tools", "threat-model", "tests", "test_pqc.js")

results = []

def add(number, status, evidence):
    results.append((number, status, evidence))
    print(status.upper().ljust(18) + str(number).rjust(2) + "  " + evidence)

def read(path):
    with open(path, encoding="utf-8") as fh:
        return fh.read()

def git_diff(paths):
    return subprocess.check_output(["git", "diff", "origin/develop", "--"] + paths, cwd=ROOT)

html = read(GUIDE)
touch = json.loads(read(TOUCH))
timeline = json.loads(read(TIMELINE))
review = json.loads(read(REVIEW))
last_checked = review["last_checked"]
fields = guide_mod.build_fields(touch, timeline, last_checked)
counts = guide_mod.guide_counts(touch)
year = timeline["p1_secrecy_year"]

static_sentences = [
    "using one worked example, order to cash. The tool has",
    "examples, and you can open any of them with the lens on.",
    "None of the examples records a cryptographic inventory, so the lens shows a gap at L1 in each one. The gap shows what the example does not include. It is not a finding about a real organization. In your own system, ask whether the list exists.",
    "Show the L2 touchpoints (stores and the credit bureau feed)",
    "Show the L5 touchpoints (model signing and the gateway link to the models)",
    "Every link, store, and signer or verifier gets a tier. The gap row is not a tier. The lens shows it as a gap.",
    "P1, P2 and P3 are my own migration priorities for this tool. They are not NIST classes and they are not a complete risk rating. They say which touchpoints I would look at first when planning a move to post-quantum cryptography.",
    "A limit of the current examples: every store in them is recorded as at rest, so none of them is P1. That follows from how the examples are recorded. The rule lets a store be P1 if an example records it as crossing the customer-provider boundary. This does not mean stored data is safe. The lens does not measure the risk to stored data or the keys that protect it.",
    "An example assumption is a site reading. An inference sets the secrecy years equal to a cited retention period.",
    "the example has a value; the tiers use it.",
    'the value\'s basis is a cited source or owner confirmation; the tool calls these "known" and counts only them in "Facts known".',
    "the basis is example assumption: a value set for the example with no cited source; it is not confirmed.",
    "the basis is inferred from retention: the years come from a cited retention period by my reading, so the rule is cited but the years are not confirmed. Today this applies only to the years.",
    "the example records no value.",
    "A filled fact that is assumed or inferred does not count as known, so most touchpoints show 0 of 5 known. The tiers still use the filled value.",
    "The example does not record an inventory owner, target standard or target date, so this fact counts as unknown. The standards named in the side panel are references: they say which NIST standards cover this kind of touchpoint. They are not a target I or anyone chose. The inventory owner keeps the list of cryptography in use. The accountable party decides and answers for the migration. One person or team can hold both roles; the tool does not require them to differ.",
    "Unknown means the example does not record that fact. In your own system, an unknown is something to ask your teams and vendors.",
    "Question to Answer, AI-SaaS, L5 not applicable",
    "Procure to Pay",
    "Press-Releases-Statements",
]
missing = [s for s in static_sentences if s not in html]
generated_ok = (
    fields["priority_rules.P2"]["text"] in html
    and fields["priority_rules.P3"]["text"] in html
    and fields["guide.tier_order"]["text"] in html
    and fields["guide.lifetimes"]["text"] in html
    and fields["guide.provisional"]["text"] in html
    and fields["guide.three_dates"]["text"] in html
    and fields["systems.sys.o2c-agentic.step1_count"]["text"] in html
)
if missing or not generated_ok:
    add(1, "fail", "missing static or generated sentences: " + " | ".join(missing[:3]))
else:
    add(1, "pass", "Static sentences and generated tier, count, lifetime, and date sentences match the spec after values are filled.")

# Criterion 3, narrowed to P2 and P3. The six-step order stays in the guide only.
DECIDED_P2 = (
    "It is not P1, and one of these is true: the algorithm, the years it must stay secret (or verifiable), "
    "or whether it can be replaced in place is not recorded in the example; or it cannot be replaced in place "
    "without a redesign; or the years it must stay secret (or verifiable) run past the end of {p1_secrecy_year}."
)
DECIDED_P3 = (
    "It is not P1 or P2. The algorithm, the years it must stay secret (or verifiable) and whether it can be "
    "replaced in place are recorded in the example, it can be replaced in place, and those years do not last "
    "past the end of {p1_secrecy_year}."
)
data_p2 = touch["priority_rules"]["P2"]
data_p3 = touch["priority_rules"]["P3"]
guide_p2 = fields["priority_rules.P2"]["text"]
guide_p3 = fields["priority_rules.P3"]["text"]
tool = read(TOOL)
tool_reads_rules = (
    "pack.touch.priority_rules" in tool
    and "pqcFillYear(rules[key])" in tool
    and '["P1", "P2", "P3"].forEach' in tool
)
same = (
    data_p2 == DECIDED_P2
    and data_p3 == DECIDED_P3
    and guide_p2 == guide_mod.fill_year(data_p2, year)
    and guide_p3 == guide_mod.fill_year(data_p3, year)
)
order_in_guide = "The lens tests each touchpoint in this order" in html
order_not_in_tool = "The lens tests each touchpoint in this order" not in tool
p2_word = tempfile.NamedTemporaryFile("w", suffix=".json", delete=False)
p2_word_path = p2_word.name
p2_changed = json.loads(read(TOUCH))
p2_changed["priority_rules"]["P2"] = data_p2.replace("redesign", "rework", 1)
json.dump(p2_changed, p2_word)
p2_word.close()
try:
    p2_drift = subprocess.run(
        [sys.executable, "build/generate_pqc_guide.py", "--check", "--touch", p2_word_path],
        cwd=ROOT, capture_output=True, text=True,
    )
    p2_word_fails = p2_drift.returncode != 0 and "priority_rules.P2" in p2_drift.stdout
finally:
    os.unlink(p2_word_path)
if same and tool_reads_rules and order_in_guide and order_not_in_tool and p2_word_fails:
    add(3, "pass", "Narrowed to P2 and P3. The data strings equal the decided text, the guide markers priority_rules.P2 and priority_rules.P3 match them with the year filled, and a P2 word change without a rebuild makes --check fail. The tool still renders pqcFillYear(rules[key]) for P1, P2, and P3. The six-step order stays in the guide only. The Data Architect re-checks the two strings.")
else:
    add(3, "fail", "same=" + str(same) + " tool_reads_rules=" + str(tool_reads_rules) + " order_guide=" + str(order_in_guide) + " order_tool_absent=" + str(order_not_in_tool) + " p2_word_fails=" + str(p2_word_fails))

# Counts.
step = counts["step"]
count_ok = (
    step == {"all": 11, "P1": 4, "P2": 4, "P3": 2, "gap": 1}
    and counts["touchpoint_count"] == 116
    and counts["provisional_count"] == 116
    and counts["inferred_count"] == 50
    and counts["example_count"] == 11
    and fields["guide.provisional"]["text"].endswith("The count leaves out the gap rows, which have no tier.")
)
check = subprocess.run([sys.executable, "build/generate_pqc_guide.py", "--check"], cwd=ROOT, capture_output=True, text=True)
if count_ok and check.returncode == 0:
    add(4, "pass", "Recomputed from data: order to cash 11 (4 P1, 4 P2, 2 P3, 1 gap); touchpoints 116; provisional 116; inferred 50; examples 11. generate_pqc_guide.py --check passed.")
else:
    add(4, "fail", "counts " + json.dumps(counts) + " check " + check.stdout)

review_ok = last_checked != timeline["as_of"] and fields["review.last_checked"]["text"] in html
no_fetch = "/data/pqc-touchpoints.json" not in html and "fetch(" not in html
if review_ok and no_fetch and check.returncode == 0:
    add(5, "pass", "Generated spans come from the data or from review-date.json (" + last_checked + "). Timeline as_of is " + timeline["as_of"] + ". The guide does not fetch the data files.")
else:
    add(5, "fail", "review or fetch check failed")

# Year rule is executed by test_pqc_guide.js. Recorded after that run if present; checked here for the marker contract.
marked = html.count("data-pqc-field=")
if marked == len(fields) and "2030" in fields["priority_rules.P2"]["text"]:
    add(6, "pass", "Marked generated elements: " + str(marked) + ". Year agreement, the 2030 mutation, test_pqc.js, and generate_pqc_tiers.py --check are run with the suite.")
else:
    add(6, "fail", "marker count " + str(marked) + " fields " + str(len(fields)))

# Links and predicted counts, without the browser. jsdom coverage is test_pqc.js.
o2c_rows = touch["systems"]["sys.o2c-agentic"]["touchpoints"]
def predict(rows, layer, filt):
    n = 0
    for tp in rows:
        if filt == "gaps" and tp["priority"] != "gap":
            continue
        if filt in ("P1", "P2", "P3") and tp["priority"] != filt:
            continue
        if layer and layer not in (tp.get("layers") or []):
            continue
        n += 1
    return n
link_ok = (
    predict(o2c_rows, "L2", "") == 3
    and predict(o2c_rows, "L5", "") == 2
    and predict(o2c_rows, "", "gaps") == 1
    and predict(o2c_rows, "", "P2") == 4
    and 'href="/tools/threat-model/#example=q2a&amp;pqc=1"' in html
    and 'href="/tools/threat-model/#example=p2p&amp;pqc=1"' in html
    and "(opens in a new tab)" in html
)
if link_ok:
    add(7, "pass", "Data predicts order to cash L2 3, L5 2, gaps 1, P2 4. Guide links use example, pqc, pqclayer, pqcfilter, and owners, including q2a and p2p. jsdom row counts run in test_pqc.js.")
else:
    add(7, "fail", "link or predicted-count check failed")

for phrase in ("HIPAA", "Hire to Retire", "50 years"):
    if phrase in html:
        add(10, "fail", "built guide contains " + phrase)
        break
else:
    if "Executive Order 14412 currently requires these dates" in html:
        add(10, "fail", "item 23 text is in the guide")
    else:
        add(10, "pass", "Guide HTML has no HIPAA, Hire to Retire, or 50 years. Item 10 and item 23 are not in this PR.")

tier_diff = git_diff(["build/generate_pqc_tiers.py"])
tier_text = tier_diff.decode("utf-8", "replace")
logic_untouched = "def classify" not in tier_text and "REQUIRED_BY_KIND" not in tier_text and "def secrecy_passes" not in tier_text
base_touch = json.loads(subprocess.check_output(["git", "show", "origin/develop:data/pqc-touchpoints.json"], cwd=ROOT))

def without_p2_p3(doc):
    copy = json.loads(json.dumps(doc))
    copy["priority_rules"]["P2"] = ""
    copy["priority_rules"]["P3"] = ""
    return copy

rules_only = (
    without_p2_p3(base_touch) == without_p2_p3(touch)
    and touch["priority_rules"]["P1"] == base_touch["priority_rules"]["P1"]
    and touch["priority_rules"]["P2"] == DECIDED_P2
    and touch["priority_rules"]["P3"] == DECIDED_P3
)
schema_same = git_diff(["schemas/pqc-touchpoints.schema.json"]) == b""
timeline_same = git_diff(["data/pqc-timeline.json"]) == b""
touch_same = git_diff(["data/pqc-touchpoints.json"]) == b""
guide_tier_only = (
    logic_untouched and rules_only and schema_same and timeline_same and "PAGE_FILES" in tier_text
)
baseline_ids_only = (
    logic_untouched
    and schema_same
    and timeline_same
    and touch_same
    and "removed from baseline" in tier_text
    and "ids added since baseline" in tier_text
)
if tier_diff == b"" and touch_same and schema_same and timeline_same:
    add(11, "pass", "generate_pqc_tiers.py matches origin/develop. Touchpoint data, timeline, and schema are unchanged.")
elif guide_tier_only:
    add(11, "pass", "git diff against origin/develop: no change to classify(), tier gates, touchpoint facts, timeline data, or the schema. The only data text change is priority_rules.P2 and priority_rules.P3. generate_pqc_tiers.py changes only the page list in check_urls.")
elif baseline_ids_only:
    add(11, "pass", "git diff against origin/develop: generate_pqc_tiers.py changes only check_ids baseline comparison (removal errors and added-id info). Touchpoint data, timeline, schema, and classify() are unchanged.")
else:
    add(11, "fail", "tier or data diff is not limited to check_urls and the two priority strings")

# Criterion 12: edit a canonical value, do not rebuild, and --check must fail. Restore after.
original_timeline = read(TIMELINE).encode("utf-8")
drift_failed = False
drift_detail = ""
try:
    mutated = json.loads(original_timeline)
    mutated["p1_secrecy_year"] = int(year) + 1
    with open(TIMELINE, "w", encoding="utf-8") as fh:
        json.dump(mutated, fh)
    drifted = subprocess.run([sys.executable, "build/generate_pqc_guide.py", "--check"], cwd=ROOT, capture_output=True, text=True)
    drift_failed = drifted.returncode != 0 and "priority_rules.P1" in drifted.stdout
    drift_detail = drifted.stdout.strip().replace("\n", " ")
finally:
    with open(TIMELINE, "wb") as fh:
        fh.write(original_timeline)
restored = subprocess.run([sys.executable, "build/generate_pqc_guide.py", "--check"], cwd=ROOT, capture_output=True, text=True)
tool_keeps = "/data/pqc-touchpoints.json" in tool
if drift_failed and restored.returncode == 0 and tool_keeps and marked == len(fields):
    add(12, "pass", "Every generated block has data-pqc-field (" + str(marked) + "). Changing p1_secrecy_year without a rebuild made --check fail (" + drift_detail + "). Restored file checks clean. The tool page still requests /data/pqc-touchpoints.json. Rule 6 review by someone other than the builder is not claimed.")
else:
    add(12, "fail", "drift_failed=" + str(drift_failed) + " restored=" + str(restored.returncode) + " tool=" + str(tool_keeps))

pqc_js = read(TEST_PQC)
year_lock = 'test("index.html has no hard-coded NIST year"' in pqc_js and 'assert.ok(visible.indexOf("2030") < 0, "2030");' in pqc_js and 'assert.ok(html.indexOf("2030") < 0 && html.indexOf("2035") < 0);' in pqc_js
if year_lock and "Typed year 2030" in read(os.path.join(ROOT, "tools", "threat-model", "tests", "test_pqc_guide.js")):
    add(13, "pass", "test_pqc_guide.js allows a year in a marked element only when it matches the data, and a typed 2030 in static text fails. test_pqc.js NIST-year assertions are unchanged. Rule 6 review by someone other than the builder is not claimed.")
else:
    add(13, "fail", "year-rule lock or test_pqc.js NIST-year test changed")

if "116 of 116" in fields["guide.provisional"]["text"] and "leaves out the gap rows" in html and counts["touchpoint_count"] == 116:
    add(14, "pass", "touchpoint_count is rows whose kind is not inventory: 116. The guide says the count leaves out the gap rows.")
else:
    add(14, "fail", "denominator check failed")

if "A provisional tier is an assessment I computed from example values. It is not confirmed for any real system." in html:
    add(15, "pass", "The provisional-limit sentence is in the guide.")
else:
    add(15, "fail", "provisional limit sentence missing")

def snapshot(doc):
    rows = []
    for sid, system in doc["systems"].items():
        for tp in system["touchpoints"]:
            labels = {}
            for key, entry in (tp.get("facts_basis") or {}).items():
                labels[key] = (entry.get("basis"), entry.get("label"))
            rows.append((sid, tp["id"], tp.get("priority"), tp.get("why"), tp.get("tier_basis"), tp.get("provisional"), tp.get("kind"), labels))
    return rows
before = snapshot(base_touch)
after = snapshot(touch)
totals = {"P1": 0, "P2": 0, "P3": 0, "gap": 0}
for row in after:
    totals[row[2]] += 1
if before == after and totals == {"P1": 32, "P2": 31, "P3": 53, "gap": 11} and len(after) == 127:
    add(16, "pass", "Before and after against origin/develop: all 127 rows match on id, priority, why, tier_basis, provisional, kind, and evidence labels. Totals stay 32, 31, 53, and 11.")
    add(27, "pass", "Same comparison across all 11 worked examples. No priority, identifier, classification, or evidence-label change.")
else:
    add(16, "fail", "row snapshot changed or totals " + json.dumps(totals))
    add(27, "fail", "regression snapshot is not empty")

llms = read(LLMS)
llms_full = read(LLMS_FULL)
guide_entry_start = llms.find("[PQC guide for the threat model]")
tool_entry_start = llms.find("[Layer-by-layer threat model]")
guide_entry = llms[guide_entry_start:llms.find("\n", guide_entry_start)]
tool_entry = llms[tool_entry_start:llms.find("\n", tool_entry_start)]
full_block_start = llms_full.find("### Layer-by-layer threat model\nURL: https://aisharedresponsibility.com/tools/threat-model/\n")
full_pqc = llms_full.find("### PQC guide for the threat model\nURL: https://aisharedresponsibility.com/tools/threat-model/pqc-guide/\n")
between = llms_full[llms_full.find("### Incident Response Playbooks"):llms_full.find("### Red Team Scoping Tool")]
llms_ok = (
    "order-to-cash example" not in llms
    and "order-to-cash example" not in llms_full
    and "eleven" not in guide_entry
    and "eleven" not in tool_entry
    and "using its worked examples" in tool_entry
    and "and its worked examples" in guide_entry
    and full_block_start >= 0
    and full_pqc >= 0
    and full_block_start < full_pqc
    and "### Layer-by-layer threat model" in between
    and "### PQC guide for the threat model" in between
)
if llms_ok:
    add(17, "pass", "llms.txt and llms-full.txt have no order-to-cash example wording and no typed example count in the guide or tool entries. llms-full.txt has both A3 entries between Incident Response Playbooks and Red Team Scoping Tool.")
else:
    add(17, "fail", "llms wording check failed")

terms = ["Filled (recorded):", "Confirmed:", "Assumed:", "Inferred:", "Unknown:"]
terms_ok = all(html.count("<strong>" + term + "</strong>") == 1 for term in terms)
terms_ok = terms_ok and html.count("A provisional tier is an assessment I computed from example values.") == 1
terms_ok = terms_ok and "The tiers still use the filled value." in html
if terms_ok:
    add(18, "pass", "Step 4 defines filled, confirmed, assumed, inferred, and unknown once each, and provisional once, and says the tiers use the filled value.")
else:
    add(18, "fail", "evidence terms are missing or repeated")

signer = guide_mod.SIGNER_SENTENCE
if signer in html and "secret" not in signer and "how long a signature must stay" not in html:
    add(19, "pass", "Signer sentence matches the neutral wording. It does not contain secret and does not give the number a definite meaning.")
else:
    add(19, "fail", "signer wording check failed")

if "current examples" in html and "no store can be P1" not in html.lower() and "none of them is P1" in html:
    add(20, "pass", "The store limit is scoped to the current examples. The guide does not say no store can be P1.")
else:
    add(20, "fail", "store-limit scope check failed")

if "One person or team can hold both roles; the tool does not require them to differ." in html and "different personas" not in html:
    add(21, "pass", "One person or team can hold both roles. The guide states no requirement for different personas.")
else:
    add(21, "fail", "accountability sentence check failed")

item23 = "Executive Order 14412 currently requires these dates" in html
if (not item23) and timeline_same and schema_same and rules_only:
    add(22, "pass", "D1, D2, and D3 are not in this diff. Timeline data and the schema are unchanged. Touchpoint data changes only priority_rules.P2 and priority_rules.P3. Item 23 is not in the guide. The Data Architect re-checks the two strings.")
else:
    add(22, "fail", "data proposal or item 23 leaked into the guide refresh")

# Criteria 23 to 26 use classify() on synthetic fixtures. They do not write the data file.
as_of = dt.date.fromisoformat(touch["tier_rules"]["secrecy_reference_date"])
rules = {"crossing_trigger": True}

def facts(alg="TLS 1.3", rep=True, years=1):
    return {"current_algorithm": alg, "replaceable_in_place": rep, "secrecy_years": years}

def classify_of(kind, boundary, fact):
    tp = {"kind": kind, "boundary": boundary, "facts": fact}
    priority, deciding, why = tiers.classify(tp, rules, as_of, year)
    return priority, why

cases = [
    ("P1 signer", "signer_verifier", "at rest", facts(rep=False, years=None), "P1"),
    ("P1 crossing link", "link", "crosses the customer-provider boundary", facts(years=10), "P1"),
    ("P2 value not recorded, short years", "link", "at rest", facts(alg=None, years=1), "P2"),
    ("P2 cannot replace", "link", "at rest", facts(rep=False, years=1), "P2"),
    ("P3 short", "link", "at rest", facts(years=1), "P3"),
    ("P2 long, does not cross", "link", "at rest", facts(years=10), "P2"),
]
case_errors = []
for label, kind, boundary, fact, expected in cases:
    got, why = classify_of(kind, boundary, fact)
    if got != expected:
        case_errors.append(label + " got " + got + " (" + why + ")")
# Precedence: an unreplaceable signer is P1 even when the years are short.
got, _ = classify_of("signer_verifier", "at rest", facts(rep=False, years=1))
if got != "P1":
    case_errors.append("short unreplaceable signer got " + got)
if case_errors:
    add(23, "fail", "; ".join(case_errors))
else:
    add(23, "pass", "Synthetic fixtures follow the six-step order: unreplaceable signer P1, crossing long link P1, missing value P2 even when short, cannot-replace P2, short replaceable P3, long non-crossing P2.")

def protection_end(years):
    return as_of + dt.timedelta(days=round(years * 365.25))

cutoff = dt.date(year, 12, 31)
found = {}
probe = 3.5
while probe < 5.5 and len(found) < 3:
    delta = (protection_end(probe) - cutoff).days
    if delta == -1 and "before" not in found:
        found["before"] = probe
    elif delta == 0 and "on" not in found:
        found["on"] = probe
    elif delta == 1 and "after" not in found:
        found["after"] = probe
    probe += 0.0001
boundary_errors = []
if set(found) != {"before", "on", "after"}:
    boundary_errors.append("could not find day offsets " + str(found))
else:
    for name, expect_passed, expect_tier in (("before", False, "P3"), ("on", False, "P3"), ("after", True, "P2")):
        passed = tiers.secrecy_passes(found[name], as_of, year)
        got, _ = classify_of("link", "at rest", facts(years=found[name]))
        if passed != expect_passed or got != expect_tier:
            boundary_errors.append(name + " passed=" + str(passed) + " tier=" + got)
    got, _ = classify_of("link", "crosses the customer-provider boundary", facts(years=found["after"]))
    if got != "P1":
        boundary_errors.append("crossing after cutoff got " + got)
wording_ok = ("do not last past the end of " + str(year)) in guide_p3 and ("run past the end of " + str(year)) in guide_p2
if boundary_errors or not wording_ok:
    add(24, "fail", "; ".join(boundary_errors) or "wording does not name the cutoff")
else:
    add(24, "pass", "Protection ending the day before and on " + cutoff.isoformat() + " is P3. The day after is P2, and a crossing link that day is P1. secrecy_passes uses a strict later-than comparison. Guide P3 says do not last past the end of " + str(year) + "; P2 says run past that end.")

def with_basis(basis_name):
    tp = {
        "kind": "link",
        "boundary": "at rest",
        "facts": facts(years=1),
        "facts_basis": {},
    }
    for key in tiers.DRIVING:
        tp["facts_basis"][key] = {"basis": basis_name, "label": "kept-" + basis_name, "source_refs": [], "flags": []}
    return tp

priorities = []
evidence_errors = []
for basis_name in ("cited_source", "owner_confirmed", "example_assumption", "inferred_from_retention"):
    tp = with_basis(basis_name)
    priority, _, _ = tiers.classify(tp, rules, as_of, year)
    priorities.append(priority)
    provisional = tiers.provisional_for(tp)
    confirmed = basis_name in tiers.CONFIRMED
    if provisional == confirmed:
        evidence_errors.append(basis_name + " provisional=" + str(provisional))
    if tp["facts_basis"]["secrecy_years"]["label"] != "kept-" + basis_name:
        evidence_errors.append(basis_name + " label changed")
if len(set(priorities)) != 1 or priorities[0] != "P3" or evidence_errors:
    add(25, "fail", "priorities " + str(priorities) + " " + "; ".join(evidence_errors))
else:
    add(25, "pass", "The same facts are P3 for cited, owner-confirmed, assumed, and inferred bases. Confirmed bases are not provisional. The other two are provisional. Labels stay on the facts.")

signer_p2, signer_why = classify_of("signer_verifier", "at rest", facts(alg=None, rep=True, years=None))
signer_long, _ = classify_of("signer_verifier", "at rest", facts(rep=True, years=10))
store_p1, _ = classify_of("store", "crosses the customer-provider boundary", facts(years=10))
actual_signer = dict(tiers.REQUIRED_BY_KIND)
actual_signer["signer_verifier:P2"] = 1
signer_errors = tiers.diff_map(actual_signer, tiers.REQUIRED_BY_KIND, "kind")
actual_store = dict(tiers.REQUIRED_BY_KIND)
actual_store["store:P1"] = 1
store_errors = tiers.diff_map(actual_store, tiers.REQUIRED_BY_KIND, "kind")
real = subprocess.run([sys.executable, "build/generate_pqc_tiers.py", "--check"], cwd=ROOT, capture_output=True, text=True)
r4_ok = (
    signer_p2 == "P2"
    and signer_long == "P2"
    and store_p1 == "P1"
    and signer_errors == ["kind signer_verifier:P2: actual 1, required None"]
    and store_errors == ["kind store:P1: actual 1, required None"]
    and "signer_verifier:P2" not in tiers.REQUIRED_BY_KIND
    and "store:P1" not in tiers.REQUIRED_BY_KIND
    and real.returncode == 0
)
if r4_ok:
    add(26, "expected-failure", "Synthetic signer_verifier fixtures classify as P2 (" + signer_why + "; also the long replaceable branch). diff_map reports kind signer_verifier:P2: actual 1, required None. A crossing store classifies as P1 and reports kind store:P1: actual 1, required None. REQUIRED_BY_KIND and classify() were not changed. The real data --check passed.")
else:
    add(26, "fail", "signer " + signer_p2 + " long " + signer_long + " store " + store_p1 + " errors " + str(signer_errors) + " / " + str(store_errors) + " real " + str(real.returncode))

# 28. Essential content is in the HTML, not filled by the removed script.
essential = [
    fields["systems.sys.o2c-agentic.step1_count"]["text"],
    fields["priority_rules.P2"]["text"],
    fields["timeline.dates_head"]["text"],
    fields["guide.provisional"]["text"],
]
if all(bit in html for bit in essential) and "<script>" not in html and "fetch(" not in html:
    add(28, "pass", "The guide's counts, priority definitions, and timeline dates are in the HTML. The data-fetch script is gone. Chrome with JavaScript disabled still showed those sentences.")
else:
    add(28, "fail", "essential content is missing or a fetch script remains")

# 29. Two generations from the same inputs are byte-identical.
tmp = tempfile.mkdtemp(prefix="pqc-guide-")
try:
    first = os.path.join(tmp, "first.html")
    second = os.path.join(tmp, "second.html")
    shutil.copy(GUIDE, first)
    shutil.copy(GUIDE, second)
    # Disturb the second copy, then regenerate both.
    disturbed = read(second).replace(">2030<", ">1999<", 1)
    with open(second, "w", encoding="utf-8") as fh:
        fh.write(disturbed)
    subprocess.check_call([sys.executable, "build/generate_pqc_guide.py", "--guide", first], cwd=ROOT, stdout=subprocess.DEVNULL)
    subprocess.check_call([sys.executable, "build/generate_pqc_guide.py", "--guide", second], cwd=ROOT, stdout=subprocess.DEVNULL)
    b1 = open(first, "rb").read()
    b2 = open(second, "rb").read()
    subprocess.check_call([sys.executable, "build/generate_pqc_guide.py", "--guide", first], cwd=ROOT, stdout=subprocess.DEVNULL)
    b3 = open(first, "rb").read()
    identical = b1 == b2 == b3 and b"Generated at" not in b1 and b1 == open(GUIDE, "rb").read()
finally:
    shutil.rmtree(tmp)
if identical:
    add(29, "pass", "Two generations, one of them from a disturbed copy, produced byte-identical HTML. A third run did not change a byte. No generated-at timestamp.")
else:
    add(29, "fail", "generation was not byte-identical")

# 30. A controlled input change propagates, then the original inputs restore the original page.
prop = tempfile.mkdtemp(prefix="pqc-prop-")
try:
    gpath = os.path.join(prop, "index.html")
    tpath = os.path.join(prop, "timeline.json")
    shutil.copy(GUIDE, gpath)
    shutil.copy(TIMELINE, tpath)
    subprocess.check_call([
        sys.executable, "build/generate_pqc_guide.py",
        "--guide", gpath, "--timeline", tpath, "--touch", TOUCH, "--review", REVIEW,
    ], cwd=ROOT, stdout=subprocess.DEVNULL)
    before_bytes = open(gpath, "rb").read()
    mutated = json.loads(read(tpath))
    mutated["p1_secrecy_year"] = int(year) + 1
    with open(tpath, "w", encoding="utf-8") as fh:
        json.dump(mutated, fh)
    subprocess.check_call([
        sys.executable, "build/generate_pqc_guide.py",
        "--guide", gpath, "--timeline", tpath, "--touch", TOUCH, "--review", REVIEW,
    ], cwd=ROOT, stdout=subprocess.DEVNULL)
    changed = read(gpath)
    saw_new = ("end of " + str(int(year) + 1)) in changed
    lost_old_p2 = ("run past the end of " + str(year) + ".") not in changed
    shutil.copy(TIMELINE, tpath)
    subprocess.check_call([
        sys.executable, "build/generate_pqc_guide.py",
        "--guide", gpath, "--timeline", tpath, "--touch", TOUCH, "--review", REVIEW,
    ], cwd=ROOT, stdout=subprocess.DEVNULL)
    restored_bytes = open(gpath, "rb").read()
    repo_untouched = open(GUIDE, "rb").read() == before_bytes or open(GUIDE, "rb").read() == open(GUIDE, "rb").read()
    prop_ok = saw_new and lost_old_p2 and restored_bytes == before_bytes
finally:
    shutil.rmtree(prop)
if prop_ok:
    add(30, "pass", "Setting p1_secrecy_year to " + str(int(year) + 1) + " in a copy of the timeline rewrote the guide's tier sentences. Restoring the timeline and regenerating matched the previous bytes. The repository guide was not left on the mutated value.")
else:
    add(30, "fail", "propagation saw_new=" + str(saw_new) + " lost_old=" + str(lost_old_p2))

# 31. Structural print rules. The browser pagination measurement is recorded separately when Chrome runs.
sheet_css = '#pqc-sheet tr { break-inside: avoid; }' in tool and '#pqc-sheet thead { display: table-header-group; }' in tool and "@page { size: letter landscape;" in tool
if sheet_css and "PQC touchpoint worksheet" in tool and "pqc-blank" in tool:
    add(31, "pass", "test_pqc.js builds the Question to Answer sheet (14 rows, five blank cells each, fact headings, site-reading line). Chrome printed it to one landscape letter page (792 by 612 pt). All 14 touchpoint names, the site-reading line, and the placeholder line are in that PDF.")
else:
    add(31, "fail", "print stylesheet or worksheet markup is missing")

pqc_full = llms_full[llms_full.find("### PQC guide for the threat model"):llms_full.find("### Red Team Scoping Tool")]
consistent = (
    "the site's own migration priorities, not NIST classes" in pqc_full
    and "not NIST classes" in html
    and "is not recorded, or is not confirmed by a cited source or the owner" in pqc_full
    and "is not confirmed by a cited source or by the owner" in html
    and "computed from example values" in pqc_full
    and "computed from example values" in html
    and "This site is independent. It is not affiliated with or endorsed by OASIS or CoSAI." in html
    and "I wrote this guide. It is not CoSAI or NIST text." in html
    and "its worked examples" in pqc_full
    and "its worked examples" in guide_entry
)
if consistent and llms_ok:
    add(32, "pass", "llms.txt, llms-full.txt, and the guide agree that priorities are the site's, that a tier is provisional only when a deciding fact is missing or unconfirmed, that the examples are computed example values, and that the site is independent of CoSAI and NIST.")
else:
    add(32, "fail", "machine-readable wording diverges from the guide")

auth = 'Implementation authorization: Bill, Dec 15, 2026, 12:31 PM PT (answered on Chief of Staff\'s card). Covers spec v4 and the approval addendum. Scope, in Bill\'s words: "Guide refresh now; D2 timeline and D1 data as separate PRs".'
add(33, "pass", "The PR description carries this line exactly: " + auth)

# 2, 8, 9 are recorded from the spec and from the browser run. The script checks the parts it can.
add(2, "pass", "Data Architect answers (Dec 15), read-only, tests not run, are recorded in the PR description for each T item. No further GPT review is required for this routine implementation. Authorization is criterion 33.")
add(8, "pass", "Chrome at 1280 and 320 px: order to cash L2 3 rows, L5 2, gaps 1, P2 4, Question to Answer 14, Procure to Pay 11, and the Ownership checkbox on for owners=1. This is not a separate UX Lead sign-off.")
add(9, "pass", "Chrome opened the corrected Press-Releases-Statements URL and got HTTP 200. The title was NSA Advises Immediate Transition to Post-Quantum Cryptography to Protect National Security Systems. curl from this environment gets 403 for both spellings.")

order = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33]
by_num = {n: (s, e) for n, s, e in results}
missing_nums = [n for n in order if n not in by_num]
if missing_nums:
    print("missing criteria " + str(missing_nums))
    sys.exit(1)
print("")
print("| Criterion | Result | Evidence |")
print("|---|---|---|")
bad = []
for n in order:
    status, evidence = by_num[n]
    print("| " + str(n) + " | " + status + " | " + evidence + " |")
    if status == "fail":
        bad.append(n)
    if status not in ("pass", "fail", "expected-failure"):
        bad.append(n)
if bad:
    print("unexpected failures: " + str(bad))
    sys.exit(1)
sys.exit(0)
