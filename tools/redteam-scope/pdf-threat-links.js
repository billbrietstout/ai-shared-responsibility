/* Threat ID links for the red team scoping PDF.
   Link text is the id as stored. The name stays plain. A site draft id
   links to the stored site_entry.path on this site. Every other link is
   source.url exactly. This file never builds a URL from an id. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.SrfPdfThreatLinks = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var LINK_RGB = [0, 51, 102];
  var TAG_RGB = [90, 90, 90];
  var NAME_RGB = [15, 31, 61];
  var ALLOWED_HOSTS = ["owaspai.org", "genai.owasp.org", "nsa.gov", "nist.gov"];

  var LEGEND_LINE = "Linked IDs open the original source. Full addresses are listed under Sources at the end.";
  var LEGEND_ACRONYMS = "Shared Responsibility Framework (SRF). Site draft ID (no official source): the ID links to this site's own entry for it, not to a standards body. Site label, source cited: an ID that this site named, based on the cited public source. OWASP GenAI Data Security (DSGAI) links open the catalog's main page.";
  var TAG_DRAFT = "(site draft ID, no official source)";
  var TAG_LABELLED = "(site label, source cited)";
  var SITE_ORIGIN = "https://aisharedresponsibility.com";
  var SITE_ENTRY_PATH = /^\/framework\/attack-inventory\/#([a-z][a-z0-9]*)$/;
  var SITE_SOURCE_KEY = "site-draft-entries";
  var SITE_SOURCES_LINE = "Site entries for draft IDs (not official sources): https://aisharedresponsibility.com/framework/attack-inventory/ (each draft ID opens its own entry).";

  function channel(c) {
    var s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }

  function contrastOnWhite(rgb) {
    var L = 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
    return (1.05) / (L + 0.05);
  }

  function hostOf(url) {
    var rest = url.slice("https://".length);
    var host = rest.split("/")[0].split(":")[0].toLowerCase();
    if (host.charAt(0) === "[") return "";
    return host;
  }

  function hostAllowed(url) {
    if (typeof url !== "string" || url.indexOf("https://") !== 0) return false;
    var host = hostOf(url);
    if (!host) return false;
    if (host === "aisharedresponsibility.com" || host.endsWith(".aisharedresponsibility.com")) return false;
    for (var i = 0; i < ALLOWED_HOSTS.length; i++) {
      var allowed = ALLOWED_HOSTS[i];
      if (host === allowed || host.endsWith("." + allowed)) return true;
    }
    return false;
  }

  function siteEntryUrl(threat) {
    var source = threat && threat.source;
    var entry = threat && threat.site_entry;
    if (!source || source.link_mode !== "site-entry-labelled") return null;
    if (!entry || entry.kind !== "attack-inventory-anchor" || typeof entry.path !== "string") return null;
    var match = SITE_ENTRY_PATH.exec(entry.path);
    if (!match || match[1] !== String(threat.id || "")) return null;
    return SITE_ORIGIN + entry.path;
  }

  function linkUrl(threat) {
    var site = siteEntryUrl(threat);
    if (site) return site;
    var source = threat && threat.source;
    if (!source) return null;
    if (source.link_mode !== "link" && source.link_mode !== "link-labelled") return null;
    if (!hostAllowed(source.url)) return null;
    return source.url;
  }

  function sourceKey(threat) {
    var source = threat && threat.source;
    if (source && source.link_mode === "site-entry-labelled") return SITE_SOURCE_KEY;
    return linkUrl(threat);
  }

  function tagText(threat) {
    var source = threat && threat.source;
    if (!source) return "";
    if (source.link_mode === "unlinked-labelled" || source.link_mode === "site-entry-labelled") return TAG_DRAFT;
    if (source.link_mode === "link-labelled") return TAG_LABELLED;
    return "";
  }

  function piece(text, size, color, url, raise) {
    return {
      text: text,
      size: size,
      style: "normal",
      color: color,
      url: url || null,
      raise: raise || 0
    };
  }

  function pushPhrase(tokens, text, size, color, url, raise) {
    var match;
    var re = /\s+|\S+/g;
    while ((match = re.exec(text))) {
      tokens.push(piece(match[0], size, color, url, raise));
    }
  }

  function tokensFor(threat, number) {
    var url = linkUrl(threat);
    var tag = tagText(threat);
    var color = url ? LINK_RGB : NAME_RGB;
    var tokens = [];
    pushPhrase(tokens, threat.name || "", 8, NAME_RGB, null, 0);
    if (tag) {
      tokens.push(piece(" ", 8, NAME_RGB, null, 0));
      pushPhrase(tokens, tag, 8, TAG_RGB, null, 0);
    }
    tokens.push(piece(" (", 8, NAME_RGB, null, 0));
    var id = String(threat.id == null ? "" : threat.id);
    for (var i = 0; i < id.length; i++) {
      tokens.push(piece(id.charAt(i), 8, color, url, 0));
    }
    tokens.push(piece(")", 8, NAME_RGB, null, 0));
    if (url && number) {
      tokens.push(piece(String(number), 6, LINK_RGB, null, 3));
    }
    return tokens;
  }

  function sameLook(a, b) {
    return a.url === b.url && a.size === b.size && a.raise === b.raise &&
      a.style === b.style &&
      a.color[0] === b.color[0] && a.color[1] === b.color[1] && a.color[2] === b.color[2];
  }

  function mergeLine(pieces) {
    var out = [];
    pieces.forEach(function (p) {
      var prev = out[out.length - 1];
      if (prev && sameLook(prev, p)) {
        prev.text += p.text;
        prev.width += p.width;
      } else {
        out.push({
          text: p.text,
          size: p.size,
          style: p.style,
          color: p.color,
          url: p.url,
          raise: p.raise,
          width: p.width
        });
      }
    });
    return out;
  }

  function whitespaceOnly(text) {
    for (var i = 0; i < text.length; i++) {
      if (text.charAt(i) !== " " && text.charAt(i) !== "\t") return false;
    }
    return true;
  }

  function layoutThreat(threat, measure, maxWidth, number) {
    var tokens = tokensFor(threat, number);
    var atoms = [];
    tokens.forEach(function (token) {
      var width = measure(token.text, token.size, token.style);
      if (width <= maxWidth || token.text.length <= 1) {
        atoms.push(Object.assign({ width: width }, token));
        return;
      }
      for (var i = 0; i < token.text.length; i++) {
        var ch = token.text.charAt(i);
        atoms.push(Object.assign({}, token, {
          text: ch,
          width: measure(ch, token.size, token.style)
        }));
      }
    });
    var lines = [];
    var line = [];
    var used = 0;
    function pushLine() {
      if (!line.length) return;
      lines.push(mergeLine(line));
      line = [];
      used = 0;
    }
    atoms.forEach(function (atom) {
      if (whitespaceOnly(atom.text) && !line.length) return;
      if (line.length && used + atom.width > maxWidth) pushLine();
      if (whitespaceOnly(atom.text) && !line.length) return;
      line.push(atom);
      used += atom.width;
    });
    pushLine();
    return lines;
  }

  function drawThreat(doc, threat, x, y, maxWidth, lineH, number, ensure) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    var bullet = "\u2022 ";
    var bulletW = doc.getTextWidth(bullet);
    var contentWidth = Math.max(24, maxWidth - bulletW);
    var lines = layoutThreat(threat, function (text, size, style) {
      doc.setFont("helvetica", style || "normal");
      doc.setFontSize(size);
      return doc.getTextWidth(text);
    }, contentWidth, number);
    var savedWidth = typeof doc.getLineWidth === "function" ? doc.getLineWidth() : null;
    lines.forEach(function (pieces, idx) {
      if (typeof ensure === "function") y = ensure(y, lineH);
      var cursor = x;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(NAME_RGB[0], NAME_RGB[1], NAME_RGB[2]);
      if (idx === 0) doc.text(bullet, cursor, y);
      cursor += bulletW;
      pieces.forEach(function (p) {
        doc.setFont("helvetica", p.style || "normal");
        doc.setFontSize(p.size);
        doc.setTextColor(p.color[0], p.color[1], p.color[2]);
        var baseline = y - (p.raise || 0);
        doc.text(p.text, cursor, baseline);
        if (p.url) {
          doc.setDrawColor(p.color[0], p.color[1], p.color[2]);
          doc.setLineWidth(0.6);
          doc.line(cursor, baseline + 1, cursor + p.width, baseline + 1);
          var lh = doc.internal.getLineHeight() / doc.internal.scaleFactor;
          doc.link(cursor, baseline + 0.2 * lh - lh, p.width, lh, { url: p.url });
        }
        cursor += p.width;
      });
      y += lineH;
    });
    if (savedWidth != null && typeof doc.setLineWidth === "function") doc.setLineWidth(savedWidth);
    doc.setTextColor(NAME_RGB[0], NAME_RGB[1], NAME_RGB[2]);
    return y;
  }

  return {
    LINK_RGB: LINK_RGB,
    TAG_RGB: TAG_RGB,
    NAME_RGB: NAME_RGB,
    LEGEND_LINE: LEGEND_LINE,
    LEGEND_ACRONYMS: LEGEND_ACRONYMS,
    TAG_DRAFT: TAG_DRAFT,
    TAG_LABELLED: TAG_LABELLED,
    SITE_ORIGIN: SITE_ORIGIN,
    SITE_SOURCE_KEY: SITE_SOURCE_KEY,
    SITE_SOURCES_LINE: SITE_SOURCES_LINE,
    contrastOnWhite: contrastOnWhite,
    siteEntryUrl: siteEntryUrl,
    sourceKey: sourceKey,
    hostAllowed: hostAllowed,
    linkUrl: linkUrl,
    tagText: tagText,
    layoutThreat: layoutThreat,
    drawThreat: drawThreat
  };
});
