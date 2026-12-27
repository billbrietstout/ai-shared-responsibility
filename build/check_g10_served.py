#!/usr/bin/env python3
"""Fail-closed Hard Gate G10 scanner for every tracked file outside .github/.

Section 7.1: the served set is every tracked file outside .github/, including
dot-prefixed files. Any read, decode, extraction, or parse error fails.
Existing compatibility scanner web_served_internal_gap_status_hits stays in
research_crosswalk.py for callers that already depend on it.
"""
from __future__ import annotations

import argparse
import html
import json
import os
import re
import subprocess
import sys

if __package__:
    from . import g10_formats
else:
    import g10_formats

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_REPO = os.path.dirname(HERE)

RESTRICTED_NAME = "working_" + "internal_gap_status"
RESTRICTED_BYTES = RESTRICTED_NAME.encode("utf-8")
RESTRICTED_CF = RESTRICTED_NAME.casefold()
PYTHON_ALLOWED_IDENT = "WORKING_INTERNAL_GAP_STATUS_KEY"

HELD_BASENAMES = (
    "research-index.json",
    "public-summary.json",
    "research-index.delta.json",
    "inventory-transitions.json",
)
HELD_DIR_PREFIX = ".github/research-index/"

JSON_EXT = g10_formats.JSON_EXT | g10_formats.LINES_EXT
HTML_JS_EXT = {".html", ".htm", ".js", ".mjs", ".cjs"}
PYTHON_EXT = {".py"}
PDF_EXT = {".pdf"}
DOCX_EXT = {".docx"}
XLSX_EXT = {".xlsx"}
PPTX_EXT = {".pptx"}
TEXT_EXT = {
    ".md",
    ".markdown",
    ".txt",
    ".yml",
    ".yaml",
    ".csv",
    ".tsv",
    ".css",
    ".xml",
    ".svg",
    ".toml",
    ".ini",
    ".cfg",
    ".rst",
    ".gitignore",
    ".gitattributes",
    ".editorconfig",
    ".npmrc",
    ".env",
}

JS_STRING_RE = re.compile(
    r"""(?:'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)""",
    re.S,
)


class G10Fail(Exception):
    def __init__(self, category, message):
        super().__init__(message)
        self.category = category
        self.message = message


def fail(category, message):
    raise G10Fail(category, message)


def emit(exc: G10Fail):
    text = f"{exc.category}: {exc.message}"
    print(text)
    print(text, file=sys.stderr)
    return 1


