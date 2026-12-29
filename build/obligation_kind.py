"""How an instrument in data/regulations.json counts as an obligation.

source_kind is one of binding, voluntary_standard, or catalog.
A catalog is not an obligation. A binding instrument or a voluntary
standard is a current obligation unless the record is draft, rescinded,
or tagged proposed, or the record sets current_obligation to false.
"""
import re

SOURCE_KINDS = ("binding", "voluntary_standard", "catalog")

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
