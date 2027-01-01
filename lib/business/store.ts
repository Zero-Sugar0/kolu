import "server-only";

import { and, asc, eq, inArray, lt, ne, notLike, sql } from "drizzle-orm";
import { DECISION_MEMORY_KEY_PREFIX } from "@/lib/business/memory-policy";
import { TASK_PRIORITIES } from "@/lib/business/task-order";
import { db } from "@/lib/db/queries";
import {
  type BusinessMemory,
  businessMemory,
  type Plan,
  type PlanStep,
  plan,
  planStep,
  type Task,
  task,
  user,
} from "@/lib/db/schema";
import { PublicError } from "@/lib/public-error";

// Every function takes the owning userId and filters on it, so a caller can
// never read or change another user's rows by guessing an id.

export type TaskPriority = Task["priority"];
export type TaskStatus = Task["status"];
export type PlanStepStatus = PlanStep["status"];

export async function createTask({
  userId,
  title,
  description,
  priority,
  dueAt,
  assignee,
  planId,
  idempotencyKey,
}: {
  userId: string;
  title: string;
  description?: string;
  priority?: TaskPriority;
  dueAt?: Date;
  assignee?: string;
  planId?: string;
  idempotencyKey: string;
}): Promise<{ task: Task; created: boolean }> {
  if (!idempotencyKey?.trim()) {
    throw new PublicError("An idempotency key is required to create a task.");
  }
  if (planId) {
    await assertPlanOwned(userId, planId);
  }

  const inserted = await db
    .insert(task)
    .values({
      assignee,
      description,
      dueAt,
      idempotencyKey,
      planId,
      priority: priority ?? "medium",
      title,
      userId,
    })
    .onConflictDoNothing({ target: [task.userId, task.idempotencyKey] })
    .returning();

  if (inserted.length > 0) {
    return { created: true, task: inserted[0] };
  }

  // A retry with the same idempotency key returns the task it already made.
  const [existing] = await db
    .select()
    .from(task)
    .where(
      and(eq(task.userId, userId), eq(task.idempotencyKey, idempotencyKey))
    )
    .limit(1);
  if (!existing) {
    throw new Error("Task insert conflicted but no existing task was found");
  }
  const sameRequest =
    existing.title === title &&
    existing.description === (description ?? null) &&
    existing.priority === (priority ?? "medium") &&
    existing.assignee === (assignee ?? null) &&
    existing.planId === (planId ?? null) &&
    (existing.dueAt?.getTime() ?? null) === (dueAt?.getTime() ?? null);
  if (!sameRequest) {
    throw new PublicError(
      "This idempotency key was already used for a different task."
    );
  }
  return { created: false, task: existing };
}

export async function updateTask({
  userId,
  taskId,
  patch,
}: {
  userId: string;
  taskId: string;
  patch: {
    title?: string;
    description?: string | null;
    status?: TaskStatus;
    priority?: TaskPriority;
    dueAt?: Date | null;
    assignee?: string | null;
    planId?: string | null;
  };
}): Promise<Task | null> {
  if (patch.planId) {
    await assertPlanOwned(userId, patch.planId);
  }
  const completedAt =
    patch.status === "done"
      ? new Date()
      : patch.status === undefined
        ? undefined
        : null;

  const [updated] = await db
    .update(task)
    .set({
      ...patch,
      ...(completedAt === undefined ? {} : { completedAt }),
      updatedAt: new Date(),
    })
    .where(and(eq(task.id, taskId), eq(task.userId, userId)))
    .returning();

  return updated ?? null;
}

export async function archiveTask({
  userId,
  taskId,
}: {
  userId: string;
  taskId: string;
}): Promise<Task | null> {
  return await updateTask({
    patch: { status: "cancelled" },
    taskId,
    userId,
  });
}

// Position of each priority in TASK_PRIORITIES, as SQL. Anything unexpected sorts last.
const priorityRankSql = sql`CASE ${task.priority} ${sql.join(
  TASK_PRIORITIES.map((level, index) => sql`WHEN ${level} THEN ${index}`),
  sql` `
)} ELSE ${TASK_PRIORITIES.length} END`;

