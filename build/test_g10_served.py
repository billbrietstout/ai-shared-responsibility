#!/usr/bin/env python3
"""PR A Hard Gate G10 served-set tests.

Checklist IDs: T-23, T-27, X-14, BD-01, BD-02, GP-01..GP-09.
"""
from __future__ import annotations

import os
import shutil
import stat
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import check_g10_served as g10  # noqa: E402
import pra_test_fixtures as fx  # noqa: E402
import s59_regression_fixtures as shared

NEEDLE = fx.NEEDLE


def plant_and_scan(rel, data: bytes):
    td, repo = fx.g10_repo()
    try:
        fx.write_bytes(repo, rel, data)
        fx.commit_all(repo, f"plant {rel}")
        return fx.run_g10(repo)
    finally:
        shutil.rmtree(td, ignore_errors=True)


class TestT23Plants(unittest.TestCase):
    """[T-23] Restricted name planted in many encodings and locations."""

    def test_shared_g10_formats(self):
        for rel, raw, reject in shared.format_cases():
            with self.subTest(path=rel, payload=raw):
                code, out = plant_and_scan(rel, raw.encode())
                self.assertEqual(code, int(reject), out)
                if reject:
                    self.assertIn(rel, out)
                    self.assertRegex(out, "G10_(HIT|READ)")

    def test_shared_json_member_and_escape_cases(self):
        for name, raw in shared.raw_cases().items():
            for rel, payload in (
                ("data/fixture.json", raw),
                ("data/fixture.jsonl", raw),
                ("page.html", '<script type="application/json">' + raw + '</script>'),
            ):
                with self.subTest(case=name, path=rel):
                    code, out = plant_and_scan(rel, payload.encode())
                    self.assertEqual(code, 0 if name == "clean" else 1, out)

    def test_T23_plain(self):
        code, out = plant_and_scan("note.md", f"see {NEEDLE}\n".encode())
        self.assertEqual(code, 1, out)
        self.assertIn("G10_HIT", out)
        self.assertIn("note.md", out)

    def test_T23_json_unicode_escape(self):
        # JSON unicode escape decodes to the restricted name.
        payload = '{"k": "working_\\u0069nternal_gap_status"}\n'.encode()
        code, out = plant_and_scan("data/x.json", payload)
        self.assertEqual(code, 1, out)
        self.assertIn("G10_HIT", out)

    def test_T23_js_unicode_escape(self):
        payload = 'const s = "working_\\u0069nternal_gap_status";\n'.encode()
        code, out = plant_and_scan("app.js", payload)
        self.assertEqual(code, 1, out)
        self.assertIn("G10_HIT", out)

    def test_T23_html_charref(self):
        payload = f"<p>working_&#105;nternal_gap_status</p>\n".encode()
        code, out = plant_and_scan("page.html", payload)
        self.assertEqual(code, 1, out)
        self.assertIn("G10_HIT", out)

    def test_T23_nested_registry(self):
        payload = json_plant_records()
        code, out = plant_and_scan("data/research-provenance-registry.json", payload)
        self.assertEqual(code, 1, out)
        self.assertIn("G10_HIT", out)

    def test_T23_page(self):
        code, out = plant_and_scan("agentic-ai-security/index.html", f"<div>{NEEDLE}</div>\n".encode())
        self.assertEqual(code, 1, out)
        self.assertIn("G10_HIT", out)

    def test_T23_pdf_docx_xlsx_pptx(self):
        for rel, blob in (
            ("doc.pdf", fx.pdf_with_text(NEEDLE)),
            ("doc.docx", fx.docx_with_text(NEEDLE)),
            ("doc.xlsx", fx.xlsx_with_text(NEEDLE)),
            ("doc.pptx", fx.pptx_with_text(NEEDLE)),
        ):
            code, out = plant_and_scan(rel, blob)
            self.assertEqual(code, 1, out)
            self.assertTrue("G10_HIT" in out or "G10_READ" in out, out)

    def test_T23_copied_held_file(self):
        code, out = plant_and_scan("data/research-index.json", b"{}\n")
        self.assertEqual(code, 1, out)
        self.assertIn("G10_HIT", out)


def json_plant_records():
    import json

    doc = {
        "records": [{NEEDLE: "x"}],
        "public_records": [{"k": NEEDLE}],
    }
    return (json.dumps(doc) + "\n").encode()


