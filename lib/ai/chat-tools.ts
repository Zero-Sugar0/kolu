import "server-only";

import type { ToolSet, UIMessageStreamWriter } from "ai";
import type { Session } from "next-auth";
import type { UserType } from "@/app/(auth)/auth";
import { toolsForUserType } from "@/lib/ai/guest-tools";
import type { SubagentProviderOptions } from "@/lib/ai/subagents/agents";
import { createApprovalTools } from "@/lib/ai/tools/approvals";
import { createAutopilotTools } from "@/lib/ai/tools/autopilot";
import { createBusinessTools } from "@/lib/ai/tools/business";
import { calculateTool } from "@/lib/ai/tools/calculate";
import { createCalendarTools } from "@/lib/ai/tools/calendar";
import {
  CHUSKY_ENABLED,
  createChuskyTools,
} from "@/lib/ai/tools/chuskybrowser/for-user";
import { createConversationTools } from "@/lib/ai/tools/conversations";
import { createDocument } from "@/lib/ai/tools/create-document";
import { createDashboardTools } from "@/lib/ai/tools/dashboard";
import { editDocument } from "@/lib/ai/tools/edit-document";
import { createFollowupTools } from "@/lib/ai/tools/followups";
import { createForgeTools } from "@/lib/ai/tools/forge";
import { createRoutedForgeTools } from "@/lib/ai/tools/forge-routed";
import { getWeather } from "@/lib/ai/tools/get-weather";
import { createKnowledgeTools } from "@/lib/ai/tools/knowledge";
import { createMeetingTools } from "@/lib/ai/tools/meetings";
import { createMemoryFileTools } from "@/lib/ai/tools/memory-files";
import { createMissionTools } from "@/lib/ai/tools/missions";
import {
  createSpreadsheetTool,
  createWordDocumentTool,
} from "@/lib/ai/tools/office-document";
import { createActivityTools } from "@/lib/ai/tools/owner-activity";
import { createContactTools } from "@/lib/ai/tools/owner-contacts";
import { createLibraryTools } from "@/lib/ai/tools/owner-library";
import { createOwnerNotifyTools } from "@/lib/ai/tools/owner-notify";
import { createPageTools } from "@/lib/ai/tools/page";
import { createPdfDocumentTool } from "@/lib/ai/tools/pdf-document";
import { askQuestionnaireTool } from "@/lib/ai/tools/questionnaire";
import { createReachTools } from "@/lib/ai/tools/reach";
import { createReportTools } from "@/lib/ai/tools/report";
import { requestSuggestions } from "@/lib/ai/tools/request-suggestions";
import { createSandboxTools } from "@/lib/ai/tools/sandbox";
import { createSendFileTool } from "@/lib/ai/tools/send-file";
import { sheetSetCells } from "@/lib/ai/tools/sheet-cells";
import {
  findSkillTool,
  listSkillsTool,
  loadSkillTool,
  readSkillResourceTool,
} from "@/lib/ai/tools/skills";
import { createSubagentTools } from "@/lib/ai/tools/subagents";
import { createTimerTools } from "@/lib/ai/tools/timers";
import { updateDocument } from "@/lib/ai/tools/update-document";
import { renderChart, renderDiagram } from "@/lib/ai/tools/visualizations";
import { createVoiceCallTools } from "@/lib/ai/tools/voice-calls";
import { createWebTools } from "@/lib/ai/tools/web";
import { withStoredFileRefs } from "@/lib/files/body-files";
import { forgeEnabled } from "@/lib/forge/sdk";
import { createProactiveTools } from "@/lib/proactive/tools";
import { reachEnabled } from "@/lib/reach/sdk";
import { withSkillGate } from "@/lib/skills/gate";
import { rememberSkill } from "@/lib/skills/loaded-store";
import { tinyfishEnabled } from "@/lib/tinyfish/client";
import type { ChatMessage } from "@/lib/types";

