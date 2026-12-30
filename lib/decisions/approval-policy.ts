import type { ApprovalMode } from "@/lib/decisions/types";
import type { MissionAction } from "@/lib/missions/rules";

// Payments, deletions, calls, meeting joins, and outbound sends follow the
// owner's approval mode. Other ordinary writes stay on their previous path.
export const APPROVAL_MODE_ACTIONS = [
  "delete",
  "join_meeting",
  "pay",
  "place_call",
  "send_followup",
  "send_outreach",
] as const satisfies readonly MissionAction[];

const APPROVAL_MODE_ACTION_SET = new Set<MissionAction>(APPROVAL_MODE_ACTIONS);

export function actionNeedsApprovalMode(action: MissionAction): boolean {
  return APPROVAL_MODE_ACTION_SET.has(action);
}

export function isOutboundSendAction(
  action: MissionAction | string | null | undefined
): boolean {
  return action === "send_followup" || action === "send_outreach";
}

export const APPROVAL_MODE_COPY: Record<
  ApprovalMode,
  { description: string; label: string }
> = {
  always_ask: {
    description:
      "Ask before payments, deletions, calls, meeting joins, and every outbound email, message, public post, or outreach.",
    label: "Always ask",
  },
  approve_for_me: {
    description:
      "Jev may approve a routine gated action. Critical actions, an uncertain safety check, and an unavailable check still ask the owner.",
    label: "Approve for me",
  },
  auto: {
    description:
      "Gated actions run when the injection guard is clear. An uncertain safety check holds the action.",
    label: "Auto mode",
  },
};

export const APPROVAL_MODE_DOCTRINE = `Payments, deletions, phone calls, meeting joins, and every outbound email, message, public post, and outreach follow the owner's approval mode:
- Always ask: each of those actions waits for the owner.
- Approve for me: Jev may approve a routine action. The critical blocklist runs first. An uncertain safety check, and a check that cannot run, wait for the owner.
- Auto: those actions run when the injection guard is clear. An uncertain safety check holds them.
Follow-up recaps from meetings and calls use the same modes after the verified-contact checks.`;
