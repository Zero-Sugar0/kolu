import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseChannelLinkCommand } from "./link-code";
import { imessageOpenUrl, openLinkFor, telegramOpenUrl } from "./open-links";

const CODE = "0123456789AB";

describe("open links", () => {
  it("opens the Telegram bot with the code as its start parameter", () => {
    assert.equal(
      telegramOpenUrl("@KoluBot", CODE),
      `https://t.me/KoluBot?start=${CODE}`
    );
  });

  it("uses & for iPhones and ? for other phones", () => {
    assert.equal(
      imessageOpenUrl("+15551234567", CODE, true),
      "sms:+15551234567&body=link%200123456789AB"
    );
    assert.equal(
      imessageOpenUrl("+15551234567", CODE, false),
      "sms:+15551234567?body=link%200123456789AB"
    );
  });

  it("returns null until the channel is configured", () => {
    assert.equal(
      openLinkFor({
        code: CODE,
        imessageNumber: null,
        ios: true,
        provider: "imessage",
        telegramBot: null,
      }),
      null
    );
  });

  it("produces text the bot reads as a link command", () => {
    const sms = imessageOpenUrl("+15551234567", CODE, true);
    const body = decodeURIComponent(sms.split("body=")[1] ?? "");
    assert.equal(parseChannelLinkCommand(body), CODE);
    assert.equal(parseChannelLinkCommand(`/start ${CODE}`), CODE);
    assert.equal(parseChannelLinkCommand("/start"), null);
  });
});
