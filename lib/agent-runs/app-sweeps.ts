import "server-only";

import { generateObject } from "ai";
import { z } from "zod";
import {
  postgresSweepPlanStore,
  type SweepPlanStore,
} from "@/lib/agent-runs/app-sweep-cache";
import { findingsFromPlanStep } from "@/lib/agent-runs/app-sweep-generic";
import {
  overrideSweepsFor,
  type SweepExecute,
} from "@/lib/agent-runs/app-sweep-overrides";
import {
  type CatalogTool,
  heuristicPlan,
  PLAN_STEP_CAP,
  PLANS_PER_CHECK_IN,
  planIsFresh,
  planPrompt,
  type SweepPlan,
  toolListHash,
  validatePlan,
} from "@/lib/agent-runs/app-sweep-plan";
import {
  classifyToolkit,
  playbookFor,
} from "@/lib/agent-runs/app-sweep-playbooks";
import {
  SWEEP_BUDGET_MS,
  SWEEP_CALL_TIMEOUT_MS,
  type SweepFinding,
} from "@/lib/agent-runs/app-sweep-rules";
import { unattendedModelId } from "@/lib/ai/models";
import { getLanguageModel } from "@/lib/ai/providers";
import { executeAppTool } from "@/lib/ai/tools/apps";
import { toolkitSlugKey } from "@/lib/apps-slug";

export type ToolkitCatalog = {
  categories: string[];
  slug: string;
  tools: CatalogTool[];
};

type SweepRuntime = {
  catalogFor?: (toolkit: string) => Promise<ToolkitCatalog | null>;
  execute?: SweepExecute;
  generatePlan?: (input: {
    catalog: ToolkitCatalog;
    now: Date;
  }) => Promise<SweepPlan | null>;
  store?: SweepPlanStore;
};

let runtimeForTests: SweepRuntime | null = null;

export function setAppSweepRuntimeForTests(runtime: SweepRuntime | null) {
  runtimeForTests = runtime;
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("sweep timed out"));
    }, ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

async function liveExecute(
  userId: string,
  tool: string,
  args: Record<string, unknown>
): Promise<unknown> {
  return await withTimeout(
    executeAppTool(userId, tool, args),
    SWEEP_CALL_TIMEOUT_MS
  );
}

async function liveCatalog(toolkit: string): Promise<ToolkitCatalog | null> {
  const apiKey = process.env.COMPOSIO_API_KEY;
  if (!apiKey) {
    return null;
  }
  try {
    const { Composio } = await import("@composio/core");
    const composio = new Composio({ apiKey });
    const details = (await composio.toolkits.get(toolkit)) as {
      categories?: unknown;
      meta?: { categories?: unknown };
      name?: string;
    };
    const rawCategories = details.categories ?? details.meta?.categories;
    const categories = Array.isArray(rawCategories)
      ? rawCategories
          .map((item) =>
            typeof item === "string"
              ? item
              : typeof item === "object" && item && "name" in item
                ? String((item as { name?: unknown }).name ?? "")
                : ""
          )
          .filter(Boolean)
      : [];
    const rawTools = (await composio.tools.getRawComposioTools({
      toolkits: [toolkit],
    })) as Record<string, unknown>[];
    const tools: CatalogTool[] = [];
    for (const tool of rawTools) {
      const slug = typeof tool.slug === "string" ? tool.slug : null;
      if (!slug) {
        continue;
      }
      const tags = Array.isArray(tool.tags)
        ? tool.tags.filter((tag): tag is string => typeof tag === "string")
        : [];
      tools.push({
        description:
          typeof tool.description === "string" ? tool.description : "",
        hintsReadOnly: tags.includes("readOnlyHint")
          ? true
          : tags.includes("destructiveHint")
            ? false
            : undefined,
        inputParameters: tool.inputParameters ?? tool.input_parameters,
        name: typeof tool.name === "string" ? tool.name : slug,
        slug,
      });
    }
    return { categories, slug: toolkit, tools };
  } catch {
    return null;
  }
}

const planSchema = z.object({
  category: z.string(),
  steps: z
    .array(
      z.object({
        args: z.record(z.string(), z.unknown()),
        interpret: z
          .object({
            dateFields: z.array(z.string()).optional(),
            idFields: z.array(z.string()).optional(),
            kind: z.string().optional(),
            statusFields: z.array(z.string()).optional(),
            titleFields: z.array(z.string()).optional(),
            waitingStatuses: z.array(z.string()).optional(),
          })
          .optional(),
        proposedAction: z
          .object({
            action: z.string().optional(),
            summary: z.string().optional(),
          })
          .optional(),
        tool: z.string(),
      })
    )
    .max(PLAN_STEP_CAP),
  toolkit: z.string(),
});

async function generatePlanWithModel(input: {
  catalog: ToolkitCatalog;
  now: Date;
}): Promise<SweepPlan | null> {
  const category = classifyToolkit({
    categories: input.catalog.categories,
    slug: input.catalog.slug,
  });
  const playbook = playbookFor(category);
  try {
    const result = await generateObject({
      model: getLanguageModel(unattendedModelId()),
      prompt: planPrompt({
        categories: input.catalog.categories,
        playbook,
        toolkit: input.catalog.slug,
        tools: input.catalog.tools,
      }),
      schema: planSchema,
    });
    const validated = validatePlan(
      {
        ...result.object,
        generatedAt: input.now.toISOString(),
        toolListHash: toolListHash(input.catalog.tools),
      },
      input.catalog.tools
    );
    return validated.ok ? validated.plan : null;
  } catch {
    return null;
  }
}

