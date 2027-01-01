import "server-only";

import { and, eq, isNotNull } from "drizzle-orm";
import { settleBillingCharge } from "@/lib/billing/charge";
import {
  reportOverageCents,
  reportOverageMinutes,
} from "@/lib/billing/overage";
import { planFromCode } from "@/lib/billing/plan-code";
import { db } from "@/lib/db/queries";
import { billingCharge } from "@/lib/db/schema";

const RETRY_LIMIT = 100;

// Re-sends Polar events for charges whose usage is already stored. Polar skips a
// duplicate external_id, so a second sweep cannot bill twice.
export async function retryUnreportedCharges(): Promise<{
  failed: number;
  retried: number;
}> {
  const pending = and(
    eq(billingCharge.polarReported, false),
    eq(billingCharge.usageRecorded, true),
    isNotNull(billingCharge.payload)
  );
  // Empty sweeps stop here. One id lookup, then return.
  const [first] = await db
    .select({ id: billingCharge.id })
    .from(billingCharge)
    .where(pending)
    .limit(1);
  if (!first) {
    return { failed: 0, retried: 0 };
  }

  const rows = await db
    .select()
    .from(billingCharge)
    .where(pending)
    .limit(RETRY_LIMIT);

  let retried = 0;
  let failed = 0;
  for (const row of rows) {
    const { payload } = row;
    if (!payload) {
      continue;
    }
    try {
      // biome-ignore lint/performance/noAwaitInLoops: one Polar report at a time
      await settleBillingCharge({
        idempotencyKey: row.idempotencyKey,
        kind: row.kind as
          | "browser"
          | "call"
          | "catalog"
          | "extra_number"
          | "meeting",
        prepare: () => Promise.resolve(payload),
        reportPolar: async (stored) => {
          await reportStoredCharge({
            idempotencyKey: row.idempotencyKey,
            kind: row.kind,
            payload: stored,
            userId: row.userId,
          });
        },
        sourceId: row.sourceId,
        userId: row.userId,
        writeUsage: async () => undefined,
      });
      retried += 1;
    } catch (error) {
      failed += 1;
      console.error(
        "[billing] could not retry a charge",
        row.kind,
        error instanceof Error ? error.name : "UnknownError"
      );
    }
  }
  return { failed, retried };
}

async function reportStoredCharge(input: {
  idempotencyKey: string;
  kind: string;
  payload: Record<string, number>;
  userId: string;
}) {
  const plan = planFromCode(input.payload.planCode ?? 0);
  if (input.kind === "call") {
    if ((input.payload.skipPolar ?? 0) > 0) {
      return;
    }
    await reportOverageMinutes({
      externalId: input.idempotencyKey,
      meter: "call",
      minutes: input.payload.overage ?? 0,
      plan,
      required: true,
      userId: input.userId,
    });
    return;
  }
  if (input.kind === "meeting") {
    if ((input.payload.skipPolar ?? 0) > 0) {
      return;
    }
    await reportOverageMinutes({
      externalId: input.idempotencyKey,
      meter: "meeting",
      minutes: input.payload.overageMinutes ?? 0,
      plan,
      required: true,
      userId: input.userId,
    });
    return;
  }
  if (input.kind === "browser") {
    await reportOverageMinutes({
      externalId: input.idempotencyKey,
      meter: "browser",
      minutes: input.payload.minutes ?? 0,
      plan,
      required: true,
      userId: input.userId,
    });
    return;
  }
  if (input.kind === "catalog" || input.kind === "extra_number") {
    await reportOverageCents({
      cents: input.payload.cents ?? 0,
      externalId: input.idempotencyKey,
      meter: input.kind === "catalog" ? "catalog" : "extra_number",
      plan,
      required: true,
      userId: input.userId,
    });
    return;
  }
  throw new Error(`Unknown billing charge kind ${input.kind}`);
}
