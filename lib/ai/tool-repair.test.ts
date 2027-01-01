import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { jsonSchema, tool } from "ai";
import { z } from "zod";
import {
  normalizeToolInput,
  repairInvalidToolInput,
} from "@/lib/ai/tool-repair";
import { createConversationTools } from "@/lib/ai/tools/conversations";

type AnyTool = {
  inputSchema?: unknown;
  execute?: (...args: unknown[]) => unknown;
};

const tools = {
  batch: tool({
    execute: async () => ({}),
    inputSchema: jsonSchema({
      additionalProperties: false,
      properties: {
        page_size: { default: 100, type: "integer" },
        sync: { type: "boolean" },
        tools: {
          items: {
            additionalProperties: false,
            properties: {
              arguments: { additionalProperties: true, type: "object" },
              tool_slug: { type: "string" },
            },
            required: ["tool_slug"],
            type: "object",
          },
          type: "array",
        },
      },
      required: ["tools", "sync"],
      type: "object",
    }),
  }),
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

  it("turns a list sent as JSON text into the list the tool declares", async () => {
    const repaired = await call(
      "batch",
      JSON.stringify({
        sync: false,
        tools:
          '[{"tool_slug": "GMAIL_FETCH_EMAILS", "arguments": {"max_results": "10"}}]',
      })
    );
    assert.ok(repaired, "should repair");
    const fixed = JSON.parse(repaired.input);
    assert.equal(Array.isArray(fixed.tools), true);
    assert.equal(fixed.tools[0].tool_slug, "GMAIL_FETCH_EMAILS");
  });

  it("turns a number and a true/false sent as text into those values", async () => {
    const repaired = await call(
      "batch",
      JSON.stringify({ page_size: "25", sync: "false", tools: [] })
    );
    assert.ok(repaired, "should repair");
    assert.deepEqual(JSON.parse(repaired.input), {
      page_size: 25,
      sync: false,
      tools: [],
    });
  });

  it("fills a missing field with its declared default, and a missing required flag with false", async () => {
    const repaired = await call(
      "batch",
      JSON.stringify({ tools: [{ tool_slug: "GITHUB_LIST_PULL_REQUESTS" }] })
    );
    assert.ok(repaired, "should repair");
    const fixed = JSON.parse(repaired.input);
    assert.equal(fixed.page_size, 100);
    assert.equal(fixed.sync, false);
  });

  it("leaves a placeholder or a wrong structure alone, so the model has to correct it", async () => {
    const placeholder = await call(
      "batch",
      JSON.stringify({
        sync: false,
        tools: [
          {
            arguments: { database_id: "<TODO: need database ID>" },
            tool_slug: "NOTION_QUERY",
          },
        ],
      })
    );
    assert.equal(placeholder, null);
    const wrongShape = await call(
      "batch",
      JSON.stringify({ sync: false, tools: "not json at all" })
    );
    assert.equal(wrongShape, null);
  });
});

describe("a call to a tool that is not active", () => {
  const finderSet = {
    findTools: tool({
      execute: async () => ({}),
      inputSchema: z.object({ query: z.string() }),
    }),
    listTasks: tool({
      execute: async () => ({}),
      inputSchema: z.object({}),
    }),
  };

  function callWith(toolName: string, toolSet: Record<string, unknown>) {
    return repairInvalidToolInput({
      error: new Error("no such tool") as never,
      inputSchema: async () => ({}) as never,
      instructions: undefined,
      messages: [],
      system: undefined,
      toolCall: {
        input: "{}",
        toolCallId: "call-1",
        toolName,
        type: "tool-call",
      } as never,
      tools: toolSet,
    } as never);
  }

  it("turns a call to an unloaded or misnamed tool into a search for that name", async () => {
    const repaired = (await callWith(
      "businessReport",
      finderSet
    )) as unknown as {
      input: string;
      toolName: string;
    };
    assert.equal(repaired.toolName, "findTools");
    assert.deepEqual(JSON.parse(repaired.input), { query: "businessReport" });
  });

  it("does the same for a real tool the model has not loaded yet", async () => {
    // The repair step only sees the tools active on this step. listTasks is not among them.
    const repaired = (await callWith("listTasks", {
      findTools: finderSet.findTools,
    })) as unknown as { toolName: string };
    assert.equal(repaired.toolName, "findTools");
  });

  it("leaves the error alone when there is no search tool to route to", async () => {
    const repaired = await callWith("businessReport", {
      listTasks: finderSet.listTasks,
    });
    assert.equal(repaired, null);
  });
});

describe("per-tool input normalisers", () => {
  it("repairs a PDF's block that names its kind as a type key, and leaves a plain string for the validator to report", () => {
    const fixed = normalizeToolInput("createPdfDocument", {
      blocks: [{ text: "Summary", type: "paragraph" }, "Loose string"],
      title: "Report",
    }) as { blocks: unknown[] };
    assert.equal((fixed.blocks[0] as { kind: string }).kind, "paragraph");
    assert.equal((fixed.blocks[0] as { text: string }).text, "Summary");
    assert.equal(fixed.blocks[1], "Loose string");
  });

  it("leaves a tool with no normaliser exactly as it is", () => {
    const input = { query: "gmail" };
    assert.equal(normalizeToolInput("findSkill", input), input);
  });

  it("repairs a questionnaire through the same registry", () => {
    const fixed = normalizeToolInput("askQuestionnaire", {
      questions: [
        { allowCustom: true, choices: [], question: "Accountant email?" },
      ],
    }) as { questions: { title: string }[] };
    assert.equal(fixed.questions[0].title, "Accountant email?");
  });
});
