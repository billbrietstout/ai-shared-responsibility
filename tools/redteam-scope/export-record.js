/* Shared Red Team scoping record for PDF, Word, Markdown, and CSV.
   The PDF drawer and the other downloads read this model, so the fields
   stay in one order. The legend and Sources lines live here. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.SrfRedteamExport = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var DRAFT_TAG = "(site draft ID, no official source)";
  var LEGEND_LINE = "Linked IDs open the original source. Full addresses are listed under Sources at the end.";
  var LEGEND_ACRONYMS = "Shared Responsibility Framework (SRF). Site Identifier (ID) (site-defined risk): the ID links to this site's own entry for it, not to an external standards body. Site label, source cited: an ID that this site named, based on the cited public source. OWASP GenAI Data Security (DSGAI) links open the catalog's main page.";
  var SITE_SOURCES_LINE = "Site entries for site-defined risks: https://aisharedresponsibility.com/framework/attack-inventory/ (each site ID opens its own entry).";
  var CSV_COLUMNS = [
    "Layer",
    "Layer name",
    "Tier",
    "Finding owner",
    "Authorization reference",
    "Notes",
    "Threat IDs",
    "Threat links"
  ];
  var TIER = {
    "customer-owned": { key: "testable", label: "Testable directly" },
    "shared": { key: "coordinate", label: "Authorization required" },
    "model-evaluation": { key: "coordinate", label: "Authorization required" },
    "N/A": { key: "out-of-scope", label: "Out of scope" }
  };
  var CONTROL_VERTICALS = {
    finance: true,
    healthcare: true,
    insurance: true,
    defense: true,
    "public-sector": true,
    manufacturing: true,
    common: true
  };
  var INDUSTRY_LABELS = {
    finance: "Financial services",
    healthcare: "Healthcare",
    insurance: "Insurance",
    "public-sector": "Public sector",
    defense: "Defense / DoD",
    manufacturing: "Manufacturing"
  };
  var HEADINGS = {
    inScope: "IN-SCOPE LAYERS (TESTED)",
    outScope: "OUT-OF-SCOPE / NOT TESTED LAYERS",
    rules: "RULES OF ENGAGEMENT / EXCLUSIONS",
    evidence: "EVIDENCE HANDLING NOTES",
    sources: "Sources",
    threats: "Threats from the crosswalk (in scope to test):"
  };
  var EMPTY_IN = "No in-scope layers are marked for testing.";
  var EMPTY_OUT = "Every layer is in scope for testing.";
  var EYEBROW = "AI RED TEAM SCOPING RECORD";

  function stripDraftTag(value) {
    return String(value == null ? "" : value).split(DRAFT_TAG).join("");
  }

  function layerDefault(layer, modelId) {
    var v = (layer.operating_models || {})[modelId];
    return v || "N/A";
  }

  function resolveSplitDefault(layer) {
    var split = layer.federated_consortium_split;
    if (!split) return "N/A";
    var sc = split.shared_commons;
    var sa = split.sovereign_assets;
    if (sc === "N/A" && sa) return "customer-owned";
    if (sc && sa) return "shared";
    return "N/A";
  }

  function effectiveLayerDefault(layer, modelId) {
    var def = layerDefault(layer, modelId);
    if (def === "split") return resolveSplitDefault(layer);
    return def;
  }

  function layerLabel(layer) {
    return layer.id === "L5" ? layer.name : layer.short;
  }

  function layerTier(layer, modelId) {
    return TIER[effectiveLayerDefault(layer, modelId)] || TIER["N/A"];
  }

  function suggestedOwnerType(def) {
    if (def === "customer-owned") return "customer";
    if (def === "N/A") return "na";
    return "other";
  }

  function resolveOwner(state, id) {
    var ls = (state.layers || {})[id] || {};
    if (ls.ownerType === "customer") return state.org || "(target org not named)";
    if (ls.ownerType === "provider") return state.vendor || "(provider not named)";
    if (ls.ownerType === "na") return "Not tested";
    if (ls.ownerType === "other") return ls.otherName || "(not named)";
    return "(not assigned)";
  }

  function layerUnresolved(state, layer) {
    var ls = (state.layers || {})[layer.id] || {};
    if (ls.ownerType === "na") return false;
    if (!ls.ownerType) return true;
    if (ls.ownerType === "customer") return !state.org;
    if (ls.ownerType === "provider") return !state.vendor;
    if (ls.ownerType === "other") return !(ls.otherName && String(ls.otherName).trim());
    return true;
  }

  function authMissing(state, layer, tierKey) {
    if (tierKey === "testable") return false;
    var ls = (state.layers || {})[layer.id] || {};
    if (ls.ownerType === "na") return false;
    return !(ls.authRef && String(ls.authRef).trim());
  }

  function controlVertical(controlId) {
    if (typeof controlId !== "string") return "";
    var parts = controlId.split(".");
    if (parts.length < 4 || parts[0] !== "srf" || parts[1] !== "control") return "";
    return parts[2];
  }

  function activeVertical(vertical) {
    var v = vertical ? String(vertical) : "";
    if (!v || v === "common" || !CONTROL_VERTICALS[v]) return "";
    return v;
  }

  function threatMatchesIndustry(threat, vertical) {
    var active = activeVertical(vertical);
    if (!active) return true;
    var controls = threat && threat.related_controls;
    if (!controls || !controls.length) return true;
    for (var i = 0; i < controls.length; i++) {
      var found = controlVertical(controls[i]);
      if (found === active || found === "common") return true;
    }
    return false;
  }

  function relevantThreats(threats, vertical, layerId) {
    var list = threats || [];
    return list.filter(function (t) {
      if (layerId && (t.affected_layers || []).indexOf(layerId) === -1) return false;
      return threatMatchesIndustry(t, vertical);
    });
  }

  function layerOutOfScope(state, layer, modelId) {
    var tier = layerTier(layer, modelId);
    var ls = (state.layers || {})[layer.id] || {};
    var ot = ls.ownerType;
    if (tier.key === "out-of-scope") return true;
    if (ot === "na" || ot === "not-tested" || ot === "out-of-scope") return true;
    return false;
  }

  function verticalLabel(v) {
    return INDUSTRY_LABELS[v] || v;
  }

  function federatedNote(layer, modelId) {
    if (modelId !== "Federated-Consortium") return "";
    var split = layer.federated_consortium_split;
    return split && split.note ? split.note : "";
  }

  function governanceFooter(generatedAt) {
    return "Generated " + generatedAt + " via aisharedresponsibility.com. Applies the CoSAI AI Shared Responsibility Framework accountability overlay to engagement scoping; methodology from the OWASP GenAI Red Teaming Guide and NIST AI 100-2. Governance artifact, not legal advice.";
  }

  function displayTag(links, threat) {
    if (!links || !threat) return "";
    var tag = links.tagText(threat) || "";
    if (tag === DRAFT_TAG || (links.TAG_DRAFT && tag === links.TAG_DRAFT)) return "";
    return stripDraftTag(tag);
  }

  function sourceNumberFor(links, sourceNumberByUrl, threat) {
    if (!links) return null;
    var url = links.linkUrl(threat);
    if (!url) return null;
    var key = links.sourceKey(threat);
    if (!key) return null;
    if (sourceNumberByUrl[key]) return sourceNumberByUrl[key];
    if (key === links.SITE_SOURCE_KEY) return null;
    return null;
  }

  function buildSources(links, inScope, threatsFor) {
    var sourceEntries = [];
    var sourceNumberByUrl = {};
    function registerSource(threat) {
      if (!links) return null;
      var url = links.linkUrl(threat);
      if (!url) return null;
      var key = links.sourceKey(threat);
      if (!key) return null;
      if (sourceNumberByUrl[key]) return sourceNumberByUrl[key];
      if (key === links.SITE_SOURCE_KEY) return null;
      var n = sourceEntries.length + 1;
      sourceNumberByUrl[key] = n;
      var source = threat.source || {};
      sourceEntries.push({
        n: n,
        url: url,
        publisher: source.authority || "",
        title: source.title || ""
      });
      return n;
    }
    var sawDraft = false;
    if (links) {
      inScope.forEach(function (layer) {
        threatsFor(layer.id).forEach(function (threat) {
          if ((threat.source || {}).link_mode === "site-entry-labelled") {
            sawDraft = true;
            return;
          }
          registerSource(threat);
        });
      });
      if (sawDraft && !sourceNumberByUrl[links.SITE_SOURCE_KEY]) {
        var n = sourceEntries.length + 1;
        sourceNumberByUrl[links.SITE_SOURCE_KEY] = n;
        sourceEntries.push({
          n: n,
          shared: true,
          line: SITE_SOURCES_LINE
        });
      }
    }
    sourceEntries.forEach(function (entry) {
      entry.text = entry.shared
        ? entry.n + ". " + entry.line
        : entry.n + ". " + entry.url + " " + entry.publisher + (entry.title ? ". " + entry.title : "") + ".";
    });
    return {
      sourceEntries: sourceEntries,
      numberFor: function (threat) {
        return sourceNumberFor(links, sourceNumberByUrl, threat);
      }
    };
  }

  function layerView(state, layer, includeThreats, threatsFor, links, numberFor) {
    var tier = layerTier(layer, state.model);
    var ls = (state.layers || {})[layer.id] || {};
    var warnings = [];
    if (authMissing(state, layer, tier.key)) {
      warnings.push("No authorization reference on file. Do not test this layer until one exists.");
    }
    if (layerUnresolved(state, layer)) warnings.push("Unresolved: name one finding owner.");
    var threatViews = [];
    if (includeThreats) {
      threatsFor(layer.id).forEach(function (threat) {
        threatViews.push({
          threat: threat,
          name: threat.name || "",
          id: String(threat.id == null ? "" : threat.id),
          tag: displayTag(links, threat),
          url: links ? links.linkUrl(threat) : null,
          number: numberFor(threat)
        });
      });
    }
    var fedNote = federatedNote(layer, state.model);
    return {
      id: layer.id,
      layer: layer,
      tier: tier,
      owner: resolveOwner(state, layer.id),
      unresolved: layerUnresolved(state, layer),
      missAuth: authMissing(state, layer, tier.key),
      headerLine: layerLabel(layer) + " \u00b7 " + tier.label,
      authRef: ls.authRef || "",
      authLine: ls.authRef ? "Authorization reference: " + ls.authRef : "",
      fedNote: fedNote,
      warnings: warnings,
      threats: threatViews,
      name: layerLabel(layer)
    };
  }

  function notesText(view) {
    var parts = [];
    if (view.fedNote) parts.push(view.fedNote);
    view.warnings.forEach(function (warning) { parts.push(warning); });
    return parts.join("\n");
  }

  function rowFromView(view) {
    var row = {};
    row.Layer = view.id;
    row["Layer name"] = view.name;
    row.Tier = view.tier.label;
    row["Finding owner"] = view.owner;
    row["Authorization reference"] = view.authRef || "";
    row.Notes = notesText(view);
    row["Threat IDs"] = view.threats.map(function (tv) { return tv.id; }).join("\n");
    row["Threat links"] = view.threats.map(function (tv) { return tv.url || ""; }).join("\n");
    return row;
  }

  function fieldRows(view) {
    var rows = [
      ["Layer", view.id],
      ["Name and tier", view.headerLine],
      ["Finding owner", view.owner]
    ];
    if (view.authLine) rows.push(["Authorization reference", view.authLine]);
    if (view.fedNote) rows.push(["Note", view.fedNote]);
    view.warnings.forEach(function (warning) {
      rows.push(["Warning", warning]);
    });
    return rows;
  }

  function pushLayerBlocks(blocks, view) {
    blocks.push({ type: "layerHeading", text: view.id });
    blocks.push({ type: "fieldTable", rows: fieldRows(view) });
    if (view.threats.length) {
      blocks.push({ type: "threatHeading", text: HEADINGS.threats });
      view.threats.forEach(function (tv) {
        blocks.push({ type: "threat", threat: tv });
      });
    }
  }

  function buildExportModel(ctx) {
    var state = ctx.state || {};
    var layers = ctx.layers || [];
    var models = ctx.models || [];
    var threats = ctx.threats || [];
    var links = ctx.links || null;
    var generatedAt = ctx.generatedAt || "";
    var modelRow = null;
    for (var i = 0; i < models.length; i++) {
      if (models[i].id === state.model) modelRow = models[i];
    }
    var metaPairs = [
      ["Target org", state.org || "None"],
      ["Testing party", state.testers || "None"],
      ["Provider", state.vendor || "None"],
      ["Operating model", modelRow ? modelRow.name : (state.model || "None")],
      ["Industry", state.vertical ? verticalLabel(state.vertical) : "General"]
    ];
    if (state.autonomy) metaPairs.push(["Autonomy", state.autonomy]);
    if (state.window) metaPairs.push(["Window", state.window]);

    var inScope = [];
    var outScope = [];
    var unresolvedCount = 0;
    var missingAuthCount = 0;
    layers.forEach(function (layer) {
      var tier = layerTier(layer, state.model);
      if (layerUnresolved(state, layer)) unresolvedCount++;
      if (authMissing(state, layer, tier.key)) missingAuthCount++;
      if (layerOutOfScope(state, layer, state.model)) outScope.push(layer);
      else inScope.push(layer);
    });

    function threatsFor(layerId) {
      return relevantThreats(threats, state.vertical, layerId);
    }
    var sources = buildSources(links, inScope, threatsFor);
    var inScopeViews = inScope.map(function (layer) {
      return layerView(state, layer, true, threatsFor, links, sources.numberFor);
    });
    var outScopeViews = outScope.map(function (layer) {
      return layerView(state, layer, false, threatsFor, links, sources.numberFor);
    });
    var byId = {};
    inScopeViews.concat(outScopeViews).forEach(function (view) { byId[view.id] = view; });

    var showThreatLegend = !!(links && inScopeViews.some(function (view) {
      return view.threats.length > 0;
    }));
    var problemCount = unresolvedCount + missingAuthCount;
    var bannerText = problemCount
      ? unresolvedCount + " layer" + (unresolvedCount === 1 ? "" : "s") + " with no named finding owner, " +
        missingAuthCount + " with no authorization reference. Do not begin testing until both are resolved."
      : "Every layer has a named finding owner and, where required, an authorization reference on file.";
    var title = state.system || "Untitled engagement";
    var authorizationLine = "AUTHORIZATION:  " + (state.decision || "Not decided").toUpperCase();
    var rows = inScopeViews.concat(outScopeViews).map(rowFromView);
    var blocks = [];
    blocks.push({ type: "eyebrow", text: EYEBROW });
    blocks.push({ type: "title", text: title });
    blocks.push({ type: "metaTable", rows: metaPairs });
    blocks.push({ type: "heading", text: HEADINGS.inScope });
    if (!inScopeViews.length) {
      blocks.push({ type: "paragraph", text: EMPTY_IN });
    } else {
      if (showThreatLegend) {
        blocks.push({ type: "paragraph", text: LEGEND_LINE });
        blocks.push({ type: "paragraph", text: LEGEND_ACRONYMS });
      }
      inScopeViews.forEach(function (view) { pushLayerBlocks(blocks, view); });
    }
    blocks.push({ type: "heading", text: HEADINGS.outScope });
    if (!outScopeViews.length) {
      blocks.push({ type: "paragraph", text: EMPTY_OUT });
    } else {
      outScopeViews.forEach(function (view) { pushLayerBlocks(blocks, view); });
    }
    if (state.gaps) {
      blocks.push({ type: "heading", text: HEADINGS.rules });
      blocks.push({ type: "paragraph", text: state.gaps });
    }
    if (state.evidenceNotes) {
      blocks.push({ type: "heading", text: HEADINGS.evidence });
      blocks.push({ type: "paragraph", text: state.evidenceNotes });
    }
    blocks.push({ type: "paragraph", text: authorizationLine });
    blocks.push({ type: "paragraph", text: "Authorizer: " + (state.approver || "________________________") });
    blocks.push({ type: "paragraph", text: "Date: " + (state.date || "__________") });
    if (state.review) blocks.push({ type: "paragraph", text: "Re-scope by: " + state.review });
    blocks.push({ type: "paragraph", text: bannerText });
    if (sources.sourceEntries.length) {
      blocks.push({ type: "heading", text: HEADINGS.sources });
      sources.sourceEntries.forEach(function (entry) {
        blocks.push({ type: "paragraph", text: entry.text });
      });
    }
    var footer = governanceFooter(generatedAt);
    blocks.push({ type: "footer", text: footer });

    return {
      eyebrow: EYEBROW,
      title: title,
      metaPairs: metaPairs,
      inScope: inScope,
      outScope: outScope,
      inScopeViews: inScopeViews,
      outScopeViews: outScopeViews,
      byId: byId,
      showThreatLegend: showThreatLegend,
      legendLine: LEGEND_LINE,
      legendAcronyms: LEGEND_ACRONYMS,
      sourceEntries: sources.sourceEntries,
      unresolvedCount: unresolvedCount,
      missingAuthCount: missingAuthCount,
      problemCount: problemCount,
      bannerText: bannerText,
      headings: HEADINGS,
      emptyInScope: EMPTY_IN,
      emptyOutScope: EMPTY_OUT,
      gaps: state.gaps || "",
      evidenceNotes: state.evidenceNotes || "",
      authorizationLine: authorizationLine,
      authorizerDisplay: state.approver || "________________________",
      dateDisplay: state.date || "__________",
      review: state.review || "",
      footer: footer,
      generatedAt: generatedAt,
      rows: rows,
      csvColumns: CSV_COLUMNS,
      blocks: blocks
    };
  }

  function csvField(value) {
    var s = stripDraftTag(value);
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function renderCsv(model) {
    var lines = [CSV_COLUMNS.map(csvField).join(",")];
    (model.rows || []).forEach(function (row) {
      lines.push(CSV_COLUMNS.map(function (column) {
        return csvField(row[column]);
      }).join(","));
    });
    return "\uFEFF" + lines.join("\r\n") + "\r\n";
  }

  function mdCell(value) {
    return stripDraftTag(value).replace(/\|/g, "\\|").replace(/\r\n/g, "\n").replace(/\n/g, "<br>");
  }

  function mdTable(rows) {
    var lines = ["| Field | Value |", "| --- | --- |"];
    rows.forEach(function (row) {
      lines.push("| " + mdCell(row[0]) + " | " + mdCell(row[1]) + " |");
    });
    return lines.join("\n");
  }

  function threatMarkdown(tv) {
    var tag = tv.tag ? " " + tv.tag : "";
    var idPart = tv.url ? "[" + tv.id + "](" + tv.url + ")" : tv.id;
    var line = "\u2022 " + (tv.name || "") + tag + " (" + idPart + ")";
    if (tv.number) line += "<sup>" + tv.number + "</sup>";
    return line;
  }

  function renderMarkdown(model) {
    var lines = [];
    (model.blocks || []).forEach(function (block) {
      if (block.type === "eyebrow") {
        lines.push(block.text);
        lines.push("");
      } else if (block.type === "title") {
        lines.push("# " + String(block.text).replace(/\r?\n/g, " "));
        lines.push("");
      } else if (block.type === "heading") {
        lines.push("## " + block.text);
        lines.push("");
      } else if (block.type === "layerHeading") {
        lines.push("### " + block.text);
        lines.push("");
      } else if (block.type === "threatHeading") {
        lines.push(block.text);
        lines.push("");
      } else if (block.type === "paragraph" || block.type === "footer") {
        lines.push(block.text);
        lines.push("");
      } else if (block.type === "metaTable" || block.type === "fieldTable") {
        lines.push(mdTable(block.rows));
        lines.push("");
      } else if (block.type === "threat") {
        lines.push(threatMarkdown(block.threat));
      }
    });
    return stripDraftTag(lines.join("\n"));
  }

  function xmlEscape(value) {
    return stripDraftTag(value)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function wRun(text, opts) {
    opts = opts || {};
    var props = [];
    if (opts.link) props.push("<w:rStyle w:val=\"Hyperlink\"/>");
    if (opts.bold) props.push("<w:b/>");
    if (opts.italic) props.push("<w:i/>");
    if (opts.sup) props.push("<w:vertAlign w:val=\"superscript\"/>");
    if (opts.size) {
      props.push("<w:sz w:val=\"" + opts.size + "\"/>");
      props.push("<w:szCs w:val=\"" + opts.size + "\"/>");
    }
    var rPr = props.length ? "<w:rPr>" + props.join("") + "</w:rPr>" : "";
    var raw = String(text == null ? "" : text);
    var space = /^\s|\s$/.test(raw) ? " xml:space=\"preserve\"" : "";
    return "<w:r>" + rPr + "<w:t" + space + ">" + xmlEscape(raw) + "</w:t></w:r>";
  }

  function wTextRuns(text, opts) {
    var parts = String(text == null ? "" : text).split("\n");
    var xml = "";
    parts.forEach(function (part, index) {
      if (index > 0) xml += "<w:r><w:br/></w:r>";
      xml += wRun(part, opts);
    });
    return xml;
  }

  function wParagraph(inner, style) {
    var pPr = style ? "<w:pPr><w:pStyle w:val=\"" + style + "\"/></w:pPr>" : "";
    return "<w:p>" + pPr + inner + "</w:p>";
  }

  function wTable(rows) {
    var edges = ["top", "left", "bottom", "right", "insideH", "insideV"];
    var borders = edges.map(function (edge) {
      return "<w:" + edge + " w:val=\"single\" w:sz=\"4\" w:space=\"0\" w:color=\"D0D5DD\"/>";
    }).join("");
    var xml = "<w:tbl><w:tblPr><w:tblW w:w=\"0\" w:type=\"auto\"/><w:tblBorders>" + borders + "</w:tblBorders></w:tblPr>";
    rows.forEach(function (row) {
      xml += "<w:tr>";
      row.forEach(function (cell, index) {
        xml += "<w:tc><w:p>" + wTextRuns(cell, index === 0 ? { bold: true } : null) + "</w:p></w:tc>";
      });
      xml += "</w:tr>";
    });
    xml += "</w:tbl>";
    return xml;
  }

  var STYLES_XML = [
    "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>",
    "<w:styles xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\">",
    "<w:style w:type=\"paragraph\" w:default=\"1\" w:styleId=\"Normal\"><w:name w:val=\"Normal\"/><w:qFormat/>",
    "<w:rPr><w:sz w:val=\"22\"/><w:szCs w:val=\"22\"/></w:rPr></w:style>",
    "<w:style w:type=\"paragraph\" w:styleId=\"Heading1\"><w:name w:val=\"heading 1\"/><w:basedOn w:val=\"Normal\"/>",
    "<w:uiPriority w:val=\"9\"/><w:qFormat/><w:pPr><w:outlineLvl w:val=\"0\"/></w:pPr>",
    "<w:rPr><w:b/><w:sz w:val=\"36\"/><w:szCs w:val=\"36\"/></w:rPr></w:style>",
    "<w:style w:type=\"paragraph\" w:styleId=\"Heading2\"><w:name w:val=\"heading 2\"/><w:basedOn w:val=\"Normal\"/>",
    "<w:uiPriority w:val=\"9\"/><w:qFormat/><w:pPr><w:outlineLvl w:val=\"1\"/></w:pPr>",
    "<w:rPr><w:b/><w:sz w:val=\"28\"/><w:szCs w:val=\"28\"/></w:rPr></w:style>",
    "<w:style w:type=\"paragraph\" w:styleId=\"Heading3\"><w:name w:val=\"heading 3\"/><w:basedOn w:val=\"Normal\"/>",
    "<w:uiPriority w:val=\"9\"/><w:qFormat/><w:pPr><w:outlineLvl w:val=\"2\"/></w:pPr>",
    "<w:rPr><w:b/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/></w:rPr></w:style>",
    "<w:style w:type=\"character\" w:styleId=\"Hyperlink\"><w:name w:val=\"Hyperlink\"/>",
    "<w:rPr><w:color w:val=\"003366\"/><w:u w:val=\"single\"/></w:rPr></w:style>",
    "</w:styles>"
  ].join("");

  function renderDocx(model, fflateLib) {
    var lib = fflateLib;
    if (!lib && typeof fflate !== "undefined") lib = fflate;
    if (!lib || typeof lib.zipSync !== "function" || typeof lib.strToU8 !== "function") {
      throw new Error("Zip library is not loaded");
    }
    var linkRels = {};
    function relFor(url) {
      if (linkRels[url]) return linkRels[url];
      var id = "rId" + (Object.keys(linkRels).length + 2);
      linkRels[url] = id;
      return id;
    }
    var body = [];
    (model.blocks || []).forEach(function (block) {
      if (block.type === "eyebrow") {
        body.push(wParagraph(wRun(block.text, { bold: true, size: 16 }), null));
      } else if (block.type === "title") {
        body.push(wParagraph(wTextRuns(block.text, { bold: true }), "Heading1"));
      } else if (block.type === "heading") {
        body.push(wParagraph(wRun(block.text, { bold: true }), "Heading2"));
      } else if (block.type === "layerHeading") {
        body.push(wParagraph(wRun(block.text, { bold: true }), "Heading3"));
      } else if (block.type === "threatHeading") {
        body.push(wParagraph(wRun(block.text, { bold: true, size: 20 }), null));
      } else if (block.type === "paragraph" || block.type === "footer") {
        body.push(wParagraph(wTextRuns(block.text), null));
      } else if (block.type === "metaTable" || block.type === "fieldTable") {
        body.push(wTable(block.rows));
      } else if (block.type === "threat") {
        var tv = block.threat;
        var lead = "\u2022 " + (tv.name || "") + (tv.tag ? " " + tv.tag : "") + " (";
        var inner = wRun(lead);
        if (tv.url) {
          inner += "<w:hyperlink r:id=\"" + relFor(tv.url) + "\">" + wRun(tv.id, { link: true }) + "</w:hyperlink>";
        } else {
          inner += wRun(tv.id);
        }
        inner += wRun(")");
        if (tv.number) inner += wRun(String(tv.number), { sup: true, size: 16 });
        body.push(wParagraph(inner, null));
      }
    });
    body.push("<w:sectPr><w:pgSz w:w=\"12240\" w:h=\"15840\"/><w:pgMar w:top=\"1080\" w:right=\"1080\" w:bottom=\"1080\" w:left=\"1080\" w:header=\"720\" w:footer=\"720\" w:gutter=\"0\"/></w:sectPr>");
    var documentXml = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>" +
      "<w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\">" +
      "<w:body>" + stripDraftTag(body.join("")) + "</w:body></w:document>";
    var relXml = ["<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>",
      "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">",
      "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/>"];
    Object.keys(linkRels).forEach(function (url) {
      relXml.push("<Relationship Id=\"" + linkRels[url] + "\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink\" Target=\"" + xmlEscape(url) + "\" TargetMode=\"External\"/>");
    });
    relXml.push("</Relationships>");
    var contentTypes = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>" +
      "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">" +
      "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>" +
      "<Default Extension=\"xml\" ContentType=\"application/xml\"/>" +
      "<Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/>" +
      "<Override PartName=\"/word/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml\"/>" +
      "</Types>";
    var rootRels = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>" +
      "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">" +
      "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"word/document.xml\"/>" +
      "</Relationships>";
    var files = {};
    files["[Content_Types].xml"] = lib.strToU8(contentTypes);
    files["_rels/.rels"] = lib.strToU8(rootRels);
    files["word/document.xml"] = lib.strToU8(documentXml);
    files["word/styles.xml"] = lib.strToU8(STYLES_XML);
    files["word/_rels/document.xml.rels"] = lib.strToU8(relXml.join(""));
    return lib.zipSync(files);
  }

  return {
    DRAFT_TAG: DRAFT_TAG,
    LEGEND_LINE: LEGEND_LINE,
    LEGEND_ACRONYMS: LEGEND_ACRONYMS,
    SITE_SOURCES_LINE: SITE_SOURCES_LINE,
    CSV_COLUMNS: CSV_COLUMNS,
    HEADINGS: HEADINGS,
    layerDefault: layerDefault,
    effectiveLayerDefault: effectiveLayerDefault,
    layerLabel: layerLabel,
    layerTier: layerTier,
    suggestedOwnerType: suggestedOwnerType,
    resolveOwner: resolveOwner,
    layerUnresolved: layerUnresolved,
    authMissing: authMissing,
    activeVertical: activeVertical,
    relevantThreats: relevantThreats,
    layerOutOfScope: layerOutOfScope,
    verticalLabel: verticalLabel,
    federatedNote: federatedNote,
    governanceFooter: governanceFooter,
    buildExportModel: buildExportModel,
    renderMarkdown: renderMarkdown,
    renderCsv: renderCsv,
    renderDocx: renderDocx,
    csvField: csvField,
    stripDraftTag: stripDraftTag
  };
});
