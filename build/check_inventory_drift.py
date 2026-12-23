#!/usr/bin/env python3
"""Two-regeneration byte identity and working-tree cleanliness (X-16).

Runs the inventory generator and the two provenance generators twice.
The four provenance artifacts must be byte-identical across the two runs,
and `git status --porcelain --untracked-files=all` must be empty.
"""
from __future__ import annotations

import argparse
import hashlib
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_REPO = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import inventory_inputs  # noqa: E402

GENERATORS = (
    "generate_whitepaper_inventory.py",
    "build_research_index.py",
    "build_research_provenance_registry.py",
)


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def run_generators(repo):
    commands = (
        [sys.executable, os.path.join(HERE, "generate_whitepaper_inventory.py"), "--root", repo],
        [sys.executable, os.path.join(HERE, "build_research_index.py"), "--repo-root", repo],
        [sys.executable, os.path.join(HERE, "build_research_provenance_registry.py"), "--repo-root", repo],
    )
    for command in commands:
        result = subprocess.run(
            command,
            cwd=repo,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        if result.returncode != 0:
            sys.stderr.write(result.stdout.decode("utf-8", "replace"))
            sys.stderr.write(result.stderr.decode("utf-8", "replace"))
            print(f"N23B_INPUTS: {command[1]} failed with exit {result.returncode}")
            return result.returncode
    return 0


def artifact_digests(repo):
    out = {}
    for rel in inventory_inputs.PROVENANCE_OUTPUT_PATHS:
        path = os.path.join(repo, *rel.split("/"))
        if not os.path.isfile(path):
            print(f"N23B_INPUTS: missing generated file {rel}")
            return None
        out[rel] = sha256_file(path)
    return out


def porcelain(repo):
    result = subprocess.run(
        ["git", "-C", repo, "status", "--porcelain", "--untracked-files=all"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    if result.returncode != 0:
        print("N23B_INPUTS: git status failed")
        print(result.stderr)
        return None
    return result.stdout


def main(argv=None):
    p = argparse.ArgumentParser(description="Regenerate twice and require a clean tree.")
    p.add_argument("--repo-root", default=DEFAULT_REPO)
    args = p.parse_args(argv)
    repo = os.path.abspath(args.repo_root)

    code = run_generators(repo)
    if code:
        return code
    first = artifact_digests(repo)
    if first is None:
        return 1
    code = run_generators(repo)
    if code:
        return code
    second = artifact_digests(repo)
    if second is None:
        return 1
    if first != second:
        print("N23B_INPUTS: second regeneration was not byte identical")
        for rel in inventory_inputs.PROVENANCE_OUTPUT_PATHS:
            if first.get(rel) != second.get(rel):
                print(f"  {rel}: {first.get(rel)} -> {second.get(rel)}")
        return 1
    status = porcelain(repo)
    if status is None:
        return 1
    if status.strip():
        print("N23B_INPUTS: git status --porcelain --untracked-files=all is not empty")
        print(status)
        return 1
    print("X-16: second regeneration is byte identical and the working tree is clean")
    for rel, digest in first.items():
        print(f"  {rel} sha256:{digest}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
