#!/usr/bin/env python3
"""Insert the S84 early URL conversion script on every served HTML page.

The script tag is a classic blocking load near the start of <head>, before
stylesheets. Asset version pins such as ?v= on script and style URLs are kept.
"""
from __future__ import annotations

import hashlib
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SCRIPT_REL = os.path.join("shared", "url-state.js")
CSP_OLD = "script-src 'self' https://gc.zgo.at"
CSP_NEW = "script-src 'self'"
STRIP_RE = re.compile(
    r"[ \t]*<script src=\"/shared/strip-query-q\.js(?:\?v=[^\"]*)?\"></script>\s*"
)
STRIP_URL_STATE_RE = re.compile(
    r"[ \t]*<script src=\"/shared/url-state\.js(?:\?v=[^\"]*)?\"></script>[ \t]*\n?"
)


def posix(rel: str) -> str:
    return rel.replace(os.sep, "/")


def git_tracked(root: str) -> list[str]:
    result = subprocess.run(
        ["git", "-C", root, "ls-files", "-z"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
    )
    if result.returncode != 0:
        raise SystemExit("git ls-files failed")
    return [n.replace("\\", "/") for n in result.stdout.decode("utf-8").split("\0") if n]


def file_pin(path: str) -> str:
    data = open(path, "rb").read()
    return hashlib.sha256(data).hexdigest()[:12]


def script_tag(pin: str) -> str:
    return '<script src="/shared/url-state.js?v=' + pin + '"></script>'


def has_script(html: str) -> bool:
    return 'src="/shared/url-state.js' in html


def insert_script(html: str, tag: str) -> str:
    html = STRIP_RE.sub("", html)
    html = STRIP_URL_STATE_RE.sub("", html)
    head = re.search(r"<head\b[^>]*>", html, re.I)
    if not head:
        return html
    rest = html[head.end() :]
    csp = re.search(
        r"<meta[^>]+http-equiv=[\"']Content-Security-Policy[\"'][^>]*>\n?",
        rest,
        re.I,
    )
    if csp:
        at = head.end() + csp.end()
        html = html[:at] + "    " + tag + "\n" + html[at:]
    else:
        charset = re.search(
            r"<meta[^>]+charset=[^>]*>\n?",
            rest,
            re.I,
        )
        if charset:
            at = head.end() + charset.end()
            html = html[:at] + "    " + tag + "\n" + html[at:]
        else:
            html = html[: head.end()] + "\n    " + tag + "\n" + html[head.end() :]
    html = re.sub(
        r'(<script src="/shared/url-state\.js(?:\?v=[^"]*)?"></script>\n)(?:[ \t]*\n)*[ \t]*(\S)',
        r"\1    \2",
        html,
        count=1,
    )
    return html


def update_csp(html: str) -> str:
    return html.replace(CSP_OLD, CSP_NEW)


def should_touch(rel: str) -> bool:
    if not rel.endswith(".html") and not rel.endswith(".htm"):
        return False
    if rel.startswith(".github/"):
        return False
    if "/node_modules/" in rel or rel.startswith("node_modules/"):
        return False
    if "/tests/" in rel:
        return False
    if "/fixtures/" in rel or rel.startswith("fixtures/"):
        return False
    return True


def transform(html: str, pin: str) -> str:
    html = update_csp(html)
    html = insert_script(html, script_tag(pin))
    return html


def main(argv: list[str] | None = None) -> int:
    check = "--check" in (argv or sys.argv[1:])
    pin = file_pin(os.path.join(ROOT, SCRIPT_REL))
    tracked = git_tracked(ROOT)
    changed = 0
    missing = 0
    for rel in tracked:
        if not should_touch(rel):
            continue
        path = os.path.join(ROOT, *rel.split("/"))
        try:
            original = open(path, encoding="utf-8").read()
        except OSError as exc:
            print("FAIL read " + rel + ": " + str(exc), file=sys.stderr)
            return 2
        if "<head" not in original.lower():
            continue
        updated = transform(original, pin)
        if 'src="/shared/url-state.js' not in updated:
            missing += 1
            print("FAIL missing url-state script after inject: " + rel)
            continue
        if updated != original:
            changed += 1
            if not check:
                open(path, "w", encoding="utf-8", newline="\n").write(updated)
    if missing:
        return 1
    if check:
        if changed:
            print("FAIL " + str(changed) + " HTML page(s) need url-state inject")
            return 1
        print("OK url-state script present on served HTML")
        return 0
    print("updated " + str(changed) + " HTML page(s); pin=" + pin)
    return 0


if __name__ == "__main__":
    sys.exit(main())
