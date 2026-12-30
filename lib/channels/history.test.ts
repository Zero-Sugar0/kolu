import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  channelHistoryMessages,
  historyHasToolResult,
} from "@/lib/channels/history";
import type { DBMessage } from "@/lib/db/schema";

describe("channel history", () => {
  it("keeps tool results in structured form", async () => {
    const rows = [
      {
        attachments: [],
        chatId: "chat-1",
        createdAt: new Date("2026-12-30T00:00:00Z"),
        id: "m1",
        parts: [{ text: "List today's tasks", type: "text" }],
        role: "user",
      },
      {
        attachments: [],
        chatId: "chat-1",
        createdAt: new Date("2026-12-30T00:01:00Z"),
        id: "m2",
        parts: [
          {
            input: {},
            output: { tasks: [{ title: "Send the quote" }] },
            state: "output-available",
            toolCallId: "call-1",
            toolName: "listTasks",
            type: "tool-listTasks",
          },
          { text: "You have one open task.", type: "text" },
        ],
        role: "assistant",
      },
    ] as unknown as DBMessage[];

    const messages = await channelHistoryMessages(rows);
    assert.equal(historyHasToolResult(messages), true);
    assert.ok(
      messages.some((message) => message.role === "tool"),
      "tool results stay as tool messages"
    );
  });
});
