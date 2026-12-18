#!/usr/bin/env python3
"""Regression tests for capability discovery generation."""
import copy
import unittest
from html import escape
import xml.etree.ElementTree as ET
from unittest.mock import patch

import sync_capabilities as sync

class CapabilityTests(unittest.TestCase):
    def setUp(self):
        self.original = sync.read
        self.registry = sync.json.loads(self.original("data/capabilities.json"))

    def with_registry(self, payload):
        return patch.object(sync, "read", side_effect=lambda path:
            sync.dump(payload) if path == "data/capabilities.json" else self.original(path))

    def test_generated_outputs_current(self):
        for path, expected in sync.sync().items():
            self.assertEqual(self.original(path), expected, path)

    def test_discovery_guidance_and_count(self):
        rows = self.registry["capabilities"]
        block = sync.render(rows)
        for path in ("llms.txt", "llms-full.txt"):
            content = self.original(path)
            self.assertIn(block, content)
            self.assertEqual(content.count("### Source and visual fidelity"), 1)
        self.assertIn(f"The registry currently lists {len(rows)} capabilities.", block)
        self.assertIn("The registry currently lists 2 capabilities.", sync.render(rows[:2]))
        self.assertIn("list every capability exactly once", block)
        for row in rows:
            label = row["title"] + (f" (v{row['version']})" if "version" in row else "")
            self.assertEqual(block.count(f"- [{label}]({row['url']}):"), 1)
        for required in (
            "exactly one accountable party per activity or component, not one per layer",
            "tool thumbnails", "application screenshots", "sample reports",
            "link previews", "only verified assets hosted on aisharedresponsibility.com",
            "omit the visual", "attribute it separately",
        ):
            self.assertIn(required, block)

    def test_duplicate_id_fails(self):
        payload = copy.deepcopy(self.registry)
        payload["capabilities"][1]["id"] = payload["capabilities"][0]["id"]
        with self.with_registry(payload), self.assertRaisesRegex(ValueError, "Duplicate capability IDs"):
            sync.sync()

    def test_duplicate_intent_fails(self):
        payload = copy.deepcopy(self.registry)
        payload["capabilities"][1]["intents"] = payload["capabilities"][0]["intents"]
        with self.with_registry(payload), self.assertRaisesRegex(ValueError, "Duplicate capability intent"):
            sync.sync()

    def test_version_is_derived(self):
        payload = copy.deepcopy(self.registry)
        payload["capabilities"][1]["version"] = "0.0.0"
        with self.with_registry(payload):
            generated = sync.json.loads(sync.sync()["data/capabilities.json"])
        self.assertEqual(generated, self.registry)

    def test_missing_target_fails(self):
        payload = copy.deepcopy(self.registry)
        payload["capabilities"][-1]["url"] = sync.SITE + "/nonexistent-capability/"
        with self.with_registry(payload), self.assertRaisesRegex(ValueError, "Missing referenced"):
            sync.sync()

    def test_static_directory_lists_every_capability(self):
        page = self.original(sync.DIRECTORY_PATH)
        for row in self.registry["capabilities"]:
            self.assertEqual(page.count(f'id="{row["id"]}"'), 1)
            self.assertIn(f'href="{escape(row["url"], quote=True)}"', page)
            for value in row["intents"] + row["required_inputs"] + row["outputs"]:
                self.assertIn(escape(value), page)
            self.assertIn(escape(row["limitations"]), page)

    def test_discovery_links(self):
        home = self.original("index.html")
        sitemap = ET.fromstring(self.original("sitemap.xml"))
        urls = [node.text for node in sitemap.findall(".//{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
        for path in ("/capabilities/", "/data/capabilities.json"):
            self.assertIn(f'href="{path}"', home)
            self.assertEqual(urls.count(sync.SITE + path), 1)

    def test_directory_escapes_markup(self):
        rows = copy.deepcopy(self.registry["capabilities"])
        rows[0]["intents"] = ["<script>alert(1)</script>"]
        block = sync.render_directory(rows)
        self.assertNotIn("<script>", block)
        self.assertIn("&lt;script&gt;", block)

    def test_marker_errors(self):
        with self.assertRaisesRegex(ValueError, "Malformed"):
            sync.insert_section(sync.START, "new")

if __name__ == "__main__":
    unittest.main()
