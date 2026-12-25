import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_LIVE_LIMIT,
  hasCapacity,
  isMissedInbound,
  liveLimit,
  oldestFirst,
  queueEnabled,
} from "./queue-rules";

describe("queueEnabled", () => {
  it("is off unless the flag is exactly 1", () => {
    assert.equal(queueEnabled(undefined), false);
    assert.equal(queueEnabled("0"), false);
    assert.equal(queueEnabled("true"), false);
    assert.equal(queueEnabled("1"), true);
  });
});

describe("liveLimit", () => {
  it("uses the default for missing or bad values", () => {
    assert.equal(liveLimit(undefined), DEFAULT_LIVE_LIMIT);
    assert.equal(liveLimit("0"), DEFAULT_LIVE_LIMIT);
    assert.equal(liveLimit("abc"), DEFAULT_LIVE_LIMIT);
    assert.equal(liveLimit("2.5"), DEFAULT_LIVE_LIMIT);
  });
  it("reads a positive whole number", () => {
    assert.equal(liveLimit("60"), 60);
  });
});

describe("hasCapacity", () => {
  it("has room only below the limit", () => {
    assert.equal(hasCapacity(39, 40), true);
    assert.equal(hasCapacity(40, 40), false);
    assert.equal(hasCapacity(41, 40), false);
  });
});

describe("oldestFirst", () => {
  it("orders waiting callers by when they called", () => {
    const rows = [
      { id: "b", startedAt: new Date("2026-12-25T10:02:00Z") },
      { id: "a", startedAt: new Date("2026-12-25T10:01:00Z") },
    ];
    assert.deepEqual(
      oldestFirst(rows).map((row) => row.id),
      ["a", "b"]
    );
  });
});

describe("isMissedInbound", () => {
  it("counts a caller who hung up while waiting as missed", () => {
    assert.equal(
      isMissedInbound({
        claimed: false,
        direction: "inbound",
        status: "completed",
      }),
      true
    );
  });
  it("counts no answer, busy and failed lines as missed", () => {
    for (const status of ["no_answer", "busy", "failed"]) {
      assert.equal(
        isMissedInbound({ claimed: false, direction: "inbound", status }),
        true
      );
    }
  });
  it("does not count a call that connected", () => {
    assert.equal(
      isMissedInbound({
        claimed: true,
        direction: "inbound",
        status: "completed",
      }),
      false
    );
  });
  it("does not count outbound calls", () => {
    assert.equal(
      isMissedInbound({
        claimed: false,
        direction: "outbound",
        status: "no_answer",
      }),
      false
    );
  });
});
