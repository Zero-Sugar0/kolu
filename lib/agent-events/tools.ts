import "server-only";

import type { ToolSet } from "ai";
import { eventToolDecision } from "@/lib/agent-events/gate";
import { DEFAULT_CHAT_MODEL } from "@/lib/ai/models";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { createCalendarTools } from "@/lib/ai/tools/calendar";
import { createMissionTools } from "@/lib/ai/tools/missions";
import { createTimerTools } from "@/lib/ai/tools/timers";
import { nativeMissionTools } from "@/lib/missions/native-tools";
import { createApproval } from "@/lib/missions/store";

// The tools an event run can use. It acts on its own, so it gets the same
// working tools as a chat, minus the ones that spend money (purchases) and the
// ones that stream into the chat window (documents, charts). Purchases always
// wait for the user.
export async function buildEventTools({
  userId,
  chatId,
}: {
  userId: string;
  chatId: string;
}): Promise<ToolSet> {
  const appTools = await getAppsAgentTools(userId);
  const gatedAppTools: ToolSet = {};
  for (const [name, definition] of Object.entries(appTools)) {
    gatedAppTools[name] = gateEventTool(userId, chatId, name, definition);
  }
  return {
    ...nativeMissionTools(userId, "UTC"),
    ...createTimerTools(userId, chatId),
    ...createCalendarTools(userId, { chatId }),
    // Follow-ups that run over days are missions, so the event run can start one.
    ...createMissionTools(userId, { chatId, modelId: DEFAULT_CHAT_MODEL }),
    ...gatedAppTools,
  };
}

// Runs routine app actions at once. A payment or deletion is queued instead, and
// the owner's approval carries it out once (see decideMissionApproval). A tool
// with queueAlways (a call, a meeting join) is queued every time.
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
      const { action, decision } = eventToolDecision(name, input);
      if ((decision === "run" && !queueAlways) || !original.execute) {
        return original.execute?.(input, options);
      }
      const approval = await createApproval({
        action,
        missionId: null,
        payload: { chatId, input, toolName: name },
        reason: `Your app event for "${name}" asked for this while you were away.`,
        summary: `${name}: ${JSON.stringify(input).slice(0, 400)}`,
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
