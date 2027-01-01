import "server-only";

import { eq } from "drizzle-orm";
import { overageLines, overageTotalUsd } from "@/lib/billing/overage-spend";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";
import { monthlyUsage } from "@/lib/usage/usage";

export const OVERAGE_CAP_REACHED =
  "This cycle's overage spend cap is reached, so this was not started. Raise the cap on the usage page to continue.";

export async function overageSpendCapCents(
  userId: string
): Promise<number | null> {
  const [row] = await db
    .select({ cap: user.overageSpendCapCents })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return row?.cap ?? null;
}

export async function setOverageSpendCapCents(
  userId: string,
  capCents: number | null
): Promise<void> {
  await db
    .update(user)
    .set({ overageSpendCapCents: capCents, updatedAt: new Date() })
    .where(eq(user.id, userId));
}

export async function overageSpendUsd(userId: string): Promise<number> {
  const plan = await entitledPlanFor(userId);
  const rows = await monthlyUsage(userId);
  return overageTotalUsd(overageLines(rows, plan));
}

// True when a cap is set and this cycle's overage has already reached it.
export async function overageCapReached(userId: string): Promise<boolean> {
  const cap = await overageSpendCapCents(userId);
  if (cap === null) {
    return false;
  }
  const spentCents = Math.round((await overageSpendUsd(userId)) * 100);
  return spentCents >= cap;
}
