import type { MissionAction } from "@/lib/missions/rules";
import {
  DEFAULT_BUSINESS_POLICY,
  evaluateBackgroundAction,
} from "@/lib/policy/rules";

export type EventToolDecision = "run" | "queue";

// Event runs use the shared workspace policy. Payments, deletions, calls and
// meeting joins always wait. Outreach follows the workspace autoApprove list.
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
