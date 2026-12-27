// Pure helpers for reading Treg charges. Replay headers and async settlement
// both go through these so billing stays consistent.

const MICRO_PER_USD = 1_000_000;

// Provider USD this reply should bill. A replay reports cost 0 and puts the
// first call's charge in X-Treg-Original-Cost-Micro. If that first call was
// already billed, charge nothing; if it was missed, bill the original amount.
export function providerCostFromReply(input: {
  alreadyBilled: boolean;
  costUsd: number | null;
  originalCostUsd: number | null;
  replayed: boolean;
}): number | null {
  if (input.replayed || input.costUsd === 0) {
    if (input.alreadyBilled) {
      return 0;
    }
    if (input.originalCostUsd !== null) {
      return input.originalCostUsd;
    }
  }
  return input.costUsd;
}

export function chargedMicroFromRecord(body: unknown): number | null {
  if (!body || typeof body !== "object") {
    return null;
  }
  const record = body as {
    async_task?: { charged_micro?: unknown; state?: unknown } | null;
    call?: { cost_charged_micro?: unknown } | null;
    charged_micro?: unknown;
    ledger?: { kind?: unknown }[] | null;
  };
  if (
    typeof record.charged_micro === "number" &&
    Number.isFinite(record.charged_micro)
  ) {
    return record.charged_micro;
  }
  const fromCall = record.call?.cost_charged_micro;
  if (typeof fromCall === "number" && Number.isFinite(fromCall)) {
    return fromCall;
  }
  const fromTask = record.async_task?.charged_micro;
  if (typeof fromTask === "number" && Number.isFinite(fromTask)) {
    return fromTask;
  }
  return null;
}

export function chargedUsdFromRecord(body: unknown): number | null {
  const micro = chargedMicroFromRecord(body);
  return micro === null ? null : micro / MICRO_PER_USD;
}

export function recordLooksSettled(body: unknown): boolean {
  if (!body || typeof body !== "object") {
    return false;
  }
  const record = body as {
    async_task?: { state?: unknown } | null;
    ledger?: { kind?: unknown }[] | null;
  };
  const state = record.async_task?.state;
  if (state === "succeeded" || state === "failed" || state === "error") {
    return true;
  }
  if (Array.isArray(record.ledger)) {
    return record.ledger.some(
      (entry) => entry.kind === "settle" || entry.kind === "release"
    );
  }
  return false;
}
