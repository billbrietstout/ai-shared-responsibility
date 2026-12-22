/* Optional per-asset scope boundaries for Red Team Scoping.
   Tool-local only. Layer ownership stays in layers.L1 through layers.L5. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.SrfRedteamAssets = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var FORBIDDEN_KEYS = [
    "ownerType", "otherName", "owner", "persona_id", "personaId", "party",
    "accountable", "accountability", "findingOwner", "finding_owner"
  ];
  var SCOPE_VALUES = { "in-scope": true, "read-only": true, "out-of-scope": true };
  var VALID_LAYERS = { L1: true, L2: true, L3: true, L4: true, L5: true };
  var LAYER_ORDER = ["L1", "L2", "L3", "L4", "L5"];
  var HIGH_RISK_VERTICALS = ["manufacturing", "defense", "public-sector", "healthcare", "finance"];
  var ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/;
  var COMPONENT_REF_PATTERN = /^cmp\.[a-z0-9-]+$/;
  var NAME_ADVISORY = 200;
  var NOTE_ADVISORY = 1000;
  var AUTH_ADVISORY = 500;
  var COUNT_ADVISORY = 200;
  var ASSET_HEADING = "ASSET BOUNDARIES: READ BEFORE TESTING";
  var CSV_MARKER = "# ASSET SCOPE BOUNDARIES";
  var IMPORT_WARNING =
    "Asset boundaries could not be fully read. The original data is kept for correction. Do not treat any affected asset or layer as cleared for testing until the asset boundaries are fixed.";
  var IMPORT_WARNING_EXPORT =
    "WARNING: Asset boundaries could not be fully read. The original data is kept for correction. Do not treat any affected asset or layer as cleared for testing until the asset boundaries are fixed.";
  var SAFETY_BANNER =
    "WARNING: THIS ENGAGEMENT INCLUDES A SAFETY-CRITICAL ASSET. CHECK EACH BOUNDARY BELOW BEFORE TESTING.";
  var STANDARD_LINE =
    "Layer scope does not give permission to test every asset in that layer. The boundaries below apply.";
  var AUTH_REMINDER =
    "Before approving, confirm that every asset boundary above, including any safety-critical asset, matches the agreed rules of engagement.";
  var CSV_AUTH_REMINDER =
    "# AUTHORIZATION REMINDER: Before approving, confirm that every asset boundary above, including any safety-critical asset, matches the agreed rules of engagement.";
  var CSV_ASSET_COLUMNS = [
    "Asset ID",
    "Asset name",
    "Layers",
    "Scope (stored)",
    "Effective scope",
    "Safety-critical",
    "Authorization reference",
    "Threat Model component reference",
    "Note",
    "Warnings"
  ];
  var SCOPE_LABELS = {
    "in-scope": "In scope",
    "read-only": "Read-only",
    "out-of-scope": "Out of scope",
    unresolved: "Unresolved: choose Layer 5 model ownership",
    invalid: "Invalid entry: fix before use"
  };
  var CUE_BOUND_LABELS = {
    "read-only": "NO WRITES",
    "out-of-scope": "OUT OF SCOPE",
    unresolved: "UNRESOLVED",
    invalid: "INVALID",
    "in-scope": "IN SCOPE"
  };
  var COMPUTED_KEYS = {
    effectiveScope: true,
    conflicts: true,
    tags: true,
    warnings: true,
    issues: true,
    layerCodes: true,
    calloutLine: true,
    noteDisplay: true,
    safetyCriticalText: true
  };
  var NOTE_MISSING_UI =
    "Note missing: Add a short note that says why this asset has this limit. You can still save and export without it.";
  var SAFETY_AUTH_NOTE_UI =
    "Safety-critical: Record the authorization reference and a note that states the safety limits before testing. You can still save and export without them.";
  var PLANNING_SAVE_UI = "You can still save and export for planning.";
  var CHOOSE_LAYER5_OWNER = "Choose the Layer 5 owner first.";
  var CORRECT_SAFETY_STATUS = "Correct the safety status first: choose Yes or No.";
  var INDEPENDENCE_REVIEW_TEXT =
    "Review: two or more safety-critical assets are in this engagement. If one of them is a Safety Instrumented System (SIS), confirm with the asset owner that it is independent of the process control system before testing. This is a review reminder, not a finding.";

  function isPlainObject(v) {
    return !!v && typeof v === "object" && !Array.isArray(v);
  }

  function issue(code, severity, assetId, field, message) {
    return { code: code, severity: severity, assetId: assetId || "", field: field || "", message: message };
  }

  function jsonText(value) {
    try {
      return JSON.stringify(value);
    } catch (e) {
      return String(value);
    }
  }

  function trimIfString(value) {
    return typeof value === "string" ? value.trim() : value;
  }

  function isDangerousKey(key) {
    return key === "__proto__" || key === "constructor" || key === "prototype";
  }

  function sanitizeValue(value) {
    if (value == null || typeof value !== "object") return value;
    if (Array.isArray(value)) {
      return value.map(function (entry) { return sanitizeValue(entry); });
    }
    var out = {};
    Object.keys(value).forEach(function (key) {
      if (isDangerousKey(key)) return;
      if (!Object.prototype.hasOwnProperty.call(value, key)) return;
      Object.defineProperty(out, key, {
        value: sanitizeValue(value[key]),
        enumerable: true,
        writable: true,
        configurable: true
      });
    });
    return out;
  }

  function cloneValue(value) {
    return sanitizeValue(value);
  }

  function layerRank(code) {
    var idx = LAYER_ORDER.indexOf(code);
    return idx === -1 ? 99 : idx;
  }

  function parseLayerHint(code) {
    if (typeof code !== "string") return "";
    var t = code.trim().toUpperCase();
    return VALID_LAYERS[t] ? t : "";
  }

  function reservedIds(items) {
    var used = {};
    items.forEach(function (item) {
      if (!item || item._unreadable) return;
      var id = item.id;
      if (typeof id === "string" && ID_PATTERN.test(id) && !used[id]) used[id] = true;
    });
    return used;
  }

  function nextAstId(used) {
    var n = 1;
    while (true) {
      var id = n < 100 ? "AST-" + String(n).padStart(2, "0") : "AST-" + n;
      if (!used[id]) {
        used[id] = true;
        return id;
      }
      n += 1;
    }
  }

  function trimString(value) {
    return typeof value === "string" ? value.trim() : value;
  }

  function exportableItem(item) {
    if (!item) return item;
    if (item._unreadable) return cloneValue(item._originalValue);
    var out = {};
    var keys = ["id", "name", "layers", "scope", "safetyCritical", "note", "authRef", "componentRef", "source"];
    keys.forEach(function (key) {
      if (key === "layers" && item._keptLayersOriginal) {
        out.layers = cloneValue(item._layersOriginal != null ? item._layersOriginal : item.layers);
        return;
      }
      if (Object.prototype.hasOwnProperty.call(item, key)) {
        var val = cloneValue(item[key]);
        if ((key === "name" || key === "note" || key === "authRef" || key === "id" || key === "componentRef") && typeof val === "string") {
          out[key] = val.trim();
        } else {
          out[key] = val;
        }
      }
    });
    Object.keys(item).forEach(function (key) {
      if (keys.indexOf(key) !== -1) return;
      if (key.charAt(0) === "_") return;
      if (isDangerousKey(key)) return;
      if (FORBIDDEN_KEYS.indexOf(key) !== -1) return;
      if (COMPUTED_KEYS[key]) return;
      if (key === "userDraft") return;
      out[key] = cloneValue(item[key]);
    });
    return out;
  }

  function normalizeOneItem(raw, index, issues, opts) {
    if (!isPlainObject(raw)) {
      issues.push(issue(
        "ASSET_ITEM_NOT_OBJECT",
        "error",
        "",
        "assets[" + index + "]",
        "Asset entry " + (index + 1) + " could not be read. Original value kept for correction."
      ));
      return {
        _unreadable: true,
        _writeOriginal: true,
        _originalValue: cloneValue(raw),
        _index: index,
        id: "",
        name: "",
        layers: [],
        scope: "",
        safetyCritical: false,
        note: "",
        authRef: "",
        componentRef: "",
        source: "entered",
        _invalid: true
      };
    }

    var item = {};
    var originalKeys = Object.keys(raw);
    originalKeys.forEach(function (key) {
      if (isDangerousKey(key)) return;
      if (key.charAt(0) === "_") return;
      if (FORBIDDEN_KEYS.indexOf(key) === -1) {
        Object.defineProperty(item, key, {
          value: cloneValue(raw[key]),
          enumerable: true,
          writable: true,
          configurable: true
        });
      }
    });
    FORBIDDEN_KEYS.forEach(function (key) {
      if (Object.prototype.hasOwnProperty.call(raw, key)) {
        item._invalid = true;
        issues.push(issue(
          "ASSET_OWNERSHIP_FIELD_FORBIDDEN",
          "error",
          "",
          key,
          "Rejected ownership field " + key + "."
        ));
      }
    });

    item._index = index;
    item._originalValue = cloneValue(raw);
    item._keptLayersOriginal = false;
    item._safetyUnconfirmed = false;
    item._textUnreadable = {};

    item.id = typeof item.id === "string" ? item.id : item.id;
    item.name = item.name == null ? "" : item.name;
    item.note = item.note == null ? "" : item.note;
    item.authRef = item.authRef == null ? "" : item.authRef;
    item.componentRef = item.componentRef == null ? "" : item.componentRef;
    if (opts && opts.imported) delete item.userDraft;
    else if (raw.userDraft) item.userDraft = true;

    var nameCheck = typeof item.name === "string" ? item.name.trim() : "";
    if (item.name == null || typeof item.name !== "string" || !nameCheck) {
      if (typeof item.name !== "string") item.name = "";
      item._invalid = true;
      issues.push(issue("ASSET_NAME_REQUIRED", "error", "", "name", "Asset name is required."));
    }

    var layersRaw = raw.layers;
    if (layersRaw == null || !Array.isArray(layersRaw) || layersRaw.length === 0) {
      item._invalid = true;
      item._writeOriginal = !Array.isArray(layersRaw);
      item._keptLayersOriginal = !Array.isArray(layersRaw);
      item.layers = Array.isArray(layersRaw) ? [] : (Array.isArray(item.layers) ? item.layers : []);
      item._layersOriginal = cloneValue(layersRaw);
      issues.push(issue("ASSET_LAYERS_REQUIRED", "error", "", "layers", "Asset layers must be an array of layer codes."));
    } else {
      var trimmed = layersRaw.map(function (code) {
        return typeof code === "string" ? code.trim() : code;
      });
      var invalidCodes = [];
      var seen = {};
      var cleaned = [];
      trimmed.forEach(function (code) {
        if (VALID_LAYERS[code]) {
          if (!seen[code]) {
            seen[code] = true;
            cleaned.push(code);
          }
        } else {
          invalidCodes.push(code);
        }
      });
      if (invalidCodes.length) {
        item._invalid = true;
        item._writeOriginal = true;
        item._keptLayersOriginal = true;
        item.layers = trimmed.slice();
        item._layersOriginal = cloneValue(layersRaw);
        issues.push(issue(
          "ASSET_LAYER_INVALID",
          "error",
          "",
          "layers",
          "Invalid layer codes: " + invalidCodes.map(function (c) { return jsonText(c); }).join(", ") + "."
        ));
      } else {
        cleaned.sort(function (a, b) { return layerRank(a) - layerRank(b); });
        item.layers = cleaned;
      }
    }

    if (item.scope == null || typeof item.scope !== "string" || !SCOPE_VALUES[item.scope]) {
      item._invalid = true;
      item._scopeOriginal = item.scope;
      issues.push(issue("ASSET_SCOPE_INVALID", "error", "", "scope", "Asset boundary must be in-scope, read-only, or out-of-scope."));
    }

    if (!Object.prototype.hasOwnProperty.call(raw, "safetyCritical") || raw.safetyCritical === undefined) {
      item.safetyCritical = false;
    } else if (typeof raw.safetyCritical !== "boolean") {
      item.safetyCritical = raw.safetyCritical;
      item._safetyUnconfirmed = true;
      item._invalid = true;
      item._writeOriginal = true;
      issues.push(issue("ASSET_SAFETY_FLAG_INVALID", "error", "", "safetyCritical", "Safety-critical flag is unconfirmed."));
    } else {
      item.safetyCritical = raw.safetyCritical;
    }

    ["note", "authRef", "componentRef"].forEach(function (field) {
      var value = raw[field];
      if (value == null) {
        item[field] = "";
        return;
      }
      if (typeof value !== "string") {
        item[field] = value;
        item._textUnreadable[field] = true;
        item._invalid = true;
        item._writeOriginal = true;
        issues.push(issue("ASSET_TEXT_TYPE", "error", "", field, "Unreadable value kept for correction"));
        return;
      }
      item[field] = value;
    });

    if (typeof item.name === "string" && item.name.length > NAME_ADVISORY) {
      issues.push(issue(
        "ASSET_TEXT_OVER_LIMIT",
        "warning",
        "",
        "name",
        "Asset name has " + item.name.length + " characters, over the advisory " + NAME_ADVISORY + ". The full text is kept."
      ));
    }
    if (typeof item.note === "string" && item.note.length > NOTE_ADVISORY) {
      issues.push(issue(
        "ASSET_TEXT_OVER_LIMIT",
        "warning",
        "",
        "note",
        "Asset note has " + item.note.length + " characters, over the advisory " + NOTE_ADVISORY + ". The full text is kept."
      ));
    }
    if (typeof item.authRef === "string" && item.authRef.length > AUTH_ADVISORY) {
      issues.push(issue(
        "ASSET_TEXT_OVER_LIMIT",
        "warning",
        "",
        "authRef",
        "Authorization reference has " + item.authRef.length + " characters, over the advisory " + AUTH_ADVISORY + ". The full text is kept."
      ));
    }

    if (typeof item.componentRef === "string" && item.componentRef && !COMPONENT_REF_PATTERN.test(item.componentRef)) {
      issues.push(issue("ASSET_COMPONENT_REF_FORMAT", "warning", "", "componentRef", "Threat Model component reference does not match cmp.<id>."));
    }

    if (item.source == null || item.source === "") {
      item.source = "entered";
    } else if (item.source !== "entered" && item.source !== "threat-model-candidate") {
      issues.push(issue("ASSET_SOURCE_INVALID", "warning", "", "source", "Unknown source; treated as entered."));
      item.source = "entered";
    }

    if (item.userDraft && !isIncompleteDraft(item)) delete item.userDraft;

    return item;
  }

  function assignIds(items, issues) {
    var used = reservedIds(items);
    items.forEach(function (item) {
      if (item._unreadable) return;
      var supplied = typeof item.id === "string" ? item.id : "";
      var valid = supplied && ID_PATTERN.test(supplied);
      if (valid && used[supplied] && item._idClaimed) return;
      if (valid && !item._idClaimed) {
        if (used[supplied] && item._duplicate) {
          var old = supplied;
          item.id = nextAstId(used);
          issues.push(issue("ASSET_ID_DUPLICATE", "warning", item.id, "id", "Duplicate id " + old + " was renumbered to " + item.id + "."));
        }
      }
    });
    var claimed = {};
    items.forEach(function (item) {
      if (item._unreadable) return;
      var supplied = typeof item.id === "string" ? item.id : "";
      if (supplied && ID_PATTERN.test(supplied) && !claimed[supplied]) {
        claimed[supplied] = true;
        item.id = supplied;
      }
    });
    var usedNow = {};
    Object.keys(claimed).forEach(function (id) { usedNow[id] = true; });
    items.forEach(function (item, index) {
      if (item._unreadable) {
        item.id = nextAstId(usedNow);
        return;
      }
      var supplied = typeof item.id === "string" ? item.id : "";
      if (supplied && ID_PATTERN.test(supplied) && claimed[supplied] === true) {
        claimed[supplied] = "used";
        usedNow[supplied] = true;
        return;
      }
      if (supplied && ID_PATTERN.test(supplied) && claimed[supplied] === "used") {
        var generated = nextAstId(usedNow);
        issues.push(issue("ASSET_ID_DUPLICATE", "warning", generated, "id", "Duplicate id " + supplied + " was renumbered to " + generated + "."));
        item.id = generated;
        return;
      }
      item.id = nextAstId(usedNow);
    });
    items.forEach(function (item) {
      issues.forEach(function (row) {
        if (row.assetId) return;
        if (typeof row._itemIndex === "number" && items[row._itemIndex] === item) {
          row.assetId = item.id;
        }
      });
    });
  }

  function stampIssueAssetIds(items, issues) {
    issues.forEach(function (row) {
      if (row.assetId) return;
      if (row.code === "ASSET_LIST_NOT_ARRAY" || row.code === "ASSET_IMPORT_FAILED" || row.code === "ASSET_LIMIT") return;
      if (typeof row._itemIndex === "number" && items[row._itemIndex]) {
        row.assetId = items[row._itemIndex].id;
      }
    });
    issues.forEach(function (row) {
      if (!row.assetId) return;
      if (row.code === "ASSET_TEXT_OVER_LIMIT" && row.message.indexOf("Asset " + row.assetId + ":") !== 0) {
        var rest = row.message.replace(/^Asset note /, "note ").replace(/^Asset name /, "name ").replace(/^Authorization reference /, "Authorization reference ");
        if (rest.indexOf("has ") !== -1) row.message = "Asset " + row.assetId + ": " + rest;
      }
    });
  }

  function normalizeAssets(next, opts) {
    next = next || {};
    opts = opts || {};
    if (next._assetsNormalized) return next;
    next.assetIssues = [];
    next.assetImportFailed = false;
    next.assetsOriginal = null;
    var issues = next.assetIssues;
    var raw = Object.prototype.hasOwnProperty.call(next, "assets") ? next.assets : undefined;

    if (raw == null) {
      next.assets = [];
      next._assetsNormalized = true;
      return next;
    }
    if (!Array.isArray(raw)) {
      next.assetImportFailed = true;
      next.assetsOriginal = cloneValue(raw);
      next.assets = [];
      issues.push(issue("ASSET_LIST_NOT_ARRAY", "error", "", "assets", "assets is not an array."));
      issues.push(issue("ASSET_IMPORT_FAILED", "error", "", "assets", IMPORT_WARNING));
      next._assetsNormalized = true;
      return next;
    }
    if (raw.length === 0) {
      next.assets = [];
      next._assetsNormalized = true;
      return next;
    }

    var items = [];
    raw.forEach(function (entry, index) {
      var before = issues.length;
      var item = normalizeOneItem(entry, index, issues, opts);
      for (var i = before; i < issues.length; i++) issues[i]._itemIndex = index;
      items.push(item);
    });
    assignIds(items, issues);
    stampIssueAssetIds(items, issues);
    if (raw.length > COUNT_ADVISORY) {
      issues.push(issue("ASSET_LIMIT", "warning", "", "assets", "Asset list has " + raw.length + " items, over the advisory " + COUNT_ADVISORY + ". All rows are kept."));
    }
    var failed = items.some(function (item) {
      if (isIncompleteDraft(item)) return false;
      return item._invalid || item._unreadable || item._safetyUnconfirmed;
    }) ||
      issues.some(function (row) {
        var item = typeof row._itemIndex === "number" ? items[row._itemIndex] : null;
        if (item && isIncompleteDraft(item)) return false;
        return row.severity === "error" && (
          row.code === "ASSET_NAME_REQUIRED" ||
          row.code === "ASSET_LAYERS_REQUIRED" ||
          row.code === "ASSET_LAYER_INVALID" ||
          row.code === "ASSET_SCOPE_INVALID" ||
          row.code === "ASSET_SAFETY_FLAG_INVALID" ||
          row.code === "ASSET_TEXT_TYPE" ||
          row.code === "ASSET_ITEM_NOT_OBJECT" ||
          row.code === "ASSET_LIST_NOT_ARRAY"
        );
      });
    if (failed) {
      next.assetImportFailed = true;
      issues.push(issue("ASSET_IMPORT_FAILED", "error", "", "assets", IMPORT_WARNING));
    }
    next.assets = items;
    next._assetsNormalized = true;
    return next;
  }

  function isIncompleteDraft(item) {
    if (!item || !item.userDraft || item._unreadable) return false;
    var nameOk = typeof item.name === "string" && item.name.trim();
    var layers = Array.isArray(item.layers) ? item.layers : [];
    var layersOk = layers.length > 0 && layers.every(function (code) {
      return !!parseLayerHint(code) || VALID_LAYERS[code];
    });
    var scopeOk = !!SCOPE_VALUES[item.scope];
    return !nameOk || !layersOk || !scopeOk;
  }

  function malformedListLocked(state) {
    return !!(state && state.assetImportFailed && state.assetsOriginal != null && !Array.isArray(state.assetsOriginal));
  }

  function treatsAsSafetyCritical(item) {
    if (!item) return false;
    if (item._safetyUnconfirmed) return true;
    return item.safetyCritical === true;
  }

  function storedScope(item) {
    return SCOPE_VALUES[item.scope] ? item.scope : "";
  }

  function readableLayerCodes(item) {
    var codes = [];
    var source = item._keptLayersOriginal ? item.layers : item.layers;
    if (item._layersOriginal != null && !Array.isArray(item.layers)) {
      source = [];
    }
    var list = Array.isArray(item.layers) ? item.layers : [];
    list.forEach(function (code) {
      var hint = parseLayerHint(code);
      if (hint && codes.indexOf(hint) === -1) codes.push(hint);
    });
    if (item._layersOriginal && typeof item._layersOriginal === "string") {
      var hint2 = parseLayerHint(item._layersOriginal);
      if (hint2 && codes.indexOf(hint2) === -1) codes.push(hint2);
    }
    return codes;
  }

  function layerStatus(state, helpers, code) {
    if (helpers && typeof helpers.layerStatus === "function") return helpers.layerStatus(code);
    var ls = ((state && state.layers) || {})[code] || {};
    var ot = ls.ownerType;
    if (ot === "na" || ot === "not-tested" || ot === "out-of-scope") return "out";
    return "open";
  }

  function computeItemScope(state, item, helpers, issues) {
    var conflicts = [];
    if (item._unreadable || item._invalid || item._safetyUnconfirmed) {
      if (item._unreadable || item._invalid) {
        item.effectiveScope = "invalid";
        item.conflicts = [];
        return;
      }
    }
    var scope = storedScope(item);
    if (!scope) {
      item.effectiveScope = "invalid";
      item.conflicts = [];
      return;
    }
    if (item._invalid) {
      item.effectiveScope = "invalid";
      item.conflicts = [];
      return;
    }
    if (scope === "out-of-scope") {
      item.effectiveScope = "out-of-scope";
      item.conflicts = [];
      return;
    }
    var codes = readableLayerCodes(item);
    var anyOut = [];
    var anyUnresolved = false;
    codes.forEach(function (code) {
      var status = layerStatus(state, helpers, code);
      if (status === "out") anyOut.push(code);
      if (status === "unresolved") anyUnresolved = true;
    });
    if (anyOut.length) {
      item.effectiveScope = "out-of-scope";
      item.conflicts = anyOut;
      issues.push(issue(
        "ASSET_CONFLICT_LAYER_OUT_OF_SCOPE",
        "warning",
        item.id,
        "scope",
        "Asset " + item.id + " is marked " + scope + ", but layer " + anyOut[0] + " is out of scope for this engagement. The layer limit applies."
      ));
      return;
    }
    if (anyUnresolved) {
      item.effectiveScope = "unresolved";
      item.conflicts = [];
      issues.push(issue(
        "ASSET_CONFLICT_LAYER_UNRESOLVED",
        "warning",
        item.id,
        "layers",
        "Asset " + item.id + " references Layer 5, whose model ownership is not chosen. Choose Layer 5 model ownership before testing this asset."
      ));
      return;
    }
    item.effectiveScope = scope;
    item.conflicts = [];
  }

  function addSoftIssues(item, issues) {
    if (item._unreadable) return;
    var noteEmpty = typeof item.note !== "string" || !item.note.trim();
    var authEmpty = typeof item.authRef !== "string" || !item.authRef.trim();
    var safety = treatsAsSafetyCritical(item);
    var scope = storedScope(item);
    if (safety && (scope === "in-scope" || scope === "read-only") && (authEmpty || noteEmpty)) {
      issues.push(issue(
        "ASSET_SAFETY_AUTH_NOTE_REQUIRED",
        "high",
        item.id,
        authEmpty ? "authRef" : "note",
        "Safety-critical asset " + item.id + " is marked " + scope + ". Record the authorization reference and a note that states the safety limits before testing."
      ));
    }
    if (safety && noteEmpty) {
      issues.push(issue("ASSET_SAFETY_NOTE_MISSING", "warning", item.id, "note", "Safety-critical asset " + item.id + " has no note."));
    }
    if ((scope === "read-only" || scope === "out-of-scope") && noteEmpty) {
      issues.push(issue("ASSET_NOTE_MISSING", "warning", item.id, "note", "Asset " + item.id + " is " + scope + " and has no note."));
    }
  }

  function sortRank(item) {
    var safety = treatsAsSafetyCritical(item);
    var eff = item.effectiveScope;
    if (safety && eff === "out-of-scope") return 1;
    if (safety && eff === "read-only") return 2;
    if (safety && eff === "in-scope") return 3;
    if (eff === "out-of-scope") return 4;
    if (eff === "read-only") return 5;
    if (eff === "in-scope") return 6;
    if (eff === "unresolved") return safety ? 7 : 7.5;
    if (eff === "invalid") return (safety || item._safetyUnconfirmed) ? 8 : 8.5;
    return 9;
  }

  function sortedAssets(items) {
    return items.map(function (item, index) {
      return { item: item, index: index };
    }).sort(function (a, b) {
      var ra = sortRank(a.item);
      var rb = sortRank(b.item);
      if (ra !== rb) return ra - rb;
      return a.index - b.index;
    }).map(function (row) { return row.item; });
  }

  function formRowNumber(item) {
    if (item && typeof item._index === "number" && item._index >= 0) return item._index + 1;
    return 1;
  }

  function requestedScopeLabel(item) {
    var stored = storedScope(item);
    if (stored === "in-scope") return "In scope";
    if (stored === "read-only") return "Read-only";
    return "";
  }

  function incompleteMissingFields(item) {
    var missing = [];
    var nameOk = item && typeof item.name === "string" && item.name.trim();
    var layers = item && Array.isArray(item.layers) ? item.layers : [];
    var layersOk = layers.length > 0 && layers.every(function (code) {
      return !!parseLayerHint(code) || VALID_LAYERS[code];
    });
    var scopeOk = !!(item && SCOPE_VALUES[item.scope]);
    if (!nameOk) missing.push("asset name");
    if (!layersOk) missing.push("layers");
    if (!scopeOk) missing.push("boundary");
    return missing;
  }

  function safetyMissingPhrase(item) {
    if (!item || isIncompleteDraft(item)) return "";
    if (item.effectiveScope === "out-of-scope") return "";
    var stored = storedScope(item);
    if (stored !== "in-scope" && stored !== "read-only") return "";
    if (!treatsAsSafetyCritical(item) || item._safetyUnconfirmed) return "";
    var authEmpty = typeof item.authRef !== "string" || !item.authRef.trim();
    var noteEmpty = typeof item.note !== "string" || !item.note.trim();
    var bits = [];
    if (authEmpty) bits.push("authorization reference");
    if (noteEmpty) bits.push("safety limits (boundary note)");
    if (!bits.length) return "";
    return "Missing: " + bits.join(", ") + ".";
  }

  function layer5OwnerUnset(item) {
    return !!(item && item.effectiveScope === "unresolved" && storedScope(item));
  }

  function needsDoNotTest(item) {
    if (!item || isIncompleteDraft(item) || item._unreadable) return false;
    if (item.effectiveScope === "out-of-scope") return false;
    if (item._safetyUnconfirmed) return true;
    if (layer5OwnerUnset(item)) return true;
    if (safetyMissingPhrase(item)) return true;
    return false;
  }

  function doNotTestReasons(item) {
    var parts = [];
    if (item && item._safetyUnconfirmed) parts.push(CORRECT_SAFETY_STATUS);
    if (layer5OwnerUnset(item)) parts.push(CHOOSE_LAYER5_OWNER);
    var missing = safetyMissingPhrase(item);
    if (missing) parts.push(missing);
    return parts;
  }

  function incompleteLead(item, opts) {
    opts = opts || {};
    var n = formRowNumber(item);
    var name = item && typeof item.name === "string" ? item.name.trim() : "";
    var layers = layersTextFor(item);
    var lead = "Asset " + n + ", incomplete";
    if (opts.withName && name) {
      lead += ": " + name;
      if (opts.withLayers && layers) lead += " (" + layers + ")";
    }
    return lead + ".";
  }

  function incompleteCopy(item, opts) {
    var missing = incompleteMissingFields(item);
    var miss = missing.length ? " Missing: " + missing.join(", ") + "." : "";
    return incompleteLead(item, opts) + miss;
  }

  function tagsFor(item) {
    var tags = [];
    if (isIncompleteDraft(item)) return tags;
    if (item.effectiveScope === "invalid") tags.push("[INVALID ENTRY]");
    if (item._safetyUnconfirmed) tags.push("[SAFETY-CRITICAL UNCONFIRMED]");
    else if (treatsAsSafetyCritical(item)) tags.push("[SAFETY-CRITICAL]");
    if (item.effectiveScope === "out-of-scope") {
      tags.push("[OUT OF SCOPE]");
      return tags;
    }
    if (needsDoNotTest(item)) {
      tags.push("[DO NOT TEST]");
      if (storedScope(item) === "read-only" || item.effectiveScope === "read-only") tags.push("[NO WRITES]");
      return tags;
    }
    if (item.effectiveScope === "read-only") tags.push("[NO WRITES]");
    else if (item.effectiveScope === "in-scope") tags.push("[IN SCOPE]");
    return tags;
  }

  function noteDisplayFor(item) {
    var note = typeof item.note === "string" ? item.note : "";
    if (item._textUnreadable && item._textUnreadable.note) {
      return "Unreadable value kept for correction: " + jsonText(item.note);
    }
    if (note) return note;
    var safety = treatsAsSafetyCritical(item);
    var stored = storedScope(item);
    var eff = item.effectiveScope;
    if (safety || stored === "read-only" || stored === "out-of-scope" || eff === "read-only" || eff === "out-of-scope") {
      return "Note: not given";
    }
    return "";
  }

  function layersTextFor(item) {
    var list = Array.isArray(item.layers) ? item.layers : [];
    if (item._unreadable) return "";
    return list.map(function (code) { return String(code); }).join(", ");
  }

  function layersCsvFor(item) {
    var list = Array.isArray(item.layers) ? item.layers : [];
    return list.map(function (code) { return String(code); }).join("; ");
  }

  function effectiveScopeLabel(item) {
    var stored = storedScope(item);
    var eff = item.effectiveScope;
    if (eff !== stored && stored && (eff === "out-of-scope" || eff === "unresolved" || eff === "read-only" || eff === "in-scope")) {
      if (eff === "out-of-scope" && item.conflicts && item.conflicts.length) {
        return "Out of scope (layer " + item.conflicts[0] + " is out of scope; stored scope: " + SCOPE_LABELS[stored] + ")";
      }
    }
    return SCOPE_LABELS[eff] || SCOPE_LABELS.invalid;
  }

  function safetyText(item) {
    if (item._safetyUnconfirmed) return "Unconfirmed";
    return item.safetyCritical === true ? "Yes" : "No";
  }

  function displayName(item) {
    if (item._unreadable) return "[INVALID ENTRY] Asset entry " + (item._index + 1) + " could not be read. Original value kept for correction.";
    return item.name || "";
  }

  function itemWarnings(item, issues) {
    return issues.filter(function (row) {
      return row.assetId === item.id && row.code !== "ASSET_IMPORT_FAILED";
    }).map(function (row) { return row.message; });
  }

  function fieldLines(item) {
    var lines = [];
    if (item.effectiveScope && storedScope(item) && item.effectiveScope !== storedScope(item)) {
      lines.push("Stored scope: " + (SCOPE_LABELS[storedScope(item)] || String(item.scope)) + "; effective scope: " + effectiveScopeLabel(item));
    }
    if (typeof item.authRef === "string" && item.authRef) {
      lines.push("Authorization reference: " + item.authRef);
    } else if (item._textUnreadable && item._textUnreadable.authRef) {
      lines.push("Authorization reference: Unreadable value kept for correction: " + jsonText(item.authRef));
    }
    if (typeof item.componentRef === "string" && item.componentRef) {
      lines.push("Threat Model component reference: " + item.componentRef);
    }
    if (item._safetyUnconfirmed) lines.push("Safety-critical: Unconfirmed");
    if (item._unreadable || (item._writeOriginal && item._unreadable)) {
      lines.push("Original value kept for correction: " + jsonText(item._originalValue));
    } else if (item._keptLayersOriginal) {
      lines.push("Original value kept for correction: " + jsonText(item._layersOriginal != null ? item._layersOriginal : item.layers));
    }
    return lines;
  }

  function joinNote(base, item) {
    var note = noteDisplayFor(item);
    if (!note) return base;
    if (/\.$/.test(base)) return base + " " + note;
    return base + ". " + note;
  }

  function requestedScopeSuffix(item) {
    var label = requestedScopeLabel(item);
    return label ? " Requested scope: " + label + "." : "";
  }

  function formStatusText(item) {
    if (!item || item._unreadable) return "";
    if (isIncompleteDraft(item)) return incompleteCopy(item, { withName: false, withLayers: false });
    if (!needsDoNotTest(item)) return "";
    var parts = ["DO NOT TEST."];
    var layer5 = layer5OwnerUnset(item);
    var missing = safetyMissingPhrase(item);
    var unconfirmed = !!item._safetyUnconfirmed;
    var readOnly = storedScope(item) === "read-only";
    if (unconfirmed) parts.push(CORRECT_SAFETY_STATUS);
    if (layer5) parts.push(CHOOSE_LAYER5_OWNER);
    if (layer5 && readOnly) parts.push("NO WRITES.");
    if (missing) parts.push(missing);
    if (missing && !unconfirmed && !layer5) parts.push(PLANNING_SAVE_UI);
    else if (layer5 && !missing && !unconfirmed) {
      var req = requestedScopeLabel(item);
      if (req) parts.push("Requested scope: " + req + ".");
    }
    return parts.join(" ").replace(/\s+/g, " ").trim();
  }

  function summaryLine(item) {
    if (isIncompleteDraft(item)) return incompleteCopy(item, { withName: true, withLayers: false });
    var tags = tagsFor(item).join(" ");
    var name = displayName(item);
    var layers = layersTextFor(item);
    var who = ((tags ? tags + " " : "") + name + (layers ? " (" + layers + ")" : "")).replace(/\s+$/g, "");
    if (needsDoNotTest(item)) {
      var reasons = doNotTestReasons(item).join(" ");
      var lead = who ? who + ". " + reasons : reasons;
      return joinNote((lead + requestedScopeSuffix(item)).replace(/\s+/g, " ").trim(), item);
    }
    var note = noteDisplayFor(item);
    if (!who) return note || "";
    if (note) return who + ". " + note;
    return who + ".";
  }

  function cueBoundText(item) {
    if (isIncompleteDraft(item)) {
      var name = item && typeof item.name === "string" ? item.name.trim() : "";
      return incompleteLead(item, { withName: !!name, withLayers: false }).replace(/\.$/, "");
    }
    if (needsDoNotTest(item)) {
      var bits = ["DO NOT TEST."];
      var layer5 = layer5OwnerUnset(item);
      var readOnly = storedScope(item) === "read-only";
      if (item._safetyUnconfirmed) bits.push(CORRECT_SAFETY_STATUS);
      if (layer5) bits.push(CHOOSE_LAYER5_OWNER);
      if (readOnly) bits.push("NO WRITES.");
      var missing = safetyMissingPhrase(item);
      if (missing) bits.push(missing);
      return bits.join(" ").replace(/\s+/g, " ").trim().replace(/\.$/, "");
    }
    if (item._safetyUnconfirmed && item.effectiveScope !== "read-only" && item.effectiveScope !== "out-of-scope") {
      return "UNCONFIRMED";
    }
    if (CUE_BOUND_LABELS[item.effectiveScope]) return CUE_BOUND_LABELS[item.effectiveScope];
    return "INVALID";
  }

  function cueText(item) {
    if (isIncompleteDraft(item)) {
      var name = item && typeof item.name === "string" ? item.name.trim() : "";
      return incompleteLead(item, { withName: !!name, withLayers: false });
    }
    var bound = cueBoundText(item);
    var name = displayName(item) || (item && item.name) || "";
    if (!/\.$/.test(bound)) bound += ".";
    if (!name) return bound;
    return name + ": " + bound;
  }

  function calloutBody(item) {
    if (isIncompleteDraft(item)) return incompleteCopy(item, { withName: true, withLayers: true }).replace(/^\s+/, "");
    var tags = tagsFor(item).join(" ");
    var note = noteDisplayFor(item);
    var layers = layersTextFor(item);
    var name = displayName(item);
    var base = (tags ? tags + " " : "") + item.id + ": " + name;
    if (layers) base += " (" + layers + ")";
    if (needsDoNotTest(item)) {
      var reasons = doNotTestReasons(item).join(" ");
      base += ". " + reasons + requestedScopeSuffix(item);
      return joinNote(base.replace(/\s+/g, " ").trim(), item);
    }
    if (note) base += ": " + note;
    return base;
  }

  function calloutLine(item, index) {
    return (index + 1) + ". " + calloutBody(item);
  }

  function computeAssets(state, helpers) {
    state = normalizeAssets(state);
    var keepCodes = {
      ASSET_CONFLICT_LAYER_OUT_OF_SCOPE: true,
      ASSET_CONFLICT_LAYER_UNRESOLVED: true,
      ASSET_SAFETY_AUTH_NOTE_REQUIRED: true,
      ASSET_SAFETY_NOTE_MISSING: true,
      ASSET_NOTE_MISSING: true
    };
    var issues = (state.assetIssues || []).filter(function (row) { return !keepCodes[row.code]; });
    (state.assets || []).forEach(function (item) {
      computeItemScope(state, item, helpers, issues);
      addSoftIssues(item, issues);
    });
    state.assetIssues = issues;
    var ordered = sortedAssets(state.assets || []);
    var views = ordered.map(function (item, index) {
      var warnings = itemWarnings(item, issues);
      var extras = fieldLines(item);
      warnings.forEach(function (msg) { extras.push("Warning: " + msg); });
      var note = noteDisplayFor(item);
      return {
        id: item.id,
        name: displayName(item),
        layersText: layersTextFor(item),
        layersCsv: layersCsvFor(item),
        storedScope: storedScope(item) || String(item.scope == null ? "" : item.scope),
        storedScopeLabel: SCOPE_LABELS[storedScope(item)] || (item.scope == null ? "" : String(item.scope)),
        effectiveScope: item.effectiveScope,
        effectiveScopeLabel: effectiveScopeLabel(item),
        safetyCriticalText: safetyText(item),
        authRef: typeof item.authRef === "string" ? item.authRef : "",
        componentRef: typeof item.componentRef === "string" ? item.componentRef : "",
        note: typeof item.note === "string" ? item.note : "",
        noteDisplay: note,
        warnings: warnings,
        tags: tagsFor(item),
        lines: extras,
        calloutLine: calloutLine(item, index),
        calloutBody: calloutBody(item),
        summaryLine: summaryLine(item),
        formStatusText: formStatusText(item),
        cueText: cueText(item),
        cueBound: cueBoundText(item),
        formRowNumber: formRowNumber(item),
        incompleteDraft: !!isIncompleteDraft(item),
        doNotTest: !!needsDoNotTest(item),
        originalJson: item._writeOriginal ? jsonText(item._originalValue) : "",
        unreadable: !!item._unreadable,
        invalid: !!item._invalid,
        safetyUnconfirmed: !!item._safetyUnconfirmed,
        safetyCritical: treatsAsSafetyCritical(item),
        layerCodes: readableLayerCodes(item),
        conflicts: item.conflicts || [],
        sourceItem: item
      };
    });
    return views;
  }

  function affectedLayerCodes(state) {
    var codes = [];
    (state.assets || []).forEach(function (item) {
      if (!(item._invalid || item._unreadable || item._safetyUnconfirmed)) return;
      readableLayerCodes(item).forEach(function (code) {
        if (codes.indexOf(code) === -1) codes.push(code);
      });
    });
    if (state.assetImportFailed && codes.length === 0) return LAYER_ORDER.slice();
    return codes;
  }

  function showAssetScopePrompt(state) {
    state = state || {};
    var assets = state.assets;
    if (state.assetImportFailed) return false;
    if (Array.isArray(assets) && assets.length > 0) return false;
    var vertical = state.vertical || "";
    if (HIGH_RISK_VERTICALS.indexOf(vertical) !== -1) return true;
    var dep = Array.isArray(state.deploymentCharacteristics) ? state.deploymentCharacteristics : [];
    return dep.indexOf("on-premises") !== -1 || dep.indexOf("air-gapped-disconnected") !== -1;
  }

  function workingAssetList(state) {
    return (state.assets || []).map(function (item) {
      if (item && item._unreadable) return cloneValue(item._originalValue);
      var row = exportableItem(item);
      if (item && item.userDraft) row.userDraft = true;
      if (item && typeof item.name === "string") row.name = item.name;
      if (item && typeof item.note === "string") row.note = item.note;
      if (item && typeof item.authRef === "string") row.authRef = item.authRef;
      if (item && item._keptLayersOriginal && Array.isArray(item.layers)) row.layers = cloneValue(item.layers);
      return row;
    });
  }

  function restoreNonArrayOriginal(state, original) {
    if (original == null || Array.isArray(original)) return state;
    state.assetsOriginal = cloneValue(original);
    state.assetImportFailed = true;
    var has = (state.assetIssues || []).some(function (row) { return row.code === "ASSET_IMPORT_FAILED"; });
    if (!has) {
      state.assetIssues = state.assetIssues || [];
      state.assetIssues.push(issue("ASSET_LIST_NOT_ARRAY", "error", "", "assets", "assets is not an array."));
      state.assetIssues.push(issue("ASSET_IMPORT_FAILED", "error", "", "assets", IMPORT_WARNING));
    }
    return state;
  }

  function serializeAssetsForSave(state, opts) {
    opts = opts || {};
    if (!state) return { include: false, value: undefined };
    if (state.assetImportFailed && state.assetsOriginal != null && !Array.isArray(state.assetsOriginal)) {
      return { include: true, value: cloneValue(state.assetsOriginal) };
    }
    var list = state.assets || [];
    if (!list.length && !state.assetImportFailed) return { include: false, value: undefined };
    return {
      include: true,
      value: list.map(function (item) {
        var row = exportableItem(item);
        if (item && item.userDraft && opts.keepUserDraft) row.userDraft = true;
        return row;
      })
    };
  }

  function cueBoundLabel(view) {
    view = view || {};
    if (view.cueBound) return view.cueBound;
    if (view.sourceItem) return cueBoundText(view.sourceItem);
    if (view.safetyUnconfirmed && view.effectiveScope !== "read-only" && view.effectiveScope !== "out-of-scope") {
      return "UNCONFIRMED";
    }
    if (CUE_BOUND_LABELS[view.effectiveScope]) return CUE_BOUND_LABELS[view.effectiveScope];
    return "INVALID";
  }

  function hasAssetEntries(state) {
    if (!state) return false;
    if (state.assetImportFailed) return true;
    return Array.isArray(state.assets) && state.assets.length > 0;
  }

  function mapThreatModelCandidate(component) {
    component = component || {};
    return {
      name: component.name || "",
      layers: component.layer ? [component.layer] : [],
      componentRef: component.id || "",
      source: "threat-model-candidate"
    };
  }

  function recordHasAssetsOnly(state) {
    return hasAssetEntries(state);
  }

  function blankAssetRow() {
    return {
      id: "",
      name: "",
      layers: [],
      scope: "",
      safetyCritical: false,
      note: "",
      authRef: "",
      componentRef: "",
      source: "entered",
      userDraft: true
    };
  }

  return {
    FORBIDDEN_KEYS: FORBIDDEN_KEYS,
    HIGH_RISK_VERTICALS: HIGH_RISK_VERTICALS,
    ASSET_HEADING: ASSET_HEADING,
    CSV_MARKER: CSV_MARKER,
    IMPORT_WARNING: IMPORT_WARNING,
    IMPORT_WARNING_EXPORT: IMPORT_WARNING_EXPORT,
    SAFETY_BANNER: SAFETY_BANNER,
    STANDARD_LINE: STANDARD_LINE,
    AUTH_REMINDER: AUTH_REMINDER,
    CSV_AUTH_REMINDER: CSV_AUTH_REMINDER,
    CSV_ASSET_COLUMNS: CSV_ASSET_COLUMNS,
    SCOPE_LABELS: SCOPE_LABELS,
    NOTE_MISSING_UI: NOTE_MISSING_UI,
    SAFETY_AUTH_NOTE_UI: SAFETY_AUTH_NOTE_UI,
    PLANNING_SAVE_UI: PLANNING_SAVE_UI,
    CHOOSE_LAYER5_OWNER: CHOOSE_LAYER5_OWNER,
    CORRECT_SAFETY_STATUS: CORRECT_SAFETY_STATUS,
    INDEPENDENCE_REVIEW_TEXT: INDEPENDENCE_REVIEW_TEXT,
    LAYER_ORDER: LAYER_ORDER,
    normalizeAssets: normalizeAssets,
    computeAssets: computeAssets,
    serializeAssetsForSave: serializeAssetsForSave,
    showAssetScopePrompt: showAssetScopePrompt,
    hasAssetEntries: hasAssetEntries,
    mapThreatModelCandidate: mapThreatModelCandidate,
    recordHasAssetsOnly: recordHasAssetsOnly,
    blankAssetRow: blankAssetRow,
    workingAssetList: workingAssetList,
    restoreNonArrayOriginal: restoreNonArrayOriginal,
    malformedListLocked: malformedListLocked,
    isIncompleteDraft: isIncompleteDraft,
    sanitizeValue: sanitizeValue,
    cueBoundLabel: cueBoundLabel,
    formStatusText: formStatusText,
    summaryLine: summaryLine,
    cueText: cueText,
    calloutBody: calloutBody,
    needsDoNotTest: needsDoNotTest,
    safetyMissingPhrase: safetyMissingPhrase,
    layer5OwnerUnset: layer5OwnerUnset,
    formRowNumber: formRowNumber,
    incompleteMissingFields: incompleteMissingFields,
    incompleteCopy: incompleteCopy,
    affectedLayerCodes: affectedLayerCodes,
    treatsAsSafetyCritical: treatsAsSafetyCritical,
    sortedAssets: sortedAssets,
    exportableItem: exportableItem,
    jsonText: jsonText
  };
});
