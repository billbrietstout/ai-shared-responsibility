/* Threat Model deployment-context export (srf-deployment-context version 1.1).
 * Browser only. It does not send deployment details. */
(function (root) {
  "use strict";

  var SNAP_RE = /^snap\.[a-z0-9-]+$/;
  var OVERLAY_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
  var CORE = { "AI-SaaS": true, "AI-PaaS": true, "Agent-PaaS": true, "IaaS": true };

  function dc() {
    return root.SrfDeploymentContext;
  }

  function currentModel() {
    if (root.TM_STATE && root.TM_STATE.model) return root.TM_STATE.model;
    return null;
  }

  function snapshotFromModel(model) {
    var out = { snapshotId: null, snapshotTime: null, overlays: [], overlayNames: [] };
    if (!model || !model.system) return out;
    var sid = model.system.snapshot_id;
    var snaps = model.snapshots || [];
    var found = null;
    var i;
    if (typeof sid === "string" && SNAP_RE.test(sid)) {
      for (i = 0; i < snaps.length; i += 1) {
        if (snaps[i] && snaps[i].id === sid) {
          found = snaps[i];
          break;
        }
      }
    }
    if (found) {
      out.snapshotId = found.id;
      if (found.as_of && /^\d{4}-\d{2}-\d{2}$/.test(found.as_of)) {
        out.snapshotTime = found.as_of + "T00:00:00Z";
      }
    }
    var enabled = model.system.overlays_enabled || [];
    var catalog = model.overlays || [];
    var known = {};
    for (i = 0; i < catalog.length; i += 1) {
      if (catalog[i] && typeof catalog[i].id === "string") known[catalog[i].id] = catalog[i];
    }
    for (i = 0; i < enabled.length; i += 1) {
      var id = enabled[i];
      if (typeof id !== "string" || !OVERLAY_RE.test(id) || !known[id]) continue;
      out.overlays.push(id);
      out.overlayNames.push(known[id].name || id);
    }
    return out;
  }

  function factsFromModel(model) {
    var facts = {};
    var notes = [];
    if (!model || !model.system) return { facts: facts, notes: notes };
    var name = typeof model.system.name === "string" ? model.system.name.trim() : "";
    if (!name || name.length > 200) {
      notes.push("The system name is empty or longer than 200 characters, so it cannot be included. This tool does not shorten the name.");
    } else {
      facts.system = name;
    }
    var om = model.system.operating_model;
    if (om && CORE[om]) facts.model = om;
    return { facts: facts, notes: notes };
  }

  function downloadBlob(text, filename) {
    var blob = new Blob([text], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename || "srf-deployment-context.json";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 0);
  }

  function openExport() {
    var DC = dc();
    var host = document.getElementById("context-export-panel");
    var btn = document.getElementById("btn-download-context");
    if (!DC || !host) return;
    var model = currentModel();
    var packed = factsFromModel(model);
    var snap = snapshotFromModel(model);
    var asOf = model && model.system && model.system.as_of;
    DC.renderExportPanel(host, {
      facts: packed.facts,
      defaultModelUnconfirmed: !!packed.facts.model,
      modelConfirmNotice: "Check the operating model only if you confirmed it for this deployment. Example models are presets.",
      stayNote: "Components, threats, controls, obligations, owners, and stakeholders stay in the Threat Model.",
      extraNotes: packed.notes,
      omittedFields: [],
      sourceArtifactType: "srf-threat-model",
      sourceLocalRef: "threat-model-open",
      localNamespace: "local:threat-model-tool",
      defaultAsOf: asOf && /^\d{4}-\d{2}-\d{2}$/.test(asOf) ? asOf : "",
      oversightVersion: null,
      snapshotId: snap.snapshotId,
      snapshotTime: snap.snapshotTime,
      activeOverlays: snap.overlays,
      onDownload: function (built) {
        downloadBlob(built.text, "srf-deployment-context.json");
      },
      onCancel: function () {
        if (btn) btn.focus();
      }
    });
  }

  function wire() {
    var btn = document.getElementById("btn-download-context");
    if (!btn || btn.getAttribute("data-dc-wired") === "1") return;
    btn.setAttribute("data-dc-wired", "1");
    btn.addEventListener("click", openExport);
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", wire);
    } else {
      wire();
    }
  }

  root.SrfThreatModelContext = {
    openExport: openExport,
    factsFromModel: factsFromModel,
    snapshotFromModel: snapshotFromModel
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
