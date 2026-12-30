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

test("the manager can call its specialist and does not expose writers", async () => {
  const manager = await createAgent("research-manager", {
    model: replyingModel(SUMMARY),
    modelId: "test-model",
    userId: "user-1",
  });
  const names = Object.keys(manager.tools).sort();
  assert.ok(names.includes("askSpecialist"));
  assert.ok(names.includes("readMemoryFile"));
  assert.ok(!names.includes("writeMemoryFile"));
  assert.ok(!names.includes("editMemoryFile"));
  assert.ok(!names.includes("forgeCall"));
  assert.ok(!names.includes("reachRun"));
});

test("each specialist only has the tools its role needs", async () => {
  const deps = {
    model: replyingModel(SUMMARY),
    modelId: "test-model",
    userId: "user-1",
  };
  const business = Object.keys(
    (await createAgent("business-data-analyst", deps)).tools
  );
  const memory = Object.keys((await createAgent("memory-analyst", deps)).tools);

  assert.ok(business.includes("listTasks"));
  assert.ok(!business.includes("readMemoryFile"));
  assert.ok(memory.includes("readMemoryFile"));
  assert.ok(!memory.includes("listTasks"));
});

test("research agents do not get Forge, Reach, the machine, or the phone", async () => {
  const blocked = [
    "writeMemoryFile",
    "editMemoryFile",
    "deleteMemoryFile",
    "createTask",
    "updateTask",
    "saveMemory",
    "forgetMemory",
    "timerSet",
    "chusky_buy",
    "chusky_pay_arm",
    "forgeCall",
    "reachRun",
    "findWorkEmail",
    "sandboxRun",
    "callPlace",
    "meetingJoin",
    "COMPOSIO_MULTI_EXECUTE_TOOL",
  ];
  const deps = {
    model: replyingModel(SUMMARY),
    modelId: "test-model",
    userId: "user-1",
  };
  const agents = await Promise.all(
    ["research-manager", "business-data-analyst", "memory-analyst"].map(
      async (name) => ({
        name,
        tools: Object.keys((await createAgent(name, deps)).tools),
      })
    )
  );
  for (const { name, tools } of agents) {
    for (const writer of blocked) {
      assert.ok(!tools.includes(writer), `${name} must not have ${writer}`);
    }
  }
});

test("research app tools refuse a write and still allow a read", async () => {
  const calls: unknown[] = [];
  const agent = await createAgent("business-data-analyst", {
    apps: {
      COMPOSIO_MULTI_EXECUTE_TOOL: {
        description: "run",
        execute: (input: unknown) => {
          calls.push(input);
          return Promise.resolve({ successful: true });
        },
      },
      COMPOSIO_SEARCH_TOOLS: { description: "search" },
    } as never,
    model: replyingModel(SUMMARY),
    modelId: "test-model",
    userId: "user-1",
  });
  const tools = agent.tools as Record<
    string,
    { execute: (input: unknown, options: unknown) => Promise<unknown> }
  >;
  const { execute } = tools.COMPOSIO_MULTI_EXECUTE_TOOL;
  const read = await execute(
    { tools: [{ arguments: {}, tool_slug: "GMAIL_FETCH_EMAILS" }] },
    {}
  );
  const write = await execute(
    { tools: [{ arguments: {}, tool_slug: "GMAIL_SEND_EMAIL" }] },
    {}
  );
  assert.deepEqual(read, { successful: true });
  assert.equal((write as { successful: boolean }).successful, false);
  assert.equal(calls.length, 1);
});

test("lead and enrichment use Forge and Reach, not the machine or the phone", async () => {
  const deps = {
    model: replyingModel(SUMMARY),
    modelId: "test-model",
    userId: "user-1",
  };
  const lead = Object.keys((await createAgent("lead-finder", deps)).tools);
  const enrich = Object.keys(
    (await createAgent("person-enricher", deps)).tools
  );
  assert.ok(lead.includes("forgeSearch"));
  assert.ok(lead.includes("reachRun"));
  assert.ok(lead.includes("findPeople"));
  assert.ok(!lead.includes("findWorkEmail"));
  assert.ok(enrich.includes("findWorkEmail"));
  assert.ok(enrich.includes("reachRun"));
  for (const names of [lead, enrich]) {
    assert.ok(!names.includes("sandboxRun"));
    assert.ok(!names.includes("callPlace"));
    assert.ok(!names.includes("meetingJoin"));
  }
});

test("coding uses the machine and does not get catalogs or the phone", async () => {
  const deps = {
    model: replyingModel(SUMMARY),
    modelId: "test-model",
    userId: "user-1",
  };
  const names = Object.keys((await createAgent("coding-manager", deps)).tools);
  assert.ok(names.includes("sandboxRun"));
  assert.ok(names.includes("computerProcessStart"));
  assert.ok(names.includes("askSpecialist"));
  const project = Object.keys(
    (await createAgent("project-worker", deps)).tools
  );
  assert.ok(project.includes("sandboxEditFile"));
  assert.ok(project.includes("sandboxWriteFile"));
  for (const toolName of [
    "forgeCall",
    "reachRun",
    "callPlace",
    "meetingJoin",
  ]) {
    assert.ok(!names.includes(toolName));
    assert.ok(!project.includes(toolName));
  }
});

