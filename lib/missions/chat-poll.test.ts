import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CHAT_COUNT_POLL_MS,
  chatCountPollMs,
  chatHasMissionUpdate,
} from "@/lib/missions/chat-poll";

describe("chat mission polling", () => {
  it("detects a mission update already in the chat", () => {
    assert.equal(
      chatHasMissionUpdate([
        { parts: [{ type: "text" }, { type: "mission-update" }] },
      ]),
      true
    );
    assert.equal(chatHasMissionUpdate([{ parts: [{ type: "text" }] }]), false);
  });

  it("polls the saved message count often enough for live mission notices", () => {
    assert.equal(chatCountPollMs([]), CHAT_COUNT_POLL_MS);
    assert.ok(CHAT_COUNT_POLL_MS <= 15_000);
  });
});
