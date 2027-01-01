import assert from "node:assert/strict";
import { test } from "node:test";
import type { ModelMessage, ToolSet } from "ai";
import { activeToolNames, recentToolNames } from "@/lib/ai/tool-pool";

const call = (toolName: string): ModelMessage => ({
  content: [{ input: {}, toolCallId: toolName, toolName, type: "tool-call" }],
  role: "assistant",
});

const load = (names: string[]): ModelMessage =>
  ({
    content: [
      {
        output: { type: "json", value: { loaded: names } },
        toolCallId: `find-${names.join("-")}`,
        toolName: "findTools",
        type: "tool-result",
      },
    ],
    role: "tool",
  }) as ModelMessage;

const tool = {} as ToolSet[string];

test("recentToolNames puts the latest activity first and lists each tool once", () => {
  const messages = [load(["a", "b"]), call("a"), load(["c"]), call("b")];
  assert.deepEqual(recentToolNames(messages), ["b", "c", "a"]);
});

test("a tool called recently stays active when older loads overflow the cap", () => {
  const names = Array.from({ length: 200 }, (_, i) => `loaded${i}`);
  const tools: ToolSet = { findTools: tool, getTime: tool };
  for (const name of names) {
    tools[name] = tool;
  }
  // loaded0 is loaded first, then 199 more loads push it out of the cap,
  // and then the model calls it again.
  const messages: ModelMessage[] = [
    load(["loaded0"]),
    load(names.slice(1)),
    call("loaded0"),
  ];
  const active = activeToolNames(tools, messages);
  assert.ok(
    active.includes("loaded0"),
    "a tool called recently must stay active"
  );
  assert.ok(active.includes("loaded199"), "the newest load must stay active");
  assert.ok(
    !active.includes("loaded1"),
    "the oldest unused load is the one dropped"
  );
});