// Open tasks, most urgent first, then by due date (tasks with no date last).
// Overdue lists are the exception: they run oldest due date first, so the most
// late work is at the top.
export function listTasks({
  userId,
  status,
  priority,
  overdueOnly = false,
  limit = 50,
}: {
  userId: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  overdueOnly?: boolean;
  limit?: number;
}): Promise<Task[]> {
  const conditions = [eq(task.userId, userId)];
  if (status) {
    conditions.push(eq(task.status, status));
  } else {
    conditions.push(ne(task.status, "done"), ne(task.status, "cancelled"));
  }
  if (priority) {
    conditions.push(eq(task.priority, priority));
  }
  if (overdueOnly) {
    conditions.push(lt(task.dueAt, new Date()));
  }

  const order = overdueOnly
    ? [asc(task.dueAt), asc(task.createdAt)]
    : [asc(priorityRankSql), asc(task.dueAt), asc(task.createdAt)];

  return db
    .select()
    .from(task)
    .where(and(...conditions))
    .orderBy(...order)
    .limit(Math.min(limit, 200));
}

export async function listPlans({
  userId,
  status,
  limit = 50,
}: {
  userId: string;
  status?: Plan["status"];
  limit?: number;
}): Promise<
  {
    id: string;
    objective: string;
    status: Plan["status"];
    stepsDone: number;
    stepsTotal: number;
  }[]
> {
  const conditions = [eq(plan.userId, userId)];
  if (status) {
    conditions.push(eq(plan.status, status));
  }
  const rows = await db
    .select({
      id: plan.id,
      objective: plan.objective,
      status: plan.status,
    })
    .from(plan)
    .where(and(...conditions))
    .orderBy(asc(plan.createdAt))
    .limit(Math.min(limit, 100));
  if (rows.length === 0) {
    return [];
  }
  const steps = await db
    .select({
      planId: planStep.planId,
      status: planStep.status,
    })
    .from(planStep)
    .where(
      and(
        eq(planStep.userId, userId),
        inArray(
          planStep.planId,
          rows.map((row) => row.id)
        )
      )
    );
  return rows.map((row) => {
    const own = steps.filter((step) => step.planId === row.id);
    return {
      id: row.id,
      objective: row.objective,
      status: row.status,
      stepsDone: own.filter(
        (step) => step.status === "done" || step.status === "skipped"
      ).length,
      stepsTotal: own.length,
    };
  });
}

export function createPlan({
  userId,
  objective,
  steps,
}: {
  userId: string;
  objective: string;
  steps: string[];
}): Promise<{ plan: Plan; steps: PlanStep[] }> {
  if (steps.length === 0) {
    throw new PublicError("A plan must contain at least one step.");
  }
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(plan)
      .values({ objective, userId })
      .returning();

    const stepRows = steps.length
      ? await tx
          .insert(planStep)
          .values(
            steps.map((title, index) => ({
              planId: created.id,
              position: index + 1,
              title,
              userId,
            }))
          )
          .returning()
      : [];

    return { plan: created, steps: stepRows };
  });
}

export async function getPlan({
  userId,
  planId,
}: {
  userId: string;
  planId: string;
}): Promise<{ plan: Plan; steps: PlanStep[] } | null> {
  const [found] = await db
    .select()
    .from(plan)
    .where(and(eq(plan.id, planId), eq(plan.userId, userId)))
    .limit(1);
  if (!found) {
    return null;
  }
  const steps = await db
    .select()
    .from(planStep)
    .where(and(eq(planStep.planId, planId), eq(planStep.userId, userId)))
    .orderBy(asc(planStep.position), asc(planStep.id));
  return { plan: found, steps };
}

export function updatePlanStep({
  userId,
  stepId,
  status,
}: {
  userId: string;
  stepId: string;
  status: PlanStepStatus;
}): Promise<PlanStep | null> {
  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(planStep)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(planStep.id, stepId), eq(planStep.userId, userId)))
      .returning();
    if (!updated) {
      return null;
    }

    const [summary] = await tx
      .select({
        total: sql<number>`count(*)::int`,
        unfinished: sql<number>`count(*) filter (where ${planStep.status} not in ('done', 'skipped'))::int`,
      })
      .from(planStep)
      .where(
        and(eq(planStep.planId, updated.planId), eq(planStep.userId, userId))
      );
    const [current] = await tx
      .select({ status: plan.status })
      .from(plan)
      .where(and(eq(plan.id, updated.planId), eq(plan.userId, userId)))
      .limit(1);
    if (current?.status !== "archived") {
      await tx
        .update(plan)
        .set({
          status:
            summary.total > 0 && summary.unfinished === 0
              ? "completed"
              : "active",
          updatedAt: new Date(),
        })
        .where(and(eq(plan.id, updated.planId), eq(plan.userId, userId)));
    }
    return updated;
  });
}

