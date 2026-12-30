#!/usr/bin/env python3
"""Render NIST SP 2400-101 IPD as a site page.

Reads nist-ai-rmf/NIST.SP.2400-101.ipd.md and writes
nist/sp-2400-101/index.html. The Markdown source is not modified.

Converter: Python-Markdown 3.11.4 with the tables, attr_list, and toc
extensions. The repository's other generators are Python, and CI does not
install pandoc, so the page is built with the same toolchain. Pin the
package in the verify workflow (there is no requirements file). Heading
anchors come from the toc extension. Repeated heading text gets a
deterministic ``_1``, ``_2``, ... suffix from that extension's ``unique()``.

Document figures are extracted from the Markdown data URIs and written as
lossless WebP under nist/sp-2400-101/img/ (figure-1.webp, figure-2.webp, ...).
Pillow 13.0.0 encodes them with fixed settings: lossless, quality 100,
method 6, and exact. Those settings, and the Pillow pin in the verify
workflow, keep the WebP bytes stable. ``--check`` compares the HTML and each
image file.

The same source bytes always produce the same HTML bytes and the same image
bytes. No clock and no random ids.

Usage:
    python3 build/render_nist_sp2400_101.py
    python3 build/render_nist_sp2400_101.py --check
"""

from __future__ import annotations

import base64
import html
import io
import os
import re
import struct
import sys

import inject_url_state
from s87_external_link_utils import add_external_link_rel

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE = os.path.join(ROOT, "nist-ai-rmf", "NIST.SP.2400-101.ipd.md")
OUTPUT = os.path.join(ROOT, "nist", "sp-2400-101", "index.html")
REQUIRED_MARKDOWN = "3.11.4"
REQUIRED_PILLOW = "13.0.0"
IMAGE_SUBDIR = "img"
SITE = "https://aisharedresponsibility.com"
PAGE_PATH = "/nist/sp-2400-101/"
CANONICAL = SITE + PAGE_PATH
TITLE = "NIST SP 2400-101 IPD | AI Shared Responsibility"
DESCRIPTION = (
    "Initial public draft of NIST Special Publication 2400-101, "
    "the Super Intelligence Risk Management Framework."
)

try:
    import markdown
    from markdown.extensions.toc import slugify
except ImportError:
    sys.stderr.write(
        "Python-Markdown %s is required.\n"
        "pip install Markdown==%s\n" % (REQUIRED_MARKDOWN, REQUIRED_MARKDOWN)
    )
    sys.exit(1)

try:
    from PIL import Image
except ImportError:
    sys.stderr.write(
        "Pillow %s is required.\n"
        "pip install Pillow==%s\n" % (REQUIRED_PILLOW, REQUIRED_PILLOW)
    )
    sys.exit(1)


