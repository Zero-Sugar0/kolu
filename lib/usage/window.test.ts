import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { usageWindow, usageWindowStart } from "./window";

const monthStart = new Date("2026-12-01T00:00:00Z");
const subscribedOn = new Date("2026-12-17T09:30:00Z");
const renewsOn = new Date("2027-01-17T09:30:00Z");

describe("usageWindowStart", () => {
  it("starts at the month when there is no active plan", () => {
    const start = usageWindowStart({
      monthStart,
      periodStartsAt: subscribedOn,
      plan: null,
    });
    assert.equal(start.getTime(), monthStart.getTime());
  });

  it("starts at the subscription period even when that period began last month", () => {
    const start = usageWindowStart({
      monthStart: new Date("2027-01-01T00:00:00Z"),
      periodStartsAt: subscribedOn,
      plan: "starter",
    });
    assert.equal(start.getTime(), subscribedOn.getTime());
  });

  it("starts at the month when the period start is unknown", () => {
    const start = usageWindowStart({
      monthStart,
      periodStartsAt: null,
      plan: "starter",
    });
    assert.equal(start.getTime(), monthStart.getTime());
  });
});

describe("usageWindow", () => {
  it("keeps a mid-month subscriber on the Polar period across the UTC month boundary", () => {
    const window = usageWindow({
      now: new Date("2027-01-05T12:00:00Z"),
      periodEndsAt: renewsOn,
      periodStartsAt: subscribedOn,
      plan: "growth",
    });
    assert.equal(window.start.getTime(), subscribedOn.getTime());
    assert.equal(window.resetsAt.getTime(), renewsOn.getTime());
  });

  it("falls back to the UTC month when there is no subscription", () => {
    const window = usageWindow({
      now: new Date("2026-12-20T00:00:00Z"),
      periodEndsAt: null,
      periodStartsAt: null,
      plan: null,
    });
    assert.equal(window.start.toISOString(), "2026-12-01T00:00:00.000Z");
    assert.equal(window.resetsAt.toISOString(), "2027-01-01T00:00:00.000Z");
  });
});
