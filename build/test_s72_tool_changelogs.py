#!/usr/bin/env python3
"""S72 tool changelog check, S70 verify-job wiring, and footer rel tests."""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import check_s72_tool_changelogs as s72  # noqa: E402

MINIMAL_INDEX = """<!doctype html>
<html lang="en">
  <head><title>Fixture</title></head>
  <body><p>Fixture landing page.</p></body>
</html>
"""


def copy_tool_indexes(dest: str) -> None:
    tools_src = os.path.join(ROOT, "tools")
    for dirpath, dirnames, filenames in os.walk(tools_src):
        dirnames[:] = [d for d in dirnames if d != "node_modules"]
        if "index.html" not in filenames:
            continue
        rel_dir = os.path.relpath(dirpath, ROOT)
        out_dir = os.path.join(dest, rel_dir)
        os.makedirs(out_dir, exist_ok=True)
        shutil.copy2(os.path.join(dirpath, "index.html"), os.path.join(out_dir, "index.html"))


class TestRealTree(unittest.TestCase):
    def test_real_tree_has_sixteen_applicable_roots(self):
        applicable, excluded = s72.classify_roots(ROOT)
        self.assertEqual(len(applicable), 16, applicable)
        self.assertEqual(len(excluded), 6, excluded)
        self.assertEqual([root for root, _reason in excluded], sorted(s72.EXCLUSIONS))
        code, report = s72.check_changelogs(ROOT)
        self.assertEqual(code, 0, report)
        self.assertIn("Applicable roots (16):", report)
        self.assertIn("Excluded (6):", report)
        self.assertIn("PASS: all 16 applicable tool roots have a changelog page.", report)

    def test_exclusions_name_reasons(self):
        self.assertEqual(s72.EXCLUSIONS["security-controls"], "legacy redirect")
        self.assertEqual(s72.EXCLUSIONS["prompts/threat-model/json-input"], "input guide")
        self.assertEqual(s72.EXCLUSIONS["redteam-scope/json-input"], "input guide")
        self.assertEqual(s72.EXCLUSIONS["prompts/threat-model/releases"], "release notes")
        self.assertEqual(s72.EXCLUSIONS["threat-model/pqc-guide"], "support guide")
        self.assertEqual(s72.EXCLUSIONS["vendor-risk/how-to"], "support guide")
        _code, report = s72.check_changelogs(ROOT)
        self.assertIn("security-controls  (legacy redirect)", report)
        self.assertIn("prompts/threat-model/json-input  (input guide)", report)
        self.assertIn("redteam-scope/json-input  (input guide)", report)
        self.assertIn("prompts/threat-model/releases  (release notes)", report)
        self.assertIn("threat-model/pqc-guide  (support guide)", report)
        self.assertIn("vendor-risk/how-to  (support guide)", report)

    def test_hub_is_not_a_root(self):
        applicable, excluded = s72.classify_roots(ROOT)
        self.assertNotIn("", applicable)
        self.assertNotIn(".", applicable)
        excluded_roots = [root for root, _reason in excluded]
        self.assertNotIn("", excluded_roots)


class TestMissingChangelogCopy(unittest.TestCase):
    def test_fails_when_an_existing_changelog_is_removed(self):
        tmp = tempfile.mkdtemp(prefix="s72-missing-")
        try:
            copy_tool_indexes(tmp)
            target = os.path.join(tmp, "tools", "decision-record", "changelog", "index.html")
            self.assertTrue(os.path.isfile(target))
            os.remove(target)
            code, report = s72.check_changelogs(tmp)
            self.assertEqual(code, 1, report)
            self.assertIn("FAIL:", report)
            self.assertIn("  decision-record", report)
            self.assertIn("missing tools/<root>/changelog/index.html", report)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


class TestUnlistedNewRoot(unittest.TestCase):
    def test_fails_on_an_unlisted_new_tool_root(self):
        tmp = tempfile.mkdtemp(prefix="s72-newroot-")
        try:
            copy_tool_indexes(tmp)
            new_dir = os.path.join(tmp, "tools", "s72-unlisted-root")
            os.makedirs(new_dir)
            with open(os.path.join(new_dir, "index.html"), "w", encoding="utf-8") as fh:
                fh.write(MINIMAL_INDEX)
            code, report = s72.check_changelogs(tmp)
            self.assertEqual(code, 1, report)
            self.assertIn("FAIL:", report)
            self.assertIn("  s72-unlisted-root", report)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


