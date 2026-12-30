import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  persistQueuedFollowUp,
  queuedFollowUpIsStoredOnce,
} from "./queue-sequence";
import { threadRows } from "./thread-queue";

describe("queued follow-up sequence", () => {
  it("stores the queued user message after the first reply and stores each reply once", () => {
    const stored = persistQueuedFollowUp({
      firstReply: {
        id: "asst-1",
        role: "assistant",
        text: "Square, Clover, and Toast compared.",
      },
      firstUser: {
        id: "user-1",
        role: "user",
        text: "Research the top 3 POS systems for small shops and compare their prices. Use tavily.",
      },
      followUp: {
        id: "user-2",
        text: "Also, what's today's date?",
      },
      followUpReply: {
        id: "asst-2",
        role: "assistant",
        text: "Today is 30 December 2026.",
      },
      queuedDuringReply: true,
    });

    assert.deepEqual(
      stored.map((message) => `${message.role}:${message.id}`),
      ["user:user-1", "assistant:asst-1", "user:user-2", "assistant:asst-2"]
    );
    assert.equal(
      queuedFollowUpIsStoredOnce(stored, "Also, what's today's date?"),
      true
    );
    assert.equal(
      stored.filter((message) => message.role === "assistant").length,
      2
    );
    assert.equal(
      stored.some(
        (message) =>
          message.role === "assistant" &&
          message.text.includes("Today is") &&
          message.text.includes("Square")
      ),
      false
    );

    const duplicated = [
      ...stored,
      {
        id: "asst-3",
        role: "assistant" as const,
        text: stored[1]?.text ?? "",
      },
    ];
    assert.equal(
      queuedFollowUpIsStoredOnce(duplicated, "Also, what's today's date?"),
      false
    );
  });

  it("shows the queued message in the thread while the first reply is still running", () => {
    const rows = threadRows(
      [
        {
          id: "user-1",
          parts: [{ text: "Research POS systems.", type: "text" }],
          role: "user",
        },
        {
          id: "asst-1",
          parts: [{ text: "Looking up prices.", type: "text" }],
          role: "assistant",
        },
      ],
      [{ id: "queued-1", text: "Also, what's today's date?" }]
    );

    assert.deepEqual(
      rows.map((row) =>
        row.kind === "queue" ? `queue:${row.item.text}` : row.message.role
      ),
      ["user", "assistant", "queue:Also, what's today's date?"]
    );
  });

  it("does not inject a queued message into the running reply", () => {
    const route = readFileSync("app/(chat)/api/chat/route.ts", "utf8");
    const durable = readFileSync("lib/workflows/chat-turn.ts", "utf8");
    const composer = readFileSync(
      "components/chat/multimodal-input.tsx",
      "utf8"
    );
    assert.equal(route.includes("takeSteers"), false);
    assert.equal(durable.includes("takeSteers"), false);
    assert.equal(composer.includes("sendSteer"), false);
  });
});
