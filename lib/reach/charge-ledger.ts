// Idempotent Reach billing by run id. Pure store operations, so the settle-once
// rules are tested without a database.

import type { CatalogHold } from "@/lib/usage/catalog-credit";

export type ReachChargeRecord = {
  hold: CatalogHold | null;
  idempotencyKey: string | null;
  runId: string;
  settled: boolean;
  settledCustomerUsd: number | null;
  userId: string;
};

export type ReachChargeStore = {
  getByKey: (
    userId: string,
    idempotencyKey: string
  ) => Promise<ReachChargeRecord | null>;
  getByRunId: (
    userId: string,
    runId: string
  ) => Promise<ReachChargeRecord | null>;
  insert: (record: ReachChargeRecord) => Promise<ReachChargeRecord>;
  markSettled: (
    userId: string,
    runId: string,
    settledCustomerUsd: number
  ) => Promise<{ record: ReachChargeRecord | null; won: boolean }>;
};

export function createMemoryChargeStore(): ReachChargeStore {
  const byRun = new Map<string, ReachChargeRecord>();
  const byKey = new Map<string, string>();
  const runKey = (userId: string, runId: string) => `${userId}:${runId}`;
  const idemKey = (userId: string, key: string) => `${userId}:${key}`;

  return {
    getByKey(userId, idempotencyKey) {
      const runId = byKey.get(idemKey(userId, idempotencyKey));
      return Promise.resolve(
        runId ? (byRun.get(runKey(userId, runId)) ?? null) : null
      );
    },
    getByRunId(userId, runId) {
      return Promise.resolve(byRun.get(runKey(userId, runId)) ?? null);
    },
    insert(record) {
      const key = runKey(record.userId, record.runId);
      const existing = byRun.get(key);
      if (existing) {
        return Promise.resolve(existing);
      }
      byRun.set(key, record);
      if (record.idempotencyKey) {
        byKey.set(idemKey(record.userId, record.idempotencyKey), record.runId);
      }
      return Promise.resolve(record);
    },
    markSettled(userId, runId, settledCustomerUsd) {
      const key = runKey(userId, runId);
      const existing = byRun.get(key);
      if (!existing) {
        return Promise.resolve({ record: null, won: false });
      }
      if (existing.settled) {
        return Promise.resolve({ record: existing, won: false });
      }
      const next = {
        ...existing,
        settled: true,
        settledCustomerUsd,
      };
      byRun.set(key, next);
      return Promise.resolve({ record: next, won: true });
    },
  };
}

export async function rememberReachCharge(
  store: ReachChargeStore,
  record: ReachChargeRecord
): Promise<ReachChargeRecord> {
  const existing = await store.getByRunId(record.userId, record.runId);
  if (existing) {
    return existing;
  }
  if (record.idempotencyKey) {
    const byKey = await store.getByKey(record.userId, record.idempotencyKey);
    if (byKey) {
      return byKey;
    }
  }
  return store.insert(record);
}

// Settles a pending run once. A later poll, stop, or idempotent replay sees the
// settled row and does not charge again.
export async function settleRememberedRun(
  store: ReachChargeStore,
  input: {
    customerUsd: number;
    runId: string;
    userId: string;
  }
): Promise<{ alreadySettled: boolean; record: ReachChargeRecord | null }> {
  const existing = await store.getByRunId(input.userId, input.runId);
  if (!existing) {
    return { alreadySettled: false, record: null };
  }
  if (existing.settled) {
    return { alreadySettled: true, record: existing };
  }
  const claimed = await store.markSettled(
    input.userId,
    input.runId,
    input.customerUsd
  );
  return { alreadySettled: !claimed.won, record: claimed.record };
}