class TestS70VerifyJob(unittest.TestCase):
    def test_real_verify_job_runs_s70(self):
        path = os.path.join(ROOT, s72.VERIFY_WORKFLOW_REL)
        code, report = s72.check_s70_in_verify_job(s72.read_text(path))
        self.assertEqual(code, 0, report)
        self.assertIn(s72.S70_TEST_REL, report)

    def test_removing_the_s70_line_from_a_copy_fails(self):
        path = os.path.join(ROOT, s72.VERIFY_WORKFLOW_REL)
        original = s72.read_text(path)
        self.assertIn(s72.S70_TEST_REL, original)
        stripped = "\n".join(
            line
            for line in original.splitlines()
            if s72.S70_TEST_REL not in line
        ) + "\n"
        self.assertNotIn(s72.S70_TEST_REL, stripped)
        tmp = tempfile.mkdtemp(prefix="s72-s70wf-")
        try:
            dest = os.path.join(tmp, ".github", "workflows")
            os.makedirs(dest)
            copy_path = os.path.join(dest, "verify.yml")
            with open(copy_path, "w", encoding="utf-8") as fh:
                fh.write(stripped)
            code, report = s72.check_s70_in_verify_job(s72.read_text(copy_path))
            self.assertEqual(code, 1, report)
            self.assertIn(
                "FAIL: no verify shard has a step command that runs %s." % s72.S70_CMD,
                report,
            )
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


def _replace_s70_run_line(workflow: str, new_code: str) -> str:
    lines = []
    replaced = False
    for line in workflow.splitlines():
        code = line.split("#", 1)[0].strip()
        if not replaced and code == s72.S70_CMD:
            indent = line[: len(line) - len(line.lstrip())]
            lines.append(indent + new_code)
            replaced = True
        else:
            lines.append(line)
    if not replaced:
        raise AssertionError("S70 command line not found in workflow copy")
    return "\n".join(lines) + "\n"


def _insert_after_s70_step_start(workflow: str, extra_line: str) -> str:
    lines = workflow.splitlines()
    s70_i = None
    for i, line in enumerate(lines):
        if line.split("#", 1)[0].strip() == s72.S70_CMD:
            s70_i = i
            break
    if s70_i is None:
        raise AssertionError("S70 command line not found in workflow copy")
    start = s70_i
    while start > 0 and not s72.STEP_START_RE.match(lines[start]):
        start -= 1
    lines.insert(start + 1, extra_line)
    return "\n".join(lines) + "\n"


class TestMissingToolsDir(unittest.TestCase):
    def test_fails_when_tools_directory_is_missing(self):
        tmp = tempfile.mkdtemp(prefix="s72-notools-")
        try:
            code, report = s72.check_changelogs(tmp)
            self.assertEqual(code, 1, report)
            self.assertIn("FAIL: missing tools/ directory.", report)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


class TestEmptyChangelog(unittest.TestCase):
    def _overwrite_and_check(self, contents: str) -> str:
        tmp = tempfile.mkdtemp(prefix="s72-empty-")
        try:
            copy_tool_indexes(tmp)
            target = os.path.join(
                tmp, "tools", "decision-record", "changelog", "index.html"
            )
            with open(target, "w", encoding="utf-8") as fh:
                fh.write(contents)
            code, report = s72.check_changelogs(tmp)
            self.assertEqual(code, 1, report)
            self.assertIn(
                "FAIL: 1 changelog page(s) empty or missing changelog entry content:",
                report,
            )
            self.assertIn("  decision-record", report)
            return report
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_fails_on_zero_byte_changelog(self):
        self._overwrite_and_check("")

    def test_fails_on_whitespace_only_changelog(self):
        self._overwrite_and_check("  \n\t\n  ")

    def test_fails_on_changelog_without_entry_markers(self):
        self._overwrite_and_check(
            "<!doctype html><html><body><p>No dated entry.</p></body></html>\n"
        )

    def test_fails_on_date_marker_without_title_marker(self):
        self._overwrite_and_check(
            '<div class="rel__date">December 29, 2026</div>\n'
        )

    def test_fails_on_title_marker_without_date_marker(self):
        self._overwrite_and_check(
            '<h2 class="rel__title">A title only</h2>\n'
        )


