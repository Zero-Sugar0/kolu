import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { usageWindowStart } from "./window";

const monthStart = new Date("2026-12-01T00:00:00Z");
const subscribedOn = new Date("2026-12-17T09:30:00Z");

describe("usageWindowStart", () => {
  it("starts at the month when there is no active plan", () => {
    const start = usageWindowStart({
      monthStart,
      periodStartsAt: subscribedOn,
      plan: null,
    });
    assert.equal(start.getTime(), monthStart.getTime());
  });

  it("starts at the subscription when it began this month", () => {
    const start = usageWindowStart({
      monthStart,
      periodStartsAt: subscribedOn,
      plan: "starter",
    });
    assert.equal(start.getTime(), subscribedOn.getTime());
  });

  it("starts at the month when the period began in an earlier month", () => {
    const start = usageWindowStart({
      monthStart,
      periodStartsAt: new Date("2026-11-17T00:00:00Z"),
      plan: "starter",
    });
    assert.equal(start.getTime(), monthStart.getTime());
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
