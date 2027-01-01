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

  // The daily check queues high-impact actions and never runs them.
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

// The daily check queues high-impact actions. This is not an approval mode, so it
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
  const files = fileNamesFromUnknown(payload);
  const base = `${name}: ${JSON.stringify(payload ?? {}).slice(0, 400)}`;
  return files.length > 0 ? `${base} Files: ${files.join(", ")}.` : base;
}

function fileNamesFromUnknown(payload: unknown): string[] {
  const names = new Set<string>();
  const visit = (value: unknown) => {
    if (
      typeof value === "string" &&
      /(?:^file:|stored-file:|\/api\/files\/)/.test(value)
    ) {
      const base = value.split("/").pop() ?? value;
      names.add(
        base.replace(
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/i,
          ""
        )
      );
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        visit(item);
      }
      return;
    }
    if (value && typeof value === "object") {
      for (const nested of Object.values(value)) {
        visit(nested);
      }
    }
  };
  visit(payload);
  return [...names];
}

export function asMissionRules(
  policy: BusinessPolicy
): Pick<MissionRules, "autoApprove"> {
  return { autoApprove: policy.autoApprove };
}
