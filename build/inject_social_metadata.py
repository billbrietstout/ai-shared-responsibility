#!/usr/bin/env python3
"""
inject_social_metadata.py

Insert favicon links and Open Graph / Twitter Card metadata into every HTML page
listed in sitemap.xml (non–machine-readable URLs only).

The block is wrapped in <!-- social:meta --> markers and is idempotent.

Usage:
    python3 build/inject_social_metadata.py            # apply
    python3 build/inject_social_metadata.py --check    # report only, no write
"""

from __future__ import annotations

import html
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://aisharedresponsibility.com"
OG_IMAGE = f"{SITE}/assets/og-card.png"
NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"

BLOCK_RE = re.compile(
    r"\n[ \t]*<!-- social:meta -->.*?<!-- /social:meta -->\n?",
    re.DOTALL,
)

ICON_LINKS = (
    '    <link rel="icon" href="/favicon.ico" sizes="any" />\n'
    '    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />\n'
    '    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />\n'
)

# Active attack-class count is filled from data/attack-inventory.json so the
# meta description, Open Graph description, and Twitter description stay on
# the same number as the inventory. Visible spans marked data-attack-count
# on that page are filled in the same pass.
ATTACK_PAGE = "framework/attack-inventory/index.html"
ATTACK_COUNT_SENTENCE = re.compile(
    r"(\d+)( published attack classes against AI models, LLM applications, agents, and the business processes agents run\.)"
)
ATTACK_COUNT_SPAN = re.compile(r"(data-attack-count>)(\d+)(</)")

# og:description fallback when a page has no meta description (first intro sentence).
OG_DESC_FALLBACK: dict[str, str] = {
    "tools/layer-matrix/index.html": (
        "Who is accountable for each slice of the AI stack, across the five CoSAI SRF "
        "layers, the MLOps lifecycle, and four operating models."
    ),
    "tools/srf-stress/index.html": (
        "Select a real-world AI incident scenario, build a five-layer accountability prompt, "
        "and paste it into your own chat or model."
    ),
}


def sitemap_pages() -> list[tuple[str, str]]:
    """Return (canonical_url, repo-relative html path) for each sitemap HTML page."""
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
        if os.path.isfile(os.path.join(ROOT, rel)):
            out.append((loc if loc.endswith("/") else loc + "/", rel))
    return sorted(out, key=lambda x: x[1])


def extract_title(src: str) -> str:
    m = re.search(r"<title[^>]*>([^<]*)</title>", src, re.I | re.S)
    return html.unescape(m.group(1).strip()) if m else ""


def extract_meta_description(src: str) -> str | None:
    m = re.search(
        r'<meta\b[^>]*\bname=["\']description["\'][^>]*\bcontent=["\']([^"\']*)["\']',
        src,
        re.I | re.S,
    )
    if not m:
        m = re.search(
            r'<meta\b[^>]*\bcontent=["\']([^"\']*)["\'][^>]*\bname=["\']description["\']',
            src,
            re.I | re.S,
        )
    if m:
        return html.unescape(m.group(1).strip())
    return None


def strip_tags(fragment: str) -> str:
    text = re.sub(r"<[^>]+>", " ", fragment)
    text = re.sub(r"\s+", " ", text)
    return html.unescape(text.strip())


def extract_first_intro(src: str) -> str:
    for pattern in (
        r'<p[^>]*class="[^"]*page-hero__lede[^"]*"[^>]*>(.*?)</p>',
        r'<div[^>]*class="[^"]*hero[^"]*"[^>]*>.*?<p[^>]*>(.*?)</p>',
        r'<p[^>]*class="[^"]*hero__lede[^"]*"[^>]*>(.*?)</p>',
        r'<main[^>]*>.*?<p[^>]*>(.*?)</p>',
    ):
        m = re.search(pattern, src, re.I | re.S)
        if m:
            sent = strip_tags(m.group(1))
            if sent:
                parts = re.split(r"(?<=[.!?])\s+", sent, maxsplit=1)
                return parts[0]
    return ""


def og_description(rel_path: str, src: str) -> str:
    # Copy the page <meta name="description"> so regenerating social tags
    # keeps copy such as the Threat Model "Every owner is an example." line.
    desc = extract_meta_description(src)
    if desc:
        return desc
    if rel_path in OG_DESC_FALLBACK:
        return OG_DESC_FALLBACK[rel_path]
    intro = extract_first_intro(src)
    if intro:
        return intro
    raise ValueError(f"{rel_path}: no meta description and no intro fallback")


def active_attack_count() -> int:
    path = os.path.join(ROOT, "data", "attack-inventory.json")
    with open(path, encoding="utf-8") as fh:
        doc = json.load(fh)
    return sum(1 for entry in doc.get("entries") or [] if entry.get("status") == "active")


def apply_attack_count(src: str, count: int) -> str:
    """Write the live class count into the description sentence and marked spans."""
    src, hits = ATTACK_COUNT_SENTENCE.subn(rf"{count}\2", src, count=1)
    if hits != 1:
        raise SystemExit(
            f"{ATTACK_PAGE}: meta description is missing the attack-class count sentence"
        )
    return ATTACK_COUNT_SPAN.sub(lambda m: f"{m.group(1)}{count}{m.group(3)}", src)


def build_block(title: str, description: str, url: str, twitter_description: str | None = None) -> str:
    esc = lambda s: html.escape(s, quote=True)
    lines = [
        "    <!-- social:meta -->",
        ICON_LINKS.rstrip("\n"),
        f'    <meta property="og:title" content="{esc(title)}" />',
        f'    <meta property="og:description" content="{esc(description)}" />',
        f'    <meta property="og:url" content="{esc(url)}" />',
        f'    <meta property="og:image" content="{esc(OG_IMAGE)}" />',
        '    <meta property="og:type" content="website" />',
        '    <meta name="twitter:card" content="summary_large_image" />',
    ]
    if twitter_description:
        lines.append(
            f'    <meta name="twitter:description" content="{esc(twitter_description)}" />'
        )
    lines.extend(["    <!-- /social:meta -->", ""])
    return "\n".join(lines)


def insert_block(src: str, block: str) -> str:
    if "<!-- social:meta -->" in src:
        return BLOCK_RE.sub("\n" + block, src, count=1)
    if "<!-- llm:meta -->" in src:
        return src.replace("    <!-- llm:meta -->", block + "    <!-- llm:meta -->", 1)
    return re.sub(r"\n([ \t]*)</head>", "\n" + block + r"\1</head>", src, count=1, flags=re.I)


def main() -> None:
    check = "--check" in sys.argv
    changed = 0
    fallbacks_used: list[str] = []

    for url, rel in sitemap_pages():
        path = os.path.join(ROOT, rel)
        original = open(path, encoding="utf-8").read()
        src = original
        title = extract_title(src)
        if not title:
            print(f"WARN  {rel}: missing <title>")
            continue
        twitter_description = None
        if rel == ATTACK_PAGE:
            src = apply_attack_count(src, active_attack_count())
        if rel in OG_DESC_FALLBACK or not extract_meta_description(src):
            fallbacks_used.append(url)
        description = og_description(rel, src)
        if rel == ATTACK_PAGE:
            twitter_description = description
        block = build_block(title, description, url, twitter_description)
        new = insert_block(src, block)
        if new != original:
            changed += 1
            if not check:
                open(path, "w", encoding="utf-8").write(new)

    print(f"\n{'Would update' if check else 'Updated'} {changed} pages.")
    if fallbacks_used:
        print("og:description fallbacks (no meta description):")
        for u in fallbacks_used:
            print(f"  {u}")


if __name__ == "__main__":
    main()