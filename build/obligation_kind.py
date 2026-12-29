"""How an instrument in data/regulations.json counts as an obligation.

source_kind is one of binding, voluntary_standard, or catalog.
A catalog is not an obligation. A binding instrument or a voluntary
standard is a current obligation unless the record is draft, rescinded,
or tagged proposed, or the record sets current_obligation to false, or
the standards source-state row defers the duty (pending_effective_date
with a stated instrument-level effective date and final publication).
The deferral reads stored lifecycle_state, not the clock.
"""
import json
import os
import re

SOURCE_KINDS = ("binding", "voluntary_standard", "catalog")
PENDING_EFFECTIVE_DATE = "pending_effective_date"

HERE = os.path.dirname(os.path.abspath(__file__))
_SOURCE_STATES_BY_ID = None

# Named in the ROCA decision so a rename cannot silently turn them into duties.
REQUIRED_CATALOGS = (
    "owasp-llm-top10",
    "mitre-atlas",
    "csa-aicm",
    "cis-controls",
)


def citation_pattern(text):
    """Compile a citation_match token.

    A trailing word boundary is added only when the token ends in a letter
    or digit. A token that ends in punctuation, such as Section 4(b)(iii),
    would never match if a boundary were required after the closing
    parenthesis.
    """
    pattern = re.escape(text)
    if text and text[-1].isalnum():
        pattern += r"\b"
    return re.compile(pattern, re.I)


def load_source_states_by_id():
    """Return source-state rows keyed by instrument id. Cached. Not the clock."""
    global _SOURCE_STATES_BY_ID
    if _SOURCE_STATES_BY_ID is None:
        path = os.path.join(HERE, "standards_source_states.json")
        with open(path, encoding="utf-8") as handle:
            doc = json.load(handle)
        _SOURCE_STATES_BY_ID = {row["id"]: row for row in doc.get("rows") or []}
    return _SOURCE_STATES_BY_ID


def source_state_row(instrument_id):
    """Return the standards source-state row for this instrument id, or None."""
    if not instrument_id:
        return None
    return load_source_states_by_id().get(instrument_id)


def source_state_defers_current_obligation(item):
    """True when the source-state row says this instrument is not yet a duty.

    Uses stored lifecycle_state, not the build date. A pending_effective_date
    row with final publication and a stated instrument-level effective_date
    defers the duty until that row is switched to active. Provision-split
    rows (effective_date empty, provision_rules present) and draft or
    proposed rows keep their existing current_obligation value.
    """
    if not isinstance(item, dict):
        return False
    row = source_state_row(item.get("id"))
    if not row:
        return False
    if row.get("lifecycle_state") != PENDING_EFFECTIVE_DATE:
        return False
    if row.get("provision_rules"):
        return False
    if row.get("instrument_publication_status") != "final":
        return False
    if not row.get("effective_date"):
        return False
    return True


def pending_lifecycle_state(item):
    """Return pending_effective_date when the source state defers the duty."""
    if source_state_defers_current_obligation(item):
        return PENDING_EFFECTIVE_DATE
    return None


def registry_pending_fields(canonical_source_id):
    """Lifecycle fields for a src-reg-* provenance record, or None."""
    prefix = "src-reg-"
    if not canonical_source_id or not str(canonical_source_id).startswith(prefix):
        return None
    item = {"id": canonical_source_id[len(prefix):]}
    if not source_state_defers_current_obligation(item):
        return None
    row = source_state_row(item["id"])
    return {
        "lifecycle_state": PENDING_EFFECTIVE_DATE,
        "effective_date": row.get("effective_date"),
    }


def current_obligation(item):
    """Return whether the map should treat this instrument as a current duty."""
    if "current_obligation" in item:
        return bool(item["current_obligation"])
    if item.get("source_kind") == "catalog":
        return False
    if item.get("lifecycle") in ("draft", "rescinded"):
        return False
    tags = item.get("tags") or []
    if "proposed" in tags:
        return False
    if source_state_defers_current_obligation(item):
        return False
    return item.get("source_kind") in ("binding", "voluntary_standard")


# Requirement-level lifecycle marker. HTI-5 removed and revised rows keep
# their dedicated strings. A requirement with lifecycle_state "superseded"
# (the 15 NIST SP 800-171 Rev 2 records) gets this marker so generated
# labels never present those rows as current.
SUPERSEDED_MARKER = (
    "Superseded (NIST SP 800-171 Rev 2 withdrawn 2024-05-14)"
)


def requirement_superseded(req):
    """True when the requirement record itself is stored as superseded."""
    return isinstance(req, dict) and req.get("lifecycle_state") == "superseded"


def requirement_lifecycle_marker(req, hti5_markers=None):
    """Return a bracketed display marker, or None.

    Dedicated HTI-5 markers win when present. Otherwise a requirement with
    lifecycle_state "superseded" gets SUPERSEDED_MARKER.
    """
    if not isinstance(req, dict):
        return None
    markers = hti5_markers or {}
    marker = markers.get(req.get("id"))
    if marker:
        return marker
    if requirement_superseded(req):
        return SUPERSEDED_MARKER
    return None
