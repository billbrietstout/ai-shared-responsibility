/* Scope control for the slim monitor inventory.
   Native radio buttons supply the keyboard behavior. */
(function () {
  "use strict";

  var root = document.querySelector("[data-inventory]");
  if (!root) return;

  var mode = root.getAttribute("data-inventory-mode") || "render";
  var citedBox = document.getElementById("cited-sources");
  var mount = document.getElementById("inventory-mount");
  var statusEl = document.getElementById("inventory-status");
  var findInput = document.getElementById("inventory-find");
  var evidenceSet = document.getElementById("inventory-evidence-set");
  var scopeSet = document.getElementById("inventory-scope-set");
  var papers = [];
  var ready = false;

  var SCOPE_LABEL = {
    cited: "Cited in principles",
    org: "All included organization papers",
    research: "Cited research",
    all: "All papers, including cited research"
  };

  var EVIDENCE_LABEL = {
    all: "All levels",
    theoretical: "Theoretical",
    tested: "Tested",
    possibly_deployed: "Tested, possibly deployed (needs review)",
    deployed: "Deployed",
    untagged: "Not yet tagged"
  };

  var EVIDENCE_ALIASES = {
    "possibly-deployed": "possibly_deployed",
    possiblydeployed: "possibly_deployed"
  };

  var unknownEvidence = false;

  var CAPTION = {
    cited: "Papers the principles catalog cites. These are sources of the principles on this site.",
    org: "Included organization papers. Metadata only means principles have not been extracted. That row is not a source of principles.",
    research: "Included cited research. Metadata only means principles have not been extracted. That row is not a source of principles.",
    all: "Every included inventory record. Metadata only means principles have not been extracted. That row is not a source of principles."
  };

  function selected(name) {
    var input = root.querySelector('input[name="' + name + '"]:checked');
    return input ? input.value : "";
  }

  function isIncluded(paper) {
    return !paper.dec || paper.dec === "include";
  }

  function inScope(paper, scope) {
    if (!isIncluded(paper)) return false;
    if (scope === "cited") return Array.isArray(paper.cs) && paper.cs.length > 0;
    if (scope === "org") return paper.k === "org";
    if (scope === "research") return paper.k === "research";
    return true;
  }

  function expandCited(list) {
    var out = [];
    list.forEach(function (paper) {
      (paper.cs || []).forEach(function (item) {
        out.push({
          i: paper.i,
          n: paper.n,
          t: item.t || paper.t,
          u: item.u || paper.u,
          o: item.o || paper.o,
          dt: item.dt || paper.dt,
          dec: paper.dec,
          x: paper.x,
          k: paper.k,
          ev: paper.ev,
          ax: paper.ax,
          c: item.c,
          ord: item.ord
        });
      });
    });
    return out;
  }

  function isArxiv(paper) {
    return paper.ax === 1 || paper.k === "research" || Boolean(paper.ev);
  }

  function matchesEvidence(paper, level) {
    if (!level || level === "all") return true;
    if (level === "untagged") return !paper.ev;
    return paper.ev === level;
  }

  function matchesFind(paper, query) {
    if (!query) return true;
    var hay = [
      paper.i,
      paper.c,
      paper.t,
      paper.o,
      paper.dt,
      formatPublishedDate(paper.dt),
      paper.ev
    ]
      .join(" ")
      .toLowerCase();
    return hay.indexOf(query) !== -1;
  }

  function recordLabel(paper) {
    if (paper.c) return "Cited in principles.";
    if (paper.x === "extracted") {
      return "Principles extracted in the inventory. This page's principle list does not cite it.";
    }
    return "Metadata only. Not a source of principles.";
  }

  var MONTH_NAMES = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December"
  ];
  var MONTH_LOOKUP = {
    january: 1,
    february: 2,
    march: 3,
    april: 4,
    may: 5,
    june: 6,
    july: 7,
    august: 8,
    september: 9,
    october: 10,
    november: 11,
    december: 12,
    jan: 1,
    feb: 2,
    mar: 3,
    apr: 4,
    jun: 6,
    jul: 7,
    aug: 8,
    sep: 9,
    sept: 9,
    oct: 10,
    nov: 11,
    dec: 12
  };

  function yearFromTwoDigits(year) {
    return year < 70 ? 2000 + year : 1900 + year;
  }

  function formatYmd(year, month, day) {
    if (month < 1 || month > 12 || day < 1 || day > 31) return "";
    if (year < 1000 || year > 9999) return "";
    return MONTH_NAMES[month - 1] + " " + day + ", " + year;
  }

  // Normalize common published-date strings to "Month D, YYYY".
  // Empty stays empty in data; the table shows an em dash.
  function formatPublishedDate(value) {
    var raw = String(value == null ? "" : value).trim();
    if (!raw) return "";

    var iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})(.*)$/);
    if (iso) {
      var isoFormatted = formatYmd(
        Number(iso[1]),
        Number(iso[2]),
        Number(iso[3])
      );
      if (isoFormatted) return isoFormatted + iso[4];
    }

    var slash = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
    if (slash) {
      var yearRaw = slash[3];
      var year =
        yearRaw.length === 2
          ? yearFromTwoDigits(Number(yearRaw))
          : Number(yearRaw);
      var slashFormatted = formatYmd(year, Number(slash[1]), Number(slash[2]));
      if (slashFormatted) return slashFormatted;
    }

    var named = raw.match(/^([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})$/);
    if (named) {
      var month = MONTH_LOOKUP[named[1].toLowerCase()];
      if (month) {
        var namedFormatted = formatYmd(
          Number(named[3]),
          month,
          Number(named[2])
        );
        if (namedFormatted) return namedFormatted;
      }
    }

    return raw;
  }

  function displayDate(value) {
    return formatPublishedDate(value) || "\u2014";
  }

  function evidenceLabel(paper) {
    if (!paper.ev) return "Not yet tagged";
    return EVIDENCE_LABEL[paper.ev] || paper.ev;
  }

  function safeUrl(url) {
    return /^https?:\/\//i.test(url || "") ? url : "";
  }

  function isExternalUrl(url) {
    try {
      var parsed = new URL(String(url), window.location.href);
      return (parsed.protocol === "http:" || parsed.protocol === "https:") &&
        !["aisharedresponsibility.com", "www.aisharedresponsibility.com"]
          .includes(parsed.hostname.toLowerCase());
    } catch (error) {
      return false;
    }
  }

  function makeLink(href, text) {
    var url = safeUrl(href);
    if (!url) {
      var span = document.createElement("span");
      span.textContent = text;
      return span;
    }
    var anchor = document.createElement("a");
    anchor.href = url;
    anchor.target = "_blank";
    anchor.rel = isExternalUrl(url) ? "noopener noreferrer" : "noopener";
    anchor.textContent = text;
    return anchor;
  }

  function cell(text, className) {
    var td = document.createElement("td");
    if (className) td.className = className;
    td.textContent = text || "";
    return td;
  }

  function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
  }

  function scopeList(scope) {
    var group = papers.filter(function (paper) {
      return inScope(paper, scope);
    });
    if (scope === "cited") return expandCited(group);
    return group;
  }

  function showEvidenceFilter(list) {
    if (!evidenceSet) return false;
    var show = list.some(isArxiv);
    if (show) evidenceSet.removeAttribute("hidden");
    else evidenceSet.setAttribute("hidden", "");
    return show;
  }

  function updateEvidenceCounts(list) {
    var buckets = {
      theoretical: 0,
      tested: 0,
      possibly_deployed: 0,
      deployed: 0,
      untagged: 0
    };
    list.forEach(function (paper) {
      if (!paper.ev) buckets.untagged += 1;
      else if (Object.prototype.hasOwnProperty.call(buckets, paper.ev)) {
        buckets[paper.ev] += 1;
      }
    });
    Object.keys(buckets).forEach(function (key) {
      var slot = root.querySelector('[data-ev-count="' + key + '"]');
      if (slot) slot.textContent = String(buckets[key]);
    });
    var untagged = root.querySelector('[data-evidence-option="untagged"]');
    if (untagged) {
      if (buckets.untagged === 0) untagged.setAttribute("hidden", "");
      else untagged.removeAttribute("hidden");
    }
    var untaggedInput = root.querySelector(
      'input[name="inventory-evidence"][value="untagged"]'
    );
    if (
      untaggedInput &&
      untaggedInput.checked &&
      buckets.untagged === 0
    ) {
      var all = root.querySelector(
        'input[name="inventory-evidence"][value="all"]'
      );
      if (all) all.checked = true;
    }
  }

  function sortPapers(list, scope) {
    return list.slice().sort(function (a, b) {
      if (scope === "cited" && a.ord != null && b.ord != null) {
        return a.ord - b.ord;
      }
      return a.i < b.i ? -1 : a.i > b.i ? 1 : 0;
    });
  }

  function filterStatic(query) {
    if (!citedBox) return 0;
    var shown = 0;
    citedBox.querySelectorAll("tbody tr").forEach(function (row) {
      var hit = !query || row.textContent.toLowerCase().indexOf(query) !== -1;
      row.hidden = !hit;
      if (hit) shown += 1;
    });
    return shown;
  }

  function renderTable(list, scope, showEvidence) {
    if (!mount) return;
    mount.replaceChildren();
    mount.hidden = false;
    var scroll = document.createElement("div");
    scroll.className = "inv-scroll";
    var table = document.createElement("table");
    table.className = "inv-table";
    var caption = document.createElement("caption");
    caption.textContent = CAPTION[scope] || "";
    table.appendChild(caption);
    var thead = document.createElement("thead");
    var headRow = document.createElement("tr");
    // ID (WP-) and catalog Code stay in the slim JSON and the find box;
    // the table hides them so most rows do not look empty or cryptic.
    var headers = ["Title", "Record"];
    if (showEvidence) headers.push("Evidence level");
    headers.push("Organization", "Date");
    headers.forEach(function (label) {
      var th = document.createElement("th");
      th.scope = "col";
      th.textContent = label;
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);
    var tbody = document.createElement("tbody");
    if (!list.length) {
      var empty = document.createElement("tr");
      var td = document.createElement("td");
      td.colSpan = headers.length;
      td.textContent = emptyMessage(scope, showEvidence);
      empty.appendChild(td);
      tbody.appendChild(empty);
    }
    list.forEach(function (paper) {
      var tr = document.createElement("tr");
      var titleCell = document.createElement("td");
      titleCell.appendChild(makeLink(paper.u, paper.t || paper.i));
      tr.appendChild(titleCell);
      tr.appendChild(cell(recordLabel(paper), "inv-record"));
      if (showEvidence) tr.appendChild(cell(evidenceLabel(paper)));
      tr.appendChild(cell(paper.o));
      tr.appendChild(cell(displayDate(paper.dt)));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    scroll.appendChild(table);
    mount.appendChild(scroll);
  }

  function untaggedCount(list) {
    var n = 0;
    list.forEach(function (paper) {
      if (!paper.ev) n += 1;
    });
    return n;
  }

  function emptyMessage(scope, evidenceOn) {
    var msg = "No records match this filter.";
    if (!evidenceOn) return msg;
    var evidence = selected("inventory-evidence") || "all";
    if (evidence === "all") return msg;
    var group = scopeList(scope);
    var untagged = untaggedCount(group);
    if (untagged > 0) {
      msg +=
        " " +
        untagged +
        " of " +
        group.length +
        " records in this list are not tagged yet.";
    }
    return msg;
  }

  function describe(scope, total, shown, evidenceOn, evidence) {
    var text =
      (SCOPE_LABEL[scope] || "Records") +
      ". Showing " +
      shown +
      " of " +
      total +
      ".";
    if (unknownEvidence) {
      text += " Unknown evidence filter. Showing all levels.";
    } else if (evidenceOn && evidence && evidence !== "all") {
      text += " Evidence filter: " + (EVIDENCE_LABEL[evidence] || evidence) + ".";
      if (shown === 0) {
        var untagged = untaggedCount(scopeList(scope));
        if (untagged > 0) {
          text +=
            " " +
            untagged +
            " of " +
            total +
            " records in this list are not tagged yet.";
        }
      }
    } else if (evidenceOn) {
      text += " Evidence filter: all levels.";
      if (scope === "org" || scope === "cited") {
        var pending = untaggedCount(scopeList(scope));
        if (pending > 0) {
          text +=
            " " +
            pending +
            " of " +
            total +
            " are not tagged yet.";
        }
      }
    }
    if (scope === "cited" && citedBox) {
      text +=
        " Conference talks stay in the next table. They are not part of this count.";
    }
    if (scope === "research") {
      text +=
        " These records are not sources of the principles catalog.";
    }
    return text;
  }

  function incomingFindQuery() {
    if (typeof window.__srfIncomingQ === "string") return window.__srfIncomingQ;
    if (window.SrfUrlState && typeof window.SrfUrlState.incomingQ === "function") {
      return window.SrfUrlState.incomingQ();
    }
    return "";
  }

  function stateParams() {
    if (window.SrfUrlState && typeof window.SrfUrlState.params === "function") {
      return window.SrfUrlState.params();
    }
    return new URLSearchParams();
  }

  function writeUrl(scope, evidence) {
    var values = {};
    if (scope && scope !== "cited") values.scope = scope;
    if (evidence && evidence !== "all") values.evidence = evidence;
    if (window.SrfUrlState) {
      window.SrfUrlState.write(values, { keepSection: true });
      return;
    }
    var params = new URLSearchParams();
    if (values.scope) params.set("scope", values.scope);
    if (values.evidence) params.set("evidence", values.evidence);
    var qs = params.toString();
    window.history.replaceState(
      null,
      "",
      window.location.pathname + (qs ? "?" + qs : "")
    );
  }

  function resetCiteRevealDom() {
    if (!citedBox) return;
    var note = citedBox.querySelector(".src-cite-note");
    if (note && note.parentNode) note.parentNode.removeChild(note);
    citedBox.querySelectorAll("[data-cite-reveal-hidden]").forEach(function (el) {
      el.removeAttribute("hidden");
      el.removeAttribute("data-cite-reveal-hidden");
    });
  }

  function notifyRendered() {
    try {
      document.dispatchEvent(new Event("srfinventoryrender"));
    } catch (err) {
      /* ignore */
    }
  }

  function render() {
    resetCiteRevealDom();
    var scope = selected("inventory-scope") || "cited";
    var query = findInput ? findInput.value.trim().toLowerCase() : "";
    var group = scopeList(scope);
    var evidenceOn = showEvidenceFilter(group);
    if (!evidenceOn && evidenceSet && evidenceSet.contains(document.activeElement)) {
      var scopeChecked = root.querySelector(
        'input[name="inventory-scope"]:checked'
      );
      if (scopeChecked) scopeChecked.focus();
    }
    updateEvidenceCounts(group);
    var evidence = evidenceOn ? selected("inventory-evidence") || "all" : "all";
    var filtered = sortPapers(group, scope).filter(function (paper) {
      return matchesEvidence(paper, evidence) && matchesFind(paper, query);
    });
    var useStatic = mode === "static-cited" && scope === "cited" && citedBox;
    if (useStatic) {
      citedBox.hidden = false;
      if (mount) {
        mount.hidden = true;
        mount.replaceChildren();
      }
      var visible = filterStatic(query);
      setStatus(describe(scope, group.length || visible, visible, false, "all"));
    } else {
      if (citedBox) citedBox.hidden = true;
      renderTable(filtered, scope, evidenceOn);
      setStatus(
        describe(scope, group.length, filtered.length, evidenceOn, evidence)
      );
    }
    if (ready) writeUrl(scope, evidenceOn ? evidence : "all");
    notifyRendered();
  }

  function applyUrl() {
    var params = stateParams();
    var scope = params.get("scope");
    var evidence = params.get("evidence");
    var query = incomingFindQuery();
    unknownEvidence = false;
    if (scope) {
      var scopeInput = root.querySelector(
        'input[name="inventory-scope"][value="' + CSS.escape(scope) + '"]'
      );
      if (scopeInput) scopeInput.checked = true;
    }
    if (evidence) {
      var normalized = EVIDENCE_ALIASES[evidence] || evidence;
      var evidenceInput = root.querySelector(
        'input[name="inventory-evidence"][value="' +
          CSS.escape(normalized) +
          '"]'
      );
      if (evidenceInput) {
        evidenceInput.checked = true;
      } else {
        unknownEvidence = true;
        var allEvidence = root.querySelector(
          'input[name="inventory-evidence"][value="all"]'
        );
        if (allEvidence) allEvidence.checked = true;
      }
    }
    if (query && findInput) findInput.value = query;
  }

  function onScopeChange() {
    var all = root.querySelector(
      'input[name="inventory-evidence"][value="all"]'
    );
    if (all) all.checked = true;
    render();
  }

  if (scopeSet) {
    scopeSet.setAttribute(
      "aria-controls",
      citedBox ? "cited-sources inventory-mount" : "inventory-mount"
    );
  }
  if (evidenceSet) evidenceSet.setAttribute("aria-controls", "inventory-mount");

  root.querySelectorAll('input[name="inventory-scope"]').forEach(function (input) {
    input.addEventListener("change", onScopeChange);
  });
  root.querySelectorAll('input[name="inventory-evidence"]').forEach(function (input) {
    input.addEventListener("change", render);
  });
  if (findInput) findInput.addEventListener("input", render);

  applyUrl();
  setStatus("Loading the whitepaper inventory.");
  fetch("/data/whitepaper-inventory.slim.json", { credentials: "same-origin" })
    .then(function (response) {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    })
    .then(function (data) {
      papers = Array.isArray(data.papers) ? data.papers : [];
      ready = true;
      render();
    })
    .catch(function () {
      ready = true;
      setStatus(
        "The inventory file did not load. The default cited list stays on this page when it is already in the HTML. The file is /data/whitepaper-inventory.slim.json."
      );
      if (mode !== "static-cited" && mount) {
        mount.hidden = false;
      }
      notifyRendered();
    });
})();
