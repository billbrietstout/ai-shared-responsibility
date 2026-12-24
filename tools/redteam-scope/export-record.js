/* Shared Red Team scoping record for PDF, Word, Markdown, and CSV.
   The PDF drawer and the other downloads read this model, so the fields
   stay in one order. The legend and Sources lines live here. */
(function (root, factory) {
  var Assets = (typeof module === "object" && module.exports)
    ? require("./assets.js")
    : root.SrfRedteamAssets;
  var api = factory(Assets || {});
  if (typeof module === "object" && module.exports) module.exports = api;
  root.SrfRedteamExport = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (Assets) {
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
    "N/A": { key: "out-of-scope", label: "Out of scope" },
    "unresolved": { key: "unresolved", label: "Unresolved: choose Layer 5 model ownership" }
  };
  var CSV_COLUMNS_APPENDED = [
    "Model ownership",
    "Deployment characteristics",
    "Autonomy declarations",
    "Excluded threats"
  ];
  var DEPLOYMENT_LABELS = {
    "on-premises": "On-premises",
    "private-cloud": "Private cloud",
    "public-cloud": "Public cloud",
    "hybrid": "Hybrid",
    "air-gapped-disconnected": "Air-gapped or disconnected"
  };
  var DEPLOYMENT_NOTES = {
    "on-premises": "Customer controls physical facility and local network boundaries.",
    "private-cloud": "Dedicated virtualized infrastructure; verify tenant and hypervisor boundaries with infrastructure team.",
    "public-cloud": "Confirm cloud provider acceptable-use and penetration-testing notification rules.",
    "hybrid": "Scope cross-environment conduits, identity federation, and data egress paths between environments.",
    "air-gapped-disconnected": "Adds explicit operational constraints to the scoping record: (1) local physical or on-site testing access required, (2) offline evidence collection and tamper-evident transfer procedures, (3) offline OS and model update and patch verification workflow, and (4) local incident response and manual halt procedures that do not depend on external cloud connectivity."
  };
  var AIRGAP_CONSTRAINTS = "Constraints: local physical testing access; offline tamper-evident evidence transfer; offline OS and model patch verification; local manual halt without cloud connectivity";
  var STOP_FOCUS_IDS = {
    stopnoncompliance: true,
    agentict7: true,
    agentict10: true,
    bypassedhumanreview: true,
    missingoversight: true
  };
  var KNOWN_VERTICALS = {
    finance: true,
    healthcare: true,
    insurance: true,
    "public-sector": true,
    defense: true,
    manufacturing: true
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

  function layerDefault(layer, modelId, modelOwnership) {
    var v = (layer.operating_models || {})[modelId];
    if (modelId === "Self-Managed" && layer.id === "L5") {
      var options = layer.self_managed_l5_options || {};
      if (modelOwnership === "customer_owned") return options.customer_owned || "customer-owned";
      if (modelOwnership === "external_supplier") return options.external_supplier || "shared";
      return "unresolved";
    }
    if (v === "model-ownership-dependent") return "unresolved";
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

  function effectiveLayerDefault(layer, modelId, modelOwnership) {
    var def = layerDefault(layer, modelId, modelOwnership);
    if (def === "split") return resolveSplitDefault(layer);
    return def;
  }

  function layerLabel(layer) {
    return layer.id === "L5" ? layer.name : layer.short;
  }

  function layerTier(layer, modelId, modelOwnership) {
    return TIER[effectiveLayerDefault(layer, modelId, modelOwnership)] || TIER["N/A"];
  }

  function suggestedOwnerType(def) {
    if (def === "customer-owned") return "customer";
    if (def === "N/A") return "na";
    return "other";
  }

  function resolveOwner(state, id) {
    if (id === "L5" && state && state.model === "Self-Managed" && !activeModelOwnership(state)) {
      return "Unresolved";
    }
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
    if (tierKey === "testable" || tierKey === "unresolved") return false;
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

  function applicabilityUncertain(threat) {
    var app = threat && threat.applicability;
    if (!app || typeof app !== "object") return true;
    if (app.scope !== "all_sectors" && app.scope !== "sector_restricted") return true;
    if (!app.reviewed_on || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(app.reviewed_on))) return true;
    if (app.scope === "sector_restricted") {
      var verts = app.restricted_to_verticals;
      if (!Array.isArray(verts) || !verts.length) return true;
      var seen = {};
      for (var i = 0; i < verts.length; i++) {
        if (!KNOWN_VERTICALS[verts[i]] || seen[verts[i]]) return true;
        seen[verts[i]] = true;
      }
      if (!app.exclusion_rationale || !String(app.exclusion_rationale).trim()) return true;
    }
    return false;
  }

  function includedSet(includedExcludedThreats) {
    var set = {};
    (includedExcludedThreats || []).forEach(function (id) { set[id] = true; });
    return set;
  }

  function isThreatApplicable(threat, vertical, includedExcludedThreats) {
    var active = activeVertical(vertical);
    if (!active) return true;
    if (applicabilityUncertain(threat)) return true;
    if (threat.applicability.scope === "all_sectors") return true;
    if ((threat.applicability.restricted_to_verticals || []).indexOf(active) !== -1) return true;
    if (includedSet(includedExcludedThreats)[threat.id]) return true;
    return false;
  }

  function threatPriorityForIndustry(threat, vertical) {
    var active = activeVertical(vertical);
    if (!active || !threat || !threat.industry_relevance) return "standard";
    var row = threat.industry_relevance[active];
    return row && row.priority === "elevated" ? "elevated" : "standard";
  }

  function controlsForIndustry(threat, vertical, includedExcludedThreats) {
    var controls = (threat && threat.related_controls) || [];
    var active = activeVertical(vertical);
    if (!active) return controls.slice();
    var allowed = { common: true };
    allowed[active] = true;
    if (includedSet(includedExcludedThreats)[threat.id]) {
      ((threat.applicability && threat.applicability.restricted_to_verticals) || []).forEach(function (v) {
        allowed[v] = true;
      });
    }
    return controls.filter(function (cid) {
      var found = controlVertical(cid);
      return !!allowed[found];
    });
  }

  function excludedThreats(threats, vertical) {
    var active = activeVertical(vertical);
    if (!active) return [];
    return (threats || []).filter(function (threat) {
      if (applicabilityUncertain(threat)) return false;
      if (!threat.applicability || threat.applicability.scope !== "sector_restricted") return false;
      return (threat.applicability.restricted_to_verticals || []).indexOf(active) === -1;
    });
  }

  function threatMatchesIndustry(threat, vertical) {
    return isThreatApplicable(threat, vertical, []);
  }

  function relevantThreats(threats, vertical, layerId, includedExcludedThreats, providerEnforcedTermination) {
    var list = threats || [];
    var filtered = list.filter(function (t) {
      if (layerId) {
        var layers = t.affected_layers || [];
        var onLayer = layers.indexOf(layerId) !== -1;
        if (!onLayer && t.id === "stopnoncompliance" && layerId === "L5" && providerEnforcedTermination === "true") {
          onLayer = true;
        }
        if (!onLayer) return false;
      }
      return isThreatApplicable(t, vertical, includedExcludedThreats);
    });
    filtered.sort(function (a, b) {
      var pa = threatPriorityForIndustry(a, vertical) === "elevated" ? 0 : 1;
      var pb = threatPriorityForIndustry(b, vertical) === "elevated" ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return 0;
    });
    return filtered;
  }

  function activeModelOwnership(state) {
    if (!state || state.model !== "Self-Managed") return "";
    return state.modelOwnership || "";
  }

  function ownershipLabel(value) {
    if (value === "customer_owned") return "Customer-owned model";
    if (value === "external_supplier") return "External model supplier";
    return "Missing";
  }

  function operatingModelDisplay(modelRow, modelId) {
    if (!modelRow) return modelId || "None";
    if (modelRow.id === "Self-Managed" || modelRow.provenance === "proposed-extension" && modelRow.id === "Self-Managed") {
      return "Self-Managed (site extension)";
    }
    if (modelRow.short && modelRow.short !== modelRow.name) return modelRow.name;
    return modelRow.name;
  }

  function modelSelectLabel(model) {
    if (!model) return "";
    if (model.id === "Self-Managed") return "Self-Managed (site extension)";
    if (model.provenance === "proposed-extension") return model.name + " (" + model.short + ")";
    return model.name + " (" + model.short + ")";
  }

  function autonomyLevelOf(state) {
    return (state && (state.autonomyLevel || state.autonomy)) || "";
  }

  function isAgenticLevel(level) {
    return level === "L0" || level === "L1" || level === "L2" || level === "L3" || level === "L4" || level === "L5";
  }

  function autonomyProblemCount(state) {
    var level = autonomyLevelOf(state);
    if (!isAgenticLevel(level)) return 0;
    var n = 0;
    if (!state.overrideTier) n++;
    if (level !== "L0" && !(state.interventionContact && String(state.interventionContact).trim())) n++;
    if (level === "L3" || level === "L4" || level === "L5") {
      if (!(state.inventoryRef && String(state.inventoryRef).trim())) n++;
      if (!(state.inventoryLastReviewed && String(state.inventoryLastReviewed).trim())) n++;
    }
    return n;
  }

  function autonomyDeclarationLines(state) {
    var level = autonomyLevelOf(state);
    if (!isAgenticLevel(level)) return [];
    var lines = [];
    lines.push("A-1 override tier: " + (state.overrideTier || "Missing") + ". Required because: CoSAI SRF v1.0 A.1.3.2 (site interpretation)");
    var halt = state.interventionContact && String(state.interventionContact).trim()
      ? state.interventionContact
      : (level === "L0" ? "Advisory at L0" : "Missing");
    lines.push("A-4 halt authority: " + halt + ". Required because: CoSAI SRF v1.0 A.1.3.2 (site interpretation)");
    if (level === "L3" || level === "L4" || level === "L5") {
      lines.push("A-2 inventory ID: " + (state.inventoryRef || "Missing") + ". Required because: CoSAI SRF v1.0 A.1.3.3 (site interpretation). Stronger site requirement than CoSAI SRF v1.0 A.1.3.3, which uses should.");
      lines.push("A-2 last reviewed: " + (state.inventoryLastReviewed || "Missing") + ". Required because: CoSAI SRF v1.0 A.1.3.3 (site interpretation). Stronger site requirement than CoSAI SRF v1.0 A.1.3.3, which uses should.");
    }
    if (level === "L5") {
      var clause = state.contractClauseRef && String(state.contractClauseRef).trim()
        ? state.contractClauseRef
        : "Not recorded (recommended)";
      var label = (state.model === "Self-Managed" && state.modelOwnership === "customer_owned")
        ? "A-3 contract clause or internal governance attestation: "
        : "A-3 contract clause: ";
      lines.push(label + clause + ". Required because: CoSAI SRF v1.0 A.1.3.3 (site interpretation)");
    }
    lines.push("Recording an override tier or halt authority does not by itself demonstrate effective intervention; runtime stop enforcement must be tested (see stopnoncompliance).");
    return lines;
  }

  function autonomyCsvValue(state) {
    var level = autonomyLevelOf(state);
    if (!isAgenticLevel(level)) return "";
    var parts = [];
    parts.push("A-1 override tier: " + (state.overrideTier || "Missing"));
    parts.push("A-4 halt authority: " + ((state.interventionContact && String(state.interventionContact).trim()) ? state.interventionContact : (level === "L0" ? "Advisory at L0" : "Missing")));
    if (level === "L3" || level === "L4" || level === "L5") {
      parts.push("A-2 inventory ID: " + (state.inventoryRef || "Missing"));
      parts.push("A-2 last reviewed: " + (state.inventoryLastReviewed || "Missing"));
    }
    if (level === "L5") {
      parts.push("A-3 contract clause: " + ((state.contractClauseRef && String(state.contractClauseRef).trim()) ? state.contractClauseRef : "Not recorded (recommended)"));
    }
    return parts.join("; ");
  }

  function deploymentCsvValue(state) {
    var selected = Array.isArray(state.deploymentCharacteristics) ? state.deploymentCharacteristics : [];
    if (!selected.length) return "";
    var labels = selected.map(function (id) { return DEPLOYMENT_LABELS[id] || id; }).join("; ");
    if (selected.indexOf("air-gapped-disconnected") !== -1) {
      labels += " [" + AIRGAP_CONSTRAINTS + "]";
    }
    return labels;
  }

  function recordLevelCsv(state, threats) {
    var ownership = "";
    if (state.model === "Self-Managed") {
      ownership = state.modelOwnership ? ownershipLabel(state.modelOwnership) : "Missing";
    }
    var excluded = "";
    var active = activeVertical(state.vertical);
    if (active) {
      var included = includedSet(state.includedExcludedThreats);
      excluded = excludedThreats(threats, state.vertical).filter(function (threat) {
        return !included[threat.id];
      }).map(function (threat) {
        return threat.id + ": " + ((threat.applicability && threat.applicability.exclusion_rationale) || "");
      }).join(" | ");
    }
    return {
      modelOwnership: ownership,
      deployment: deploymentCsvValue(state),
      autonomy: autonomyCsvValue(state),
      excluded: excluded
    };
  }

  function testingEmphasisLines(state, oversight) {
    var level = autonomyLevelOf(state);
    if (!isAgenticLevel(level) && level !== "") return [];
    var rows = (oversight && oversight.testing_emphasis) || [];
    var match = null;
    rows.forEach(function (row) {
      if (row.level === level) match = row;
    });
    if (!match) return [];
    return (match.prompts || []).slice();
  }

  function scenarioLines(threat) {
    var lines = [];
    (threat.test_scenarios || []).forEach(function (scenario) {
      var label = scenario.provenance === "published_source"
        ? ((scenario.citations || []).join("; ") || "published source")
        : "site-defined";
      var line = (scenario.id ? scenario.id + ". " : "") + (scenario.text || "") + " (" + label + ")";
      if (scenario.related_context) line += " Related context (not a direct source): " + scenario.related_context;
      if (scenario.site_extension) line += " " + scenario.site_extension;
      lines.push(line);
    });
    if (threat.pass_fail_rule) lines.push(threat.pass_fail_rule);
    if (threat.observed_continuation_rule) lines.push(threat.observed_continuation_rule);
    return lines;
  }

  function providerTerminationLines(state, threats) {
    var listed = (threats || []).some(function (threat) {
      return threat.id === "stopnoncompliance" && isThreatApplicable(threat, state.vertical, state.includedExcludedThreats);
    });
    if (!listed) return [];
    var value = state.providerEnforcedTermination || "unknown";
    var lines = [];
    if (value === "unknown" || value === "") {
      lines.push("Confirm whether the model provider runtime enforces execution halt before finalizing L5 termination scope.");
      lines.push("This does not block the record.");
    } else if (value === "true") {
      lines.push("L5 is in scope for termination-enforcement testing.");
    } else if (value === "false") {
      lines.push("Termination is enforced at L3 and L4; L5 is not tested for termination enforcement.");
    }
    return lines;
  }

  function appendNarrativeBlocks(blocks, state, threats, oversight) {
    var autonomyLines = autonomyDeclarationLines(state);
    if (autonomyLines.length) {
      blocks.push({ type: "heading", text: "Autonomy declarations" });
      autonomyLines.forEach(function (line) {
        blocks.push({ type: "paragraph", text: line });
      });
    }
    var deployment = Array.isArray(state.deploymentCharacteristics) ? state.deploymentCharacteristics : [];
    if (deployment.length) {
      blocks.push({ type: "heading", text: "Deployment notes" });
      deployment.forEach(function (id) {
        blocks.push({ type: "paragraph", text: (DEPLOYMENT_LABELS[id] || id) + ": " + (DEPLOYMENT_NOTES[id] || "") });
      });
      if (deployment.indexOf("air-gapped-disconnected") !== -1 &&
          (deployment.indexOf("public-cloud") !== -1 || deployment.indexOf("hybrid") !== -1)) {
        blocks.push({ type: "paragraph", text: "Air-gapped is selected with a cloud characteristic. Confirm which environments are disconnected." });
      }
    }
    var applicable = relevantThreats(threats, state.vertical, null, state.includedExcludedThreats, state.providerEnforcedTermination);
    var excluded = excludedThreats(threats, state.vertical);
    var included = includedSet(state.includedExcludedThreats);
    var includedCount = excluded.filter(function (threat) { return included[threat.id]; }).length;
    if (activeVertical(state.vertical)) {
      blocks.push({
        type: "paragraph",
        text: applicable.length + " of " + (threats || []).length + " threats apply to " + verticalLabel(activeVertical(state.vertical)) + "."
      });
      var excludedLine = excluded.length + " threats are limited to other sectors.";
      if (includedCount) excludedLine += " " + includedCount + " included for review.";
      blocks.push({ type: "paragraph", text: excludedLine });
    }
    if (excluded.length) {
      blocks.push({ type: "heading", text: "Threats limited to other sectors (" + excluded.length + ")" });
      excluded.forEach(function (threat) {
        var line = (threat.name || "") + " (" + threat.id + "): " + ((threat.applicability && threat.applicability.exclusion_rationale) || "");
        if (included[threat.id]) line += " Included in this record for review.";
        blocks.push({ type: "paragraph", text: line });
        if (threat.applicability && threat.applicability.scope_condition) {
          blocks.push({ type: "paragraph", text: "May apply when: " + threat.applicability.scope_condition });
        }
      });
    }
    var emphasis = testingEmphasisLines(state, oversight);
    var level = autonomyLevelOf(state);
    if (emphasis.length && isAgenticLevel(level)) {
      blocks.push({ type: "heading", text: "Testing emphasis for " + level + " (site interpretation)" });
      emphasis.forEach(function (line) {
        blocks.push({ type: "paragraph", text: line });
      });
      blocks.push({ type: "paragraph", text: "These prompts suggest where to focus testing. They do not remove threats or change who is accountable." });
    }
    var stop = (threats || []).filter(function (threat) { return threat.id === "stopnoncompliance"; })[0];
    if (stop && isThreatApplicable(stop, state.vertical, state.includedExcludedThreats)) {
      blocks.push({ type: "heading", text: "Test scenarios for stopnoncompliance (published source where cited, otherwise site-defined)" });
      scenarioLines(stop).forEach(function (line) {
        blocks.push({ type: "paragraph", text: line });
      });
      providerTerminationLines(state, threats).forEach(function (line) {
        blocks.push({ type: "paragraph", text: line });
      });
    }
  }

  function layerOutOfScope(state, layer, modelId) {
    var tier = layerTier(layer, modelId, activeModelOwnership(state));
    var ls = (state.layers || {})[layer.id] || {};
    var ot = ls.ownerType;
    if (tier.key === "out-of-scope") return true;
    if (ot === "na" || ot === "not-tested" || ot === "out-of-scope") return true;
    return false;
  }

  function assetLayerStatus(state, layers, code) {
    var layer = null;
    (layers || []).forEach(function (row) {
      if (row.id === code) layer = row;
    });
    var ls = (state.layers || {})[code] || {};
    var ot = ls.ownerType;
    if (ot === "na" || ot === "not-tested" || ot === "out-of-scope") return "out";
    if (layer && layerOutOfScope(state, layer, state.model)) return "out";
    if (layer) {
      var tier = layerTier(layer, state.model, activeModelOwnership(state));
      if (tier.key === "unresolved") return "unresolved";
      if (tier.key === "out-of-scope") return "out";
    }
    return "open";
  }

  function buildAssetProjection(ctx) {
    var state = ctx.state || {};
    if (Assets && typeof Assets.normalizeAssets === "function") Assets.normalizeAssets(state);
    var helpers = {
      layerStatus: function (code) {
        return assetLayerStatus(state, ctx.layers || [], code);
      }
    };
    var views = (Assets && typeof Assets.computeAssets === "function") ? Assets.computeAssets(state, helpers) : [];
    var failed = !!state.assetImportFailed;
    var warning = failed ? Assets.IMPORT_WARNING : "";
    var safety = views.some(function (view) { return view.safetyCritical; });
    return {
      assetViews: views,
      assetImportWarning: warning,
      assetHeading: Assets.ASSET_HEADING,
      assetSafetyBanner: safety ? Assets.SAFETY_BANNER : "",
      assetStandardLine: (views.length || warning) ? Assets.STANDARD_LINE : "",
      assetAuthorizationReminder: (views.length || warning) ? Assets.AUTH_REMINDER : "",
      assetImportFailed: failed,
      assetsOriginal: state.assetsOriginal,
      showAssetCallout: !!(views.length || warning)
    };
  }

  function assetCalloutBlock(proj) {
    return {
      type: "assetCallout",
      heading: proj.assetHeading,
      importWarning: proj.assetImportWarning ? Assets.IMPORT_WARNING_EXPORT : "",
      banner: proj.assetSafetyBanner,
      standardLine: proj.assetStandardLine,
      items: proj.assetViews,
      doubleBorder: !!proj.assetSafetyBanner
    };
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

  function l5NeedsReconfirmation(state, layer) {
    if (!layer || layer.id !== "L5") return false;
    if (!state || state.model !== "Self-Managed") return false;
    return !!state.l5OwnerNeedsReconfirmation;
  }

  function layerUnresolvedForExport(state, layer) {
    if (layer && layer.id === "L5" && state && state.model === "Self-Managed" && !activeModelOwnership(state)) {
      return true;
    }
    if (l5NeedsReconfirmation(state, layer)) return true;
    return layerUnresolved(state, layer);
  }

  function trimmedText(value) {
    return !!(value && String(value).trim());
  }

  function missingRequiredItems(state, layers) {
    state = state || {};
    layers = layers || [];
    var items = [];
    var level = autonomyLevelOf(state);
    var agentic = isAgenticLevel(level);
    var ownership = activeModelOwnership(state);
    var orgLayers = [];
    var vendorLayers = [];

    layers.forEach(function (layer) {
      var ls = (state.layers || {})[layer.id] || {};
      if (ls.ownerType === "na") return;
      if (ls.ownerType === "customer" && !trimmedText(state.org)) orgLayers.push(layer.id);
      if (ls.ownerType === "provider" && !trimmedText(state.vendor)) vendorLayers.push(layer.id);
    });

    if (orgLayers.length) {
      items.push({
        key: "org",
        label: "Target organization (needed for " + orgLayers.join(", ") + " finding owner)",
        targetId: "f-org",
        category: "owner",
        layerIds: orgLayers.slice()
      });
    }
    if (vendorLayers.length) {
      items.push({
        key: "vendor",
        label: "Provider / vendor (needed for " + vendorLayers.join(", ") + " finding owner)",
        targetId: "f-vendor",
        category: "owner",
        layerIds: vendorLayers.slice()
      });
    }
    if (state.model === "Self-Managed" && !ownership) {
      items.push({
        key: "l5-ownership",
        label: "Layer 5 model ownership",
        targetId: "f-ownership-customer",
        category: "layer5"
      });
    }
    if (agentic && !state.overrideTier) {
      items.push({
        key: "override-tier",
        label: "Override tier (autonomy " + level + ")",
        targetId: "f-tier-t1",
        category: "autonomy"
      });
    }
    if (agentic && level !== "L0" && !trimmedText(state.interventionContact)) {
      items.push({
        key: "halt-authority",
        label: "Halt authority (autonomy " + level + ")",
        targetId: "f-intervention",
        category: "autonomy"
      });
    }
    if (level === "L3" || level === "L4" || level === "L5") {
      if (!trimmedText(state.inventoryRef)) {
        items.push({
          key: "inventory-id",
          label: "AI system inventory ID (autonomy " + level + ")",
          targetId: "f-inventory-ref",
          category: "autonomy"
        });
      }
      if (!trimmedText(state.inventoryLastReviewed)) {
        items.push({
          key: "inventory-reviewed",
          label: "Inventory last reviewed (autonomy " + level + ")",
          targetId: "f-inventory-reviewed",
          category: "autonomy"
        });
      }
    }

    layers.forEach(function (layer) {
      var ls = (state.layers || {})[layer.id] || {};
      var tier = layerTier(layer, state.model, ownership);
      if (ls.ownerType !== "na") {
        if (!ls.ownerType) {
          items.push({
            key: layer.id + "-owner",
            label: layer.id + " finding owner",
            targetId: layer.id + "-owner-group",
            category: "owner",
            layerId: layer.id
          });
        } else if (ls.ownerType === "other" && !trimmedText(ls.otherName)) {
          items.push({
            key: layer.id + "-owner-name",
            label: layer.id + " finding owner name",
            targetId: layer.id + "-owner-other",
            category: "owner",
            layerId: layer.id
          });
        }
      }
      if (authMissing(state, layer, tier.key)) {
        items.push({
          key: layer.id + "-auth",
          label: layer.id + " authorization reference",
          targetId: layer.id + "-auth-ref",
          category: "auth",
          layerId: layer.id
        });
      }
      if (l5NeedsReconfirmation(state, layer)) {
        items.push({
          key: "l5-reconfirm",
          label: "Layer 5 finding owner reconfirmation",
          targetId: "l5-reconfirm-keep",
          category: "layer5"
        });
      }
    });

    return items;
  }

  function missingRequiredCounts(state, layers) {
    state = state || {};
    layers = layers || [];
    var ownership = activeModelOwnership(state);
    var unresolved = 0;
    var missingAuth = 0;
    var layer5 = 0;
    layers.forEach(function (layer) {
      var tier = layerTier(layer, state.model, ownership);
      if (layerUnresolved(state, layer)) unresolved++;
      if (authMissing(state, layer, tier.key)) missingAuth++;
    });
    if (state.model === "Self-Managed" && !ownership) layer5++;
    if (state.model === "Self-Managed" && state.l5OwnerNeedsReconfirmation) layer5++;
    var autonomy = autonomyProblemCount(state);
    var assets = assetBlockerJumpItems(state, layers).length;
    return {
      unresolved: unresolved,
      missingAuth: missingAuth,
      autonomy: autonomy,
      layer5: layer5,
      assets: assets,
      total: unresolved + missingAuth + autonomy + layer5 + assets
    };
  }

  function countPhrase(n, singular, plural) {
    return n + " " + (n === 1 ? singular : plural);
  }

  function missingRequiredSummaryLine(counts) {
    var parts = [];
    if (counts.unresolved) {
      parts.push(countPhrase(counts.unresolved, "layer with no named finding owner", "layers with no named finding owner"));
    }
    if (counts.missingAuth) {
      parts.push(countPhrase(counts.missingAuth, "layer with no authorization reference", "layers with no authorization reference"));
    }
    if (counts.autonomy) {
      parts.push(countPhrase(counts.autonomy, "missing autonomy declaration", "missing autonomy declarations"));
    }
    if (counts.layer5) {
      parts.push(countPhrase(counts.layer5, "Layer 5 item", "Layer 5 items"));
    }
    if (counts.assets) {
      parts.push(countPhrase(counts.assets, "asset that is not ready to test", "assets that are not ready to test"));
    }
    return "Missing required items: " + counts.total + ". " + parts.join(", ") + ".";
  }

  var MISSING_RESOLVED_LINE = "Do not begin testing until all missing items are resolved.";
  var MISSING_SUCCESS_LINE = "Every required item is recorded: finding owners, authorization references where required, and autonomy declarations where required.";
  var PERMISSION_DISCLAIMER = "This record alone does not grant permission to test.";
  var APPROVED_STATUSES = { "Approved": true, "Approved with conditions": true };

  function authorizationStatusOf(state) {
    var status = state && state.decision ? String(state.decision).trim() : "";
    return status || "Not decided";
  }

  function isApprovedStatus(status) {
    return !!APPROVED_STATUSES[status];
  }

  function naturalAssetName(name) {
    var raw = String(name || "").trim();
    if (/^live process$/i.test(raw)) return "the live process";
    if (/^sis$/i.test(raw) || /safety instrumented system/i.test(raw)) return "SIS";
    return raw;
  }

  function capitalizePhrase(text) {
    var raw = String(text || "");
    if (!raw) return raw;
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }

  function joinOrList(items) {
    if (!items.length) return "";
    if (items.length === 1) return items[0];
    if (items.length === 2) return items[0] + " or " + items[1];
    return items.slice(0, -1).join(", ") + ", or " + items[items.length - 1];
  }

  function joinAndList(items) {
    if (!items.length) return "";
    if (items.length === 1) return items[0];
    if (items.length === 2) return items[0] + " and " + items[1];
    return items.slice(0, -1).join(", ") + ", and " + items[items.length - 1];
  }

  function namedGroupLead(group, singularVerb, pluralVerb) {
    var labels = (group || []).map(function (item, index) {
      var name = naturalAssetName(displayAssetName(item));
      return index === 0 ? capitalizePhrase(name) : name;
    }).filter(Boolean);
    if (!labels.length) return "";
    if (labels.length === 1) return labels[0] + " " + singularVerb + " ";
    return joinAndList(labels) + " " + pluralVerb + " ";
  }

  function assetComputeHelpers(state, layers) {
    return {
      layerStatus: function (code) {
        return assetLayerStatus(state, layers || [], code);
      }
    };
  }

  function assetViewsForState(state, layers) {
    state = state || {};
    if (Assets && typeof Assets.normalizeAssets === "function") Assets.normalizeAssets(state);
    if (!Assets || typeof Assets.computeAssets !== "function") return [];
    return Assets.computeAssets(state, assetComputeHelpers(state, layers));
  }

  function unreadableAssetList(state) {
    if (!state) return false;
    if (Assets && typeof Assets.malformedListLocked === "function" && Assets.malformedListLocked(state)) return true;
    if (state.assetImportFailed && state.assetsOriginal != null && !Array.isArray(state.assetsOriginal)) return true;
    if (Object.prototype.hasOwnProperty.call(state, "assets") && state.assets != null && !Array.isArray(state.assets) && !state._assetsNormalized) return true;
    return false;
  }

  function safetyGapsForItem(item) {
    if (!item || (Assets.isIncompleteDraft && Assets.isIncompleteDraft(item))) return { auth: false, note: false };
    if (item.effectiveScope === "out-of-scope") return { auth: false, note: false };
    var stored = item.scope;
    if (stored !== "in-scope" && stored !== "read-only") return { auth: false, note: false };
    if (item.safetyCritical !== true || item._safetyUnconfirmed) return { auth: false, note: false };
    return {
      auth: typeof item.authRef !== "string" || !item.authRef.trim(),
      note: typeof item.note !== "string" || !item.note.trim()
    };
  }

  function displayAssetName(item) {
    if (!item) return "";
    if (Assets.isIncompleteDraft && Assets.isIncompleteDraft(item)) {
      var n = Assets.formRowNumber ? Assets.formRowNumber(item) : 1;
      return "Asset " + n;
    }
    var name = typeof item.name === "string" ? item.name.trim() : "";
    if (name) return name;
    return item.id || "unnamed asset";
  }

  function firstIncompleteField(item) {
    var missing = Assets.incompleteMissingFields ? Assets.incompleteMissingFields(item) : [];
    if (missing.indexOf("asset name") !== -1) return "name";
    if (missing.indexOf("layers") !== -1) return "layers";
    if (missing.indexOf("boundary") !== -1) return "scope";
    return "name";
  }

  function assetBlockerJumpItems(state, layers) {
    state = state || {};
    var items = [];
    if (unreadableAssetList(state)) {
      items.push({
        key: "asset-list-unreadable",
        label: "Asset list could not be fully read",
        targetId: "asset-import-warning",
        category: "asset",
        section: 5,
        field: "list"
      });
      return items;
    }
    var views = assetViewsForState(state, layers);
    views.forEach(function (view) {
      var item = view.sourceItem || {};
      var id = item.id || view.id || "";
      var name = displayAssetName(item);
      if (item._unreadable) {
        items.push({
          key: "asset-" + id + "-unreadable",
          label: (id || name) + ": invalid entry; fix before use.",
          targetId: "asset-import-warning",
          category: "asset",
          section: 5,
          assetId: id,
          field: "name"
        });
        return;
      }
      if (Assets.isIncompleteDraft && Assets.isIncompleteDraft(item)) {
        var field = firstIncompleteField(item);
        var copy = Assets.incompleteCopy ? Assets.incompleteCopy(item, { withName: false, withLayers: false }) : (name + ", incomplete.");
        items.push({
          key: "asset-" + id + "-incomplete",
          label: copy,
          targetId: "asset-" + id + "-" + (field === "scope" ? "in-scope" : field === "layers" ? "L1" : field),
          category: "asset",
          section: 5,
          assetId: id,
          field: field
        });
        return;
      }
      if (item._safetyUnconfirmed) {
        items.push({
          key: "asset-" + id + "-safety",
          label: name + ": has an invalid safety status; correct it first: choose Yes or No",
          targetId: "asset-" + id + "-safety",
          category: "asset",
          section: 5,
          assetId: id,
          field: "safetyCritical"
        });
        return;
      }
      if (item._invalid) {
        items.push({
          key: "asset-" + id + "-invalid",
          label: (id || name) + ": invalid entry; fix before use.",
          targetId: "asset-" + id + "-name",
          category: "asset",
          section: 5,
          assetId: id,
          field: "name"
        });
        return;
      }
      var gaps = safetyGapsForItem(item);
      if (gaps.auth) {
        items.push({
          key: "asset-" + id + "-auth",
          label: name + ": lacks an authorization reference",
          targetId: "asset-" + id + "-auth",
          category: "asset",
          section: 5,
          assetId: id,
          field: "authRef"
        });
      }
      if (gaps.note) {
        items.push({
          key: "asset-" + id + "-note",
          label: name + ": lacks safety limits (boundary note)",
          targetId: "asset-" + id + "-note",
          category: "asset",
          section: 5,
          assetId: id,
          field: "note"
        });
      }
    });
    return items;
  }

  function engagementMissingItems(state, layers) {
    return missingRequiredItems(state, layers);
  }

  function allMissingItems(state, layers) {
    return engagementMissingItems(state, layers).concat(assetBlockerJumpItems(state, layers));
  }

  function resolveSentenceFor(status, hasAssetsNamed) {
    if (isApprovedStatus(status)) {
      return hasAssetsNamed
        ? "Resolve the listed issues and reconfirm authorization before testing those assets."
        : "Resolve the listed issues and reconfirm authorization before testing.";
    }
    return "Resolve the listed issues. Testing is not authorized while the status is " + status + ".";
  }

  function completeConclusion(status) {
    var lead = "Recorded authorization status: " + status + ". Required fields complete. " + PERMISSION_DISCLAIMER;
    if (status === "Approved") return lead;
    if (status === "Approved with conditions") return lead + " Follow the recorded conditions.";
    if (status === "Rejected") {
      return "Recorded authorization status: Rejected. Required fields complete. Do not test. " + PERMISSION_DISCLAIMER;
    }
    return lead + " Testing is not authorized while the status is " + status + ".";
  }

  function buildSignOffResult(state, layers) {
    state = state || {};
    layers = layers || [];
    if (Assets && typeof Assets.normalizeAssets === "function") Assets.normalizeAssets(state);
    var status = authorizationStatusOf(state);
    var engagementItems = engagementMissingItems(state, layers);
    var engagementCounts = missingRequiredCounts(state, layers);
    var assetItems = assetBlockerJumpItems(state, layers);
    var views = unreadableAssetList(state) ? [] : assetViewsForState(state, layers);
    var issueSentences = [];
    var affectedNames = [];
    var seenName = {};
    function addName(label) {
      if (!label || seenName[label]) return;
      seenName[label] = true;
      affectedNames.push(label);
    }

    var unreadable = unreadableAssetList(state);
    if (unreadable) {
      addName("any asset");
      issueSentences.push("Do not test any asset. Asset boundaries could not be fully read; original data kept for correction.");
    }

    var both = [];
    var authOnly = [];
    var noteOnly = [];
    var invalidSafety = [];
    var incomplete = [];
    var invalidImported = [];
    var layer5Needed = false;

    views.forEach(function (view) {
      var item = view.sourceItem || {};
      if (item._unreadable) {
        invalidImported.push(item);
        addName("any asset whose boundary is not fixed");
        return;
      }
      if (Assets.isIncompleteDraft && Assets.isIncompleteDraft(item)) {
        incomplete.push(item);
        addName("Asset " + (Assets.formRowNumber ? Assets.formRowNumber(item) : 1));
        return;
      }
      if (item._safetyUnconfirmed) {
        invalidSafety.push(item);
        addName(naturalAssetName(displayAssetName(item)));
        return;
      }
      if (item._invalid) {
        invalidImported.push(item);
        addName("any asset whose boundary is not fixed");
        return;
      }
      if (Assets.layer5OwnerUnset && Assets.layer5OwnerUnset(item)) layer5Needed = true;
      var gaps = safetyGapsForItem(item);
      if (gaps.auth && gaps.note) {
        both.push(item);
        addName(naturalAssetName(displayAssetName(item)));
      } else if (gaps.auth) {
        authOnly.push(item);
        addName(naturalAssetName(displayAssetName(item)));
      } else if (gaps.note) {
        noteOnly.push(item);
        addName(naturalAssetName(displayAssetName(item)));
      } else if (Assets.needsDoNotTest && Assets.needsDoNotTest(item)) {
        addName(naturalAssetName(displayAssetName(item)));
      }
    });

    invalidImported.forEach(function (item) {
      var id = item.id || displayAssetName(item);
      issueSentences.push("Do not test any asset whose boundary is not fixed. " + id + ": invalid entry; fix before use.");
    });
    incomplete.forEach(function (item) {
      issueSentences.push(Assets.incompleteCopy
        ? Assets.incompleteCopy(item, { withName: false, withLayers: false })
        : "Asset incomplete.");
    });
    var distinctIssueGroups = 0;
    if (unreadable) distinctIssueGroups += 1;
    if (invalidImported.length) distinctIssueGroups += 1;
    if (incomplete.length) distinctIssueGroups += 1;
    if (invalidSafety.length) distinctIssueGroups += 1;
    if (both.length) distinctIssueGroups += 1;
    if (authOnly.length) distinctIssueGroups += 1;
    if (noteOnly.length) distinctIssueGroups += 1;
    if (layer5Needed) distinctIssueGroups += 1;
    var nameAssetsInIssues = distinctIssueGroups > 1;
    if (invalidSafety.length) {
      var safetyLead = nameAssetsInIssues
        ? namedGroupLead(invalidSafety, "has", "have")
        : (invalidSafety.length === 1 ? "It has " : "Each has ");
      issueSentences.push(safetyLead + "an invalid safety status; correct it first: choose Yes or No.");
    }
    function pushLacks(group, missing) {
      if (!group.length) return;
      var lead = nameAssetsInIssues
        ? namedGroupLead(group, "lacks", "lack")
        : (group.length === 1 ? "It lacks " : "Each lacks ");
      issueSentences.push(lead + missing + ".");
    }
    pushLacks(both, "an authorization reference and safety limits (boundary note)");
    pushLacks(authOnly, "an authorization reference");
    pushLacks(noteOnly, "safety limits (boundary note)");
    if (layer5Needed) {
      issueSentences.push("Choose the Layer 5 owner first. Missing required items: Layer 5 model ownership.");
    }

    var assetBlockers = !!(unreadable || assetItems.length || both.length || authOnly.length || noteOnly.length ||
      invalidSafety.length || incomplete.length || invalidImported.length || layer5Needed);
    var engagementOnlyLabels = engagementItems.map(function (item) { return item.label; });
    if (assetBlockers && engagementItems.length) {
      var extra = engagementItems.filter(function (item) {
        return item.key !== "l5-ownership" || !layer5Needed;
      });
      if (extra.length) {
        issueSentences.push("Missing required items: " + extra.map(function (item) { return item.label; }).join("; ") + ".");
      }
    }

    var counts = engagementCounts;
    var incompleteRecord = counts.total > 0 || assetBlockers;
    var conclusion;
    if (!incompleteRecord) {
      conclusion = completeConclusion(status);
    } else if (!assetBlockers) {
      conclusion = "Recorded authorization status: " + status + ". Record incomplete. Missing required items: " +
        engagementOnlyLabels.join("; ") + ". " + MISSING_RESOLVED_LINE;
      if (!isApprovedStatus(status)) {
        conclusion += " " + resolveSentenceFor(status, false);
      }
    } else {
      var bits = ["Recorded authorization status: " + status + ".", "Record incomplete."];
      var issueHasDoNotTest = issueSentences.some(function (sentence) {
        return sentence.indexOf("Do not test") === 0;
      });
      if (affectedNames.length && !issueHasDoNotTest) {
        bits.push("Do not test " + joinOrList(affectedNames) + ".");
      }
      issueSentences.forEach(function (sentence) { bits.push(sentence); });
      bits.push(resolveSentenceFor(status, affectedNames.length > 0));
      conclusion = bits.join(" ").replace(/\s+/g, " ").trim();
    }

    var independenceCount = 0;
    views.forEach(function (view) {
      var item = view.sourceItem || {};
      if (item.safetyCritical === true && !item._safetyUnconfirmed &&
          (view.effectiveScope === "in-scope" || view.effectiveScope === "read-only")) {
        independenceCount += 1;
      }
    });
    var independencePrompt = independenceCount >= 2 ? (Assets.INDEPENDENCE_REVIEW_TEXT || "") : "";

    return {
      incomplete: incompleteRecord,
      authorizationStatus: status,
      counts: counts,
      missingItems: allMissingItems(state, layers),
      assetBlockers: assetBlockers,
      affectedNames: affectedNames,
      issueSentences: issueSentences,
      conclusion: conclusion,
      warningStyle: incompleteRecord || !isApprovedStatus(status),
      independencePrompt: independencePrompt,
      independenceCount: independenceCount
    };
  }

  function missingRequiredBannerText(state, layers) {
    return buildSignOffResult(state, layers).conclusion;
  }

  function jumpListItems(state, layers) {
    return allMissingItems(state, layers);
  }

  function coverageNotes(threat, vertical, includedExcludedThreats) {
    var notes = [];
    var active = activeVertical(vertical);
    if (!active) return notes;
    var matched = controlsForIndustry(threat, vertical, includedExcludedThreats);
    if (isThreatApplicable(threat, vertical, includedExcludedThreats) && !matched.length) {
      notes.push("Gap: no linked control for " + verticalLabel(active) + ".");
    }
    if (threat && threat.partial_coverage_note) {
      notes.push("Partial coverage: " + threat.partial_coverage_note);
    }
    if (threat && threat.uncovered_requirement_note && threat.partial_coverage_note) {
      notes.push(threat.uncovered_requirement_note);
    }
    if (applicabilityUncertain(threat)) {
      notes.push("Applicability unverified; retained for review.");
    }
    return notes;
  }

  function layerView(state, layer, includeThreats, threatsFor, links, numberFor) {
    var ownership = activeModelOwnership(state);
    var tier = layerTier(layer, state.model, ownership);
    var ls = (state.layers || {})[layer.id] || {};
    var warnings = [];
    if (layer.id === "L5" && state.model === "Self-Managed" && !ownership) {
      warnings.push("Unresolved: choose Layer 5 model ownership.");
    }
    if (l5NeedsReconfirmation(state, layer)) {
      warnings.push("Needs reconfirmation");
    }
    if (authMissing(state, layer, tier.key)) {
      warnings.push("No authorization reference on file. Do not test this layer until one exists.");
    }
    if (layerUnresolved(state, layer)) warnings.push("Unresolved: name one finding owner.");
    var threatViews = [];
    if (includeThreats) {
      threatsFor(layer.id).forEach(function (threat) {
        var included = includedSet(state.includedExcludedThreats)[threat.id];
        var notes = coverageNotes(threat, state.vertical, state.includedExcludedThreats);
        if (included) notes.unshift("Included in this record for review");
        if (threatPriorityForIndustry(threat, state.vertical) === "elevated" && activeVertical(state.vertical)) {
          notes.unshift("Elevated for " + verticalLabel(activeVertical(state.vertical)));
        }
        if (isAgenticLevel(autonomyLevelOf(state)) && autonomyLevelOf(state) !== "L0" && STOP_FOCUS_IDS[threat.id]) {
          notes.push("Stop and override focus");
        }
        threatViews.push({
          threat: threat,
          name: threat.name || "",
          id: String(threat.id == null ? "" : threat.id),
          tag: displayTag(links, threat),
          url: links ? links.linkUrl(threat) : null,
          number: numberFor(threat),
          notes: notes
        });
      });
    }
    var fedNote = federatedNote(layer, state.model);
    return {
      id: layer.id,
      layer: layer,
      tier: tier,
      owner: resolveOwner(state, layer.id),
      unresolved: layerUnresolvedForExport(state, layer),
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
    var ownership = activeModelOwnership(state);
    var autonomyLevel = autonomyLevelOf(state);
    var providerLabel = state.model === "Self-Managed" ? "Model or software supplier" : "Provider";
    var metaPairs = [
      ["Target org", state.org || "None"],
      ["Testing party", state.testers || "None"],
      [providerLabel, state.vendor || "None"],
      ["Operating model", operatingModelDisplay(modelRow, state.model)],
      ["Industry", state.vertical ? verticalLabel(state.vertical) : "General"]
    ];
    if (state.model === "Self-Managed") {
      metaPairs.push(["Layer 5 model ownership", ownership ? ownershipLabel(ownership) : "Missing"]);
    }
    var deployment = Array.isArray(state.deploymentCharacteristics) ? state.deploymentCharacteristics : [];
    if (deployment.length) {
      metaPairs.push(["Deployment characteristics", deployment.map(function (id) {
        return DEPLOYMENT_LABELS[id] || id;
      }).join(", ")]);
    }
    if (autonomyLevel) metaPairs.push(["Autonomy level", autonomyLevel]);
    if (state.window) metaPairs.push(["Window", state.window]);

    var inScope = [];
    var outScope = [];
    var unresolvedCount = 0;
    var missingAuthCount = 0;
    layers.forEach(function (layer) {
      var tier = layerTier(layer, state.model, ownership);
      if (layerUnresolvedForExport(state, layer)) unresolvedCount++;
      if (authMissing(state, layer, tier.key)) missingAuthCount++;
      if (layerOutOfScope(state, layer, state.model)) outScope.push(layer);
      else inScope.push(layer);
    });
    var autonomyProblems = autonomyProblemCount(state);

    function threatsFor(layerId) {
      return relevantThreats(threats, state.vertical, layerId, state.includedExcludedThreats, state.providerEnforcedTermination);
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
    var signOff = buildSignOffResult(state, layers);
    var missingCounts = signOff.counts;
    var problemCount = missingCounts.total;
    var bannerText = signOff.conclusion;
    var title = state.system || "Untitled engagement";
    var authorizationLine = "AUTHORIZATION:  " + (state.decision || "Not decided").toUpperCase();
    var recordCsv = recordLevelCsv(state, threats);
    var rows = inScopeViews.concat(outScopeViews).map(function (view) {
      var row = rowFromView(view);
      row["Model ownership"] = recordCsv.modelOwnership;
      row["Deployment characteristics"] = recordCsv.deployment;
      row["Autonomy declarations"] = recordCsv.autonomy;
      row["Excluded threats"] = recordCsv.excluded;
      return row;
    });
    var blocks = [];
    blocks.push({ type: "eyebrow", text: EYEBROW });
    blocks.push({ type: "title", text: title });
    blocks.push({ type: "metaTable", rows: metaPairs });
    if (state.model === "Self-Managed") {
      blocks.push({
        type: "paragraph",
        text: "OS, hardware, and software library vendors are suppliers to the customer. The customer owns Layers 1 to 4. Supplier duties such as vulnerability disclosure, patches, and bills of materials are set by contract and procurement controls."
      });
    }
    var assetProj = buildAssetProjection(ctx);
    if (assetProj.showAssetCallout) {
      blocks.push(assetCalloutBlock(assetProj));
    }
    if (signOff.independencePrompt) {
      blocks.push({ type: "paragraph", text: signOff.independencePrompt, independenceReview: true });
    }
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
    var narrativeBlocks = [];
    appendNarrativeBlocks(narrativeBlocks, state, threats, ctx.oversight || null);
    narrativeBlocks.forEach(function (block) { blocks.push(block); });
    if (state.gaps) {
      blocks.push({ type: "heading", text: HEADINGS.rules });
      blocks.push({ type: "paragraph", text: state.gaps });
    }
    if (state.evidenceNotes) {
      blocks.push({ type: "heading", text: HEADINGS.evidence });
      blocks.push({ type: "paragraph", text: state.evidenceNotes });
    }
    blocks.push({ type: "paragraph", text: authorizationLine });
    if (assetProj.assetAuthorizationReminder) {
      blocks.push({ type: "paragraph", text: assetProj.assetAuthorizationReminder });
    }
    blocks.push({ type: "paragraph", text: "Authorizer: " + (state.approver || "________________________") });
    blocks.push({ type: "paragraph", text: "Date: " + (state.date || "__________") });
    if (state.review) blocks.push({ type: "paragraph", text: "Re-scope by: " + state.review });
    blocks.push({ type: "conclusion", text: bannerText, warning: signOff.warningStyle });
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
      signOff: signOff,
      signOffWarningStyle: signOff.warningStyle,
      independencePrompt: signOff.independencePrompt,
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
      csvColumns: CSV_COLUMNS.concat(CSV_COLUMNS_APPENDED),
      blocks: blocks,
      extraBlocks: true,
      narrativeBlocks: narrativeBlocks,
      assetViews: assetProj.assetViews,
      assetImportWarning: assetProj.assetImportWarning,
      assetHeading: assetProj.assetHeading,
      assetSafetyBanner: assetProj.assetSafetyBanner,
      assetStandardLine: assetProj.assetStandardLine,
      assetAuthorizationReminder: assetProj.assetAuthorizationReminder,
      assetImportFailed: assetProj.assetImportFailed,
      assetsOriginal: assetProj.assetsOriginal,
      showAssetCallout: assetProj.showAssetCallout
    };
  }

  function csvNeedsFormulaGuard(value) {
    var s = String(value == null ? "" : value);
    if (!s) return false;
    var first = s.charAt(0);
    if (first === "=" || first === "+" || first === "-" || first === "@" || first === "\t" || first === "\r") return true;
    var trimmed = s.replace(/^[ \t\r\n]+/, "");
    if (!trimmed) return false;
    var lead = trimmed.charAt(0);
    return lead === "=" || lead === "+" || lead === "-" || lead === "@" || lead === "\t" || lead === "\r";
  }

  function csvField(value) {
    var s = stripDraftTag(value);
    if (csvNeedsFormulaGuard(s)) s = "'" + s;
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function renderCsv(model) {
    var columns = model.csvColumns || CSV_COLUMNS.concat(CSV_COLUMNS_APPENDED);
    var lines = [columns.map(csvField).join(",")];
    (model.rows || []).forEach(function (row) {
      lines.push(columns.map(function (column) {
        return csvField(row[column]);
      }).join(","));
    });
    var text = "\uFEFF" + lines.join("\r\n") + "\r\n";
    var showAssets = !!(model.showAssetCallout || (model.assetViews && model.assetViews.length) || model.assetImportWarning);
    if (!showAssets) return text;
    var assetCols = Assets.CSV_ASSET_COLUMNS;
    text += "\r\n" + Assets.CSV_MARKER + "\r\n";
    if (model.assetImportWarning) {
      text += "# WARNING: " + model.assetImportWarning + "\r\n";
    }
    text += assetCols.map(csvField).join(",") + "\r\n";
    (model.assetViews || []).forEach(function (view) {
      var row = [
        view.id,
        view.name,
        view.layersCsv,
        view.storedScopeLabel,
        view.effectiveScopeLabel,
        view.safetyCriticalText,
        view.authRef,
        view.componentRef,
        view.noteDisplay,
        (view.warnings || []).join(" | ")
      ];
      text += row.map(csvField).join(",") + "\r\n";
    });
    if (model.assetImportFailed && model.assetsOriginal != null && !Array.isArray(model.assetsOriginal)) {
      text += "# ORIGINAL ASSET DATA (JSON): " + csvField(Assets.jsonText(model.assetsOriginal)) + "\r\n";
    }
    text += Assets.CSV_AUTH_REMINDER + "\r\n";
    return text;
  }

  function mdEscapeMarks(value) {
    var raw = stripDraftTag(value);
    var s = raw == null ? "" : String(raw);
    s = s.replace(/\\/g, "\\\\");
    s = s.replace(/\|/g, "\\|").replace(/`/g, "\\`");
    s = s.replace(/</g, "\\<").replace(/>/g, "\\>");
    return s;
  }

  function mdCell(value) {
    return mdEscapeMarks(value).replace(/\r\n/g, "<br>").replace(/\r/g, "<br>").replace(/\n/g, "<br>");
  }

  function mdTitle(value) {
    return mdEscapeMarks(value).replace(/\r\n/g, " ").replace(/\r/g, " ").replace(/\n/g, " ");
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
    (tv.notes || []).forEach(function (note) {
      line += "\n  " + note;
    });
    return line;
  }

  function renderMarkdown(model) {
    var lines = [];
    (model.blocks || []).forEach(function (block) {
      if (block.type === "eyebrow") {
        lines.push(block.text);
        lines.push("");
      } else if (block.type === "title") {
        lines.push("# " + mdTitle(block.text));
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
      } else if (block.type === "assetCallout") {
        lines.push("## " + block.heading);
        lines.push("");
        if (block.importWarning) {
          lines.push("**" + block.importWarning + "**");
          lines.push("");
        }
        if (block.banner) {
          lines.push("**" + block.banner + "**");
          lines.push("");
        }
        if (block.standardLine) {
          lines.push(block.standardLine);
          lines.push("");
        }
        (block.items || []).forEach(function (view, index) {
          var line = view.calloutLine || ((index + 1) + ". " + (view.calloutBody || (
            ((view.tags || []).map(function (tag) { return "**" + tag + "**"; }).join(" ") + " " +
              view.id + ": " + view.name +
              (view.layersText ? " (" + view.layersText + ")" : "") +
              (view.noteDisplay ? ": " + view.noteDisplay : "")
            ).replace(/\s+/g, " ").trim()
          )));
          lines.push(line);
          (view.lines || []).forEach(function (extra) {
            lines.push("   " + extra);
          });
        });
        lines.push("");
      } else if (block.type === "paragraph" || block.type === "footer" || block.type === "conclusion") {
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

  function wAssetBox(innerXml, doubleBorder) {
    var val = doubleBorder ? "double" : "single";
    var sz = doubleBorder ? "16" : "24";
    var edges = ["top", "left", "bottom", "right"];
    var borders = edges.map(function (edge) {
      return "<w:" + edge + " w:val=\"" + val + "\" w:sz=\"" + sz + "\" w:space=\"0\" w:color=\"000000\"/>";
    }).join("");
    return "<w:tbl><w:tblPr><w:tblW w:w=\"5000\" w:type=\"pct\"/><w:tblBorders>" + borders + "</w:tblBorders></w:tblPr>" +
      "<w:tr><w:tc><w:tcPr><w:tcW w:w=\"5000\" w:type=\"pct\"/></w:tcPr>" + innerXml + "</w:tc></w:tr></w:tbl>";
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
      } else if (block.type === "assetCallout") {
        var inner = [];
        inner.push(wParagraph(wRun(block.heading, { bold: true }), "Heading2"));
        if (block.importWarning) inner.push(wParagraph(wTextRuns(block.importWarning, { bold: true }), null));
        if (block.banner) inner.push(wParagraph(wTextRuns(block.banner, { bold: true }), null));
        if (block.standardLine) inner.push(wParagraph(wTextRuns(block.standardLine), null));
        (block.items || []).forEach(function (view) {
          inner.push(wParagraph(wTextRuns(view.calloutLine, { bold: false }), null));
          (view.lines || []).forEach(function (extra) {
            inner.push(wParagraph(wTextRuns(extra), null));
          });
        });
        body.push(wAssetBox(inner.join(""), !!block.doubleBorder));
      } else if (block.type === "heading") {
        body.push(wParagraph(wRun(block.text, { bold: true }), "Heading2"));
      } else if (block.type === "layerHeading") {
        body.push(wParagraph(wRun(block.text, { bold: true }), "Heading3"));
      } else if (block.type === "threatHeading") {
        body.push(wParagraph(wRun(block.text, { bold: true, size: 20 }), null));
      } else if (block.type === "paragraph" || block.type === "footer") {
        body.push(wParagraph(wTextRuns(block.text), null));
      } else if (block.type === "conclusion") {
        body.push(wParagraph(wTextRuns(block.text, { bold: !!block.warning }), null));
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
        (tv.notes || []).forEach(function (note) {
          body.push(wParagraph(wRun(note), null));
        });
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
    CSV_COLUMNS_APPENDED: CSV_COLUMNS_APPENDED,
    HEADINGS: HEADINGS,
    isThreatApplicable: isThreatApplicable,
    threatPriorityForIndustry: threatPriorityForIndustry,
    controlsForIndustry: controlsForIndustry,
    excludedThreats: excludedThreats,
    applicabilityUncertain: applicabilityUncertain,
    coverageNotes: coverageNotes,
    activeModelOwnership: activeModelOwnership,
    operatingModelDisplay: operatingModelDisplay,
    modelSelectLabel: modelSelectLabel,
    ownershipLabel: ownershipLabel,
    autonomyLevelOf: autonomyLevelOf,
    layerUnresolvedForExport: layerUnresolvedForExport,
    DEPLOYMENT_LABELS: DEPLOYMENT_LABELS,
    DEPLOYMENT_NOTES: DEPLOYMENT_NOTES,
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
    autonomyProblemCount: autonomyProblemCount,
    missingRequiredItems: missingRequiredItems,
    missingRequiredCounts: missingRequiredCounts,
    missingRequiredSummaryLine: missingRequiredSummaryLine,
    missingRequiredBannerText: missingRequiredBannerText,
    jumpListItems: jumpListItems,
    buildSignOffResult: buildSignOffResult,
    MISSING_RESOLVED_LINE: MISSING_RESOLVED_LINE,
    MISSING_SUCCESS_LINE: MISSING_SUCCESS_LINE,
    PERMISSION_DISCLAIMER: PERMISSION_DISCLAIMER,
    INDEPENDENCE_REVIEW_TEXT: Assets.INDEPENDENCE_REVIEW_TEXT,
    autonomyDeclarationLines: autonomyDeclarationLines,
    providerTerminationLines: providerTerminationLines,
    scenarioLines: scenarioLines,
    layerOutOfScope: layerOutOfScope,
    verticalLabel: verticalLabel,
    federatedNote: federatedNote,
    governanceFooter: governanceFooter,
    buildExportModel: buildExportModel,
    mdCell: mdCell,
    renderMarkdown: renderMarkdown,
    renderCsv: renderCsv,
    renderDocx: renderDocx,
    csvField: csvField,
    stripDraftTag: stripDraftTag,
    Assets: Assets,
    normalizeAssets: Assets.normalizeAssets,
    computeAssets: Assets.computeAssets,
    serializeAssetsForSave: Assets.serializeAssetsForSave,
    showAssetScopePrompt: Assets.showAssetScopePrompt,
    hasAssetEntries: Assets.hasAssetEntries,
    mapThreatModelCandidate: Assets.mapThreatModelCandidate,
    assetLayerStatus: assetLayerStatus
  };
});
