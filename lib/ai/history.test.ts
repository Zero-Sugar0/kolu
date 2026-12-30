import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  droppedHistory,
  historyMessageText,
  trimHistory,
} from "@/lib/ai/history";
import type { ChatMessage } from "@/lib/types";

function message(role: "user" | "assistant", text: string): ChatMessage {
  return {
    id: `${role}-${text.length}-${Math.random()}`,
    parts: [{ text, type: "text" }],
    role,
  } as ChatMessage;
}

describe("trimHistory", () => {
  it("keeps everything that fits", () => {
    const messages = [message("user", "hi"), message("assistant", "hello")];
    assert.equal(trimHistory(messages).length, 2);
  });

  it("drops the oldest messages first and keeps the newest", () => {
    const messages = [
      message("user", "a".repeat(100)),
      message("assistant", "b".repeat(100)),
      message("user", "c".repeat(100)),
    ];
    const kept = trimHistory(messages, 250);
    assert.equal(kept.length, 1);
    assert.match(JSON.stringify(kept[0]), /c{100}/);
  });

  it("always keeps the newest message, even when it alone is over budget", () => {
    const kept = trimHistory([message("user", "x".repeat(5000))], 100);
    assert.equal(kept.length, 1);
  });

  it("starts the history on a user turn", () => {
    const messages = [
      message("user", "a".repeat(100)),
      message("assistant", "b".repeat(100)),
      message("assistant", "c".repeat(100)),
      message("user", "d".repeat(10)),
    ];
    const kept = trimHistory(messages, 150);
    assert.equal(kept[0].role, "user");
    assert.equal(kept.length, 1);
  });

  it("keeps tool names and results in compacted history text", () => {
    const text = historyMessageText({
      id: "a1",
      parts: [
        {
          output: { invoiceId: "19", status: "unpaid" },
          state: "output-available",
          toolCallId: "call-1",
          toolName: "listTasks",
          type: "tool-listTasks",
        },
      ],
      role: "assistant",
    } as unknown as ChatMessage);
    assert.match(text, /listTasks/);
    assert.match(text, /invoiceId/);
  });

  it("returns the dropped prefix so it can be compacted", () => {
    const messages = [
      message("user", "a".repeat(100)),
      message("assistant", "b".repeat(100)),
      message("user", "c".repeat(100)),
    ];
    const dropped = droppedHistory(messages, 250);
    assert.equal(dropped.length, 2);
  });
});