def git_tracked_files(repo):
    result = subprocess.run(
        ["git", "-C", repo, "ls-files", "-z"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    if result.returncode != 0:
        fail("G10_READ", f"git ls-files failed: {result.stderr.decode('utf-8', 'replace')}")
    names = [n.replace("\\", "/") for n in result.stdout.decode("utf-8").split("\0") if n]
    return names


def served_files(tracked):
    return [n for n in tracked if not n.startswith(".github/") and n != ".github"]


def ext_of(rel):
    base = os.path.basename(rel)
    if base.startswith(".") and "." not in base[1:]:
        return ""
    _, ext = os.path.splitext(base)
    return ext.lower()


def read_bytes(repo, rel):
    path = os.path.join(repo, *rel.split("/"))
    try:
        with open(path, "rb") as fh:
            return fh.read()
    except OSError as exc:
        fail("G10_READ", f"cannot read {rel}: {exc}")


def decode_utf8(rel, data):
    try:
        return data.decode("utf-8")
    except UnicodeDecodeError as exc:
        fail("G10_READ", f"UTF-8 decode failed for {rel}: {exc}")


def casefolded_hit(text: str) -> bool:
    return RESTRICTED_CF in text.casefold()


def walk_json(value, hits):
    if isinstance(value, dict):
        for key, child in value.items():
            if isinstance(key, str) and casefolded_hit(key):
                hits.append(key)
            walk_json(child, hits)
        return
    if isinstance(value, list):
        for child in value:
            walk_json(child, hits)
        return
    if isinstance(value, str) and casefolded_hit(value):
        hits.append(value)


class DuplicateJSONMember(ValueError):
    pass


def unique_json_members(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise DuplicateJSONMember("duplicate JSON member")
        result[key] = value
    return result


def strict_json_loads(text):
    return json.loads(text, object_pairs_hook=unique_json_members)


def scan_json(rel, data):
    text = decode_utf8(rel, data)
    hits = []
    if ext_of(rel) in g10_formats.LINES_EXT:
        if not text.strip():
            return
        for i, line in enumerate(text.splitlines()):
            if not line.strip():
                continue
            try:
                obj = strict_json_loads(line)
            except (json.JSONDecodeError, DuplicateJSONMember) as exc:
                fail("G10_READ", f"JSONL parse failed for {rel} line {i + 1}: {exc}")
            walk_json(obj, hits)
    else:
        try:
            obj = strict_json_loads(text)
        except (json.JSONDecodeError, DuplicateJSONMember) as exc:
            fail("G10_READ", f"JSON parse failed for {rel}: {exc}")
        walk_json(obj, hits)
    if hits:
        fail("G10_HIT", f"{rel} contains the held working internal gap status name")


def decode_js_string(literal: str) -> str:
    if len(literal) < 2:
        return literal
    quote = literal[0]
    body = literal[1:-1]
    if quote == "`":
        # Template literals: decode common escapes; keep ${...} text.
        out = []
        i = 0
        while i < len(body):
            if body[i] == "\\" and i + 1 < len(body):
                chunk, i = _one_js_escape(body, i)
                out.append(chunk)
                continue
            out.append(body[i])
            i += 1
        return "".join(out)
    try:
        return json.loads('"' + body.replace("\n", "\\n").replace('"', '\\"') + '"') if quote == "'" else json.loads(literal if quote == '"' else f'"{body}"')
    except json.JSONDecodeError:
        out = []
        i = 0
        while i < len(body):
            if body[i] == "\\" and i + 1 < len(body):
                chunk, i = _one_js_escape(body, i)
                out.append(chunk)
                continue
            out.append(body[i])
            i += 1
        return "".join(out)


def _one_js_escape(body, i):
    nxt = body[i + 1]
    simple = {"n": "\n", "r": "\r", "t": "\t", "b": "\b", "f": "\f", "v": "\v", "0": "\0", "\\": "\\", "'": "'", '"': '"', "`": "`"}
    if nxt in simple:
        return simple[nxt], i + 2
    if nxt == "x" and i + 3 < len(body):
        try:
            return chr(int(body[i + 2 : i + 4], 16)), i + 4
        except ValueError:
            return body[i : i + 2], i + 2
    if nxt == "u":
        if i + 2 < len(body) and body[i + 2] == "{":
            end = body.find("}", i + 3)
            if end != -1:
                try:
                    return chr(int(body[i + 3 : end], 16)), end + 1
                except ValueError:
                    return body[i : end + 1], end + 1
        if i + 5 < len(body):
            try:
                return chr(int(body[i + 2 : i + 6], 16)), i + 6
            except ValueError:
                return body[i : i + 2], i + 2
    return nxt, i + 2


def _scan_js_text(rel, js_text, where):
    for match in JS_STRING_RE.finditer(js_text):
        try:
            decoded = decode_js_string(match.group(0))
        except Exception as exc:
            fail("G10_READ", f"string-escape decode failed for {rel} ({where}): {exc}")
        if casefolded_hit(decoded):
            fail("G10_HIT", f"{rel} contains the held working internal gap status name in a string")
        stripped = decoded.strip()
        if stripped.startswith("{") or stripped.startswith("["):
            try:
                # A JS string is not a JSON document (it may be a negative
                # parser-test fixture). Preserve every member when inspecting
                # its possible JSON content; never collapse duplicate values.
                obj = json.loads(stripped, object_pairs_hook=lambda pairs: [
                    [key, value] for key, value in pairs
                ])
            except json.JSONDecodeError:
                continue
            hits = []
            walk_json(obj, hits)
            if hits:
                fail("G10_HIT", f"{rel} contains the held working internal gap status name in inline JSON")


def scan_html_js(rel, data):
    text = decode_utf8(rel, data)
    try:
        unescaped = html.unescape(text)
    except Exception as exc:
        fail("G10_READ", f"character-reference decode failed for {rel}: {exc}")
    if casefolded_hit(unescaped):
        fail("G10_HIT", f"{rel} contains the held working internal gap status name")
    lower = rel.lower()
    if lower.endswith(".js") or lower.endswith(".mjs") or lower.endswith(".cjs"):
        _scan_js_text(rel, unescaped, "javascript")
        return
    for script in re.findall(r"<script\b([^>]*)>(.*?)</script>", unescaped, flags=re.I | re.S):
        attrs, inner = script
        inner_stripped = inner.strip()
        if re.search(r'type\s*=\s*["\']application/json["\']', attrs or "", flags=re.I):
            try:
                obj = strict_json_loads(inner_stripped)
            except (json.JSONDecodeError, DuplicateJSONMember) as exc:
                fail("G10_READ", f"inline JSON parse failed for {rel}: {exc}")
            hits = []
            walk_json(obj, hits)
            if hits:
                fail("G10_HIT", f"{rel} contains the held working internal gap status name in a script JSON block")
            continue
        if inner_stripped.startswith("{") or inner_stripped.startswith("["):
            try:
                obj = strict_json_loads(inner_stripped)
            except DuplicateJSONMember as exc:
                fail("G10_READ", f"inline JSON parse failed for {rel}: {exc}")
            except json.JSONDecodeError:
                _scan_js_text(rel, inner, "script")
                continue
            hits = []
            walk_json(obj, hits)
            if hits:
                fail("G10_HIT", f"{rel} contains the held working internal gap status name in a script JSON block")
            continue
        _scan_js_text(rel, inner, "script")


def scan_python(rel, data):
    text = decode_utf8(rel, data)
    if RESTRICTED_NAME in text:
        fail("G10_HIT", f"{rel} contains the held working internal gap status name")


def scan_text(rel, data):
    text = decode_utf8(rel, data)
    if casefolded_hit(text):
        fail("G10_HIT", f"{rel} contains the held working internal gap status name")


def scan_pdf(rel, data):
    try:
        from pypdf import PdfReader
        from io import BytesIO
    except ImportError as exc:
        fail("G10_READ", f"pypdf is not installed; cannot extract {rel}: {exc}")
    try:
        reader = PdfReader(BytesIO(data), strict=True)
        if reader.is_encrypted:
            fail("G10_READ", f"{rel} is encrypted")
        texts = []
        for page in reader.pages:
            extracted = page.extract_text() or ""
            texts.append(extracted)
        blob = "\n".join(texts)
    except G10Fail:
        raise
    except Exception as exc:
        fail("G10_READ", f"PDF extraction failed for {rel}: {exc}")
    if casefolded_hit(blob):
        fail("G10_HIT", f"{rel} contains the held working internal gap status name")


def scan_docx(rel, data):
    try:
        from docx import Document
        from io import BytesIO
    except ImportError as exc:
        fail("G10_READ", f"python-docx is not installed; cannot extract {rel}: {exc}")
    try:
        doc = Document(BytesIO(data))
        parts = [p.text or "" for p in doc.paragraphs]
        for table in doc.tables:
            for row in table.rows:
                for cell in row.cells:
                    parts.append(cell.text or "")
        blob = "\n".join(parts)
    except G10Fail:
        raise
    except Exception as exc:
        fail("G10_READ", f"DOCX extraction failed for {rel}: {exc}")
    if casefolded_hit(blob):
        fail("G10_HIT", f"{rel} contains the held working internal gap status name")


def scan_xlsx(rel, data):
    try:
        from openpyxl import load_workbook
        from io import BytesIO
    except ImportError as exc:
        fail("G10_READ", f"openpyxl is not installed; cannot extract {rel}: {exc}")
    try:
        wb = load_workbook(BytesIO(data), read_only=True, data_only=True)
        parts = []
        for sheet in wb.worksheets:
            for row in sheet.iter_rows(values_only=True):
                for cell in row:
                    if cell is None:
                        continue
                    parts.append(str(cell))
        blob = "\n".join(parts)
    except G10Fail:
        raise
    except Exception as exc:
        fail("G10_READ", f"XLSX extraction failed for {rel}: {exc}")
    if casefolded_hit(blob):
        fail("G10_HIT", f"{rel} contains the held working internal gap status name")


def scan_pptx(rel, data):
    try:
        from pptx import Presentation
        from io import BytesIO
    except ImportError as exc:
        fail("G10_READ", f"python-pptx is not installed; cannot extract {rel}: {exc}")
    try:
        prs = Presentation(BytesIO(data))
        parts = []
        for slide in prs.slides:
            for shape in slide.shapes:
                if hasattr(shape, "text"):
                    parts.append(shape.text or "")
        blob = "\n".join(parts)
    except G10Fail:
        raise
    except Exception as exc:
        fail("G10_READ", f"PPTX extraction failed for {rel}: {exc}")
    if casefolded_hit(blob):
        fail("G10_HIT", f"{rel} contains the held working internal gap status name")


def scan_binary(rel, data):
    if RESTRICTED_BYTES in data or RESTRICTED_NAME.encode("utf-16le") in data or RESTRICTED_NAME.casefold().encode("utf-8") in data.lower():
        fail("G10_HIT", f"{rel} contains the held working internal gap status name")


def looks_text(data: bytes) -> bool:
    if b"\x00" in data:
        return False
    try:
        data.decode("utf-8")
        return True
    except UnicodeDecodeError:
        return False


def scan_file(repo, rel):
    data = read_bytes(repo, rel)
    ext = ext_of(rel)
    if ext in JSON_EXT:
        scan_json(rel, data)
        return
    # Add decoded inspection without skipping existing language/binary checks.
    if looks_text(data):
        try:
            for document in g10_formats.extra_documents(ext, data.decode("utf-8")):
                scan_json(rel, document.encode("utf-8"))
        except (ValueError, RecursionError) as exc:
            fail("G10_READ", f"JSON inspection failed for {rel}: {exc}")
    if ext in HTML_JS_EXT:
        scan_html_js(rel, data)
        return
    if ext in PYTHON_EXT:
        scan_python(rel, data)
        return
    if ext in PDF_EXT:
        scan_pdf(rel, data)
        return
    if ext in DOCX_EXT:
        scan_docx(rel, data)
        return
    if ext in XLSX_EXT:
        scan_xlsx(rel, data)
        return
    if ext in PPTX_EXT:
        scan_pptx(rel, data)
        return
    if ext in TEXT_EXT or rel in {".nojekyll", ".gitignore", ".gitattributes"}:
        scan_text(rel, data)
        return
    if looks_text(data):
        scan_text(rel, data)
        return
    scan_binary(rel, data)


def check_held_basenames(served):
    for rel in served:
        base = os.path.basename(rel)
        if base in HELD_BASENAMES:
            fail("G10_HIT", f"held file name {base} exists outside {HELD_DIR_PREFIX}: {rel}")


def run(repo):
    repo = os.path.abspath(repo)
    tracked = git_tracked_files(repo)
    served = served_files(tracked)
    check_held_basenames(served)
    for rel in served:
        scan_file(repo, rel)
    print(f"G10: pass ({len(served)} served files)")
    return 0


def main(argv=None):
    p = argparse.ArgumentParser(description="Fail-closed G10 scanner for Pages-served files.")
    p.add_argument("--repo-root", default=DEFAULT_REPO)
    args = p.parse_args(argv)
    try:
        return run(os.path.abspath(args.repo_root))
    except G10Fail as exc:
        return emit(exc)


if __name__ == "__main__":
    sys.exit(main())