PAGE = """\
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{title}</title>
    <meta name="description" content="{description}" />
    <meta name="color-scheme" content="light dark" />
    <link rel="canonical" href="{canonical}" />
    <link rel="stylesheet" href="/shared/styles.css" />
    <link rel="preload" href="/assets/fonts/PublicSans-Regular.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="/assets/fonts/SourceSerif4-Regular.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="/assets/fonts/SourceSerif4-Semibold.woff2" as="font" type="font/woff2" crossorigin />
    <style>
      .sp2400-page .bc {{
        font-size: var(--text-xs);
        color: var(--slate-600);
        margin: 0 0 var(--sp-4);
      }}
      .sp2400-page .bc a {{
        color: var(--slate-600);
        text-decoration: none;
        border-bottom: 1px solid var(--slate-200);
      }}
      .sp2400-page .bc a:hover {{
        color: var(--cosai-blue);
        border-bottom-color: var(--cosai-blue-soft);
      }}
      .sp2400-page .bc__sep {{
        margin: 0 var(--sp-2);
      }}
      .sp2400-page .page-hero__title {{
        font-family: var(--font-display);
      }}
      .sp2400 {{
        max-width: 40rem;
        margin-inline: auto;
        min-width: 0;
      }}
      .sp2400-source {{
        font-size: var(--text-sm);
        color: var(--slate-600);
        line-height: var(--leading-normal);
        margin: 0 0 var(--sp-8);
        overflow-wrap: anywhere;
      }}
      .sp2400-toc {{
        margin: 0 0 var(--sp-10);
        padding: var(--sp-4) var(--sp-5);
        background: var(--slate-50);
        border: 1px solid var(--slate-200);
        border-radius: var(--radius);
      }}
      .sp2400-toc__title {{
        font-family: var(--font-serif);
        font-size: var(--text-lg);
        font-weight: 600;
        color: var(--slate-800);
        margin: 0 0 var(--sp-3);
      }}
      .sp2400-toc ol {{
        margin: 0;
        padding-left: 1.25rem;
      }}
      .sp2400-toc li {{
        margin: 0 0 var(--sp-2);
        font-size: var(--text-sm);
        line-height: var(--leading-normal);
      }}
      .sp2400-toc li:last-child {{
        margin-bottom: 0;
      }}
      .sp2400-doc {{
        font-family: var(--font-serif);
        font-size: var(--text-base);
        line-height: var(--leading-normal);
        color: var(--ink);
        overflow-wrap: break-word;
        min-width: 0;
      }}
      .sp2400-doc h2 {{
        font-family: var(--font-serif);
        font-weight: 600;
        font-size: var(--text-xl);
        line-height: var(--leading-snug);
        color: var(--ink);
        margin: var(--sp-10) 0 var(--sp-4);
        padding-bottom: var(--sp-2);
        border-bottom: 1px solid var(--slate-200);
        scroll-margin-top: 120px;
      }}
      .sp2400-doc h2:first-child {{
        margin-top: 0;
      }}
      .sp2400-doc p {{
        margin: 0 0 var(--sp-4);
      }}
      .sp2400-doc ul,
      .sp2400-doc ol {{
        margin: 0 0 var(--sp-4);
        padding-left: 1.25rem;
      }}
      .sp2400-doc li {{
        margin: 0 0 var(--sp-2);
      }}
      .sp2400-doc li > ul,
      .sp2400-doc li > ol {{
        margin-top: var(--sp-2);
        margin-bottom: 0;
      }}
      .sp2400-doc img {{
        max-width: 100%;
        height: auto;
        margin: var(--sp-4) 0;
      }}
      .sp2400-table {{
        overflow-x: auto;
        max-width: 100%;
        margin: 0 0 var(--sp-6);
        -webkit-overflow-scrolling: touch;
      }}
      .sp2400-table table {{
        border-collapse: collapse;
        width: 100%;
        min-width: 36rem;
        font-family: var(--font-sans);
        font-size: var(--text-sm);
        line-height: var(--leading-normal);
      }}
      .sp2400-table th,
      .sp2400-table td {{
        border: 1px solid var(--slate-200);
        padding: var(--sp-2) var(--sp-3);
        text-align: left;
        vertical-align: top;
        overflow-wrap: break-word;
      }}
      .sp2400-table th {{
        background: var(--slate-50);
        font-weight: 600;
        color: var(--slate-800);
      }}
    </style>
    <!-- social:meta -->
    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <meta property="og:title" content="{title}" />
    <meta property="og:description" content="{description}" />
    <meta property="og:url" content="{canonical}" />
    <meta property="og:image" content="{site}/assets/og-card.png" />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    <!-- /social:meta -->
    <!-- llm:meta -->
    <meta name="llm:type" content="page" />
    <meta name="llm:canonical-id" content="srf.page.nist-sp-2400-101" />
    <meta name="llm:concepts" content="srf.framework.cosai-srf" />
    <!-- /llm:meta -->
  </head>
  <body class="sp2400-page">
    <a class="skip-link" href="#main">Skip to content</a>
    <script type="module" src="/shared/components.js"></script>
    <site-nav current=""></site-nav>

    <header class="page-hero" data-llm="summary">
      <div class="page-hero__inner">
        <nav class="bc" aria-label="Breadcrumb">
          <a href="/">Home</a><span class="bc__sep" aria-hidden="true">›</span><a href="/nist/links/">NIST links</a><span class="bc__sep" aria-hidden="true">›</span><span aria-current="page">NIST SP 2400-101 IPD</span>
        </nav>
        <span class="page-hero__eyebrow">Reference</span>
        <h1 class="page-hero__title">NIST SP 2400-101 IPD</h1>
      </div>
    </header>

    <main id="main" class="page-body">
      <div class="sp2400">
        <p class="sp2400-source">Source: <a href="https://doi.org/10.6028/NIST.SP.2400-101.ipd" rel="noopener noreferrer">https://doi.org/10.6028/NIST.SP.2400-101.ipd</a> and <a href="/nist-ai-rmf/NIST.SP.2400-101.ipd.md">NIST.SP.2400-101.ipd.md</a>.</p>
        <nav class="sp2400-toc" aria-labelledby="on-this-page">
          <h2 class="sp2400-toc__title" id="on-this-page">Contents</h2>
{toc}
        </nav>
        <article class="sp2400-doc" id="document">
{document}
        </article>
      </div>
    </main>

    <site-footer></site-footer>
  </body>
</html>
"""

