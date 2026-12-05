import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_SKEW_MS,
  signBridgeRequest,
  verifyBridgeRequest,
} from "./bridge-auth";

const secret = "shared-secret";
const body = '{"callId":"abc"}';
const timestamp = "1700000000000";
const now = Number(timestamp);

describe("verifyBridgeRequest", () => {
  it("accepts a request signed with the shared secret", () => {
    const signature = signBridgeRequest(secret, body, timestamp);
    assert.equal(
      verifyBridgeRequest({ body, now, secret, signature, timestamp }),
      true
    );
  });

  it("matches the signature the voice bridge computes", () => {
    // The bridge signs "<timestamp>.<body>" with HMAC-SHA256. This vector was
    // computed independently, so both sides must agree on it.
    assert.equal(
      signBridgeRequest(secret, body, timestamp),
      "48d8b9a46663bdfaab87da414e80ef4f15e3b66bff592d1b7cf40c7cdd5f48b5"
    );
  });

  it("rejects a changed body, a wrong secret or a missing header", () => {
    const signature = signBridgeRequest(secret, body, timestamp);
    assert.equal(
      verifyBridgeRequest({
        body: '{"callId":"x"}',
        now,
        secret,
        signature,
        timestamp,
      }),
      false
    );
    assert.equal(
      verifyBridgeRequest({ body, now, secret: "other", signature, timestamp }),
      false
    );
    assert.equal(
      verifyBridgeRequest({ body, now, secret, signature: null, timestamp }),
      false
    );
    assert.equal(
      verifyBridgeRequest({ body, now, secret, signature, timestamp: null }),
      false
    );
  });

  it("rejects a request older than the allowed skew", () => {
    const signature = signBridgeRequest(secret, body, timestamp);
    assert.equal(
      verifyBridgeRequest({
        body,
        now: now + MAX_SKEW_MS + 1,
        secret,
        signature,
        timestamp,
      }),
      false
    );
  });

  it("rejects a signature of the wrong length without throwing", () => {
    assert.equal(
      verifyBridgeRequest({ body, now, secret, signature: "abc", timestamp }),
      false
    );
  });
});
