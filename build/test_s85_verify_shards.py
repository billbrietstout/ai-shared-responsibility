#!/usr/bin/env python3
"""S85: verify.yml is four shards plus a verify aggregator that fails closed."""
from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import check_s72_tool_changelogs as s72  # noqa: E402

VERIFY_YML = ROOT / ".github" / "workflows" / "verify.yml"
VALIDATE_YML = ROOT / ".github" / "workflows" / "validate-principles.yml"
CHECK_NAMES = HERE / "s85_verify_check_names.txt"
JOB_HASHES = HERE / "s85_required_jobs_hashes.txt"
SHARDS = (
    "verify-data",
    "verify-exports",
    "verify-browser-a",
    "verify-browser-b",
)
OTHER_JOBS = {
    "threat-model": VERIFY_YML,
    "relationship-map": VERIFY_YML,
    "validate-principles": VALIDATE_YML,
    "whitepapers-fixture": VALIDATE_YML,
}
SETUP_NAMES = {
    "Install Python packages",
    "Install browser test deps",
    "Install axe-core",
    "Install playwright-core",
}


def load_check_names() -> list[str]:
    names = []
    for line in CHECK_NAMES.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        names.append(line)
    return names


def load_job_hashes() -> dict[str, str]:
    out = {}
    for line in JOB_HASHES.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        name, digest = line.split()
        out[name] = digest
    return out


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def job_field(body: str, key: str) -> str:
    match = re.search(r"(?m)^    %s:\s*(.*)$" % re.escape(key), body)
    return match.group(1).strip() if match else ""


def if_is_always(value: str) -> bool:
    stripped = value.replace("${{", "").replace("}}", "").strip()
    return stripped == "always()"


def named_check_steps(body: str) -> list[str]:
    names = []
    for step in s72.parse_job_steps(body):
        name = step["name"].strip()
        if not name or name in SETUP_NAMES:
            continue
        names.append(name)
    return names


def extract_aggregator_run_script(job_body: str) -> str:
    lines = job_body.splitlines()
    start = None
    for i, line in enumerate(lines):
        if line.strip() == "run: |":
            start = i + 1
            break
    if start is None:
        raise AssertionError("aggregator job has no run: | block")
    body = []
    for line in lines[start:]:
        if line.startswith("          "):
            body.append(line[10:])
        elif line.strip() == "":
            body.append("")
        else:
            break
    script = "\n".join(body).strip() + "\n"
    if "python3" not in script:
        raise AssertionError("aggregator run script does not call python3")
    return script


def run_aggregator(script: str, needs: dict) -> subprocess.CompletedProcess:
    env = os.environ.copy()
    env["RESULTS"] = json.dumps(needs)
    return subprocess.run(
        ["bash", "-c", script],
        env=env,
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=False,
    )


def shard_result(result: str) -> dict:
    return {"result": result, "outputs": {}}


def all_success() -> dict:
    return {name: shard_result("success") for name in SHARDS}


