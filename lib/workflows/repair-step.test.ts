import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { tool } from "ai";
import { z } from "zod";
import { repairDurableToolCall } from "@/lib/workflows/repair-step";

const tools = {
  search: tool({
    execute: async () => ({}),
    inputSchema: z.object({
      limit: z.number().int().min(1).max(8).optional(),
      query: z.string().max(200),
    }),
  }),
};

function repair(input: string) {
  return repairDurableToolCall({
    error: new Error("invalid") as never,
    inputSchema: async () => ({}) as never,
    instructions: undefined,
    messages: [],
    system: undefined,
    toolCall: {
      input,
      toolCallId: "call-1",
      toolName: "search",
      type: "tool-call",
    } as never,
    tools,
  } as never);
}

describe("repairDurableToolCall", () => {
  it("drops keys the tool does not declare, so the durable turn can continue", async () => {
    const repaired = await repair('{"query":"kolu","":"","invented":1}');
    assert.ok(repaired);
    assert.deepEqual(JSON.parse(repaired.input), { query: "kolu" });
  });

  it("leaves unfixable input alone, so the model sees the original error", async () => {
    assert.equal(await repair('{"limit":3}'), null);
  });
});
