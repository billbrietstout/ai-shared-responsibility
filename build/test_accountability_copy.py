"""Regression checks for the activity-level accountability guidance."""
from pathlib import Path
import json
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]

PHRASE = "not a complete ROCA or activity-level accountability assignment"

PART_B_HTML_PAGES = (
    "tools/srf-stress/index.html",
    "tools/schema/index.html",
    "developers/schema/index.html",
    "finance/how-to/index.html",
    "manufacturing/how-to/index.html",
    "framework/nice-mapping/index.html",
)

ROCA_LEAD = "ROCA (Risk, Obligation, Control, Accountable)"


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def whole_word_raci_lines(text):
    lines = []
    for i, line in enumerate(text.splitlines(), start=1):
        if re.search(r"\bRACI\b", line, re.I):
            lines.append((i, line))
    return lines


class AccountabilityCopyTests(unittest.TestCase):
    def test_triage_activities_are_not_shared_layer_assignments(self):
        sample = read("index.html").split('class="sample-disclosure"', 1)[1].split("</details>", 1)[0]
        self.assertNotIn('feature-demo__val">Shared', sample)
        self.assertIn("L2 classify patient data", sample)
        self.assertIn("L2 provider data handling", sample)
        self.assertIn("Illustrative roles", sample)
        canonical = {p["name"] for p in json.loads(read("data/personas.json"))["personas"]}
        assigned = re.findall(r'feature-demo__val">(?:Customer|Provider) · ([^<]+)<', sample)
        self.assertEqual(len(assigned), 6)
        self.assertTrue(set(assigned) <= canonical)

    def test_summary_scope_phrase_once(self):
        for path in (
            "tools/srf-stress/index.html",
            "llms.txt",
            "llms-full.txt",
        ):
            with self.subTest(path=path):
                text = read(path)
                self.assertEqual(text.count(PHRASE), 1)

    def test_llms_files_have_no_whole_word_raci(self):
        for path in ("llms.txt", "llms-full.txt"):
            with self.subTest(path=path):
                self.assertIsNone(re.search(r"\bRACI\b", read(path), re.I))

    def test_part_b_pages_have_no_whole_word_raci(self):
        for path in PART_B_HTML_PAGES:
            with self.subTest(path=path):
                matches = whole_word_raci_lines(read(path))
                self.assertEqual(
                    matches,
                    [],
                    f"Unexpected whole-word RACI in {path}: {matches!r}",
                )

    def test_decision_record_alignment_no_coordination_owner(self):
        paths = (
            "tools/decision-record/index.html",
            "tools/decision-record/app.js",
            "index.html",
            "llms.txt",
            "llms-full.txt",
        )
        for path in paths:
            with self.subTest(path=path):
                self.assertIsNone(re.search(r"coordination owner", read(path), re.I))
        app_js = read("tools/decision-record/app.js")
        self.assertIn("Name the single accountable party", app_js)
        self.assertIn("Accountable party", app_js)
        self.assertIn("ACCOUNTABLE PARTY", app_js)

    def test_llms_files_contain_roca_definition(self):
        for path in ("llms.txt", "llms-full.txt"):
            with self.subTest(path=path):
                self.assertIn(ROCA_LEAD, read(path))

    def test_decision_record_activity_level_note(self):
        self.assertIn("activity-level assignments separately", read("tools/decision-record/index.html"))

    def test_shared_and_autonomy_guidance(self):
        for path in ("tools/prompts/index.html", "developers/skills/srf-accountability/SKILL.md"):
            content = read(path)
            self.assertRegex(content, r"(?i)split|separate distinct activities")
            self.assertRegex(content, r"(?i)do not invent|instead of inventing|not invented")
            self.assertRegex(content, r"(?i)automatically transfer|transfers automatically")


if __name__ == "__main__":
    unittest.main()