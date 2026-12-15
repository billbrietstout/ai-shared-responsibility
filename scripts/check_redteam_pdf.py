#!/usr/bin/env python3
"""Check a red team scoping PDF against data/threats.json.

Every link annotation URL must be a stored source.url or, for a site draft
id, the site origin plus the stored site_entry.path. Counts follow the
catalog: 31 official links, 3 labelled links, 46 site-entry draft ids.
"""

import json
import sys
from pathlib import Path

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
LEGEND_LINE = "Linked IDs open the original source. Full addresses are listed under Sources at the end."
LEGEND_ACRONYMS = (
    "Shared Responsibility Framework (SRF). Site draft ID (no official source): the ID "
    "links to this site's own entry for it, not to a standards body. "
    "Site label, source cited: an ID that this site named, based on the cited public source. "
    "OWASP GenAI Data Security (DSGAI) links open the catalog's main page."
)
SHARED_SOURCES = (
    "Site entries for draft IDs (not official sources): "
    "https://aisharedresponsibility.com/framework/attack-inventory/ "
    "(each draft ID opens its own entry)."
)
SITE_ORIGIN = "https://aisharedresponsibility.com"
TAG_DRAFT = "(site draft ID, no official source)"
TAG_LABELLED = "(site label, source cited)"

failed = 0


def check(name, cond, detail=""):
    global failed
    if cond:
        print("PASS " + name)
    else:
        failed += 1
        print("FAIL " + name + ((" " + detail) if detail else ""))


def flat(text):
    return "".join(ch for ch in text if not ch.isspace())


def main():
    pdf_path = Path(sys.argv[1])
    max_id_width = float(sys.argv[2]) if len(sys.argv) > 2 else 220.0
    artifacts = Path(sys.argv[3]) if len(sys.argv) > 3 and sys.argv[3] else None
    data = json.loads((ROOT / "data" / "threats.json").read_text(encoding="utf-8"))
    threats = data["threats"]
    by_mode = {}
    linked_urls = set()
    site_urls = set()
    for record in threats:
        mode = record["source"]["link_mode"]
        by_mode[mode] = by_mode.get(mode, 0) + 1
        if mode in ("link", "link-labelled") and record["source"].get("url"):
            linked_urls.add(record["source"]["url"])
        elif mode == "site-entry-labelled":
            site_urls.add(SITE_ORIGIN + record["site_entry"]["path"])
    allowed_urls = linked_urls | site_urls
    check(
        "catalog counts are 31 link, 3 link-labelled, 46 site-entry-labelled",
        by_mode == {"link": 31, "link-labelled": 3, "site-entry-labelled": 46},
    )

    reader = PdfReader(str(pdf_path))
    urls = []
    widths = []
    pages_text = []
    link_page = None
    sources_page = None
    for index, page in enumerate(reader.pages):
        text = page.extract_text() or ""
        pages_text.append(text)
        if link_page is None and "/Annots" in page:
            link_page = index
        if sources_page is None and text.strip().splitlines() and any(
            line.strip() == "Sources" for line in text.splitlines()
        ):
            sources_page = index
        annots = page.get("/Annots") or []
        for annot in annots:
            obj = annot.get_object()
            action = obj.get("/A")
            if not action:
                continue
            uri = action.get("/URI")
            if not uri:
                continue
            urls.append(str(uri))
            rect = obj.get("/Rect")
            if rect is not None:
                widths.append(abs(float(rect[2]) - float(rect[0])))

    text = "\n".join(pages_text)
    packed = flat(text)
    check("PDF has link annotations", len(urls) > 0, str(len(urls)))
    check(
        "every link annotation URL is a stored target",
        set(urls) <= allowed_urls,
        str(sorted(set(urls) - allowed_urls)[:3]),
    )
    check(
        "every linked source.url appears in the PDF",
        linked_urls <= set(urls),
        str(sorted(linked_urls - set(urls))[:3]),
    )
    check(
        "every site draft anchor appears in the PDF",
        site_urls <= set(urls),
        str(sorted(site_urls - set(urls))[:3]),
    )
    check(
        "site links are only the stored draft anchors",
        all(("aisharedresponsibility.com" not in url) or url in site_urls for url in urls),
    )
    check(
        "link boxes are no wider than an id",
        widths and max(widths) <= max_id_width + 4,
        f"max {max(widths) if widths else 0:.1f} limit {max_id_width + 4:.1f}",
    )
    check("legend line is in the PDF", flat(LEGEND_LINE) in packed)
    check("acronym legend is in the PDF", flat(LEGEND_ACRONYMS) in packed)
    check("Sources section lists a printed URL", "1. https://" in text)
    missing = [record["id"] for record in threats if record["id"] not in packed]
    check("all 80 ids are printed", not missing, " ".join(missing[:8]))
    check("draft tag is printed", flat(TAG_DRAFT) in packed)
    check("labelled tag is printed", flat(TAG_LABELLED) in packed)
    shared_at = packed.find(flat(SHARED_SOURCES))
    check("the shared draft sources entry is printed once", packed.count(flat(SHARED_SOURCES)) == 1)
    tail = packed[shared_at + len(flat(SHARED_SOURCES)):] if shared_at >= 0 else packed
    check(
        "the shared draft sources entry is listed last",
        shared_at >= 0 and all(host not in tail for host in ("owaspai.org", "genai.owasp.org", "nsa.gov", "nist.gov")),
    )

    layers = {"L1", "L2", "L3", "L4", "L5"}
    draft_listings = 0
    labelled_listings = 0
    for record in threats:
        shown = sum(1 for layer in record.get("affected_layers") or [] if layer in layers)
        if record["source"]["link_mode"] == "site-entry-labelled":
            draft_listings += shown
        elif record["source"]["link_mode"] == "link-labelled":
            labelled_listings += shown
    check(
        "draft tag count matches in-scope listings",
        packed.count(flat(TAG_DRAFT)) == draft_listings,
        f"pdf {packed.count(flat(TAG_DRAFT))} listings {draft_listings}",
    )
    check(
        "labelled tag count matches in-scope listings",
        packed.count(flat(TAG_LABELLED)) == labelled_listings,
        f"pdf {packed.count(flat(TAG_LABELLED))} listings {labelled_listings}",
    )
    print(
        f"annotations={len(urls)} unique_urls={len(set(urls))} "
        f"draft_listings={draft_listings} labelled_listings={labelled_listings}"
    )

    if artifacts and link_page is not None:
        try:
            import pymupdf
        except ImportError:
            print("pymupdf is not installed, so screenshots were not written")
        else:
            doc = pymupdf.open(pdf_path)
            artifacts.mkdir(parents=True, exist_ok=True)
            targets = [("threat-id-links-page.png", link_page)]
            if sources_page is not None:
                targets.append(("threat-id-sources.png", sources_page))
            for name, index in targets:
                page = doc[index]
                zoom = 1280 / float(page.rect.width)
                pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False)
                pix.save(str(artifacts / name))
                print(f"wrote {artifacts / name} {pix.width}x{pix.height}")
            sample = artifacts / "redteam-scope-sample.pdf"
            sample.write_bytes(pdf_path.read_bytes())
            print(f"wrote {sample}")

    print("FAIL " + str(failed) if failed else "All PDF checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
