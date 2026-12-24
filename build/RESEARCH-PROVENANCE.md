# Research provenance registry (public derived view)

The research source registry is a derived view over `data/sources.json` and
`.github/research-index/research-index.json`. It is not a sixth public catalog
and it does not change `/sources/` display.

The three public `data/` derived files
(`data/research-provenance-registry.json`,
`data/research-provenance-overlay.json`, and
`data/research-provenance-schedule.json`) carry `publication_hold: false` and
`gate_g10_status: "public-derived-view-internal-index-held"` because they
contain no held working internal gap status field. The research index under
`.github/research-index/` remains held with `publication_hold: true` and
`gate_g10_status: "held-local-staging-only"` under Gate G10 (Bill Stout,
22 Dec 2026, 8:20 PM Pacific Time, message `t1238u`).

GitHub Pages for this repository publishes the branch root with `.nojekyll`
and no `_config.yml`, so Jekyll does not run and `_`-prefixed folders would
be served. Files containing internal working gap status counts stay out of
the web-served `data/` folder before promotion. The held research index
therefore lives under `.github/research-index/`, which GitHub Pages does not
publish. Validators scan `data/` and every other Pages-served path and fail
if that held field is present.

```bash
python3 build/build_research_index.py
python3 build/build_research_provenance_registry.py
python3 build/test_research_provenance.py
python3 build/validate_research_index.py
python3 build/validate_research_provenance.py
python3 build/check_g10_served.py
python3 build/inventory_transitions.py --mode pr --base BASE --head HEAD
python3 build/check_inventory_drift.py
```

Both generated headers carry `snapshot_date_meaning` `baseline-review-date`
and `current_inventory_inputs` (12 sorted repository-relative paths with
raw-byte SHA-256). `repo_commit` stays the approved overlay pin
`97b5f621017f8004f2a187a2a6c69b4b9cd0d898`; generators fail if that pin is
missing or mismatched and do not fall back to the checkout commit.

Inputs: `.github/research/03-gap-mapping.md`, `data/research-provenance-overlay.json`,
and `data/research-provenance-schedule.json`. Continuous Integration stays
offline: the schedule records weekly link checks and a 90-day content review
without live HTTP fetches.

## Intentional field placement

Area rollups (Spec Version 0.4 Section 4.1, Gate G7) stay on the research
index `areas[]` records. The derived registry does not copy working rollups
into `public_records`, so public outputs cannot recover withheld gap
classifications by arithmetic (Gate G6, check N-20).

Exact locators (SDP T2) live on research-index `findings[]` and on each gap
row's `direct_evidence[]`. Registry identity records carry `url` for the
work. They do not duplicate per-passage locators.

`verified_on` is set only when a stored value was confirmed against a
primary source (directly inspected findings, including the S24 D9 arXiv
abstract-page inspections). Inventory-only catalog and paper rows keep
`verified_on` null. The build date is not used as a verification stamp.

## Generated text normalization

Builders replace em dash and en dash characters with ASCII hyphen-minus in
generated JSON so held artifacts stay within the site copy rule. Titles in
`data/sources.json` are not rewritten.
