import "server-only";

import {
  isStepCount,
  type LanguageModel,
  ToolLoopAgent,
  type ToolSet,
} from "ai";
import { getLanguageModel } from "@/lib/ai/providers";
import { createBusinessTools } from "@/lib/ai/tools/business";
import { createMemoryFileTools } from "@/lib/ai/tools/memory-files";
import { createReportTools } from "@/lib/ai/tools/report";

// The research subagent can read the user's business data and nothing else.
// It cannot write, send, buy or connect accounts, so it never needs approval.
const READ_ONLY_TOOLS = new Set([
  "businessReport",
  "dateMath",
  "getPlan",
  "getTime",
  "listMemory",
  "listMemoryFiles",
  "listTasks",
  "readMemoryFile",
  "searchMemoryFiles",
]);

const RESEARCH_INSTRUCTIONS = `You are a research subagent for a business teammate. Answer the task from the user's own business data using your tools. Look up what you need, then stop.

Rules:
- Use only the tools you have. You cannot change data.
- Make the fewest lookups that answer the task.
- Your final response is returned to the main assistant as the only thing it sees. Write a clear, complete summary of your findings: the answer first, then the facts behind it. Name the source (task, plan, memory file or report) for each fact.
- If the data does not answer the task, say what is missing.
- Keep the summary under 400 words.`;

export type SubagentProviderOptions = NonNullable<
  ConstructorParameters<typeof ToolLoopAgent>[0]["providerOptions"]
>;

// A fresh agent for one task. It starts with an empty context, so it gets the
// task text and nothing from the main conversation.
export function createResearchAgent({
  model,
  modelId,
  providerOptions,
  userId,
}: {
  userId: string;
  modelId: string;
  providerOptions?: SubagentProviderOptions;
  // Tests pass a mock model here. The app always uses the chat model.
  model?: LanguageModel;
}) {
  const allTools: ToolSet = {
    ...createBusinessTools(userId),
    ...createMemoryFileTools(userId),
    ...createReportTools(userId),
  };
  const tools = Object.fromEntries(
    Object.entries(allTools).filter(([name]) => READ_ONLY_TOOLS.has(name))
  );

  return new ToolLoopAgent({
    id: "research",
    instructions: RESEARCH_INSTRUCTIONS,
    model: model ?? getLanguageModel(modelId),
    providerOptions,
    stopWhen: isStepCount(8),
    tools,
  });
}
