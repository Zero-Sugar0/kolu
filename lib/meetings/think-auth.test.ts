import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  meetingThinkToken,
  verifyMeetingThinkToken,
} from "@/lib/meetings/think-auth";

const KEY = "test-secret";

describe("verifyMeetingThinkToken", () => {
  it("accepts the token for its own meeting", () => {
    const token = meetingThinkToken("meeting-1", KEY);
    assert.equal(
      verifyMeetingThinkToken("meeting-1", `Bearer ${token}`, KEY),
      true
    );
  });

  it("rejects a token for another meeting", () => {
    const token = meetingThinkToken("meeting-1", KEY);
    assert.equal(
      verifyMeetingThinkToken("meeting-2", `Bearer ${token}`, KEY),
      false
    );
  });

  it("rejects a missing or malformed header", () => {
    const token = meetingThinkToken("meeting-1", KEY);
    assert.equal(verifyMeetingThinkToken("meeting-1", null, KEY), false);
    assert.equal(verifyMeetingThinkToken("meeting-1", token, KEY), false);
    assert.equal(
      verifyMeetingThinkToken("meeting-1", `Basic ${token}`, KEY),
      false
    );
  });

  it("rejects a token signed with another key", () => {
    const token = meetingThinkToken("meeting-1", "other-secret");
    assert.equal(
      verifyMeetingThinkToken("meeting-1", `Bearer ${token}`, KEY),
      false
    );
  });
});
