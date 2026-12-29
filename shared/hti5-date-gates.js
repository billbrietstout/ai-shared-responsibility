/**
 * Visitor-facing labels for HTI-5 amendatory instructions 7, 10, and 12.
 *
 * The effective date and both labels come from served data
 * (data/standards/manifest.json copies build/standards_source_states.json).
 * This file does not store that date. Compare the visitor's America/Los_Angeles
 * calendar date to record.effective_date. CI validators keep using UTC.
 *
 * Tests inject a clock through now, or globalThis.__SRF_NOW.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.Hti5DateGates = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var DELAYED_INSTRUCTIONS = "7, 10, and 12";

  function delayedRecord(dates) {
    if (!Array.isArray(dates)) return null;
    for (var i = 0; i < dates.length; i += 1) {
      var item = dates[i];
      if (item && item.instructions === DELAYED_INSTRUCTIONS) return item;
    }
    return null;
  }

  function clockInstant(now) {
    var instant;
    if (now instanceof Date) {
      instant = now;
    } else if (typeof now === "string" || typeof now === "number") {
      instant = new Date(now);
    } else if (typeof globalThis !== "undefined" && globalThis.__SRF_NOW) {
      var injected = globalThis.__SRF_NOW;
      instant = injected instanceof Date ? injected : new Date(injected);
    } else {
      instant = new Date();
    }
    if (Number.isNaN(instant.getTime())) {
      throw new Error("hti5 clock is not a valid date");
    }
    return instant;
  }

  function visitorCalendarDate(now, timeZone) {
    if (timeZone == null || timeZone === "") {
      throw new Error("hti5 delayed calendar_timezone is missing");
    }
    var instant = clockInstant(now);
    var fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    });
    return fmt.format(instant);
  }

  function labelForDelayed(record, now) {
    if (!record) {
      throw new Error("hti5 delayed record is missing");
    }
    var effective = record.effective_date;
    if (!effective) {
      throw new Error("hti5 delayed effective_date is missing");
    }
    var visitor = visitorCalendarDate(now, record.calendar_timezone);
    if (visitor < effective) return record.state_label;
    return record.in_effect_label;
  }

  function pageText(record, now) {
    if (!record) return "";
    return labelForDelayed(record, now);
  }

  return {
    DELAYED_INSTRUCTIONS: DELAYED_INSTRUCTIONS,
    delayedRecord: delayedRecord,
    visitorCalendarDate: visitorCalendarDate,
    labelForDelayed: labelForDelayed,
    pageText: pageText
  };
});
