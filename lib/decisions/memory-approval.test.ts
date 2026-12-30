import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { decideChatToolApproval } from "@/lib/decisions/chat-approval";

describe("memory deletion approval", () => {
  it("asks the owner before forgetMemory even when decisions are off", async () => {
    const previous = process.env.DECISIONS_ENABLED;
    process.env.DECISIONS_ENABLED = "0";
    try {
      assert.equal(
        await decideChatToolApproval({
          payload: { key: "hours" },
          toolName: "forgetMemory",
          userId: "user-1",
        }),
        "user-approval"
      );
      assert.equal(
        await decideChatToolApproval({
          payload: { name: "notes" },
          toolName: "deleteMemoryFile",
          userId: "user-1",
        }),
        "user-approval"
      );
    } finally {
      if (previous === undefined) {
        delete process.env.DECISIONS_ENABLED;
      } else {
        process.env.DECISIONS_ENABLED = previous;
      }
    }
  });
});