IMG_RE = re.compile(
    r'<img alt="([^"]*)" src="(data:image/png;base64,[A-Za-z0-9+/=]+)" />'
)
TABLE_RE = re.compile(r"<table\b[^>]*>.*?</table>", re.DOTALL)
SEPARATOR_CHARS = set("|-: ")


def require_markdown_version() -> None:
    found = getattr(markdown, "__version__", "")
    if found != REQUIRED_MARKDOWN:
        sys.stderr.write(
            "Python-Markdown %s is required, found %s.\n"
            "pip install Markdown==%s\n"
            % (REQUIRED_MARKDOWN, found or "unknown", REQUIRED_MARKDOWN)
        )
        sys.exit(1)


def require_pillow_version() -> None:
    found = getattr(Image, "__version__", "")
    if found != REQUIRED_PILLOW:
        sys.stderr.write(
            "Pillow %s is required, found %s.\n"
            "pip install Pillow==%s\n"
            % (REQUIRED_PILLOW, found or "unknown", REQUIRED_PILLOW)
        )
        sys.exit(1)


def read_source() -> str:
    with open(SOURCE, encoding="utf-8", newline="\n") as fh:
        return fh.read()


def png_size(png: bytes) -> tuple[int, int]:
    """Read width and height from a PNG IHDR."""
    if png[:8] != b"\x89PNG\r\n\x1a\n" or png[12:16] != b"IHDR":
        raise ValueError("image is not a PNG")
    return struct.unpack(">II", png[16:24])


def png_to_webp(png: bytes) -> tuple[bytes, int, int]:
    """Encode one PNG as lossless WebP. Settings are fixed for stable bytes."""
    width, height = png_size(png)
    with Image.open(io.BytesIO(png)) as im:
        im.load()
        if im.size != (width, height):
            raise ValueError("PNG size does not match the IHDR")
        out = io.BytesIO()
        im.save(
            out,
            format="WEBP",
            lossless=True,
            quality=100,
            method=6,
            exact=True,
            icc_profile=im.info.get("icc_profile") or "",
            exif=b"",
            xmp="",
        )
        return out.getvalue(), width, height


def extract_images(fragment: str) -> tuple[str, list[tuple[str, bytes]]]:
    """Replace inlined PNGs with relative lossless WebP paths.

    The first figure is eager. The rest use loading="lazy". Alt text, width,
    and height stay on the img element. Paths are img/figure-N.webp in
    document order.
    """
    images: list[tuple[str, bytes]] = []
    number = 0

    def repl(match: re.Match[str]) -> str:
        nonlocal number
        number += 1
        alt = match.group(1)
        png = base64.b64decode(match.group(2).split(",", 1)[1])
        webp, width, height = png_to_webp(png)
        rel = "%s/figure-%d.webp" % (IMAGE_SUBDIR, number)
        images.append((rel, webp))
        lazy = "" if number == 1 else ' loading="lazy"'
        return (
            '<img alt="%s" src="%s" width="%d" height="%d"%s />'
            % (alt, rel, width, height, lazy)
        )

    return IMG_RE.sub(repl, fragment), images


