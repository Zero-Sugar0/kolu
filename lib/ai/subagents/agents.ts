import { externalAgentTools } from "@/lib/ai/tools/agent-toolkit";
import "server-only";

import {
  isStepCount,
  type LanguageModel,
  ToolLoopAgent,
  type ToolSet,
  tool,
} from "ai";
import { z } from "zod";
import { gateEventTool } from "@/lib/agent-events/tools";
import { loadAgentContext } from "@/lib/ai/agent-context";
import { getLanguageModel } from "@/lib/ai/providers";
import { readOnlyAppsTools } from "@/lib/ai/subagents/apps";
import {
  AGENTS,
  type AgentSpec,
  type DepartmentId,
  MANAGER,
  specialistsIn,
} from "@/lib/ai/subagents/departments";
import { repairInvalidToolInput } from "@/lib/ai/tool-repair";
import { createBusinessTools } from "@/lib/ai/tools/business";
import { calculateTool } from "@/lib/ai/tools/calculate";
import { createCalendarTools } from "@/lib/ai/tools/calendar";
import { createConversationTools } from "@/lib/ai/tools/conversations";
import { createDepartmentDocumentTools } from "@/lib/ai/tools/department-documents";
import { createFollowupTools } from "@/lib/ai/tools/followups";
import { createForgeTools } from "@/lib/ai/tools/forge";
import { createRoutedForgeTools } from "@/lib/ai/tools/forge-routed";
import { createKnowledgeTools } from "@/lib/ai/tools/knowledge";
import { createMeetingTools } from "@/lib/ai/tools/meetings";
import { createMemoryFileTools } from "@/lib/ai/tools/memory-files";
import { createReachTools } from "@/lib/ai/tools/reach";
import { createReportTools } from "@/lib/ai/tools/report";
import { skillTools } from "@/lib/ai/tools/skill-tools";
import { createTimerTools } from "@/lib/ai/tools/timers";
import { createVoiceCallTools } from "@/lib/ai/tools/voice-calls";
import { createWebTools } from "@/lib/ai/tools/web";
import { withRoutedSkill } from "@/lib/decisions/skill-router";
import { withStoredFileRefs } from "@/lib/files/body-files";
import { skillInstructions } from "@/lib/skills/catalog";
import { withSkillGate } from "@/lib/skills/gate";
import { tinyfishEnabled } from "@/lib/tinyfish/client";

export type SubagentProviderOptions = NonNullable<
  ConstructorParameters<typeof ToolLoopAgent>[0]["providerOptions"]
>;

export type AgentDeps = {
  userId: string;
  modelId: string;
  providerOptions?: SubagentProviderOptions;
  // Tests pass a mock model here. The app always uses the chat model.
  model?: LanguageModel;
  // Composio tools for this user. Research gets them. A payment or a deletion
  // waits for the owner's approval; everything else runs.
  apps?: ToolSet;
  // The chat the work belongs to, so an approval shows up there.
  chatId?: string;
  // Shared business facts and memory/knowledge rules. Loaded once per delegate.
  kernel?: string;
  // When set, mutating department tools record their outcome under this prefix
  // so a resumed checkpoint does not repeat an external action.
  ledgerPrefix?: string;
  ledgerStep?: number;
};

async function departmentKernel(deps: AgentDeps): Promise<string> {
  if (deps.kernel) {
    return deps.kernel;
  }
  try {
    return await loadAgentContext(deps.userId);
  } catch {
    return "";
  }
}

async function withKernel(
  kernel: string,
  instructions: string,
  task: string,
  deps: AgentDeps
): Promise<string> {
  const skills = await withRoutedSkill(skillInstructions(), task, {
    chatId: deps.chatId,
    userId: deps.userId,
  });
  return [kernel, instructions, skills]
    .filter((part) => part.length > 0)
    .join("\n\n");
}

// Calls and meeting joins wait for the owner's approval every time. Chat and
// leave inside a meeting, and everything else on the phone, run at once.
const QUEUED_ALWAYS = new Set(["callPlace", "meetingJoin"]);

export const AGENT_NAMES = AGENTS.map((agent) => agent.name) as [
  string,
  ...string[],
];

// Research works the business's data. Lead and enrichment get the catalogs.
// Coding gets the machine. Communication gets calls and meetings. Only research
// gets the connected apps.
function poolFor(department: DepartmentId, userId: string): ToolSet {
  return {
    ...departmentPool(department, userId),
    ...externalAgentTools(userId),
    // Read only: a department can see what is booked, so it can check a time before it proposes one.
    // Adding, moving or cancelling an event stays with the main agent.
    calendarList: createCalendarTools(userId).calendarList,
  };
}