class TestT27Fixture(unittest.TestCase):
    """[T-27] Public fixture contains the restricted field."""

    def test_T27(self):
        td, repo = fx.g10_repo()
        try:
            fx.write_bytes(
                repo,
                "build/fixtures/whitepapers.json",
                ('{"papers":[{"' + NEEDLE + '": true}]}\n').encode(),
            )
            fx.commit_all(repo, "plant fixture")
            code, out = fx.run_g10(repo)
            self.assertEqual(code, 1, out)
            self.assertIn("G10_HIT", out)
        finally:
            shutil.rmtree(td, ignore_errors=True)


class TestX14ScannerGap(unittest.TestCase):
    """[X-14] Dot-prefixed, unreadable, undecodable files fail closed."""

    def test_X14_dotfile_unreadable_undecodable(self):
        td, repo = fx.g10_repo()
        try:
            fx.write_text(repo, ".secret-notes", NEEDLE + "\n")
            fx.commit_all(repo, "dotfile")
            code, out = fx.run_g10(repo)
            self.assertEqual(code, 1, out)
            self.assertIn("G10_HIT", out)
        finally:
            shutil.rmtree(td, ignore_errors=True)

        td, repo = fx.g10_repo()
        try:
            fx.write_bytes(repo, "odd.bin", b"\xff\xfe\x00not-utf8-\xff")
            fx.commit_all(repo, "undecodable")
            # Binary path: byte search. Plant the needle as bytes.
            fx.write_bytes(repo, "odd.bin", b"\xff\xfe" + NEEDLE.encode() + b"\x00")
            fx.commit_all(repo, "undecodable with needle")
            code, out = fx.run_g10(repo)
            self.assertEqual(code, 1, out)
            self.assertTrue("G10_HIT" in out or "G10_READ" in out, out)
        finally:
            shutil.rmtree(td, ignore_errors=True)

        td, repo = fx.g10_repo()
        try:
            fx.write_bytes(repo, "blocked.bin", b"secret\n")
            fx.commit_all(repo, "blocked")
            path = os.path.join(repo, "blocked.bin")
            os.chmod(path, 0)
            readable = True
            try:
                with open(path, "rb") as fh:
                    fh.read()
            except OSError:
                readable = False
            if not readable:
                code, out = fx.run_g10(repo)
                self.assertEqual(code, 1, out)
                self.assertIn("G10_READ", out)
            real_read = g10.read_bytes

            def boom(root, rel):
                if rel.endswith("blocked.bin"):
                    g10.fail("G10_READ", f"cannot read {rel}: mocked permission error")
                return real_read(root, rel)

            with mock.patch.object(g10, "read_bytes", side_effect=boom):
                try:
                    g10.run(repo)
                    self.fail("mocked unreadable file did not fail")
                except g10.G10Fail as exc:
                    self.assertEqual(exc.category, "G10_READ")
            try:
                os.chmod(path, stat.S_IRUSR | stat.S_IWUSR)
            except OSError:
                pass
        finally:
            shutil.rmtree(td, ignore_errors=True)


class TestBD01Office(unittest.TestCase):
    """[BD-01] PDF and Office plants and extraction errors. Zero files skipped."""

    def test_BD01_plants_and_errors(self):
        cases = [
            ("plant.pdf", fx.pdf_with_text(NEEDLE)),
            ("plant.docx", fx.docx_with_text(NEEDLE)),
            ("plant.xlsx", fx.xlsx_with_text(NEEDLE)),
            ("plant.pptx", fx.pptx_with_text(NEEDLE)),
            ("bad.pdf", b"%PDF-1.4\nnot a real pdf"),
            ("enc.pdf", fx.encrypted_pdf()),
            ("bad.docx", fx.corrupt_office()),
            ("bad.xlsx", fx.corrupt_office()),
            ("bad.pptx", fx.corrupt_office()),
        ]
        for rel, blob in cases:
            code, out = plant_and_scan(rel, blob)
            self.assertEqual(code, 1, f"{rel}: {out}")
            self.assertTrue("G10_HIT" in out or "G10_READ" in out, f"{rel}: {out}")


