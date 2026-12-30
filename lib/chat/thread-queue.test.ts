import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { threadRows } from "./thread-queue";

describe("threadRows", () => {
  it("places the queued message under the earlier reply and later parts below it", () => {
    const rows = threadRows(
      [
        { id: "user-1", parts: [{ text: "Hi", type: "text" }], role: "user" },
        {
          id: "asst-1",
          parts: [
            { text: "Working.", type: "reasoning" },
            { text: "Still going.", type: "text" },
          ],
          role: "assistant",
        },
      ],
      [{ id: "queued-1", text: "Also check Friday." }],
      { messageId: "asst-1", partCount: 1 }
    );

    assert.deepEqual(
      rows.map((row) => {
        if (row.kind === "queue") {
          return `queue:${row.item.text}`;
        }
        if (row.kind === "continuation") {
          return `continuation:${row.parts.length}`;
        }
        return `${row.message.role}:${row.message.parts?.length ?? 0}`;
      }),
      ["user:1", "assistant:1", "queue:Also check Friday.", "continuation:1"]
    );
  });
});
