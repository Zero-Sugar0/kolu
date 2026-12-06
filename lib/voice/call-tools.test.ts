import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ToolSet } from "ai";
import { tool } from "ai";
import { z } from "zod";
import { runTool } from "@/lib/voice/call-tool-run";

// The runner's own checks. Tools are stubbed, so no database or Composio call is made.
const tools: ToolSet = {
  echo: tool({
    description: "Echo back the text",
    execute: async (input: { text: string }) => ({ text: input.text }),
    inputSchema: z.object({ text: z.string().min(1) }),
  }),
  large: tool({
    description: "Return a large result",
    execute: async () => "x".repeat(10_000),
    inputSchema: z.object({}),
  }),
};
const CALL_ID = "00000000-0000-4000-8000-000000000001";

describe("runTool", () => {
  it("refuses a function that does not exist", async () => {
    assert.equal(
      await runTool(tools, CALL_ID, "nope", "{}"),
      "There is no such function."
    );
  });

  it("asks again when the details are not valid JSON", async () => {
    assert.match(
      await runTool(tools, CALL_ID, "echo", "{not json"),
      /not in the right form/
    );
  });

  it("asks for missing details instead of running the tool", async () => {
    assert.match(
      await runTool(tools, CALL_ID, "echo", "{}"),
      /missing or wrong/
    );
  });

  it("runs the tool with checked details and returns its result", async () => {
    assert.equal(
      await runTool(tools, CALL_ID, "echo", '{"text":"hi"}'),
      '{"text":"hi"}'
    );
  });

  it("caps a large result", async () => {
    assert.equal((await runTool(tools, CALL_ID, "large", "{}")).length, 4000);
  });
});
