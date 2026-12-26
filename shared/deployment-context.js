/* Local-only Shared Responsibility Framework (SRF) deployment context
 * transfer envelope (srf-deployment-context version 1.1).
 * Runs in the browser only. It does not send deployment details. */
(function (root) {
  "use strict";

  var MAX_BYTES = 65536;
  var MAX_DEPTH = 8;
  var MAX_KEYS = 128;
  var MAX_ARRAY = 32;
  var MAX_STRING = 512;

  var ARTIFACT_TYPE = "srf-deployment-context";
  var SCHEMA_VERSION = "1.1";
  var MATRIX_VERSION = "1.1";
  var OVERSIGHT_VERSION = "1.1";
  var SNAP_ID_RE = /^snap\.[a-z0-9-]+$/;
  var OVERLAY_ID_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
  var UNSAFE_NAME_RE = /[\u0000-\u001F\u007F-\u009F\u061C\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069]/;

  var TOOL_NAMES = {
    "srf-decision-record": true,
    "srf-redteam-scope": true,
    "srf-threat-model": true,
    "srf-regulation-discovery": true
  };
  var ADR_RT_MODELS = {
    "AI-SaaS": true,
    "AI-PaaS": true,
    "Agent-PaaS": true,
    "IaaS": true,
    "Self-Managed": true
  };

  var PRIVACY_NOTICE = "This tool reads the file on this device. It sends no deployment details.";
  var WORKING_BANNER = "Working record. Not approved.";
  var SNAPSHOT_NOTE = "This tool does not check whether these are current, and it does not change any value because of them.";
  var AI_SAAS_NOTICE = "AI-SaaS is the default value. Check this box only if you confirmed AI-SaaS for this deployment.";
  var CREATE_LABEL = "Create a new record";
  var CANCEL_LABEL = "Cancel";
  var DELETE_REPORT_LABEL = "Delete report";
  var DELETE_RECORD_LABEL = "Delete local record";
  var IDENTITY_ACK = "This system name already appears on a local record with a different context identifier. Create a distinct new record.";
  var STALE_TAB_MESSAGE = "This page is out of date because another tab changed local records. Reload this page. No records were changed.";
  var MSG_SCHEMA_10 = "This transfer file was saved in an older format (version 1.0). This updated tool reads only the newer format (version 1.1). Nothing in your current work was changed. To fix this, open the tool that created the file, make sure that page is up to date, and use Download deployment context to save a new transfer file. Then preview the new file here.";
  var MSG_SOURCE_SCHEMA_10 = "This transfer file names an older format version (1.0) for the tool that created it. This updated tool reads only the newer format (version 1.1). Nothing in your current work was changed. To fix this, open the tool that created the file, make sure that page is up to date, and use Download deployment context to save a new transfer file. Then preview the new file here.";
  var MSG_SCHEMA_OTHER = "This transfer file uses a format version this tool cannot read. Transfer files must use version 1.1. Nothing in your current work was changed. Open the tool that created the file and use Download deployment context to save a new transfer file.";
  var MSG_SOURCE_SCHEMA_OTHER = "This file uses a source schema version this transfer cannot read. Context files must use source schema version 1.1 (text). Reopen a corrected context file.";
  var NOT_SUPPORTED_REASON = "This tool does not use this value. It is shown for reference only.";
  var CHOOSER_HEADING = "Your choice for this tool";
  var CHOOSER_LABEL = "Operating model for the new record";
  var CHOOSER_PLACEHOLDER = "Choose an operating model";
  var CHOOSER_HELP = "This transfer file did not provide an operating model that this tool can use. Choose one before you continue.";
  var CHOOSER_REASON = "Choose an operating model to continue.";
  var CHOOSER_INVALID = "Choose an operating model before you create the new record.";
  var CHOOSER_LABEL_TM = "Operating model for the new model";
  var CHOOSER_LABEL_RD = "Operating model for the new answers";
  var CHOOSER_INVALID_TM = "Choose an operating model before you create the new model.";
  var CHOOSER_INVALID_RD = "Choose an operating model before you create the new answers.";
  var CREATE_LABEL_TM = "Create a new model";
  var CREATE_LABEL_RD = "Create new answers";
  var RD_MIXED_NOTE = "Mixed / multi-model is available here because you can choose it yourself. It is never copied from a transfer file.";
  var SYSTEM_NAME_REQUIRED = "Type a system name before you create the new model.";
  var SYSTEM_REF_REASON = "This is for reference only. It is not copied into 'What does it do?' and it is not used to find regulations.";
  var STALE_RD_PREVIEW = "The preview did not open. Another tab changed the saved Regulation Discovery answers, so this page is out of date. Reload this page to see the newer answers.";
  var STALE_RD_REPLACE = "Nothing was replaced. Another tab changed the saved Regulation Discovery answers, so this page is out of date. Open the other tab to see the newer answers. If you reload this page, you will see the newer answers, and any change made only in this tab will be lost.";
  var STALE_RD_DOWNLOAD = "Nothing was downloaded. Another tab changed the saved Regulation Discovery answers, so this page is out of date and cannot save a backup of the newer answers. Open the other tab and use Download current answers there. If you reload this page, you will see the newer answers, and any change made only in this tab will be lost.";
  var STALE_RD_UNDO = "Undo did not run. Another tab changed the saved Regulation Discovery answers after the transfer, so this page is out of date. Open the other tab to see the newer answers. If you reload this page, you will see the newer answers.";
  var STALE_RD_SAVE = "Nothing was saved. Another tab changed the saved Regulation Discovery answers, so this page is out of date. Open the other tab to see the newer answers. If you reload this page, you will see the newer answers, and any change made only in this tab will be lost.";
  var STALE_RD_RESET = "Nothing was reset. Another tab changed the saved Regulation Discovery answers, so this page is out of date. Open the other tab to see the newer answers. If you reload this page, you will see the newer answers, and any change made only in this tab will be lost.";
  var PRESERVE_TM_MESSAGE = "The open Threat Model has changes that are not saved anywhere. Download the open model first, or confirm that it will be replaced.";
  var PRESERVE_RD_MESSAGE = "Regulation Discovery keeps one set of answers in this browser. Download the current answers first, or confirm that they will be replaced.";
  var DOWNLOAD_STARTED_NOTE = "Download started. Your browser may ask where to save the file. Nothing has been replaced.";
  var CONTEXT_FILE_NAME = "srf-deployment-context.json";
  var HANDOFF_HEADING = "Use this file next in...";
  var HANDOFF_INTRO = "Open one of these tools, choose Preview deployment context, and pick the file you downloaded.";
  var HANDOFF_FOOT = "These links open the tool only. They do not carry your file or your answers. The file stays on your device unless you move it.";
  var DOWNLOAD_OK_MESSAGE = "Downloaded " + CONTEXT_FILE_NAME + ". To use it, open one of the tools listed under Use this file next in and choose Preview deployment context.";
  var HANDOFF_STYLE_ID = "dc-handoff-style";
  var HANDOFF_TOOLS = [
    {
      id: "srf-regulation-discovery",
      href: "/tools/regulation-discovery/",
      name: "Regulation Discovery",
      why: "review the checked facts before you use them in a regulatory profile."
    },
    {
      id: "srf-threat-model",
      href: "/tools/threat-model/",
      name: "Layer-by-layer threat model",
      why: "review the checked facts before you use them in a threat model."
    },
    {
      id: "srf-decision-record",
      href: "/tools/decision-record/",
      name: "Accountability Decision Record",
      why: "start a new decision record from the checked facts."
    },
    {
      id: "srf-redteam-scope",
      href: "/tools/redteam-scope/",
      name: "Red Team Scoping Tool",
      why: "start a new scoping record from the checked facts."
    }
  ];
  var STORE_DAMAGED_MESSAGE = "Saved local records on this device are damaged. This page left them unchanged. Reload after you restore a backup, or clear this site's storage for this tool.";
  var TM_MODELS = {
    "AI-SaaS": true,
    "AI-PaaS": true,
    "Agent-PaaS": true,
    "IaaS": true
  };
  var RD_MODELS = {
    "AI-SaaS": true,
    "AI-PaaS": true,
    "Agent-PaaS": true,
    "IaaS": true,
    MIXED: true
  };
  var RD_MODEL_TO_INPUT = {
    "AI-SaaS": "AI_SAAS",
    "AI-PaaS": "AI_PAAS",
    "Agent-PaaS": "AGENT_PAAS",
    IaaS: "IAAS",
    MIXED: "MIXED"
  };
  var RD_VERTICAL_TO_INPUT = {
    healthcare: "HEALTHCARE",
    finance: "FINANCIAL_SERVICES",
    insurance: "INSURANCE",
    "public-sector": "PUBLIC_SECTOR"
  };
  var OMITTED_LABELS = {
    org: "Organization",
    vendor: "Vendor",
    modelOwnership: "Model ownership",
    deploymentCharacteristics: "Deployment characteristics",
    providerEnforcedTermination: "Provider-enforced termination",
    decision: "Decision",
    approver: "Approver",
    date: "Date",
    review: "Review",
    layers: "Layers",
    gaps: "Gaps",
    testers: "Testers",
    window: "Window",
    evidenceNotes: "Evidence notes",
    authRef: "Authorization reference",
    supporting: "Supporting",
    interventionContact: "Intervention contact",
    inventoryRef: "Inventory reference",
    inventoryLastReviewed: "Inventory last reviewed",
    contractClauseRef: "Contract clause reference",
    includedExcludedThreats: "Included or excluded threats",
    assets: "Assets"
  };

  var CORE_MODELS = {
    "AI-SaaS": true,
    "AI-PaaS": true,
    "Agent-PaaS": true,
    "IaaS": true
  };
  var ALL_MODELS = {
    "AI-SaaS": true,
    "AI-PaaS": true,
    "Agent-PaaS": true,
    "IaaS": true,
    "Self-Managed": true,
    "Federated-Consortium": true
  };
  var VERTICALS = {
    finance: true,
    healthcare: true,
    insurance: true,
    "public-sector": true,
    defense: true,
    manufacturing: true
  };
  var AUTONOMY = { L0: true, L1: true, L2: true, L3: true, L4: true, L5: true };
  var OVERRIDE = { T1: true, T2: true, T3: true, T4: true, T5: true };
  var OMITTED_ENUM = {
    org: true,
    vendor: true,
    modelOwnership: true,
    deploymentCharacteristics: true,
    providerEnforcedTermination: true,
    decision: true,
    approver: true,
    date: true,
    review: true,
    layers: true,
    gaps: true,
    testers: true,
    window: true,
    evidenceNotes: true,
    authRef: true,
    supporting: true,
    interventionContact: true,
    inventoryRef: true,
    inventoryLastReviewed: true,
    contractClauseRef: true,
    includedExcludedThreats: true,
    assets: true
  };
  var NATIVE_MARKERS = {
    testers: true,
    window: true,
    evidenceNotes: true,
    authRef: true,
    decision: true,
    approver: true
  };
  var ROOT_ALLOWED = {
    artifact_type: true,
    schema_version: true,
    target_tool: true,
    identity: true,
    source: true,
    vocabularies: true,
    confirmed_facts: true,
    omitted_fields: true
  };
  var IDENTITY_ALLOWED = {
    local_namespace: true,
    context_id: true,
    context_revision: true,
    deployment_boundary: true,
    created_at: true,
    as_of: true,
    snapshot_id: true,
    snapshot_time: true,
    active_overlays: true
  };
  var SOURCE_ALLOWED = {
    source_artifact_type: true,
    source_schema_version: true,
    source_local_ref: true,
    exported_by_user_confirmed: true
  };
  var VOCAB_ALLOWED = { matrix_version: true, oversight_levels_version: true };
  var FACT_ALLOWED = { system: true, model: true, vertical: true, autonomy: true, override: true };
  var FACT_KEYS = ["system", "model", "vertical", "autonomy", "override"];
  var NS_RE = /^local:[a-z0-9][a-z0-9._-]{1,62}$/;
  var CTX_RE = /^ctx-[a-zA-Z0-9_-]{8,64}$/;
  var DATE_RE = /^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;
  var DT_RE = /^([0-9]{4})-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])[Tt]([01][0-9]|2[0-3]):([0-5][0-9]):([0-5][0-9]|60)(\.[0-9]+)?([Zz]|([+-])([01][0-9]|2[0-3]):([0-5][0-9]))$/;

  var REPORTS_KEY = "srf-transfer-reports-v1";
  var DUTIES_KEY = "srf-deployment-duties-v1";
  var ADR_RECORDS_KEY = "srf-decision-record-records-v1";
  var RT_RECORDS_KEY = "srf-redteam-scope-records-v1";

  function isPlainObject(v) {
    return !!v && typeof v === "object" && !Array.isArray(v);
  }
  function isForbiddenKey(key) {
    return key === "__proto__" || key === "constructor" || key === "prototype";
  }
  function fail(message) {
    return { ok: false, error: message };
  }
  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }
  function ownNames(obj) {
    return Object.getOwnPropertyNames(obj);
  }
  function daysInMonth(year, month) {
    if (month === 2) {
      var leap = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
      return leap ? 29 : 28;
    }
    return [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month];
  }
  function calendarDateOk(year, month, day) {
    if (month < 1 || month > 12) return false;
    return day >= 1 && day <= daysInMonth(year, month);
  }
  function parseDateOnly(value) {
    if (typeof value !== "string" || !DATE_RE.test(value)) return null;
    var year = Number(value.slice(0, 4));
    var month = Number(value.slice(5, 7));
    var day = Number(value.slice(8, 10));
    if (!calendarDateOk(year, month, day)) return null;
    return { year: year, month: month, day: day };
  }
  function parseDateTime(value) {
    if (typeof value !== "string") return null;
    var m = DT_RE.exec(value);
    if (!m) return null;
    var year = Number(m[1]);
    var month = Number(m[2]);
    var day = Number(m[3]);
    var hour = Number(m[4]);
    var minute = Number(m[5]);
    var secWhole = Number(String(m[6]).split(".")[0]);
    if (!calendarDateOk(year, month, day)) return null;
    var tz = m[8];
    var sign = m[9] === "-" ? -1 : 1;
    var offH = m[10] ? Number(m[10]) : 0;
    var offM = m[11] ? Number(m[11]) : 0;
    if (tz === "Z" || tz === "z") {
      offH = 0;
      offM = 0;
      sign = 1;
    }
    if (secWhole === 60) {
      var utcMin = hour * 60 + minute - sign * (offH * 60 + offM);
      utcMin = ((utcMin % 1440) + 1440) % 1440;
      if (utcMin !== 23 * 60 + 59) return null;
    }
    return true;
  }
  function nonEmptyTrim(value) {
    return typeof value === "string" && value.trim() !== "";
  }

  function scanJsonText(text) {
    var i = 0;
    var n = text.length;
    function err(msg) { return msg; }
    function skipWs() {
      while (i < n) {
        var c = text.charAt(i);
        if (c === " " || c === "\t" || c === "\n" || c === "\r") i += 1;
        else break;
      }
    }
    function parseString() {
      if (text.charAt(i) !== "\"") throw new Error("expected string");
      i += 1;
      var out = "";
      while (i < n) {
        var c = text.charAt(i);
        i += 1;
        if (c === "\"") return out;
        if (c === "\\") {
          if (i >= n) throw new Error("bad escape");
          var e = text.charAt(i);
          i += 1;
          if (e === "u") {
            var hex = text.slice(i, i + 4);
            if (!/^[0-9a-fA-F]{4}$/.test(hex)) throw new Error("bad unicode");
            out += String.fromCharCode(parseInt(hex, 16));
            i += 4;
          } else if (e === "\"" || e === "\\" || e === "/") out += e;
          else if (e === "b") out += "\b";
          else if (e === "f") out += "\f";
          else if (e === "n") out += "\n";
          else if (e === "r") out += "\r";
          else if (e === "t") out += "\t";
          else throw new Error("bad escape");
        } else {
          out += c;
        }
      }
      throw new Error("unterminated string");
    }
    function parseValue() {
      skipWs();
      if (i >= n) throw new Error("unexpected end");
      var c = text.charAt(i);
      if (c === "{") return parseObject();
      if (c === "[") return parseArray();
      if (c === "\"") { parseString(); return; }
      if (c === "t" && text.slice(i, i + 4) === "true") { i += 4; return; }
      if (c === "f" && text.slice(i, i + 5) === "false") { i += 5; return; }
      if (c === "n" && text.slice(i, i + 4) === "null") { i += 4; return; }
      if (c === "-" || (c >= "0" && c <= "9")) {
        var start = i;
        if (c === "-") i += 1;
        while (i < n && text.charAt(i) >= "0" && text.charAt(i) <= "9") i += 1;
        if (text.charAt(i) === ".") {
          i += 1;
          while (i < n && text.charAt(i) >= "0" && text.charAt(i) <= "9") i += 1;
        }
        if (text.charAt(i) === "e" || text.charAt(i) === "E") {
          i += 1;
          if (text.charAt(i) === "+" || text.charAt(i) === "-") i += 1;
          while (i < n && text.charAt(i) >= "0" && text.charAt(i) <= "9") i += 1;
        }
        if (i === start || (text.charAt(start) === "-" && i === start + 1)) throw new Error("bad number");
        return;
      }
      throw new Error("unexpected token");
    }
    function parseObject() {
      i += 1;
      skipWs();
      var seen = {};
      if (text.charAt(i) === "}") { i += 1; return; }
      while (true) {
        skipWs();
        var key = parseString();
        if (isForbiddenKey(key)) throw new Error("forbidden key " + key);
        if (hasOwn(seen, key)) throw new Error("duplicate key " + key);
        seen[key] = true;
        skipWs();
        if (text.charAt(i) !== ":") throw new Error("expected colon");
        i += 1;
        parseValue();
        skipWs();
        var next = text.charAt(i);
        if (next === ",") { i += 1; continue; }
        if (next === "}") { i += 1; return; }
        throw new Error("expected comma");
      }
    }
    function parseArray() {
      i += 1;
      skipWs();
      if (text.charAt(i) === "]") { i += 1; return; }
      while (true) {
        parseValue();
        skipWs();
        var next = text.charAt(i);
        if (next === ",") { i += 1; continue; }
        if (next === "]") { i += 1; return; }
        throw new Error("expected comma");
      }
    }
    try {
      parseValue();
      skipWs();
      if (i !== n) return err("Extra text after the JSON value.");
      return "";
    } catch (e) {
      return e && e.message ? e.message : "This file is not valid JSON.";
    }
  }

  function measureTree(root) {
    var stats = { depth: 0, keys: 0, maxArray: 0, maxString: 0, forbidden: false };
    var stack = [{ value: root, depth: 1 }];
    while (stack.length) {
      var item = stack.pop();
      var value = item.value;
      var depth = item.depth;
      if (depth > stats.depth) stats.depth = depth;
      if (typeof value === "string") {
        if (value.length > stats.maxString) stats.maxString = value.length;
        continue;
      }
      if (value == null || typeof value === "number" || typeof value === "boolean") continue;
      if (Array.isArray(value)) {
        if (value.length > stats.maxArray) stats.maxArray = value.length;
        for (var a = 0; a < value.length; a += 1) {
          stack.push({ value: value[a], depth: depth + 1 });
        }
        continue;
      }
      if (!isPlainObject(value)) continue;
      var names = ownNames(value);
      for (var n = 0; n < names.length; n += 1) {
        var key = names[n];
        stats.keys += 1;
        if (key.length > stats.maxString) stats.maxString = key.length;
        if (isForbiddenKey(key)) stats.forbidden = true;
        if (!hasOwn(value, key)) continue;
        stack.push({ value: value[key], depth: depth + 1 });
      }
    }
    return stats;
  }

  function findNativeMarkers(value, path) {
    var stack = [{ value: value, path: path || "$" }];
    while (stack.length) {
      var item = stack.pop();
      var cur = item.value;
      if (Array.isArray(cur)) {
        for (var i = 0; i < cur.length; i += 1) stack.push({ value: cur[i], path: item.path + "[]" });
        continue;
      }
      if (!isPlainObject(cur)) continue;
      var names = ownNames(cur);
      for (var n = 0; n < names.length; n += 1) {
        var key = names[n];
        if (hasOwn(NATIVE_MARKERS, key)) return key;
        if (hasOwn(cur, key)) stack.push({ value: cur[key], path: item.path + "." + key });
      }
    }
    return "";
  }

  function copyOwn(value) {
    if (value == null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      return value;
    }
    if (Array.isArray(value)) {
      var arr = [];
      for (var i = 0; i < value.length; i += 1) arr.push(copyOwn(value[i]));
      return arr;
    }
    if (!isPlainObject(value)) return null;
    var out = {};
    var names = ownNames(value);
    for (var n = 0; n < names.length; n += 1) {
      var key = names[n];
      if (isForbiddenKey(key)) continue;
      if (!hasOwn(value, key)) continue;
      out[key] = copyOwn(value[key]);
    }
    return out;
  }

  function extraKeys(obj, allowed) {
    var names = ownNames(obj);
    var extra = [];
    for (var i = 0; i < names.length; i += 1) {
      if (!hasOwn(allowed, names[i])) extra.push(names[i]);
    }
    return extra;
  }

  function allowedValue(set, value) {
    return typeof value === "string" && hasOwn(set, value);
  }

  function validateEnvelope(data, destTool) {
    if (!isPlainObject(data)) {
      return "This file is not a deployment context. Preview needs one JSON object. This form was left unchanged.";
    }
    var extraRoot = extraKeys(data, ROOT_ALLOWED);
    if (extraRoot.length) {
      return "This file includes fields a deployment context file cannot carry. Reopen a corrected context file.";
    }
    if (data.artifact_type !== ARTIFACT_TYPE) {
      return "This file is not a deployment context. Open a file downloaded with Download deployment context, or use the native Import JSON control for a saved record.";
    }
    if (data.schema_version === "1.0") {
      return MSG_SCHEMA_10;
    }
    if (data.schema_version !== SCHEMA_VERSION) {
      return MSG_SCHEMA_OTHER;
    }
    var marker = findNativeMarkers(data);
    if (marker) {
      return "This file mixes a native tool record with a deployment context. Use Preview deployment context only for a separate context file.";
    }
    if (hasOwn(data, "target_tool")) {
      if (!allowedValue(TOOL_NAMES, data.target_tool)) {
        return "This file names a target tool this page does not support. Reopen a corrected context file.";
      }
      if (destTool && data.target_tool !== destTool) {
        return "This context file is marked for a different tool. Open it in the named destination.";
      }
    }
    if (!isPlainObject(data.identity) || !isPlainObject(data.source) ||
        !isPlainObject(data.vocabularies) || !isPlainObject(data.confirmed_facts)) {
      return "This file is missing required context blocks. Reopen a corrected context file.";
    }
    if (extraKeys(data.identity, IDENTITY_ALLOWED).length) {
      return "This file includes identity fields this transfer cannot read. Reopen a corrected context file.";
    }
    var idn = data.identity;
    if (typeof idn.local_namespace !== "string" || !NS_RE.test(idn.local_namespace) || idn.local_namespace.length > 64) {
      return "This file has an invalid local namespace. Reopen a corrected context file.";
    }
    if (typeof idn.context_id !== "string" || !CTX_RE.test(idn.context_id) || idn.context_id.length > 68) {
      return "This file has an invalid context identifier. Reopen a corrected context file.";
    }
    if (typeof idn.context_revision !== "number" || !isFinite(idn.context_revision) ||
        Math.floor(idn.context_revision) !== idn.context_revision || idn.context_revision < 1) {
      return "This file has an invalid context revision. Reopen a corrected context file.";
    }
    if (!nonEmptyTrim(idn.deployment_boundary) || idn.deployment_boundary.length > 256 ||
        UNSAFE_NAME_RE.test(idn.deployment_boundary)) {
      return "This file has an empty or invalid deployment boundary. Reopen a corrected context file.";
    }
    if (!parseDateTime(idn.created_at) || String(idn.created_at).length > 40) {
      return "This file has an invalid created-at date and time. Use a full date, time, and time zone. Reopen a corrected context file.";
    }
    if (!parseDateOnly(idn.as_of) || idn.as_of.length > 16) {
      return "This file has an invalid as-of date. Use YYYY-MM-DD. Reopen a corrected context file.";
    }
    if (hasOwn(idn, "snapshot_id") && idn.snapshot_id !== null) {
      if (typeof idn.snapshot_id !== "string" || idn.snapshot_id.length > 128 || !SNAP_ID_RE.test(idn.snapshot_id)) {
        return "This file has an invalid snapshot reference. Reopen a corrected context file.";
      }
    }
    if (hasOwn(idn, "snapshot_time") && idn.snapshot_time !== null) {
      if (!parseDateTime(idn.snapshot_time) || String(idn.snapshot_time).length > 40) {
        return "This file has an invalid snapshot time. Reopen a corrected context file.";
      }
    }
    if (hasOwn(idn, "active_overlays")) {
      if (!Array.isArray(idn.active_overlays) || idn.active_overlays.length > 32) {
        return "This file has an invalid snapshot overlay list. Reopen a corrected context file.";
      }
      for (var o = 0; o < idn.active_overlays.length; o += 1) {
        var ov = idn.active_overlays[o];
        if (typeof ov !== "string" || ov.length < 1 || ov.length > 64 || !OVERLAY_ID_RE.test(ov)) {
          return "This file has an invalid snapshot overlay name. Reopen a corrected context file.";
        }
      }
    }
    if (extraKeys(data.source, SOURCE_ALLOWED).length) {
      return "This file includes source fields this transfer cannot read. Reopen a corrected context file.";
    }
    var src = data.source;
    if (!allowedValue(TOOL_NAMES, src.source_artifact_type)) {
      return "This file names a source tool this transfer cannot read. Reopen a corrected context file.";
    }
    if (src.source_schema_version === "1.0") {
      return MSG_SOURCE_SCHEMA_10;
    }
    if (src.source_schema_version !== SCHEMA_VERSION) {
      return MSG_SOURCE_SCHEMA_OTHER;
    }
    if (!nonEmptyTrim(src.source_local_ref) || src.source_local_ref.length > 128) {
      return "This file has an empty or invalid source reference. Reopen a corrected context file.";
    }
    if (src.exported_by_user_confirmed !== true) {
      return "This file is not marked as confirmed by the user at export. Reopen a corrected context file.";
    }
    if (extraKeys(data.vocabularies, VOCAB_ALLOWED).length) {
      return "This file includes vocabulary fields this transfer cannot read. Reopen a corrected context file.";
    }
    if (data.vocabularies.matrix_version !== MATRIX_VERSION) {
      return "This file uses a matrix version this transfer cannot read. Context files must use matrix version 1.1.";
    }
    var ovv = data.vocabularies.oversight_levels_version;
    if (ovv !== OVERSIGHT_VERSION && ovv !== null) {
      return "This file uses an oversight-levels version this transfer cannot read.";
    }
    if (extraKeys(data.confirmed_facts, FACT_ALLOWED).length) {
      return "This file includes confirmed facts this transfer cannot read. Reopen a corrected context file.";
    }
    var facts = data.confirmed_facts;
    var factCount = 0;
    if (hasOwn(facts, "system")) {
      if (!nonEmptyTrim(facts.system) || facts.system.length > 200 || UNSAFE_NAME_RE.test(facts.system)) {
        return "This file has an empty or invalid system name. Reopen a corrected context file.";
      }
      factCount += 1;
    }
    if (hasOwn(facts, "model")) {
      if (!allowedValue(ALL_MODELS, facts.model)) {
        return "This file names an operating model this transfer cannot read. Reopen a corrected context file.";
      }
      factCount += 1;
    }
    if (hasOwn(facts, "vertical")) {
      if (!allowedValue(VERTICALS, facts.vertical)) {
        return "This file names an industry context this transfer cannot read. Reopen a corrected context file.";
      }
      factCount += 1;
    }
    if (hasOwn(facts, "autonomy")) {
      if (!allowedValue(AUTONOMY, facts.autonomy)) {
        return "This file names an autonomy level this transfer cannot read. Reopen a corrected context file.";
      }
      factCount += 1;
    }
    if (hasOwn(facts, "override")) {
      if (!allowedValue(OVERRIDE, facts.override)) {
        return "This file names an override tier this transfer cannot read. Reopen a corrected context file.";
      }
      factCount += 1;
    }
    if (!factCount) {
      return "This file lists no confirmed facts. Download a context file only after you check at least one fact.";
    }
    if (hasOwn(data, "omitted_fields")) {
      if (!Array.isArray(data.omitted_fields) || data.omitted_fields.length > 32) {
        return "This file has an invalid omitted-fields list. Reopen a corrected context file.";
      }
      for (var om = 0; om < data.omitted_fields.length; om += 1) {
        if (!allowedValue(OMITTED_ENUM, data.omitted_fields[om])) {
          return "This file lists an omitted field name this transfer does not allow. Reopen a corrected context file.";
        }
      }
    }
    return "";
  }

  function trimIdentity(data) {
    data.identity.deployment_boundary = data.identity.deployment_boundary.trim();
    data.source.source_local_ref = data.source.source_local_ref.trim();
    if (data.confirmed_facts.system) data.confirmed_facts.system = data.confirmed_facts.system.trim();
    return data;
  }

  function parseEnvelope(text, opts) {
    opts = opts || {};
    var byteSize = opts.byteSize;
    if (typeof byteSize === "number" && byteSize > MAX_BYTES) {
      return fail("This file is larger than 65,536 bytes (64 kibibytes). Preview did not read the file. This form was left unchanged.");
    }
    if (typeof text !== "string") {
      return fail("This file is not text. Reopen a corrected context file.");
    }
    var scanErr = scanJsonText(text);
    if (scanErr) {
      var low = scanErr.toLowerCase();
      if (low.indexOf("duplicate") !== -1) {
        return fail("This file repeats an object key. Reopen a corrected context file.");
      }
      if (low.indexOf("forbidden") !== -1) {
        return fail("This file includes a reserved object key. Reopen a corrected context file.");
      }
      return fail("This file is not valid JSON. Reopen a corrected context file.");
    }
    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      return fail("This file is not valid JSON. Reopen a corrected context file.");
    }
    var stats = measureTree(parsed);
    if (stats.forbidden) {
      return fail("This file includes a reserved object key. Reopen a corrected context file.");
    }
    if (stats.depth > MAX_DEPTH) {
      return fail("This file nests objects deeper than 8 levels. Reopen a corrected context file.");
    }
    if (stats.keys > MAX_KEYS) {
      return fail("This file has more than 128 object keys. Reopen a corrected context file.");
    }
    if (stats.maxArray > MAX_ARRAY) {
      return fail("This file has an array longer than 32 items. Reopen a corrected context file.");
    }
    if (stats.maxString > MAX_STRING) {
      return fail("This file has a string longer than 512 characters. Reopen a corrected context file.");
    }
    var schemaErr = validateEnvelope(parsed, opts.destinationTool);
    if (schemaErr) return fail(schemaErr);
    var envelope = trimIdentity(copyOwn(parsed));
    return { ok: true, envelope: envelope, stats: stats };
  }

  function oversightOk(envelope) {
    return envelope.vocabularies && envelope.vocabularies.oversight_levels_version === OVERSIGHT_VERSION;
  }

  function badgeForModel(model, supportedModels) {
    var supported = supportedModels || ADR_RT_MODELS;
    if (allowedValue(CORE_MODELS, model) && allowedValue(supported, model)) {
      return { badge: "Exact match", selectable: true, reason: "" };
    }
    if (model === "Self-Managed" && allowedValue(supported, model)) {
      return {
        badge: "Check this",
        selectable: true,
        reason: "Self-Managed needs a fresh Layer 5 model-ownership choice on the new record. Ownership is not copied."
      };
    }
    return {
      badge: "Not supported here",
      selectable: false,
      reason: NOT_SUPPORTED_REASON
    };
  }

  function fieldSupported(caps, field) {
    if (!caps || !caps.fields) return true;
    return !!caps.fields[field];
  }

  function buildPreviewRows(envelope, destCaps) {
    var facts = envelope.confirmed_facts || {};
    var omitted = envelope.omitted_fields || [];
    var rows = [];
    var ovOk = oversightOk(envelope);
    var caps = destCaps || {};
    var supportedModels = caps.models || ADR_RT_MODELS;
    var supportedVerticals = caps.verticals || VERTICALS;
    if (hasOwn(facts, "system")) {
      if (caps.systemMode === "reference") {
        rows.push({
          field: "system",
          label: "System name from source",
          source: facts.system,
          dest: facts.system,
          badge: "Reference only",
          selectable: false,
          reason: SYSTEM_REF_REASON
        });
      } else if (fieldSupported(caps, "system")) {
        rows.push({
          field: "system",
          label: "System name",
          source: facts.system,
          dest: facts.system,
          badge: "Exact match",
          selectable: true,
          reason: ""
        });
      } else {
        rows.push({
          field: "system",
          label: "System name",
          source: facts.system,
          dest: "",
          badge: "Not supported here",
          selectable: false,
          reason: NOT_SUPPORTED_REASON
        });
      }
    }
    if (hasOwn(facts, "model")) {
      var mb = fieldSupported(caps, "model")
        ? badgeForModel(facts.model, supportedModels)
        : { badge: "Not supported here", selectable: false, reason: NOT_SUPPORTED_REASON };
      rows.push({
        field: "model",
        label: "Operating model",
        source: facts.model,
        dest: mb.selectable ? facts.model : "",
        badge: mb.badge,
        selectable: mb.selectable,
        reason: mb.reason
      });
    }
    if (hasOwn(facts, "vertical")) {
      var vertOk = fieldSupported(caps, "vertical") && allowedValue(supportedVerticals, facts.vertical);
      rows.push({
        field: "vertical",
        label: "Industry context",
        source: facts.vertical,
        dest: vertOk ? facts.vertical : "",
        badge: vertOk ? "Exact match" : "Not supported here",
        selectable: vertOk,
        reason: vertOk ? "" : NOT_SUPPORTED_REASON
      });
    }
    if (hasOwn(facts, "autonomy")) {
      var autoOk = fieldSupported(caps, "autonomy");
      rows.push({
        field: "autonomy",
        label: "Agent autonomy",
        source: facts.autonomy,
        dest: autoOk ? facts.autonomy : "",
        badge: autoOk ? (ovOk ? "Exact match" : "Check this") : "Not supported here",
        selectable: autoOk,
        reason: autoOk
          ? (ovOk ? "" : "The source did not confirm oversight-levels version 1.1.")
          : NOT_SUPPORTED_REASON
      });
    }
    if (hasOwn(facts, "override")) {
      var ovOkField = fieldSupported(caps, "override");
      rows.push({
        field: "override",
        label: "Human override tier",
        source: facts.override,
        dest: ovOkField ? facts.override : "",
        badge: ovOkField ? (ovOk ? "Exact match" : "Check this") : "Not supported here",
        selectable: ovOkField,
        reason: ovOkField
          ? (ovOk ? "" : "The source did not confirm oversight-levels version 1.1.")
          : NOT_SUPPORTED_REASON
      });
    }
    for (var i = 0; i < omitted.length; i += 1) {
      rows.push({
        field: omitted[i],
        label: OMITTED_LABELS[omitted[i]] || omitted[i],
        source: "",
        dest: "",
        badge: "Never moves",
        selectable: false,
        reason: "This field stays on the source record."
      });
    }
    return rows;
  }

  function snapshotPresent(identity) {
    if (!identity) return false;
    if (identity.snapshot_id) return true;
    if (identity.snapshot_time) return true;
    if (Array.isArray(identity.active_overlays) && identity.active_overlays.length) return true;
    return false;
  }

  function newId(prefix, existing) {
    var max = 0;
    var keys = existing || [];
    for (var i = 0; i < keys.length; i += 1) {
      var m = new RegExp("^" + prefix + "-(\\d+)$").exec(String(keys[i]));
      if (m) {
        var n = Number(m[1]);
        if (n > max) max = n;
      }
    }
    return prefix + "-" + (max + 1);
  }

  function randomToken(len) {
    var chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    var out = "";
    var i;
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      var buf = new Uint8Array(len);
      crypto.getRandomValues(buf);
      for (i = 0; i < len; i += 1) out += chars.charAt(buf[i] % chars.length);
      return out;
    }
    for (i = 0; i < len; i += 1) out += chars.charAt(Math.floor(Math.random() * chars.length));
    return out;
  }

  function nowRfc3339() {
    var d = new Date();
    return d.toISOString();
  }

  function buildEnvelope(opts) {
    opts = opts || {};
    var facts = {};
    FACT_KEYS.forEach(function (key) {
      if (opts.facts && opts.facts[key] != null && String(opts.facts[key]).trim() !== "") {
        facts[key] = typeof opts.facts[key] === "string" ? opts.facts[key].trim() : opts.facts[key];
      }
    });
    if (!ownNames(facts).length) return fail("Check at least one fact before downloading a context file.");
    if (!nonEmptyTrim(opts.deploymentBoundary)) {
      return fail("Enter a deployment boundary.");
    }
    if (UNSAFE_NAME_RE.test(String(opts.deploymentBoundary))) {
      return fail("The deployment boundary includes characters this transfer cannot carry.");
    }
    if (!parseDateOnly(opts.asOf)) {
      return fail("Enter an as-of date as YYYY-MM-DD.");
    }
    if (facts.system && UNSAFE_NAME_RE.test(facts.system)) {
      return fail("The system name includes characters this transfer cannot carry.");
    }
    var snapId = opts.snapshotId == null ? null : opts.snapshotId;
    if (snapId !== null && (typeof snapId !== "string" || !SNAP_ID_RE.test(snapId))) {
      return fail("The snapshot reference is not a known snapshot identifier.");
    }
    var snapTime = opts.snapshotTime == null ? null : opts.snapshotTime;
    if (snapTime !== null && !parseDateTime(snapTime)) {
      return fail("The snapshot time is not a valid date and time.");
    }
    var overlays = Array.isArray(opts.activeOverlays) ? opts.activeOverlays.slice() : [];
    var oi;
    for (oi = 0; oi < overlays.length; oi += 1) {
      if (typeof overlays[oi] !== "string" || !OVERLAY_ID_RE.test(overlays[oi])) {
        return fail("An overlay name is not a known overlay identifier.");
      }
    }
    var envelope = {
      artifact_type: ARTIFACT_TYPE,
      schema_version: SCHEMA_VERSION,
      identity: {
        local_namespace: opts.localNamespace || "local:device",
        context_id: opts.contextId || ("ctx-" + randomToken(12)),
        context_revision: opts.contextRevision || 1,
        deployment_boundary: String(opts.deploymentBoundary).trim(),
        created_at: nowRfc3339(),
        as_of: opts.asOf,
        snapshot_id: snapId,
        snapshot_time: snapTime,
        active_overlays: overlays
      },
      source: {
        source_artifact_type: opts.sourceArtifactType,
        source_schema_version: SCHEMA_VERSION,
        source_local_ref: String(opts.sourceLocalRef || "local-record").trim(),
        exported_by_user_confirmed: true
      },
      vocabularies: {
        matrix_version: MATRIX_VERSION,
        oversight_levels_version: hasOwn(opts, "oversightVersion") ? opts.oversightVersion : OVERSIGHT_VERSION
      },
      confirmed_facts: facts,
      omitted_fields: opts.omittedFields || []
    };
    if (opts.targetTool) envelope.target_tool = opts.targetTool;
    var text = JSON.stringify(envelope, null, 2);
    var bytes = typeof TextEncoder !== "undefined" ? new TextEncoder().encode(text).length : text.length;
    var parsed = parseEnvelope(text, { byteSize: bytes, destinationTool: opts.targetTool });
    if (!parsed.ok) return parsed;
    return { ok: true, envelope: envelope, text: text, stats: parsed.stats };
  }

  function unassignedLayers(layerIds, extraField) {
    var layers = {};
    var ids = layerIds && layerIds.length ? layerIds : ["L1", "L2", "L3", "L4", "L5"];
    for (var i = 0; i < ids.length; i += 1) {
      var entry = { ownerType: "", otherName: "" };
      if (extraField) entry[extraField] = "";
      layers[ids[i]] = entry;
    }
    return layers;
  }

  function chosenAdrRtModel(selected) {
    if (!selected || typeof selected.model !== "string") return "";
    var model = selected.model.trim();
    if (!allowedValue(ADR_RT_MODELS, model)) return "";
    return model;
  }

  function cleanAdrRecord(selected, layerIds) {
    var model = chosenAdrRtModel(selected);
    if (!model) return null;
    return {
      system: selected.system || "",
      org: "",
      vendor: "",
      model: model,
      vertical: selected.vertical || "",
      autonomy: selected.autonomy || "",
      override: selected.override || "",
      layers: unassignedLayers(layerIds, "supporting"),
      gaps: "",
      decision: "Not decided",
      date: "",
      approver: "",
      review: "",
      modelOwnership: "",
      l5OwnerNeedsReconfirmation: model === "Self-Managed"
    };
  }

  function cleanTmModel(selected, envelope, disclaimer) {
    if (!selected || typeof selected.model !== "string") return null;
    var model = selected.model.trim();
    if (!allowedValue(TM_MODELS, model)) return null;
    var name = "";
    if (typeof selected.system === "string") name = selected.system.trim();
    if (!name && typeof selected.typedSystem === "string") name = selected.typedSystem.trim();
    if (!name || name.length > 200 || UNSAFE_NAME_RE.test(name)) return null;
    var asOf = envelope && envelope.identity && envelope.identity.as_of;
    if (!parseDateOnly(asOf)) return null;
    return {
      tm_schema_version: "0.2.0-draft",
      system: {
        id: "sys.transferred",
        name: name,
        operating_model: model,
        as_of: asOf,
        disclaimer: disclaimer || "",
        snapshot_id: null,
        overlays_enabled: [],
        assessment_mode: "holistic"
      },
      components: [],
      relationships: [],
      obligations: [],
      controls: [],
      threats: []
    };
  }

  function emptyRdInputs() {
    return {
      verticals: ["GENERAL"],
      deployment: "",
      euNotApplicable: false,
      euEstablished: false,
      euExclusion: "none",
      assetType: "",
      description: "",
      businessFunction: "",
      euEntity: "",
      operatingModel: "",
      autonomyLevel: "",
      decisionsAffectingPeople: false,
      interactsWithEndUsers: false,
      dataTypes: [],
      euResidentsData: "",
      euTransparencyTypes: [],
      expectedRiskLevel: "",
      vulnerablePopulations: false
    };
  }

  function cleanRdAnswers(selected) {
    if (!selected || typeof selected.model !== "string") return null;
    var model = selected.model.trim();
    if (!RD_MODEL_TO_INPUT[model]) return null;
    var inputs = emptyRdInputs();
    inputs.operatingModel = RD_MODEL_TO_INPUT[model];
    if (selected.vertical && RD_VERTICAL_TO_INPUT[selected.vertical]) {
      inputs.verticals = [RD_VERTICAL_TO_INPUT[selected.vertical]];
    }
    if (selected.autonomy && AUTONOMY[selected.autonomy]) {
      inputs.autonomyLevel = selected.autonomy;
    }
    return { step: 1, maxStep: 1, inputs: inputs };
  }

  function cleanRtRecord(selected, layerIds) {
    var model = chosenAdrRtModel(selected);
    if (!model) return null;
    var autonomy = selected.autonomy || "";
    return {
      system: selected.system || "",
      org: "",
      vendor: "",
      testers: "",
      model: model,
      vertical: selected.vertical || "",
      autonomy: autonomy,
      autonomyLevel: autonomy,
      window: "",
      layers: unassignedLayers(layerIds, "authRef"),
      evidenceNotes: "",
      gaps: "",
      decision: "Not decided",
      date: "",
      approver: "",
      review: "",
      modelOwnership: "",
      deploymentCharacteristics: [],
      overrideTier: selected.override || "",
      interventionContact: "",
      inventoryRef: "",
      inventoryLastReviewed: "",
      contractClauseRef: "",
      includedExcludedThreats: [],
      includedExcludedVertical: "",
      providerEnforcedTermination: "unknown",
      l5OwnerNeedsReconfirmation: model === "Self-Managed",
      oversightLevelsVersion: "1.1",
      assets: []
    };
  }

  function isProtectedRecord(rec) {
    if (!rec || !isPlainObject(rec)) return true;
    if (rec.decision && rec.decision !== "Not decided") return true;
    if (rec.approver && String(rec.approver).trim()) return true;
    if (rec.layers && isPlainObject(rec.layers)) {
      var ids = ownNames(rec.layers);
      for (var i = 0; i < ids.length; i += 1) {
        var ls = rec.layers[ids[i]];
        if (isPlainObject(ls) && ls.authRef && String(ls.authRef).trim()) return true;
      }
    }
    return false;
  }

  function readJsonKey(key) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function atomicTransaction(writes) {
    var snapshot = {};
    var keys = [];
    var i;
    for (i = 0; i < writes.length; i += 1) {
      var k = writes[i].key;
      keys.push(k);
      snapshot[k] = localStorage.getItem(k);
    }
    try {
      for (i = 0; i < writes.length; i += 1) {
        var w = writes[i];
        if (w.value == null) localStorage.removeItem(w.key);
        else localStorage.setItem(w.key, w.value);
      }
      for (i = 0; i < writes.length; i += 1) {
        var check = writes[i];
        var got = localStorage.getItem(check.key);
        var expect = check.value == null ? null : check.value;
        if (got !== expect) throw new Error("read-back mismatch");
      }
      return { ok: true };
    } catch (e) {
      for (i = 0; i < keys.length; i += 1) {
        var key = keys[i];
        try {
          if (snapshot[key] == null) localStorage.removeItem(key);
          else localStorage.setItem(key, snapshot[key]);
        } catch (restoreErr) { /* ignore restore errors after a failed write */ }
      }
      var quota = e && (e.name === "QuotaExceededError" || e.code === 22);
      return fail(quota
        ? "Browser storage is full. Free browser storage and retry. No records were changed."
        : "Could not save the new record. No records were changed. Free browser storage and retry.");
    }
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function clearNode(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function setError(live, message, focusNode) {
    if (live) live.textContent = message || "";
    if (message && focusNode && typeof focusNode.focus === "function") {
      try { focusNode.focus(); } catch (e) { /* ignore */ }
    }
  }

  function ensureHandoffStyles() {
    if (typeof document === "undefined" || !document.head) return;
    if (document.getElementById(HANDOFF_STYLE_ID)) return;
    var style = document.createElement("style");
    style.id = HANDOFF_STYLE_ID;
    style.textContent = [
      ".dc-handoff { margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--slate-200, #d5dae3); max-width: 100%; min-width: 0; overflow-wrap: break-word; }",
      ".dc-handoff__title { font-size: 1rem; font-weight: 700; margin: 0 0 8px; }",
      ".dc-handoff__intro, .dc-handoff__foot, .dc-handoff__why { font-size: 13px; margin: 0 0 8px; line-height: 1.45; }",
      ".dc-handoff__list { list-style: none; margin: 0 0 8px; padding: 0; max-width: 100%; }",
      ".dc-handoff__item { display: flex; flex-direction: column; align-items: stretch; margin: 0 0 8px; max-width: 100%; min-width: 0; }",
      ".dc-handoff__link { display: flex; align-items: center; min-height: 44px; width: 100%; max-width: 100%; box-sizing: border-box; padding: 8px 4px; overflow-wrap: break-word; word-break: normal; color: var(--cosai-blue, #1a3a6b); text-decoration: underline; text-underline-offset: 3px; }",
      ".dc-handoff__link:focus-visible { outline: 3px solid #1a3a6b; outline-offset: 2px; box-shadow: var(--focus-ring, 0 0 0 3px #1a3a6b); border-radius: 2px; }",
      "@media (prefers-color-scheme: dark) { .dc-handoff { border-top-color: var(--slate-200, #6a7684); } .dc-handoff__link { color: var(--cosai-blue, #c5d8f8); } .dc-handoff__link:focus-visible { outline-color: #9ebff5; box-shadow: 0 0 0 3px #9ebff5; } }"
    ].join(" ");
    document.head.appendChild(style);
  }

  function currentHandoffId(opts) {
    if (opts && opts.sourceArtifactType) {
      var i;
      for (i = 0; i < HANDOFF_TOOLS.length; i += 1) {
        if (HANDOFF_TOOLS[i].id === opts.sourceArtifactType) return opts.sourceArtifactType;
      }
    }
    if (typeof location === "undefined" || !location.pathname) return "";
    var path = location.pathname;
    if (path.indexOf("/tools/regulation-discovery/") !== -1) return "srf-regulation-discovery";
    if (path.indexOf("/tools/threat-model/") !== -1) return "srf-threat-model";
    if (path.indexOf("/tools/decision-record/") !== -1) return "srf-decision-record";
    if (path.indexOf("/tools/redteam-scope/") !== -1) return "srf-redteam-scope";
    return "";
  }

  function renderHandoffList(host, opts) {
    ensureHandoffStyles();
    var skip = currentHandoffId(opts);
    var wrap = el("section", "dc-handoff");
    wrap.id = "dc-handoff";
    var heading = el("h3", "dc-handoff__title", HANDOFF_HEADING);
    heading.id = "dc-handoff-heading";
    wrap.setAttribute("aria-labelledby", "dc-handoff-heading");
    wrap.appendChild(heading);
    wrap.appendChild(el("p", "dc-handoff__intro", HANDOFF_INTRO));
    var list = el("ul", "dc-handoff__list");
    var i;
    for (i = 0; i < HANDOFF_TOOLS.length; i += 1) {
      var tool = HANDOFF_TOOLS[i];
      if (tool.id === skip) continue;
      var item = el("li", "dc-handoff__item");
      var link = el("a", "dc-handoff__link", tool.name);
      link.setAttribute("href", tool.href);
      item.appendChild(link);
      item.appendChild(el("span", "dc-handoff__why", tool.why));
      list.appendChild(item);
    }
    wrap.appendChild(list);
    wrap.appendChild(el("p", "dc-handoff__foot", HANDOFF_FOOT));
    host.appendChild(wrap);
  }

  function renderExportPanel(host, opts) {
    clearNode(host);
    host.hidden = false;
    var title = el("h2", "dc-panel__title", "Download deployment context");
    host.appendChild(title);
    host.appendChild(el("p", "dc-panel__note",
      "The downloaded file lists only the facts you check. It stays on this device unless you move it."));
    var live = el("p", "dc-live");
    live.setAttribute("role", "status");
    live.setAttribute("aria-live", "polite");
    live.id = "dc-export-live";
    host.appendChild(live);

    var boundLab = el("label", "dc-field__label", "Deployment boundary");
    boundLab.setAttribute("for", "dc-export-boundary");
    var bound = el("input", "field__input");
    bound.id = "dc-export-boundary";
    bound.type = "text";
    bound.maxLength = 256;
    bound.required = true;
    host.appendChild(boundLab);
    host.appendChild(bound);

    var asOfLab = el("label", "dc-field__label", "As-of date");
    asOfLab.setAttribute("for", "dc-export-asof");
    var asOf = el("input", "field__input");
    asOf.id = "dc-export-asof";
    asOf.type = "date";
    asOf.required = true;
    if (opts.defaultAsOf) asOf.value = opts.defaultAsOf;
    host.appendChild(asOfLab);
    host.appendChild(asOf);

    if (opts.defaultModelUnconfirmed) {
      host.appendChild(el("p", "dc-panel__warn", opts.modelConfirmNotice || AI_SAAS_NOTICE));
    }
    if (opts.autonomyConflict) {
      host.appendChild(el("p", "dc-panel__warn",
        "Autonomy values on this record disagree. Resolve them in this tool or omit autonomy."));
    }
    if (opts.stayNote) {
      host.appendChild(el("p", "dc-panel__note", opts.stayNote));
    }
    if (opts.extraNotes && opts.extraNotes.length) {
      opts.extraNotes.forEach(function (note) {
        host.appendChild(el("p", "dc-panel__note", note));
      });
    }

    var typedSystem = null;
    if (opts.typedSystemName) {
      var sysLab = el("label", "dc-field__label", "System name (optional). Type the name you want to send. The \"What does it do?\" text is never copied.");
      sysLab.setAttribute("for", "dc-export-system");
      typedSystem = el("input", "field__input");
      typedSystem.id = "dc-export-system";
      typedSystem.type = "text";
      typedSystem.maxLength = 200;
      host.appendChild(sysLab);
      host.appendChild(typedSystem);
    }

    var list = el("fieldset", "dc-facts");
    list.appendChild(el("legend", null, "Facts to include"));
    var boxes = {};
    FACT_KEYS.forEach(function (key) {
      var val = opts.facts && opts.facts[key];
      var row = el("label", "dc-check");
      var cb = el("input");
      cb.type = "checkbox";
      cb.id = "dc-fact-" + key;
      cb.checked = false;
      if (val == null || String(val).trim() === "") cb.disabled = true;
      if (key === "autonomy" && opts.autonomyConflict) {
        cb.disabled = true;
        row.appendChild(cb);
        row.appendChild(el("span", null, "autonomy [Not settled]"));
        list.appendChild(row);
        boxes[key] = cb;
        return;
      }
      if (key === "model" && opts.defaultModelUnconfirmed) {
        row.appendChild(cb);
        row.appendChild(el("span", null, "model (" + String(val) + ")"));
        list.appendChild(row);
        boxes[key] = cb;
        return;
      }
      row.appendChild(cb);
      row.appendChild(el("span", null, key + (val ? " (" + String(val) + ")" : "")));
      list.appendChild(row);
      boxes[key] = cb;
    });
    host.appendChild(list);

    var omit = el("p", "dc-panel__note", "Omitted field names: " + (opts.omittedFields || []).join(", ") + ".");
    host.appendChild(omit);

    var actions = el("div", "dc-actions");
    var download = el("button", "btn btn--primary", "Download");
    download.type = "button";
    download.id = "dc-export-download";
    download.disabled = true;
    var cancel = el("button", "btn btn--ghost", CANCEL_LABEL);
    cancel.type = "button";
    cancel.id = "dc-export-cancel";
    actions.appendChild(download);
    actions.appendChild(cancel);
    host.appendChild(actions);
    renderHandoffList(host, opts);

    function refresh() {
      var any = false;
      FACT_KEYS.forEach(function (key) {
        if (boxes[key] && boxes[key].checked && !boxes[key].disabled) any = true;
      });
      if (typedSystem && typedSystem.value.trim()) any = true;
      download.disabled = !any || !bound.value.trim() || !asOf.value;
    }
    FACT_KEYS.forEach(function (key) {
      if (boxes[key]) boxes[key].addEventListener("change", refresh);
    });
    bound.addEventListener("input", refresh);
    asOf.addEventListener("change", refresh);
    if (typedSystem) typedSystem.addEventListener("input", refresh);
    refresh();

    download.addEventListener("click", function () {
      if (typeof opts.beforeDownload === "function") {
        var blocked = opts.beforeDownload();
        if (blocked) {
          setError(live, blocked);
          return;
        }
      }
      var selected = {};
      FACT_KEYS.forEach(function (key) {
        if (boxes[key] && boxes[key].checked && !boxes[key].disabled) selected[key] = opts.facts[key];
      });
      if (typedSystem && typedSystem.value.trim()) {
        selected.system = typedSystem.value.trim();
      }
      var envelopeOpts = {
        facts: selected,
        deploymentBoundary: bound.value,
        asOf: asOf.value,
        sourceArtifactType: opts.sourceArtifactType,
        sourceLocalRef: opts.sourceLocalRef,
        localNamespace: opts.localNamespace,
        contextId: opts.contextId,
        omittedFields: opts.omittedFields,
        targetTool: opts.targetTool || undefined,
        snapshotId: opts.snapshotId,
        snapshotTime: opts.snapshotTime,
        activeOverlays: opts.activeOverlays
      };
      if (hasOwn(opts, "oversightVersion")) envelopeOpts.oversightVersion = opts.oversightVersion;
      var built = buildEnvelope(envelopeOpts);
      if (!built.ok) {
        setError(live, built.error, bound.value.trim() ? asOf : bound);
        return;
      }
      if (opts.onDownload) opts.onDownload(built);
      setError(live, DOWNLOAD_OK_MESSAGE);
    });
    cancel.addEventListener("click", function () {
      host.hidden = true;
      clearNode(host);
      if (opts.onCancel) opts.onCancel();
    });
  }

  function renderPreviewPanel(host, opts) {
    clearNode(host);
    host.hidden = false;
    host.appendChild(el("h2", "dc-panel__title", "Preview deployment context"));
    host.appendChild(el("p", "dc-privacy", PRIVACY_NOTICE));
    host.appendChild(el("p", "dc-panel__note",
      "Downloaded copies remain under your control. This tool does not send them."));
    var live = el("p", "dc-live");
    live.id = "dc-preview-live";
    live.setAttribute("role", "status");
    live.setAttribute("aria-live", "polite");
    host.appendChild(live);

    var envelope = opts.envelope;
    var identity = envelope.identity || {};
    var srcType = envelope.source && envelope.source.source_artifact_type;
    if (srcType === "srf-threat-model") {
      host.appendChild(el("p", "dc-panel__note",
        "Source tool: Threat Model (site prototype, not part of CoSAI SRF v1.0)"));
    } else if (srcType === "srf-regulation-discovery") {
      host.appendChild(el("p", "dc-panel__note",
        "Source tool: Regulation Discovery (site wizard)"));
    } else if (srcType === "srf-decision-record") {
      host.appendChild(el("p", "dc-panel__note", "Source tool: Accountability Decision Record"));
    } else if (srcType === "srf-redteam-scope") {
      host.appendChild(el("p", "dc-panel__note", "Source tool: Red Team Scoping"));
    }
    host.appendChild(el("p", "dc-panel__meta",
      "Deployment boundary: " + identity.deployment_boundary));
    if (snapshotPresent(identity)) {
      var snapLine = "Snapshot: " + (identity.snapshot_id || "(none)");
      if (identity.snapshot_time) snapLine += " at " + identity.snapshot_time;
      snapLine += " (not checked for currency).";
      var overlayNames = Array.isArray(identity.active_overlays) ? identity.active_overlays : [];
      if (opts.overlayDisplayNames && opts.overlayDisplayNames.length) {
        overlayNames = opts.overlayDisplayNames;
      }
      if (overlayNames.length) {
        snapLine += " Overlay names: " + overlayNames.join(", ") + " (not checked for currency).";
      }
      host.appendChild(el("p", "dc-panel__note", snapLine));
      host.appendChild(el("p", "dc-panel__note", SNAPSHOT_NOTE));
    }
    if (opts.identityCollision) {
      var ackWrap = el("label", "dc-check");
      ackWrap.id = "dc-identity-ack-wrap";
      var ack = el("input");
      ack.type = "checkbox";
      ack.id = "dc-identity-ack";
      ackWrap.appendChild(ack);
      ackWrap.appendChild(el("span", null, IDENTITY_ACK +
        " Source: " + (envelope.source && envelope.source.source_local_ref || "") +
        ". Local: " + (opts.localRef || "") + "."));
      host.appendChild(ackWrap);
    }

    var table = el("div", "dc-preview-table");
    table.setAttribute("role", "table");
    var head = el("div", "dc-preview-row dc-preview-row--head");
    head.setAttribute("role", "row");
    var COL_LABELS = ["Field", "Source value", "Proposed destination value", "Text badge", "Include"];
    COL_LABELS.forEach(function (h) {
      var th = el("div", "dc-preview-cell", h);
      th.setAttribute("role", "columnheader");
      head.appendChild(th);
    });
    table.appendChild(head);
    var boxes = {};
    var rows = opts.rows || [];
    rows.forEach(function (row, idx) {
      var r = el("div", "dc-preview-row");
      r.setAttribute("role", "row");
      function cell(cls, text, label) {
        var c = el("div", cls, text);
        c.setAttribute("role", "cell");
        if (label) c.setAttribute("data-label", label);
        return c;
      }
      r.appendChild(cell("dc-preview-cell dc-preview-field", row.label || row.field, COL_LABELS[0]));
      r.appendChild(cell("dc-preview-cell dc-preview-source", row.badge === "Never moves" ? "" : (row.source || ""), COL_LABELS[1]));
      r.appendChild(cell("dc-preview-cell dc-preview-dest", row.dest || "", COL_LABELS[2]));
      var badge = cell("dc-preview-cell dc-badge", "[" + row.badge + "]", COL_LABELS[3]);
      if (row.reason) badge.appendChild(el("p", "dc-badge__reason", row.reason));
      r.appendChild(badge);
      var includeCell = cell("dc-preview-cell", null, COL_LABELS[4]);
      if (row.selectable) {
        var cb = el("input");
        cb.type = "checkbox";
        cb.id = "dc-preview-fact-" + row.field;
        cb.checked = false;
        cb.setAttribute("aria-label", "Include " + (row.label || row.field));
        includeCell.appendChild(cb);
        boxes[row.field] = cb;
      } else {
        includeCell.appendChild(el("span", "dc-muted", "n/a"));
      }
      r.appendChild(includeCell);
      table.appendChild(r);
      row._index = idx;
    });
    host.appendChild(table);

    var destModels = opts.destinationModels || ["AI-SaaS", "AI-PaaS", "Agent-PaaS", "IaaS", "Self-Managed"];
    var destModelSet = {};
    destModels.forEach(function (id) { destModelSet[id] = true; });
    var chooserWrap = el("div", "dc-chooser");
    chooserWrap.id = "dc-model-chooser";
    chooserWrap.appendChild(el("h3", "dc-chooser__title", CHOOSER_HEADING));
    var chooserLab = el("label", "dc-field__label", opts.chooserLabel || CHOOSER_LABEL);
    chooserLab.setAttribute("for", "dc-choose-model");
    var chooser = el("select", "field__input");
    chooser.id = "dc-choose-model";
    chooser.setAttribute("aria-describedby", "dc-choose-model-help dc-choose-model-reason");
    var emptyOpt = el("option", null, CHOOSER_PLACEHOLDER);
    emptyOpt.value = "";
    chooser.appendChild(emptyOpt);
    destModels.forEach(function (id) {
      var label = id;
      if (id === "Self-Managed") label = "Self-Managed (site extension)";
      if (id === "MIXED") label = "Mixed / multi-model";
      var o = el("option", null, label);
      o.value = id;
      chooser.appendChild(o);
    });
    chooser.selectedIndex = 0;
    var chooserHelp = el("p", "dc-panel__note", CHOOSER_HELP);
    chooserHelp.id = "dc-choose-model-help";
    var chooserReason = el("p", "dc-chooser__reason", opts.chooserInvalid || CHOOSER_REASON);
    chooserReason.id = "dc-choose-model-reason";
    chooserWrap.appendChild(chooserLab);
    chooserWrap.appendChild(chooser);
    chooserWrap.appendChild(chooserHelp);
    chooserWrap.appendChild(chooserReason);
    if (opts.chooserNote) {
      chooserWrap.appendChild(el("p", "dc-panel__note", opts.chooserNote));
    }
    host.appendChild(chooserWrap);

    var typedWrap = el("div", "dc-chooser");
    typedWrap.id = "dc-typed-system";
    typedWrap.hidden = true;
    var typedLab = el("label", "dc-field__label", "System name for the new model");
    typedLab.setAttribute("for", "dc-typed-system-name");
    var typedName = el("input", "field__input");
    typedName.id = "dc-typed-system-name";
    typedName.type = "text";
    typedName.maxLength = 200;
    typedName.setAttribute("aria-describedby", "dc-typed-system-help");
    var typedHelp = el("p", "dc-panel__note", "This transfer file did not provide a system name. Type one before you continue.");
    typedHelp.id = "dc-typed-system-help";
    typedWrap.appendChild(typedLab);
    typedWrap.appendChild(typedName);
    typedWrap.appendChild(typedHelp);
    host.appendChild(typedWrap);

    var actions = el("div", "dc-actions");
    var create = el("button", "btn btn--primary", opts.createLabel || CREATE_LABEL);
    create.type = "button";
    create.id = "dc-preview-create";
    create.disabled = true;
    create.setAttribute("aria-describedby", "dc-choose-model-reason");
    var cancel = el("button", "btn btn--ghost", CANCEL_LABEL);
    cancel.type = "button";
    cancel.id = "dc-preview-cancel";
    actions.appendChild(create);
    actions.appendChild(cancel);
    host.appendChild(actions);

    function selectedFacts() {
      var out = {};
      rows.forEach(function (row) {
        if (row.selectable && boxes[row.field] && boxes[row.field].checked) {
          if (row.badge === "Not supported here" || row.badge === "Not settled" || row.badge === "Never moves") return;
          out[row.field] = envelope.confirmed_facts[row.field];
        }
      });
      return out;
    }
    function transferredModelReady() {
      var facts = selectedFacts();
      return !!(facts.model && destModelSet[facts.model] && facts.model !== "MIXED");
    }
    function systemNameReady() {
      if (!opts.requireSystemName) return true;
      var facts = selectedFacts();
      if (facts.system && String(facts.system).trim()) return true;
      return !!(typedName.value && typedName.value.trim());
    }
    function refresh() {
      var facts = selectedFacts();
      var n = ownNames(facts).length;
      var modelReady = transferredModelReady() || !!chooser.value;
      chooserWrap.hidden = transferredModelReady();
      if (transferredModelReady()) {
        chooser.value = "";
        chooser.removeAttribute("aria-invalid");
      }
      var needTyped = !!opts.requireSystemName && !facts.system;
      typedWrap.hidden = !needTyped;
      create.disabled = n === 0 || !modelReady || !systemNameReady();
      if (opts.identityCollision) {
        var ackBox = document.getElementById("dc-identity-ack");
        if (ackBox && !ackBox.checked) create.disabled = true;
      }
    }
    rows.forEach(function (row) {
      if (boxes[row.field]) boxes[row.field].addEventListener("change", refresh);
    });
    chooser.addEventListener("change", function () {
      if (!chooser.value) chooser.setAttribute("aria-invalid", "true");
      else chooser.removeAttribute("aria-invalid");
      refresh();
    });
    typedName.addEventListener("input", refresh);
    var ackBox = document.getElementById("dc-identity-ack");
    if (ackBox) ackBox.addEventListener("change", refresh);
    refresh();

    create.addEventListener("click", function () {
      var facts = selectedFacts();
      if (!ownNames(facts).length) {
        setError(live, "Check at least one fact before creating a record.", create);
        return;
      }
      var writerFacts = {};
      ownNames(facts).forEach(function (k) { writerFacts[k] = facts[k]; });
      var moved = ownNames(facts);
      var chosenModel = "";
      if (!writerFacts.model) {
        chosenModel = chooser.value;
        if (!chosenModel) {
          chooser.setAttribute("aria-invalid", "true");
          setError(live, opts.chooserInvalid || CHOOSER_INVALID, chooser);
          return;
        }
        writerFacts.model = chosenModel;
      }
      if (opts.requireSystemName && !writerFacts.system) {
        var typed = typedName.value.trim();
        if (!typed || typed.length > 200 || UNSAFE_NAME_RE.test(typed)) {
          setError(live, SYSTEM_NAME_REQUIRED, typedName);
          return;
        }
        writerFacts.typedSystem = typed;
      }
      if (opts.identityCollision) {
        var ackNow = document.getElementById("dc-identity-ack");
        if (!ackNow || !ackNow.checked) {
          setError(live, "Confirm that this is a distinct new record.", ackNow);
          return;
        }
      }
      if (opts.onCreate) opts.onCreate(writerFacts, envelope, live, { movedFacts: moved, chosenModel: chosenModel });
    });
    cancel.addEventListener("click", function () {
      host.hidden = true;
      clearNode(host);
      if (opts.onCancel) opts.onCancel();
    });
  }

  function renderReports(host, reports, onDelete) {
    if (!host) return;
    clearNode(host);
    if (!reports || !reports.length) {
      host.hidden = true;
      return;
    }
    host.hidden = false;
    host.appendChild(el("h2", "dc-panel__title", "Local transfer reports"));
    reports.forEach(function (rep) {
      var card = el("article", "dc-report");
      card.appendChild(el("p", null, "Result: " + (rep.result || "")));
      card.appendChild(el("p", null, "Context: " + (rep.context_id || "") + " revision " + (rep.context_revision || "")));
      card.appendChild(el("p", null, "Facts moved: " + ((rep.moved_facts || []).join(", ") || "(none)")));
      card.appendChild(el("p", null, "Omitted names: " + ((rep.omitted_fields || []).join(", ") || "(none)")));
      if (rep.snapshot_id || rep.snapshot_time) {
        var snapRep = "Snapshot reference: " + (rep.snapshot_id || "(none)");
        if (rep.snapshot_time) snapRep += " at " + rep.snapshot_time;
        snapRep += " (not checked for currency).";
        card.appendChild(el("p", "dc-panel__note", snapRep));
      }
      card.appendChild(el("p", "dc-panel__note",
        "Deleting a report leaves its destination record intact and cannot remove a downloaded context file."));
      var del = el("button", "btn btn--ghost", DELETE_REPORT_LABEL);
      del.type = "button";
      del.addEventListener("click", function () {
        if (onDelete) onDelete(rep.report_id);
      });
      card.appendChild(del);
      host.appendChild(card);
    });
  }

  function setWorkingBanner(node, on) {
    if (!node) return;
    if (on) {
      node.hidden = false;
      node.textContent = WORKING_BANNER;
    } else {
      node.hidden = true;
      node.textContent = "";
    }
  }

  function serializeRecordStore(store) {
    var items = {};
    if (store && isPlainObject(store.items)) items = store.items;
    return JSON.stringify({
      activeId: store && typeof store.activeId === "string" ? store.activeId : "",
      workingFromTransfer: !!(store && store.workingFromTransfer),
      items: items
    });
  }

  function loadRecordStore(key) {
    var raw = null;
    try {
      raw = localStorage.getItem(key);
    } catch (e) {
      return { activeId: "", workingFromTransfer: false, items: {}, corrupt: true };
    }
    if (raw == null || raw === "") {
      return { activeId: "", workingFromTransfer: false, items: {}, corrupt: false };
    }
    var data;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      return { activeId: "", workingFromTransfer: false, items: {}, corrupt: true };
    }
    if (!isPlainObject(data) || (data.items != null && !isPlainObject(data.items))) {
      return { activeId: "", workingFromTransfer: false, items: {}, corrupt: true };
    }
    var items = isPlainObject(data.items) ? data.items : {};
    var cleaned = {
      activeId: typeof data.activeId === "string" ? data.activeId : "",
      workingFromTransfer: !!data.workingFromTransfer,
      items: items
    };
    var extra = false;
    ownNames(data).forEach(function (name) {
      if (name !== "activeId" && name !== "workingFromTransfer" && name !== "items") extra = true;
    });
    if (extra) {
      try {
        localStorage.setItem(key, serializeRecordStore(cleaned));
      } catch (e) { /* leave the stored list unchanged if rewrite cannot save */ }
    }
    return {
      activeId: cleaned.activeId,
      workingFromTransfer: cleaned.workingFromTransfer,
      items: cleaned.items,
      corrupt: false
    };
  }

  function storeFingerprint(store, openRaw) {
    return JSON.stringify({
      activeId: store && typeof store.activeId === "string" ? store.activeId : "",
      items: store && store.items ? store.items : {},
      open: openRaw == null ? null : String(openRaw)
    });
  }

  function createTabGuard(initialStore, openRaw) {
    var loadedActiveId = "";
    var fingerprint = "";
    var stale = false;
    function capture(store, openNow) {
      loadedActiveId = store && typeof store.activeId === "string" ? store.activeId : "";
      fingerprint = storeFingerprint(store, openNow);
      stale = false;
    }
    capture(initialStore || { activeId: "", items: {} }, openRaw);
    return {
      capture: capture,
      loadedActiveId: function () { return loadedActiveId; },
      markStale: function () { stale = true; },
      moved: function (store, openNow) {
        if (stale) return true;
        return storeFingerprint(store, openNow) !== fingerprint;
      }
    };
  }

  function afterCrossTabSync(fn) {
    setTimeout(fn, 0);
  }

  function confirmAction(opts) {
    opts = opts || {};
    if (typeof document === "undefined") return;
    var existing = document.getElementById("dc-confirm-dialog");
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    var dialog = el("dialog", "dc-confirm");
    dialog.id = "dc-confirm-dialog";
    dialog.setAttribute("aria-labelledby", "dc-confirm-title");
    dialog.setAttribute("aria-describedby", "dc-confirm-message");
    var title = el("h2", "dc-confirm__title", opts.title || "Confirm");
    title.id = "dc-confirm-title";
    var message = el("p", "dc-confirm__message", opts.message || "");
    message.id = "dc-confirm-message";
    var actions = el("div", "dc-actions");
    var ok = el("button", "btn btn--primary", opts.confirmLabel || "Confirm");
    ok.type = "button";
    ok.id = "dc-confirm-ok";
    var cancel = el("button", "btn btn--ghost", opts.cancelLabel || CANCEL_LABEL);
    cancel.type = "button";
    cancel.id = "dc-confirm-cancel";
    actions.appendChild(cancel);
    actions.appendChild(ok);
    dialog.appendChild(title);
    dialog.appendChild(message);
    dialog.appendChild(actions);
    document.body.appendChild(dialog);

    var settled = false;
    var openedAt = Date.now();
    function tooSoon() {
      return Date.now() - openedAt < 400;
    }
    function finish(accepted) {
      if (settled) return;
      settled = true;
      try {
        if (dialog.open && typeof dialog.close === "function") dialog.close();
      } catch (e) { /* ignore */ }
      if (dialog.parentNode) dialog.parentNode.removeChild(dialog);
      if (accepted) afterCrossTabSync(function () {
        if (opts.onConfirm) opts.onConfirm();
      });
      else if (opts.onCancel) opts.onCancel();
    }
    ok.addEventListener("click", function () { finish(true); });
    cancel.addEventListener("click", function () { finish(false); });
    dialog.addEventListener("cancel", function (ev) {
      ev.preventDefault();
      finish(false);
    });
    dialog.addEventListener("keydown", function (ev) {
      if (ev.repeat && (ev.key === "Enter" || ev.key === " ")) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      if (tooSoon() && (ev.key === "Enter" || ev.key === " ")) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      if (ev.key !== "Tab") return;
      var nodes = [cancel, ok];
      var idx = nodes.indexOf(document.activeElement);
      if (idx < 0) idx = 0;
      if (ev.shiftKey) idx = idx <= 0 ? nodes.length - 1 : idx - 1;
      else idx = idx >= nodes.length - 1 ? 0 : idx + 1;
      ev.preventDefault();
      nodes[idx].focus();
    });
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "open");
    try { cancel.focus(); } catch (e) { /* ignore */ }
  }

  function confirmPreserveAction(opts) {
    opts = opts || {};
    if (typeof document === "undefined") return;
    var existing = document.getElementById("dc-confirm-dialog");
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    var dialog = el("dialog", "dc-confirm");
    dialog.id = "dc-confirm-dialog";
    dialog.setAttribute("aria-labelledby", "dc-confirm-title");
    dialog.setAttribute("aria-describedby", "dc-confirm-message");
    var title = el("h2", "dc-confirm__title", opts.title || "Replace open work");
    title.id = "dc-confirm-title";
    var message = el("p", "dc-confirm__message", opts.message || "");
    message.id = "dc-confirm-message";
    var status = el("p", "dc-live");
    status.id = "dc-preserve-live";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    var actions = el("div", "dc-actions");
    var download = el("button", "btn btn--ghost", opts.downloadLabel || "Download");
    download.type = "button";
    download.id = "dc-preserve-download";
    var cancel = el("button", "btn btn--ghost", opts.cancelLabel || CANCEL_LABEL);
    cancel.type = "button";
    cancel.id = "dc-confirm-cancel";
    var ok = el("button", "btn btn--primary", opts.replaceLabel || "Replace");
    ok.type = "button";
    ok.id = "dc-confirm-ok";
    actions.appendChild(download);
    actions.appendChild(cancel);
    actions.appendChild(ok);
    dialog.appendChild(title);
    dialog.appendChild(message);
    dialog.appendChild(status);
    dialog.appendChild(actions);
    document.body.appendChild(dialog);

    var settled = false;
    var openedAt = Date.now();
    function tooSoon() {
      return Date.now() - openedAt < 400;
    }
    function finish(accepted) {
      if (settled) return;
      settled = true;
      try {
        if (dialog.open && typeof dialog.close === "function") dialog.close();
      } catch (e) { /* ignore */ }
      if (dialog.parentNode) dialog.parentNode.removeChild(dialog);
      if (accepted) afterCrossTabSync(function () {
        if (opts.onReplace) opts.onReplace();
      });
      else if (opts.onCancel) opts.onCancel();
    }
    download.addEventListener("click", function () {
      if (opts.onDownload) opts.onDownload();
      status.textContent = DOWNLOAD_STARTED_NOTE;
      try { cancel.focus(); } catch (e) { /* ignore */ }
    });
    cancel.addEventListener("click", function () { finish(false); });
    ok.addEventListener("click", function () { finish(true); });
    dialog.addEventListener("cancel", function (ev) {
      ev.preventDefault();
      finish(false);
    });
    dialog.addEventListener("keydown", function (ev) {
      if (ev.repeat && (ev.key === "Enter" || ev.key === " ")) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      if (tooSoon() && (ev.key === "Enter" || ev.key === " ")) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      if (ev.key !== "Tab") return;
      var nodes = [download, cancel, ok];
      var idx = nodes.indexOf(document.activeElement);
      if (idx < 0) idx = 1;
      if (ev.shiftKey) idx = idx <= 0 ? nodes.length - 1 : idx - 1;
      else idx = idx >= nodes.length - 1 ? 0 : idx + 1;
      ev.preventDefault();
      nodes[idx].focus();
    });
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "open");
    try { cancel.focus(); } catch (e) { /* ignore */ }
  }

  function attachStorageGuard(recordsKey, guard, onStale, extraKeys) {
    if (typeof window === "undefined" || typeof window.addEventListener !== "function") return;
    var extras = extraKeys || [];
    window.addEventListener("storage", function (ev) {
      var extraHit = extras.indexOf(ev.key) !== -1;
      if (ev.key === recordsKey || ev.key === null || extraHit) {
        guard.markStale();
        if (typeof onStale === "function") onStale();
      }
    });
  }

  function identityCollision(store, systemName, contextId) {
    if (!systemName) return { hit: false };
    var hits = [];
    var items = store && store.items ? store.items : {};
    var ids = ownNames(items);
    for (var i = 0; i < ids.length; i += 1) {
      var item = items[ids[i]];
      if (!item) continue;
      var sys = item.system || (item.record && item.record.system) || "";
      var ctx = item.context_id || "";
      if (sys === systemName && ctx && ctx !== contextId) {
        hits.push({ id: item.id || ids[i], context_id: ctx, local_namespace: item.local_namespace || "" });
      }
    }
    return { hit: hits.length > 0, hits: hits };
  }

  function loadReports() {
    var data = readJsonKey(REPORTS_KEY);
    if (isPlainObject(data) && Array.isArray(data.reports)) return data.reports;
    if (Array.isArray(data)) return data;
    return [];
  }

  function reportsPayload(list) {
    return JSON.stringify({ reports: list || [] });
  }

  var api = {
    MAX_BYTES: MAX_BYTES,
    MAX_DEPTH: MAX_DEPTH,
    MAX_KEYS: MAX_KEYS,
    MAX_ARRAY: MAX_ARRAY,
    MAX_STRING: MAX_STRING,
    ARTIFACT_TYPE: ARTIFACT_TYPE,
    SCHEMA_VERSION: SCHEMA_VERSION,
    MATRIX_VERSION: MATRIX_VERSION,
    TOOL_NAMES: TOOL_NAMES,
    SNAP_ID_RE: SNAP_ID_RE,
    OVERLAY_ID_RE: OVERLAY_ID_RE,
    MSG_SCHEMA_10: MSG_SCHEMA_10,
    MSG_SOURCE_SCHEMA_10: MSG_SOURCE_SCHEMA_10,
    MSG_SCHEMA_OTHER: MSG_SCHEMA_OTHER,
    PRIVACY_NOTICE: PRIVACY_NOTICE,
    WORKING_BANNER: WORKING_BANNER,
    SNAPSHOT_NOTE: SNAPSHOT_NOTE,
    AI_SAAS_NOTICE: AI_SAAS_NOTICE,
    CREATE_LABEL: CREATE_LABEL,
    CANCEL_LABEL: CANCEL_LABEL,
    DELETE_REPORT_LABEL: DELETE_REPORT_LABEL,
    DELETE_RECORD_LABEL: DELETE_RECORD_LABEL,
    STALE_TAB_MESSAGE: STALE_TAB_MESSAGE,
    STALE_RD_PREVIEW: STALE_RD_PREVIEW,
    STALE_RD_REPLACE: STALE_RD_REPLACE,
    STALE_RD_DOWNLOAD: STALE_RD_DOWNLOAD,
    STALE_RD_UNDO: STALE_RD_UNDO,
    STALE_RD_SAVE: STALE_RD_SAVE,
    STALE_RD_RESET: STALE_RD_RESET,
    PRESERVE_TM_MESSAGE: PRESERVE_TM_MESSAGE,
    PRESERVE_RD_MESSAGE: PRESERVE_RD_MESSAGE,
    DOWNLOAD_STARTED_NOTE: DOWNLOAD_STARTED_NOTE,
    STORE_DAMAGED_MESSAGE: STORE_DAMAGED_MESSAGE,
    CHOOSER_INVALID: CHOOSER_INVALID,
    CHOOSER_INVALID_TM: CHOOSER_INVALID_TM,
    CHOOSER_INVALID_RD: CHOOSER_INVALID_RD,
    CHOOSER_LABEL_TM: CHOOSER_LABEL_TM,
    CHOOSER_LABEL_RD: CHOOSER_LABEL_RD,
    CREATE_LABEL_TM: CREATE_LABEL_TM,
    CREATE_LABEL_RD: CREATE_LABEL_RD,
    RD_MIXED_NOTE: RD_MIXED_NOTE,
    SYSTEM_NAME_REQUIRED: SYSTEM_NAME_REQUIRED,
    REPORTS_KEY: REPORTS_KEY,
    DUTIES_KEY: DUTIES_KEY,
    ADR_RECORDS_KEY: ADR_RECORDS_KEY,
    RT_RECORDS_KEY: RT_RECORDS_KEY,
    FACT_KEYS: FACT_KEYS,
    parseEnvelope: parseEnvelope,
    scanJsonText: scanJsonText,
    measureTree: measureTree,
    buildEnvelope: buildEnvelope,
    buildPreviewRows: buildPreviewRows,
    snapshotPresent: snapshotPresent,
    cleanAdrRecord: cleanAdrRecord,
    cleanRtRecord: cleanRtRecord,
    cleanTmModel: cleanTmModel,
    cleanRdAnswers: cleanRdAnswers,
    emptyRdInputs: emptyRdInputs,
    TM_MODELS: TM_MODELS,
    RD_MODELS: RD_MODELS,
    ADR_RT_MODELS: ADR_RT_MODELS,
    CORE_MODELS: CORE_MODELS,
    badgeForModel: badgeForModel,
    chosenAdrRtModel: chosenAdrRtModel,
    unassignedLayers: unassignedLayers,
    isProtectedRecord: isProtectedRecord,
    atomicTransaction: atomicTransaction,
    newId: newId,
    randomToken: randomToken,
    copyOwn: copyOwn,
    parseDateOnly: parseDateOnly,
    parseDateTime: parseDateTime,
    renderExportPanel: renderExportPanel,
    renderPreviewPanel: renderPreviewPanel,
    renderReports: renderReports,
    setWorkingBanner: setWorkingBanner,
    loadReports: loadReports,
    loadRecordStore: loadRecordStore,
    serializeRecordStore: serializeRecordStore,
    createTabGuard: createTabGuard,
    attachStorageGuard: attachStorageGuard,
    confirmAction: confirmAction,
    confirmPreserveAction: confirmPreserveAction,
    afterCrossTabSync: afterCrossTabSync,
    allowedValue: allowedValue,
    identityCollision: identityCollision,
    reportsPayload: reportsPayload,
    nowRfc3339: nowRfc3339
  };

  root.SrfDeploymentContext = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
