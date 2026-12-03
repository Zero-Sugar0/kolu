import "server-only";

import {
  isStepCount,
  type LanguageModel,
  ToolLoopAgent,
  type ToolSet,
  tool,
} from "ai";
import { z } from "zod";
import { getLanguageModel } from "@/lib/ai/providers";
import { readOnlyAppsTools } from "@/lib/ai/subagents/apps";
import {
  AGENTS,
  type AgentSpec,
  MANAGER,
  SPECIALISTS,
} from "@/lib/ai/subagents/departments";
import { createBusinessTools } from "@/lib/ai/tools/business";
import { createMemoryFileTools } from "@/lib/ai/tools/memory-files";
import { createReportTools } from "@/lib/ai/tools/report";

export type SubagentProviderOptions = NonNullable<
  ConstructorParameters<typeof ToolLoopAgent>[0]["providerOptions"]
>;

export type AgentDeps = {
  userId: string;
  modelId: string;
  providerOptions?: SubagentProviderOptions;
  // Tests pass a mock model here. The app always uses the chat model.
  model?: LanguageModel;
  // Composio tools for this user. Each agent gets only the read-only subset.
  apps?: ToolSet;
};

export const AGENT_NAMES = AGENTS.map((agent) => agent.name) as [
  string,
  ...string[],
];

const SPECIALIST_NAMES = SPECIALISTS.map((agent) => agent.name) as [
  string,
  ...string[],
];

// Read-only tools the agents can use. Writers, sends, purchases and account
// connections are never in this pool, so no agent here needs an approval.
function toolPool(userId: string): ToolSet {
  return {
    ...createBusinessTools(userId),
    ...createMemoryFileTools(userId),
    ...createReportTools(userId),
  };
}

function pick(pool: ToolSet, names: readonly string[]): ToolSet {
  return Object.fromEntries(
    Object.entries(pool).filter(([name]) => names.includes(name))
  );
}

function appTools(deps: AgentDeps): ToolSet {
  return deps.apps ? readOnlyAppsTools(deps.apps) : {};
}

function modelFor(deps: AgentDeps) {
  return deps.model ?? getLanguageModel(deps.modelId);
}

export function createSpecialistAgent(spec: AgentSpec, deps: AgentDeps) {
  return new ToolLoopAgent({
    id: spec.name,
    instructions: spec.instructions,
    model: modelFor(deps),
    providerOptions: deps.providerOptions,
    stopWhen: isStepCount(spec.maxSteps),
    tools: {
      ...pick(toolPool(deps.userId), spec.tools),
      ...appTools(deps),
    },
  });
}

// The manager's way to give a part of the work to one specialist. The
// specialist runs alone, with only the brief, and returns its text.
export function createAskSpecialistTool(deps: AgentDeps) {
  return tool({
    description:
      "Give one part of the task to a specialist in your department. The specialist works alone and returns its findings as text. Write a brief with the exact question and the context it needs.",
    execute: async ({ brief, specialist }, { abortSignal }) => {
      const spec = SPECIALISTS.find((item) => item.name === specialist);
      if (!spec) {
        return "Unknown specialist.";
      }
      const agent = createSpecialistAgent(spec, deps);
      const result = await agent.generate({ abortSignal, prompt: brief });
      return result.text.trim() || "The specialist returned no findings.";
    },
    inputSchema: z.object({
      brief: z
        .string()
        .min(1)
        .max(2000)
        .describe("The exact question and the context the specialist needs"),
      specialist: z.enum(SPECIALIST_NAMES),
    }),
  });
}

export function createManagerAgent(deps: AgentDeps) {
  return new ToolLoopAgent({
    id: MANAGER.name,
    instructions: MANAGER.instructions,
    model: modelFor(deps),
    providerOptions: deps.providerOptions,
    stopWhen: isStepCount(MANAGER.maxSteps),
    tools: {
      ...pick(toolPool(deps.userId), MANAGER.tools),
      ...appTools(deps),
      askSpecialist: createAskSpecialistTool(deps),
    },
  });
}

// Builds the agent with the given name, or throws if no agent has that name.
export function createAgent(name: string, deps: AgentDeps) {
  if (name === MANAGER.name) {
    return createManagerAgent(deps);
  }
  const spec = SPECIALISTS.find((item) => item.name === name);
  if (!spec) {
    throw new Error(`Unknown agent: ${name}`);
  }
  return createSpecialistAgent(spec, deps);
}