// Everything a tool needs to be rebuilt from scratch. It must stay
// JSON-serializable, because a durable run passes it into its steps.
export type ChatToolContext = {
  chatId: string;
  // A turn from a text channel (Telegram, Slack and the rest). It gets the
  // event tools the channel agent has, on top of the chat tools.
  channel?: boolean;
  // Current system instructions, including any pre-loaded skill body.
  instructions?: string;
  includeChusky: boolean;
  modelId: string;
  providerOptions: SubagentProviderOptions;
  supportsTools: boolean;
  timeZone?: string;
  userId: string;
  userType: UserType;
};

// The registry for one chat turn. The legacy route passes its live stream as
// dataStream; a durable step passes an adapter over the run's writable.
export function buildChatTools({
  apps,
  context,
  dataStream,
  session,
}: {
  apps: ToolSet;
  context: ChatToolContext;
  dataStream: UIMessageStreamWriter<ChatMessage>;
  session: Session;
}): ToolSet {
  const { chatId, modelId, providerOptions, supportsTools, timeZone, userId } =
    context;

  const tools: ToolSet = {
    createDocument: createDocument({ dataStream, modelId, session }),
    createPdfDocument: createPdfDocumentTool({ dataStream, userId }),
    createSpreadsheet: createSpreadsheetTool({ dataStream, userId }),
    createWordDocument: createWordDocumentTool({ dataStream, userId }),
    editDocument: editDocument({ dataStream, session }),
    sendFile: createSendFileTool({ dataStream, userId }),
    sheetSetCells: sheetSetCells({ dataStream, session }),
    ...createKnowledgeTools(userId),
    ...createConversationTools(userId),
    ...createAutopilotTools(userId),
    askQuestionnaire: askQuestionnaireTool,
    calculate: calculateTool,
    find_skill: findSkillTool,
    list_skills: listSkillsTool,
    load_skill: loadSkillTool,
    read_skill_resource: readSkillResourceTool,
    ...createDashboardTools(userId),
    ...createPageTools(),
    ...createApprovalTools(userId),
    ...createFollowupTools(userId),
    ...createOwnerNotifyTools(userId),
    ...createBusinessTools(userId, timeZone),
    ...createActivityTools(userId, timeZone),
    ...createContactTools(userId, timeZone),
    ...createLibraryTools(userId),
    ...createProactiveTools(userId),
    ...createMemoryFileTools(userId),
    ...createReportTools(userId),
    ...createMeetingTools(userId),
    ...createVoiceCallTools(userId),
    ...apps,
    ...createSandboxTools(userId),
    ...(supportsTools && context.includeChusky && CHUSKY_ENABLED()
      ? createChuskyTools(userId)
      : {}),
    ...createTimerTools(userId, chatId, timeZone),
    ...createCalendarTools(userId, { chatId, timeZone }),
    ...(supportsTools ? createMissionTools(userId, { chatId, modelId }) : {}),
    ...(forgeEnabled()
      ? {
          ...createForgeTools({ chatId, userId }),
          ...createRoutedForgeTools(userId),
        }
      : {}),
    ...(reachEnabled() ? createReachTools(userId) : {}),
    ...(supportsTools && tinyfishEnabled() ? createWebTools() : {}),
    ...(supportsTools
      ? createSubagentTools({ apps, chatId, modelId, providerOptions, userId })
      : {}),
    getWeather,
    renderChart,
    renderDiagram,
    requestSuggestions: requestSuggestions({ dataStream, modelId, session }),
    updateDocument: updateDocument({ dataStream, modelId, session }),
  };
  const visible = toolsForUserType(
    withStoredFileRefs(tools, userId),
    context.userType
  );
  return withSkillGate(visible, {
    chatId,
    get instructions() {
      return context.instructions;
    },
    scope: chatId,
    userId,
  });
}

export async function rememberPreloadedSkill(
  userId: string,
  chatId: string,
  instructions: string
): Promise<void> {
  const match = instructions.match(/## Pre-loaded skill: ([a-z0-9-]+)/);
  if (match?.[1]) {
    await rememberSkill(userId, chatId, match[1]);
  }
}
