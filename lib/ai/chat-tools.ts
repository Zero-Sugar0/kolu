import "server-only";

import type { ToolSet, UIMessageStreamWriter } from "ai";
import type { Session } from "next-auth";
import type { UserType } from "@/app/(auth)/auth";
import type { SubagentProviderOptions } from "@/lib/ai/subagents/agents";
import { createBusinessTools } from "@/lib/ai/tools/business";
import {
  CHUSKY_ENABLED,
  CHUSKY_PURCHASE_TOOLS,
  createChuskyTools,
} from "@/lib/ai/tools/chuskybrowser/for-user";
import { createDocument } from "@/lib/ai/tools/create-document";
import { editDocument } from "@/lib/ai/tools/edit-document";
import { getWeather } from "@/lib/ai/tools/get-weather";
import { createMeetingTools } from "@/lib/ai/tools/meetings";
import { createMemoryFileTools } from "@/lib/ai/tools/memory-files";
import { createReportTools } from "@/lib/ai/tools/report";
import { requestSuggestions } from "@/lib/ai/tools/request-suggestions";
import { createSandboxTools } from "@/lib/ai/tools/sandbox";
import { createSubagentTools } from "@/lib/ai/tools/subagents";
import { createTimerTools } from "@/lib/ai/tools/timers";
import { updateDocument } from "@/lib/ai/tools/update-document";
import { renderChart, renderDiagram } from "@/lib/ai/tools/visualizations";
import type { ChatMessage } from "@/lib/types";

// Everything a tool needs to be rebuilt from scratch. It must stay
// JSON-serializable, because a durable run passes it into its steps.
export type ChatToolContext = {
  chatId: string;
  // Durable turns run without the purchase tools, because they need an
  // explicit yes from the user, which a durable turn cannot ask for yet.
  durable?: boolean;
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

  return {
    createDocument: createDocument({ dataStream, modelId, session }),
    editDocument: editDocument({ dataStream, session }),
    ...createBusinessTools(userId, timeZone),
    ...createMemoryFileTools(userId),
    ...createReportTools(userId),
    ...createMeetingTools(userId),
    ...apps,
    ...createSandboxTools(userId),
    ...(supportsTools && context.includeChusky && CHUSKY_ENABLED()
      ? withoutPurchaseTools(createChuskyTools(userId), context.durable)
      : {}),
    ...createTimerTools(userId, chatId),
    ...(supportsTools
      ? createSubagentTools({ apps, modelId, providerOptions, userId })
      : {}),
    getWeather,
    renderChart,
    renderDiagram,
    requestSuggestions: requestSuggestions({ dataStream, modelId, session }),
    updateDocument: updateDocument({ dataStream, modelId, session }),
  };
}

// Browsing stays on every path. Purchases are left out of durable turns.
function withoutPurchaseTools(tools: ToolSet, durable: boolean | undefined) {
  if (!durable) {
    return tools;
  }
  return Object.fromEntries(
    Object.entries(tools).filter(
      ([name]) => !(CHUSKY_PURCHASE_TOOLS as readonly string[]).includes(name)
    )
  );
}
