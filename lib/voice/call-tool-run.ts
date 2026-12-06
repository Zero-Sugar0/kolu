import type { ToolSet } from "ai";
import type { z } from "zod";

// Runs one function the agent asked for and returns text it can read aloud.
// Pure apart from the tool it runs, so the checks can be tested directly.
const MAX_RESULT_CHARS = 4000;

// Runs one function the agent asked for and returns text it can read aloud.
export async function runTool(
  tools: ToolSet,
  callId: string,
  name: string,
  rawArguments: string
): Promise<string> {
  const target = tools[name];
  if (!target?.execute) {
    return "There is no such function.";
  }
  let parsed: unknown = {};
  try {
    parsed = rawArguments.trim() ? JSON.parse(rawArguments) : {};
  } catch {
    return "The details were not in the right form. Ask the caller again.";
  }
  const schema = (target as { inputSchema?: unknown }).inputSchema;
  if (schema && typeof schema === "object" && "safeParse" in schema) {
    const checked = (schema as z.ZodType).safeParse(parsed);
    if (!checked.success) {
      return "Some details are missing or wrong. Ask the caller for them.";
    }
    parsed = checked.data;
  }
  try {
    const options = {
      context: {},
      messages: [],
      toolCallId: `voice-${callId}`,
    };
    const result = await target.execute(parsed as never, options as never);
    const text =
      typeof result === "string" ? result : JSON.stringify(result ?? {});
    return text.slice(0, MAX_RESULT_CHARS);
  } catch (error) {
    console.error(
      "[voice] call tool failed",
      name,
      error instanceof Error ? error.name : "UnknownError"
    );
    return "That did not work. Tell the caller you will pass it on.";
  }
}
