import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { describeVoiceError, TwilioError } from "@/lib/voice/twilio";

describe("describeVoiceError", () => {
  it("reports the Twilio status without any credentials", () => {
    const text = describeVoiceError(
      new TwilioError(400, "Invalid AreaCode", 21_211)
    );
    assert.equal(
      text,
      "TwilioError status=400 code=21211 message=Invalid AreaCode"
    );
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
