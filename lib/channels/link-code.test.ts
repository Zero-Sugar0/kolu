import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CHANNEL_LINK_ATTEMPT_WINDOW_MS,
  CHANNEL_LINK_CODE_TTL_MS,
  CHANNEL_LINK_MAX_ATTEMPTS,
  generateChannelLinkCode,
  hashChannelLinkCode,
  isChannelLinkCodeUsable,
  isChannelLinkRateLimited,
  parseChannelLinkCommand,
  slashCommandText,
} from "@/lib/channels/link-code";

describe("channel link code security", () => {
  it("generates a high-entropy 12-character hexadecimal code", () => {
    assert.match(generateChannelLinkCode(), /^[A-F0-9]{12}$/);
  });

  it("hashes a code and normalizes user-entered whitespace and casing", () => {
    const hash = hashChannelLinkCode("A1B2C3D4E5F6");
    assert.match(hash, /^[a-f0-9]{64}$/);
    assert.equal(hashChannelLinkCode(" a1b2c3d4e5f6 "), hash);
    assert.notEqual(hash, "A1B2C3D4E5F6");
  });

  it("accepts supported Slack and Telegram link commands", () => {
    assert.equal(parseChannelLinkCommand("link A1B2C3D4E5F6"), "A1B2C3D4E5F6");
    assert.equal(
      parseChannelLinkCommand("/link@kolu_bot a1b2c3d4e5f6"),
      "A1B2C3D4E5F6"
    );
  });

  it("rejects malformed and trailing-content link commands", () => {
    assert.equal(parseChannelLinkCommand("link A1B2C3D4E5"), null);
    assert.equal(parseChannelLinkCommand("link A1B2C3D4E5F6 extra"), null);
    assert.equal(parseChannelLinkCommand("please link A1B2C3D4E5F6"), null);
  });

  it("treats consumed codes and codes at or beyond expiry as unusable", () => {
    const now = new Date("2026-12-04T00:00:00.000Z");
    assert.equal(
      isChannelLinkCodeUsable({
        consumedAt: null,
        expiresAt: new Date(now.getTime() + CHANNEL_LINK_CODE_TTL_MS),
        now,
      }),
      true
    );
    assert.equal(
      isChannelLinkCodeUsable({
        consumedAt: null,
        expiresAt: now,
        now,
      }),
      false
    );
    assert.equal(
      isChannelLinkCodeUsable({
        consumedAt: new Date(now.getTime() - 1),
        expiresAt: new Date(now.getTime() + CHANNEL_LINK_CODE_TTL_MS),
        now,
      }),
      false
    );
  });

  it("limits attempts after five tries in the ten-minute window", () => {
    assert.equal(CHANNEL_LINK_ATTEMPT_WINDOW_MS, 10 * 60_000);
    assert.equal(isChannelLinkRateLimited(CHANNEL_LINK_MAX_ATTEMPTS), false);
    assert.equal(isChannelLinkRateLimited(CHANNEL_LINK_MAX_ATTEMPTS + 1), true);
  });
});

describe("slashCommandText", () => {
  it("rebuilds the /link command so the link parser can read it", () => {
    const text = slashCommandText("/link", "A1B2C3D4E5F6");
    assert.equal(text, "/link A1B2C3D4E5F6");
    assert.equal(parseChannelLinkCommand(text), "A1B2C3D4E5F6");
  });

  it("returns just the command when there are no arguments", () => {
    assert.equal(slashCommandText("/start", ""), "/start");
  });
});
