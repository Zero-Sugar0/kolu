import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";
import { handleHoldCallback, holdTwiml } from "./hold";

const url = "https://app.example.com/api/voice/hold";
const token = "subaccount-token";
const params = {
  AccountSid: "ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
  CallSid: "CAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
};

function sign(values: Record<string, string>, secret: string): string {
  const data = Object.keys(values)
    .sort()
    .reduce((acc, key) => acc + key + (values[key] ?? ""), url);
  return createHmac("sha1", secret)
    .update(Buffer.from(data, "utf-8"))
    .digest("base64");
}

describe("handleHoldCallback", () => {
  it("returns hold TwiML when the Twilio signature matches", async () => {
    const result = await handleHoldCallback(
      {
        params,
        signature: sign(params, token),
        url,
      },
      { getAuthToken: () => Promise.resolve(token) }
    );
    assert.equal(result.ok, true);
    assert.match(result.twiml ?? "", /<Play loop="0">/);
    assert.match(result.twiml ?? "", /hold-music\.wav/);
  });

  it("rejects a missing or wrong signature", async () => {
    const missing = await handleHoldCallback(
      { params, signature: "", url },
      { getAuthToken: () => Promise.resolve(token) }
    );
    const wrong = await handleHoldCallback(
      { params, signature: sign(params, "other-token"), url },
      { getAuthToken: () => Promise.resolve(token) }
    );
    assert.equal(missing.ok, false);
    assert.equal(wrong.ok, false);
  });

  it("rejects a request with no AccountSid", async () => {
    const result = await handleHoldCallback(
      {
        params: { CallSid: params.CallSid },
        signature: sign({ CallSid: params.CallSid }, token),
        url,
      },
      { getAuthToken: () => Promise.resolve(token) }
    );
    assert.equal(result.ok, false);
  });
});

describe("holdTwiml", () => {
  it("pauses when the music URL is not https", () => {
    assert.match(holdTwiml("http://localhost:3000/hold-music.wav"), /<Pause /);
  });
});
