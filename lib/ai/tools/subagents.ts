import "server-only";

import {
  type LanguageModel,
  readUIMessageStream,
  type ToolSet,
  tool,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { z } from "zod";
import {
  AGENT_NAMES,
  createAgent,
  type SubagentProviderOptions,
} from "@/lib/ai/subagents/agents";
import { AGENTS, DEPARTMENT_IDS } from "@/lib/ai/subagents/departments";

const NO_SUMMARY = "The agent returned no summary.";

const AGENT_GUIDE = DEPARTMENT_IDS.map((department) => {
  const agents = AGENTS.filter((agent) => agent.department === department).map(
    (agent) => `${agent.name} (${agent.role})`
  );
  return `${department}: ${agents.join("; ")}`;
}).join(". ");

// One tool for every agent. The chosen agent runs with its own context. The UI
// gets its whole run as it happens, and the main model gets only the summary.
export function createSubagentTools({
  apps,
  chatId,
  model,
  modelId,
  providerOptions,
  userId,
}: {
  userId: string;
  chatId?: string;
  modelId: string;
  providerOptions?: SubagentProviderOptions;
  model?: LanguageModel;
  apps?: ToolSet;
}) {
  const deps = { apps, chatId, model, modelId, providerOptions, userId };

  const delegate = tool({
    description: `Hand a task to a department agent. Research reads the business's own data and does not use Forge or Reach. Lead finds people and companies. Enrichment fills in and verifies emails, phones, and profiles. Both spend Forge and Reach credits, not a separate subscription. Coding uses the agent's computer (terminal and project files) without asking. Communication places a named call or joins a meeting and talks live. Agents: ${AGENT_GUIDE}.`,
    async *execute({ agent, task }, { abortSignal }) {
      const runner = await createAgent(agent, deps);
      const result = await runner.stream({ abortSignal, prompt: task });

      for await (const message of readUIMessageStream({
        stream: toUIMessageStream({ stream: result.stream }),
      })) {
        yield message;
      }
    },
    inputSchema: z.object({
      agent: z.enum(AGENT_NAMES),
      task: z
        .string()
        .min(1)
        .max(3000)
        .describe("The task, with the context the agent needs"),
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

  return { delegate };
}