test("communication places calls and joins meetings, and does not get Forge or the machine", async () => {
  const deps = {
    model: replyingModel(SUMMARY),
    modelId: "test-model",
    userId: "user-1",
  };
  const caller = Object.keys((await createAgent("caller", deps)).tools);
  const meeting = Object.keys(
    (await createAgent("meeting-participant", deps)).tools
  );
  assert.ok(caller.includes("callPlace"));
  assert.ok(meeting.includes("meetingJoin"));
  for (const names of [caller, meeting]) {
    assert.ok(!names.includes("forgeCall"));
    assert.ok(!names.includes("reachRun"));
    assert.ok(!names.includes("sandboxRun"));
  }
});

test("the delegate tool lists every agent by name", () => {
  const delegate = delegateFor(replyingModel(SUMMARY));
  const names = AGENTS.map((agent) => agent.name);
  assert.deepEqual([...AGENT_NAMES].sort(), [...names].sort());
  assert.ok(String(delegate.description).includes("research-manager"));
  assert.ok(String(delegate.description).includes("lead-manager"));
  assert.ok(String(delegate.description).includes("enrichment-manager"));
  assert.ok(String(delegate.description).includes("coding-manager"));
  assert.ok(String(delegate.description).includes("communication-manager"));
});

import { isReadOnlyAppTool, readOnlyAppsTools } from "./apps";

test("only read actions count as read-only app tools", () => {
  assert.equal(isReadOnlyAppTool("GMAIL_FETCH_EMAILS"), true);
  assert.equal(isReadOnlyAppTool("GITHUB_LIST_REPOS"), true);
  assert.equal(isReadOnlyAppTool("NOTION_QUERY_DATABASE"), true);
  assert.equal(isReadOnlyAppTool("GMAIL_SEND_EMAIL"), false);
  assert.equal(isReadOnlyAppTool("HUBSPOT_SEARCH_AND_DELETE"), false);
  assert.equal(isReadOnlyAppTool("GOOGLEDRIVE_UPLOAD_FILE"), false);
  assert.equal(isReadOnlyAppTool("TARGETING_THING"), false);
});

test("multi-execute runs read actions and refuses writes or unknown input", async () => {
  const calls: unknown[] = [];
  const pool = {
    COMPOSIO_MANAGE_CONNECTIONS: { description: "connect" },
    COMPOSIO_MULTI_EXECUTE_TOOL: {
      description: "run",
      execute: (input: unknown) => {
        calls.push(input);
        return Promise.resolve({ successful: true });
      },
    },
    COMPOSIO_REMOTE_BASH_TOOL: { description: "shell" },
    COMPOSIO_SEARCH_TOOLS: { description: "search" },
  };
  const tools = readOnlyAppsTools(pool as never) as Record<string, unknown>;
  assert.deepEqual(Object.keys(tools).sort(), [
    "COMPOSIO_MANAGE_CONNECTIONS",
    "COMPOSIO_MULTI_EXECUTE_TOOL",
    "COMPOSIO_SEARCH_TOOLS",
  ]);

  const run = (
    tools.COMPOSIO_MULTI_EXECUTE_TOOL as {
      execute: (input: unknown, options: unknown) => Promise<unknown>;
    }
  ).execute;
  const read = await run(
    { tools: [{ arguments: {}, tool_slug: "GMAIL_FETCH_EMAILS" }] },
    {}
  );
  assert.deepEqual(read, { successful: true });

  const write = await run(
    { tools: [{ arguments: {}, tool_slug: "GMAIL_SEND_EMAIL" }] },
    {}
  );
  assert.equal((write as { successful: boolean }).successful, false);

  const unknownShape = await run({ tools: "GMAIL_FETCH_EMAILS" }, {});
  assert.equal((unknownShape as { successful: boolean }).successful, false);

  assert.equal(calls.length, 1, "only the read call reaches Composio");
});

test("sales, marketing and support get every tool they name, and none that sends or publishes", async () => {
  const previous = process.env.TINYFISH_API_KEY;
  process.env.TINYFISH_API_KEY = "test-key";
  try {
    const deps = {
      model: replyingModel(SUMMARY),
      modelId: "test-model",
      userId: "user-1",
    };
    const drafting = AGENTS.filter((agent) =>
      ["sales", "marketing", "support"].includes(agent.department)
    );
    assert.ok(drafting.length >= 9, "the three new departments are defined");
    const created = await Promise.all(
      drafting.map(async (spec) => ({
        name: spec.name,
        tools: Object.keys((await createAgent(spec.name, deps)).tools),
        wanted: spec.tools,
      }))
    );
    for (const spec of created) {
      for (const wanted of spec.wanted) {
        assert.ok(
          spec.tools.includes(wanted),
          `${spec.name} is missing ${wanted}`
        );
      }
      for (const name of spec.tools) {
        assert.doesNotMatch(
          name,
          /send|publish|^post/i,
          `${spec.name} must not have ${name}`
        );
      }
    }
  } finally {
    if (previous === undefined) {
      delete process.env.TINYFISH_API_KEY;
    } else {
      process.env.TINYFISH_API_KEY = previous;
    }
  }
});