async function planForToolkit(input: {
  catalog: ToolkitCatalog;
  generatePlan: SweepRuntime["generatePlan"];
  now: Date;
  store: SweepPlanStore;
}): Promise<SweepPlan | null> {
  const hash = toolListHash(input.catalog.tools);
  const cached = await input.store.load(input.catalog.slug);
  if (
    cached &&
    planIsFresh({
      failCount: cached.failCount,
      generatedAt: cached.generatedAt,
      lastFailedAt: cached.lastFailedAt,
      now: input.now,
      storedHash: cached.toolListHash,
      toolListHash: hash,
    })
  ) {
    const validated = validatePlan(cached.plan, input.catalog.tools);
    if (validated.ok) {
      return validated.plan;
    }
  }
  if (
    cached?.blockedUntil &&
    cached.blockedUntil.getTime() > input.now.getTime()
  ) {
    return cached.plan;
  }
  const generated =
    (await input.generatePlan?.({
      catalog: input.catalog,
      now: input.now,
    })) ??
    heuristicPlan({
      categories: input.catalog.categories,
      now: input.now,
      toolkit: input.catalog.slug,
      tools: input.catalog.tools,
    });
  const validated = validatePlan(generated, input.catalog.tools);
  if (!validated.ok) {
    return heuristicPlan({
      categories: input.catalog.categories,
      now: input.now,
      toolkit: input.catalog.slug,
      tools: input.catalog.tools,
    });
  }
  await input.store.save(validated.plan, input.now);
  return validated.plan;
}

async function runGenericPlan(input: {
  execute: SweepExecute;
  now: Date;
  plan: SweepPlan;
}): Promise<SweepFinding[]> {
  const findings: SweepFinding[] = [];
  for (const step of input.plan.steps) {
    // biome-ignore lint/performance/noAwaitInLoops: each step depends on the remaining budget
    const result = await withTimeout(
      input.execute(step.tool, step.args),
      SWEEP_CALL_TIMEOUT_MS
    );
    findings.push(
      ...findingsFromPlanStep({
        category: input.plan.category,
        now: input.now,
        result,
        step,
        toolkit: input.plan.toolkit,
      })
    );
  }
  return findings;
}

export async function runConnectedAppSweeps(input: {
  connected: string[];
  now: Date;
  timeZone: string;
  userId: string;
}): Promise<{
  failed: string[];
  findings: SweepFinding[];
  swept: string[];
}> {
  const started = Date.now();
  const store = runtimeForTests?.store ?? postgresSweepPlanStore;
  const execute: SweepExecute =
    runtimeForTests?.execute ??
    ((tool, args) => liveExecute(input.userId, tool, args));
  const catalogFor = runtimeForTests?.catalogFor ?? liveCatalog;
  const generatePlan = runtimeForTests?.generatePlan ?? generatePlanWithModel;
  const findings: SweepFinding[] = [];
  const failed: string[] = [];
  const swept: string[] = [];
  let generated = 0;

  for (const toolkit of input.connected) {
    if (Date.now() - started >= SWEEP_BUDGET_MS) {
      break;
    }
    try {
      const overrides = overrideSweepsFor(toolkit);
      if (overrides.length > 0) {
        for (const override of overrides) {
          // biome-ignore lint/performance/noAwaitInLoops: overrides share the check-in budget
          const found = await override.run({
            execute,
            now: input.now,
            timeZone: input.timeZone,
          });
          findings.push(...found);
        }
        swept.push(toolkit);
        continue;
      }
      swept.push(toolkit);
      const catalog = await catalogFor(toolkit);
      if (!catalog) {
        continue;
      }
      const cached = await store.load(toolkit);
      const needsGenerate =
        !cached ||
        !planIsFresh({
          failCount: cached.failCount,
          generatedAt: cached.generatedAt,
          lastFailedAt: cached.lastFailedAt,
          now: input.now,
          storedHash: cached.toolListHash,
          toolListHash: toolListHash(catalog.tools),
        });
      if (needsGenerate && generated >= PLANS_PER_CHECK_IN) {
        if (cached) {
          findings.push(
            ...(await runGenericPlan({
              execute,
              now: input.now,
              plan: cached.plan,
            }))
          );
        }
        continue;
      }
      if (needsGenerate) {
        generated += 1;
      }
      const plan = await planForToolkit({
        catalog,
        generatePlan,
        now: input.now,
        store,
      });
      if (!plan || plan.steps.length === 0) {
        continue;
      }
      findings.push(
        ...(await runGenericPlan({
          execute,
          now: input.now,
          plan,
        }))
      );
    } catch (error) {
      failed.push(toolkit);
      await store.markFailure(
        toolkit,
        error instanceof Error ? error.message : "sweep failed",
        input.now
      );
    }
  }

  return { failed, findings, swept };
}

export function toolkitKey(slug: string): string {
  return toolkitSlugKey(slug);
}
