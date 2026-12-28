import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { z } from "zod";
import { callToolDefinitions } from "@/lib/voice/call-tool-schema";

describe("callToolDefinitions", () => {
  it("turns a zod schema into an object with properties", () => {
    const [definition] = callToolDefinitions({
      create_task: {
        description: "Create a task",
        inputSchema: z.object({ title: z.string() }),
      },
    });
    assert.equal(definition?.name, "create_task");
    assert.equal(definition?.parameters.type, "object");
    assert.ok(definition?.parameters.properties);
  });

  it("drops names the voice API would refuse", () => {
    const definitions = callToolDefinitions({
      "bad name": { inputSchema: z.object({}) },
      GOOD_NAME: { inputSchema: z.object({}) },
    });
    assert.deepEqual(
      definitions.map((item) => item.name),
      ["GOOD_NAME"]
    );
  });

  it("keeps descriptions within the limit", () => {
    const [definition] = callToolDefinitions({
      long: { description: "x".repeat(5000), inputSchema: z.object({}) },
    });
    assert.ok((definition?.description.length ?? 0) <= 900);
  });

  it("falls back to an empty object when the schema is unknown", () => {
    const [definition] = callToolDefinitions({
      plain: { inputSchema: undefined },
    });
    assert.deepEqual(definition?.parameters, {
      properties: {},
      type: "object",
    });
  });

  it("gives a loose record schema an object properties map for Deepgram", () => {
    const [definition] = callToolDefinitions({
      calculate: {
        description: "Do exact arithmetic.",
        inputSchema: z.record(z.string(), z.unknown()),
      },
    });
    assert.equal(definition?.parameters.type, "object");
    assert.equal(typeof definition?.parameters.properties, "object");
    assert.equal(definition?.parameters.$schema, undefined);
  });
});
