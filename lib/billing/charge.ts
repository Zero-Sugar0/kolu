import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { billingCharge } from "@/lib/db/schema";

export type BillingChargeKind =
  | "browser"
  | "call"
  | "catalog"
  | "extra_number"
  | "meeting";

export type BillingChargePayload = Record<string, number>;

type ChargeTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

type ChargeRow = typeof billingCharge.$inferSelect;

async function ensureCharge(input: {
  idempotencyKey: string;
  kind: BillingChargeKind;
  sourceId: string;
  userId: string;
}): Promise<ChargeRow> {
  await db
    .insert(billingCharge)
    .values({
      idempotencyKey: input.idempotencyKey,
      kind: input.kind,
      sourceId: input.sourceId,
      userId: input.userId,
    })
    .onConflictDoNothing({
      target: [
        billingCharge.userId,
        billingCharge.kind,
        billingCharge.sourceId,
      ],
    });
  const [row] = await db
    .select()
    .from(billingCharge)
    .where(
      and(
        eq(billingCharge.userId, input.userId),
        eq(billingCharge.kind, input.kind),
        eq(billingCharge.sourceId, input.sourceId)
      )
    )
    .limit(1);
  if (!row) {
    throw new Error("Billing charge row was not stored.");
  }
  return row;
}

// Takes the unique (user, kind, source) row first, then records usage and
// reports Polar. A retry reuses the stored payload and the same Polar
// external_id, so a crash after Polar accepted the event cannot bill twice
// and a crash before Polar cannot drop the charge.
export async function settleBillingCharge(input: {
  idempotencyKey: string;
  kind: BillingChargeKind;
  prepare: () => Promise<BillingChargePayload>;
  reportPolar: (payload: BillingChargePayload) => Promise<void>;
  sourceId: string;
  userId: string;
  writeUsage: (payload: BillingChargePayload, tx: ChargeTx) => Promise<void>;
}): Promise<BillingChargePayload> {
  await ensureCharge(input);

  const payload = await db.transaction(async (tx) => {
    const [locked] = await tx
      .select()
      .from(billingCharge)
      .where(
        and(
          eq(billingCharge.userId, input.userId),
          eq(billingCharge.kind, input.kind),
          eq(billingCharge.sourceId, input.sourceId)
        )
      )
      .for("update")
      .limit(1);
    if (!locked) {
      throw new Error("Billing charge row was not stored.");
    }

    let nextPayload = locked.payload;
    if (!nextPayload) {
      nextPayload = await input.prepare();
      await tx
        .update(billingCharge)
        .set({ payload: nextPayload, updatedAt: new Date() })
        .where(eq(billingCharge.id, locked.id));
    }

    if (!locked.usageRecorded) {
      await input.writeUsage(nextPayload, tx);
      await tx
        .update(billingCharge)
        .set({ updatedAt: new Date(), usageRecorded: true })
        .where(eq(billingCharge.id, locked.id));
    }

    return nextPayload;
  });

  const [current] = await db
    .select({
      polarReported: billingCharge.polarReported,
    })
    .from(billingCharge)
    .where(
      and(
        eq(billingCharge.userId, input.userId),
        eq(billingCharge.kind, input.kind),
        eq(billingCharge.sourceId, input.sourceId)
      )
    )
    .limit(1);
  if (current?.polarReported) {
    return payload;
  }

  await input.reportPolar(payload);
  await db
    .update(billingCharge)
    .set({ polarReported: true, updatedAt: new Date() })
    .where(
      and(
        eq(billingCharge.userId, input.userId),
        eq(billingCharge.kind, input.kind),
        eq(billingCharge.sourceId, input.sourceId)
      )
    );
  return payload;
}

export type { ChargeTx };