class TestSymlinks(unittest.TestCase):
    def test_fails_on_symlinked_tools_directory(self):
        tmp = tempfile.mkdtemp(prefix="s72-symtools-")
        try:
            real_tools = os.path.join(tmp, "real-tools")
            os.makedirs(real_tools)
            os.symlink(real_tools, os.path.join(tmp, "tools"))
            code, report = s72.check_changelogs(tmp)
            self.assertEqual(code, 1, report)
            self.assertIn("tools/ is a symbolic link", report)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_fails_on_symlinked_tool_root(self):
        tmp = tempfile.mkdtemp(prefix="s72-symroot-")
        try:
            copy_tool_indexes(tmp)
            dest = os.path.join(tmp, "tools", "s72-link-root")
            src = os.path.join(tmp, "tools", "decision-record")
            os.symlink(src, dest)
            code, report = s72.check_changelogs(tmp)
            self.assertEqual(code, 1, report)
            self.assertIn(
                "FAIL: symbolic link not allowed for a tool tree, landing page, or changelog page:",
                report,
            )
            self.assertIn("  tools/s72-link-root  (tool root)", report)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_fails_on_symlinked_landing_page(self):
        tmp = tempfile.mkdtemp(prefix="s72-symland-")
        try:
            copy_tool_indexes(tmp)
            landing = os.path.join(tmp, "tools", "decision-record", "index.html")
            real = landing + ".real"
            os.rename(landing, real)
            os.symlink(real, landing)
            code, report = s72.check_changelogs(tmp)
            self.assertEqual(code, 1, report)
            self.assertIn(
                "FAIL: symbolic link not allowed for a tool tree, landing page, or changelog page:",
                report,
            )
            self.assertIn(
                "  tools/decision-record/index.html  (landing page)", report
            )
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_fails_on_symlinked_changelog_page(self):
        tmp = tempfile.mkdtemp(prefix="s72-symlog-")
        try:
            copy_tool_indexes(tmp)
            page = os.path.join(
                tmp, "tools", "decision-record", "changelog", "index.html"
            )
            real = page + ".real"
            os.rename(page, real)
            os.symlink(real, page)
            code, report = s72.check_changelogs(tmp)
            self.assertEqual(code, 1, report)
            self.assertIn(
                "FAIL: symbolic link not allowed for a tool tree, landing page, or changelog page:",
                report,
            )
            self.assertIn(
                "  tools/decision-record/changelog/index.html  (changelog page)",
                report,
            )
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_fails_on_symlinked_changelog_directory(self):
        tmp = tempfile.mkdtemp(prefix="s72-symchangelog-")
        try:
            copy_tool_indexes(tmp)
            target = os.path.join(
                tmp, "tools", "decision-record", "changelog"
            )
            source = os.path.join(
                tmp, "tools", "pqc-tier-calculator", "changelog"
            )
            if not os.path.isdir(source):
                source = os.path.join(tmp, "tools", "decision-record")
            shutil.rmtree(target)
            os.symlink(source, target)
            code, report = s72.check_changelogs(tmp)
            self.assertEqual(code, 1, report)
            self.assertIn("tools/decision-record/changelog", report)
            self.assertIn("(changelog directory)", report)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


