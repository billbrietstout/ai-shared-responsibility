/* Regulation Discovery deployment-context destination (srf-deployment-context version 1.1).
 * Browser only. It does not send deployment details. */
(function (root) {
  "use strict";

  function dc() {
    return root.SrfDeploymentContext;
  }

  function transferApi() {
    return root.SrfRegulationDiscoveryTransfer;
  }

  function destCaps() {
    var DC = dc();
    return {
      fields: { system: false, model: true, vertical: true, autonomy: true, override: false },
      models: DC.CORE_MODELS,
      verticals: { finance: true, healthcare: true, insurance: true, "public-sector": true },
      systemMode: "reference"
    };
  }

  function setLive(text) {
    var n = document.getElementById("rd-transfer-live");
    if (n) n.textContent = text || "";
  }

  function showSystemRef(name) {
    var box = document.getElementById("rd-system-ref");
    if (!box) return;
    if (!name) {
      box.hidden = true;
      box.textContent = "";
      return;
    }
    box.hidden = false;
    box.textContent = "System name from source: " + name +
      ". This is for reference only. It is not copied into 'What does it do?' and it is not used to find regulations.";
  }

  function showUndo(on) {
    var btn = document.getElementById("btn-undo-transfer");
    if (!btn) return;
    btn.hidden = !on;
    if (on) {
      try { btn.focus(); } catch (e) { /* ignore */ }
    }
  }

  function answersDifferFromEmpty() {
    var api = transferApi();
    if (!api || typeof api.answersDifferFromEmpty !== "function") return false;
    return api.answersDifferFromEmpty();
  }

  function openRdPreview(file) {
    var DC = dc();
    var host = document.getElementById("context-preview-panel");
    var api = transferApi();
    if (!DC || !host) return;
    if (api && typeof api.isStorageDamaged === "function" && api.isStorageDamaged()) {
      host.hidden = false;
      host.textContent = "";
      var dmg = document.createElement("p");
      dmg.setAttribute("role", "status");
      dmg.setAttribute("aria-live", "polite");
      dmg.textContent = DC.STORE_DAMAGED_MESSAGE;
      host.appendChild(dmg);
      return;
    }
    if (api && typeof api.isStorageStale === "function" && api.isStorageStale()) {
      setLive(DC.STALE_RD_PREVIEW);
      return;
    }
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
        destinationTool: "srf-regulation-discovery"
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
      var facts = parsed.envelope.confirmed_facts || {};
      DC.renderPreviewPanel(host, {
        envelope: parsed.envelope,
        rows: DC.buildPreviewRows(parsed.envelope, destCaps()),
        destinationModels: ["AI-SaaS", "AI-PaaS", "Agent-PaaS", "IaaS", "MIXED"],
        chooserLabel: DC.CHOOSER_LABEL_RD,
        chooserInvalid: DC.CHOOSER_INVALID_RD,
        chooserNote: DC.RD_MIXED_NOTE,
        createLabel: DC.CREATE_LABEL_RD,
        overlayDisplayNames: parsed.envelope.identity && parsed.envelope.identity.active_overlays,
        onCreate: function (selected, envelope, live, extra) {
          commitRdTransfer(selected, envelope, live, extra, facts.system || "");
        },
        onCancel: function () {
          var btn = document.getElementById("btn-preview-context");
          if (btn) btn.focus();
        }
      });
    };
    reader.readAsText(file);
  }

  function applyAnswers(next, sourceName) {
    var api = transferApi();
    if (!api || typeof api.applyTransferredAnswers !== "function") return false;
    return api.applyTransferredAnswers(next, sourceName);
  }

  function commitRdTransfer(selected, envelope, live, extra, sourceName) {
    var DC = dc();
    var api = transferApi();
    if (api && typeof api.isStorageDamaged === "function" && api.isStorageDamaged()) {
      live.textContent = DC.STORE_DAMAGED_MESSAGE;
      return;
    }
    if (api && typeof api.isStorageStale === "function" && api.isStorageStale()) {
      live.textContent = DC.STALE_RD_REPLACE;
      setLive(DC.STALE_RD_REPLACE);
      return;
    }
    var next = DC.cleanRdAnswers(selected);
    if (!next) {
      live.textContent = DC.CHOOSER_INVALID_RD;
      return;
    }
    function writeNew() {
      if (api && typeof api.isStorageStale === "function" && api.isStorageStale()) {
        live.textContent = DC.STALE_RD_REPLACE;
        setLive(DC.STALE_RD_REPLACE);
        return;
      }
      var ok = applyAnswers(next, sourceName);
      if (!ok) {
        live.textContent = "Could not preserve the open work. Nothing was changed.";
        return;
      }
      showSystemRef(sourceName);
      var panel = document.getElementById("context-preview-panel");
      if (panel) {
        panel.hidden = true;
        panel.textContent = "";
      }
      setLive("New answers created from the transfer. Undo transfer is available.");
      showUndo(true);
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
        destination_tool: "srf-regulation-discovery",
        new_record_id: "regulation-discovery-open",
        created_at: DC.nowRfc3339(),
        moved_facts: (extra && extra.movedFacts) || [],
        omitted_fields: envelope.omitted_fields || [],
        result: "Created new Regulation Discovery answers",
        remaining_actions: ["Complete the wizard to compute results"]
      });
      DC.atomicTransaction([{ key: DC.REPORTS_KEY, value: DC.reportsPayload(reports) }]);
    }
    if (answersDifferFromEmpty()) {
      DC.confirmPreserveAction({
        title: "Replace saved answers",
        message: DC.PRESERVE_RD_MESSAGE,
        downloadLabel: "Download current answers",
        replaceLabel: "Replace with new answers",
        onDownload: function () {
          if (api && typeof api.isStorageStale === "function" && api.isStorageStale()) {
            setLive(DC.STALE_RD_DOWNLOAD);
            return;
          }
          if (api && typeof api.downloadCurrentAnswers === "function") api.downloadCurrentAnswers();
        },
        onReplace: writeNew,
        onCancel: function () {}
      });
      return;
    }
    writeNew();
  }

  function undoTransfer() {
    var api = transferApi();
    var DC = dc();
    if (!api || typeof api.undoTransfer !== "function") return;
    var result = api.undoTransfer();
    if (result === "stale") {
      setLive(DC.STALE_RD_UNDO);
      return;
    }
    if (!result) return;
    showSystemRef("");
    showUndo(false);
    setLive("The previous answers were restored.");
    var h = document.querySelector("h1") || document.getElementById("btn-preview-context");
    if (h && typeof h.focus === "function") {
      try { h.focus(); } catch (e) { /* ignore */ }
    }
  }

  function wire() {
    var prev = document.getElementById("btn-preview-context");
    var file = document.getElementById("file-context-import");
    var undo = document.getElementById("btn-undo-transfer");
    if (prev && file && prev.getAttribute("data-dc-wired") !== "1") {
      prev.setAttribute("data-dc-wired", "1");
      prev.addEventListener("click", function () {
        var api = transferApi();
        var DC = dc();
        if (api && typeof api.isStorageStale === "function" && api.isStorageStale()) {
          setLive(DC.STALE_RD_PREVIEW);
          return;
        }
        file.click();
      });
      file.addEventListener("change", function (e) {
        if (e.target.files && e.target.files[0]) openRdPreview(e.target.files[0]);
        e.target.value = "";
      });
    }
    if (undo && undo.getAttribute("data-dc-wired") !== "1") {
      undo.setAttribute("data-dc-wired", "1");
      undo.addEventListener("click", undoTransfer);
    }
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", wire);
    } else {
      wire();
    }
  }

  root.SrfRegulationDiscoveryContextImport = {
    openPreview: openRdPreview,
    destCaps: destCaps
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
