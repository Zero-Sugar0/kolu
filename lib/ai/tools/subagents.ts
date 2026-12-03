import "server-only";

import {
  type LanguageModel,
  readUIMessageStream,
  tool,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { z } from "zod";
import {
  createResearchAgent,
  type SubagentProviderOptions,
} from "@/lib/ai/subagents/research";

const NO_SUMMARY = "The research subagent returned no summary.";

// Subagent tools. The subagent runs with its own context and tools, and only
// its final summary goes back into the main conversation. The UI gets the
// whole run, streamed as it happens.
export function createSubagentTools({
  model,
  modelId,
  providerOptions,
  userId,
}: {
  userId: string;
  modelId: string;
  providerOptions?: SubagentProviderOptions;
  model?: LanguageModel;
}) {
  const delegateResearch = tool({
    description:
      "Delegate a research question to a research subagent. It looks through the user's tasks, plans, memory files and business report, then returns a summary. Use it for questions that need several lookups. Give one clear question per call, with the context it needs.",
    async *execute({ task }, { abortSignal }) {
      const agent = createResearchAgent({
        model,
        modelId,
        providerOptions,
        userId,
      });
      const result = await agent.stream({ abortSignal, prompt: task });

      for await (const message of readUIMessageStream({
        stream: toUIMessageStream({ stream: result.stream }),
      })) {
        yield message;
      }
    },
    inputSchema: z.object({
      task: z
        .string()
        .min(1)
        .max(2000)
        .describe("The research question, with the context the subagent needs"),
    }),
    toModelOutput: ({ output }) => {
      const message = output as UIMessage | undefined;
      const lastText = message?.parts.findLast(
        (part) => part.type === "text" && part.text.trim().length > 0
      );
      return {
        type: "text",
        value: lastText && "text" in lastText ? lastText.text : NO_SUMMARY,
      };
    },
  });

  return { delegateResearch };
}
