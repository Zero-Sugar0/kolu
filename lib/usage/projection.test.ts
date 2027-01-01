import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { projectedUsageLine } from "./projection";

describe("projected usage", () => {
  it("projects call minutes and overage once usage passes half the allowance", () => {
    const text = projectedUsageLine({
      id: "calls",
      included: 1000,
      now: new Date("2026-12-16T00:00:00Z"),
      resetsAt: new Date("2026-12-31T00:00:00Z"),
      start: new Date("2026-12-01T00:00:00Z"),
      unit: "minutes",
      used: 575,
    });
    assert.equal(
      text,
      "On track for ~1,150 of 1,000 minutes, about $21 overage"
    );
  });

  it("stays quiet while usage is under half and the projection fits", () => {
    const text = projectedUsageLine({
      id: "calls",
      included: 1000,
      now: new Date("2026-12-16T00:00:00Z"),
      resetsAt: new Date("2026-12-31T00:00:00Z"),
      start: new Date("2026-12-01T00:00:00Z"),
      unit: "minutes",
      used: 100,
    });
    assert.equal(text, null);
  });
});
