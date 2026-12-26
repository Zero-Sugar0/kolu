import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildAlerts,
  cohortCell,
  fillDays,
  maskEmail,
  mergeFeed,
  percent,
  revenueFromSubscriptions,
} from "./metrics";

describe("revenueFromSubscriptions", () => {
  it("counts only entitled subscriptions and sums their monthly price", () => {
    const result = revenueFromSubscriptions([
      { plan: "starter", status: "active" },
      { plan: "growth", status: "active" },
      { plan: "business", status: "canceled" },
      { plan: "business", status: null },
      { plan: null, status: "active" },
    ]);
    assert.deepEqual(result.counts, { business: 0, growth: 1, starter: 1 });
    assert.equal(result.paying, 2);
    assert.equal(result.mrrUsd, 299 + 699);
  });

  it("returns zero for no subscriptions", () => {
    const result = revenueFromSubscriptions([]);
    assert.equal(result.paying, 0);
    assert.equal(result.mrrUsd, 0);
  });
});

describe("percent", () => {
  it("rounds and guards against an empty base", () => {
    assert.equal(percent(1, 3), 33);
    assert.equal(percent(2, 3), 67);
    assert.equal(percent(5, 0), 0);
  });
});

describe("maskEmail", () => {
  it("keeps the first letter and the domain", () => {
    assert.equal(maskEmail("seyyid225@gmail.com"), "s***@gmail.com");
  });

  it("does not reveal missing or malformed addresses", () => {
    assert.equal(maskEmail(null), "unknown");
    assert.equal(maskEmail("no-at-sign"), "hidden");
  });
});

describe("fillDays", () => {
  it("returns one point per day, oldest first, with gaps as zero", () => {
    const now = new Date("2026-12-26T12:00:00Z");
    const points = fillDays([{ day: "2026-12-25", value: 4 }], now, 3);
    assert.deepEqual(points, [
      { day: "2026-12-24", value: 0 },
      { day: "2026-12-25", value: 4 },
      { day: "2026-12-26", value: 0 },
    ]);
  });
});

describe("mergeFeed", () => {
  it("sorts newest first and caps the length", () => {
    const feed = mergeFeed(
      [
        {
          at: new Date("2026-12-25T10:00:00Z"),
          detail: "a",
          kind: "signup",
          who: "x",
        },
        {
          at: new Date("2026-12-26T10:00:00Z"),
          detail: "b",
          kind: "call",
          who: "y",
        },
        {
          at: new Date("2026-12-24T10:00:00Z"),
          detail: "c",
          kind: "failure",
          who: "z",
        },
      ],
      2
    );
    assert.deepEqual(
      feed.map((f) => f.detail),
      ["b", "a"]
    );
  });
});

describe("buildAlerts", () => {
  const quiet = {
    cancelling: 0,
    deletionRequested: 0,
    failedCalls24h: 0,
    failures24h: 0,
    pastDue: 0,
    unverifiedOver3Days: 0,
  };

  it("shows nothing when everything is quiet", () => {
    assert.deepEqual(buildAlerts(quiet), []);
  });

  it("puts critical alerts first and skips zero counts", () => {
    const alerts = buildAlerts({ ...quiet, cancelling: 2, pastDue: 1 });
    assert.deepEqual(
      alerts.map((a) => a.id),
      ["past_due", "cancelling"]
    );
  });
});

describe("cohortCell", () => {
  const now = new Date("2026-12-26T00:00:00Z");
  const week = new Date("2026-11-30T00:00:00Z");

  it("is empty until the window has finished", () => {
    assert.equal(
      cohortCell(1, 2, new Date("2026-12-21T00:00:00Z"), 1, now),
      null
    );
  });

  it("gives a percentage once the window is done", () => {
    assert.equal(cohortCell(1, 2, week, 1, now), 50);
  });
});
