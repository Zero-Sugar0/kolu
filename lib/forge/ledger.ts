import "server-only";

import { eq, sql } from "drizzle-orm";
import { settleCatalogOverage } from "@/lib/billing/catalog-overage";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { forgeCall, usageEvent } from "@/lib/db/schema";
import { chargedUsdFromRecord, recordLooksSettled } from "@/lib/forge/cost";
import { forgeChargeUsd } from "@/lib/forge/pricing";
import { callRecord } from "@/lib/forge/sdk";

export async function forgeCallAlreadyBilled(
  callId: string | null
): Promise<boolean> {
  if (!callId) {
    return false;
  }
  const [row] = await db
    .select({ billedCustomerUsd: forgeCall.billedCustomerUsd })
    .from(forgeCall)
    .where(eq(forgeCall.callId, callId))
    .limit(1);
  return Boolean(row && row.billedCustomerUsd > 0);
}

export async function recordForgeCall(input: {
  billedCustomerUsd: number;
  billedProviderUsd: number;
  callId: string | null;
  overage: boolean;
  pending: boolean;
  usageEventId: string | null;
  userId: string;
}): Promise<void> {
  if (!input.callId) {
    return;
  }
  await db
    .insert(forgeCall)
    .values({
      billedCustomerUsd: input.billedCustomerUsd,
      billedProviderUsd: input.billedProviderUsd,
      callId: input.callId,
      overage: input.overage,
      pending: input.pending,
      settled: !input.pending,
      usageEventId: input.usageEventId,
      userId: input.userId,
    })
    .onConflictDoUpdate({
      set: {
        billedCustomerUsd: input.billedCustomerUsd,
        billedProviderUsd: input.billedProviderUsd,
        overage: input.overage,
        pending: input.pending,
        settled: !input.pending,
        updatedAt: new Date(),
        usageEventId: input.usageEventId,
      },
      target: forgeCall.callId,
    });
}

// Fetch the settled Treg charge and move the owner's 2x bill to that amount.
// Safe to call more than once: a settled row with the same charge is left alone.
export async function settleForgeCall(
  userId: string,
  callId: string
): Promise<{ chargedUsd: number | null; settled: boolean }> {
  const reply = await callRecord(callId, userId);
  return await db
    .transaction(async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext(${`forge:${callId}`}))`
      );
      const [row] = await tx
        .select()
        .from(forgeCall)
        .where(eq(forgeCall.callId, callId))
        .limit(1);
      if (!row || row.userId !== userId) {
        return { chargedUsd: null, settled: false };
      }
      if (!reply.ok) {
        return { chargedUsd: row.billedProviderUsd, settled: row.settled };
      }
      if (row.pending && !recordLooksSettled(reply.body)) {
        return { chargedUsd: row.billedProviderUsd, settled: false };
      }
      const finalProviderUsd = chargedUsdFromRecord(reply.body);
      if (finalProviderUsd === null) {
        return { chargedUsd: row.billedProviderUsd, settled: row.settled };
      }
      const nextCustomerUsd = forgeChargeUsd(finalProviderUsd);
      if (
        row.settled &&
        Math.abs(row.billedCustomerUsd - nextCustomerUsd) < 1e-12
      ) {
        return { chargedUsd: finalProviderUsd, settled: true };
      }

      let { usageEventId } = row;
      if (usageEventId) {
        if (nextCustomerUsd > 0) {
          await tx
            .update(usageEvent)
            .set({ costUsd: nextCustomerUsd })
            .where(eq(usageEvent.id, usageEventId));
        } else {
          await tx.delete(usageEvent).where(eq(usageEvent.id, usageEventId));
          usageEventId = null;
        }
      } else if (nextCustomerUsd > 0) {
        const [created] = await tx
          .insert(usageEvent)
          .values({
            costUsd: nextCustomerUsd,
            kind: row.overage ? "catalog_overage" : "catalog_call",
            quantity: 1,
            userId,
          })
          .returning({ id: usageEvent.id });
        usageEventId = created?.id ?? null;
      }

      const extraUsd = nextCustomerUsd - row.billedCustomerUsd;
      await tx
        .update(forgeCall)
        .set({
          billedCustomerUsd: nextCustomerUsd,
          billedProviderUsd: finalProviderUsd,
          pending: false,
          settled: true,
          updatedAt: new Date(),
          usageEventId,
        })
        .where(eq(forgeCall.callId, callId));
      return {
        chargedUsd: finalProviderUsd,
        extraUsd: row.overage ? extraUsd : 0,
        nextCustomerUsd,
        settled: true,
      };
    })
    .then(async (result) => {
      if (result.extraUsd && result.extraUsd > 0 && result.nextCustomerUsd) {
        const plan = await entitledPlanFor(userId);
        if (plan) {
          await settleCatalogOverage({
            cents: Math.round(result.extraUsd * 100),
            plan,
            sourceId: `${callId}:${Math.round(result.nextCustomerUsd * 100)}`,
            userId,
            writeUsage: false,
          });
        }
      }
      return { chargedUsd: result.chargedUsd, settled: result.settled };
    });
}
