import "server-only";

import type { ToolSet } from "ai";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { createBusinessTools } from "@/lib/ai/tools/business";
import { createComputerTools } from "@/lib/ai/tools/computer";
import { createMemoryFileTools } from "@/lib/ai/tools/memory-files";
import { createReportTools } from "@/lib/ai/tools/report";
import { createSandboxTools } from "@/lib/ai/tools/sandbox";
import { createTimerTools } from "@/lib/ai/tools/timers";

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
    ...createBusinessTools(userId),
    ...createMemoryFileTools(userId),
    ...createReportTools(userId),
    ...createSandboxTools(userId),
    ...createComputerTools(userId),
    ...createTimerTools(userId, chatId),
    ...(await getAppsAgentTools(userId)),
  };
}