class TestBD02Separation(unittest.TestCase):
    """[BD-02] Held files only under .github/research-index/. Real tree is clean."""

    def test_BD02_real_tree_clean_and_planted_copy_fails(self):
        code, out = fx.run_g10(REPO)
        self.assertEqual(code, 0, out)
        td, repo = fx.g10_repo()
        try:
            fx.write_bytes(repo, "data/public-summary.json", b"{}\n")
            fx.commit_all(repo, "held name served")
            code, out = fx.run_g10(repo)
            self.assertEqual(code, 1, out)
        finally:
            shutil.rmtree(td, ignore_errors=True)


class TestGP01toGP09(unittest.TestCase):
    """[GP-01]..[GP-09] Type rules: clean pass, planted fail."""

    def test_GP01_json(self):
        code, out = plant_and_scan("data/x.json", b'{"ok": true}\n')
        self.assertEqual(code, 0, out)
        code, out = plant_and_scan("data/y.json", ('{"' + NEEDLE + '": 1}\n').encode())
        self.assertEqual(code, 1, out)
        self.assertIn("G10_HIT", out)
        code, out = plant_and_scan("data/bad.json", b"{not json\n")
        self.assertEqual(code, 1, out)
        self.assertIn("G10_READ", out)

    def test_GP02_html_js(self):
        code, out = plant_and_scan("ok.html", b"<p>hello</p>\n")
        self.assertEqual(code, 0, out)
        code, out = plant_and_scan("bad.html", f"<p>{NEEDLE}</p>\n".encode())
        self.assertEqual(code, 1, out)

    def test_GP03_python_allowed_ident(self):
        code, out = plant_and_scan("ok.py", b"WORKING_INTERNAL_GAP_STATUS_KEY = 1\n")
        self.assertEqual(code, 0, out)
        code, out = plant_and_scan("bad.py", f"x = '{NEEDLE}'\n".encode())
        self.assertEqual(code, 1, out)

    def test_GP04_markdown(self):
        code, out = plant_and_scan("ok.md", b"# Title\n")
        self.assertEqual(code, 0, out)
        code, out = plant_and_scan("bad.md", f"{NEEDLE}\n".encode())
        self.assertEqual(code, 1, out)

    def test_GP05_pdf_office_clean(self):
        from io import BytesIO
        from pypdf import PdfWriter

        w = PdfWriter()
        w.add_blank_page(72, 72)
        buf = BytesIO()
        w.write(buf)
        code, out = plant_and_scan("clean.pdf", buf.getvalue())
        self.assertEqual(code, 0, out)
        code, out = plant_and_scan("hit.pdf", fx.pdf_with_text(NEEDLE))
        self.assertEqual(code, 1, out)
        self.assertIn("G10_HIT", out)

    def test_GP06_binary(self):
        code, out = plant_and_scan("ok.bin", b"\x00\x01\x02\x03")
        self.assertEqual(code, 0, out)
        code, out = plant_and_scan("bad.bin", b"\x00" + NEEDLE.encode() + b"\x00")
        self.assertEqual(code, 1, out)

    def test_GP07_held_names(self):
        code, out = plant_and_scan("data/inventory-transitions.json", b"{}\n")
        self.assertEqual(code, 1, out)

    def test_GP08_served_set_includes_dotfiles(self):
        td, repo = fx.g10_repo()
        try:
            fx.write_text(repo, ".hidden", "ok\n")
            fx.commit_all(repo, "dotfile clean")
            code, out = fx.run_g10(repo)
            self.assertEqual(code, 0, out)
            tracked = g10.git_tracked_files(repo)
            served = g10.served_files(tracked)
            self.assertIn(".hidden", served)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_GP09_existing_validators_still_listed(self):
        text = open(os.path.join(REPO, ".github", "workflows", "verify.yml"), encoding="utf-8").read()
        self.assertIn("validate_research_index.py", text)
        self.assertIn("validate_research_provenance.py", text)
        self.assertIn("check_g10_served.py", text)
        import check_s72_tool_changelogs as s72  # noqa: E402
        data = s72.github_job_bodies(text)["verify-data"]
        self.assertIn("validate_research_index.py", data)
        self.assertIn("validate_research_provenance.py", data)
        self.assertIn("check_g10_served.py", data)
        self.assertIn("Hard Gate G10 served-set scanner (Section 7.1)", data)


if __name__ == "__main__":
    unittest.main()
