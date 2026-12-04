import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clampDelay,
  DEFAULT_DELAY_SECONDS,
  decidePoll,
  MAX_DELAY_SECONDS,
  MIN_DELAY_SECONDS,
} from "./poll";

const base = { attempt: 1, elapsedSeconds: 10, maxWaitSeconds: 600 };

describe("decidePoll", () => {
  it("waits for a pending task at the gateway's interval", () => {
    const decision = decidePoll({ retry_after: 30, state: "pending" }, base);
    assert.deepEqual(decision, { delaySeconds: 30, kind: "wait" });
  });

  it("finishes a succeeded task with its result and link", () => {
    const decision = decidePoll(
      {
        result_url: "https://files.example/v.mp4",
        state: "succeeded",
        ttl_note: "Expires in 1 hour.",
      },
      base
    );
    assert.equal(decision.kind, "done");
    if (decision.kind === "done") {
      assert.equal(decision.outcome, "succeeded");
      assert.match(decision.message, /https:\/\/files\.example\/v\.mp4/);
      assert.match(decision.message, /Expires in 1 hour/);
    }
  });

  it("reports a failed task and whether the provider billed it", () => {
    const decision = decidePoll({ billed: true, state: "failed" }, base);
    assert.equal(decision.kind, "done");
    if (decision.kind === "done") {
      assert.equal(decision.outcome, "failed");
      assert.match(decision.message, /billed/);
    }
  });

  it("retries a retryable check error but gives up on a permanent one", () => {
    assert.equal(
      decidePoll(
        { error: { retryable: true }, retry_after: 20, state: "error" },
        base
      ).kind,
      "wait"
    );
    const permanent = decidePoll(
      { error: { message: "not found", retryable: false }, state: "error" },
      base
    );
    assert.equal(permanent.kind === "done" && permanent.outcome, "error");
  });

  it("expires a task that runs past its maximum wait", () => {
    const decision = decidePoll(
      { retry_after: 30, state: "pending" },
      { ...base, elapsedSeconds: 700 }
    );
    assert.equal(decision.kind === "done" && decision.outcome, "expired");
  });

  it("uses the gateway's own max_wait when it is set", () => {
    const decision = decidePoll(
      { max_wait: 60, retry_after: 30, state: "pending" },
      { ...base, elapsedSeconds: 90, maxWaitSeconds: 3600 }
    );
    assert.equal(decision.kind === "done" && decision.outcome, "expired");
  });
});

describe("clampDelay", () => {
  it("keeps delays inside the allowed range and defaults a missing one", () => {
    assert.equal(clampDelay(undefined), DEFAULT_DELAY_SECONDS);
    assert.equal(clampDelay(1), MIN_DELAY_SECONDS);
    assert.equal(clampDelay(10_000), MAX_DELAY_SECONDS);
    assert.equal(clampDelay(45.4), 45);
  });
});
