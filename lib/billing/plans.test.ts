import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { trialDaysLeft } from "./plans";

const DAY = 24 * 60 * 60 * 1000;

describe("trialDaysLeft", () => {
  const created = new Date("2026-12-01T00:00:00Z");
  it("counts down from the trial length", () => {
    assert.equal(trialDaysLeft(created, new Date(created.getTime())), 7);
    assert.equal(
      trialDaysLeft(created, new Date(created.getTime() + 3 * DAY)),
      4
    );
  });
  it("never goes below zero", () => {
    assert.equal(
      trialDaysLeft(created, new Date(created.getTime() + 30 * DAY)),
      0
    );
  });
});
