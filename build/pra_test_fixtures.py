#!/usr/bin/env python3
"""Shared temporary Git repositories, fake API clients, and row fixtures for PR A tests.

No test uses the network or a real GitHub token. The identity-history start is
passed only as a Python function argument.
"""
from __future__ import annotations

import datetime as dt
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import inventory_transitions as tr  # noqa: E402

NEEDLE = "working_" + "internal_gap_status"

A1 = {
    "decision": "include",
    "state": "open",
    "title": "Synthetic example paper 1",
    "url": "https://arxiv.org/abs/2601.99901",
    "wp_id": "WP-0001",
}
A2 = {
    "decision": "include",
    "state": "open",
    "title": "Synthetic example paper 2",
    "url": "https://arxiv.org/abs/2601.99902",
    "wp_id": "WP-0002",
}
A2x = {
    "decision": "delete_candidate",
    "state": "closed",
    "title": "Synthetic example paper 2",
    "url": "https://arxiv.org/abs/2601.99902",
    "wp_id": "WP-0002",
}
A1c = {
    "decision": "include",
    "state": "open",
    "title": "Synthetic example paper 1",
    "url": "https://arxiv.org/abs/2601.99911",
    "wp_id": "WP-0001",
}
A3 = {
    "decision": "include",
    "state": "open",
    "title": "Synthetic example paper 3",
    "url": "https://arxiv.org/abs/2601.99903",
    "wp_id": "WP-0003",
}
A4 = {
    "decision": "include",
    "state": "open",
    "title": "Synthetic example paper 4",
    "url": "https://arxiv.org/abs/2601.99904",
    "wp_id": "WP-0004",
}
A2_OTHER = {
    "decision": "include",
    "state": "open",
    "title": "Different paper assigned to WP-0002",
    "url": "https://arxiv.org/abs/2601.99950",
    "wp_id": "WP-0002",
}

NOW_PR = "2027-01-20T17:00:00Z"
INCLUDED_TWO = "110f5012a6444e20d09d85fd82e41f0809f728bb0db2acd356e58d4eb9608d5c"
INCLUDED_ONE = "4a8f96a880233fdf9e19024bb93fe768875a202920eb37791e70a2ca84606ecd"

TR0001_JSON = {
    "after_row_sha256": "3cacbb7a779c0b23a65041790855d9b1b46aee566f683971e02e5d9c19533cff",
    "authorized_inventory_state_sha256": INCLUDED_TWO,
    "base_commit": None,
    "before_row_sha256": "1227a964c599630e3caffc9c854fe11d0e951d9467fb57c528fa1311602053b8",
    "changes": [
        {
            "after": "delete_candidate",
            "after_present": True,
            "before": "include",
            "before_present": True,
            "field": "decision",
        },
        {
            "after": "closed",
            "after_present": True,
            "before": "open",
            "before_present": True,
            "field": "state",
        },
    ],
    "created_at": "2027-01-04T17:00:00Z",
    "expires_at": "2027-02-03T17:00:00Z",
    "identity_after": {
        "arxiv_id": "2601.99902",
        "doi": None,
        "title": "synthetic example paper 2",
        "url": "https://arxiv.org/abs/2601.99902",
    },
    "identity_before": {
        "arxiv_id": "2601.99902",
        "doi": None,
        "title": "synthetic example paper 2",
        "url": "https://arxiv.org/abs/2601.99902",
    },
    "kind": "removal",
    "reason": "Synthetic removal example",
    "record_id": "TR-0001",
    "replacement_after_row_sha256": None,
    "replacement_before_row_sha256": None,
    "replacement_wp_id": None,
    "schema": "inventory-transition-record/1",
    "supersedes": None,
    "surviving_wp_id": None,
    "wp_id": "WP-0002",
}

OWNER = "billbrietstout"
AUTHOR = "author-a"
REVIEWER = "reviewer-r"
AUTOMATION = "github-actions[bot]"


