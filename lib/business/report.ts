import "server-only";

import { and, asc, eq, gte, isNotNull, lt, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { plan, planStep, task } from "@/lib/db/schema";

const DAY_MS = 24 * 60 * 60 * 1000;

// A snapshot of the user's business work: what is open, what is late, what is
// coming up, what finished this week, and how far each active plan has got.
// Only the user's own rows are read.
export async function buildBusinessReport(userId: string) {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
  const weekAhead = new Date(now.getTime() + 7 * DAY_MS);
  const live = and(
    eq(task.userId, userId),
    ne(task.status, "done"),
    ne(task.status, "cancelled")
  );

  const [countsRow] = await db
    .select({
      // Raw SQL cannot take a Date as a parameter, so the times go as ISO text.
      dueThisWeek: sql<number>`count(*) filter (where ${task.dueAt} >= ${now.toISOString()}::timestamptz and ${task.dueAt} < ${weekAhead.toISOString()}::timestamptz)::int`,
      open: sql<number>`count(*)::int`,
      overdue: sql<number>`count(*) filter (where ${task.dueAt} < ${now.toISOString()}::timestamptz)::int`,
    })
    .from(task)
    .where(live);

  const [doneRow] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(task)
    .where(
      and(
        eq(task.userId, userId),
        eq(task.status, "done"),
        isNotNull(task.completedAt),
        gte(task.completedAt, weekAgo)
      )
    );

  const overdueTasks = await db
    .select({ dueAt: task.dueAt, priority: task.priority, title: task.title })
    .from(task)
    .where(and(live, lt(task.dueAt, now)))
    .orderBy(asc(task.dueAt))
    .limit(5);

  const upcomingTasks = await db
    .select({ dueAt: task.dueAt, priority: task.priority, title: task.title })
    .from(task)
    .where(and(live, gte(task.dueAt, now), lt(task.dueAt, weekAhead)))
    .orderBy(asc(task.dueAt))
    .limit(5);

  const activePlans = await db
    .select({ id: plan.id, objective: plan.objective })
    .from(plan)
    .where(and(eq(plan.userId, userId), eq(plan.status, "active")))
    .orderBy(asc(plan.createdAt))
    .limit(10);

  const planIds = activePlans.map((row) => row.id);
  const stepRows =
    planIds.length === 0
      ? []
      : await db
          .select({
            planId: planStep.planId,
            status: planStep.status,
            value: sql<number>`count(*)::int`,
          })
          .from(planStep)
          .where(
            and(
              eq(planStep.userId, userId),
              sql`${planStep.planId} in (${sql.join(
                planIds.map((id) => sql`${id}`),
                sql`, `
              )})`
            )
          )
          .groupBy(planStep.planId, planStep.status);

  const plans = activePlans.map((row) => {
    const steps = stepRows.filter((step) => step.planId === row.id);
    const total = steps.reduce((sum, step) => sum + step.value, 0);
    const done = steps
      .filter((step) => step.status === "done" || step.status === "skipped")
      .reduce((sum, step) => sum + step.value, 0);
    return {
      id: row.id,
      objective: row.objective,
      stepsDone: done,
      stepsTotal: total,
    };
  });

  return {
    activePlans: plans,
    generatedAt: now.toISOString(),
    overdueTasks: overdueTasks.map((row) => ({
      dueAt: row.dueAt?.toISOString() ?? null,
      priority: row.priority,
      title: row.title,
    })),
    tasks: {
      doneLastSevenDays: doneRow?.value ?? 0,
      dueThisWeek: countsRow?.dueThisWeek ?? 0,
      open: countsRow?.open ?? 0,
      overdue: countsRow?.overdue ?? 0,
    },
    upcomingTasks: upcomingTasks.map((row) => ({
      dueAt: row.dueAt?.toISOString() ?? null,
      priority: row.priority,
      title: row.title,
    })),
  };
}
