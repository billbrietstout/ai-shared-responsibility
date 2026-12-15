# Attack inventory maintenance

## Maintainer notes

These notes are for people who edit the attack inventory. The public page points readers to the data file. Values live in `data/attack-inventory.json`. This note names the fields. It does not copy versions, dates, hashes, or counts.

### Seed-check findings

The first release started from a seed table of catalog and paper identifiers that a claims-test run had filled from memory. Checking those identifiers against their sources changed some refs. The record of that check is in the data file:

- `changelog` lists each change. Early items use the first `version`, name the entry `id`, and point at the verification notes.
- `entries[].verification` records the check date, the method, and the notes for that entry.
- `verification_methods` defines each method name those notes use.
- `catalogs.<key>.version`, `catalogs.<key>.retrieved_on`, `catalogs.<key>.content_sha256`, and `catalogs.<key>.source_commit` hold the pin that the check used.

Read `changelog` and `entries[].verification.notes` for what the seed check changed. Do not copy the pin values into this note.

### Edit, verify, and export

Edit `data/attack-inventory.json`.

1. Bump `inventory_version`. The rule is the `rules` item that begins "Versioning is semver".
2. Append one object to `changelog` with `version`, `date`, `id`, and `change`. That same `rules` item says every entry change adds that line.

Then run the verifier:

```
python3 build/verify_attack_inventory.py
```

The verifier fails when an identifier does not resolve, a ref's catalog version differs from the pin in `catalogs`, a `vertical_controls` identifier is missing from `/ids.json`, a verified ref has no check date or method, or a text field contains an em dash. It warns when `catalogs.<key>.newer_release_seen` is set, or when a web address ref's `accessed` date is older than the window the verifier uses.

A claims-test run reads the whole file unless it is given an export. The contract is `export_contract`. To limit a run, export the rows and attach the result:

```
python3 build/export_attack_inventory.py --topics telemetry,MCP --format md
python3 build/export_attack_inventory.py --scope agentic --out attacks.json
python3 build/export_attack_inventory.py --topics payment,approval --vertical finance
```

MCP in that example is the topic value for Model Context Protocol, as stored on the entry. `export_contract.rules` states how rows are numbered and which fields the export adds. This note does not restate those rules.

### Upkeep

Recheck triggers are the `rules` item that begins "Recheck triggers". When one of those triggers happens, edit the file, bump `inventory_version`, add a `changelog` line, and run the verifier again.
