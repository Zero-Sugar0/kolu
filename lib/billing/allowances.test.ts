import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CALL_MINUTES,
  CALL_OVERAGE_USD,
  MEETING_HOURS,
  splitCallMinutes,
} from "./allowances";

describe("plan allowances", () => {
  it("credits 50, 150, and 350 call minutes", () => {
    assert.equal(CALL_MINUTES.starter, 50);
    assert.equal(CALL_MINUTES.growth, 150);
    assert.equal(CALL_MINUTES.business, 350);
    assert.equal(CALL_OVERAGE_USD, 0.1);
  });

  it("keeps meeting time to a small slice at $1.11 an hour", () => {
    assert.equal(MEETING_HOURS.starter, 2);
    assert.equal(MEETING_HOURS.growth, 6);
    assert.equal(MEETING_HOURS.business, 12);
    assert.ok(MEETING_HOURS.business * 1.11 < 15);
  });

  it("charges only the minutes past the included amount", () => {
    assert.deepEqual(splitCallMinutes(40, 8, 50), { included: 8, overage: 0 });
    assert.deepEqual(splitCallMinutes(48, 5, 50), { included: 2, overage: 3 });
    assert.deepEqual(splitCallMinutes(50, 4, 50), { included: 0, overage: 4 });
  });
});
