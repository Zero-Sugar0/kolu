import assert from "node:assert/strict";
import { test } from "node:test";
import type { LanguageModelV4StreamPart } from "@ai-sdk/provider";
import { MockLanguageModelV4 } from "ai/test";
import { createSubagentTools } from "../tools/subagents";
import { AGENT_NAMES, createAgent, createAskSpecialistTool } from "./agents";
import { AGENTS } from "./departments";

const SUMMARY = "Revenue grew 12% in Q3, from the Q3 report memory file.";

const usage = {
  inputTokens: { cacheRead: 0, cacheWrite: 0, noCache: 5, total: 5 },
  outputTokens: { reasoning: 0, text: 5, total: 5 },
};

// A model that answers with one text reply and no tool calls.
function replyingModel(text: string) {
  const parts: LanguageModelV4StreamPart[] = [
    { type: "stream-start", warnings: [] },
    { id: "t1", type: "text-start" },
    { delta: text, id: "t1", type: "text-delta" },
    { id: "t1", type: "text-end" },
    { finishReason: { raw: "stop", unified: "stop" }, type: "finish", usage },
  ];
  return new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ text, type: "text" }],
      finishReason: { raw: "stop", unified: "stop" },
      usage,
      warnings: [],
    }),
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

function delegateFor(model: MockLanguageModelV4) {
  const { delegate } = createSubagentTools({
    model,
    modelId: "test-model",
    userId: "user-1",
  });
  return delegate;
}

async function lastMessage(
  delegate: ReturnType<typeof delegateFor>,
  input: { agent: string; task: string }
) {
  const execute = delegate.execute as unknown as (
    input: { agent: string; task: string },
    options: {
      toolCallId: string;
      messages: unknown[];
      abortSignal: AbortSignal;
    }
  ) => AsyncIterable<unknown>;
  let last: unknown;
  for await (const message of execute(input, {
    abortSignal: new AbortController().signal,
    messages: [],
    toolCallId: "call-1",
  })) {
    last = message;
  }
  return last;
}

test("delegate runs the chosen agent and streams its summary", async () => {
  const delegate = delegateFor(replyingModel(SUMMARY));
  const last = (await lastMessage(delegate, {
    agent: "memory-analyst",
    task: "How did revenue do?",
  })) as { parts: Array<{ type: string; text?: string }> };

  assert.equal(last.parts.find((part) => part.type === "text")?.text, SUMMARY);
});

test("the main model sees only the summary", async () => {
  const delegate = delegateFor(replyingModel(SUMMARY));
  const last = await lastMessage(delegate, {
    agent: "research-manager",
    task: "How did revenue do?",
  });

  const modelOutput = await delegate.toModelOutput?.({
    input: { agent: "research-manager", task: "x" },
    output: last,
    toolCallId: "call-1",
  } as never);
  assert.deepEqual(modelOutput, { type: "text", value: SUMMARY });
});

test("a run with no text tells the main model there is no summary", async () => {
  const delegate = delegateFor(replyingModel(SUMMARY));
  const modelOutput = await delegate.toModelOutput?.({
    input: { agent: "memory-analyst", task: "x" },
    output: undefined,
    toolCallId: "call-2",
  } as never);
  assert.deepEqual(modelOutput, {
    type: "text",
    value: "The agent returned no summary.",
  });
});

test("the manager's askSpecialist returns the specialist's findings", async () => {
  const askSpecialist = createAskSpecialistTool({
    model: replyingModel(SUMMARY),
    modelId: "test-model",
    userId: "user-1",
  });
  const execute = askSpecialist.execute as unknown as (
    input: { brief: string; specialist: string },
    options: {
      toolCallId: string;
      messages: unknown[];
      abortSignal: AbortSignal;
    }
  ) => Promise<string>;
  const result = await execute(
    { brief: "What did revenue do in Q3?", specialist: "memory-analyst" },
    {
      abortSignal: new AbortController().signal,
      messages: [],
      toolCallId: "call-3",
    }
  );
  assert.equal(result, SUMMARY);
});

test("the manager can call its specialist and does not expose writers", () => {
  const manager = createAgent("research-manager", {
    model: replyingModel(SUMMARY),
    modelId: "test-model",
    userId: "user-1",
  });
  const names = Object.keys(manager.tools).sort();
  assert.ok(names.includes("askSpecialist"));
  assert.ok(names.includes("readMemoryFile"));
  assert.ok(!names.includes("writeMemoryFile"));
});

test("each specialist only has the tools its role needs", () => {
  const deps = {
    model: replyingModel(SUMMARY),
    modelId: "test-model",
    userId: "user-1",
  };
  const business = Object.keys(
    createAgent("business-data-analyst", deps).tools
  );
  const memory = Object.keys(createAgent("memory-analyst", deps).tools);

  assert.ok(business.includes("listTasks"));
  assert.ok(!business.includes("readMemoryFile"));
  assert.ok(memory.includes("readMemoryFile"));
  assert.ok(!memory.includes("listTasks"));
});

test("no agent can change data, buy, send or connect accounts", () => {
  const writers = [
    "writeMemoryFile",
    "deleteMemoryFile",
    "createTask",
    "updateTask",
    "saveMemory",
    "forgetMemory",
    "timerSet",
    "chusky_buy",
    "COMPOSIO_MULTI_EXECUTE_TOOL",
  ];
  const deps = {
    model: replyingModel(SUMMARY),
    modelId: "test-model",
    userId: "user-1",
  };
  for (const name of AGENT_NAMES) {
    const names = Object.keys(createAgent(name, deps).tools);
    for (const writer of writers) {
      assert.ok(!names.includes(writer), `${name} must not have ${writer}`);
    }
  }
});

test("the delegate tool lists every agent by name", () => {
  const delegate = delegateFor(replyingModel(SUMMARY));
  const names = AGENTS.map((agent) => agent.name);
  assert.deepEqual([...AGENT_NAMES].sort(), [...names].sort());
  assert.ok(String(delegate.description).includes("research-manager"));
});
