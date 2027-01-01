import "server-only";

import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import { settleBillingCharge } from "@/lib/billing/charge";
import {
  extraNumberIdempotencyKey,
  utcBillingPeriod,
} from "@/lib/billing/charge-keys";
import { reportOverageCents } from "@/lib/billing/overage";
import { planCode, planFromCode } from "@/lib/billing/plan-code";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { voicePhoneNumber } from "@/lib/db/schema";
import { recordUsageOrThrow } from "@/lib/usage/usage";
import {
  extraNumberCents,
  extraNumbers,
  INCLUDED_NUMBERS,
  LAPSE_GRACE_DAYS,
  lapseAction,
} from "@/lib/voice/number-rules";
import { readAllPages } from "@/lib/voice/paging";

const OWNER_PAGE = 500;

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

// Once a month, for each owner with extra numbers:
// - With an active plan: the extra numbers are billed to Polar at each price plus the
//   fee, and any lapse is cleared.
// - Without one: the extra numbers are paused (they take no calls) and the owner is told.
//   After LAPSE_GRACE_DAYS they are released. The first number is never paused or released.
// `release` and `notify` are passed in by the route, so this module does not import the
// number service or the channel code (which import this module).
export type ExtraNumberEffects = {
  notify: (userId: string, text: string) => Promise<void>;
  release: (userId: string, numberId: string) => Promise<unknown>;
};

export async function billExtraNumbers(
  effects: ExtraNumberEffects,
  now: Date = new Date()
): Promise<{
  billed: number;
  owners: number;
  paused: number;
  released: number;
}> {
  // Every owner with extra numbers, read in pages of OWNER_PAGE in a fixed order. The old
  // single query stopped at 500 owners, and always the same 500, so the rest were never billed.
  const userIds = await readAllPages(
    async (after) =>
      (
        (await db.execute(sql`
          SELECT "userId" AS "userId"
          FROM "VoicePhoneNumber"
          WHERE ${after === null ? sql`TRUE` : sql`"userId" > ${after}`}
          GROUP BY "userId"
          HAVING count(*) > ${INCLUDED_NUMBERS}
          ORDER BY "userId"
          LIMIT ${OWNER_PAGE}
        `)) as unknown as { userId: string }[]
      ).map((row) => row.userId),
    OWNER_PAGE
  );
  const owners = userIds.map((userId) => ({ userId }));

  let billed = 0;
  let paused = 0;
  let released = 0;
  let billingError: unknown;
  for (const owner of owners) {
    // biome-ignore lint/performance/noAwaitInLoops: owners are handled in turn
    const numbers = await db
      .select({
        e164: voicePhoneNumber.e164,
        id: voicePhoneNumber.id,
        lapsedSince: voicePhoneNumber.lapsedSince,
        priceCents: voicePhoneNumber.priceCents,
      })
      .from(voicePhoneNumber)
      .where(eq(voicePhoneNumber.userId, owner.userId))
      .orderBy(asc(voicePhoneNumber.createdAt));
    const plan = await entitledPlanFor(owner.userId);

    if (plan) {
      await db
        .update(voicePhoneNumber)
        .set({ lapsedSince: null })
        .where(
          and(
            eq(voicePhoneNumber.userId, owner.userId),
            isNotNull(voicePhoneNumber.lapsedSince)
          )
        );
      const cents = extraNumberCents(numbers);
      const billingPeriod = utcBillingPeriod(now);
      const idempotencyKey = extraNumberIdempotencyKey(
        owner.userId,
        billingPeriod
      );
      try {
        await settleBillingCharge({
          idempotencyKey,
          kind: "extra_number",
          prepare: () =>
            Promise.resolve({
              cents,
              planCode: planCode(plan),
              quantity: extraNumbers(numbers).length,
            }),
          reportPolar: async (payload) => {
            await reportOverageCents({
              cents: payload.cents ?? 0,
              externalId: idempotencyKey,
              meter: "extra_number",
              plan: planFromCode(payload.planCode ?? 0) ?? plan,
              required: true,
              userId: owner.userId,
            });
          },
          sourceId: billingPeriod,
          userId: owner.userId,
          writeUsage: async (payload, tx) => {
            await recordUsageOrThrow(
              {
                costUsd: (payload.cents ?? 0) / 100,
                kind: "extra_number",
                quantity: payload.quantity ?? extraNumbers(numbers).length,
                userId: owner.userId,
              },
              tx
            );
          },
        });
        billed += 1;
      } catch (error) {
        // Keep going so one Polar failure does not skip the rest of the owners.
        // The job still fails at the end so QStash retries the pending rows.
        billingError = error;
        console.error(
          "[voice] could not bill extra numbers",
          error instanceof Error ? error.name : "UnknownError"
        );
      }
      continue;
    }

    for (const number of extraNumbers(numbers)) {
      const action = lapseAction(number.lapsedSince, now);
      if (action === "keep") {
        continue;
      }
      if (action === "start") {
        // biome-ignore lint/performance/noAwaitInLoops: each number is handled in turn
        await db
          .update(voicePhoneNumber)
          .set({ lapsedSince: now })
          .where(eq(voicePhoneNumber.id, number.id));
        await effects.notify(
          owner.userId,
          `Your plan is not active, so ${number.e164} is paused and will not take calls. It will be released in ${LAPSE_GRACE_DAYS} days unless your plan is reactivated.`
        );
        paused += 1;
        continue;
      }
      try {
        await effects.release(owner.userId, number.id);
      } catch (error) {
        // One number that fails to release must not stop the others or the job.
        console.error(
          "[voice] could not release a lapsed number",
          error instanceof Error ? error.name : "UnknownError"
        );
        continue;
      }
      await effects.notify(
        owner.userId,
        `${number.e164} was released, because your plan has not been active for ${LAPSE_GRACE_DAYS} days.`
      );
      released += 1;
    }
  }
  if (billingError) {
    throw billingError;
  }
  return { billed, owners: owners.length, paused, released };
}