class FakeGitHubClient:
    """Recorded JSON in, write-call log out. Never opens a network socket."""

    def __init__(self):
        self.calls = []
        self.writes = []
        self.pulls = {}
        self.review_map = {}
        self.merged = {}
        self.unreadable = set()

    def pull_for_commit(self, sha):
        self.calls.append(("read", "pull_for_commit", sha))
        if "pull_for_commit" in self.unreadable:
            raise tr.GitHubUnreadable("403")
        return self.pulls.get(sha)

    def reviews(self, pr_number):
        self.calls.append(("read", "reviews", pr_number))
        if "reviews" in self.unreadable:
            raise tr.GitHubUnreadable("403")
        return list(self.review_map.get(pr_number, []))

    def merged_by(self, pr_number):
        self.calls.append(("read", "merged_by", pr_number))
        if "merged_by" in self.unreadable:
            raise tr.GitHubUnreadable("403")
        return self.merged.get(pr_number)

    def register_authorization(
        self,
        merge_sha,
        digest,
        monitor_commit,
        pr_number=1,
        author=AUTHOR,
        reviewer=REVIEWER,
        merger=OWNER,
        head_sha=None,
    ):
        head_sha = head_sha or merge_sha
        body = f"record_digest sha256:{digest} monitor_commit {monitor_commit}"
        self.pulls[merge_sha] = {
            "number": pr_number,
            "user": {"login": author},
            "head": {"sha": head_sha},
        }
        self.review_map[pr_number] = [
            {
                "state": "APPROVED",
                "commit_id": head_sha,
                "user": {"login": reviewer},
                "body": body,
            }
        ]
        self.merged[pr_number] = merger


def git_env(name=AUTHOR, email=None, when="2027-01-01T17:00:00+00:00"):
    email = email or f"{name}@example.com"
    env = os.environ.copy()
    env.update(
        {
            "GIT_AUTHOR_NAME": name,
            "GIT_AUTHOR_EMAIL": email,
            "GIT_COMMITTER_NAME": name,
            "GIT_COMMITTER_EMAIL": email,
            "GIT_AUTHOR_DATE": when,
            "GIT_COMMITTER_DATE": when,
            "GIT_TERMINAL_PROMPT": "0",
            "GIT_CONFIG_NOSYSTEM": "1",
        }
    )
    env.pop("GIT_EDITOR", None)
    return env


def run_git(repo, *args, check=True, env=None):
    result = subprocess.run(
        ["git", "-C", repo, "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false", *args],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env=env or git_env(),
    )
    if check and result.returncode != 0:
        raise RuntimeError(
            f"git {' '.join(args)} failed: {result.stderr.decode('utf-8', 'replace')}"
        )
    return result


def write_bytes(repo, rel, data: bytes):
    path = os.path.join(repo, *rel.split("/"))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as fh:
        fh.write(data)


def write_text(repo, rel, text: str):
    write_bytes(repo, rel, text.encode("utf-8"))


def write_json(repo, rel, doc):
    write_text(repo, rel, json.dumps(doc, indent=2, ensure_ascii=False) + "\n")


def dump_fixture(rows):
    return {
        "updated": "2027-01-01",
        "count": len(rows),
        "papers": [dict(r) for r in rows],
    }


def empty_ledger():
    return {"schema": "inventory-transitions/1", "records": []}


def identities_doc(logins=None):
    if logins is None:
        logins = [REVIEWER]
    return {
        "schema": "independent-identities/1",
        "identities": [{"github_login": login} for login in logins],
    }


def sha_of(repo, spec="HEAD"):
    return run_git(repo, "rev-parse", spec).stdout.decode("utf-8").strip()


def commit_all(repo, message, when="2027-01-01T17:00:00+00:00", name=AUTHOR):
    run_git(repo, "add", "-A", env=git_env(name=name, when=when))
    run_git(repo, "commit", "--allow-empty", "-m", message, env=git_env(name=name, when=when))
    return sha_of(repo)


def init_repo(path):
    os.makedirs(path, exist_ok=True)
    run_git(path, "init", "-b", "develop")
    run_git(path, "config", "user.name", AUTHOR)
    run_git(path, "config", "user.email", f"{AUTHOR}@example.com")
    return path


def trans_run(repo, mode, base, head, **kwargs):
    kwargs.setdefault("now", NOW_PR)
    try:
        tr.run(repo, mode, base, head, **kwargs)
        return 0, "N-23d: pass"
    except tr.CheckFail as exc:
        return 1, f"{exc.category}: {exc.message}"


