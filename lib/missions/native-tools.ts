import "server-only";

import type { ToolSet } from "ai";
import { createApprovalTools } from "@/lib/ai/tools/approvals";
import { createBusinessTools } from "@/lib/ai/tools/business";
import { createCalendarTools } from "@/lib/ai/tools/calendar";
import {
  CHUSKY_ENABLED,
  createChuskyTools,
} from "@/lib/ai/tools/chuskybrowser/for-user";
import { createComputerTools } from "@/lib/ai/tools/computer";
import { createConversationTools } from "@/lib/ai/tools/conversations";
import { createFollowupTools } from "@/lib/ai/tools/followups";
import { createForgeTools } from "@/lib/ai/tools/forge";
import { createRoutedForgeTools } from "@/lib/ai/tools/forge-routed";
import { createKnowledgeTools } from "@/lib/ai/tools/knowledge";
import { createMeetingTools } from "@/lib/ai/tools/meetings";
import { createMemoryFileTools } from "@/lib/ai/tools/memory-files";
import { createOwnerNotifyTools } from "@/lib/ai/tools/owner-notify";
import { createReachTools } from "@/lib/ai/tools/reach";
import { createReportTools } from "@/lib/ai/tools/report";
import { createSandboxTools } from "@/lib/ai/tools/sandbox";
import { createVoiceCallTools } from "@/lib/ai/tools/voice-calls";
import { withStoredFileRefs } from "@/lib/files/body-files";
import { createDocumentFileTools } from "@/lib/files/document-tools";
import { forgeEnabled } from "@/lib/forge/sdk";
import { reachEnabled } from "@/lib/reach/sdk";

// The autonomous tool set: the owner's business, memory, reports, the agent's own
// sandbox and computer, meetings, calls, the browser, Forge, and Reach.
// Missions and event runs both draw from here, so an agent that acts on its own
// can do what the chat can. Timers, missions and subagents stay out: they need a
// chat or schedule themselves. Purchases are gated in classifyNativeTool, not
// removed.
export function nativeMissionTools(
  userId: string,
  timeZone: string,
  missionId?: string | null
): ToolSet {
  return withStoredFileRefs(
    {
      ...createDocumentFileTools({ userId }),
      ...createBusinessTools(userId, timeZone),
      ...createCalendarTools(userId, { timeZone }),
      ...createComputerTools(userId),
      ...createMemoryFileTools(userId),
      ...createFollowupTools(userId),
      ...createMeetingTools(userId),
      ...createReportTools(userId),
      ...createSandboxTools(userId),
      ...createVoiceCallTools(userId),
      ...createKnowledgeTools(userId),
      ...createConversationTools(userId),
      ...createApprovalTools(userId, missionId),
      ...createOwnerNotifyTools(userId),
      ...(CHUSKY_ENABLED() ? createChuskyTools(userId) : {}),
      ...(forgeEnabled()
        ? { ...createForgeTools({ userId }), ...createRoutedForgeTools(userId) }
        : {}),
      ...(reachEnabled() ? createReachTools(userId) : {}),
    } as ToolSet,
    userId
  );
}
