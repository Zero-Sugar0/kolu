import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isStalled,
  progressBaseline,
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

describe("scheduled missions", () => {
  const base = { cycleEveryMinutes: 15, now, status: "active", waitKey: null };

  it("is not stalled before its start time, however long ago it was created", () => {
    const startAt = new Date(now.getTime() + 24 * 3_600_000);
    assert.equal(
      isStalled({
        ...base,
        lastProgressAt: minutesAgo(3 * 24 * 60),
        startAt,
      }),
      false
    );
  });

  it("is measured from its start time once that has passed, not from creation", () => {
    const createdAt = minutesAgo(10 * 24 * 60);
    const startAt = minutesAgo(30);
    const lastProgressAt = progressBaseline({
      createdAt,
      lastEventAt: null,
      startAt,
    });
    assert.equal(lastProgressAt.getTime(), startAt.getTime());
    assert.equal(
      isStalled({ ...base, lastProgressAt, startAt }),
      false,
      "started 30 minutes ago is not yet an hour idle"
    );
  });
});

describe("progressBaseline", () => {
  const createdAt = minutesAgo(600);
  it("prefers the last recorded event", () => {
    const lastEventAt = minutesAgo(5);
    assert.equal(
      progressBaseline({ createdAt, lastEventAt, startAt: null }).getTime(),
      lastEventAt.getTime()
    );
  });
  it("falls back to creation when there is no start time or it is earlier", () => {
    assert.equal(
      progressBaseline({
        createdAt,
        lastEventAt: null,
        startAt: null,
      }).getTime(),
      createdAt.getTime()
    );
    assert.equal(
      progressBaseline({
        createdAt,
        lastEventAt: null,
        startAt: minutesAgo(900),
      }).getTime(),
      createdAt.getTime()
    );
  });
});
