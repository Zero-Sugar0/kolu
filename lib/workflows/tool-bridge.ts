// Turns a serializable tool manifest into AI SDK tools for a durable agent.
//
// A workflow function cannot hold closures such as a tool that captured a
// user's id or a live stream, so the chat tools cannot be passed in as they
// are. Instead the workflow gets a manifest (name, description, JSON schema)
// and each tool's execute calls one step, which rebuilds the real tool and
// runs it. This file has no runtime dependencies, so the bridge can be tested
// on its own.

import { jsonSchema, type ToolSet, tool } from "ai";

// A plain JSON Schema object, so the manifest can cross the workflow boundary.
export type ToolManifestEntry = {
  // A tool with no execute waits for the owner, such as askQuestionnaire.
  clientOnly?: boolean;
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
};

// What a tool step hands back to the workflow. modelOutput is the result of the
// tool's own toModelOutput (or null when the tool has none), so the model sees
// the same compact form it would see without durability.
export type ToolStepResult = {
  output: unknown;
  modelOutput: unknown | null;
};

export type ToolStepRunner = (args: {
  toolName: string;
  toolCallId: string;
  input: unknown;
}) => Promise<ToolStepResult>;

function isAsyncIterable(value: unknown): value is AsyncIterable<unknown> {
  return (
    value !== null && typeof value === "object" && Symbol.asyncIterator in value
  );
}

// A tool's execute may return a value, a promise, or an async generator of
// preliminary results. A step can only return one value, so the generator is
// drained and its last value is the output.
export async function settleToolOutput(
  value: unknown,
  onPreliminary?: (item: unknown) => void
): Promise<unknown> {
  if (isAsyncIterable(value)) {
    let last: unknown;
    for await (const item of value) {
      last = item;
      onPreliminary?.(item);
    }
    return last;
  }
  return await value;
}

export function bridgeToolManifest(
  manifest: ToolManifestEntry[],
  runStep: ToolStepRunner
): ToolSet {
  // Model outputs are recorded by tool call id during execute and read back by
  // toModelOutput, which the SDK calls right after execute for the same call.
  const modelOutputs = new Map<string, unknown>();
  const tools: ToolSet = {};

  for (const entry of manifest) {
    // Client-only tools must stay without execute, or the durable run would
    // "finish" them with an error and the chat would keep asking again.
    if (entry.clientOnly) {
      tools[entry.name] = tool({
        description: entry.description,
        inputSchema: jsonSchema(entry.inputSchema as never),
      });
      continue;
    }
    tools[entry.name] = tool({
      description: entry.description,
      execute: async (input, { toolCallId }) => {
        const result = await runStep({
          input,
          toolCallId,
          toolName: entry.name,
        });
        if (result.modelOutput !== null && result.modelOutput !== undefined) {
          modelOutputs.set(toolCallId, result.modelOutput);
        }
        return result.output;
      },
      inputSchema: jsonSchema(entry.inputSchema as never),
      toModelOutput: ({ output, toolCallId }) => {
        if (modelOutputs.has(toolCallId)) {
          return modelOutputs.get(toolCallId) as never;
        }
        return { type: "json", value: (output ?? null) as never };
      },
    });
  }

  return tools;
}
