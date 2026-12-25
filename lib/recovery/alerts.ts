import "server-only";

import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { ownerNotice } from "@/lib/db/schema";
import { notifyOwnerNow } from "@/lib/owner/notify";
import { loadBusinessPolicy } from "@/lib/policy/store";
import { shouldAlertOwner } from "@/lib/recovery/alert-rules";

export async function alertOwnerFailure(input: {
  critical: boolean;
  source: string;
  text: string;
  userId: string;
}) {
  const policy = await loadBusinessPolicy(input.userId);
  const [recent] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(ownerNotice)
    .where(
      and(
        eq(ownerNotice.userId, input.userId),
        gte(ownerNotice.createdAt, new Date(Date.now() - 60 * 60 * 1000))
      )
    );
  if (
    !shouldAlertOwner({
      critical: input.critical,
      noticesSentLastHour: recent?.count ?? 0,
      now: new Date(),
      quietHours: policy.quietHours,
    })
  ) {
    return { delivered: "none" as const, limited: true };
  }
  return notifyOwnerNow({
    text: `[${input.source}] ${input.text}`,
    userId: input.userId,
  });
}
