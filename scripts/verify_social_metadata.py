#!/usr/bin/env python3
"""Verify favicon links and Open Graph / Twitter tags on all sitemap HTML pages."""

from __future__ import annotations

import http.server
import os
import re
import socket
import subprocess
import sys
import threading
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://aisharedresponsibility.com"
NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"

REQUIRED_LINKS = (
    ('rel="icon" href="/favicon.ico" sizes="any"', "/favicon.ico"),
    ('rel="icon" href="/favicon.svg" type="image/svg+xml"', "/favicon.svg"),
    ('rel="apple-touch-icon" href="/apple-touch-icon.png"', "/apple-touch-icon.png"),
)

REQUIRED_META = (
    'property="og:title"',
    'property="og:description"',
    'property="og:url"',
    'property="og:image"',
    'property="og:type"',
    'name="twitter:card" content="summary_large_image"',
)

OG_IMAGE = f"{SITE}/assets/og-card.png"
STATIC_ASSETS = (
    "/favicon.ico",
    "/favicon.svg",
    "/apple-touch-icon.png",
    "/assets/og-card.png",
)


def sitemap_html_paths() -> list[tuple[str, str]]:
    locs = [
        u.find(f"{NS}loc").text
        for u in ET.parse(os.path.join(ROOT, "sitemap.xml")).getroot().findall(f"{NS}url")
    ]
    out: list[tuple[str, str]] = []
    for loc in locs:
        path = loc.replace(SITE, "") or "/"
        if re.search(r"\.(json|txt|csv|xml)$", path, re.I):
            continue
        if path == "/":
            rel = "index.html"
        elif path.endswith("/"):
            rel = path[1:] + "index.html"
        else:
            rel = path[1:]
        full = os.path.join(ROOT, rel)
        if os.path.isfile(full):
            url = loc if loc.endswith("/") else loc + "/"
            out.append((url, rel))
    return sorted(out, key=lambda x: x[1])


def verify_pages() -> list[str]:
    errors: list[str] = []
    for url, rel in sitemap_html_paths():
        src = open(os.path.join(ROOT, rel), encoding="utf-8").read()
        for needle, _ in REQUIRED_LINKS:
            if needle not in src:
                errors.append(f"{rel}: missing link ({needle})")
        for needle in REQUIRED_META:
            if needle not in src:
                errors.append(f"{rel}: missing meta ({needle})")
        m = re.search(r'property="og:image"\s+content="([^"]+)"', src)
        if not m or m.group(1) != OG_IMAGE:
            errors.append(f"{rel}: og:image must be {OG_IMAGE}")
        m = re.search(r'property="og:url"\s+content="([^"]+)"', src)
        if not m or m.group(1) != url:
            errors.append(f"{rel}: og:url expected {url}, got {m.group(1) if m else None}")
    return errors


def pick_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def verify_static_assets() -> list[str]:
    errors: list[str] = []
    port = pick_port()
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", port), http.server.SimpleHTTPRequestHandler)
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    try:
        for path in STATIC_ASSETS:
            req = urllib.request.Request(f"http://127.0.0.1:{port}{path}", method="HEAD")
            try:
                with urllib.request.urlopen(req, timeout=5) as resp:
                    if resp.status != 200:
                        errors.append(f"{path}: HTTP {resp.status}")
            except urllib.error.HTTPError as exc:
                errors.append(f"{path}: HTTP {exc.code}")
            except OSError as exc:
                errors.append(f"{path}: {exc}")
    finally:
        httpd.shutdown()
    return errors


def main() -> None:
    page_errors = verify_pages()
    asset_errors = verify_static_assets()
    n = len(sitemap_html_paths())
    print(f"Checked {n} sitemap HTML pages.")
    if page_errors:
        print("PAGE FAILURES:")
        for e in page_errors:
            print("  " + e)
    else:
        print("All pages contain required icon links and social meta tags.")
    if asset_errors:
        print("ASSET FAILURES:")
        for e in asset_errors:
            print("  " + e)
    else:
        print("Static assets return HTTP 200 when served locally.")
    if page_errors or asset_errors:
        sys.exit(1)


if __name__ == "__main__":
    main()