# OpenCRE API snapshots (held)

This folder holds raw Open Common Requirement Enumeration (OpenCRE) Application Programming Interface (API) pages and the Secure Hash Algorithm 256-bit (SHA-256) manifest.

Pin pagination for this pin is `per_page=100` (6 pages). The live API default pagination is `per_page=20` (27 pages). Do not mix those two page counts.

Raw pages include third-party standard prose. Bill Stout risk-accepted storing those raw bytes here on December 25, 2026 (`t304u`), because aisharedresponsibility.com is also open. Hard Gate G10 skips `.github/`. Public derived files under `export/` stay on the Creative Commons Zero (CC0) 1.0 field allowlist and must not copy linked standard section text or linked document descriptions.

This folder is separate from `.github/research-index/`.

Refresh by running `python3 build/fetch_opencre_snapshot.py` on a maintainer workstation, then `python3 build/generate_opencre_catalog.py`, then open a reviewed pull request. Nothing updates automatically.
