import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  channelPostBody,
  markdownForChannel,
  singleAsteriskEmphasis,
} from "@/lib/channels/text-emphasis";

describe("singleAsteriskEmphasis", () => {
  it("turns double-asterisk bold into single-asterisk emphasis", () => {
    assert.equal(
      singleAsteriskEmphasis("**GMAIL_NEW_GMAIL_MESSAGE**\n\nA note."),
      "*GMAIL_NEW_GMAIL_MESSAGE*\n\nA note."
    );
  });

  it("leaves single-asterisk italic and plain text alone", () => {
    assert.equal(
      singleAsteriskEmphasis("*Hello* and plain"),
      "*Hello* and plain"
    );
  });

  it("handles several spans on one line", () => {
    assert.equal(
      singleAsteriskEmphasis("**Total** due **Friday**"),
      "*Total* due *Friday*"
    );
  });
});

describe("markdownForChannel and channelPostBody", () => {
  it("keeps markdown as written for Telegram, so bold and links render", () => {
    assert.equal(
      markdownForChannel("telegram", "**ShopUp** [site](https://x.com)"),
      "**ShopUp** [site](https://x.com)"
    );
  });

  it("keeps the single-asterisk rewrite for iMessage only", () => {
    assert.equal(markdownForChannel("imessage", "**bold**"), "*bold*");
  });

  it("posts Telegram text as markdown, and other channels as before", () => {
    assert.deepEqual(channelPostBody("telegram", "**hi**"), {
      markdown: "**hi**",
    });
    assert.equal(channelPostBody("slack", "**hi**"), "**hi**");
  });
});
