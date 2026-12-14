import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { jsonSchema, tool } from "ai";
import { z } from "zod";
import { repairInvalidToolInput } from "@/lib/ai/tool-repair";
import { createConversationTools } from "@/lib/ai/tools/conversations";

type AnyTool = {
  inputSchema?: unknown;
  execute?: (...args: unknown[]) => unknown;
};

const tools = {
  nothing: tool({
    execute: async () => ({}),
    inputSchema: z.object({}),
  }),
  open: tool({
    execute: async () => ({}),
    inputSchema: jsonSchema({
      additionalProperties: true,
      properties: {},
      type: "object",
    }),
  }),
  search: tool({
    execute: async () => ({}),
    inputSchema: z.object({
      limit: z.number().int().min(1).max(8).optional(),
      query: z.string().max(200),
    }),
  }),
};

function call(toolName: keyof typeof tools, input: string) {
  return repairInvalidToolInput({
    error: new Error("invalid") as never,
    inputSchema: async () => ({}) as never,
    instructions: undefined,
    messages: [],
    system: undefined,
    toolCall: {
      input,
      toolCallId: "call-1",
      toolName,
      type: "tool-call",
    } as never,
    tools,
  } as never);
}

describe("repairInvalidToolInput", () => {
  it("turns an empty-key input into the empty input a no-argument tool takes", async () => {
    const repaired = await call("nothing", '{"":""}');
    assert.ok(repaired, "should repair");
    assert.equal(repaired.input, "{}");
  });

  it("drops keys the tool does not declare and keeps the rest", async () => {
    const repaired = await call(
      "search",
      '{"limit":3,"query":"pricing","bogus":1}'
    );
    assert.ok(repaired);
    assert.equal(repaired.input, '{"limit":3,"query":"pricing"}');
  });

  it("refuses when the repaired input is still wrong", async () => {
    assert.equal(await call("search", '{"limit":"many","query":"x"}'), null);
  });

  it("refuses when nothing would change", async () => {
    assert.equal(await call("search", '{"limit":3,"query":"x"}'), null);
  });

  it("refuses input that is not a JSON object", async () => {
    assert.equal(await call("search", "not json"), null);
    assert.equal(await call("search", "[1,2]"), null);
  });

  it("keeps the keys of a tool that accepts any key", async () => {
    // Nothing to drop, so no repair is needed and nothing is returned.
    assert.equal(await call("open", '{"anything":1}'), null);
  });
});

describe("conversationSearch", () => {
  const conversation = createConversationTools(
    "user-test"
  ) as unknown as Record<string, AnyTool>;
  const search = conversation.conversationSearch;

  it("accepts an empty query instead of failing the call", () => {
    const schema = search.inputSchema as {
      safeParse: (v: unknown) => { success: boolean };
    };
    assert.equal(schema.safeParse({ limit: 3, query: "" }).success, true);
  });

  it("answers a one-character query without searching", async () => {
    const execute = search.execute as (
      input: unknown,
      options: unknown
    ) => Promise<{ message?: string; matches: unknown[] }>;
    const result = await execute(
      { limit: 3, query: "a" },
      { messages: [], toolCallId: "t" }
    );
    assert.deepEqual(result.matches, []);
    assert.match(result.message ?? "", /at least two characters/);
  });
});