def wrap_tables(fragment: str) -> str:
    """Wrap each table. The scroll region is focusable and named in order."""
    number = 0

    def repl(match: re.Match[str]) -> str:
        nonlocal number
        number += 1
        return (
            '<div class="sp2400-table" tabindex="0" role="region" '
            'aria-label="Table %d">\n%s\n</div>' % (number, match.group(0))
        )

    return TABLE_RE.sub(repl, fragment)


def flatten_toc(tokens: list) -> list:
    out = []
    for token in tokens:
        out.append(token)
        out.extend(flatten_toc(token.get("children") or []))
    return out


def render_toc(tokens: list, indent: str) -> str:
    if not tokens:
        return ""
    lines = [indent + "<ol>"]
    child_indent = indent + "  "
    for token in tokens:
        name = html.escape(token["name"], quote=False)
        anchor = html.escape(token["id"], quote=True)
        children = render_toc(token.get("children") or [], child_indent + "  ")
        if children:
            lines.append(
                f'{child_indent}<li><a href="#{anchor}">{name}</a>\n'
                f"{children}\n{child_indent}</li>"
            )
        else:
            lines.append(f'{child_indent}<li><a href="#{anchor}">{name}</a></li>')
    lines.append(indent + "</ol>")
    return "\n".join(lines)


def convert(source: str) -> tuple[str, list, list[tuple[str, bytes]]]:
    md = markdown.Markdown(
        extensions=["tables", "attr_list", "toc"],
        extension_configs={
            "toc": {
                "permalink": False,
                "toc_depth": 6,
                "separator": "-",
            }
        },
    )
    fragment = md.convert(source)
    fragment, images = extract_images(fragment)
    fragment = wrap_tables(fragment)
    if not fragment.endswith("\n"):
        fragment += "\n"
    return fragment, flatten_toc(md.toc_tokens), images


def deduped_slug_count(tokens: list) -> int:
    """Headings whose anchor is not the plain slug of the heading text."""
    count = 0
    for token in tokens:
        if token["id"] != slugify(token["name"], "-"):
            count += 1
    return count


def markdown_visible_text(source: str) -> str:
    """Document text with Markdown markup removed. List markers and table
    punctuation are markup. Cell text, link labels, and image alt text stay.
    """
    parts: list[str] = []
    for line in source.splitlines():
        if line.startswith("!["):
            match = re.match(r"!\[([^\]]*)\]", line)
            parts.append(match.group(1) if match else "")
            continue
        line = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", line)
        if re.match(r"^#{1,6}\s+", line):
            parts.append(re.sub(r"^#{1,6}\s+", "", line))
            continue
        if re.match(r"^\|?\s*:?-{3,}", line) and set(line) <= SEPARATOR_CHARS:
            continue
        if line.startswith("|"):
            cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
            parts.append(" ".join(cells))
            continue
        line = re.sub(r"^\s*[-+]\s+", "", line)
        line = re.sub(r"^\s*\d+\.\s+", "", line)
        parts.append(line)
    text = html.unescape("\n".join(parts))
    return re.sub(r"\s+", " ", text).strip()