export async function updatePlan({
  userId,
  planId,
  patch,
}: {
  userId: string;
  planId: string;
  patch: {
    objective?: string;
    status?: Plan["status"];
  };
}): Promise<Plan | null> {
  const [updated] = await db
    .update(plan)
    .set({
      ...patch,
      updatedAt: new Date(),
    })
    .where(and(eq(plan.id, planId), eq(plan.userId, userId)))
    .returning();
  return updated ?? null;
}

export async function archivePlan({
  userId,
  planId,
}: {
  userId: string;
  planId: string;
}): Promise<Plan | null> {
  return await updatePlan({
    patch: { status: "archived" },
    planId,
    userId,
  });
}

// Re-plan: keep finished and skipped steps, replace everything still open.
export async function replanSteps({
  userId,
  planId,
  steps,
}: {
  userId: string;
  planId: string;
  steps: string[];
}): Promise<{ steps: PlanStep[] } | null> {
  if (steps.length === 0) {
    throw new PublicError("A plan must contain at least one step.");
  }
  await assertPlanOwned(userId, planId);

  return db.transaction(async (tx) => {
    await tx
      .delete(planStep)
      .where(
        and(
          eq(planStep.planId, planId),
          eq(planStep.userId, userId),
          inArray(planStep.status, ["pending", "in_progress"])
        )
      );

    const kept = await tx
      .select()
      .from(planStep)
      .where(and(eq(planStep.planId, planId), eq(planStep.userId, userId)))
      .orderBy(asc(planStep.position), asc(planStep.id));

    const offset = kept.reduce((max, step) => Math.max(max, step.position), 0);
    const added = steps.length
      ? await tx
          .insert(planStep)
          .values(
            steps.map((title, index) => ({
              planId,
              position: offset + index + 1,
              title,
              userId,
            }))
          )
          .returning()
      : [];

    await tx
      .update(plan)
      .set({ status: "active", updatedAt: sql`now()` })
      .where(and(eq(plan.id, planId), eq(plan.userId, userId)));

    return { steps: [...kept, ...added] };
  });
}

export async function saveMemory({
  userId,
  key,
  content,
  kind = "fact",
  autoSaved = false,
  source,
  sourceId,
}: {
  userId: string;
  key: string;
  content: string;
  kind?: BusinessMemory["kind"];
  autoSaved?: boolean;
  source?: string;
  sourceId?: string;
}): Promise<BusinessMemory> {
  if (key.startsWith(DECISION_MEMORY_KEY_PREFIX)) {
    throw new PublicError(
      "Approval decisions stay on the approval record, not in business memory."
    );
  }
  const [saved] = await db
    .insert(businessMemory)
    .values({
      autoSaved,
      content,
      key,
      kind,
      source: source ?? null,
      sourceId: sourceId ?? null,
      userId,
    })
    .onConflictDoUpdate({
      set: {
        autoSaved,
        content,
        kind,
        source: source ?? null,
        sourceId: sourceId ?? null,
        updatedAt: new Date(),
      },
      target: [businessMemory.userId, businessMemory.key],
    })
    .returning();
  const { indexBusinessMemory } = await import("@/lib/memory/index-write");
  await indexBusinessMemory({
    content: saved.content,
    id: saved.id,
    userId,
  }).catch(() => undefined);
  return saved;
}

export function listMemory({
  userId,
  kind,
}: {
  userId: string;
  kind?: BusinessMemory["kind"];
}): Promise<BusinessMemory[]> {
  return db
    .select()
    .from(businessMemory)
    .where(
      and(
        eq(businessMemory.userId, userId),
        notLike(businessMemory.key, `${DECISION_MEMORY_KEY_PREFIX}%`),
        kind ? eq(businessMemory.kind, kind) : undefined
      )
    )
    .orderBy(asc(businessMemory.key))
    .limit(200);
}

