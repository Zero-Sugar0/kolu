import "server-only";

import type { ToolSet } from "ai";
import { unattendedModelId } from "@/lib/ai/models";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { createCalendarTools } from "@/lib/ai/tools/calendar";
import { createMissionTools } from "@/lib/ai/tools/missions";
import { createTimerTools } from "@/lib/ai/tools/timers";
import { getUserTimeZone } from "@/lib/business/store";
import { isDecisionsEnabled } from "@/lib/decisions/config";
import {
  shouldAutoApproveQueuedAction,
  shouldHoldForSafety,
} from "@/lib/decisions/enforce";
import { unifiedApprovalDecision } from "@/lib/decisions/unified";
import { nativeMissionTools } from "@/lib/missions/native-tools";
import { createApproval } from "@/lib/missions/store";
import { gateBackgroundTools } from "@/lib/policy/gate";
import { actionIdempotencyKey } from "@/lib/policy/hash";
import {
  approvalReason,
  approvalSummary,
  evaluateBackgroundAction,
} from "@/lib/policy/rules";
import { loadBusinessPolicy } from "@/lib/policy/store";

// The tools an event run can use. Every executable tool is gated in code
// against the workspace autonomy policy, including native calls and meetings.
export async function buildEventTools({
  userId,
  chatId,
  userRequest,
}: {
  userId: string;
  chatId: string;
  userRequest?: string | null;
}): Promise<ToolSet> {
  const savedZone = (await getUserTimeZone(userId)) ?? undefined;
  const timeZone = savedZone ?? "UTC";
  const tools: ToolSet = {
    ...nativeMissionTools(userId, timeZone),
    ...createTimerTools(userId, chatId, savedZone),
    ...createCalendarTools(userId, { chatId, timeZone: savedZone }),
    ...createMissionTools(userId, { chatId, modelId: unattendedModelId() }),
    ...(await getAppsAgentTools(userId)),
  };
  return gateBackgroundTools(tools, {
    chatId,
    surface: "event",
    userId,
    userRequest,
  });
}

// Sub-agents still wrap tools one at a time. queueAlways forces a call or
// meeting join to wait even if a future policy would run it.
export function gateEventTool(
  userId: string,
  chatId: string | null,
  name: string,
  definition: unknown,
  queueAlways = false
): ToolSet[string] {
  const original = definition as ToolSet[string] & {
    execute?: (input: unknown, options: unknown) => Promise<unknown>;
  };
  return {
    ...original,
    execute: async (input: unknown, options: unknown) => {
      const policy = await loadBusinessPolicy(userId);
      const evaluated = evaluateBackgroundAction({
        name,
        payload: input,
        policy,
        surface: "event",
      });
      const enforce = {
        action: evaluated.action,
        chatId,
        name,
        payload: input,
        userId,
      };
      const run = original.execute;
      if (!run) {
        return;
      }
      if (isDecisionsEnabled()) {
        const unified = await unifiedApprovalDecision(enforce);
        if (unified.allow) {
          return run(input, options);
        }
      } else if (queueAlways) {
        // Legacy subagent calls and meeting joins wait when decisions are off.
      } else if (evaluated.decision === "run") {
        if (!(await shouldHoldForSafety(enforce))) {
          return run(input, options);
        }
      } else if (
        !queueAlways &&
        (await shouldAutoApproveQueuedAction(enforce))
      ) {
        return run(input, options);
      }
      const approval = await createApproval({
        action: evaluated.action,
        idempotencyKey: actionIdempotencyKey({
          name,
          payload: input,
          scope: chatId ?? userId,
          surface: "event",
        }),
        missionId: null,
        payload: { chatId, input, surface: "event", toolName: name },
        reason: approvalReason({
          action: evaluated.action,
          name,
          surface: "event",
        }),
        summary: approvalSummary(name, input),
        userId,
      });
      return {
        approvalId: approval.id,
        note: "Queued for the owner's approval. Do not retry this action.",
        status: "queued_for_approval",
      };
    },
  } as ToolSet[string];
}
