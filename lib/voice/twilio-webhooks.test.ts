import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { numberWebhookForm } from "@/lib/voice/twilio";

describe("numberWebhookForm", () => {
  const form = numberWebhookForm({
    statusCallback: "https://app.example.com/api/voice/status",
    voiceUrl: "https://bridge.example.com/twilio/voice",
  });

  it("sets a status callback, so an unanswered inbound call is reported", () => {
    assert.equal(
      form.get("StatusCallback"),
      "https://app.example.com/api/voice/status"
    );
    assert.equal(form.get("StatusCallbackMethod"), "POST");
  });

  it("keeps the voice URL and its method", () => {
    assert.equal(
      form.get("VoiceUrl"),
      "https://bridge.example.com/twilio/voice"
    );
    assert.equal(form.get("VoiceMethod"), "POST");
  });
});
