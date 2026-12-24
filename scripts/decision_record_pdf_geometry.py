#!/usr/bin/env python3
"""Geometry and text checks for Decision Record PDF exports."""
from __future__ import annotations

import json
import sys

import pymupdf

LEFT = 54.0
RIGHT = 558.0
TOP = 54.0
BOTTOM = 738.0
EPS = 0.05


def inspect(path: str) -> dict:
    doc = pymupdf.open(path)
    pages = []
    overlaps = []
    oob = []
    for i, page in enumerate(doc, start=1):
        blocks = page.get_text("dict")["blocks"]
        spans = []
        for block in blocks:
            for line in block.get("lines", []):
                for span in line.get("spans", []):
                    text = span.get("text") or ""
                    if not text.strip():
                        continue
                    x0, y0, x1, y1 = span["bbox"]
                    item = {
                        "text": text,
                        "x0": round(x0, 2),
                        "y0": round(y0, 2),
                        "x1": round(x1, 2),
                        "y1": round(y1, 2),
                        "size": round(span.get("size", 0), 2),
                    }
                    spans.append(item)
                    if x0 < LEFT - EPS or y0 < TOP - EPS or x1 > RIGHT + EPS or y1 > BOTTOM + EPS:
                        oob.append({"page": i, **item})
        for a_i, a in enumerate(spans):
            for b in spans[a_i + 1 :]:
                if a["x1"] <= b["x0"] + 0.4 or b["x1"] <= a["x0"] + 0.4:
                    continue
                if a["y1"] <= b["y0"] + 0.4 or b["y1"] <= a["y0"] + 0.4:
                    continue
                overlaps.append({"page": i, "a": a["text"], "b": b["text"]})
        pages.append(
            {
                "page": i,
                "text": page.get_text("text"),
                "span_count": len(spans),
                "min_size": min((s["size"] for s in spans), default=0),
            }
        )
    return {
        "page_count": doc.page_count,
        "pages": pages,
        "out_of_bounds": oob,
        "overlaps": overlaps[:40],
        "overlap_count": len(overlaps),
    }


def main() -> None:
    result = inspect(sys.argv[1])
    json.dump(result, sys.stdout, ensure_ascii=False)
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
