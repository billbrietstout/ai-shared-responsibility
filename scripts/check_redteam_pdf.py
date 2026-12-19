#!/usr/bin/env python3
"""Check a red team scoping PDF against data/threats.json.

Every link annotation URL must be a stored source.url or, for a site draft
id, the site origin plus the stored site_entry.path. Mode counts are read
from the catalog. The three labelled links and the site-entry rows stay
the pre-existing populations. Official links are the rest of the rows.
"""

import json
import sys
from pathlib import Path

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
LEGEND_LINE = "Linked IDs open the original source. Full addresses are listed under Sources at the end."
LEGEND_ACRONYMS = (
    "Shared Responsibility Framework (SRF). Site Identifier (ID) (site-defined risk): the ID "
    "links to this site's own entry for it, not to an external standards body. "
    "Site label, source cited: an ID that this site named, based on the cited public source. "
    "OWASP GenAI Data Security (DSGAI) links open the catalog's main page."
)
SHARED_SOURCES = (
    "Site entries for site-defined risks: "
    "https://aisharedresponsibility.com/framework/attack-inventory/ "
    "(each site ID opens its own entry)."
)
SITE_ORIGIN = "https://aisharedresponsibility.com"
TAG_LABELLED = "(site label, source cited)"
PDF_RIGHT_MARGIN_X = 558.0
AUTHORIZER_DATE_COLUMN_X = 354.0
LETTER_WIDTH = 612.0
LETTER_HEIGHT = 792.0
LETTER_MARGIN = 54.0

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


def _text_spans(pdf_path):
    try:
        import pymupdf
    except ImportError as exc:
        raise SystemExit("pymupdf is required for PDF text layout checks: " + str(exc)) from exc
    doc = pymupdf.open(str(pdf_path))
    spans = []
    for page_index, page in enumerate(doc):
        page_h = float(page.rect.height)
        page_w = float(page.rect.width)
        for block in page.get_text("dict").get("blocks", []):
            if block.get("type") != 0:
                continue
            for line in block.get("lines", []):
                for span in line.get("spans", []):
                    x0, y0, x1, y1 = span["bbox"]
                    spans.append(
                        {
                            "page": page_index,
                            "x0": float(x0),
                            "y0": float(y0),
                            "x1": float(x1),
                            "y1": float(y1),
                            "text": span.get("text", ""),
                            "page_h": page_h,
                            "page_w": page_w,
                        }
                    )
    return spans


def max_text_right_edge(pdf_path):
    spans = _text_spans(pdf_path)
    if not spans:
        return 0.0
    return max(span["x1"] for span in spans)


def max_authorizer_value_right(pdf_path):
    """Rightmost edge of authorizer value text on the sign-off row band."""
    spans = _text_spans(pdf_path)
    label_x_cut = LETTER_MARGIN + 20
    auth_value_x0 = LETTER_MARGIN + 68
    auth_value_x_hi = AUTHORIZER_DATE_COLUMN_X - 2

    auth_page = None
    auth_y0 = None
    for span in spans:
        if span["text"].strip() == "Authorizer:" and span["x0"] < label_x_cut:
            auth_y0 = span["y0"]
            auth_page = span["page"]
            break
    if auth_y0 is None:
        return 0.0

    page_spans = [s for s in spans if s["page"] == auth_page]

    rescope_y0 = None
    for span in page_spans:
        if span["text"].strip() == "Re-scope by:" and span["x0"] < label_x_cut:
            rescope_y0 = span["y0"]
            break

    if rescope_y0 is not None and rescope_y0 > auth_y0:
        next_y0 = rescope_y0
    else:
        next_y0 = auth_y0 + 200
        for span in page_spans:
            if span["x0"] >= label_x_cut:
                continue
            if span["y0"] <= auth_y0 + 1:
                continue
            label = span["text"].strip()
            if not label.endswith(":"):
                continue
            if span["y0"] < next_y0:
                next_y0 = span["y0"]

    best = 0.0
    for span in page_spans:
        if span["y0"] < auth_y0 - 2 or span["y0"] >= next_y0 - 2:
            continue
        if span["x0"] < auth_value_x0 or span["x0"] >= auth_value_x_hi:
            continue
        if span["text"].strip() == "Authorizer:":
            continue
        best = max(best, span["x1"])
    return best


