import "server-only";

import { and, asc, desc, eq, gte, inArray, ne, notLike, or } from "drizzle-orm";
import { DECISION_MEMORY_KEY_PREFIX } from "@/lib/business/memory-policy";
import { db } from "@/lib/db/queries";
import {
  agentTimer,
  businessMemory,
  calendarEvent,
  composioTriggerEvent,
  plan,
  planStep,
  task,
} from "@/lib/db/schema";

const DAY_MS = 24 * 60 * 60 * 1000;

// Reads only the signed-in user's rows. Each query is filtered by userId, so
// the page never shows another user's work.
export async function getWorkbookData(userId: string) {
  const now = Date.now();
  const [tasks, plans, memory, activity, events, timers] = await Promise.all([
    db
      .select()
      .from(task)
      .where(eq(task.userId, userId))
      .orderBy(desc(task.updatedAt))
      .limit(300),
    db
      .select()
      .from(plan)
      .where(eq(plan.userId, userId))
      .orderBy(desc(plan.updatedAt))
      .limit(100),
    db
      .select({
        autoSaved: businessMemory.autoSaved,
        content: businessMemory.content,
        id: businessMemory.id,
        key: businessMemory.key,
        kind: businessMemory.kind,
        source: businessMemory.source,
        updatedAt: businessMemory.updatedAt,
      })
      .from(businessMemory)
      .where(
        and(
          eq(businessMemory.userId, userId),
          notLike(businessMemory.key, `${DECISION_MEMORY_KEY_PREFIX}%`)
        )
      )
      .orderBy(asc(businessMemory.kind), asc(businessMemory.key))
      .limit(300),
    db
      .select({
        chatId: composioTriggerEvent.chatId,
        createdAt: composioTriggerEvent.createdAt,
        error: composioTriggerEvent.error,
        id: composioTriggerEvent.id,
        result: composioTriggerEvent.result,
        status: composioTriggerEvent.status,
        triggerSlug: composioTriggerEvent.triggerSlug,
      })
      .from(composioTriggerEvent)
      .where(eq(composioTriggerEvent.userId, userId))
      .orderBy(desc(composioTriggerEvent.createdAt))
      .limit(50),
    // The calendar shows events from the last 60 days onward, and reminders that
    // are still waiting or fired in the last two weeks.
    db
      .select()
      .from(calendarEvent)
      .where(
        and(
          eq(calendarEvent.userId, userId),
          eq(calendarEvent.status, "active"),
          gte(calendarEvent.startsAt, new Date(now - 60 * DAY_MS))
        )
      )
      .orderBy(asc(calendarEvent.startsAt))
      .limit(500),
    db
      .select()
      .from(agentTimer)
      .where(
        and(
          eq(agentTimer.userId, userId),
          ne(agentTimer.kind, "arm"),
          or(
            inArray(agentTimer.status, ["scheduling", "scheduled", "firing"]),
            gte(agentTimer.firedAt, new Date(now - 14 * DAY_MS))
          )
        )
      )
      .orderBy(asc(agentTimer.fireAt))
      .limit(300),
  ]);

  const planIds = plans.map((item) => item.id);
  const steps = planIds.length
    ? await db
        .select()
        .from(planStep)
        .where(
          and(eq(planStep.userId, userId), inArray(planStep.planId, planIds))
        )
        .orderBy(asc(planStep.position))
    : [];

  return { activity, events, memory, plans, steps, tasks, timers };
}

export type WorkbookData = Awaited<ReturnType<typeof getWorkbookData>>;
