import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { describeVoiceError, TwilioError } from "@/lib/voice/twilio";

describe("describeVoiceError", () => {
  it("reports the Twilio status without any credentials", () => {
    const text = describeVoiceError(
      new TwilioError(401, "Twilio responded 401")
    );
    assert.equal(text, "TwilioError status=401");
  });

  it("keeps the error name and a short message for other failures", () => {
    const text = describeVoiceError(
      new Error("TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN must be set")
    );
    assert.equal(
      text,
      "Error: TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN must be set"
    );
  });

  it("handles non-error values", () => {
    assert.equal(describeVoiceError("boom"), "UnknownError");
  });
});