def check_meta_signoff_margin(
    pdf_path,
    right_limit=PDF_RIGHT_MARGIN_X,
    authorizer_limit=AUTHORIZER_DATE_COLUMN_X,
    tol=1.0,
    label="PDF meta and sign-off stay within margins",
):
    max_x = max_text_right_edge(pdf_path)
    auth_max = max_authorizer_value_right(pdf_path)
    check(label, max_x <= right_limit + tol, f"max_x={max_x:.2f} limit={right_limit + tol:.2f}")
    check(
        "authorizer value spans were found",
        auth_max > 0,
        f"authorizer_max_x={auth_max:.2f}",
    )
    check(
        "authorizer value stays left of Date column",
        auth_max < authorizer_limit,
        f"authorizer_max_x={auth_max:.2f} limit={authorizer_limit:.2f}",
    )
    return max_x, auth_max


def check_text_margin(pdf_path, limit=PDF_RIGHT_MARGIN_X, tol=1.0, label="PDF text stays within right margin"):
    max_x = max_text_right_edge(pdf_path)
    check(label, max_x <= limit + tol, f"max_x={max_x:.2f} limit={limit + tol:.2f}")
    return max_x


def _footer_zone_top(page_h, foot_lines=3):
    foot_line_h = 9
    footer_reserve = foot_lines * foot_line_h + 14 + 6
    return page_h - LETTER_MARGIN - footer_reserve


FOOTER_MARKERS = (
    "generated ",
    "aisharedresponsibility.com",
    "engagement scoping",
    "governance artifact",
    "owasp genai red teaming",
    "nist ai 100-2",
    "cosai ai shared responsibility",
)


def _is_footer_span(text):
    stripped = text.strip()
    if not stripped:
        return True
    low = stripped.lower()
    if low.startswith("page ") and " of " in low:
        return True
    if any(marker in low for marker in FOOTER_MARKERS):
        return True
    return False


def check_paged_body_clearance(pdf_path, foot_lines=3, tol=2.0):
    spans = _text_spans(pdf_path)
    collisions = []
    for span in spans:
        if _is_footer_span(span["text"]):
            continue
        zone_top = _footer_zone_top(span["page_h"], foot_lines=foot_lines)
        if span["y0"] > zone_top + tol:
            collisions.append(
                (
                    span["page"],
                    span["y0"],
                    zone_top,
                    span["text"][:48],
                )
            )
    check(
        "paged PDF body stays above the footer band",
        not collisions,
        str(collisions[:3]),
    )


