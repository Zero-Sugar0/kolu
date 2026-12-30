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
      additionalProperties: false,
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
    assert.equal(definition?.parameters.additionalProperties, false);
    assert.equal(definition?.parameters.$schema, undefined);
    assert.equal(definition?.parameters.propertyNames, undefined);
  });

  it("drops keywords that make the first think request fail", () => {
    const [definition] = callToolDefinitions({
      timerSet: {
        description: "Set a reminder.",
        inputSchema: z.object({
          delaySeconds: z.number().int().min(1).max(60),
          kind: z.enum(["reminder", "check"]).catch("check"),
          note: z.string().min(1).max(20).nullable(),
          taskId: z.uuid(),
        }),
      },
    });
    assert.deepEqual(definition?.parameters, {
      additionalProperties: false,
      properties: {
        delaySeconds: { type: "integer" },
        kind: { enum: ["reminder", "check"], type: "string" },
        note: { type: "string" },
        taskId: { type: "string" },
      },
      required: ["delaySeconds", "kind", "note", "taskId"],
      type: "object",
    });
  });

  it("keeps additionalProperties closed for non-Google providers", () => {
    const [definition] = callToolDefinitions(
      {
        create_task: {
          description: "Create a task",
          inputSchema: z.object({
            meta: z.object({ title: z.string() }),
            tags: z.array(z.object({ name: z.string() })),
          }),
        },
      },
      { provider: "anthropic" }
    );
    assert.equal(definition?.parameters.additionalProperties, false);
    const meta = definition?.parameters.properties as {
      meta: { additionalProperties: boolean };
      tags: { items: { additionalProperties: boolean } };
    };
    assert.equal(meta.meta.additionalProperties, false);
    assert.equal(meta.tags.items.additionalProperties, false);
  });

  it("omits additionalProperties from every Google object schema", () => {
    const [definition] = callToolDefinitions(
      {
        create_task: {
          description: "Create a task",
          inputSchema: z.object({
            meta: z.object({ title: z.string() }),
            tags: z.array(z.object({ name: z.string() })),
          }),
        },
      },
      { provider: "google" }
    );
    assert.equal(
      JSON.stringify(definition?.parameters).includes("additionalProperties"),
      false
    );
    assert.equal(definition?.parameters.type, "object");
  });
});
