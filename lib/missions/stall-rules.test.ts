import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isStalled,
  shouldNotifyStall,
  stallThresholdMinutes,
} from "@/lib/missions/stall-rules";

const now = new Date("2026-12-06T12:00:00Z");
const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000);

describe("stallThresholdMinutes", () => {
  it("allows four cycles, and never less than an hour", () => {
    assert.equal(stallThresholdMinutes(2), 60);
    assert.equal(stallThresholdMinutes(30), 120);
  });
});

describe("isStalled", () => {
  const base = { cycleEveryMinutes: 15, now, status: "active", waitKey: null };

  it("is stalled when an active mission has been quiet longer than its threshold", () => {
    assert.equal(isStalled({ ...base, lastProgressAt: minutesAgo(90) }), true);
  });

  it("is not stalled while it is recent", () => {
    assert.equal(isStalled({ ...base, lastProgressAt: minutesAgo(20) }), false);
  });

  it("is not stalled when it is paused, finished, or waiting for an outside event", () => {
    assert.equal(
      isStalled({ ...base, lastProgressAt: minutesAgo(600), status: "paused" }),
      false
    );
    assert.equal(
      isStalled({
        ...base,
        lastProgressAt: minutesAgo(600),
        status: "completed",
      }),
      false
    );
    assert.equal(
      isStalled({
        ...base,
        lastProgressAt: minutesAgo(600),
        waitKey: "order-1",
      }),
      false
    );
  });
});

describe("shouldNotifyStall", () => {
  it("notifies the first time, and then at most once a day", () => {
    assert.equal(shouldNotifyStall({ notifiedAt: null, now }), true);
    assert.equal(shouldNotifyStall({ notifiedAt: minutesAgo(60), now }), false);
    assert.equal(
      shouldNotifyStall({ notifiedAt: minutesAgo(25 * 60), now }),
      true
    );
  });
});
