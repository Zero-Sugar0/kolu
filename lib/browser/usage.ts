import "server-only";

import { and, desc, eq, gte, sql } from "drizzle-orm";
import {
  BROWSER_MINUTE_USD,
  type BrowserPlan,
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
  const [latest] = await db
    .select({ createdAt: usageEvent.createdAt })
    .from(usageEvent)
    .where(
      and(eq(usageEvent.userId, userId), eq(usageEvent.kind, "browser_minute"))
    )
    .orderBy(desc(usageEvent.createdAt))
    .limit(1);
  return {
    lastAt: latest ? latest.createdAt.getTime() : null,
    used: Number(sum?.minutes ?? 0),
  };
}

// True when this action may use the browser. A new minute is refused once the
// plan's credit is spent. An action inside a minute already debited is allowed.
// A usage-store failure allows the action, so a ledger problem does not take
// the browser down.
export async function browserCreditOpen(
  userId: string,
  plan: BrowserPlan | null = null,
  now = new Date()
) {
  try {
    const state = await browserMinuteState(userId, now);
    if (!shouldCountBrowserMinute(state.lastAt, now.getTime())) {
      return true;
    }
    return canDebitBrowserMinute(state.used, plan);
  } catch (error) {
    console.warn("[usage] could not read browser credit", error);
    return true;
  }
}

// Debits one browser minute. A burst of tool calls inside the same minute
// counts once. Never throws.
export async function recordBrowserMinute(
  userId: string,
  plan: BrowserPlan | null = null,
  now = new Date()
) {
  try {
    const state = await browserMinuteState(userId, now);
    if (!shouldCountBrowserMinute(state.lastAt, now.getTime())) {
      return;
    }
    if (!canDebitBrowserMinute(state.used, plan)) {
      return;
    }
    await recordUsage({
      costUsd: BROWSER_MINUTE_USD,
      kind: "browser_minute",
      quantity: 1,
      userId,
    });
  } catch (error) {
    console.warn("[usage] could not record browser time", error);
  }
}
