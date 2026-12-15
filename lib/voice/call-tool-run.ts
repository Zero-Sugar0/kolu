import type { ToolSet } from "ai";
import type { z } from "zod";
import { withTimeout } from "@/lib/tools/with-timeout";

// Runs one function the agent asked for and returns text it can read aloud.
// Pure apart from the tool it runs, so the checks can be tested directly.
const MAX_RESULT_CHARS = 4000;

// A tool that has not answered in time gives the agent a line to say, so the call or the
// meeting keeps going. Calls and meetings both use this runner.
export const TOOL_TIMEOUT_MS = 15_000;
const TIMED_OUT = Symbol("timed-out");
const TOOL_TIMEOUT_MESSAGE =
  "That is taking too long. Say you are still checking.";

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
    return "The details were not in the right form. Ask again.";
  }
  const schema = (target as { inputSchema?: unknown }).inputSchema;
  if (schema && typeof schema === "object" && "safeParse" in schema) {
    const checked = (schema as z.ZodType).safeParse(parsed);
    if (!checked.success) {
      return "Some details are missing or wrong. Ask for them again.";
    }
    parsed = checked.data;
  }
  try {
    const options = {
      context: {},
      messages: [],
      toolCallId: `voice-${callId}`,
    };
    const result = await withTimeout<unknown>(
      Promise.resolve(target.execute(parsed as never, options as never)),
      TOOL_TIMEOUT_MS,
      TIMED_OUT
    );
    if (result === TIMED_OUT) {
      console.error("[voice] tool timed out", name);
      return TOOL_TIMEOUT_MESSAGE;
    }
    const text =
      typeof result === "string" ? result : JSON.stringify(result ?? {});
    return text.slice(0, MAX_RESULT_CHARS);
  } catch (error) {
    console.error(
      "[voice] call tool failed",
      name,
      error instanceof Error ? error.name : "UnknownError"
    );
    return "That did not work. Say you will pass it on.";
  }
}
