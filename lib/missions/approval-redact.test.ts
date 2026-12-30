import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { redactApprovalText } from "@/lib/missions/approval-feedback";

describe("redactApprovalText", () => {
  it("removes recipient emails and long numbers from a decision summary", () => {
    const text = redactApprovalText(
      "COMPOSIO_MULTI_EXECUTE_TOOL GMAIL_REPLY_TO_THREAD to buyer@example.com card 4111111111111111"
    );
    assert.match(text, /\[email\]/);
    assert.match(text, /\[number\]/);
    assert.doesNotMatch(text, /buyer@example.com/);
    assert.doesNotMatch(text, /4111111111111111/);
  });
});
