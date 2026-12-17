import "server-only";

import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { BROWSER_OVERAGE_USD_PER_MINUTE } from "@/lib/billing/allowances";
import { reportOverageMinutes } from "@/lib/billing/overage";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import {
  BROWSER_MINUTE_USD,
  canDebitBrowserMinute,
  shouldCountBrowserMinute,
} from "@/lib/browser/allowance";
import { db } from "@/lib/db/queries";
import { usageEvent } from "@/lib/db/schema";
import { recordUsage } from "@/lib/usage/usage";

function monthStart(now: Date) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

async function browserMinuteState(userId: string, now: Date) {
  const [sum] = await db
    .select({
      minutes: sql<number>`coalesce(sum(${usageEvent.quantity}), 0)::float`,
    })
    .from(usageEvent)
    .where(
      and(
        eq(usageEvent.userId, userId),
        eq(usageEvent.kind, "browser_minute"),
        gte(usageEvent.createdAt, monthStart(now))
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
// are included. Minutes past them are charged at $0.10 an hour and sent to Polar. A
// burst of tool calls inside the same minute counts once. Never throws.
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
    await recordUsage({
      costUsd: BROWSER_OVERAGE_USD_PER_MINUTE,
      kind: "browser_overage",
      quantity: 1,
      userId,
    });
    await reportOverageMinutes({
      meter: "browser",
      minutes: 1,
      plan,
      userId,
    });
  } catch (error) {
    console.warn("[usage] could not record browser time", error);
  }
}
