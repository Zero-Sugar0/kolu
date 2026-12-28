import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ToolSet } from "ai";
import { z } from "zod";
import {
  activeToolNames,
  GATEWAY_TOOL_LIMIT,
  isAlwaysOn,
  MAX_LISTED_MORE,
  MAX_MATCHES,
  withToolFinder,
} from "@/lib/ai/tool-pool";
import { chuskyTools } from "@/lib/ai/tools/chuskybrowser/tools";

const fakeTool = (name: string) => ({
  description: `${name} does a thing for the owner.`,
  execute: async () => ({ ok: true }),
  inputSchema: z.object({}),
});

function fakeTools(count: number, prefix: string): ToolSet {
  const tools: ToolSet = {};
  for (let i = 0; i < count; i += 1) {
    const name = `${prefix}${String(i).padStart(2, "0")}`;
    tools[name] = fakeTool(name) as ToolSet[string];
  }
  return tools;
}

type FindResult = {
  loaded?: string[];
  moreMatches?: string[];
  message?: string;
};

// The AI SDK tool object keeps execute() on the tool. Call it directly.
async function runFind(tools: ToolSet, query: string): Promise<FindResult> {
  const { findTools } = withToolFinder(tools);
  const { execute } = findTools as unknown as {
    execute: (input: unknown, options: unknown) => Promise<FindResult>;
  };
  return await execute({ query }, { messages: [], toolCallId: "t" });
}

describe("findTools", () => {
  it("describes the limits the code actually enforces", () => {
    const { findTools } = withToolFinder({});
    const { description } = findTools as { description?: string };
    assert.ok(description?.includes(`up to ${MAX_MATCHES} tools`));
    assert.ok(description?.includes(`up to ${MAX_LISTED_MORE} more`));
    assert.ok(!description?.includes("40"), "no stale 40-tool claim");
  });

  it("caps a keyword search at MAX_MATCHES and lists the rest", async () => {
    const tools = fakeTools(50, "alpha");
    const result = await runFind(tools, "alpha");
    assert.equal(result.loaded?.length, MAX_MATCHES);
    assert.equal(result.moreMatches?.length, MAX_LISTED_MORE);
    const loaded = new Set(result.loaded);
    for (const name of result.moreMatches ?? []) {
      assert.ok(!loaded.has(name), `${name} should not be loaded twice`);
    }
  });

  it("loads every exact name, even past the keyword cap", async () => {
    const tools = fakeTools(20, "beta");
    const names = Object.keys(tools);
    const result = await runFind(tools, names.join(" "));
    assert.deepEqual(result.loaded, names);
    assert.deepEqual(result.moreMatches, []);
  });

  it("reports when nothing matches", async () => {
    const result = await runFind(fakeTools(3, "gamma"), "zzzz-no-such-tool");
    assert.deepEqual(result.loaded, []);
    assert.match(result.message ?? "", /No tool matched/);
  });

  it("never replaces an existing tool with the finder", () => {
    const tools = fakeTools(2, "delta");
    const { findTools, ...rest } = withToolFinder(tools);
    assert.ok(findTools);
    assert.deepEqual(Object.keys(rest), Object.keys(tools));
  });
});

describe("chuskybrowser tools", () => {
  it("registers all 58 vendored browser tools", () => {
    assert.equal(Object.keys(chuskyTools).length, 58);
    for (const name of [
      "chusky_activate",
      "chusky_ax",
      "chusky_actionables",
      "chusky_table_rows",
      "chusky_mouse_wheel",
      "chusky_drag",
      "chusky_init_script",
      "chusky_export_storage_state",
      "chusky_import_local_storage",
      "chusky_back",
      "chusky_forward",
      "chusky_refresh",
      "chusky_press",
      "chusky_links",
      "chusky_images",
    ]) {
      assert.ok(name in chuskyTools, name);
    }
  });
});

describe("the questionnaire tool", () => {
  it("is callable without loading it first, so the model does not say it has no such tool", () => {
    assert.equal(isAlwaysOn("askQuestionnaire"), true);
  });
});

describe("active tools stay under the gateway limit", () => {
  it("never sends more than the limit, even with hundreds of tools loaded", () => {
    const tools: Record<string, unknown> = {};
    for (let i = 0; i < 400; i += 1) {
      tools[`app_tool_${i}`] = {};
    }
    const messages = [
      {
        content: [
          {
            output: { type: "json", value: { loaded: Object.keys(tools) } },
            toolCallId: "t1",
            toolName: "findTools",
            type: "tool-result",
          },
        ],
        role: "tool",
      },
    ] as never;
    const active = activeToolNames(tools as never, messages);
    assert.ok(active.length <= GATEWAY_TOOL_LIMIT, `${active.length} tools`);
    assert.ok(active.length > 0);
  });
});

describe("the cap keeps the tools the model has just loaded", () => {
  it("keeps the most recently loaded tool when the limit is reached", () => {
    const names = Array.from({ length: 400 }, (_, i) => `app_tool_${i}`);
    const tools: Record<string, unknown> = {};
    for (const name of names) {
      tools[name] = {};
    }
    const loadResult = (loaded: string[]) => ({
      content: [
        {
          output: { type: "json", value: { loaded } },
          toolCallId: "t",
          toolName: "findTools",
          type: "tool-result",
        },
      ],
      role: "tool",
    });
    const messages = [
      loadResult(names.slice(0, 200)),
      loadResult([names[399] as string]),
    ] as never;
    const active = activeToolNames(tools as never, messages);
    assert.ok(
      active.includes("app_tool_399"),
      "the latest load must survive the cap"
    );
    assert.ok(active.length <= GATEWAY_TOOL_LIMIT);
  });

  it("always keeps the Composio and skills tools, whatever is loaded", () => {
    const tools: Record<string, unknown> = {};
    for (let i = 0; i < 300; i += 1) {
      tools[`app_tool_${i}`] = {};
    }
    for (const name of [
      "COMPOSIO_SEARCH_TOOLS",
      "COMPOSIO_MANAGE_CONNECTIONS",
      "load_skill",
      "find_skill",
    ]) {
      tools[name] = {};
    }
    const active = activeToolNames(tools as never, []);
    for (const name of [
      "COMPOSIO_SEARCH_TOOLS",
      "COMPOSIO_MANAGE_CONNECTIONS",
      "load_skill",
      "find_skill",
    ]) {
      assert.ok(active.includes(name), name);
    }
  });
});
