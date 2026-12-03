import assert from "node:assert/strict";
import { test } from "node:test";
import type { LanguageModelV4StreamPart } from "@ai-sdk/provider";
import { MockLanguageModelV4 } from "ai/test";
import { createSubagentTools } from "../tools/subagents";
import { createResearchAgent } from "./research";

const SUMMARY = "Revenue grew 12% in Q3, from the Q3 report memory file.";

// A model that answers with one text reply and no tool calls.
function replyingModel(text: string) {
  const parts: LanguageModelV4StreamPart[] = [
    { type: "stream-start", warnings: [] },
    { id: "t1", type: "text-start" },
    { delta: text, id: "t1", type: "text-delta" },
    { id: "t1", type: "text-end" },
    {
      finishReason: { raw: "stop", unified: "stop" },
      type: "finish",
      usage: {
        inputTokens: { cacheRead: 0, cacheWrite: 0, noCache: 5, total: 5 },
        outputTokens: { reasoning: 0, text: 5, total: 5 },
      },
    },
  ];
  return new MockLanguageModelV4({
    doStream: async () => ({
      stream: new ReadableStream({
        start(controller) {
          for (const part of parts) {
            controller.enqueue(part);
          }
          controller.close();
        },
      }),
    }),
  });
}

function runDelegate(model: MockLanguageModelV4, task: string) {
  const { delegateResearch } = createSubagentTools({
    model,
    modelId: "test-model",
    userId: "user-1",
  });
  const execute = delegateResearch.execute as unknown as (
    input: { task: string },
    options: {
      toolCallId: string;
      messages: unknown[];
      abortSignal: AbortSignal;
    }
  ) => AsyncIterable<{ parts: Array<{ type: string; text?: string }> }>;
  return {
    delegateResearch,
    messages: execute(
      { task },
      {
        abortSignal: new AbortController().signal,
        messages: [],
        toolCallId: "call-1",
      }
    ),
  };
}

test("the subagent streams its run and ends with the written summary", async () => {
  const { messages } = runDelegate(
    replyingModel(SUMMARY),
    "How did revenue do?"
  );

  let last: { parts: Array<{ type: string; text?: string }> } | undefined;
  for await (const message of messages) {
    last = message;
  }

  const text = last?.parts.find((part) => part.type === "text")?.text;
  assert.equal(text, SUMMARY);
});

test("the main model sees only the subagent's summary", async () => {
  const { delegateResearch, messages } = runDelegate(
    replyingModel(SUMMARY),
    "How did revenue do?"
  );
  let last: unknown;
  for await (const message of messages) {
    last = message;
  }

  const modelOutput = await delegateResearch.toModelOutput?.({
    input: { task: "How did revenue do?" },
    output: last,
    toolCallId: "call-1",
  } as never);
  assert.deepEqual(modelOutput, { type: "text", value: SUMMARY });
});

test("a run with no text tells the main model there is no summary", async () => {
  const { delegateResearch } = createSubagentTools({
    modelId: "test-model",
    userId: "user-1",
  });
  const modelOutput = await delegateResearch.toModelOutput?.({
    input: { task: "x" },
    output: undefined,
    toolCallId: "call-2",
  } as never);
  assert.deepEqual(modelOutput, {
    type: "text",
    value: "The research subagent returned no summary.",
  });
});

test("the research subagent can read but cannot change anything", () => {
  const agent = createResearchAgent({
    modelId: "test-model",
    userId: "user-1",
  });
  const names = Object.keys(agent.tools).sort();

  assert.ok(names.includes("readMemoryFile"));
  assert.ok(names.includes("listTasks"));
  assert.ok(names.includes("businessReport"));
  for (const writer of [
    "writeMemoryFile",
    "deleteMemoryFile",
    "createTask",
    "updateTask",
    "saveMemory",
    "timerSet",
    "chusky_buy",
    "COMPOSIO_MULTI_EXECUTE_TOOL",
  ]) {
    assert.ok(!names.includes(writer), `${writer} must not be available`);
  }
});