class TestToolScanFailures(unittest.TestCase):
    def test_fails_when_tools_directory_has_no_tool_roots(self):
        tmp = tempfile.mkdtemp(prefix="s72-empty-tools-")
        try:
            os.makedirs(os.path.join(tmp, "tools"))
            code, report = s72.check_changelogs(tmp)
            self.assertEqual(code, 1, report)
            self.assertIn("tools/ contains no tool roots", report)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_reports_dangling_tool_root_symlink(self):
        tmp = tempfile.mkdtemp(prefix="s72-dangling-root-")
        try:
            tools = os.path.join(tmp, "tools")
            os.makedirs(tools)
            os.symlink("missing-tool", os.path.join(tools, "dangling-tool"))
            code, report = s72.check_changelogs(tmp)
            self.assertEqual(code, 1, report)
            self.assertIn("tools/dangling-tool", report)
            self.assertIn("(tool root)", report)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_scans_symbolic_links_under_tools_node_modules(self):
        tmp = tempfile.mkdtemp(prefix="s72-node-modules-link-")
        try:
            copy_tool_indexes(tmp)
            modules = os.path.join(tmp, "tools", "node_modules")
            os.makedirs(modules)
            target = os.path.join(tmp, "tools", "decision-record")
            os.symlink(target, os.path.join(modules, "linked-tool"))
            code, report = s72.check_changelogs(tmp)
            self.assertEqual(code, 1, report)
            self.assertIn("tools/node_modules/linked-tool", report)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_fails_when_directory_scan_reports_an_error(self):
        tmp = tempfile.mkdtemp(prefix="s72-scan-error-")
        try:
            os.makedirs(os.path.join(tmp, "tools"))

            def failing_walk(_path, *, followlinks, onerror):
                onerror(PermissionError("fixture scan denied"))
                return iter(())

            with mock.patch.object(s72.os, "walk", side_effect=failing_walk):
                code, report = s72.check_changelogs(tmp)
            self.assertEqual(code, 1, report)
            self.assertIn("directory scan failed", report)
            self.assertIn("fixture scan denied", report)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_fails_when_changelog_cannot_be_read(self):
        tmp = tempfile.mkdtemp(prefix="s72-unreadable-")
        try:
            copy_tool_indexes(tmp)
            denied = os.path.join(
                tmp, "tools", "decision-record", "changelog", "index.html"
            )
            original_read = s72.read_text

            def deny_target(path):
                if path == denied:
                    raise PermissionError("fixture read denied")
                return original_read(path)

            with mock.patch.object(s72, "read_text", side_effect=deny_target):
                code, report = s72.check_changelogs(tmp)
            self.assertEqual(code, 1, report)
            self.assertIn("decision-record", report)
            self.assertIn("empty or missing changelog entry content", report)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def run_checker_cli(self, root: str, *args: str) -> subprocess.CompletedProcess:
        return subprocess.run(
            [
                sys.executable,
                os.path.join(HERE, "check_s72_tool_changelogs.py"),
                "--repo-root",
                root,
                *args,
            ],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=False,
        )

    def test_checker_command_fails_on_empty_tools(self):
        tmp = tempfile.mkdtemp(prefix="s72-cli-empty-")
        try:
            os.makedirs(os.path.join(tmp, "tools"))
            proc = self.run_checker_cli(tmp, "--changelogs-only")
            self.assertNotEqual(proc.returncode, 0, proc.stdout + proc.stderr)
            self.assertIn("tools/ contains no tool roots", proc.stdout)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_checker_command_reports_dangling_tool_root(self):
        tmp = tempfile.mkdtemp(prefix="s72-cli-dangling-")
        try:
            tools = os.path.join(tmp, "tools")
            os.makedirs(tools)
            os.symlink("missing-tool", os.path.join(tools, "dangling-tool"))
            proc = self.run_checker_cli(tmp, "--changelogs-only")
            self.assertNotEqual(proc.returncode, 0, proc.stdout + proc.stderr)
            self.assertIn("tools/dangling-tool", proc.stdout)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_checker_command_scans_node_modules_symlinks(self):
        tmp = tempfile.mkdtemp(prefix="s72-cli-node-modules-")
        try:
            copy_tool_indexes(tmp)
            modules = os.path.join(tmp, "tools", "node_modules")
            os.makedirs(modules)
            target = os.path.join(tmp, "tools", "decision-record")
            os.symlink(target, os.path.join(modules, "linked-tool"))
            proc = self.run_checker_cli(tmp, "--changelogs-only")
            self.assertNotEqual(proc.returncode, 0, proc.stdout + proc.stderr)
            self.assertIn("tools/node_modules/linked-tool", proc.stdout)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_checker_command_rejects_both_modes(self):
        proc = self.run_checker_cli(ROOT, "--changelogs-only", "--workflow-only")
        self.assertEqual(proc.returncode, 2, proc.stdout + proc.stderr)
        self.assertIn("not allowed with argument", proc.stderr)

