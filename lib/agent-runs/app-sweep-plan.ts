// Builds and validates a per-toolkit sweep plan from read-only tool schemas
// and a category playbook. Pure, so tests can reject write tools and bad args
// without calling Composio.

import {
  classifyToolkit,
  playbookFor,
  type SweepCategory,
} from "@/lib/agent-runs/app-sweep-playbooks";
import {
  argsForSchema,
  asRecord,
  asString,
  schemaProperties,
} from "@/lib/agent-runs/app-sweep-rules";
import { isReadOnlyAppTool } from "@/lib/ai/subagents/apps";

export const PLAN_STEP_CAP = 3;
export const PLAN_REFRESH_MS = 7 * 24 * 3_600_000;
export const PLAN_FAIL_LIMIT = 3;
export const PLAN_BLOCK_MS = 24 * 3_600_000;
export const PLANS_PER_CHECK_IN = 3;

export type CatalogTool = {
  description: string;
  hintsReadOnly?: boolean;
  inputParameters?: unknown;
  name: string;
  slug: string;
};

export type SweepPlanStep = {
  args: Record<string, unknown>;
  interpret: {
    dateFields: string[];
    idFields: string[];
    kind: string;
    statusFields: string[];
    titleFields: string[];
    waitingStatuses: string[];
  };
  proposedAction: {
    action: string;
    summary: string;
  };
  tool: string;
};

export type SweepPlan = {
  category: SweepCategory;
  generatedAt: string;
  steps: SweepPlanStep[];
  toolListHash: string;
  toolkit: string;
};

const LIST_VERBS = ["LIST", "SEARCH", "QUERY", "FIND", "FILTER"];
const FILTER_PARAM =
  /status|state|due|assignee|assigned|owner|date|since|updated|folder|query|filter|stage/i;

export function toolListHash(tools: CatalogTool[]): string {
  return tools
    .map((tool) => tool.slug)
    .sort((a, b) => a.localeCompare(b))
    .join(",");
}

export function isReadOnlyCatalogTool(tool: CatalogTool): boolean {
  if (tool.hintsReadOnly === false) {
    return false;
  }
  if (tool.hintsReadOnly === true) {
    return true;
  }
  return isReadOnlyAppTool(tool.slug);
}

export function candidateReadTools(tools: CatalogTool[]): CatalogTool[] {
  return tools.filter((tool) => {
    if (!isReadOnlyCatalogTool(tool)) {
      return false;
    }
    const words = tool.slug.toUpperCase().split("_");
    return LIST_VERBS.some((verb) => words.includes(verb));
  });
}

function paramNames(tool: CatalogTool): string[] {
  const schema = schemaProperties({
    input_parameters: tool.inputParameters,
    inputParameters: tool.inputParameters,
  });
  return schema ? [...schema.properties] : [];
}

function scoreTool(tool: CatalogTool): number {
  const names = paramNames(tool);
  const filterHits = names.filter((name) => FILTER_PARAM.test(name)).length;
  const listBonus = tool.slug.toUpperCase().includes("LIST") ? 3 : 1;
  return listBonus + filterHits + (tool.description ? 1 : 0);
}

function defaultArgs(
  tool: CatalogTool,
  playbook: ReturnType<typeof playbookFor>
): Record<string, unknown> | null {
  const schema = schemaProperties({
    inputParameters: tool.inputParameters,
  });
  const desired: Record<string, unknown> = {};
  const names = schema ? [...schema.properties] : paramNames(tool);
  for (const name of names) {
    const lower = name.toLowerCase();
    if (/(^|_)(limit|max_results|per_page|top|first|count)$/.test(lower)) {
      desired[name] = 20;
    } else if (lower === "status" || lower === "state") {
      desired[name] = playbook.waitingStatuses[0] ?? "open";
    } else if (lower.includes("assignee") || lower === "assigned_to") {
      desired[name] = "me";
    }
  }
  return argsForSchema(desired, schema);
}

export function heuristicPlan(input: {
  categories?: string[];
  now?: Date;
  tools: CatalogTool[];
  toolkit: string;
}): SweepPlan {
  const category = classifyToolkit({
    categories: input.categories,
    slug: input.toolkit,
  });
  const playbook = playbookFor(category);
  const ranked = candidateReadTools(input.tools)
    .map((tool) => ({ score: scoreTool(tool), tool }))
    .sort((a, b) => b.score - a.score)
    .slice(0, PLAN_STEP_CAP);
  const steps: SweepPlanStep[] = [];
  for (const entry of ranked) {
    const args = defaultArgs(entry.tool, playbook);
    if (!args) {
      continue;
    }
    steps.push({
      args,
      interpret: {
        dateFields: [
          "due",
          "dueDate",
          "due_date",
          "updatedAt",
          "updated_at",
          "createdAt",
          "sentDateTime",
          "statusChangedDateTime",
        ],
        idFields: ["id", "gid", "envelopeId", "envelope_id", "key", "number"],
        kind: playbook.category,
        statusFields: ["status", "state", "stage", "dealstage"],
        titleFields: [
          "title",
          "name",
          "subject",
          "summary",
          "emailSubject",
          "dealname",
        ],
        waitingStatuses: playbook.waitingStatuses,
      },
      proposedAction: playbook.proposedAction,
      tool: entry.tool.slug,
    });
  }
  return {
    category,
    generatedAt: (input.now ?? new Date()).toISOString(),
    steps,
    toolkit: input.toolkit,
    toolListHash: toolListHash(input.tools),
  };
}

