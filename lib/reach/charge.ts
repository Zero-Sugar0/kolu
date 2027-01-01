import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { reachRunCharge } from "@/lib/db/schema";
import { REACH_PRICING, reachCustomerPriceUsd } from "@/lib/reach/pricing";
import { settlementCostFromRun } from "@/lib/reach/result";
import {
  type CatalogHold,
  settleCatalogHold,
} from "@/lib/usage/catalog-credit";
import {
  type ReachChargeRecord,
  type ReachChargeStore,
  rememberReachCharge,
  settleRememberedRun,
} from "./charge-ledger";

function asHold(row: typeof reachRunCharge.$inferSelect): CatalogHold | null {
  if (row.settled) {
    return null;
  }
  return {
    askedProviderUsd: row.askedProviderUsd,
    overage: row.overage,
    reservationId: row.reservationId,
    sourceId: row.runId,
    userId: row.userId,
  };
}

function asRecord(row: typeof reachRunCharge.$inferSelect): ReachChargeRecord {
  return {
    hold: asHold(row),
    idempotencyKey: row.idempotencyKey,
    runId: row.runId,
    settled: row.settled,
    settledCustomerUsd: row.settledCustomerUsd,
    userId: row.userId,
  };
}

export const dbChargeStore: ReachChargeStore = {
  async getByKey(userId, idempotencyKey) {
    const [row] = await db
      .select()
      .from(reachRunCharge)
      .where(
        and(
          eq(reachRunCharge.userId, userId),
          eq(reachRunCharge.idempotencyKey, idempotencyKey)
        )
      )
      .limit(1);
    return row ? asRecord(row) : null;
  },
  async getByRunId(userId, runId) {
    const [row] = await db
      .select()
      .from(reachRunCharge)
      .where(
        and(eq(reachRunCharge.userId, userId), eq(reachRunCharge.runId, runId))
      )
      .limit(1);
    return row ? asRecord(row) : null;
  },
  async insert(record) {
    const [row] = await db
      .insert(reachRunCharge)
      .values({
        askedProviderUsd: record.hold?.askedProviderUsd ?? 0,
        idempotencyKey: record.idempotencyKey,
        overage: record.hold?.overage ?? false,
        reservationId: record.hold?.reservationId ?? null,
        runId: record.runId,
        settled: record.settled,
        settledCustomerUsd: record.settledCustomerUsd,
        userId: record.userId,
      })
      .onConflictDoNothing()
      .returning();
    if (row) {
      return asRecord(row);
    }
    return (
      (await dbChargeStore.getByRunId(record.userId, record.runId)) ?? record
    );
  },
  async markSettled(userId, runId, settledCustomerUsd) {
    const [row] = await db
      .update(reachRunCharge)
      .set({
        settled: true,
        settledCustomerUsd,
      })
      .where(
        and(
          eq(reachRunCharge.userId, userId),
          eq(reachRunCharge.runId, runId),
          eq(reachRunCharge.settled, false)
        )
      )
      .returning();
    if (row) {
      return { record: asRecord(row), won: true };
    }
    return {
      record: await dbChargeStore.getByRunId(userId, runId),
      won: false,
    };
  },
};

export function findReachCharge(userId: string, runId: string) {
  return dbChargeStore.getByRunId(userId, runId);
}

export function findReachChargeByKey(userId: string, idempotencyKey: string) {
  return dbChargeStore.getByKey(userId, idempotencyKey);
}

export function rememberPendingOrSettledCharge(input: {
  hold: CatalogHold | null;
  idempotencyKey: string | null;
  runId: string;
  settled: boolean;
  settledCustomerUsd: number | null;
  userId: string;
}) {
  return rememberReachCharge(dbChargeStore, input);
}

// When a tracked run reaches a terminal status, bill the real provider cost at
// 2x once. Unknown runs are left alone: this app only settles runs it started.
export async function settleReachRunFromBody(
  userId: string,
  body: unknown
): Promise<void> {
  const runId =
    body && typeof body === "object" && "runId" in body
      ? (body as { runId?: unknown }).runId
      : null;
  if (typeof runId !== "string") {
    return;
  }
  const providerCostUsd = settlementCostFromRun(body);
  if (providerCostUsd === null) {
    return;
  }
  const existing = await dbChargeStore.getByRunId(userId, runId);
  if (!existing || existing.settled) {
    return;
  }
  const customerUsd = reachCustomerPriceUsd(providerCostUsd);
  const claimed = await settleRememberedRun(dbChargeStore, {
    customerUsd,
    runId,
    userId,
  });
  if (claimed.alreadySettled || !existing.hold) {
    return;
  }
  await settleCatalogHold(existing.hold, providerCostUsd, REACH_PRICING);
}
