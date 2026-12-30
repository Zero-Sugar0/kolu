import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { continuationAlreadyPersisted } from "./approval-continuation";
import {
  mergeContinuationParts,
  partsBeforeContinuation,
} from "./continuation-parts";

describe("mergeContinuationParts", () => {
  it("keeps earlier thoughts and tool calls and adds the continuation", () => {
    const prior = [
      { text: "Checking.", type: "reasoning" },
      {
        state: "approval-responded",
        toolCallId: "call-1",
        type: "tool-sendEmail",
      },
    ];
    const incoming = [
      {
        output: { ok: true },
        state: "output-available",
        toolCallId: "call-1",
        type: "tool-sendEmail",
      },
      { text: "Sent.", type: "text" },
    ];
    const merged = mergeContinuationParts(prior, incoming);
    assert.equal(merged.length, 3);
    assert.equal(merged[0]?.type, "reasoning");
    assert.equal(
      (merged[1] as { state?: string } | undefined)?.state,
      "output-available"
    );
    assert.equal(merged[2]?.type, "text");
    assert.equal(
      merged.filter((part) => part.toolCallId === "call-1").length,
      1
    );
  });

  it("reads the saved prefix before a continuation checkpoint", () => {
    const parts = [
      { text: "Checking.", type: "reasoning" },
      { data: { count: 1 }, type: "data-continuationBase" },
      { text: "partial", type: "text" },
    ];
    assert.deepEqual(partsBeforeContinuation(parts), [
      { text: "Checking.", type: "reasoning" },
    ]);
  });
});

describe("continuationAlreadyPersisted on the same message", () => {
  it("treats later parts on the waiting assistant message as a finished continuation", () => {
    const answered = {
      id: "asst-1",
      parts: [
        {
          state: "approval-responded",
          toolCallId: "call-1",
          type: "tool-sendEmail",
        },
        { text: "Sent.", type: "text" },
      ],
      role: "assistant",
    };
    assert.equal(
      continuationAlreadyPersisted({
        incomingMessages: [answered],
        savedMessages: [answered],
      }),
      true
    );
  });
});
