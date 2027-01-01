# Changelog

## 1.2.0

- January 20, 2027: EU Machinery Regulation (EU) 2023/1230 is recorded as
  in application since January 20, 2027. Lifecycle is active.
  `instrument_last_verified` is 2027-01-20. The pending_effective_date
  label and the cites_pending_instrument gap are removed.

## 1.1.0

- December 29, 2026: Recorded date-driven labels for HTI-5 Instructions 7,
  10, and 12 (`calendar_timezone`, `in_effect_label`, and `static_fallback`).
  Visitor pages switch from scheduled to removed on January 1, 2027 using
  the America/Los_Angeles calendar date. Recorded EU Machinery Regulation
  (EU) 2023/1230 `instrument_last_verified` as 2026-12-29. The January 20,
  2027 lifecycle switch remains pending. Served manifest fields added in
  this version.

## 1.0.0

Wave C public canonical catalogs add the healthcare and Tapestry domains
and publish dataset version 1.0.0.

- 327 controls total (41 common, 41 finance, 40 insurance, 40 public sector,
  53 defense, 45 manufacturing, 41 healthcare, 26 Tapestry)
- 286 sector controls
- 175 To Be Determined (TBD) evidence records (17 common, 28 finance, 19 insurance,
  27 public sector, 53 defense, 31 manufacturing, 0 healthcare, 0 Tapestry)
- 86 pending mappings (1 common unmatched locator, 40 public-sector COSIS
  prefixes, 45 manufacturing NIST Cyber AI Profile prefixes)
- eight domains: common, finance, insurance, public-sector, defense,
  manufacturing, healthcare, tapestry
- `release_status`: `released` (transition from `partial_not_released`)
- `provenance`: `site_synthesized`
- `schema_version`: `0.5.0`
- JSON catalogs and the manifest are listed in `data/index.json` and
  `sitemap.xml`; `llms.txt` lists the manifest and the combined catalog
- Wave B security review notes M1 through M6: outbound address pinning and
  proxy disable, hermetic address-policy tests, per-source link errors,
  exact 12 manufacturing notes, threshold and mappings object-type check
  first, and structural freshness workflow lint
- Healthcare SRF-L1-DEV-004 and SRF-L2-DEV-001 cite the HIPAA Privacy Rule
  register entry with no registry_entry_mismatch gap
- Public-sector COSIS pending mappings record the December 11, 2026 NISTIR
  8605 and 8605A initial public drafts; comments close February 12, 2027
- December 28, 2026: Recorded the Health Data, Technology, and
  Interoperability (HTI-5) Instruction 11 effective date. Seven control
  mappings to removed 45 CFR 170.315(b)(11) paragraphs are superseded. Four
  mislocated mappings are deprecated with corrected citations. Delayed
  Instructions 7, 10, and 12 remain scheduled for January 1, 2027.

Checklist exception `t1301s4458` applies: proceed without review and
verification dates and with unverified citations across Waves A, B, and C.

Promotion hold `t1290s4423`: Wave C completes the catalog required before any
promotion from `develop` to `main`. Only Bill Stout merges and promotes.

## 0.2.0

Wave B public canonical catalogs add the defense and manufacturing domains.

- 260 controls total (41 common, 41 finance, 40 insurance, 40 public sector,
  53 defense, 45 manufacturing)
- 219 sector controls
- 175 To Be Determined (TBD) evidence records (17 common, 28 finance, 19 insurance,
  27 public sector, 53 defense, 31 manufacturing)
- 86 pending mappings (1 common unmatched locator, 40 public-sector COSIS
  prefixes, 45 manufacturing NIST Cyber AI Profile prefixes)
- `release_status`: `partial_not_released`
- `provenance`: `site_synthesized`
- `schema_version`: `0.5.0`

Checklist exception `t1301s4458` applies: proceed without review and
verification dates and with unverified citations across Waves A, B, and C.

Promotion hold `t1290s4423`: once Wave A lands on `develop`, no promotion from
`develop` to `main` happens until Wave C completes. The hold stays active
through Wave B.

## 0.1.0

Wave A public canonical catalogs for the common, finance, insurance, and
public-sector domains.

- 162 controls total (41 common, 41 finance, 40 insurance, 40 public sector)
- 121 sector controls
- 91 To Be Determined (TBD) evidence records (17 common, 28 finance, 19 insurance,
  27 public sector)
- 41 pending mappings
- `release_status`: `partial_not_released`
- `provenance`: `site_synthesized`
- `schema_version`: `0.5.0`

Checklist exception `t1301s4458` applies: proceed without review and
verification dates and with unverified citations across Waves A, B, and C.

Promotion hold `t1290s4423`: once Wave A lands on `develop`, no promotion from
`develop` to `main` happens until Wave C completes.
