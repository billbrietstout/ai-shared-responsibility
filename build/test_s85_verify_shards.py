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
CHECK_NAMES_SHA256 = "fe95315431fde62b8b3c612c691c7f0d1be8a2fc1d3dbc5488b210011b81241a"
SHARDS = (
    "verify-data",
    "verify-exports",
    "verify-browser-a",
    "verify-browser-b",
)
EXPECTED_JOB_IDS = {
    "verify-data",
    "verify-exports",
    "verify-browser-a",
    "verify-browser-b",
    "verify",
    "threat-model",
    "relationship-map",
}
ALLOWED_CONDITIONAL_CACHE_STEP_NAMES = {
    "Setup Python cache on develop",
    "Setup Python on other refs",
    "Restore pip cache on other refs",
    "Setup Node cache on develop",
    "Setup Node on other refs",
    "Restore npm cache on other refs",
    "Save pip cache on develop",
    "Save npm cache on develop",
    "Save axe cache on develop",
    "Save Playwright cache on develop",
}
ALLOWED_CONDITIONAL_CACHE_STEP_IF = {
    "Setup Python cache on develop": "github.ref == 'refs/heads/develop'",
    "Setup Python on other refs": "github.ref != 'refs/heads/develop'",
    "Restore pip cache on other refs": "github.ref != 'refs/heads/develop'",
    "Setup Node cache on develop": "github.ref == 'refs/heads/develop'",
    "Setup Node on other refs": "github.ref != 'refs/heads/develop'",
    "Restore npm cache on other refs": "github.ref != 'refs/heads/develop'",
    "Save pip cache on develop": "github.ref == 'refs/heads/develop'",
    "Save npm cache on develop": "github.ref == 'refs/heads/develop'",
    "Save axe cache on develop": (
        "github.ref == 'refs/heads/develop' && "
        "steps.axe-restore.outputs.cache-hit != 'true'"
    ),
    "Save Playwright cache on develop": (
        "github.ref == 'refs/heads/develop' && "
        "steps.pw-restore.outputs.cache-hit != 'true'"
    ),
}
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
} | ALLOWED_CONDITIONAL_CACHE_STEP_NAMES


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


def check_names_hash_matches(contents: bytes) -> bool:
    return hashlib.sha256(contents).hexdigest() == CHECK_NAMES_SHA256


def active_check_commands(run: str) -> list[str]:
    candidates = []
    for raw in run.splitlines():
        line = raw.split("#", 1)[0].strip()
        if re.match(
            r"^(?:(?:[A-Za-z_][A-Za-z0-9_]*="
            r"(?:[^\s]+|'[^']*'|\"[^\"]*\")\s+)*"
            r"(?:python3|python|node|npm|npx|git|sudo)\b)",
            line,
        ):
            candidates.append(line)
    return [
        command
        for command in candidates
        if s72.run_has_active_command(run, command)
    ]


def s85_workflow_errors(text: str, check_names: list[str]) -> list[str]:
    doc, parse_error = s72.load_workflow(text)
    if parse_error:
        return ["workflow parse failed: " + parse_error]
    jobs = doc["jobs"]
    errors = []
    if set(jobs) != EXPECTED_JOB_IDS:
        errors.append("workflow job ids differ from the pinned seven jobs")
    for shard in SHARDS:
        job = jobs.get(shard)
        if not isinstance(job, dict):
            errors.append("missing shard " + shard)
            continue
        if "if" in job or "continue-on-error" in job:
            errors.append(shard + " job has a conditional or continue-on-error key")
        for step in job.get("steps") or []:
            if not isinstance(step, dict):
                continue
            name = str(step.get("name") or "")
            if "continue-on-error" in step:
                errors.append(shard + " step has continue-on-error: " + name)
            if "if" in step:
                expected_if = ALLOWED_CONDITIONAL_CACHE_STEP_IF.get(name)
                if expected_if is None or step.get("if") != expected_if:
                    errors.append(shard + " check step has disallowed if: " + name)
            if name in check_names:
                run = s72.step_run_text(step)
                if not active_check_commands(run):
                    errors.append(shard + " check has no active command: " + name)
                if name == "Hard Gate G10 served-set scanner (Section 7.1)":
                    expected = "python3 build/check_g10_served.py --repo-root ."
                    if not s72.run_has_active_command(run, expected):
                        errors.append("G10 command is missing or not active")

    job = jobs.get("verify-data")
    s85_steps = [
        step
        for step in (job.get("steps") or [])
        if isinstance(step, dict) and step.get("name") == "Verify job shards (S85)"
    ] if isinstance(job, dict) else []
    if len(s85_steps) != 1:
        errors.append("Verify job shards (S85) step is missing or duplicated")
    else:
        step = s85_steps[0]
        if not s72.step_is_active(step):
            errors.append("Verify job shards (S85) step is disabled")
        if not s72.run_has_active_command(
            s72.step_run_text(step),
            "python3 build/test_s85_verify_shards.py",
        ):
            errors.append("Verify job shards (S85) command is not active")
    return errors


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

    def test_verify_check_names_file_hash_is_pinned(self):
        self.assertTrue(check_names_hash_matches(CHECK_NAMES.read_bytes()))

    def test_shard_check_steps_are_active_and_job_ids_are_exact(self):
        errors = s85_workflow_errors(self.text, self.check_names)
        self.assertEqual(errors, [])

    def test_g10_check_cannot_gain_if_false(self):
        changed = self.text.replace(
            "      - name: Hard Gate G10 served-set scanner (Section 7.1)\n",
            "      - name: Hard Gate G10 served-set scanner (Section 7.1)\n"
            "        if: false\n",
            1,
        )
        self.assertNotEqual(changed, self.text)
        self.assertTrue(s85_workflow_errors(changed, self.check_names))

    def test_frontend_security_check_cannot_gain_if_false(self):
        changed = self.text.replace(
            "      - name: Front-end security regression tests\n",
            "      - name: Front-end security regression tests\n"
            "        if: false\n",
            1,
        )
        self.assertNotEqual(changed, self.text)
        self.assertTrue(s85_workflow_errors(changed, self.check_names))

    def test_g10_command_cannot_be_replaced_by_echo(self):
        changed = self.text.replace(
            "run: python3 build/check_g10_served.py --repo-root .",
            "run: echo skipped # python3 build/check_g10_served.py --repo-root .",
            1,
        )
        self.assertNotEqual(changed, self.text)
        self.assertTrue(s85_workflow_errors(changed, self.check_names))

    def test_s85_check_step_cannot_be_removed(self):
        changed = self.text.replace(
            "      - name: Verify job shards (S85)\n",
            "      - name: Removed shard check\n",
            1,
        )
        self.assertNotEqual(changed, self.text)
        self.assertTrue(s85_workflow_errors(changed, self.check_names))

    def test_renamed_check_and_list_are_blocked_by_pinned_hash(self):
        changed_names = [
            "Different front-end security regression tests"
            if item == "Front-end security regression tests"
            else item
            for item in self.check_names
        ]
        self.assertNotEqual(changed_names, self.check_names)
        self.assertFalse(
            check_names_hash_matches(
                ("\n".join(changed_names) + "\n").encode("utf-8")
            )
        )

    def test_fifth_job_is_rejected(self):
        changed = self.text.replace(
            "  relationship-map:\n",
            "  verify-extra:\n    name: verify-extra\n    runs-on: ubuntu-latest\n"
            "    steps:\n      - run: echo extra\n  relationship-map:\n",
            1,
        )
        self.assertNotEqual(changed, self.text)
        self.assertTrue(s85_workflow_errors(changed, self.check_names))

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
