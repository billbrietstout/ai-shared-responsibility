/* Regulation Discovery deployment-context export (srf-deployment-context version 1.1).
 * Browser only. It does not send deployment details. */
(function (root) {
  "use strict";

  var RD_MODEL = {
    AI_SAAS: "AI-SaaS",
    AI_PAAS: "AI-PaaS",
    AGENT_PAAS: "Agent-PaaS",
    IAAS: "IaaS"
  };
  var RD_VERTICAL = {
    HEALTHCARE: "healthcare",
    FINANCIAL_SERVICES: "finance",
    INSURANCE: "insurance",
    PUBLIC_SECTOR: "public-sector"
  };

  function dc() {
    return root.SrfDeploymentContext;
  }

  function api() {
    return root.SrfRegulationDiscoveryTransfer;
  }

  function factsFromInputs(inputs) {
    var facts = {};
    var notes = [];
    inputs = inputs || {};
    var om = inputs.operatingModel;
    if (om === "MIXED") {
      notes.push("Operating model MIXED is not transferred. The destination will ask you to choose one.");
    } else if (RD_MODEL[om]) {
      facts.model = RD_MODEL[om];
    }
    var verts = Array.isArray(inputs.verticals) ? inputs.verticals : [];
    if (verts.length === 1 && RD_VERTICAL[verts[0]]) {
      facts.vertical = RD_VERTICAL[verts[0]];
    } else {
      notes.push("Industry context not transferred: this tool allows several industries or an industry the context file does not list.");
    }
    var auto = inputs.autonomyLevel;
    if (auto && /^L[0-5]$/.test(auto)) facts.autonomy = auto;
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

  function staleMessage() {
    var DC = dc();
    return (DC && DC.STALE_TAB_MESSAGE) ||
      "This page is out of date because another tab changed local records. Reload this page. No records were changed.";
  }

  function openExport() {
    var DC = dc();
    var host = document.getElementById("context-export-panel");
    var btn = document.getElementById("btn-download-context");
    if (!DC || !host) return;
    var transfer = api();
    var inputs = transfer && typeof transfer.getInputs === "function" ? transfer.getInputs() : {};
    var packed = factsFromInputs(inputs);
    DC.renderExportPanel(host, {
      facts: packed.facts,
      typedSystemName: true,
      extraNotes: packed.notes.concat([
        "Results, scores, European Union (EU) answers, and data types stay in Regulation Discovery."
      ]),
      omittedFields: [],
      sourceArtifactType: "srf-regulation-discovery",
      sourceLocalRef: "regulation-discovery-open",
      localNamespace: "local:regulation-discovery-tool",
      oversightVersion: packed.facts.autonomy ? "1.1" : null,
      beforeDownload: function () {
        if (transfer && typeof transfer.isStorageStale === "function" && transfer.isStorageStale()) {
          return staleMessage();
        }
        return "";
      },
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

  root.SrfRegulationDiscoveryContext = {
    openExport: openExport,
    factsFromInputs: factsFromInputs
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
