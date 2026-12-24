# Held research index (not published)

This directory is the Gate G10 staging location for the research index.

GitHub Pages for this site publishes the repository root with `.nojekyll`
and no Jekyll `_config.yml`. Underscore-prefixed folders would be served.
GitHub Pages does not publish `.github/`, so these files stay off the live
HTTP tree until Bill lifts the publication hold.

Bill Stout (22 Dec 2026, 8:20 PM PT): files that contain internal working
gap status counts stay out of the web-served `data/` folder before
promotion.

This directory also holds `inventory-transitions.json` (schema
`inventory-transitions/1`) and `review-records/independent-identities.json`.
Until an independent GitHub reviewer identity exists (P-10), the identities
list is empty on purpose and transitions that require a record stay blocked.

Pull request 475 evidence. The committed file
`review-records/pr-475-input-record.md` is the unmodified reviewed record
(25,810 bytes, SHA-256
`b32686eadea30d9737c170c8e1fa9f239e48b05342eca6628b9a60cc7e107191`).
The merge commit of pull request 475 is
`a11d7d4120d2ff3268132ff339583f1c86ee9691`. That merge used GitHub's default
merge message and did not contain an `input_record sha256:` line, so ER-01
is documented as absent on that historical merge while ER-01 enforcement
applies to tests and future record commits. ER-02 is likewise documented as
absent: no second GitHub reviewer account existed yet for pull request 475.

Rebuild:

```bash
python3 build/build_research_index.py
python3 build/validate_research_index.py
python3 build/check_g10_served.py
python3 build/inventory_transitions.py --mode pr --base BASE --head HEAD
```