class TestS70Bypasses(unittest.TestCase):
    def setUp(self):
        self.original = s72.read_text(
            os.path.join(ROOT, s72.VERIFY_WORKFLOW_REL)
        )

    def _assert_no_command(self, workflow: str) -> str:
        code, report = s72.check_s70_in_verify_job(workflow)
        self.assertEqual(code, 1, report)
        self.assertIn(
            "FAIL: no verify shard has a step command that runs %s." % s72.S70_CMD,
            report,
        )
        return report

    def test_echo_of_the_s70_path_fails(self):
        workflow = _replace_s70_run_line(self.original, "echo " + s72.S70_CMD)
        self._assert_no_command(workflow)

    def test_or_true_after_the_s70_command_fails(self):
        workflow = _replace_s70_run_line(self.original, s72.S70_CMD + " || true")
        self._assert_no_command(workflow)

    def test_commented_s70_command_fails(self):
        workflow = _replace_s70_run_line(self.original, "# " + s72.S70_CMD)
        self._assert_no_command(workflow)

    def test_s70_path_only_in_step_name_fails(self):
        workflow = _replace_s70_run_line(self.original, "python3 -c 'pass'")
        workflow = workflow.replace(
            "ROCA to OpenCRE crosswalk schema, validation, and determinism",
            s72.S70_CMD,
        )
        self._assert_no_command(workflow)

    def test_disabled_if_false_step_fails(self):
        workflow = _insert_after_s70_step_start(self.original, "        if: false")
        code, report = s72.check_s70_in_verify_job(workflow)
        self.assertEqual(code, 1, report)
        self.assertIn(
            "FAIL: verify shard step that runs %s is disabled or ignores failure."
            % s72.S70_CMD,
            report,
        )

    def test_continue_on_error_step_fails(self):
        workflow = _insert_after_s70_step_start(
            self.original, "        continue-on-error: true"
        )
        code, report = s72.check_s70_in_verify_job(workflow)
        self.assertEqual(code, 1, report)
        self.assertIn(
            "FAIL: verify shard step that runs %s is disabled or ignores failure."
            % s72.S70_CMD,
            report,
        )

    def test_aggregator_omitting_s70_shard_fails(self):
        workflow = self.original.replace(
            "needs: [verify-data, verify-exports, verify-browser-a, verify-browser-b]",
            "needs: [verify-exports, verify-browser-a, verify-browser-b]",
        )
        self.assertNotEqual(workflow, self.original)
        code, report = s72.check_s70_in_verify_job(workflow)
        self.assertEqual(code, 1, report)
        self.assertIn(
            "FAIL: verify aggregator does not list the S70 shard (verify-data) in needs.",
            report,
        )


