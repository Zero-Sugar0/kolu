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
  type DepartmentId,
  MANAGER,
  specialistsIn,
} from "@/lib/ai/subagents/departments";
import { createBusinessTools } from "@/lib/ai/tools/business";
import { createForgeTools } from "@/lib/ai/tools/forge";
import { createRoutedForgeTools } from "@/lib/ai/tools/forge-routed";
import { createMeetingTools } from "@/lib/ai/tools/meetings";
import { createMemoryFileTools } from "@/lib/ai/tools/memory-files";
import { createReachTools } from "@/lib/ai/tools/reach";
import { createReportTools } from "@/lib/ai/tools/report";
import { createSandboxTools } from "@/lib/ai/tools/sandbox";
import { createVoiceCallTools } from "@/lib/ai/tools/voice-calls";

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

// Research reads the business. Lead and enrichment get the catalogs. Coding gets
// the machine. Communication gets calls and meetings. Apps stay read-only, and
// only research gets them: Composio on the main agent is what runs app actions.
function poolFor(department: DepartmentId, userId: string): ToolSet {
  if (department === "research") {
    return {
      ...createBusinessTools(userId),
      ...createMemoryFileTools(userId),
      ...createReportTools(userId),
    };
  }
  if (department === "lead" || department === "enrichment") {
    const business = createBusinessTools(userId);
    return {
      ...createForgeTools({ userId }),
      ...createRoutedForgeTools(userId),
      ...createReachTools(userId),
      getTime: business.getTime,
    };
  }
  if (department === "coding") {
    return createSandboxTools(userId);
  }
  const business = createBusinessTools(userId);
  return {
    ...createVoiceCallTools(userId),
    ...createMeetingTools(userId),
    getTime: business.getTime,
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

function toolsFor(spec: AgentSpec, deps: AgentDeps): ToolSet {
  const tools = pick(poolFor(spec.department, deps.userId), spec.tools);
  if (spec.department === "research") {
    return { ...tools, ...appTools(deps) };
  }
  return tools;
}

export function createSpecialistAgent(spec: AgentSpec, deps: AgentDeps) {
  return new ToolLoopAgent({
    id: spec.name,
    instructions: spec.instructions,
    model: modelFor(deps),
    providerOptions: deps.providerOptions,
    stopWhen: isStepCount(spec.maxSteps),
    tools: toolsFor(spec, deps),
  });
}

// The manager's way to give a part of the work to one specialist in the same
// department. The specialist runs alone, with only the brief, and returns text.
export function createAskSpecialistTool(
  deps: AgentDeps,
  department: DepartmentId = "research"
) {
  const specs = specialistsIn(department);
  const names = specs.map((agent) => agent.name) as [string, ...string[]];
  return tool({
    description: `Give one part of the task to a specialist in the ${department} department. The specialist works alone and returns its findings as text. Write a brief with the exact question and the context it needs. Specialists: ${specs.map((agent) => agent.name).join(", ")}.`,
    execute: async ({ brief, specialist }, { abortSignal }) => {
      const spec = specs.find((item) => item.name === specialist);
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
      specialist: z.enum(names),
    }),
  });
}

export function createManagerAgent(deps: AgentDeps, spec: AgentSpec = MANAGER) {
  return new ToolLoopAgent({
    id: spec.name,
    instructions: spec.instructions,
    model: modelFor(deps),
    providerOptions: deps.providerOptions,
    stopWhen: isStepCount(spec.maxSteps),
    tools: {
      ...toolsFor(spec, deps),
      askSpecialist: createAskSpecialistTool(deps, spec.department),
    },
  });
}

// Builds the agent with the given name, or throws if no agent has that name.
export function createAgent(name: string, deps: AgentDeps) {
  const spec = AGENTS.find((item) => item.name === name);
  if (!spec) {
    throw new Error(`Unknown agent: ${name}`);
  }
  if (spec.manager) {
    return createManagerAgent(deps, spec);
  }
  return createSpecialistAgent(spec, deps);
}