function departmentPool(department: DepartmentId, userId: string): ToolSet {
  if (department === "research") {
    return {
      ...createBusinessTools(userId),
      ...createMemoryFileTools(userId),
      ...createReportTools(userId),
    };
  }
  if (department === "sales") {
    return {
      ...createBusinessTools(userId),
      ...createDepartmentDocumentTools({ department, userId }),
      ...createFollowupTools(userId),
      ...createKnowledgeTools(userId),
      ...createTimerTools(userId),
    };
  }
  if (department === "marketing") {
    return {
      ...createBusinessTools(userId),
      ...createDepartmentDocumentTools({ department, userId }),
      ...createForgeTools({ userId }),
      ...createRoutedForgeTools(userId),
      ...createKnowledgeTools(userId),
      ...(tinyfishEnabled() ? createWebTools() : {}),
    };
  }
  if (department === "support") {
    return {
      ...createBusinessTools(userId),
      ...createDepartmentDocumentTools({ department, userId }),
      ...createConversationTools(userId),
      ...createFollowupTools(userId),
      ...createKnowledgeTools(userId),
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

// Connected apps for research stay read-only. Search and schema lookups run.
// Multi-execute refuses any slug that is not a read.
function appTools(deps: AgentDeps): ToolSet {
  if (!deps.apps) {
    return {};
  }
  return readOnlyAppsTools(deps.apps);
}

// Queues each call and meeting join in the chat for approval. Other tools in the
// pool are returned unchanged.
function callTools(tools: ToolSet, deps: AgentDeps): ToolSet {
  return Object.fromEntries(
    Object.entries(tools).map(([name, definition]) => [
      name,
      QUEUED_ALWAYS.has(name)
        ? gateEventTool(
            deps.userId,
            deps.chatId ?? null,
            name,
            definition,
            true
          )
        : definition,
    ])
  );
}

function modelFor(deps: AgentDeps) {
  return deps.model ?? getLanguageModel(deps.modelId);
}

function toolsFor(spec: AgentSpec, deps: AgentDeps): ToolSet {
  const tools = withStoredFileRefs(baseToolsFor(spec, deps), deps.userId);
  // Research, lead and enrichment work counts and matches rows, so they all get the calculator.
  const withSkills = {
    ...tools,
    ...skillTools,
    ...(["research", "lead", "enrichment"].includes(spec.department)
      ? { calculate: calculateTool }
      : {}),
  };
  const approved = Object.fromEntries(
    Object.entries(withSkills).map(([name, definition]) => [
      name,
      name in skillTools ||
      (spec.department === "research" && name.startsWith("COMPOSIO_"))
        ? definition
        : gateEventTool(deps.userId, deps.chatId ?? null, name, definition),
    ])
  );
  const gated = withSkillGate(approved, {
    scope: deps.chatId ?? deps.userId,
    userId: deps.userId,
  });
  if (!deps.ledgerPrefix) {
    return gated;
  }
  return wrapDepartmentLedger(gated, deps.ledgerPrefix, deps.ledgerStep ?? 0);
}

function wrapDepartmentLedger(
  tools: ToolSet,
  prefix: string,
  step: number
): ToolSet {
  const wrapped: ToolSet = {};
  for (const [name, definition] of Object.entries(tools)) {
    const original = definition as ToolSet[string] & {
      execute?: (input: unknown, options: unknown) => unknown;
    };
    if (!original.execute) {
      wrapped[name] = definition;
      continue;
    }
    wrapped[name] = {
      ...original,
      execute: async (input: unknown, options: unknown) => {
        const { runToolOnce } = await import("@/lib/workflows/tool-ledger");
        const { departmentLedgerKey } = await import(
          "@/lib/workflows/department-ledger-key"
        );
        const { classifyBackgroundToolAsync } = await import(
          "@/lib/policy/classify"
        );
        const action = await classifyBackgroundToolAsync(name, input);
        const ledgerId = departmentLedgerKey({
          chunk: step,
          runId: prefix,
          toolInput: input,
          toolName: name,
        });
        return runToolOnce(
          name,
          async () => original.execute?.(input, options),
          ledgerId,
          { record: action !== "research" }
        );
      },
    } as ToolSet[string];
  }
  return wrapped;
}

function baseToolsFor(spec: AgentSpec, deps: AgentDeps): ToolSet {
  const tools = pick(poolFor(spec.department, deps.userId), spec.tools);
  if (spec.department === "research") {
    return { ...tools, ...appTools(deps) };
  }
  if (spec.department === "communication") {
    return callTools(tools, deps);
  }
  return tools;
}

export async function createSpecialistAgent(
  spec: AgentSpec,
  deps: AgentDeps,
  task = spec.instructions,
  maxSteps = spec.maxSteps
) {
  return new ToolLoopAgent({
    id: spec.name,
    instructions: await withKernel(
      await departmentKernel(deps),
      spec.instructions,
      task,
      deps
    ),
    model: modelFor(deps),
    providerOptions: deps.providerOptions,
    repairToolCall: repairInvalidToolInput,
    stopWhen: isStepCount(maxSteps),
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
      const agent = await createSpecialistAgent(spec, deps, brief);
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

export async function createManagerAgent(
  deps: AgentDeps,
  spec: AgentSpec = MANAGER,
  maxSteps = spec.maxSteps
) {
  return new ToolLoopAgent({
    id: spec.name,
    instructions: await withKernel(
      await departmentKernel(deps),
      spec.instructions,
      spec.instructions,
      deps
    ),
    model: modelFor(deps),
    providerOptions: deps.providerOptions,
    repairToolCall: repairInvalidToolInput,
    stopWhen: isStepCount(maxSteps),
    tools: {
      ...toolsFor(spec, deps),
      askSpecialist: createAskSpecialistTool(deps, spec.department),
    },
  });
}

// Builds the agent with the given name, or throws if no agent has that name.
export async function createAgent(
  name: string,
  deps: AgentDeps,
  maxSteps?: number
) {
  const spec = AGENTS.find((item) => item.name === name);
  if (!spec) {
    throw new Error(`Unknown agent: ${name}`);
  }
  if (spec.manager) {
    return await createManagerAgent(deps, spec, maxSteps ?? spec.maxSteps);
  }
  return await createSpecialistAgent(
    spec,
    deps,
    spec.instructions,
    maxSteps ?? spec.maxSteps
  );
}
