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

describe("previousWindow", () => {
  it("is the period of the same length just before the current one", () => {
    const prior = previousWindow("week", now);
    assert.equal(prior.end.toISOString(), "2026-12-05T00:00:00.000Z");
    assert.equal(
      prior.start.getTime(),
      prior.end.getTime() - (now.getTime() - rangeStart("week", now).getTime())
    );
  });
});
