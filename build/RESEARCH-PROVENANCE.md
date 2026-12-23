# Research provenance registry (held)

The research source registry is a derived view over `data/sources.json` and
`data/research-index/research-index.json`. It is not a sixth public catalog and
it does not change `/sources/` display. Gate G10 keeps a publication hold on
the generated files.

```bash
python3 build/build_research_index.py
python3 build/build_research_provenance_registry.py
python3 build/test_research_provenance.py
python3 build/validate_research_index.py
python3 build/validate_research_provenance.py
```

Inputs: `research/03-gap-mapping.md`, `data/research-provenance-overlay.json`,
and `data/research-provenance-schedule.json`. Continuous Integration stays
offline: the schedule records weekly link checks and a 90-day content review
without live HTTP fetches.
