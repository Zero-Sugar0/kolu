import "server-only";

import { and, desc, eq } from "drizzle-orm";
import {
  BROWSER_MINUTE_USD,
  shouldCountBrowserMinute,
} from "@/lib/browser/allowance";
import { db } from "@/lib/db/queries";
import { usageEvent } from "@/lib/db/schema";
import { recordUsage } from "@/lib/usage/usage";

// Counts one browser minute for this user. A burst of tool calls inside the
// same minute counts once. A quiet stretch does not add minutes. Never throws:
// a lost row must not break the browser action that caused it.
export async function recordBrowserMinute(userId: string, now = new Date()) {
  try {
    const [latest] = await db
      .select({ createdAt: usageEvent.createdAt })
      .from(usageEvent)
      .where(
        and(
          eq(usageEvent.userId, userId),
          eq(usageEvent.kind, "browser_minute")
        )
      )
      .orderBy(desc(usageEvent.createdAt))
      .limit(1);
    const lastAt = latest ? latest.createdAt.getTime() : null;
    if (!shouldCountBrowserMinute(lastAt, now.getTime())) {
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
