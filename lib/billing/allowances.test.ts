import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CALL_MINUTES,
  CALL_OVERAGE_USD,
  MEETING_HOURS,
  splitCallMinutes,
  splitIncluded,
} from "./allowances";

describe("plan allowances", () => {
  it("credits 400, 1000, and 2000 call minutes", () => {
    assert.equal(CALL_MINUTES.starter, 400);
    assert.equal(CALL_MINUTES.growth, 1000);
    assert.equal(CALL_MINUTES.business, 2000);
    assert.equal(CALL_OVERAGE_USD, 0.14);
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

describe("splitIncluded", () => {
  it("keeps usage inside the allowance", () => {
    assert.deepEqual(splitIncluded(1, 2, 6), { included: 2, overage: 0 });
  });

  it("sends only the part past the allowance as overage", () => {
    assert.deepEqual(splitIncluded(5, 3, 6), { included: 1, overage: 2 });
  });

  it("treats everything as overage once the allowance is used up", () => {
    assert.deepEqual(splitIncluded(6, 1.5, 6), { included: 0, overage: 1.5 });
  });
});
