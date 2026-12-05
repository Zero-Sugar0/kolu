import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { feedbackForReaction } from "@/lib/channels/feedback";

describe("feedbackForReaction", () => {
  it("reads thumbs up and thumbs down in every platform's form", () => {
    assert.equal(feedbackForReaction("👍"), "up");
    assert.equal(feedbackForReaction("+1"), "up");
    assert.equal(feedbackForReaction("thumbs_up"), "up");
    assert.equal(feedbackForReaction("👎"), "down");
    assert.equal(feedbackForReaction("-1"), "down");
  });

  it("ignores every other reaction", () => {
    assert.equal(feedbackForReaction("❤️"), null);
    assert.equal(feedbackForReaction("😂"), null);
    assert.equal(feedbackForReaction(""), null);
  });
});