def html_visible_text(fragment: str) -> str:
    text = re.sub(r'<img\b[^>]*\balt="([^"]*)"[^>]*>', r" \1 ", fragment)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def assert_faithful(source: str, fragment: str, tokens: list) -> None:
    expected = markdown_visible_text(source)
    actual = html_visible_text(fragment)
    if expected != actual:
        limit = min(len(expected), len(actual))
        index = next(
            (i for i in range(limit) if expected[i] != actual[i]),
            limit,
        )
        sys.stderr.write(
            "Rendered text does not match the Markdown text at %d.\n"
            "markdown: %r\nhtml: %r\n"
            % (
                index,
                expected[max(0, index - 60) : index + 60],
                actual[max(0, index - 60) : index + 60],
            )
        )
        sys.exit(1)
    ids = re.findall(r'<h2 id="([^"]*)">', fragment)
    token_ids = [token["id"] for token in tokens]
    if ids != token_ids:
        sys.stderr.write("Heading anchors do not match the table of contents.\n")
        sys.exit(1)
    if len(set(ids)) != len(ids):
        sys.stderr.write("Heading anchors are not unique.\n")
        sys.exit(1)


def build_page(source: str) -> tuple[str, int, int, list[tuple[str, bytes]]]:
    fragment, tokens, images = convert(source)
    assert_faithful(source, fragment, tokens)
    fragment = add_external_link_rel(fragment)
    toc = render_toc(tokens, "          ")
    page = PAGE.format(
        title=html.escape(TITLE, quote=True),
        description=html.escape(DESCRIPTION, quote=True),
        canonical=html.escape(CANONICAL, quote=True),
        site=SITE,
        toc=toc,
        document=fragment.rstrip("\n"),
    )
    pin = inject_url_state.file_pin(os.path.join(ROOT, "shared", "url-state.js"))
    page = inject_url_state.transform(page, pin)
    if not page.endswith("\n"):
        page += "\n"
    return page, len(tokens), deduped_slug_count(tokens), images


def image_output_path(rel: str) -> str:
    return os.path.join(os.path.dirname(OUTPUT), rel)


def main() -> None:
    check = "--check" in sys.argv
    require_markdown_version()
    require_pillow_version()
    source = read_source()
    page, headings, deduped, images = build_page(source)
    rel = os.path.relpath(OUTPUT, ROOT)
    size_kb = len(page.encode("utf-8")) / 1024
    print(
        "NIST SP 2400-101: Python-Markdown %s, Pillow %s, %d headings, "
        "%d de-duplicated slugs, HTML %.1f KB, %d images"
        % (REQUIRED_MARKDOWN, REQUIRED_PILLOW, headings, deduped, size_kb, len(images))
    )
    for image_rel, data in images:
        print("  %s %.1f KB" % (image_rel, len(data) / 1024))
    if check:
        if not os.path.isfile(OUTPUT):
            sys.stderr.write("%s is missing. Run build/render_nist_sp2400_101.py\n" % rel)
            sys.exit(1)
        with open(OUTPUT, encoding="utf-8", newline="\n") as fh:
            current = fh.read()
        if current != page:
            sys.stderr.write(
                "%s is out of date. Run python3 build/render_nist_sp2400_101.py\n" % rel
            )
            sys.exit(1)
        for image_rel, data in images:
            path = image_output_path(image_rel)
            shown = os.path.relpath(path, ROOT)
            if not os.path.isfile(path):
                sys.stderr.write(
                    "%s is missing. Run python3 build/render_nist_sp2400_101.py\n" % shown
                )
                sys.exit(1)
            with open(path, "rb") as fh:
                current_image = fh.read()
            if current_image != data:
                sys.stderr.write(
                    "%s is out of date. Run python3 build/render_nist_sp2400_101.py\n"
                    % shown
                )
                sys.exit(1)
        print("Freshness check passed.")
        return
    os.makedirs(os.path.dirname(OUTPUT), exist_ok=True)
    os.makedirs(os.path.join(os.path.dirname(OUTPUT), IMAGE_SUBDIR), exist_ok=True)
    with open(OUTPUT, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(page)
    for image_rel, data in images:
        with open(image_output_path(image_rel), "wb") as fh:
            fh.write(data)
    print("Wrote %s and %d images" % (rel, len(images)))


if __name__ == "__main__":
    main()
