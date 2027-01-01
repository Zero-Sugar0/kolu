import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ModelMessage } from "ai";
import { departmentLedgerKey } from "@/lib/workflows/department-ledger-key";
import {
  DEPARTMENT_CHUNK_STEPS,
  departmentChunkBudget,
  messagesAfterChunk,
  seedDepartmentMessages,
  stepsTakenInChunk,
} from "./department-messages";

describe("department checkpoints", () => {
  it("keeps earlier tool messages when a later chunk returns only new response messages", () => {
    const firstSeed = seedDepartmentMessages([], "Find the unpaid invoices.");
    const firstChunk: ModelMessage[] = [
      {
        content: [
          {
            input: { query: "unpaid" },
            toolCallId: "call-1",
            toolName: "searchInvoices",
            type: "tool-call",
          },
        ],
        role: "assistant",
      },
      {
        content: [
          {
            output: { type: "text", value: "Invoice 14 is unpaid." },
            toolCallId: "call-1",
            toolName: "searchInvoices",
            type: "tool-result",
          },
        ],
        role: "tool",
      },
    ];
    const afterFirst = messagesAfterChunk(firstSeed, firstChunk);
    const secondChunk: ModelMessage[] = [
      {
        content: "Invoice 14 is unpaid. I will draft the reminder.",
        role: "assistant",
      },
    ];
    const afterSecond = messagesAfterChunk(afterFirst, secondChunk);

    assert.equal(afterFirst.length, 3);
    assert.equal(afterSecond.length, 4);
    assert.equal(afterSecond[0]?.role, "user");
    assert.equal(afterSecond[2]?.role, "tool");
    assert.equal(
      afterSecond.at(-1)?.role === "assistant" &&
        afterSecond.at(-1)?.content ===
          "Invoice 14 is unpaid. I will draft the reminder.",
      true
    );
  });

  it("gives every chunk the same small step budget", () => {
    assert.equal(departmentChunkBudget(0, 15), DEPARTMENT_CHUNK_STEPS);
    assert.equal(departmentChunkBudget(3, 15), DEPARTMENT_CHUNK_STEPS);
    assert.equal(departmentChunkBudget(12, 15), DEPARTMENT_CHUNK_STEPS);
    assert.equal(departmentChunkBudget(14, 15), 1);
    assert.equal(stepsTakenInChunk(2, 3), 2);
  });

  it("uses a stable ledger key for the same run, chunk, tool, and input", () => {
    const first = departmentLedgerKey({
      chunk: 3,
      runId: "run-1",
      toolInput: { a: 1, b: 2 },
      toolName: "saveNote",
    });
    const replay = departmentLedgerKey({
      chunk: 3,
      runId: "run-1",
      toolInput: { a: 1, b: 2 },
      toolName: "saveNote",
    });
    const otherInput = departmentLedgerKey({
      chunk: 3,
      runId: "run-1",
      toolInput: { a: 1, b: 3 },
      toolName: "saveNote",
    });
    assert.equal(first, replay);
    assert.notEqual(first, otherInput);
  });
});