class TestS85VerifyShards(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.text = VERIFY_YML.read_text(encoding="utf-8")
        cls.bodies = s72.github_job_bodies(cls.text)
        cls.check_names = load_check_names()
        cls.job_hashes = load_job_hashes()

    def test_four_shards_exist_without_matrix(self):
        for name in SHARDS:
            self.assertIn(name, self.bodies, name)
            body = self.bodies[name]
            self.assertEqual(job_field(body, "name"), name)
            self.assertNotIn("\n    strategy:", "\n" + body)
            self.assertNotRegex(body, r"(?m)^    strategy:")
            self.assertNotRegex(body, r"(?m)^      matrix:")

    def test_every_pre_s85_check_appears_exactly_once(self):
        self.assertGreaterEqual(len(self.check_names), 59)
        found: dict[str, list[str]] = {name: [] for name in self.check_names}
        order_ok = {}
        index = {name: i for i, name in enumerate(self.check_names)}
        for shard in SHARDS:
            names = [n for n in named_check_steps(self.bodies[shard]) if n in index]
            idxs = [index[n] for n in names]
            order_ok[shard] = idxs == sorted(idxs)
            for name in names:
                found[name].append(shard)
        missing = [name for name, shards in found.items() if not shards]
        duplicated = [name for name, shards in found.items() if len(shards) != 1]
        self.assertEqual(missing, [], "pre-S85 checks missing from shards")
        self.assertEqual(duplicated, [], "pre-S85 checks in more than one shard")
        self.assertTrue(all(order_ok.values()), order_ok)

    def test_aggregator_id_name_needs_and_always(self):
        self.assertIn("verify", self.bodies)
        body = self.bodies["verify"]
        self.assertEqual(job_field(body, "name"), "verify")
        self.assertEqual(s72.parse_job_needs(body), list(SHARDS))
        self.assertTrue(if_is_always(job_field(body, "if")), job_field(body, "if"))
        self.assertNotRegex(body, r"(?m)^    strategy:")

    def test_no_continue_on_error(self):
        self.assertNotIn("continue-on-error", self.text)

    def test_libreoffice_stays_in_verify_exports(self):
        hits = [
            name for name, body in self.bodies.items() if "libreoffice" in body.lower()
        ]
        self.assertEqual(hits, ["verify-exports"])

    def test_inventory_ledger_uses_full_history(self):
        data = self.bodies["verify-data"]
        self.assertIn("fetch-depth: 0", data)
        self.assertIn("Inventory transition ledger (N-23d)", data)
        self.assertIn("git fetch --no-tags --depth=1 origin develop", self.bodies["verify-exports"])

    def test_permissions_contents_read_only(self):
        head, sep, tail = self.text.partition("\njobs:")
        self.assertTrue(sep, "jobs: block missing")
        match = re.search(r"(?m)^permissions:\n((?:  .+\n)+)", head)
        self.assertIsNotNone(match, "workflow-level permissions missing")
        lines = [ln.strip() for ln in match.group(1).splitlines() if ln.strip()]
        self.assertEqual(lines, ["contents: read"])
        self.assertNotIn("\npermissions:", tail)

    def test_cache_saves_limited_to_develop(self):
        lines = self.text.splitlines()
        save_count = 0
        i = 0
        while i < len(lines):
            if "actions/cache/save" in lines[i]:
                start = i
                while start > 0 and not lines[start].startswith("      - "):
                    start -= 1
                end = i + 1
                while end < len(lines) and not lines[end].startswith("      - "):
                    end += 1
                step = "\n".join(lines[start:end])
                self.assertIn("github.ref == 'refs/heads/develop'", step, step)
                save_count += 1
            i += 1
        self.assertGreaterEqual(save_count, 1)
        i = 0
        while i < len(lines):
            if re.search(r"cache:\s*(pip|npm)\s*$", lines[i]):
                start = i
                while start > 0 and not lines[start].startswith("      - "):
                    start -= 1
                end = i + 1
                while end < len(lines) and not lines[end].startswith("      - "):
                    end += 1
                step = "\n".join(lines[start:end])
                self.assertIn("github.ref == 'refs/heads/develop'", step, step)
            i += 1

    def test_other_required_jobs_unchanged(self):
        expected = load_job_hashes()
        self.assertEqual(set(expected), set(OTHER_JOBS))
        for name, path in OTHER_JOBS.items():
            text = path.read_text(encoding="utf-8")
            bodies = s72.github_job_bodies(text)
            self.assertIn(name, bodies, name)
            digest = sha256_text(bodies[name])
            self.assertEqual(digest, expected[name], name)

    def test_aggregator_script_all_success_passes(self):
        script = extract_aggregator_run_script(self.bodies["verify"])
        proc = run_aggregator(script, all_success())
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)

    def test_aggregator_script_one_failure_fails(self):
        needs = all_success()
        needs["verify-exports"] = shard_result("failure")
        proc = run_aggregator(
            extract_aggregator_run_script(self.bodies["verify"]), needs
        )
        self.assertNotEqual(proc.returncode, 0, proc.stdout)

    def test_aggregator_script_one_cancelled_fails(self):
        needs = all_success()
        needs["verify-browser-a"] = shard_result("cancelled")
        proc = run_aggregator(
            extract_aggregator_run_script(self.bodies["verify"]), needs
        )
        self.assertNotEqual(proc.returncode, 0, proc.stdout)

    def test_aggregator_script_one_skipped_fails(self):
        needs = all_success()
        needs["verify-browser-b"] = shard_result("skipped")
        proc = run_aggregator(
            extract_aggregator_run_script(self.bodies["verify"]), needs
        )
        self.assertNotEqual(proc.returncode, 0, proc.stdout)

    def test_aggregator_script_missing_shard_fails(self):
        needs = all_success()
        del needs["verify-data"]
        proc = run_aggregator(
            extract_aggregator_run_script(self.bodies["verify"]), needs
        )
        self.assertNotEqual(proc.returncode, 0, proc.stdout)

    def test_aggregator_script_extra_unknown_shard_fails(self):
        needs = all_success()
        needs["verify-other"] = shard_result("success")
        proc = run_aggregator(
            extract_aggregator_run_script(self.bodies["verify"]), needs
        )
        self.assertNotEqual(proc.returncode, 0, proc.stdout)

    def test_no_em_or_en_dashes_or_banned_paths(self):
        for path in (
            VERIFY_YML,
            CHECK_NAMES,
            JOB_HASHES,
            Path(__file__),
            ROOT / ".github" / "ci-requirements.txt",
        ):
            text = path.read_text(encoding="utf-8")
            self.assertNotIn("\u2014", text, str(path))
            self.assertNotIn("\u2013", text, str(path))
            for needle in ("/" + "opt/", "/" + "cursor/", "/" + "workspace/"):
                self.assertNotIn(needle, text, str(path))


if __name__ == "__main__":
    unittest.main()
