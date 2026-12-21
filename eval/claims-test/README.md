# Draft whitepaper claims-test evaluation

Gold fixture and scoring scripts for the prompt pack at
`/assess/claims-test/`. A prediction is a draft plus intake packet run
through Track A (and optional Tracks B and C). Version 1 records claims,
screen findings, foundations, published topic attacks, inventory, AI tags, ROCA rows, scores,
suggestion packets, and a readable report.

Automated scores run without calling a model. A claim that Track A beats
C-zeroshot stays open until a second fixture and a human review of
suggestion packets exist.

## Gold corpus

One synthetic early draft:

| id | What it shows |
|---|---|
| `agent-identity-draft` | Seven claims covering Supported, Partial, Unsupported, Out of scope, and Blocked, plus a P2 placeholder DOI |

The gold files are `draft.md`, `intake.json`, `expected.json`, and a
GitHub review sample `suggestions-github-md.json`. `expected.json` is the
only scored artifact.

Streaming multimodal papers under `papers/` are a later optional profile,
not this fixture.

## Run automated scores

```
python3 eval/claims-test/run_eval.py --write-gold-echo
python3 eval/claims-test/run_eval.py --pred eval/claims-test/runs/gold-echo
python3 eval/claims-test/run_eval.py --write-v11-echo
python3 eval/claims-test/run_eval.py --pred eval/claims-test/runs/v11-echo --verification on
python3 eval/claims-test/run_eval.py --pred eval/claims-test/runs/live --verification auto --claim-match location
python3 eval/claims-test/test_run_eval_v1_1.py
```

Prediction layout:

```
<pred>/<fixture_id>/assessment.json
```

Select the schema by mode. Each version 1.0 file must match
`eval/claims-test/schema.json`. Version
1.1 lives in `eval/claims-test/schema-v1.1.json`: it selects suggestion
item types by `suggestions.channel` and adds an optional verification
envelope. Keep `schema.json` unchanged. The pre-existing version 1.0
`suggestion_item.oneOf` overlap remains a known Draft 2020-12 defect.

Independent verification is optional and off by default. When
`chain_meta.verification_enabled` is absent or false, omit `verification`
and omit the new metadata fields so the export matches version 1.0.
When it is true, score verification findings against
`gold/*/expected-v1.1.json` separately from the existing Writing support
score in `scores[]`. Do not average those two scores.
`run_eval.py --verification off` preserves historical summary keys when
the export is a legacy file. Skipping verification scoring is not the
same as proving a legacy export is valid: the disabled path checks that
verification fields are absent and, for the gold echo, compares the file
with unchanged `expected.json`. The known version 1.0 `suggestion_item.oneOf`
overlap stays a separate Draft 2020-12 defect.

`--claim-match exact` (default) pairs Writing support scores by claim id
and is the historical regression path. `--claim-match location` is for
independent live runs: pair claims one-to-one by heading, line range, and
normalized quotation. A child assertion must also match; a section heading
alone is not enough. The report lists `matched`, `missing`, `additional`,
and `ambiguous` separately and shows `coverage` next to accuracy on the
matched pairs. Seven reference claims cannot produce eight matched gold
claims.

Live COS-010 sessions (verification omitted, false, and true) should use:

```
python3 eval/claims-test/run_eval.py --pred <live-dir> --verification auto --claim-match location
python3 eval/claims-test/run_eval.py --pred <live-dir> --verification off --claim-match location
python3 eval/claims-test/run_eval.py --pred <live-dir> --verification on --claim-match location
```

An enabled export scored with `--verification off` fails. An export with
`verification_enabled` false that still carries a `verification` object
fails in `auto` mode too.

Report parity is scoped per parent or child claim block. Findings and
Evidence (EVD) identifiers must match in both directions inside that
block. A mention in another block, a footnote, or a longer id such as
`EVD-010` does not satisfy `EVD-01`. Duplicate claim or evidence ids are
rejected before sets are built.

```
python3 eval/claims-test/test_schema_v1_1.py
```

Version 1.1 `verification.evidence[].source_kind` uses the same six
canonical values as the site catalog `kind` field (`data/sources.json`,
`schemas/source-kind.json`): `law-regulation`, `standard`,
`framework-guidance`, `paper`, `talk`, and `secondary-web-summary`.
Earlier samples that used `web-summary` map to `secondary-web-summary`
while keeping original descriptions and lineage
(`derived_from`, `origin_id`, `independence`). `web-summary` is not a
seventh canonical value. A preprint and a proceedings version of one
study both use `paper`, share an `origin_id`, and record editions in
`inspected_revision`. Count each underlying work once by `origin_id`.
Unmatched types (`web-summary`, `preprint`, `proceedings`, `dataset`,
`policy-document`, `other`) are rejected; keep original descriptions,
flag them for review, and never silently drop evidence. Never convert
`dataset`, `policy-document`, or other unmatched material to `paper`.

A `secondary-web-summary` row must set `role` to `secondary`,
`independence` to `not-independent`, and recorded lineage: a non-empty
`derived_from` array and/or a non-empty `origin_id`.

When `canonical_source_id` is `null`, `canonical_source_reconciliation_note`
is required and must contain at least one non-whitespace character.
Every `origin_id`, each `derived_from` entry, and every non-null
`canonical_source_id` must also contain at least one non-whitespace
character. An empty `derived_from` list stays valid when `origin_id` is
nonblank.
Leave unmatched ids as `null` and explain them against
`build/source-wp-ids.json`, `build/fixtures/whitepapers.json`, and
`data/sources.json`.

After Track A,
optional Track B and Track C run only when those inputs were in the first
message. A chain run replies with the markdown report. C-export-json is
optional for machine eval.

Checks:

- Schema validity, including score enum and closed AI tags
- Every gold claim id scored, with Writing support score match against gold
- When verification is on: Draft 2020-12 validation of the version 1.1 export, finding match against expected-v1.1.json, and per-block report parity for every verification claim id, finding, and Evidence (EVD) reference
- ROCA columns on Supported rows: risk, obligation, control, one owner
- Obligation statement is not identical to the control statement
- Shared is not a final owner
- Suggestion packets for every Partial, Unsupported, Blocked, and P1/P2 screen finding
- Inventory failure modes do not contain reproduction-step language
- Report markdown contains the heading Published attack classes, every gold claim id, every ATT id, and the full suggestion packet text

`closure` stays false until a second gold fixture and a human review of
suggestion-packet quality exist.
