import { classifyToolCall, type MissionAction } from "@/lib/missions/rules";

export type EventToolDecision = "run" | "queue";

// Event runs act on their own. Only payments and deletions wait for the owner,
// as the mission rules say. Everything else runs now and is reported afterwards.
export function eventToolDecision(
  name: string,
  input: unknown
): { action: MissionAction; decision: EventToolDecision } {
  const action = classifyToolCall(name, input);
  return {
    action,
    decision: action === "pay" || action === "delete" ? "queue" : "run",
  };
}
