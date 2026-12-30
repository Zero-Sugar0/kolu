import type { MeetingAction } from "@/lib/db/schema";

// Tool names that change something outside Yed (sending, creating, deleting).
// Repeating one of these with the same arguments would do it twice.
const MUTATING =
  /(^|_)(send|create|delete|remove|update|reply|post|add|pay|cancel|book|submit|upload|forward|invite|schedule|charge|refund|transfer|archive|close)(_|$)/i;

// CamelCase native tools whose verbs are not split by underscores.
const MUTATING_NATIVE = new Set([
  "notifyOwner",
  "share_meeting_media",
  "timerSet",
  "updateTask",
  "editMemoryFile",
  "writeMemoryFile",
]);

export function isMutatingTool(name: string): boolean {
  return MUTATING.test(name) || MUTATING_NATIVE.has(name);
}

export function argsKey(input: unknown): string {
  return JSON.stringify(input ?? {}) ?? "{}";
}

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export function summarizeResult(result: unknown): string {
  try {
    return clip(JSON.stringify(result) ?? "", 500);
  } catch {
    return "(result could not be read)";
  }
}

// Composio reports a failed call as successful: false or with an error field.
export function isFailedResult(result: unknown): boolean {
  if (!result || typeof result !== "object") {
    return false;
  }
  const record = result as Record<string, unknown>;
  if (record.successful === false) {
    return true;
  }
  return (
    record.error !== undefined &&
    record.error !== null &&
    record.error !== false &&
    record.error !== ""
  );
}

export function findDoneAction(
  actions: MeetingAction[],
  name: string,
  args: string
): MeetingAction | undefined {
  return actions.find((a) => a.ok && a.name === name && a.args === args);
}

// Shown to the agent on every reply, as the record of what really happened.
export function actionsSummary(actions: MeetingAction[]): string {
  if (actions.length === 0) {
    return "";
  }
  const lines = actions
    .slice(-30)
    .map(
      (a) =>
        `- ${a.at} ${a.name}(${clip(a.args, 200)}): ${a.ok ? "done" : "FAILED"}. Result: ${a.result}`
    );
  return [
    "Actions already taken in this meeting. These records are what really happened, so trust them over your memory of the conversation.",
    "Do not repeat an action listed as done unless the owner asks for it again. If an action is listed as FAILED, say so plainly and do not claim it worked.",
    ...lines,
  ].join("\n");
}
