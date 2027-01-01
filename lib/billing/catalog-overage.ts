import "server-only";

import { settleBillingCharge } from "@/lib/billing/charge";
import {
  catalogOverageIdempotencyKey,
  chargeSourceId,
} from "@/lib/billing/charge-keys";
import { reportOverageCents } from "@/lib/billing/overage";
import { planCode, planFromCode } from "@/lib/billing/plan-code";
import type { PlanId } from "@/lib/billing/plans";
import { usageEvent } from "@/lib/db/schema";

// Catalog overage goes through the BillingCharge outbox. The source id is stable
// for one catalog charge, so a retry reuses the same Polar external_id.
export async function settleCatalogOverage(input: {
  cents: number;
  plan: PlanId;
  sourceId: string;
  userId: string;
  writeUsage?: boolean;
}): Promise<string | null> {
  if (!(Number.isFinite(input.cents) && input.cents > 0)) {
    return null;
  }
  const sourceId = chargeSourceId(input.sourceId);
  const idempotencyKey = catalogOverageIdempotencyKey(sourceId);
  let usageEventId: string | null = null;
  await settleBillingCharge({
    idempotencyKey,
    kind: "catalog",
    prepare: () =>
      Promise.resolve({
        cents: input.cents,
        planCode: planCode(input.plan),
      }),
    reportPolar: async (payload) => {
      await reportOverageCents({
        cents: payload.cents ?? 0,
        externalId: idempotencyKey,
        meter: "catalog",
        plan: planFromCode(payload.planCode ?? 0) ?? input.plan,
        required: true,
        userId: input.userId,
      });
    },
    sourceId,
    userId: input.userId,
    writeUsage: async (payload, tx) => {
      if (input.writeUsage === false) {
        return;
      }
      const [row] = await tx
        .insert(usageEvent)
        .values({
          costUsd: (payload.cents ?? 0) / 100,
          kind: "catalog_overage",
          quantity: 1,
          userId: input.userId,
        })
        .returning({ id: usageEvent.id });
      usageEventId = row?.id ?? null;
    },
  });
  return usageEventId;
}
