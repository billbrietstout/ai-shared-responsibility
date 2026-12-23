# Held research index (not published)

This directory is the Gate G10 staging location for the research index.

GitHub Pages for this site publishes the repository root with `.nojekyll`
and no Jekyll `_config.yml`. Underscore-prefixed folders would be served.
GitHub Pages does not publish `.github/`, so these files stay off the live
HTTP tree until Bill lifts the publication hold.

Bill Stout (22 Dec 2026, 8:20 PM PT): files that contain internal working
gap status counts stay out of the web-served `data/` folder before
promotion.

Rebuild:

```bash
python3 build/build_research_index.py
python3 build/validate_research_index.py
```
