#!/usr/bin/env python3
"""Fetch a pinned OpenCRE API snapshot (maintainer workstation or scheduled CI).

Pin pagination is per_page=100 (6 pages). The live API default pagination is
per_page=20 (27 pages). Raw pages are stored unchanged under
.github/opencre-snapshots/<date>/. Public derived files are generated separately
by build/generate_opencre_catalog.py.
"""
from __future__ import annotations

import datetime as dt
import json
import os
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SNAPSHOTS = os.path.join(ROOT, ".github", "opencre-snapshots")
ALL_CRES = "https://opencre.org/rest/v1/all_cres"
CSV_URL = "https://opencre.org/rest/v1/cre_csv"
LICENSE_URL = "https://raw.githubusercontent.com/OWASP/OpenCRE/v3.0.4/LICENSE"


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "aisharedresponsibility-opencre-snapshot/0.1"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read()


def main() -> int:
    retrieved = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    stamp = retrieved[:10]
    dest = os.path.join(SNAPSHOTS, stamp)
    os.makedirs(dest, exist_ok=True)
    for page in range(1, 7):
        url = f"{ALL_CRES}?page={page}&per_page=100"
        raw = fetch(url)
        path = os.path.join(dest, f"all_cres_page_{page:02d}.json")
        with open(path, "wb") as fh:
            fh.write(raw)
        print(f"wrote {path} ({len(raw)} bytes)")
    for url, name in ((CSV_URL, "cre_csv.csv"), (LICENSE_URL, "LICENSE")):
        raw = fetch(url)
        path = os.path.join(dest, name)
        with open(path, "wb") as fh:
            fh.write(raw)
        print(f"wrote {path} ({len(raw)} bytes)")
    current = {
        "snapshot_id": stamp,
        "path": stamp,
        "retrieved_on": retrieved,
        "pagination_pin": {"per_page": 100, "pages": 6},
        "pagination_api_default": {"per_page": 20, "pages": 27},
    }
    with open(os.path.join(SNAPSHOTS, "current.json"), "w", encoding="utf-8", newline="\n") as fh:
        json.dump(current, fh, indent=2)
        fh.write("\n")
    print("updated .github/opencre-snapshots/current.json")
    print("Next: python3 build/generate_opencre_catalog.py")
    return 0


if __name__ == "__main__":
    sys.exit(main())
