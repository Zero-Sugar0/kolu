import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canRetryTriggerEvent,
  EVENT_STALE_CLAIM_MS,
  eventIsSweepable,
} from "@/lib/agent-events/sweep-rules";

const now = new Date("2026-12-31T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);

describe("eventIsSweepable", () => {
  it("does not requeue a processing event that is only 30 minutes old", () => {
    assert.equal(
      eventIsSweepable(
        {
          attempts: 1,
          status: "processing",
          updatedAt: ago(30 * 60_000),
        },
        now
      ),
      false
    );
  });

  it("requeues a processing event after the two-hour claim window", () => {
    assert.equal(
      eventIsSweepable(
        {
          attempts: 1,
          status: "processing",
          updatedAt: ago(EVENT_STALE_CLAIM_MS),
        },
        now
      ),
      true
    );
  });

  it("still requeues a queued event after ten minutes", () => {
    assert.equal(
      eventIsSweepable(
        { attempts: 0, status: "queued", updatedAt: ago(10 * 60_000) },
        now
      ),
      true
    );
  });
});

describe("canRetryTriggerEvent", () => {
  it("refuses to retry a live processing event", () => {
    assert.equal(
      canRetryTriggerEvent(
        { status: "processing", updatedAt: ago(5 * 60_000) },
        now
      ),
      false
    );
  });

  it("allows retry of a failed event and a stale processing event", () => {
    assert.equal(
      canRetryTriggerEvent({ status: "failed", updatedAt: now }, now),
      true
    );
    assert.equal(
      canRetryTriggerEvent(
        {
          status: "processing",
          updatedAt: ago(EVENT_STALE_CLAIM_MS),
        },
        now
      ),
      true
    );
  });
});
