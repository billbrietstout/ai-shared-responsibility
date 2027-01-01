# Standards dataset (Wave C)

This directory holds the public canonical technical standard catalogs for the
Artificial Intelligence (AI) Shared Responsibility Framework.

## Scope

Wave C covers eight domains: common (41 controls), finance (41 controls),
insurance (40 controls), public sector (40 controls), defense (53 controls),
manufacturing (45 controls), healthcare (41 controls), and Tapestry
(26 controls). Combined total: 327 controls, of which 286 are sector controls.

Each requirement names the component that is owned and the layer where it sits.
Responsibility uses Risk, Obligation, Control, Accountable (ROCA).

## Health Data, Technology, and Interoperability (HTI-5) effective dates

The HTI-5 final rule, 91 FR 67916, is effective December 28, 2026, except
amendatory instructions 7, 10, and 12, which are effective January 1, 2027.
The delayed instructions remove 45 CFR 170.207(r) and (s); 170.299(c)(3),
(c)(4), and (p); and 170.315(a)(12), (c)(4), (e)(3), and (g)(1), (2), (7),
and (9). HTI-5 Instructions 7, 10, and 12 have an effective date of January 1, 2027 (91 FR 67916).
The correction at 91 FR 81404 changes neither effective date.
Source: https://www.federalregister.gov/documents/2026/10/28/2026-21943

## Release status

`release_status` is `released`. JSON catalogs and the dataset manifest are
listed in `data/index.json` and `sitemap.xml`. `llms.txt` lists the manifest
and the combined catalog. No site HTML page is added in this card.

Provenance is `site_synthesized`. Control-to-source links are assembled from
site-authored control text and short citations. They are not customer-local
overlays and they are not claimed as independently verified.

## Checklist exception

Owner decision `t1301s4458` lets Waves A, B, and C proceed without review dates
and verification dates, and with unverified citations. Gaps stay visible. The
exception does not turn a gap into a pass and does not allow an invented date.

## Inter-wave promotion hold

Owner decision `t1290s4423`: once Wave A lands on `develop`, no promotion from
`develop` to `main` happens until Wave C completes. Wave C completes the
catalog required by that hold. Only Bill Stout merges to `develop` or promotes
to `main`.

## Dataset version

- `dataset_version`: `1.2.0`
- `schema_version`: `0.5.0`
- 175 evidence records with status To Be Determined (TBD) (17 common, 28 finance,
  19 insurance, 27 public sector, 53 defense, 31 manufacturing, 0 healthcare,
  0 Tapestry)
- 86 pending mappings (1 common unmatched locator, 40 public-sector National
  Institute of Standards and Technology (NIST) SP 800-53 Control Overlays for
  Super Intelligence Systems (COSIS) prefixes, and 45 manufacturing NIST Cyber
  AI Profile prefixes)

## Regeneration and validation

From the repository root, with the same Python interpreter used to run other
build scripts:

```
python3 build/generate_standards.py --mode release
python3 build/generate_standards.py --check
python3 build/validate_standards.py --mode release
python3 build/validate_standards.py --mode fixture
python3 build/test_standards.py
python3 build/check_standards_freshness.py --skip-network
```

`--check` regenerates in memory and fails if committed files differ. Outputs
hold no timestamps or commit hashes, so repeat runs are byte-identical.
