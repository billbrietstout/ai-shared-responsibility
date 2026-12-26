/* Threat Model deployment-context destination (srf-deployment-context version 1.1).
 * Browser only. It does not send deployment details. */
(function (root) {
  "use strict";

  var VIEW_KEYS = {
    example: true,
    select: true,
    threat: true,
    tab: true,
    mode: true,
    overlay: true,
    snapshot: true,
    owners: true,
    assessment: true,
    pqc: true,
    pqcfilter: true,
    pqclayer: true,
    start: true,
    seed: true,
    assessmentModel: true
  };

  var forceLoad = false;
  var skipBaselineCapture = false;
  var baselineJson = null;
  var undoPack = null;
  var pendingProceed = null;

  function dc() {
    return root.SrfDeploymentContext;
  }

  function ui() {
    return root.TM_UI;
  }

  function currentModel() {
    if (root.TM_STATE && root.TM_STATE.model) return root.TM_STATE.model;
    var state = ui() && ui().state;
    return state && state.model ? state.model : null;
  }

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function captureBaseline(model) {
    try {
      baselineJson = JSON.stringify(model || currentModel() || {});
    } catch (e) {
      baselineJson = null;
    }
  }

  function isDirty(model) {
    if (baselineJson == null) return false;
    try {
      return JSON.stringify(model || currentModel() || {}) !== baselineJson;
    } catch (e) {
      return true;
    }
  }

  function destCaps() {
    return {
      fields: { system: true, model: true, vertical: false, autonomy: false, override: false },
      models: dc().TM_MODELS,
      verticals: {}
    };
  }

  function liveEl() {
    return document.getElementById("dc-tm-live");
  }

  function setLive(text) {
    var n = liveEl();
    if (n) n.textContent = text || "";
  }

  function downloadOpenModel() {
    var TM = root.TM;
    var model = currentModel();
    if (!model) return;
    var copy = clone(model);
    if (TM && TM.DISCLAIMER) {
      copy.system = copy.system || {};
      copy.system.disclaimer = TM.DISCLAIMER;
    }
    var text = JSON.stringify(copy, null, 2);
    var blob = new Blob([text], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "threat-model.json";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 0);
  }

  function hashKeysOnlyView() {
    var raw = location.hash.charAt(0) === "#" ? location.hash.slice(1) : "";
    var out = [];
    (raw.match(/[^&]+/g) || []).forEach(function (kv) {
      var i = kv.indexOf("=");
      if (i <= 0) return;
      var k = decodeURIComponent(kv.slice(0, i));
      if (!VIEW_KEYS[k]) return;
      out.push(encodeURIComponent(k) + "=" + encodeURIComponent(decodeURIComponent(kv.slice(i + 1))));
    });
    return out.join("&");
  }

  function captureView() {
    var state = ui() && ui().state;
    return {
      hash: location.hash || "",
      exampleId: state ? state.exampleId : "",
      mode: state ? state.mode : "worst",
      source: (document.getElementById("model-source") || {}).textContent || "",
      assessment: (function () {
        var radios = document.querySelectorAll('input[name="assessment-mode"]');
        var i;
        for (i = 0; i < radios.length; i += 1) {
          if (radios[i].checked) return radios[i].value;
        }
        return "holistic";
      }())
    };
  }

  function restoreView(view) {
    if (!view) return;
    var state = ui() && ui().state;
    if (state) {
      state.exampleId = view.exampleId || null;
      state.mode = view.mode || "worst";
    }
    var pick = document.getElementById("example-pick");
    if (pick) {
      if (view.exampleId) pick.value = view.exampleId;
      else pick.selectedIndex = -1;
    }
    var src = document.getElementById("model-source");
    if (src) src.textContent = view.source || "";
    var radios = document.querySelectorAll('input[name="assessment-mode"]');
    var i;
    for (i = 0; i < radios.length; i += 1) {
      radios[i].checked = radios[i].value === (view.assessment || "holistic");
    }
    if (view.hash) history.replaceState(null, "", view.hash);
    else history.replaceState(null, "", location.pathname + location.search);
  }

  function resetViewForTransfer() {
    var state = ui() && ui().state;
    if (state) {
      state.exampleId = null;
      state.mode = "worst";
      state.selected = null;
      state.selectedThreat = null;
    }
    var pick = document.getElementById("example-pick");
    if (pick) pick.selectedIndex = -1;
    var src = document.getElementById("model-source");
    if (src) src.textContent = "New model created from a deployment context file.";
    var radios = document.querySelectorAll('input[name="assessment-mode"]');
    var i;
    for (i = 0; i < radios.length; i += 1) {
      radios[i].checked = radios[i].value === "holistic";
    }
    history.replaceState(null, "", location.pathname + location.search);
  }

  function showUndo(on) {
    var btn = document.getElementById("btn-undo-transfer");
    if (!btn) return;
    btn.hidden = !on;
    if (on) {
      try { btn.focus(); } catch (e) { /* ignore */ }
    }
  }

  function hideUndo() {
    undoPack = null;
    showUndo(false);
  }

  function hideUndoIfDirty() {
    if (forceLoad || skipBaselineCapture) return;
    if (!undoPack) return;
    if (isDirty()) hideUndo();
  }

  function applyModel(model, viewReset, restoreBaseline) {
    var api = ui();
    forceLoad = true;
    skipBaselineCapture = restoreBaseline !== undefined;
    if (api && typeof api.load === "function") api.load(model);
    else if (root.TM_STATE) root.TM_STATE.model = clone(model);
    forceLoad = false;
    skipBaselineCapture = false;
    if (restoreBaseline !== undefined) baselineJson = restoreBaseline;
    else captureBaseline(model);
    if (viewReset) resetViewForTransfer();
    if (api && typeof api.render === "function") api.render();
  }

  function requestLoad(current, next, proceed) {
    if (forceLoad || baselineJson == null || !isDirty(current)) {
      proceed();
      if (!skipBaselineCapture) {
        captureBaseline(next);
        hideUndo();
      }
      return;
    }
    if (pendingProceed) return;
    pendingProceed = proceed;
    var DC = dc();
    if (!DC || typeof DC.confirmPreserveAction !== "function") {
      pendingProceed = null;
      proceed();
      captureBaseline(next);
      return;
    }
    DC.confirmPreserveAction({
      title: "Replace the open Threat Model",
      message: DC.PRESERVE_TM_MESSAGE,
      downloadLabel: "Download open model",
      replaceLabel: "Replace with new model",
      onDownload: downloadOpenModel,
      onReplace: function () {
        var fn = pendingProceed;
        pendingProceed = null;
        if (fn) fn();
        captureBaseline(next);
        hideUndo();
      },
      onCancel: function () {
        pendingProceed = null;
      }
    });
  }

  function confirmIfDirtyThen(proceed) {
    requestLoad(currentModel(), null, proceed);
  }

  function commitTmTransfer(selected, envelope, live, extra) {
    var DC = dc();
    var TM = root.TM;
    var disclaimer = TM && TM.DISCLAIMER ? TM.DISCLAIMER : "";
    var next = DC.cleanTmModel(selected, envelope, disclaimer);
    if (!next) {
      live.textContent = selected && !selected.system && !selected.typedSystem
        ? DC.SYSTEM_NAME_REQUIRED
        : DC.CHOOSER_INVALID_TM;
      return;
    }
    function writeNew() {
      var reports = DC.loadReports();
      reports.push({
        report_id: "tr-" + DC.randomToken(10),
        source_local_ref: envelope.source.source_local_ref,
        source_artifact_type: envelope.source.source_artifact_type,
        source_schema_version: envelope.source.source_schema_version,
        context_id: envelope.identity.context_id,
        context_revision: envelope.identity.context_revision,
        matrix_version: envelope.vocabularies.matrix_version,
        oversight_levels_version: envelope.vocabularies.oversight_levels_version,
        snapshot_id: envelope.identity.snapshot_id || null,
        snapshot_time: envelope.identity.snapshot_time || null,
        destination_tool: "srf-threat-model",
        new_record_id: "threat-model-open",
        created_at: DC.nowRfc3339(),
        moved_facts: (extra && extra.movedFacts) || [],
        omitted_fields: envelope.omitted_fields || [],
        result: "Created a new Threat Model",
        remaining_actions: ["Review components and owners in this tool"]
      });
      var wrote = DC.atomicTransaction([{ key: DC.REPORTS_KEY, value: DC.reportsPayload(reports) }]);
      if (!wrote.ok) {
        live.textContent = wrote.error;
        return;
      }
      var prevModel = currentModel() ? clone(currentModel()) : null;
      var prevView = captureView();
      var prevBaseline = baselineJson;
      applyModel(next, true);
      undoPack = { model: prevModel, view: prevView, baselineJson: prevBaseline };
      showUndo(true);
      var panel = document.getElementById("context-preview-panel");
      if (panel) {
        panel.hidden = true;
        panel.textContent = "";
      }
      setLive("New model created from the transfer. Undo transfer is available.");
    }
    if (isDirty(currentModel())) {
      DC.confirmPreserveAction({
        title: "Replace the open Threat Model",
        message: DC.PRESERVE_TM_MESSAGE,
        downloadLabel: "Download open model",
        replaceLabel: "Replace with new model",
        onDownload: downloadOpenModel,
        onReplace: writeNew,
        onCancel: function () {}
      });
      return;
    }
    writeNew();
  }

  function performUndo() {
    if (!undoPack || !undoPack.model) return;
    var pack = {
      model: undoPack.model,
      view: undoPack.view,
      baselineJson: undoPack.baselineJson
    };
    hideUndo();
    applyModel(pack.model, false, pack.baselineJson);
    restoreView(pack.view);
    setLive("The previous model was restored.");
    var h = document.querySelector("h1") || document.getElementById("btn-preview-context");
    if (h && typeof h.focus === "function") {
      try { h.focus(); } catch (e) { /* ignore */ }
    }
  }

  function undoTransfer() {
    if (!undoPack || !undoPack.model) return;
    if (isDirty()) {
      var DC = dc();
      if (DC && typeof DC.confirmAction === "function") {
        DC.confirmAction({
          title: "Undo transfer",
          message: "Undo transfer and restore the previous model? Changes made after the transfer will be discarded.",
          confirmLabel: "Undo transfer",
          onConfirm: function () { performUndo(); }
        });
        return;
      }
    }
    performUndo();
  }

  function openTmPreview(file) {
    var DC = dc();
    var host = document.getElementById("context-preview-panel");
    if (!DC || !host) return;
    if (!file || file.size > DC.MAX_BYTES) {
      host.hidden = false;
      host.textContent = "";
      var p = document.createElement("p");
      p.setAttribute("role", "status");
      p.setAttribute("aria-live", "polite");
      p.textContent = "This file is larger than 65,536 bytes (64 kibibytes). Preview did not read the file. This form was left unchanged.";
      host.appendChild(p);
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = DC.parseEnvelope(String(reader.result || ""), {
        byteSize: file.size,
        destinationTool: "srf-threat-model"
      });
      if (!parsed.ok) {
        host.hidden = false;
        host.textContent = "";
        var err = document.createElement("p");
        err.id = "dc-preview-live";
        err.setAttribute("role", "status");
        err.setAttribute("aria-live", "polite");
        err.textContent = parsed.error;
        host.appendChild(err);
        return;
      }
      DC.renderPreviewPanel(host, {
        envelope: parsed.envelope,
        rows: DC.buildPreviewRows(parsed.envelope, destCaps()),
        destinationModels: ["AI-SaaS", "AI-PaaS", "Agent-PaaS", "IaaS"],
        chooserLabel: DC.CHOOSER_LABEL_TM,
        chooserInvalid: DC.CHOOSER_INVALID_TM,
        createLabel: DC.CREATE_LABEL_TM,
        requireSystemName: true,
        overlayDisplayNames: parsed.envelope.identity && parsed.envelope.identity.active_overlays,
        onCreate: commitTmTransfer,
        onCancel: function () {
          var btn = document.getElementById("btn-preview-context");
          if (btn) btn.focus();
        }
      });
    };
    reader.readAsText(file);
  }

  function nativeImportRejectsContext(obj) {
    return !!(obj && obj.artifact_type === "srf-deployment-context");
  }

  function wire() {
    var prev = document.getElementById("btn-preview-context");
    var file = document.getElementById("file-context-import");
    var undo = document.getElementById("btn-undo-transfer");
    if (prev && file && prev.getAttribute("data-dc-wired") !== "1") {
      prev.setAttribute("data-dc-wired", "1");
      prev.addEventListener("click", function () { file.click(); });
      file.addEventListener("change", function (e) {
        if (e.target.files && e.target.files[0]) openTmPreview(e.target.files[0]);
        e.target.value = "";
      });
    }
    if (undo && undo.getAttribute("data-dc-wired") !== "1") {
      undo.setAttribute("data-dc-wired", "1");
      undo.addEventListener("click", undoTransfer);
    }
    if (document.documentElement.getAttribute("data-dc-tm-undo-edit") !== "1") {
      document.documentElement.setAttribute("data-dc-tm-undo-edit", "1");
      document.addEventListener("input", hideUndoIfDirty, false);
      document.addEventListener("change", hideUndoIfDirty, false);
    }
    if (baselineJson == null && currentModel()) captureBaseline(currentModel());
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", wire);
    } else {
      wire();
    }
  }

  root.SrfThreatModelPreserve = {
    requestLoad: requestLoad,
    captureBaseline: captureBaseline,
    isDirty: isDirty,
    noteEdit: hideUndoIfDirty,
    downloadOpenModel: downloadOpenModel,
    nativeImportRejectsContext: nativeImportRejectsContext,
    hashKeysOnlyView: hashKeysOnlyView
  };

  root.SrfThreatModelContextImport = {
    openPreview: openTmPreview,
    commitTmTransfer: commitTmTransfer,
    destCaps: destCaps,
    VIEW_KEYS: VIEW_KEYS
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
