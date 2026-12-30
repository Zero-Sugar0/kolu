import type { MissionAction } from "@/lib/missions/rules";
import {
  DEFAULT_BUSINESS_POLICY,
  evaluateBackgroundAction,
} from "@/lib/policy/rules";

export type EventToolDecision = "run" | "queue";

// Event runs use the shared workspace policy when decisions are off.
// Payments, deletions, calls and meeting joins always wait. Sends and other
// ordinary writes run on this legacy path. When decisions are on,
// unifiedApprovalDecision applies the owner's mode to sends as well.
export function eventToolDecision(
  name: string,
  input: unknown,
  policy = DEFAULT_BUSINESS_POLICY
): { action: MissionAction; decision: EventToolDecision } {
  const evaluated = evaluateBackgroundAction({
    name,
    payload: input,
    policy,
    surface: "event",
  });
  return { action: evaluated.action, decision: evaluated.decision };
}
