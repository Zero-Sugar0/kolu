import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { signBridgeRequest } from "@/lib/voice/bridge-auth";
import { closeBridgeReplayClient } from "@/lib/voice/bridge-replay";
import { readBridgeBody } from "@/lib/voice/bridge-request";

const SECRET = "test-bridge-secret-that-is-long-enough";

function signedRequest(body: string, timestamp: string) {
  return new Request("https://example.test/api/voice/bridge/tool", {
    body,
    headers: {
      "content-type": "application/json",
      "x-voice-signature": signBridgeRequest(SECRET, body, timestamp),
      "x-voice-timestamp": timestamp,
    },
    method: "POST",
  });
}

function statusOf(result: Awaited<ReturnType<typeof readBridgeBody>>) {
  return "error" in result ? result.error.status : 200;
}

describe("readBridgeBody", () => {
  it("accepts a signed request once and refuses an exact replay", async () => {
    process.env.VOICE_BRIDGE_SECRET = SECRET;
    const timestamp = String(Date.now());
    const body = JSON.stringify({ callId: "call-replay-1", name: "noop" });

    assert.equal(
      statusOf(await readBridgeBody(signedRequest(body, timestamp))),
      200
    );
    assert.equal(
      statusOf(await readBridgeBody(signedRequest(body, timestamp))),
      403,
      "the same signed request must not work twice"
    );
  });

  it("accepts a different signed request", async () => {
    process.env.VOICE_BRIDGE_SECRET = SECRET;
    const timestamp = String(Date.now());
    const body = JSON.stringify({ callId: "call-replay-2", name: "noop" });
    assert.equal(
      statusOf(await readBridgeBody(signedRequest(body, timestamp))),
      200
    );

    const next = JSON.stringify({ callId: "call-replay-2", name: "other" });
    assert.equal(
      statusOf(await readBridgeBody(signedRequest(next, timestamp))),
      200
    );
  });

  it("refuses a bad signature", async () => {
    process.env.VOICE_BRIDGE_SECRET = SECRET;
    const forged = new Request("https://example.test/api/voice/bridge/tool", {
      body: JSON.stringify({ callId: "call-forged", name: "noop" }),
      headers: {
        "x-voice-signature": "00".repeat(32),
        "x-voice-timestamp": String(Date.now()),
      },
      method: "POST",
    });
    assert.equal(statusOf(await readBridgeBody(forged)), 403);
  });

  after(async () => {
    await closeBridgeReplayClient();
  });
});
