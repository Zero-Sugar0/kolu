import "server-only";

import { and, eq, gte, sql } from "drizzle-orm";
import {
  CALL_OVERAGE_USD,
  includedCallMinutes,
  splitCallMinutes,
} from "@/lib/billing/allowances";
import { settleBillingCharge } from "@/lib/billing/charge";
import { callMinutesIdempotencyKey } from "@/lib/billing/charge-keys";
import { reportOverageMinutes } from "@/lib/billing/overage";
import { planCode, planFromCode } from "@/lib/billing/plan-code";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { usageEvent } from "@/lib/db/schema";
import { usageCycleFor } from "@/lib/usage/cycle";
import { recordUsageOrThrow } from "@/lib/usage/usage";

async function includedMinutesUsed(userId: string, now: Date) {
  const cycle = await usageCycleFor(userId, now);
  const [row] = await db
    .select({
      minutes: sql<number>`coalesce(sum(${usageEvent.quantity}), 0)::float`,
    })
    .from(usageEvent)
    .where(
      and(
        eq(usageEvent.userId, userId),
        eq(usageEvent.kind, "voice_minute"),
        gte(usageEvent.createdAt, cycle.start)
      )
    );
  return Number(row?.minutes ?? 0);
}

// Counts a finished call. Minutes inside the plan stay included. Minutes past
// it are recorded at $0.14 each. With no active plan the included amount is 0.
// Failures are thrown so the bridge or Twilio can retry; the call id is the
// Polar external_id.
export async function recordCallMinutes(input: {
  callId: string;
  minutes: number;
  userId: string;
}) {
  if (!(input.minutes > 0)) {
    return;
  }
  const idempotencyKey = callMinutesIdempotencyKey(input.callId);
  await settleBillingCharge({
    idempotencyKey,
    kind: "call",
    prepare: async () => {
      const plan = await entitledPlanFor(input.userId);
      const used = await includedMinutesUsed(input.userId, new Date());
      const split = splitCallMinutes(
        used,
        input.minutes,
        includedCallMinutes(plan)
      );
      const { overageCapReached } = await import("@/lib/billing/cap");
      const skipPolar =
        split.overage > 0 && (await overageCapReached(input.userId)) ? 1 : 0;
      return {
        included: split.included,
        minutes: input.minutes,
        overage: split.overage,
        planCode: plan ? planCode(plan) : 0,
        skipPolar,
      };
    },
    reportPolar: async (payload) => {
      if ((payload.skipPolar ?? 0) > 0) {
        return;
      }
      await reportOverageMinutes({
        externalId: idempotencyKey,
        meter: "call",
        minutes: payload.overage ?? 0,
        plan: planFromCode(payload.planCode ?? 0),
        required: true,
        userId: input.userId,
      });
    },
    sourceId: input.callId,
    userId: input.userId,
    writeUsage: async (payload, tx) => {
      if ((payload.included ?? 0) > 0) {
        await recordUsageOrThrow(
          {
            kind: "voice_minute",
            quantity: payload.included ?? 0,
            userId: input.userId,
          },
          tx
        );
      }
      if ((payload.overage ?? 0) > 0) {
        await recordUsageOrThrow(
          {
            costUsd: (payload.overage ?? 0) * CALL_OVERAGE_USD,
            kind: "call_overage",
            quantity: payload.overage ?? 0,
            userId: input.userId,
          },
          tx
        );
      }
    },
  });
}
