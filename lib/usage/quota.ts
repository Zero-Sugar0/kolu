import "server-only";

import { and, eq, gte, sql } from "drizzle-orm";
import { entitledPlan } from "@/lib/billing/subscription-events";
import { getSubscription } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { usageEvent } from "@/lib/db/schema";
import { unitFits } from "@/lib/usage/quota-rules";
import type { UsageKind } from "@/lib/usage/rates";
import { usageWindowStart } from "@/lib/usage/window";

// Reserves one unit of a monthly allowance before the action runs. A lock per user and kind
// means two actions at the same moment cannot both take the last unit. The caller releases the
// reservation if the action does not run.

export type UnitReservation =
  | { id: string; ok: true }
  | { error: string; ok: false };

async function windowStart(userId: string, now: Date): Promise<Date> {
  const monthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  );
  const subscription = await getSubscription(userId);
  return usageWindowStart({
    monthStart,
    periodStartsAt: subscription.periodStartsAt ?? null,
    plan: entitledPlan(subscription.plan, subscription.status),
  });
}

export async function reserveMonthlyUnit(input: {
  kind: Extract<UsageKind, "app_call" | "automation">;
  limit: number;
  refusal: string;
  userId: string;
  now?: Date;
}): Promise<UnitReservation> {
  const since = await windowStart(input.userId, input.now ?? new Date());
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`unit:${input.kind}:${input.userId}`}))`
    );
    const [used] = await tx
      .select({
        total: sql<number>`coalesce(sum(${usageEvent.quantity}), 0)::float`,
      })
      .from(usageEvent)
      .where(
        and(
          eq(usageEvent.userId, input.userId),
          eq(usageEvent.kind, input.kind),
          gte(usageEvent.createdAt, since)
        )
      );
    if (!unitFits(used?.total ?? 0, input.limit)) {
      return { error: input.refusal, ok: false as const };
    }
    const [row] = await tx
      .insert(usageEvent)
      .values({
        costUsd: 0,
        kind: input.kind,
        quantity: 1,
        userId: input.userId,
      })
      .returning({ id: usageEvent.id });
    return { id: row.id, ok: true as const };
  });
}

// Gives a reserved unit back, for an action that did not run.
export async function releaseMonthlyUnit(id: string): Promise<void> {
  try {
    await db.delete(usageEvent).where(eq(usageEvent.id, id));
  } catch (error) {
    console.warn("[usage] could not release a reserved unit", error);
  }
}
