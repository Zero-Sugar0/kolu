import "server-only";

import { asc, eq, sql } from "drizzle-orm";
import { reportOverageCents } from "@/lib/billing/overage";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { voicePhoneNumber } from "@/lib/db/schema";
import { recordUsage } from "@/lib/usage/usage";
import { extraNumberCents, INCLUDED_NUMBERS } from "@/lib/voice/number-rules";

// Extra phone numbers need an active plan: the first number is included, and every number
// after it is billed monthly. Called before a number is bought.
export async function assertCanBuyNumber(userId: string): Promise<void> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(voicePhoneNumber)
    .where(eq(voicePhoneNumber.userId, userId));
  if ((row?.count ?? 0) < INCLUDED_NUMBERS) {
    return;
  }
  const plan = await entitledPlanFor(userId);
  if (!plan) {
    throw new Error(
      "Your first number is included. Extra numbers need an active plan."
    );
  }
}

// Once a month: bills every owner's extra numbers to Polar, at each number's price. An
// owner without an active plan is not billed, and the numbers are left as they are.
export async function billExtraNumbers(): Promise<{
  billed: number;
  owners: number;
}> {
  const owners = (await db.execute(sql`
    SELECT "userId" AS "userId"
    FROM "VoicePhoneNumber"
    GROUP BY "userId"
    HAVING count(*) > ${INCLUDED_NUMBERS}
    LIMIT 500
  `)) as unknown as { userId: string }[];

  let billed = 0;
  for (const owner of owners) {
    // biome-ignore lint/performance/noAwaitInLoops: owners are billed in turn
    const numbers = await db
      .select({ priceCents: voicePhoneNumber.priceCents })
      .from(voicePhoneNumber)
      .where(eq(voicePhoneNumber.userId, owner.userId))
      .orderBy(asc(voicePhoneNumber.createdAt));
    // biome-ignore lint/performance/noAwaitInLoops: owners are billed in turn
    const plan = await entitledPlanFor(owner.userId);
    if (!plan) {
      continue;
    }
    const cents = extraNumberCents(numbers);
    // biome-ignore lint/performance/noAwaitInLoops: owners are billed in turn
    await recordUsage({
      costUsd: cents / 100,
      kind: "extra_number",
      quantity: numbers.length - INCLUDED_NUMBERS,
      userId: owner.userId,
    });
    // biome-ignore lint/performance/noAwaitInLoops: owners are billed in turn
    await reportOverageCents({
      cents,
      meter: "extra_number",
      plan,
      userId: owner.userId,
    });
    billed += 1;
  }
  return { billed, owners: owners.length };
}
