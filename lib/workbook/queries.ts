import "server-only";

import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  businessMemory,
  composioTriggerEvent,
  plan,
  planStep,
  task,
} from "@/lib/db/schema";

// Reads only the signed-in user's rows. Each query is filtered by userId, so
// the page never shows another user's work.
export async function getWorkbookData(userId: string) {
  const [tasks, plans, memory, activity] = await Promise.all([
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
      .select()
      .from(businessMemory)
      .where(eq(businessMemory.userId, userId))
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

  return { activity, memory, plans, steps, tasks };
}

export type WorkbookData = Awaited<ReturnType<typeof getWorkbookData>>;
