import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NoSuchToolError, type ToolSet, tool } from "ai";
import { z } from "zod";
import { repairUnloadedToolCall } from "@/lib/workflows/tool-repair";

const schema = z.object({});
const tools: ToolSet = {
  findTools: tool({ execute: () => ({}), inputSchema: schema }),
  timerSet: tool({ execute: () => ({}), inputSchema: schema }),
};

const call = { input: "{}", toolCallId: "c1", toolName: "timerSet" };

describe("repairUnloadedToolCall", () => {
  it("routes a call to a registered but unloaded tool through findTools", () => {
    const repaired = repairUnloadedToolCall(
      call,
      new NoSuchToolError({ toolName: "timerSet" }),
      tools
    );
    assert.deepEqual(repaired, {
      input: JSON.stringify({ query: "timerSet" }),
      toolCallId: "c1",
      toolName: "findTools",
    });
  });

  it("leaves a name the server does not have as an error", () => {
    const unknown = { ...call, toolName: "noSuchTool" };
    assert.equal(
      repairUnloadedToolCall(
        unknown,
        new NoSuchToolError({ toolName: "noSuchTool" }),
        tools
      ),
      null
    );
  });

  it("ignores other errors", () => {
    assert.equal(
      repairUnloadedToolCall(call, new Error("bad input"), tools),
      null
    );
  });

  it("does not route findTools to itself", () => {
    const finder = { ...call, toolName: "findTools" };
    assert.equal(
      repairUnloadedToolCall(
        finder,
        new NoSuchToolError({ toolName: "findTools" }),
        tools
      ),
      null
    );
  });
});
