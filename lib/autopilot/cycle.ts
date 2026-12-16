// Decides which stage of the lead loop runs next, from the state of the autopilot. Pure, so the order
// of the loop is tested. The model is only called for the stage chosen here.

import type { LeadStage } from "@/lib/autopilot/prompts";
import type { AutopilotStatus } from "@/lib/autopilot/status";

export type CycleState = {
  // Leads that have an address and are not yet contacted, after the rules have been applied.
  contactable: number;
  // Leads found but not yet enriched (no verified address).
  unenriched: number;
  // Leads enriched but not yet scored.
  unscored: number;
};

export type CycleDecision =
  | { stage: LeadStage; why: string }
  | { stage: null; why: string };

// The order of the loop: find people when there are none, add contact details, score them, contact the
// qualified ones, check for replies, and adapt when the list is exhausted and little is answered.
export function nextStage(
  status: AutopilotStatus,
  state: CycleState,
  now: Date
): CycleDecision {
  if (status.status !== "active") {
    return { stage: null, why: `The autopilot is ${status.status}.` };
  }
  if (status.remaining === 0) {
    return { stage: null, why: "The target is reached." };
  }
  const dueChecks = status.nextChecks.filter(
    (check) => new Date(check.at).getTime() <= now.getTime()
  );
  if (dueChecks.length > 0) {
    return {
      stage: "check_replies",
      why: `${dueChecks.length} message(s) are due a check.`,
    };
  }
  if (state.unenriched > 0) {
    return {
      stage: "enrich",
      why: `${state.unenriched} lead(s) need contact details.`,
    };
  }
  if (state.unscored > 0) {
    return { stage: "score", why: `${state.unscored} lead(s) need scoring.` };
  }
  if (state.contactable > 0) {
    return {
      stage: "outreach",
      why: `${state.contactable} qualified lead(s) are ready to contact.`,
    };
  }
  const replyRate = status.sent > 0 ? status.replies / status.sent : 0;
  if (status.sent > 0 && replyRate < 0.1) {
    return {
      stage: "adapt",
      why: "Few leads have answered. Propose a change.",
    };
  }
  return {
    stage: "discover",
    why: `${status.remaining} more lead(s) are needed.`,
  };
}
