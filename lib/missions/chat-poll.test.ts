import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CHAT_COUNT_POLL_MS, chatCountPollMs } from "@/lib/missions/chat-poll";

describe("chat mission polling", () => {
  it("checks the saved message count every 3 minutes", () => {
    assert.equal(CHAT_COUNT_POLL_MS, 180_000);
    assert.equal(chatCountPollMs(), 180_000);
  });
});