def make_monitor(papers, extra_files=None):
    """Local bare repository holding data/whitepapers.json on master."""
    td = tempfile.mkdtemp(prefix="pra-monitor-")
    bare = os.path.join(td, "monitor.git")
    work = os.path.join(td, "work")
    subprocess.run(["git", "init", "--bare", bare], check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    subprocess.run(
        ["git", "--git-dir", bare, "symbolic-ref", "HEAD", "refs/heads/master"],
        check=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    subprocess.run(["git", "clone", bare, work], check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    run_git(work, "config", "user.name", OWNER)
    run_git(work, "config", "user.email", f"{OWNER}@example.com")
    write_json(work, "data/whitepapers.json", dump_fixture(papers))
    if extra_files:
        for rel, doc in extra_files.items():
            if isinstance(doc, (dict, list)):
                write_json(work, rel, doc)
            else:
                write_bytes(work, rel, doc)
    env = git_env(name=OWNER, when="2027-01-01T17:00:00+00:00")
    run_git(work, "add", "-A", env=env)
    run_git(work, "commit", "-m", "monitor snapshot", env=env)
    run_git(work, "push", "origin", "HEAD:master", env=env)
    sha = sha_of(work)
    return bare, sha, td


def make_record(**overrides):
    rec = dict(TR0001_JSON)
    rec.update(overrides)
    if "identity_before" not in overrides and "wp_id" in overrides:
        pass
    return rec


def removal_record(before_row, after_row, state_digest, record_id="TR-0001", **kw):
    before_h = None if before_row is None else tr.canonical_sha256(before_row)
    after_h = None if after_row is None else tr.canonical_sha256(after_row)
    rec = {
        "schema": "inventory-transition-record/1",
        "record_id": record_id,
        "kind": "removal",
        "wp_id": (before_row or after_row or A2)["wp_id"],
        "replacement_wp_id": None,
        "surviving_wp_id": kw.pop("surviving_wp_id", None),
        "before_row_sha256": before_h,
        "after_row_sha256": after_h,
        "replacement_before_row_sha256": None,
        "replacement_after_row_sha256": None,
        "changes": tr.row_changes(before_row, after_row) if before_row and after_row else [],
        "identity_before": tr.identity_from_row(before_row),
        "identity_after": tr.identity_from_row(after_row) if after_row else tr.identity_from_row(before_row),
        "authorized_inventory_state_sha256": state_digest,
        "base_commit": None,
        "reason": kw.pop("reason", "Synthetic removal"),
        "created_at": kw.pop("created_at", "2027-01-04T17:00:00Z"),
        "expires_at": kw.pop("expires_at", "2027-02-03T17:00:00Z"),
        "supersedes": kw.pop("supersedes", None),
    }
    rec.update(kw)
    return rec


def correction_record(before_row, after_row, state_digest, record_id="TR-0003", **kw):
    rec = removal_record(before_row, after_row, state_digest, record_id=record_id, **kw)
    rec["kind"] = "correction"
    rec["reason"] = kw.get("reason", "Synthetic identity correction")
    rec["created_at"] = kw.get("created_at", "2027-01-18T17:00:00Z")
    rec["expires_at"] = kw.get("expires_at", "2027-02-17T17:00:00Z")
    rec["changes"] = tr.row_changes(before_row, after_row)
    rec["identity_before"] = tr.identity_from_row(before_row)
    rec["identity_after"] = tr.identity_from_row(after_row)
    rec["before_row_sha256"] = tr.canonical_sha256(before_row)
    rec["after_row_sha256"] = tr.canonical_sha256(after_row)
    return rec


def migration_record(leave_before, enter_before, enter_after, state_digest, record_id="TR-0010", **kw):
    rec = {
        "schema": "inventory-transition-record/1",
        "record_id": record_id,
        "kind": "migration",
        "wp_id": leave_before["wp_id"],
        "replacement_wp_id": enter_after["wp_id"],
        "surviving_wp_id": None,
        "before_row_sha256": tr.canonical_sha256(leave_before),
        "after_row_sha256": None,
        "replacement_before_row_sha256": None if enter_before is None else tr.canonical_sha256(enter_before),
        "replacement_after_row_sha256": tr.canonical_sha256(enter_after),
        "changes": [],
        "identity_before": tr.identity_from_row(leave_before),
        "identity_after": tr.identity_from_row(enter_after),
        "authorized_inventory_state_sha256": state_digest,
        "base_commit": None,
        "reason": kw.pop("reason", "Synthetic migration"),
        "created_at": kw.pop("created_at", "2027-01-04T17:00:00Z"),
        "expires_at": kw.pop("expires_at", "2027-02-03T17:00:00Z"),
        "supersedes": kw.pop("supersedes", None),
    }
    rec.update(kw)
    return rec


def reinstatement_record(before_row, after_row, state_digest, record_id="TR-0020", **kw):
    rec = removal_record(before_row, after_row, state_digest, record_id=record_id, **kw)
    rec["kind"] = "reinstatement"
    rec["reason"] = kw.get("reason", "Synthetic reinstatement")
    rec["changes"] = tr.row_changes(before_row, after_row)
    return rec


def included_digest(rows):
    ids = tr.included_ids({r["wp_id"]: r for r in rows})
    return tr.included_id_digest(ids)


class TransitionHarness:
    """C0 fixture rows, CL empty ledger, then optional authorization merges."""

    def __init__(self, rows=None, identity_logins=None):
        self.td = tempfile.mkdtemp(prefix="pra-trans-")
        self.repo = os.path.join(self.td, "site")
        init_repo(self.repo)
        self.rows = [dict(r) for r in (rows or [A1, A2])]
        write_json(self.repo, "build/fixtures/whitepapers.json", dump_fixture(self.rows))
        write_json(self.repo, ".github/research-index/review-records/independent-identities.json", identities_doc(identity_logins))
        self.c0 = commit_all(self.repo, "C0 fixture rows", when="2026-12-01T17:00:00+00:00")
        write_json(self.repo, ".github/research-index/inventory-transitions.json", empty_ledger())
        self.cl = commit_all(self.repo, "CL empty ledger", when="2026-12-02T17:00:00+00:00")
        self.github = FakeGitHubClient()
        self.monitor_repo, self.monitor_sha, self.monitor_td = make_monitor(self.rows)
        self.now = NOW_PR
        self.pr_counter = 1
        self.start = self.c0

    def trans(self, mode, base, head, **kwargs):
        kwargs.setdefault("now", self.now)
        kwargs.setdefault("github_client", self.github)
        kwargs.setdefault("start", self.start)
        kwargs.setdefault("monitor_repo", self.monitor_repo)
        return trans_run(self.repo, mode, base, head, **kwargs)

    def set_rows(self, rows, message, when="2027-01-20T17:00:00+00:00"):
        self.rows = [dict(r) for r in rows]
        write_json(self.repo, "build/fixtures/whitepapers.json", dump_fixture(self.rows))
        return commit_all(self.repo, message, when=when)

    def set_monitor(self, papers):
        shutil.rmtree(self.monitor_td, ignore_errors=True)
        self.monitor_repo, self.monitor_sha, self.monitor_td = make_monitor(papers)
        return self.monitor_sha

    def add_record(self, rec, when=None, author=AUTHOR, reviewer=REVIEWER):
        if when is None:
            created = rec.get("created_at") or "2027-01-04T17:00:00Z"
            when = created.replace("Z", "+00:00") if created.endswith("Z") else created
        ledger_path = os.path.join(self.repo, ".github/research-index/inventory-transitions.json")
        with open(ledger_path, encoding="utf-8") as fh:
            ledger = json.load(fh)
        ledger["records"] = list(ledger["records"]) + [rec]
        branch = f"auth-{rec['record_id']}-{self.pr_counter}"
        run_git(self.repo, "checkout", "-b", branch)
        write_json(self.repo, ".github/research-index/inventory-transitions.json", ledger)
        env = git_env(name=author, when=when)
        run_git(self.repo, "add", "-A", env=env)
        run_git(self.repo, "commit", "-m", f"authorize {rec['record_id']}", env=env)
        head_sha = sha_of(self.repo)
        run_git(self.repo, "checkout", "develop")
        digest = tr.canonical_sha256(rec)
        msg = f"record_digest sha256:{digest} monitor_commit {self.monitor_sha}\n"
        merge_env = git_env(name=OWNER, when=when)
        run_git(
            self.repo,
            "merge",
            "--no-ff",
            branch,
            "-m",
            msg,
            env=merge_env,
        )
        merge_sha = sha_of(self.repo)
        pr_number = self.pr_counter
        self.pr_counter += 1
        self.github.register_authorization(
            merge_sha,
            digest,
            self.monitor_sha,
            pr_number=pr_number,
            author=author,
            reviewer=reviewer,
            head_sha=head_sha,
        )
        return merge_sha, digest

    def close(self):
        shutil.rmtree(self.td, ignore_errors=True)
        shutil.rmtree(self.monitor_td, ignore_errors=True)


def copy_prov_tree(dest):
    """Copy the files validate_research_provenance.py needs from the real tree."""
    os.makedirs(dest, exist_ok=True)
    for name in ("data", "schemas"):
        src = os.path.join(REPO, name)
        dst = os.path.join(dest, name)
        if os.path.isdir(src):
            shutil.copytree(src, dst, dirs_exist_ok=True)
    src_gap = os.path.join(REPO, ".github", "research")
    dst_gap = os.path.join(dest, ".github", "research")
    if os.path.isdir(src_gap):
        shutil.copytree(src_gap, dst_gap, dirs_exist_ok=True)
    src_idx = os.path.join(REPO, ".github", "research-index")
    dst_idx = os.path.join(dest, ".github", "research-index")
    shutil.copytree(src_idx, dst_idx, dirs_exist_ok=True)
    src_fix = os.path.join(REPO, "build", "fixtures")
    dst_fix = os.path.join(dest, "build", "fixtures")
    shutil.copytree(src_fix, dst_fix, dirs_exist_ok=True)
    for rel in (
        "agentic-ai-security/index.html",
        "assess/whitepaper-assessment/index.html",
    ):
        src = os.path.join(REPO, *rel.split("/"))
        if os.path.isfile(src):
            write_bytes(dest, rel, open(src, "rb").read())
    init_repo(dest)
    return commit_all(dest, "copy of site tree")


def run_python(script, *args, cwd=None):
    result = subprocess.run(
        [sys.executable, os.path.join(HERE, script), *args],
        cwd=cwd or REPO,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    out = result.stdout.decode("utf-8", "replace") + result.stderr.decode("utf-8", "replace")
    return result.returncode, out


def g10_repo():
    td = tempfile.mkdtemp(prefix="pra-g10-")
    repo = os.path.join(td, "site")
    init_repo(repo)
    write_text(repo, "README.md", "clean tree\n")
    write_json(repo, "data/index.json", {"files": []})
    commit_all(repo, "clean g10 tree")
    return td, repo


def run_g10(repo):
    try:
        import check_g10_served as g10

        g10.run(repo)
        return 0, "G10: pass"
    except Exception as exc:
        category = getattr(exc, "category", type(exc).__name__)
        message = getattr(exc, "message", str(exc))
        return 1, f"{category}: {message}"


def pdf_with_text(text: str) -> bytes:
    """Build a one-page PDF whose extracted text includes `text`."""
    from io import BytesIO
    from pypdf import PdfWriter
    from pypdf.generic import DictionaryObject, NameObject, DecodedStreamObject

    writer = PdfWriter()
    page = writer.add_blank_page(width=200, height=200)
    payload = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    content = f"BT /F1 12 Tf 10 40 Td ({payload}) Tj ET".encode("latin-1")
    stream = DecodedStreamObject()
    stream.set_data(content)
    font = DictionaryObject(
        {
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
        }
    )
    font_ref = writer._add_object(font)
    resources = DictionaryObject(
        {
            NameObject("/Font"): DictionaryObject({NameObject("/F1"): font_ref}),
        }
    )
    page[NameObject("/Resources")] = resources
    page[NameObject("/Contents")] = writer._add_object(stream)
    buf = BytesIO()
    writer.write(buf)
    return buf.getvalue()


def encrypted_pdf() -> bytes:
    from io import BytesIO
    from pypdf import PdfWriter

    writer = PdfWriter()
    writer.add_blank_page(width=72, height=72)
    writer.encrypt("not-the-password")
    buf = BytesIO()
    writer.write(buf)
    return buf.getvalue()


def docx_with_text(text: str) -> bytes:
    from io import BytesIO
    from docx import Document

    doc = Document()
    doc.add_paragraph(text)
    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()


def xlsx_with_text(text: str) -> bytes:
    from io import BytesIO
    from openpyxl import Workbook

    wb = Workbook()
    wb.active["A1"] = text
    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue()


def pptx_with_text(text: str) -> bytes:
    from io import BytesIO
    from pptx import Presentation
    from pptx.util import Inches

    prs = Presentation()
    slide = prs.slides.add_slide(prs.slide_layouts[5])
    box = slide.shapes.add_textbox(Inches(1), Inches(1), Inches(5), Inches(1))
    box.text_frame.text = text
    buf = BytesIO()
    prs.save(buf)
    return buf.getvalue()


def corrupt_office() -> bytes:
    return b"PK\x03\x04not-a-real-office-file"


