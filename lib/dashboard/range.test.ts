import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  bucketLabels,
  previousWindow,
  rangeStart,
} from "@/lib/dashboard/range";

const now = new Date("2026-12-11T14:30:00Z");

describe("rangeStart", () => {
  it("starts today at midnight, and a week or a month back at midnight", () => {
    assert.equal(
      rangeStart("today", now).toISOString(),
      "2026-12-11T00:00:00.000Z"
    );
    assert.equal(
      rangeStart("week", now).toISOString(),
      "2026-12-05T00:00:00.000Z"
    );
    assert.equal(
      rangeStart("month", now).toISOString(),
      "2026-11-12T00:00:00.000Z"
    );
  });
});

describe("bucketLabels", () => {
  it("gives one bucket per hour so far today", () => {
    const hours = bucketLabels("today", now);
    assert.equal(hours.length, 15);
    assert.equal(hours[0].label, "00:00");
    assert.equal(hours[14].label, "14:00");
  });

  it("gives one bucket per day for a week and for a month, oldest first", () => {
    const week = bucketLabels("week", now);
    assert.equal(week.length, 7);
    assert.equal(week[6].key, "2026-12-11");
    assert.equal(bucketLabels("month", now).length, 30);
  });
});

describe("previousWindow across clock changes", () => {
  it("runs from the start of the earlier period to the same local time", () => {
    // Week from 9 March, in New York. The earlier week starts on 2 March, before the clocks changed.
    const later = new Date("2026-03-15T14:30:00Z");
    const period = previousWindow("week", later, "America/New_York");
    assert.equal(period.start.toISOString(), "2026-03-02T05:00:00.000Z");
    assert.equal(period.end.toISOString(), "2026-03-08T14:30:00.000Z");
  });
});
