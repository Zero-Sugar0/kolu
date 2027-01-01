import "server-only";

import { eq } from "drizzle-orm";
import type { SweepPlan } from "@/lib/agent-runs/app-sweep-plan";
import { db } from "@/lib/db/queries";
import { appSweepPlan } from "@/lib/db/schema";

export type CachedSweepPlan = {
  blockedUntil: Date | null;
  failCount: number;
  generatedAt: Date;
  lastFailedAt: Date | null;
  plan: SweepPlan;
  toolListHash: string;
  toolkitSlug: string;
};

export type SweepPlanStore = {
  load: (toolkitSlug: string) => Promise<CachedSweepPlan | null>;
  markFailure: (toolkitSlug: string, error: string, now: Date) => Promise<void>;
  save: (plan: SweepPlan, now: Date) => Promise<void>;
};

const memory = new Map<string, CachedSweepPlan>();

export const memorySweepPlanStore: SweepPlanStore = {
  load: (toolkitSlug) => Promise.resolve(memory.get(toolkitSlug) ?? null),
  markFailure: (toolkitSlug, _error, now) => {
    const current = memory.get(toolkitSlug);
    if (!current) {
      return Promise.resolve();
    }
    const failCount = current.failCount + 1;
    memory.set(toolkitSlug, {
      ...current,
      blockedUntil:
        failCount >= 3 ? new Date(now.getTime() + 24 * 3_600_000) : null,
      failCount,
      lastFailedAt: now,
    });
    return Promise.resolve();
  },
  save: (plan, now) => {
    memory.set(plan.toolkit, {
      blockedUntil: null,
      failCount: 0,
      generatedAt: now,
      lastFailedAt: null,
      plan,
      toolkitSlug: plan.toolkit,
      toolListHash: plan.toolListHash,
    });
    return Promise.resolve();
  },
};

export function clearMemorySweepPlansForTests() {
  memory.clear();
}

function asPlan(value: unknown): SweepPlan | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  return value as SweepPlan;
}

export const postgresSweepPlanStore: SweepPlanStore = {
  load: async (toolkitSlug) => {
    const [row] = await db
      .select()
      .from(appSweepPlan)
      .where(eq(appSweepPlan.toolkitSlug, toolkitSlug))
      .limit(1);
    const plan = asPlan(row?.plan);
    if (!row || !plan) {
      return null;
    }
    return {
      blockedUntil: row.blockedUntil,
      failCount: row.failCount,
      generatedAt: row.generatedAt,
      lastFailedAt: row.lastFailedAt,
      plan,
      toolkitSlug: row.toolkitSlug,
      toolListHash: row.toolListHash,
    };
  },
  markFailure: async (toolkitSlug, error, now) => {
    const current = await postgresSweepPlanStore.load(toolkitSlug);
    if (!current) {
      return;
    }
    const failCount = current.failCount + 1;
    await db
      .update(appSweepPlan)
      .set({
        blockedUntil:
          failCount >= 3 ? new Date(now.getTime() + 24 * 3_600_000) : null,
        failCount,
        lastError: error.slice(0, 300),
        lastFailedAt: now,
      })
      .where(eq(appSweepPlan.toolkitSlug, toolkitSlug));
  },
  save: async (plan, now) => {
    await db
      .insert(appSweepPlan)
      .values({
        blockedUntil: null,
        category: plan.category,
        failCount: 0,
        generatedAt: now,
        lastError: null,
        lastFailedAt: null,
        plan: plan as unknown as Record<string, unknown>,
        toolkitSlug: plan.toolkit,
        toolListHash: plan.toolListHash,
      })
      .onConflictDoUpdate({
        set: {
          blockedUntil: null,
          category: plan.category,
          failCount: 0,
          generatedAt: now,
          lastError: null,
          lastFailedAt: null,
          plan: plan as unknown as Record<string, unknown>,
          toolListHash: plan.toolListHash,
        },
        target: appSweepPlan.toolkitSlug,
      });
  },
};
