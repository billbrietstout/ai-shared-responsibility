# Standards dataset (Wave A)

This directory holds the public canonical technical standard catalogs for the
Artificial Intelligence (AI) Shared Responsibility Framework.

## Scope

Wave A covers four domains: common (41 controls), finance (41 controls),
insurance (40 controls), and public sector (40 controls). Combined total: 162
controls, of which 121 are sector controls. Defense, manufacturing, healthcare,
and Tapestry catalogs are not in this release.

Each requirement names the component that is owned and the layer where it sits.
Responsibility uses Risk, Obligation, Control, Accountable (ROCA).

## Release status

`release_status` is `partial_not_released`. Catalogs are in the repository so
they can be reviewed, but they are not listed in `data/index.json`,
`sitemap.xml`, `llms.txt`, or `llms-full.txt`, and no site HTML page links to
them. Listing is deferred to Wave C.

Provenance is `site_synthesized`. Control-to-source links are assembled from
site-authored control text and short citations. They are not customer-local
overlays and they are not claimed as independently verified.

## Checklist exception

Owner decision `t1301s4458` lets Waves A, B, and C proceed without review dates
and verification dates, and with unverified citations. Gaps stay visible. The
exception does not turn a gap into a pass and does not allow an invented date.

## Inter-wave promotion hold

Owner decision `t1290s4423`: once Wave A lands on `develop`, no promotion from
`develop` to `main` happens until Wave C completes. Partial catalogs stay off
the live site.

## Dataset version

- `dataset_version`: `0.1.0`
- `schema_version`: `0.5.0`
- 91 evidence records with status To Be Determined (TBD) (17 common, 28 finance,
  19 insurance, 27 public sector)
- 41 pending mappings (1 common unmatched locator and 40 public-sector National
  Institute of Standards and Technology (NIST) SP 800-53 Control Overlays for
  Super Intelligence Systems (COSIS) prefixes)

## Regeneration and validation

From the repository root, with the same Python interpreter used to run other
build scripts:

```
python3 build/generate_standards.py
python3 build/generate_standards.py --check
python3 build/validate_standards.py --mode release
python3 build/validate_standards.py --mode fixture
python3 build/test_standards.py
python3 build/check_standards_freshness.py --skip-network
```

`--check` regenerates in memory and fails if committed files differ. Outputs
hold no timestamps or commit hashes, so repeat runs are byte-identical.
