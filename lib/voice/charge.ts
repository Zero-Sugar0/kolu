import "server-only";

import { and, eq, gte, sql } from "drizzle-orm";
import {
  CALL_OVERAGE_USD,
  includedCallMinutes,
  splitCallMinutes,
} from "@/lib/billing/allowances";
import { reportOverageMinutes } from "@/lib/billing/overage";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { usageEvent } from "@/lib/db/schema";
import { recordUsage } from "@/lib/usage/usage";

function monthStart(now: Date) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

async function includedMinutesUsed(userId: string, now: Date) {
  const [row] = await db
    .select({
      minutes: sql<number>`coalesce(sum(${usageEvent.quantity}), 0)::float`,
    })
    .from(usageEvent)
    .where(
      and(
        eq(usageEvent.userId, userId),
        eq(usageEvent.kind, "voice_minute"),
        gte(usageEvent.createdAt, monthStart(now))
      )
    );
  return Number(row?.minutes ?? 0);
}

// Counts a finished call. Minutes inside the plan stay included. Minutes past
// it are recorded at $0.10 each. Until a subscription is stored on the account,
// the included amount is the Starter credit.
export async function recordCallMinutes(userId: string, minutes: number) {
  if (!(minutes > 0)) {
    return;
  }
  try {
    const plan = await entitledPlanFor(userId);
    const used = await includedMinutesUsed(userId, new Date());
    const split = splitCallMinutes(used, minutes, includedCallMinutes(plan));
    if (split.included > 0) {
      await recordUsage({
        kind: "voice_minute",
        quantity: split.included,
        userId,
      });
    }
    if (split.overage > 0) {
      await recordUsage({
        costUsd: split.overage * CALL_OVERAGE_USD,
        kind: "call_overage",
        quantity: split.overage,
        userId,
      });
      await reportOverageMinutes({
        meter: "call",
        minutes: split.overage,
        plan,
        userId,
      });
    }
  } catch (error) {
    console.warn("[usage] could not record call minutes", error);
  }
}
