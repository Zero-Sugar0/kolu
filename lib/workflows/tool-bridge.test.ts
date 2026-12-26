import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ToolSet } from "ai";
import {
  bridgeToolManifest,
  settleToolOutput,
  type ToolManifestEntry,
} from "./tool-bridge";

type ExecutableTool = {
  execute?: (input: unknown, options: unknown) => PromiseLike<unknown>;
};

function runTool(tools: ToolSet, input: unknown, toolCallId: string) {
  const target = tools.echo as ExecutableTool;
  return target.execute?.(input, { messages: [], toolCallId });
}

const manifest: ToolManifestEntry[] = [
  {
    description: "Echo a value.",
    inputSchema: {
      properties: { value: { type: "string" } },
      required: ["value"],
      type: "object",
    },
    name: "echo",
  },
];

describe("bridgeToolManifest", () => {
  it("keeps names, descriptions and JSON schemas", () => {
    const tools = bridgeToolManifest(manifest, async () => ({
      modelOutput: null,
      output: null,
    }));
    assert.equal(tools.echo?.description, "Echo a value.");
    const schema = (tools.echo?.inputSchema as { jsonSchema: unknown })
      .jsonSchema;
    assert.deepEqual(schema, manifest[0]?.inputSchema);
  });

  it("runs the step with the tool name, call id and input", async () => {
    const calls: unknown[] = [];
    const tools = bridgeToolManifest(manifest, (args) => {
      calls.push(args);
      return Promise.resolve({
        modelOutput: null,
        output: { echoed: args.input },
      });
    });
    const output = await runTool(tools, { value: "hi" }, "call-1");
    assert.deepEqual(calls, [
      { input: { value: "hi" }, toolCallId: "call-1", toolName: "echo" },
    ]);
    assert.deepEqual(output, { echoed: { value: "hi" } });
  });

  it("uses the tool's own model output when the step returns one", async () => {
    const tools = bridgeToolManifest(manifest, async () => ({
      modelOutput: { type: "text", value: "summary only" },
      output: { long: "full result" },
    }));
    await runTool(tools, { value: "x" }, "call-2");
    const modelOutput = tools.echo?.toModelOutput?.({
      input: { value: "x" },
      output: { long: "full result" },
      toolCallId: "call-2",
    } as never);
    assert.deepEqual(modelOutput, { type: "text", value: "summary only" });
  });

  it("leaves a client-only tool without execute, so the turn can wait", () => {
    const tools = bridgeToolManifest(
      [
        {
          clientOnly: true,
          description: "Ask the owner.",
          inputSchema: { properties: {}, type: "object" },
          name: "askQuestionnaire",
        },
      ],
      async () => ({ modelOutput: null, output: null })
    );
    assert.equal(
      (tools.askQuestionnaire as { execute?: unknown } | undefined)?.execute,
      undefined
    );
  });

  it("falls back to a JSON model output when the step has none", async () => {
    const tools = bridgeToolManifest(manifest, async () => ({
      modelOutput: null,
      output: { ok: true },
    }));
    await runTool(tools, { value: "x" }, "call-3");
    const modelOutput = tools.echo?.toModelOutput?.({
      input: { value: "x" },
      output: { ok: true },
      toolCallId: "call-3",
    } as never);
    assert.deepEqual(modelOutput, { type: "json", value: { ok: true } });
  });
});

describe("settleToolOutput", () => {
  it("returns plain values and resolved promises unchanged", async () => {
    assert.equal(await settleToolOutput(3), 3);
    assert.equal(await settleToolOutput(Promise.resolve("a")), "a");
  });

  it("drains an async generator to its last value", async () => {
    const items = ["first", "last"];
    const iterable = {
      [Symbol.asyncIterator]() {
        let index = 0;
        return {
          next: () => {
            const value = items[index];
            index += 1;
            return Promise.resolve(
              value === undefined
                ? { done: true, value: undefined }
                : { done: false, value }
            );
          },
        };
      },
    };
    assert.equal(await settleToolOutput(iterable), "last");
  });
});

describe("settleToolOutput progress", () => {
  it("reports each yielded value before the last one is returned", async () => {
    function* progress() {
      yield "first";
      yield "second";
    }
    // A sync generator would not exercise the async path, so use an async one.
    const asyncProgress = async function* () {
      yield* progress();
    };
    const seen: unknown[] = [];
    const last = await settleToolOutput(asyncProgress(), (item) =>
      seen.push(item)
    );
    assert.deepEqual(seen, ["first", "second"]);
    assert.equal(last, "second");
  });
});
