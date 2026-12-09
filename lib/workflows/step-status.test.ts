import assert from "node:assert/strict";
import { test } from "node:test";
import { deterministicUuid } from "@/lib/workflows/ids";
import { isFatalHttpStatus } from "@/lib/workflows/step-status";

test("client errors are fatal except timeouts and rate limits", () => {
  assert.equal(isFatalHttpStatus(400), true);
  assert.equal(isFatalHttpStatus(401), true);
  assert.equal(isFatalHttpStatus(404), true);
  assert.equal(isFatalHttpStatus(408), false);
  assert.equal(isFatalHttpStatus(429), false);
});

test("server errors and unknown errors are retryable", () => {
  assert.equal(isFatalHttpStatus(500), false);
  assert.equal(isFatalHttpStatus(503), false);
  assert.equal(isFatalHttpStatus(undefined), false);
});

test("deterministicUuid is stable for one key and differs across keys", () => {
  const a = deterministicUuid("event-message:evt_1");
  assert.equal(a, deterministicUuid("event-message:evt_1"));
  assert.notEqual(a, deterministicUuid("event-message:evt_2"));
  assert.match(
    a,
    /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
  );
});
