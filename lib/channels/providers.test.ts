import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CHANNEL_PROVIDERS,
  photonConfigured,
  providerForThreadId,
  whatsappConfigured,
} from "@/lib/channels/providers";

describe("providerForThreadId", () => {
  it("maps each adapter's thread IDs to its provider", () => {
    assert.equal(providerForThreadId("slack:D0ABC:"), "slack");
    assert.equal(providerForThreadId("telegram:12345"), "telegram");
    assert.equal(
      providerForThreadId("photon:sp_1:pho_usr_agent:direct"),
      "imessage"
    );
    assert.equal(
      providerForThreadId("whatsapp:1234567890:15551234567"),
      "whatsapp"
    );
  });

  it("returns null for unknown adapters", () => {
    assert.equal(providerForThreadId("discord:1:2"), null);
    assert.equal(providerForThreadId(""), null);
  });
});

describe("photonConfigured", () => {
  it("needs both the project ID and the API key", () => {
    assert.equal(
      photonConfigured({ PHOTON_API_KEY: "k", PHOTON_PROJECT_ID: "p" }),
      true
    );
    assert.equal(photonConfigured({ PHOTON_PROJECT_ID: "p" }), false);
    assert.equal(photonConfigured({ PHOTON_API_KEY: "k" }), false);
    assert.equal(photonConfigured({}), false);
  });
});

describe("CHANNEL_PROVIDERS", () => {
  it("lists the three linkable channels", () => {
    assert.deepEqual(
      [...CHANNEL_PROVIDERS],
      ["slack", "telegram", "imessage", "whatsapp"]
    );
  });
});

describe("whatsappConfigured", () => {
  const full = {
    WHATSAPP_ACCESS_TOKEN: "t",
    WHATSAPP_APP_SECRET: "s",
    WHATSAPP_PHONE_NUMBER_ID: "1",
    WHATSAPP_VERIFY_TOKEN: "v",
  };
  it("needs all four Meta credentials", () => {
    assert.equal(whatsappConfigured(full), true);
    const { WHATSAPP_VERIFY_TOKEN: _omitted, ...partial } = full;
    assert.equal(whatsappConfigured(partial), false);
    assert.equal(whatsappConfigured({}), false);
  });
});