def check_paged_record(pdf_path, threat_ids):
    reader = PdfReader(str(pdf_path))
    pages = reader.pages
    check("paged fallback uses Letter height pages", len(pages) >= 2, str(len(pages)))
    if pages:
        h0 = float(pages[0].mediabox.height)
        w0 = float(pages[0].mediabox.width)
        check(
            "paged fallback pages are Letter size",
            abs(w0 - LETTER_WIDTH) < 1 and abs(h0 - LETTER_HEIGHT) < 1,
            f"{w0:.1f}x{h0:.1f}",
        )
    text_blob = "\n".join((p.extract_text() or "") for p in pages)
    packed = flat(text_blob)
    check(
        'paged PDF includes a "Page 1 of" footer',
        any(
            line.strip().lower().startswith("page ") and " of " in line.lower()
            for line in text_blob.splitlines()
        ),
    )
    missing = [tid for tid in threat_ids if tid not in packed]
    check("paged PDF keeps every catalog threat id", not missing, " ".join(missing[:8]))
    check("paged PDF still lists Sources", "Sources" in "\n".join((p.extract_text() or "") for p in pages))
    check_paged_body_clearance(pdf_path)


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
    labelled = sum(1 for record in threats if record["source"]["link_mode"] == "link-labelled")
    site_entries = sum(1 for record in threats if record["source"]["link_mode"] == "site-entry-labelled")
    links = len(threats) - labelled - site_entries
    check(
        "catalog mode counts cover every row",
        labelled == 3
        and site_entries == 46
        and by_mode == {"link": links, "link-labelled": labelled, "site-entry-labelled": site_entries},
        str(by_mode),
    )

    reader = PdfReader(str(pdf_path))
    check("PDF is a single page", len(reader.pages) == 1, str(len(reader.pages)))
    urls = []
    widths = []
    pages_text = []
    link_page = None
    sources_page = None
    bad_link_rects = []
    for index, page in enumerate(reader.pages):
        text = page.extract_text() or ""
        pages_text.append(text)
        page_h = float(page.mediabox.height)
        page_w = float(page.mediabox.width)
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
                x0, y0, x1, y1 = (float(rect[0]), float(rect[1]), float(rect[2]), float(rect[3]))
                x_lo, x_hi = min(x0, x1), max(x0, x1)
                y_lo, y_hi = min(y0, y1), max(y0, y1)
                if not (0 <= x_lo < x_hi <= page_w and 0 <= y_lo < y_hi <= page_h):
                    bad_link_rects.append((index, [x_lo, y_lo, x_hi, y_hi], page_w, page_h))
    check(
        "link annotation rectangles lie inside the page MediaBox",
        not bad_link_rects,
        str(bad_link_rects[:2]),
    )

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
    check("the word draft is absent from PDF text", "draft" not in text.lower())
    check(
        "PDF has no page-of footer",
        not any(" of " in line and line.strip().lower().startswith("page ") for line in text.splitlines()),
    )
    check("Sources section lists a printed URL", "1. https://" in text)
    missing = [record["id"] for record in threats if record["id"] not in packed]
    check("every threat id is printed", not missing and len(threats) == data.get("count"), " ".join(missing[:8]))
    check("labelled tag is printed", flat(TAG_LABELLED) in packed)
    shared_at = packed.find(flat(SHARED_SOURCES))
    check("the shared site sources entry is printed once", packed.count(flat(SHARED_SOURCES)) == 1)
    tail = packed[shared_at + len(flat(SHARED_SOURCES)):] if shared_at >= 0 else packed
    check(
        "the shared site sources entry is listed last",
        shared_at >= 0 and all(host not in tail for host in ("owaspai.org", "genai.owasp.org", "nsa.gov", "nist.gov")),
    )

    layers = {"L1", "L2", "L3", "L4", "L5"}
    site_listings = 0
    labelled_listings = 0
    for record in threats:
        shown = sum(1 for layer in record.get("affected_layers") or [] if layer in layers)
        if record["source"]["link_mode"] == "site-entry-labelled":
            site_listings += shown
        elif record["source"]["link_mode"] == "link-labelled":
            labelled_listings += shown
    check(
        "labelled tag count matches in-scope listings",
        packed.count(flat(TAG_LABELLED)) == labelled_listings,
        f"pdf {packed.count(flat(TAG_LABELLED))} listings {labelled_listings}",
    )
    print(
        f"annotations={len(urls)} unique_urls={len(set(urls))} "
        f"site_listings={site_listings} labelled_listings={labelled_listings}"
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
    if len(sys.argv) >= 3 and sys.argv[1] == "--text-margin":
        label = sys.argv[3] if len(sys.argv) > 3 else "PDF text stays within right margin"
        tol = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
        max_x = check_text_margin(Path(sys.argv[2]), label=label, tol=tol)
        print(f"max_right_x={max_x:.2f}")
        print("FAIL " + str(failed) if failed else "PASS text margin")
        sys.exit(1 if failed else 0)
    if len(sys.argv) >= 3 and sys.argv[1] == "--meta-signoff-margin":
        label = sys.argv[3] if len(sys.argv) > 3 else "PDF meta and sign-off stay within margins"
        tol = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
        max_x, auth_max = check_meta_signoff_margin(Path(sys.argv[2]), label=label, tol=tol)
        print(f"max_right_x={max_x:.2f}")
        print(f"max_authorizer_x={auth_max:.2f}")
        print("FAIL " + str(failed) if failed else "PASS meta signoff margin")
        sys.exit(1 if failed else 0)
    if len(sys.argv) >= 3 and sys.argv[1] == "--paged-record":
        data = json.loads((ROOT / "data/threats.json").read_text(encoding="utf-8"))
        threat_ids = [record["id"] for record in data["threats"]]
        check_paged_record(Path(sys.argv[2]), threat_ids)
        print("FAIL " + str(failed) if failed else "PASS paged record")
        sys.exit(1 if failed else 0)
    sys.exit(main())
