#!/usr/bin/env python3
"""After-deployment Hard Gate G10 checker (Sections 7.2 to 7.4).

Identifies the github-pages deployment of commit M, fetches every served
file over HTTPS, compares bytes, requires 404 for held research-index
paths and for paths removed since the previous promoted commit, and
repeats the deployment lookup. HTTP and deployments-API clients are
injectable so tests can run offline.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import subprocess
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, urlopen

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_REPO = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import check_g10_served as g10  # noqa: E402

DEFAULT_ORIGIN = "https://aisharedresponsibility.com"
DEFAULT_RETRY_SECONDS = 120
DEFAULT_MAX_SECONDS = 20 * 60
DEFAULT_MAX_RESTARTS = 3
HELD_PREFIX = ".github/research-index/"
NAMED_DATA = (
    "data/index.json",
    "data/whitepapers.json",
    "data/whitepapers.slim.json",
    "data/whitepaper-inventory.slim.json",
    "data/research-provenance-registry.json",
)
SLASH_PAGES = (
    "agentic-ai-security/",
    "assess/whitepaper-assessment/",
    ".github/research-index/",
    ".github/research-index",
)


class DeployFail(Exception):
    def __init__(self, category, message):
        super().__init__(message)
        self.category = category
        self.message = message


def fail(category, message):
    raise DeployFail(category, message)


def emit(exc: DeployFail):
    text = f"{exc.category}: {exc.message}"
    print(text)
    print(text, file=sys.stderr)
    return 1


class HttpResponse:
    def __init__(self, status, body, headers=None, url=None, redirected_host=None):
        self.status = status
        self.body = body or b""
        self.headers = headers or {}
        self.url = url
        self.redirected_host = redirected_host


class UrlLibHttpClient:
    def get(self, url, headers=None, allow_redirects=False):
        req = Request(url, headers=headers or {}, method="GET")
        try:
            with urlopen(req, timeout=60) as resp:
                return HttpResponse(resp.status, resp.read(), dict(resp.headers), url=resp.geturl())
        except HTTPError as exc:
            body = b""
            try:
                body = exc.read()
            except Exception:
                body = b""
            return HttpResponse(exc.code, body, dict(exc.headers or {}), url=url)
        except URLError as exc:
            fail("DEPLOY_MISMATCH", f"unreachable {url}: {exc}")


class UrlLibDeploymentsClient:
    def __init__(self, owner, repo, token):
        self.owner = owner
        self.repo = repo
        self.token = token

    def latest_github_pages(self):
        headers = {
            "Accept": "application/vnd.github+json",
            "User-Agent": "ai-shared-responsibility-check-deployment",
        }
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        url = f"https://api.github.com/repos/{self.owner}/{self.repo}/deployments?environment=github-pages&per_page=20"
        req = Request(url, headers=headers)
        try:
            with urlopen(req, timeout=30) as resp:
                deployments = json.loads(resp.read().decode("utf-8"))
        except Exception as exc:
            fail("DEPLOY_CHANGED", f"deployments API read failed: {exc}")
        if not isinstance(deployments, list) or not deployments:
            fail("DEPLOY_CHANGED", "no github-pages deployments")
        latest = deployments[0]
        dep_id = latest.get("id")
        sha = latest.get("sha")
        statuses_url = latest.get("statuses_url")
        status = "unknown"
        if statuses_url:
            try:
                sreq = Request(statuses_url, headers=headers)
                with urlopen(sreq, timeout=30) as sresp:
                    statuses = json.loads(sresp.read().decode("utf-8"))
                if statuses:
                    status = statuses[0].get("state") or "unknown"
            except Exception as exc:
                fail("DEPLOY_CHANGED", f"deployment statuses read failed: {exc}")
        return {
            "id": dep_id,
            "sha": sha,
            "status": status,
            "observed_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "newer": deployments[1:] if len(deployments) > 1 else [],
        }


def git_tracked(repo, commit):
    result = subprocess.run(
        ["git", "-C", repo, "ls-tree", "-r", "--name-only", "-z", commit],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    if result.returncode != 0:
        fail("G10_READ", f"git ls-tree failed for {commit}: {result.stderr.decode('utf-8', 'replace')}")
    return [n.replace("\\", "/") for n in result.stdout.decode("utf-8").split("\0") if n]


def git_blob(repo, commit, rel):
    result = subprocess.run(
        ["git", "-C", repo, "show", f"{commit}:{rel}"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    if result.returncode != 0:
        fail("G10_READ", f"cannot read {rel} at {commit}")
    return result.stdout


def served_relpaths(tracked):
    return [n for n in tracked if not n.startswith(".github/") and n != ".github"]


def held_relpaths(tracked):
    return [n for n in tracked if n.startswith(HELD_PREFIX) or n.rstrip("/") == ".github/research-index"]


def sha256_bytes(data):
    return hashlib.sha256(data).hexdigest()


def public_url(origin, rel, commit, attempt):
    origin = origin.rstrip("/")
    path = "/" + rel.lstrip("/")
    return f"{origin}{path}?rev={commit}&attempt={attempt}"


def slash_url(origin, rel, commit, attempt):
    origin = origin.rstrip("/")
    path = "/" + rel.lstrip("/")
    if not path.endswith("/"):
        path += "/"
    return f"{origin}{path}?rev={commit}&attempt={attempt}"


def fetch_expect_200(http, url, origin_host, expected_bytes=None):
    headers = {"Accept-Encoding": "identity", "Cache-Control": "no-cache"}
    resp = http.get(url, headers=headers, allow_redirects=False)
    if resp.redirected_host and resp.redirected_host != origin_host:
        fail("DEPLOY_MISMATCH", f"redirect of {url} left host {origin_host} for {resp.redirected_host}")
    if resp.status != 200:
        fail("DEPLOY_MISMATCH", f"{url} returned {resp.status}, expected 200")
    if expected_bytes is not None and resp.body != expected_bytes:
        fail("DEPLOY_MISMATCH", f"{url} bytes do not equal commit M")
    return resp


def fetch_expect_404(http, url, origin_host):
    headers = {"Accept-Encoding": "identity", "Cache-Control": "no-cache"}
    resp = http.get(url, headers=headers, allow_redirects=False)
    if resp.redirected_host and resp.redirected_host != origin_host:
        fail("DEPLOY_MISMATCH", f"redirect of {url} left host {origin_host}")
    if resp.status != 404:
        fail("DEPLOY_HELD_SERVED", f"{url} returned {resp.status}, expected 404")
    return resp


def index_json_urls(index_doc):
    urls = []
    if not isinstance(index_doc, dict):
        return urls
    for key in ("files", "exports"):
        for item in index_doc.get(key) or []:
            if isinstance(item, dict):
                for field in ("url", "related_page", "join_hint", "page"):
                    val = item.get(field)
                    if isinstance(val, str) and val:
                        urls.append(val.split("#", 1)[0])
            elif isinstance(item, str):
                urls.append(item.split("#", 1)[0])
    for field in ("related_pages", "pages", "join_hints"):
        for val in index_doc.get(field) or []:
            if isinstance(val, str) and val:
                urls.append(val.split("#", 1)[0])
            elif isinstance(val, dict) and isinstance(val.get("url"), str):
                urls.append(val["url"].split("#", 1)[0])
    # Each file record also has url/related_page.
    for item in index_doc.get("files") or []:
        if isinstance(item, dict):
            for field in ("url", "related_page"):
                val = item.get(field)
                if isinstance(val, str) and val:
                    urls.append(val.split("#", 1)[0])
    return sorted(set(urls))


def scan_bytes_as(rel, data):
    ext = g10.ext_of(rel)
    if ext in g10.JSON_EXT:
        g10.scan_json(rel, data)
    elif ext in g10.HTML_JS_EXT:
        g10.scan_html_js(rel, data)
    elif ext in g10.PYTHON_EXT:
        g10.scan_python(rel, data)
    elif ext in g10.PDF_EXT:
        g10.scan_pdf(rel, data)
    elif ext in g10.DOCX_EXT:
        g10.scan_docx(rel, data)
    elif ext in g10.XLSX_EXT:
        g10.scan_xlsx(rel, data)
    elif ext in g10.PPTX_EXT:
        g10.scan_pptx(rel, data)
    elif ext in g10.TEXT_EXT or g10.looks_text(data):
        if ext in g10.PYTHON_EXT:
            g10.scan_python(rel, data)
        else:
            try:
                g10.scan_text(rel, data)
            except g10.G10Fail:
                g10.scan_binary(rel, data)
    else:
        g10.scan_binary(rel, data)


def previous_promoted_commit(repo, commit, deployments_snapshot):
    newer = deployments_snapshot.get("newer") or []
    for dep in newer:
        sha = dep.get("sha")
        if sha and sha != commit:
            return sha
    result = subprocess.run(
        ["git", "-C", repo, "rev-parse", f"{commit}^"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    if result.returncode == 0:
        return result.stdout.strip()
    return None


def inspect_once(
    repo,
    commit,
    origin,
    http,
    deployments,
    attempt,
    previous_commit,
):
    snap = deployments.latest_github_pages()
    if snap.get("sha") != commit:
        fail("DEPLOY_CHANGED", f"latest github-pages deployment is {snap.get('sha')}, not {commit}")
    if snap.get("status") != "success":
        fail("DEPLOY_CHANGED", f"latest github-pages deployment status is {snap.get('status')}, not success")
    origin_host = urlsplit(origin).netloc.lower()
    tracked = git_tracked(repo, commit)
    served = served_relpaths(tracked)
    held = held_relpaths(tracked)
    list_digest = sha256_bytes("\n".join(served + [""]).encode("utf-8"))

    for rel in served:
        data = git_blob(repo, commit, rel)
        url = public_url(origin, rel, commit, attempt)
        resp = fetch_expect_200(http, url, origin_host, expected_bytes=data)
        try:
            scan_bytes_as(rel, resp.body)
        except g10.G10Fail as exc:
            fail(exc.category, exc.message)

    # Directory slash URLs map to index.html in that directory.
    for rel in served:
        if os.path.basename(rel) == "index.html":
            directory = rel[: -len("index.html")]
            url = slash_url(origin, directory, commit, attempt)
            data = git_blob(repo, commit, rel)
            fetch_expect_200(http, url, origin_host, expected_bytes=data)

    for rel in NAMED_DATA:
        if rel not in served:
            fail("DEPLOY_MISMATCH", f"{rel} is not in the served set of {commit}")
        if rel == "data/research-provenance-registry.json":
            doc = json.loads(git_blob(repo, commit, rel))
            header = doc.get("header") or {}
            counts = header.get("counts") or {}
            needle = "working_" + "internal_gap_status"
            if needle in header or needle in counts or needle in doc:
                fail("G10_HIT", "registry header or counts contain the held name")

    index_bytes = git_blob(repo, commit, "data/index.json")
    try:
        index_doc = json.loads(index_bytes.decode("utf-8"))
    except Exception as exc:
        fail("G10_READ", f"data/index.json unparsable: {exc}")
    for raw_url in index_json_urls(index_doc):
        if raw_url.startswith("/"):
            url = origin.rstrip("/") + raw_url.split("#", 1)[0]
        elif raw_url.startswith("http"):
            parts = urlsplit(raw_url)
            if parts.netloc.lower() != origin_host:
                continue
            url = raw_url.split("#", 1)[0]
        else:
            url = urljoin(origin.rstrip("/") + "/", raw_url.split("#", 1)[0])
        if "?" not in url:
            url = f"{url}?rev={commit}&attempt={attempt}"
        resp = fetch_expect_200(http, url, origin_host)
        path = urlsplit(url).path.lstrip("/") or "index.html"
        if path.endswith("/"):
            path = path + "index.html"
        try:
            scan_bytes_as(path, resp.body)
        except g10.G10Fail as exc:
            fail(exc.category, exc.message)

    for page in ("agentic-ai-security/", "assess/whitepaper-assessment/"):
        url = slash_url(origin, page, commit, attempt)
        resp = fetch_expect_200(http, url, origin_host)
        try:
            g10.scan_html_js(page + "index.html", resp.body)
        except g10.G10Fail as exc:
            fail(exc.category, exc.message)

    held_urls = [
        ".github/research-index/",
        ".github/research-index",
        ".github/research-index/research-index.json",
        ".github/research-index/public-summary.json",
        ".github/research-index/research-index.delta.json",
        ".github/research-index/README.md",
        ".github/research-index/inventory-transitions.json",
    ]
    for rel in held:
        held_urls.append(rel)
    for rel in sorted(set(held_urls)):
        url = public_url(origin, rel, commit, attempt)
        fetch_expect_404(http, url, origin_host)

    if previous_commit:
        prev_tracked = git_tracked(repo, previous_commit)
        prev_served = set(served_relpaths(prev_tracked))
        gone = sorted(prev_served - set(served))
        for rel in gone:
            url = public_url(origin, rel, commit, attempt)
            fetch_expect_404(http, url, origin_host)

    snap2 = deployments.latest_github_pages()
    if snap2.get("id") != snap.get("id") or snap2.get("sha") != commit or snap2.get("status") != "success":
        fail("DEPLOY_CHANGED", "github-pages deployment changed during inspection")
    return {
        "commit": commit,
        "deployment_id": snap.get("id"),
        "start": snap.get("observed_at"),
        "end": snap2.get("observed_at"),
        "list_digest": list_digest,
        "attempt": attempt,
    }


def run(
    repo,
    commit,
    origin=DEFAULT_ORIGIN,
    http=None,
    deployments=None,
    previous_commit=None,
    retry_seconds=DEFAULT_RETRY_SECONDS,
    max_seconds=DEFAULT_MAX_SECONDS,
    sleep=time.sleep,
):
    repo = os.path.abspath(repo)
    http = http or UrlLibHttpClient()
    if deployments is None:
        slug = os.environ.get("GITHUB_REPOSITORY") or "billbrietstout/ai-shared-responsibility"
        owner, name = slug.split("/", 1)
        token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
        deployments = UrlLibDeploymentsClient(owner, name, token)

    started = time.monotonic()
    restarts = 0
    attempt = 0
    last_error = None
    while restarts <= DEFAULT_MAX_RESTARTS:
        attempt += 1
        try:
            record = inspect_once(
                repo, commit, origin, http, deployments, attempt, previous_commit
            )
            record["restarts"] = restarts
            print(json.dumps(record, indent=2, sort_keys=True))
            print("DEPLOY: pass")
            return 0
        except DeployFail as exc:
            last_error = exc
            if exc.category == "DEPLOY_CHANGED":
                restarts += 1
                if restarts > DEFAULT_MAX_RESTARTS:
                    return emit(exc)
                continue
            if exc.category == "DEPLOY_MISMATCH":
                elapsed = time.monotonic() - started
                if elapsed + retry_seconds > max_seconds:
                    return emit(exc)
                sleep(retry_seconds)
                continue
            return emit(exc)
    if last_error:
        return emit(last_error)
    fail("DEPLOY_CHANGED", "deployment inspection did not complete")


def main(argv=None):
    p = argparse.ArgumentParser(description="After-deployment G10 checker (Sections 7.2 to 7.4).")
    p.add_argument("--commit", required=True, help="Promoted main commit M")
    p.add_argument("--repo-root", default=DEFAULT_REPO)
    p.add_argument("--origin", default=DEFAULT_ORIGIN)
    p.add_argument("--previous-commit", default=None)
    p.add_argument("--retry-seconds", type=int, default=DEFAULT_RETRY_SECONDS)
    p.add_argument("--max-seconds", type=int, default=DEFAULT_MAX_SECONDS)
    args = p.parse_args(argv)
    try:
        return run(
            args.repo_root,
            args.commit,
            origin=args.origin,
            previous_commit=args.previous_commit,
            retry_seconds=args.retry_seconds,
            max_seconds=args.max_seconds,
        )
    except DeployFail as exc:
        return emit(exc)


if __name__ == "__main__":
    sys.exit(main())
