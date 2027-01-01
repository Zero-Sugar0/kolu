import "server-only";

import { and, desc, eq, lt, lte, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  type InstalledRecipe,
  installedRecipe,
  type RecipeRun,
  recipeRun,
} from "@/lib/db/schema";
import { PublicError } from "@/lib/public-error";
import { RECIPE_LEASE_MS } from "@/lib/recipes/lease";
import { isScheduleKind, nextRecipeRunAt } from "@/lib/recipes/next-run";

export const MAX_RECIPE_RETRIES = 3;

export async function installRecipe(input: {
  approvalPolicy?: { autoApprove?: string[] };
  config?: Record<string, unknown>;
  kpiTargets?: Record<string, string>;
  recipeId: string;
  scheduleKind?: string | null;
  triggerFilter?: Record<string, unknown> | null;
  triggerSlug?: string | null;
  userId: string;
}): Promise<InstalledRecipe> {
  const { RECIPES } = await import("@/lib/recipes/catalog");
  const recipe = RECIPES.find((item) => item.id === input.recipeId);
  if (!recipe) {
    throw new PublicError("No recipe has that id.");
  }
  const scheduleKind =
    input.scheduleKind && isScheduleKind(input.scheduleKind)
      ? input.scheduleKind
      : null;
  const now = new Date();
  const [row] = await db
    .insert(installedRecipe)
    .values({
      approvalPolicy: input.approvalPolicy ?? {},
      config: input.config ?? {},
      kpiTargets: input.kpiTargets ?? {},
      nextRunAt: scheduleKind ? nextRecipeRunAt(scheduleKind, now) : null,
      recipeId: recipe.id,
      scheduleKind,
      status: "enabled",
      title: recipe.title,
      triggerFilter: input.triggerFilter ?? null,
      triggerSlug: input.triggerSlug ?? null,
      userId: input.userId,
    })
    .onConflictDoUpdate({
      set: {
        approvalPolicy: input.approvalPolicy ?? {},
        config: input.config ?? {},
        kpiTargets: input.kpiTargets ?? {},
        nextRunAt: scheduleKind ? nextRecipeRunAt(scheduleKind, now) : null,
        scheduleKind,
        status: "enabled",
        title: recipe.title,
        triggerFilter: input.triggerFilter ?? null,
        triggerSlug: input.triggerSlug ?? null,
        updatedAt: now,
      },
      target: [installedRecipe.userId, installedRecipe.recipeId],
    })
    .returning();
  return row;
}

export function listInstalledRecipes(userId: string) {
  return db
    .select()
    .from(installedRecipe)
    .where(eq(installedRecipe.userId, userId))
    .orderBy(desc(installedRecipe.updatedAt));
}

export async function getInstalledRecipe(userId: string, id: string) {
  const [row] = await db
    .select()
    .from(installedRecipe)
    .where(and(eq(installedRecipe.id, id), eq(installedRecipe.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function setInstalledRecipeStatus(
  userId: string,
  id: string,
  status: "enabled" | "paused"
) {
  const [row] = await db
    .update(installedRecipe)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(installedRecipe.id, id), eq(installedRecipe.userId, userId)))
    .returning();
  return row ?? null;
}

export function listDueRecipes(now = new Date()) {
  return db
    .select()
    .from(installedRecipe)
    .where(
      and(
        eq(installedRecipe.status, "enabled"),
        lte(installedRecipe.nextRunAt, now)
      )
    )
    .limit(50);
}

export function listRecipesForTrigger(userId: string, triggerSlug: string) {
  return db
    .select()
    .from(installedRecipe)
    .where(
      and(
        eq(installedRecipe.userId, userId),
        eq(installedRecipe.status, "enabled"),
        eq(installedRecipe.triggerSlug, triggerSlug)
      )
    );
}

export async function createRecipeRun(input: {
  idempotencyKey: string;
  installedRecipeId: string;
  triggerEventId?: string | null;
  userId: string;
}): Promise<{ created: boolean; run: RecipeRun }> {
  const [existing] = await db
    .select()
    .from(recipeRun)
    .where(eq(recipeRun.idempotencyKey, input.idempotencyKey))
    .limit(1);
  if (existing) {
    return { created: false, run: existing };
  }
  const [row] = await db
    .insert(recipeRun)
    .values({
      idempotencyKey: input.idempotencyKey,
      installedRecipeId: input.installedRecipeId,
      status: "queued",
      triggerEventId: input.triggerEventId ?? null,
      userId: input.userId,
    })
    .returning();
  return { created: true, run: row };
}

// Atomically takes a queued or failed run, or a running run whose lease expired.
// A live run keeps its lease by touching updatedAt, so a retry cannot start a
// second copy of the same work.
export async function claimRecipeRun(
  id: string,
  now = new Date()
): Promise<RecipeRun | null> {
  const staleBefore = new Date(now.getTime() - RECIPE_LEASE_MS);
  const [claimed] = await db
    .update(recipeRun)
    .set({
      retryCount: sql`case when ${recipeRun.status} = 'running' then ${recipeRun.retryCount} + 1 else ${recipeRun.retryCount} end`,
      startedAt: now,
      status: "running",
      updatedAt: now,
    })
    .where(
      and(
        eq(recipeRun.id, id),
        or(
          eq(recipeRun.status, "queued"),
          eq(recipeRun.status, "failed"),
          and(
            eq(recipeRun.status, "running"),
            lt(recipeRun.updatedAt, staleBefore)
          )
        )
      )
    )
    .returning();
  return claimed ?? null;
}

export async function touchRecipeRun(id: string, now = new Date()) {
  await db
    .update(recipeRun)
    .set({ updatedAt: now })
    .where(and(eq(recipeRun.id, id), eq(recipeRun.status, "running")));
}

export function listStaleRunningRecipeRuns(now = new Date()) {
  const staleBefore = new Date(now.getTime() - RECIPE_LEASE_MS);
  return db
    .select({ id: recipeRun.id })
    .from(recipeRun)
    .where(
      and(eq(recipeRun.status, "running"), lt(recipeRun.updatedAt, staleBefore))
    )
    .limit(50);
}

export async function markRecipeRun(
  id: string,
  patch: Partial<{
    error: string | null;
    finishedAt: Date | null;
    outputSummary: string | null;
    retryCount: number;
    startedAt: Date | null;
    status: RecipeRun["status"];
    stepSummary: string | null;
  }>
) {
  const [row] = await db
    .update(recipeRun)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(recipeRun.id, id))
    .returning();
  return row ?? null;
}

export function listRecipeRuns(userId: string, installedRecipeId?: string) {
  return db
    .select()
    .from(recipeRun)
    .where(
      installedRecipeId
        ? and(
            eq(recipeRun.userId, userId),
            eq(recipeRun.installedRecipeId, installedRecipeId)
          )
        : eq(recipeRun.userId, userId)
    )
    .orderBy(desc(recipeRun.createdAt))
    .limit(100);
}

export async function bumpInstalledRecipeAfterRun(
  recipe: InstalledRecipe,
  now = new Date()
) {
  const nextRunAt =
    recipe.scheduleKind && isScheduleKind(recipe.scheduleKind)
      ? nextRecipeRunAt(recipe.scheduleKind, now)
      : recipe.nextRunAt;
  await db
    .update(installedRecipe)
    .set({ lastRunAt: now, nextRunAt, updatedAt: now })
    .where(eq(installedRecipe.id, recipe.id));
}

export async function getRecipeRun(id: string) {
  const [row] = await db
    .select()
    .from(recipeRun)
    .where(eq(recipeRun.id, id))
    .limit(1);
  return row ?? null;
}
