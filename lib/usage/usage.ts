import "server-only";

import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { usageEvent } from "@/lib/db/schema";
import {
  estimatedCostUsd,
  USAGE_KINDS,
  type UsageKind,
} from "@/lib/usage/rates";

// Records usage without ever failing the action that caused it. A lost row only
// understates usage, so it is logged rather than thrown.
export async function recordUsage(input: {
  kind: UsageKind;
  quantity: number;
  userId: string;
}) {
  if (!(Number.isFinite(input.quantity) && input.quantity > 0)) {
    return;
  }
  try {
    await db.insert(usageEvent).values({
      kind: input.kind,
      quantity: input.quantity,
      userId: input.userId,
    });
  } catch (error) {
    console.warn("[usage] could not record usage", input.kind, error);
  }
}

export type UsageSummaryRow = {
  estimatedCostUsd: number;
  kind: UsageKind;
  quantity: number;
};

// Usage since the start of the current month (UTC), one row per kind.
export async function monthlyUsage(
  userId: string,
  now: Date = new Date()
): Promise<UsageSummaryRow[]> {
  const monthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  );
  const rows = await db
    .select({
      kind: usageEvent.kind,
      quantity: sql<number>`coalesce(sum(${usageEvent.quantity}), 0)::float`,
    })
    .from(usageEvent)
    .where(
      and(eq(usageEvent.userId, userId), gte(usageEvent.createdAt, monthStart))
    )
    .groupBy(usageEvent.kind);
  const byKind = new Map(rows.map((row) => [row.kind, Number(row.quantity)]));
  return USAGE_KINDS.map((kind) => {
    const quantity = byKind.get(kind) ?? 0;
    return {
      estimatedCostUsd: estimatedCostUsd(kind, quantity),
      kind,
      quantity,
    };
  });
}

// Meeting time is billed from when the meeting was requested to when it ended.
export async function recordMeetingUsage(input: {
  endedAt: Date;
  startedAt: Date;
  userId: string;
}) {
  const hours =
    (input.endedAt.getTime() - input.startedAt.getTime()) / (60 * 60 * 1000);
  await recordUsage({
    kind: "meeting_hour",
    quantity: Math.max(0, hours),
    userId: input.userId,
  });
}