// Keys are often retyped by the model, and it may use typographic dashes or
// stray spaces that look the same but are different characters. Compare keys
// in a normalized form so the same key always matches.
function normalizeKey(key: string) {
  return key
    .normalize("NFKC")
    .replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export async function updateMemoryById({
  userId,
  id,
  content,
  kind,
}: {
  userId: string;
  id: string;
  content: string;
  kind?: BusinessMemory["kind"];
}): Promise<BusinessMemory | null> {
  const trimmed = content.trim();
  if (!trimmed) {
    throw new PublicError("A memory needs content.");
  }
  const [saved] = await db
    .update(businessMemory)
    .set({
      autoSaved: false,
      content: trimmed,
      ...(kind ? { kind } : {}),
      source: "owner",
      updatedAt: new Date(),
    })
    .where(and(eq(businessMemory.userId, userId), eq(businessMemory.id, id)))
    .returning();
  if (!saved) {
    return null;
  }
  const { indexBusinessMemory } = await import("@/lib/memory/index-write");
  await indexBusinessMemory({
    content: saved.content,
    id: saved.id,
    userId,
  }).catch(() => undefined);
  return saved;
}

// Deletes one memory the owner chose on the Memory page. Only their own rows match.
export async function deleteMemoryById({
  userId,
  id,
}: {
  userId: string;
  id: string;
}): Promise<boolean> {
  const deleted = await db
    .delete(businessMemory)
    .where(and(eq(businessMemory.userId, userId), eq(businessMemory.id, id)))
    .returning({ id: businessMemory.id });
  return deleted.length > 0;
}

export async function forgetMemory({
  userId,
  key,
}: {
  userId: string;
  key: string;
}): Promise<boolean> {
  const exact = await db
    .delete(businessMemory)
    .where(and(eq(businessMemory.userId, userId), eq(businessMemory.key, key)))
    .returning({ id: businessMemory.id });
  if (exact.length > 0) {
    return true;
  }
  const wanted = normalizeKey(key);
  const rows = await db
    .select({ id: businessMemory.id, key: businessMemory.key })
    .from(businessMemory)
    .where(
      and(
        eq(businessMemory.userId, userId),
        sql`lower(regexp_replace(${businessMemory.key}, '[^a-zA-Z0-9]+', '-', 'g')) = ${wanted}`
      )
    )
    .limit(20);
  const ids = rows
    .filter((row) => normalizeKey(row.key) === wanted)
    .map((row) => row.id);
  if (ids.length === 0) {
    return false;
  }
  const deleted = await db
    .delete(businessMemory)
    .where(
      and(eq(businessMemory.userId, userId), inArray(businessMemory.id, ids))
    )
    .returning({ id: businessMemory.id });
  return deleted.length > 0;
}

async function assertPlanOwned(userId: string, planId: string) {
  const [found] = await db
    .select({ id: plan.id })
    .from(plan)
    .where(and(eq(plan.id, planId), eq(plan.userId, userId)))
    .limit(1);
  if (!found) {
    throw new PublicError("Plan not found");
  }
}

export async function getUserTimeZone(userId: string): Promise<string | null> {
  const [found] = await db
    .select({ timeZone: user.timeZone })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return found?.timeZone ?? null;
}

export async function setUserTimeZone(
  userId: string,
  timeZone: string
): Promise<void> {
  if (!isValidTimeZone(timeZone)) {
    throw new PublicError("Invalid IANA time zone.");
  }
  await db
    .update(user)
    .set({ timeZone, updatedAt: new Date() })
    .where(eq(user.id, userId));
}

function isValidTimeZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format();
    return true;
  } catch {
    return false;
  }
}

// Open tasks counted in the database, per priority: the total and the overdue ones. Not capped, so
// the dashboard's figures are the whole list.
export async function openTaskCounts(
  userId: string,
  now: Date = new Date()
): Promise<{ overdue: number; priority: string; total: number }[]> {
  const rows = await db
    .select({
      overdue: sql<number>`count(*) filter (where ${task.dueAt} < ${now.toISOString()}::timestamptz)::int`,
      priority: task.priority,
      total: sql<number>`count(*)::int`,
    })
    .from(task)
    .where(
      and(
        eq(task.userId, userId),
        ne(task.status, "done"),
        ne(task.status, "cancelled")
      )
    )
    .groupBy(task.priority);
  return rows.map((row) => ({
    overdue: Number(row.overdue),
    priority: row.priority,
    total: Number(row.total),
  }));
}