export function validatePlan(
  plan: unknown,
  tools: CatalogTool[]
): { ok: true; plan: SweepPlan } | { ok: false; reason: string } {
  const row = asRecord(plan);
  if (!row) {
    return { ok: false, reason: "Plan is not an object." };
  }
  const toolkit = asString(row.toolkit);
  const category = asString(row.category) as SweepCategory | null;
  const steps = Array.isArray(row.steps) ? row.steps : null;
  if (!toolkit || !category || !steps) {
    return {
      ok: false,
      reason: "Plan is missing toolkit, category, or steps.",
    };
  }
  if (steps.length > PLAN_STEP_CAP) {
    return { ok: false, reason: "Plan has too many steps." };
  }
  const bySlug = new Map(tools.map((tool) => [tool.slug, tool]));
  const validSteps: SweepPlanStep[] = [];
  for (const step of steps) {
    const item = asRecord(step);
    const toolSlug = asString(item?.tool);
    if (!toolSlug) {
      return { ok: false, reason: "A plan step is missing its tool." };
    }
    const tool = bySlug.get(toolSlug);
    if (!tool) {
      return { ok: false, reason: `Unknown tool ${toolSlug}.` };
    }
    if (!isReadOnlyCatalogTool(tool)) {
      return { ok: false, reason: `${toolSlug} is not a read-only tool.` };
    }
    const schema = schemaProperties({
      inputParameters: tool.inputParameters,
    });
    const args = asRecord(item?.args) ?? {};
    if (schema) {
      for (const key of Object.keys(args)) {
        if (!schema.properties.has(key)) {
          return {
            ok: false,
            reason: `${toolSlug} does not accept argument ${key}.`,
          };
        }
      }
      for (const required of schema.required) {
        if (!(required in args)) {
          return {
            ok: false,
            reason: `${toolSlug} is missing required argument ${required}.`,
          };
        }
      }
    }
    const interpret = asRecord(item?.interpret) ?? {};
    const proposed = asRecord(item?.proposedAction) ?? {};
    validSteps.push({
      args,
      interpret: {
        dateFields: stringList(interpret.dateFields),
        idFields: stringList(interpret.idFields),
        kind: asString(interpret.kind) ?? category,
        statusFields: stringList(interpret.statusFields),
        titleFields: stringList(interpret.titleFields),
        waitingStatuses: stringList(interpret.waitingStatuses),
      },
      proposedAction: {
        action: asString(proposed.action) ?? "draft",
        summary: asString(proposed.summary) ?? "Review the waiting item",
      },
      tool: toolSlug,
    });
  }
  return {
    ok: true,
    plan: {
      category,
      generatedAt: asString(row.generatedAt) ?? new Date().toISOString(),
      steps: validSteps,
      toolkit,
      toolListHash: asString(row.toolListHash) ?? toolListHash(tools),
    },
  };
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === "string");
}

export function planIsFresh(input: {
  failCount: number;
  generatedAt: Date;
  lastFailedAt: Date | null;
  now: Date;
  storedHash: string;
  toolListHash: string;
}): boolean {
  if (input.toolListHash !== input.storedHash) {
    return false;
  }
  if (input.now.getTime() - input.generatedAt.getTime() >= PLAN_REFRESH_MS) {
    return false;
  }
  if (
    input.failCount >= PLAN_FAIL_LIMIT &&
    input.lastFailedAt &&
    input.now.getTime() - input.lastFailedAt.getTime() < PLAN_BLOCK_MS
  ) {
    return false;
  }
  return true;
}

export function planPrompt(input: {
  categories: string[];
  playbook: ReturnType<typeof playbookFor>;
  tools: CatalogTool[];
  toolkit: string;
}): string {
  const tools = candidateReadTools(input.tools)
    .slice(0, 25)
    .map((tool) => ({
      description: tool.description.slice(0, 240),
      params: paramNames(tool).slice(0, 20),
      slug: tool.slug,
    }));
  return [
    "Build a read-only sweep plan for one connected app.",
    `Toolkit: ${input.toolkit}`,
    `Categories: ${input.categories.join(", ") || "(none)"}`,
    `Playbook category: ${input.playbook.category}`,
    `Look for: ${input.playbook.lookFor.join("; ")}`,
    `Waiting statuses: ${input.playbook.waitingStatuses.join(", ")}`,
    `Proposed action: ${input.playbook.proposedAction.summary}`,
    "Use only the listed read tools. Args must match the parameter names.",
    "Return JSON only.",
    JSON.stringify(tools),
  ].join("\n");
}
