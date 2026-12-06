import "server-only";

import type { ToolSet } from "ai";
import { DEFAULT_CHAT_MODEL } from "@/lib/ai/models";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { createMissionTools } from "@/lib/ai/tools/missions";
import { createTimerTools } from "@/lib/ai/tools/timers";
import { nativeMissionTools } from "@/lib/missions/native-tools";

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
  return {
    ...nativeMissionTools(userId, "UTC"),
    ...createTimerTools(userId, chatId),
    // Follow-ups that run over days are missions, so the event run can start one.
    ...createMissionTools(userId, { chatId, modelId: DEFAULT_CHAT_MODEL }),
    ...(await getAppsAgentTools(userId)),
  };
}
