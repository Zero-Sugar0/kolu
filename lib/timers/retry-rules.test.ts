import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_TIMER_ATTEMPTS,
  timerRetryDecision,
} from "@/lib/timers/retry-rules";

describe("timerRetryDecision", () => {
  it("retries until the attempt limit", () => {
    assert.deepEqual(timerRetryDecision(1), {
      deadLetter: false,
      retry: true,
    });
  });

  it("dead-letters after the bounded retries", () => {
    assert.deepEqual(timerRetryDecision(MAX_TIMER_ATTEMPTS), {
      deadLetter: true,
      retry: false,
    });
  });
});