class TestWorkflowYamlGuards(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.original = s72.read_text(os.path.join(ROOT, s72.VERIFY_WORKFLOW_REL))

    def assert_workflow_fails(self, workflow: str):
        code, report = s72.check_verify_workflow(workflow)
        self.assertEqual(code, 1, report)
        self.assertIn("FAIL:", report)

    def test_live_workflow_parses_and_runs_s70_and_s72(self):
        code, report = s72.check_verify_workflow(self.original)
        self.assertEqual(code, 0, report)
        self.assertIn("runs " + s72.S70_CMD, report)
        self.assertIn("both active S72 commands", report)

    def test_invalid_yaml_fails_closed(self):
        self.assert_workflow_fails(self.original + "\njobs: [\n")

    def test_removed_pull_request_trigger_fails(self):
        changed = self.original.replace("  pull_request:\n", "", 1)
        self.assertNotEqual(changed, self.original)
        self.assert_workflow_fails(changed)

    def test_quoted_if_key_disables_s72_step(self):
        changed = self.original.replace(
            "      - name: Tool changelog pages (S72)\n",
            "      - name: Tool changelog pages (S72)\n        'if': false\n",
            1,
        )
        self.assertNotEqual(changed, self.original)
        self.assert_workflow_fails(changed)

    def test_s72_command_in_false_shell_condition_fails(self):
        changed = self.original.replace(
            "          python3 build/check_s72_tool_changelogs.py --repo-root .\n",
            "          if false; then\n"
            "            python3 build/check_s72_tool_changelogs.py --repo-root .\n"
            "          fi\n",
            1,
        )
        self.assertNotEqual(changed, self.original)
        self.assert_workflow_fails(changed)

    def test_s72_command_in_here_document_fails(self):
        changed = self.original.replace(
            "          python3 build/check_s72_tool_changelogs.py --repo-root .\n",
            "          cat <<'S72'\n"
            "          python3 build/check_s72_tool_changelogs.py --repo-root .\n"
            "          S72\n",
            1,
        )
        self.assertNotEqual(changed, self.original)
        self.assert_workflow_fails(changed)

    def test_command_after_exit_zero_fails(self):
        changed = self.original.replace(
            "        run: |\n          python3 build/check_s72_tool_changelogs.py --repo-root .\n",
            "        run: |\n"
            "          exit 0\n"
            "          python3 build/check_s72_tool_changelogs.py --repo-root .\n",
            1,
        )
        self.assertNotEqual(changed, self.original)
        self.assert_workflow_fails(changed)

    def test_s72_commands_commented_out_fail(self):
        changed = self.original.replace(
            "          python3 build/check_s72_tool_changelogs.py --repo-root .\n",
            "          # python3 build/check_s72_tool_changelogs.py --repo-root .\n",
            1,
        )
        changed = changed.replace(
            "          python3 build/test_s72_tool_changelogs.py\n",
            "          # python3 build/test_s72_tool_changelogs.py\n",
            1,
        )
        self.assert_workflow_fails(changed)

    def test_s72_step_removal_fails(self):
        changed = self.original.replace(
            "      - name: Tool changelog pages (S72)\n",
            "      - name: Removed tool changelog checks\n",
            1,
        )
        self.assertNotEqual(changed, self.original)
        self.assert_workflow_fails(changed)

    def test_s70_command_in_false_shell_condition_fails(self):
        changed = self.original.replace(
            "          python3 build/test_s70_opencre_research_page.py\n",
            "          if false; then\n"
            "            python3 build/test_s70_opencre_research_page.py\n"
            "          fi\n",
            1,
        )
        self.assertNotEqual(changed, self.original)
        self.assert_workflow_fails(changed)

    def test_s70_command_after_exit_zero_fails(self):
        marker = "          python3 build/test_s70_opencre_research_page.py\n"
        changed = self.original.replace(
            marker,
            "          exit 0\n"
            "          python3 build/test_s70_opencre_research_page.py\n",
            1,
        )
        self.assertNotEqual(changed, self.original)
        self.assert_workflow_fails(changed)

    def test_s70_moved_out_of_verify_shards_fails(self):
        changed = self.original.replace(
            "          python3 build/test_s70_opencre_research_page.py\n", "", 1
        )
        job_start = changed.index("  threat-model:\n")
        step_start = changed.index("    steps:\n", job_start) + len("    steps:\n")
        changed = (
            changed[:step_start]
            + "      - name: Misplaced S70 check\n"
            + "        run: python3 build/test_s70_opencre_research_page.py\n"
            + changed[step_start:]
        )
        self.assertNotEqual(changed, self.original)
        self.assert_workflow_fails(changed)

    def test_changelog_and_workflow_modes_are_mutually_exclusive(self):
        with self.assertRaises(SystemExit) as raised:
            s72.main(["--changelogs-only", "--workflow-only"])
        self.assertEqual(raised.exception.code, 2)


class TestNoreferrer(unittest.TestCase):
    def test_components_footer_has_noopener_noreferrer(self):
        source = s72.read_text(os.path.join(ROOT, s72.COMPONENTS_REL))
        code, report = s72.check_components_blank_links(source)
        self.assertEqual(code, 0, report)
        self.assertIn('target="_blank" rel="noopener noreferrer"', source)

    def test_fails_if_target_blank_lacks_noopener_or_noreferrer(self):
        cases = (
            '<a href="https://example.com" target="_blank">x</a>',
            '<a href="https://example.com" target="_blank" rel="noopener">x</a>',
            '<a href="https://example.com" target="_blank" rel="noreferrer">x</a>',
            "' target=\"_blank\" rel=\"noopener\"'",
        )
        for html in cases:
            with self.subTest(html=html):
                missing = s72.blank_links_missing_noopener_noreferrer(html)
                self.assertTrue(missing, html)

    def test_passes_when_both_tokens_are_present(self):
        html = '<a href="https://example.com" target="_blank" rel="noopener noreferrer">x</a>'
        self.assertEqual(s72.blank_links_missing_noopener_noreferrer(html), [])
        js = "' target=\"_blank\" rel=\"noopener noreferrer\"'"
        self.assertEqual(s72.blank_links_missing_noopener_noreferrer(js), [])


if __name__ == "__main__":
    unittest.main()
