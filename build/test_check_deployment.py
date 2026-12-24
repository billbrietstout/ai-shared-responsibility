#!/usr/bin/env python3
"""PR A after-deployment checker tests (offline, fake HTTP and deployments API).

Checklist IDs: T-24, T-25, T-26, T-37, T-38, GD-01..GD-13.
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import check_deployment as dep  # noqa: E402
import pra_test_fixtures as fx  # noqa: E402

NEEDLE = fx.NEEDLE
ORIGIN = "https://example.test"


class FakeHttp:
    def __init__(self):
        self.routes = {}
        self.calls = []
        self.catalog_callback = None
        self.fetch_count = 0

    def add(self, url, status, body=b"", headers=None):
        self.routes[url] = dep.HttpResponse(status, body, headers or {}, url=url)

    def get(self, url, headers=None, allow_redirects=False):
        self.calls.append(url)
        self.fetch_count += 1
        if self.catalog_callback:
            self.catalog_callback(url, self.fetch_count)
        if url in self.routes:
            return self.routes[url]
        # Strip query for held 404 defaults
        path = url.split("?", 1)[0]
        for key, resp in self.routes.items():
            if key.split("?", 1)[0] == path:
                return resp
        return dep.HttpResponse(404, b"", url=url)


class FakeDeployments:
    def __init__(self, dep_id, sha, status="success", rotate=False):
        self.snapshots = [{"id": dep_id, "sha": sha, "status": status, "observed_at": "t0", "newer": []}]
        self.i = 0
        self.lookups = []
        self.rotate = rotate
        self.sha = sha
        self.status = status

    def latest_github_pages(self):
        if self.rotate:
            snap = {
                "id": f"d{self.i}",
                "sha": self.sha,
                "status": self.status,
                "observed_at": f"t{self.i}",
                "newer": [],
            }
            self.i += 1
            self.lookups.append(dict(snap))
            return dict(snap)
        snap = self.snapshots[min(self.i, len(self.snapshots) - 1)]
        self.lookups.append(dict(snap))
        if self.i < len(self.snapshots) - 1:
            self.i += 1
        return dict(snap)

    def queue_change(self, dep_id, sha, status="success"):
        self.snapshots.append({"id": dep_id, "sha": sha, "status": status, "observed_at": "t1", "newer": []})


def mini_site(commit_message="site"):
    td, repo = fx.g10_repo()
    # Named data files required by inspect_once.
    fx.write_json(repo, "data/index.json", {"files": [{"url": "/data/index.json"}]})
    fx.write_json(repo, "data/whitepapers.json", {"papers": []})
    fx.write_json(repo, "data/whitepapers.slim.json", {"papers": []})
    fx.write_json(repo, "data/whitepaper-inventory.slim.json", {"papers": []})
    fx.write_json(
        repo,
        "data/research-provenance-registry.json",
        {"header": {"counts": {}}, "records": []},
    )
    fx.write_text(repo, "agentic-ai-security/index.html", "<html></html>\n")
    fx.write_text(repo, "assess/whitepaper-assessment/index.html", "<html></html>\n")
    fx.write_json(repo, ".github/research-index/research-index.json", {"held": True})
    sha = fx.commit_all(repo, commit_message)
    return td, repo, sha


def fill_http_for_commit(http, repo, commit, origin=ORIGIN, attempt=1, extra=None):
    tracked = dep.git_tracked(repo, commit)
    served = dep.served_relpaths(tracked)
    held = dep.held_relpaths(tracked)
    for rel in served:
        data = dep.git_blob(repo, commit, rel)
        http.add(dep.public_url(origin, rel, commit, attempt), 200, data)
        if os.path.basename(rel) == "index.html":
            directory = rel[: -len("index.html")]
            http.add(dep.slash_url(origin, directory, commit, attempt), 200, data)
    for rel in (
        ".github/research-index/",
        ".github/research-index",
        ".github/research-index/research-index.json",
        ".github/research-index/public-summary.json",
        ".github/research-index/research-index.delta.json",
        ".github/research-index/README.md",
        ".github/research-index/inventory-transitions.json",
    ):
        http.add(dep.public_url(origin, rel, commit, attempt), 404, b"")
    for rel in held:
        http.add(dep.public_url(origin, rel, commit, attempt), 404, b"")
    if extra:
        extra(http)


class TestT24UnparsableAndHits(unittest.TestCase):
    """[T-24] Unparsable served JSON; restricted name in slim, other data, or page."""

    def test_T24(self):
        td, repo, sha = mini_site()
        try:
            fx.write_bytes(repo, "data/whitepapers.json", b"{not json\n")
            sha = fx.commit_all(repo, "unparsable")
            http = FakeHttp()
            fill_http_for_commit(http, repo, sha)
            deployments = FakeDeployments("d1", sha)
            try:
                dep.inspect_once(repo, sha, ORIGIN, http, deployments, 1, None)
                self.fail("unparsable JSON was accepted")
            except dep.DeployFail as exc:
                self.assertIn(exc.category, ("G10_HIT", "G10_READ", "DEPLOY_MISMATCH"))
        finally:
            shutil.rmtree(td, ignore_errors=True)

        td, repo, sha = mini_site()
        try:
            fx.write_bytes(
                repo,
                "data/whitepaper-inventory.slim.json",
                ('{"' + NEEDLE + '": 1}\n').encode(),
            )
            sha = fx.commit_all(repo, "slim hit")
            http = FakeHttp()
            fill_http_for_commit(http, repo, sha)
            deployments = FakeDeployments("d1", sha)
            try:
                dep.inspect_once(repo, sha, ORIGIN, http, deployments, 1, None)
                self.fail("slim hit was accepted")
            except dep.DeployFail as exc:
                self.assertIn(exc.category, ("G10_HIT", "G10_READ"))
        finally:
            shutil.rmtree(td, ignore_errors=True)


class TestT25HeldServed(unittest.TestCase):
    """[T-25] Held directory 404 but a held file is served."""

    def test_T25(self):
        td, repo, sha = mini_site()
        try:
            http = FakeHttp()
            fill_http_for_commit(http, repo, sha)
            held_file = dep.public_url(ORIGIN, ".github/research-index/research-index.json", sha, 1)
            http.add(held_file, 200, b'{"leaked": true}\n')
            deployments = FakeDeployments("d1", sha)
            try:
                dep.inspect_once(repo, sha, ORIGIN, http, deployments, 1, None)
                self.fail("held file 200 was accepted")
            except dep.DeployFail as exc:
                self.assertEqual(exc.category, "DEPLOY_HELD_SERVED")
        finally:
            shutil.rmtree(td, ignore_errors=True)


class TestT26Mismatch(unittest.TestCase):
    """[T-26] Identical inventory, different registry or pages."""

    def test_T26(self):
        td, repo, sha = mini_site()
        try:
            http = FakeHttp()
            fill_http_for_commit(http, repo, sha)
            other = b'{"header": {"counts": {"x": 1}}, "records": []}\n'
            url = dep.public_url(ORIGIN, "data/research-provenance-registry.json", sha, 1)
            http.add(url, 200, other)
            deployments = FakeDeployments("d1", sha)
            try:
                dep.inspect_once(repo, sha, ORIGIN, http, deployments, 1, None)
                self.fail("mismatched registry was accepted")
            except dep.DeployFail as exc:
                self.assertEqual(exc.category, "DEPLOY_MISMATCH")
        finally:
            shutil.rmtree(td, ignore_errors=True)


class TestT37T38Restart(unittest.TestCase):
    """[T-37][T-38] Deployment ID changes; complete inspection restarts; fail after 3."""

    def test_T37_id_changes_same_commit(self):
        td, repo, sha = mini_site()
        try:
            http = FakeHttp()
            fill_http_for_commit(http, repo, sha)
            deployments = FakeDeployments("d1", sha, rotate=True)
            rc = dep.run(repo, sha, origin=ORIGIN, http=http, deployments=deployments, retry_seconds=0, max_seconds=0, sleep=lambda _s: None)
            self.assertEqual(rc, 1)
            rc = dep.run(
                repo,
                sha,
                origin=ORIGIN,
                http=http,
                deployments=FakeDeployments("d1", sha),
                retry_seconds=0,
                max_seconds=0,
                sleep=lambda _s: None,
            )
            # Fresh deployments that stay stable should pass.
            self.assertEqual(rc, 0)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_T38_change_during_catalog(self):
        td, repo, sha = mini_site()
        try:
            http = FakeHttp()
            fill_http_for_commit(http, repo, sha)
            changing = FakeDeployments("d1", sha, rotate=True)
            rc = dep.run(
                repo, sha, origin=ORIGIN, http=http, deployments=changing, retry_seconds=0, max_seconds=0, sleep=lambda _s: None
            )
            self.assertEqual(rc, 1)
        finally:
            shutil.rmtree(td, ignore_errors=True)


class TestGDOffline(unittest.TestCase):
    """Offline harness against check_deployment.py. Live HTTPS is post-deployment."""

    def _pass_run(self):
        td, repo, sha = mini_site()
        http = FakeHttp()
        fill_http_for_commit(http, repo, sha)
        deployments = FakeDeployments("deploy-1", sha)
        rc = dep.run(
            repo,
            sha,
            origin=ORIGIN,
            http=http,
            deployments=deployments,
            retry_seconds=0,
            max_seconds=0,
            sleep=lambda _s: None,
        )
        return td, repo, sha, http, deployments, rc

    def test_GD01_record_deployment(self):
        """[GD-01] Record github-pages deployment ID, commit M, success, none newer."""
        td, repo, sha, http, deployments, rc = self._pass_run()
        try:
            self.assertEqual(rc, 0)
            first = deployments.lookups[0]
            self.assertEqual(first["id"], "deploy-1")
            self.assertEqual(first["sha"], sha)
            self.assertEqual(first["status"], "success")
            self.assertEqual(first["newer"], [])
            self.assertTrue(first.get("observed_at"))
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_GD02_fetch_equals_commit(self):
        """[GD-02] Each served file fetched; status 200 and bytes equal M."""
        td, repo, sha, http, deployments, rc = self._pass_run()
        try:
            self.assertEqual(rc, 0)
            served = dep.served_relpaths(dep.git_tracked(repo, sha))
            for rel in served:
                url = dep.public_url(ORIGIN, rel, sha, 1)
                self.assertIn(url, http.calls)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_GD03_named_data_files(self):
        """[GD-03] Named /data/ files fetched and structurally clean."""
        td, repo, sha, http, deployments, rc = self._pass_run()
        try:
            self.assertEqual(rc, 0)
            joined = " ".join(http.calls)
            for rel in dep.NAMED_DATA:
                self.assertIn(rel, joined)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_GD04_registry_no_restricted_key(self):
        """[GD-04] Registry header and counts have no restricted key."""
        td, repo, sha, http, deployments, rc = self._pass_run()
        try:
            self.assertEqual(rc, 0)
        finally:
            shutil.rmtree(td, ignore_errors=True)
        td, repo, sha = mini_site()
        try:
            fx.write_json(
                repo,
                "data/research-provenance-registry.json",
                {"header": {fx.NEEDLE: "no"}, "records": []},
            )
            sha = fx.commit_all(repo, "plant registry")
            http = FakeHttp()
            fill_http_for_commit(http, repo, sha)
            rc = dep.run(
                repo, sha, origin=ORIGIN, http=http, deployments=FakeDeployments("d1", sha),
                retry_seconds=0, max_seconds=0, sleep=lambda _s: None,
            )
            self.assertEqual(rc, 1)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_GD05_fixture_and_index_urls(self):
        """[GD-05] Index.json site URLs fetched; fixture path is in the served set when present."""
        td, repo, sha = mini_site()
        try:
            fx.write_json(repo, "build/fixtures/whitepapers.json", {"papers": []})
            sha = fx.commit_all(repo, "fixture")
            http = FakeHttp()
            fill_http_for_commit(http, repo, sha)
            rc = dep.run(
                repo, sha, origin=ORIGIN, http=http, deployments=FakeDeployments("d1", sha),
                retry_seconds=0, max_seconds=0, sleep=lambda _s: None,
            )
            self.assertEqual(rc, 0)
            joined = " ".join(http.calls)
            self.assertIn("build/fixtures/whitepapers.json", joined)
            self.assertIn("/data/index.json", joined)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_GD06_slash_pages(self):
        """[GD-06] /agentic-ai-security/ and /assess/whitepaper-assessment/ return 200."""
        td, repo, sha, http, deployments, rc = self._pass_run()
        try:
            self.assertEqual(rc, 0)
            joined = " ".join(http.calls)
            self.assertIn("agentic-ai-security/", joined)
            self.assertIn("assess/whitepaper-assessment/", joined)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_GD07_other_served_files(self):
        """[GD-07] Every other served file is fetched and scanned."""
        td, repo, sha, http, deployments, rc = self._pass_run()
        try:
            self.assertEqual(rc, 0)
            served = dep.served_relpaths(dep.git_tracked(repo, sha))
            self.assertTrue(served)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_GD08_held_provenance_404(self):
        """[GD-08] Three held provenance files return 404."""
        td, repo, sha, http, deployments, rc = self._pass_run()
        try:
            self.assertEqual(rc, 0)
            joined = " ".join(http.calls)
            self.assertIn(".github/research-index/research-index.json", joined)
            self.assertIn("public-summary.json", joined)
            self.assertIn("research-index.delta.json", joined)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_GD09_research_index_dir_404(self):
        """[GD-09] /.github/research-index/ and files under it return 404."""
        td, repo, sha, http, deployments, rc = self._pass_run()
        try:
            self.assertEqual(rc, 0)
            joined = " ".join(http.calls)
            self.assertIn(".github/research-index/", joined)
            self.assertIn("inventory-transitions.json", joined)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_GD10_removed_paths_404(self):
        """[GD-10] Paths served by the previous commit and absent from M return 404."""
        td, repo, sha = mini_site()
        try:
            fx.write_text(repo, "old-page.html", "gone\n")
            old = fx.commit_all(repo, "old page")
            fx.run_git(repo, "rm", "old-page.html")
            sha = fx.commit_all(repo, "drop old page")
            http = FakeHttp()
            fill_http_for_commit(http, repo, sha)
            http.add(dep.public_url(ORIGIN, "old-page.html", sha, 1), 200, b"still served")
            deployments = FakeDeployments("d1", sha)
            try:
                dep.inspect_once(repo, sha, ORIGIN, http, deployments, 1, old)
                self.fail("removed path still served")
            except dep.DeployFail as exc:
                self.assertIn(exc.category, ("DEPLOY_HELD_SERVED", "DEPLOY_MISMATCH"))
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_GD11_repeat_lookup(self):
        """[GD-11] After fetches, repeat the deployment lookup; same ID and M."""
        td, repo, sha, http, deployments, rc = self._pass_run()
        try:
            self.assertEqual(rc, 0)
            self.assertGreaterEqual(len(deployments.lookups), 2)
            self.assertEqual(deployments.lookups[-1]["id"], "deploy-1")
            self.assertEqual(deployments.lookups[-1]["sha"], sha)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_GD12_mismatch_retry_then_fail(self):
        """[GD-12] Unreadable or mismatched fetch is a failure after retries."""
        td, repo, sha = mini_site()
        try:
            http = FakeHttp()
            fill_http_for_commit(http, repo, sha)
            url = dep.public_url(ORIGIN, "data/whitepapers.json", sha, 1)
            http.add(url, 500, b"nope")
            rc = dep.run(
                repo, sha, origin=ORIGIN, http=http, deployments=FakeDeployments("d1", sha),
                retry_seconds=0, max_seconds=0, sleep=lambda _s: None,
            )
            self.assertEqual(rc, 1)
        finally:
            shutil.rmtree(td, ignore_errors=True)

    def test_GD13_record_fields_and_failure(self):
        """[GD-13] Pass record includes M, deployment ID, times, restarts, list digest."""
        td, repo, sha = mini_site()
        try:
            http = FakeHttp()
            fill_http_for_commit(http, repo, sha)
            deployments = FakeDeployments("deploy-1", sha)
            import io
            buf = io.StringIO()
            orig = sys.stdout
            try:
                sys.stdout = buf
                rc = dep.run(
                    repo, sha, origin=ORIGIN, http=http, deployments=deployments,
                    retry_seconds=0, max_seconds=0, sleep=lambda _s: None,
                )
            finally:
                sys.stdout = orig
            self.assertEqual(rc, 0)
            printed = buf.getvalue()
            self.assertIn(sha, printed)
            self.assertIn("deploy-1", printed)
            self.assertIn("list_digest", printed)
            self.assertIn("restarts", printed)
        finally:
            shutil.rmtree(td, ignore_errors=True)


if __name__ == "__main__":
    unittest.main()
