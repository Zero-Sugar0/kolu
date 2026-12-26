// Workspace autonomy rules and the decision every background agent uses.
// Pure: no database, so the tests lock the policy without a server.

import {
  ACTION_CLASS,
  autonomyFor,
  DEFAULT_MISSION_RULES,
  type MissionAction,
  type MissionRules,
  parseMissionRules,
  type QuietHours,
} from "@/lib/missions/rules";
import { classifyBackgroundTool } from "@/lib/policy/classify";
import type { BackgroundSurface } from "@/lib/policy/surfaces";

export type BusinessPolicy = {
  autoApprove: MissionAction[];
  quietHours: QuietHours | null;
};

export const DEFAULT_BUSINESS_POLICY: BusinessPolicy = {
  autoApprove: [...DEFAULT_MISSION_RULES.autoApprove],
  quietHours: null,
};

export type ActionDecision = "run" | "queue";

export type EvaluatedAction = {
  action: MissionAction;
  autonomy: ReturnType<typeof autonomyFor>;
  decision: ActionDecision;
};

const DAILY_CHECK_BLOCKED: ReadonlySet<MissionAction> = new Set([
  "book_meeting",
  "commit_terms",
  "delete",
  "join_meeting",
  "pay",
  "place_call",
  "send_followup",
  "send_outreach",
]);

export function parseBusinessPolicy(input: unknown): BusinessPolicy {
  const parsed = parseMissionRules({
    ...DEFAULT_MISSION_RULES,
    ...(input && typeof input === "object" ? input : {}),
  });
  return {
    autoApprove: parsed.autoApprove,
    quietHours: parsed.quietHours,
  };
}

export function evaluateBackgroundAction(input: {
  name: string;
  payload: unknown;
  policy: Pick<BusinessPolicy, "autoApprove">;
  surface: BackgroundSurface;
}): EvaluatedAction {
  const action = classifyBackgroundTool(input.name, input.payload);
  const autonomy = autonomyFor(action, input.policy);

  // The daily check is read-only. Any high-impact action is queued, never run.
  if (input.surface === "daily-check" && DAILY_CHECK_BLOCKED.has(action)) {
    return { action, autonomy: "confirm", decision: "queue" };
  }

  if (autonomy === "auto") {
    return { action, autonomy, decision: "run" };
  }
  return { action, autonomy, decision: "queue" };
}

export function alwaysAsks(action: MissionAction): boolean {
  return ACTION_CLASS[action] === "confirm";
}

// The daily check is a read-only surface. This is not an approval mode, so it
// still blocks high-impact actions when decisions are on or off.
export function dailyCheckBlocks(
  surface: BackgroundSurface,
  action: MissionAction
): boolean {
  return surface === "daily-check" && DAILY_CHECK_BLOCKED.has(action);
}

// When decisions are on, the owner's approval mode is the only approval
// decision. When they are off, the previous background policy applies.
// The daily-check block is a surface restriction, not an approval mode.
export function backgroundActionMayRun(input: {
  dailyCheckBlocked: boolean;
  decisionsEnabled: boolean;
  held: boolean;
  legacyDecision: ActionDecision;
  legacyLifted: boolean;
  unifiedAllow: boolean;
}): boolean {
  if (input.dailyCheckBlocked) {
    return false;
  }
  if (input.decisionsEnabled) {
    return input.unifiedAllow;
  }
  if (input.held) {
    return false;
  }
  return input.legacyDecision === "run" || input.legacyLifted;
}

export function approvalReason(input: {
  action: MissionAction;
  name: string;
  surface: BackgroundSurface;
}): string {
  const surfaceLabel: Record<BackgroundSurface, string> = {
    autopilot: "Autopilot",
    channel: "A channel conversation",
    "daily-check": "The daily check",
    event: "An app event",
    mission: "A mission",
    recipe: "A business recipe",
    timer: "A timer check",
  };
  return `${surfaceLabel[input.surface]} asked to ${input.action.replaceAll("_", " ")} with ${input.name}. This waits for the owner.`;
}

export function approvalSummary(name: string, payload: unknown): string {
  return `${name}: ${JSON.stringify(payload ?? {}).slice(0, 400)}`;
}

export function asMissionRules(
  policy: BusinessPolicy
): Pick<MissionRules, "autoApprove"> {
  return { autoApprove: policy.autoApprove };
}
