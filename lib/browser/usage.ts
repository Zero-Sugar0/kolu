import "server-only";

import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { BROWSER_OVERAGE_USD_PER_MINUTE } from "@/lib/billing/allowances";
import { settleBillingCharge } from "@/lib/billing/charge";
import { browserMinutesIdempotencyKey } from "@/lib/billing/charge-keys";
import { reportOverageMinutes } from "@/lib/billing/overage";
import { planCode, planFromCode } from "@/lib/billing/plan-code";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import {
  BROWSER_MINUTE_USD,
  canDebitBrowserMinute,
  shouldCountBrowserMinute,
} from "@/lib/browser/allowance";
import { db } from "@/lib/db/queries";
import { usageEvent } from "@/lib/db/schema";
import { usageCycleFor } from "@/lib/usage/cycle";
import { recordUsage, recordUsageOrThrow } from "@/lib/usage/usage";

async function browserMinuteState(userId: string, now: Date) {
  const cycle = await usageCycleFor(userId, now);
  const [sum] = await db
    .select({
      minutes: sql<number>`coalesce(sum(${usageEvent.quantity}), 0)::float`,
    })
    .from(usageEvent)
    .where(
      and(
        eq(usageEvent.userId, userId),
        eq(usageEvent.kind, "browser_minute"),
        gte(usageEvent.createdAt, cycle.start)
      )
    );
  // Included and overage minutes both count as the active minute, so a burst
  // of tool calls is billed once per minute whichever kind it is.
  const [latest] = await db
    .select({ createdAt: usageEvent.createdAt })
    .from(usageEvent)
    .where(
      and(
        eq(usageEvent.userId, userId),
        inArray(usageEvent.kind, ["browser_minute", "browser_overage"])
      )
    )
    .orderBy(desc(usageEvent.createdAt))
    .limit(1);
  return {
    lastAt: latest ? latest.createdAt.getTime() : null,
    used: Number(sum?.minutes ?? 0),
  };
}

// Counts one active browser minute. Minutes inside the plan's browser hours
// are included. Minutes past them are charged at $0.10 an hour and sent to Polar
// through the BillingCharge outbox. A burst of tool calls inside the same minute
// counts once. Never throws.
export async function recordBrowserMinute(userId: string, now = new Date()) {
  try {
    const plan = await entitledPlanFor(userId);
    const state = await browserMinuteState(userId, now);
    if (!shouldCountBrowserMinute(state.lastAt, now.getTime())) {
      return;
    }
    if (canDebitBrowserMinute(state.used, plan)) {
      await recordUsage({
        costUsd: BROWSER_MINUTE_USD,
        kind: "browser_minute",
        quantity: 1,
        userId,
      });
      return;
    }
    if (!plan) {
      return;
    }
    const { overageCapReached } = await import("@/lib/billing/cap");
    if (await overageCapReached(userId)) {
      return;
    }
    const minuteBucket = Math.floor(now.getTime() / 60_000);
    const sourceId = String(minuteBucket);
    const idempotencyKey = browserMinutesIdempotencyKey(userId, minuteBucket);
    await settleBillingCharge({
      idempotencyKey,
      kind: "browser",
      prepare: () =>
        Promise.resolve({
          minutes: 1,
          planCode: planCode(plan),
        }),
      reportPolar: async (payload) => {
        await reportOverageMinutes({
          externalId: idempotencyKey,
          meter: "browser",
          minutes: payload.minutes ?? 0,
          plan: planFromCode(payload.planCode ?? 0) ?? plan,
          required: true,
          userId,
        });
      },
      sourceId,
      userId,
      writeUsage: async (_payload, tx) => {
        await recordUsageOrThrow(
          {
            costUsd: BROWSER_OVERAGE_USD_PER_MINUTE,
            kind: "browser_overage",
            quantity: 1,
            userId,
          },
          tx
        );
      },
    });
  } catch (error) {
    console.warn("[usage] could not record browser time", error);
  }
}

export async function browserOverageBlocked(userId: string): Promise<boolean> {
  const plan = await entitledPlanFor(userId);
  const state = await browserMinuteState(userId, new Date());
  return !canDebitBrowserMinute(state.used, plan);
}
