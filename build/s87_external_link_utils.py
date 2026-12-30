#!/usr/bin/env python3
"""Shared S87 rules for external link destinations and rel values."""
from __future__ import annotations

import html
import re
from html.parser import HTMLParser
from urllib.parse import urlsplit

INTERNAL_HOSTS = {"aisharedresponsibility.com", "www.aisharedresponsibility.com"}


def is_external_href(href: str | None) -> bool:
    """Return true for HTTP(S) links whose host is not this site."""
    if not isinstance(href, str):
        return False
    value = href.strip()
    if not value:
        return False
    try:
        parsed = urlsplit(value)
        host = (parsed.hostname or "").lower()
    except ValueError:
        return False
    web_url = parsed.scheme.lower() in {"http", "https"} and bool(parsed.netloc)
    protocol_relative = not parsed.scheme and value.startswith("//") and bool(parsed.netloc)
    return (web_url or protocol_relative) and host not in INTERNAL_HOSTS


def rel_value_for_href(href: str | None, existing: str = "") -> str:
    """Preserve existing rel values and add each required value once if external."""
    tokens: list[str] = []
    seen: set[str] = set()
    for token in existing.split():
        folded = token.casefold()
        if folded not in seen:
            tokens.append(token)
            seen.add(folded)
    if is_external_href(href):
        for token in ("noopener", "noreferrer"):
            if token not in seen:
                tokens.append(token)
                seen.add(token)
    return " ".join(tokens)


def rel_attribute_for_href(href: str | None, existing: str = "") -> str:
    """Return a safe rel attribute, or an empty string when none is needed."""
    value = rel_value_for_href(href, existing)
    return f' rel="{html.escape(value, quote=True)}"' if value else ""


def _ensure_external_rel_in_start_tag(raw: str, href: str | None) -> str:
    if not is_external_href(href):
        return raw

    if not re.match(r"<\s*a\b", raw, re.IGNORECASE):
        raise ValueError("expected an anchor start tag")

    i = re.match(r"<\s*a\b", raw, re.IGNORECASE).end()
    rel_spans: list[tuple[int | None, int | None, str | None, str]] = []
    while i < len(raw):
        while i < len(raw) and raw[i].isspace():
            i += 1
        if i >= len(raw) or raw[i] == ">" or raw.startswith("/>", i):
            break

        name_start = i
        while i < len(raw) and not raw[i].isspace() and raw[i] not in "=/>":
            i += 1
        if i == name_start:
            i += 1
            continue
        name = raw[name_start:i]

        while i < len(raw) and raw[i].isspace():
            i += 1
        value_start = value_end = None
        quote = None
        value = ""
        if i < len(raw) and raw[i] == "=":
            i += 1
            while i < len(raw) and raw[i].isspace():
                i += 1
            if i < len(raw) and raw[i] in "\"'":
                quote = raw[i]
                i += 1
                value_start = i
                while i < len(raw) and raw[i] != quote:
                    i += 1
                value_end = i
                value = raw[value_start:value_end]
                if i < len(raw):
                    i += 1
            else:
                value_start = i
                while i < len(raw) and not raw[i].isspace() and raw[i] != ">":
                    i += 1
                value_end = i
                value = raw[value_start:value_end]

        if name.casefold() == "rel":
            rel_spans.append((value_start, value_end, quote, value))

    if len(rel_spans) > 1:
        raise ValueError("anchor has more than one rel attribute")

    if not rel_spans:
        close = raw.rfind(">")
        if close < 0:
            raise ValueError("anchor start tag has no closing angle bracket")
        insert_at = close - 1 if raw[:close].rstrip().endswith("/") else close
        return raw[:insert_at] + ' rel="noopener noreferrer"' + raw[insert_at:]

    value_start, value_end, quote, old_value = rel_spans[0]
    new_value = rel_value_for_href(href, old_value)
    if new_value == old_value:
        return raw
    if value_start is None or value_end is None:
        raise ValueError("rel attribute has no writable value")
    if quote:
        return raw[:value_start] + new_value + raw[value_end:]

    # Quote an unquoted value before adding the required second token.
    return raw[:value_start] + '"' + new_value + '"' + raw[value_end:]


class _ExternalAnchorRewriter(HTMLParser):
    def __init__(self, text: str):
        super().__init__(convert_charrefs=True)
        self.text = text
        self.line_starts = [0]
        for match in re.finditer("\n", text):
            self.line_starts.append(match.end())
        self.edits: list[tuple[int, int, str]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.casefold() != "a":
            return
        values = {name.casefold(): value for name, value in attrs if name}
        href = values.get("href")
        if not is_external_href(href):
            return
        line, column = self.getpos()
        start = self.line_starts[line - 1] + column
        raw = self.get_starttag_text()
        updated = _ensure_external_rel_in_start_tag(raw, href)
        if updated != raw:
            self.edits.append((start, start + len(raw), updated))

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.handle_starttag(tag, attrs)


def add_external_link_rel(markup: str) -> str:
    """Add required rel values to external anchor start tags without reformatting."""
    parser = _ExternalAnchorRewriter(markup)
    parser.feed(markup)
    parser.close()
    result = markup
    for start, end, updated in reversed(parser.edits):
        result = result[:start] + updated + result[end:]
    return result
