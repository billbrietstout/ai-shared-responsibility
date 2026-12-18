"""Regression checks for the activity-level accountability guidance."""
from pathlib import Path
import json
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
def read(path):
    return (ROOT / path).read_text(encoding="utf-8")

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

    def test_summary_scope(self):
        self.assertIn("layer-level coordination owner", read("index.html"))
        self.assertIn("not a complete RACI", read("tools/srf-stress/index.html"))
        self.assertIn("not a complete RACI", read("llms.txt"))
        self.assertIn("not a complete RACI", read("llms-full.txt"))
        self.assertIn("activity-level assignments separately", read("tools/decision-record/index.html"))

    def test_shared_and_autonomy_guidance(self):
        for path in ("tools/prompts/index.html", "developers/skills/srf-accountability/SKILL.md"):
            content = read(path)
            self.assertRegex(content, r"(?i)split|separate distinct activities")
            self.assertRegex(content, r"(?i)do not invent|instead of inventing|not invented")
            self.assertRegex(content, r"(?i)automatically transfer|transfers automatically")

if __name__ == "__main__":
    unittest.main()
