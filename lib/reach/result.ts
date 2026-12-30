// Reads a Reach run or catalog error so the tools can tell the agent what to do
// next. Pure, so the status and empty-result rules are tested.

const PENDING = new Set(["READY", "RUNNING", "STOPPING"]);
const TERMINAL = new Set([
  "COMPLETED",
  "FAILED",
  "BLOCKED",
  "STOPPED",
  "TIMED_OUT",
]);

export type ReachRunView = {
  empty: boolean;
  outcome: "FAILED" | "PENDING" | "SUCCEEDED" | null;
  pending: boolean;
  runId: string | null;
  status: string | null;
  stoppable: boolean;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

export function runIdOf(body: unknown): string | null {
  const record = asRecord(body);
  return typeof record?.runId === "string" ? record.runId : null;
}

export function runStatusOf(body: unknown): string | null {
  const record = asRecord(body);
  return typeof record?.status === "string" ? record.status : null;
}

export function isPendingStatus(status: string | null): boolean {
  return status !== null && PENDING.has(status);
}

export function isTerminalStatus(status: string | null): boolean {
  return status !== null && TERMINAL.has(status);
}

function providerFailed(body: Record<string, unknown>): boolean {
  const response = asRecord(body.providerResponse);
  if (!response) {
    return false;
  }
  if (response.error !== undefined && response.error !== null) {
    return true;
  }
  return typeof response.httpStatus === "number" && response.httpStatus >= 400;
}

// SUCCEEDED only when the provider answered without an error. COMPLETED alone
// is not enough: a finished run can still carry a provider 4xx or 5xx.
export function runOutcomeOf(
  body: unknown
): "FAILED" | "PENDING" | "SUCCEEDED" | null {
  const record = asRecord(body);
  if (!record) {
    return null;
  }
  if (
    record.outcome === "PENDING" ||
    record.outcome === "SUCCEEDED" ||
    record.outcome === "FAILED"
  ) {
    return record.outcome;
  }
  const status = runStatusOf(record);
  if (isPendingStatus(status)) {
    return "PENDING";
  }
  if (status === "COMPLETED" && !providerFailed(record)) {
    return "SUCCEEDED";
  }
  if (status) {
    return "FAILED";
  }
  return null;
}

function isEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) {
    return true;
  }
  if (typeof value === "string") {
    return value.trim() === "";
  }
  if (Array.isArray(value)) {
    return value.length === 0;
  }
  if (typeof value === "object") {
    return Object.keys(value).length === 0;
  }
  return false;
}

// A completed run whose output has nothing useful. Alternatives of the same
// endpoint do not count as a second try; the agent should discover another one.
export function isEmptyCompletedOutput(body: unknown): boolean {
  const record = asRecord(body);
  if (!record || runOutcomeOf(record) !== "SUCCEEDED") {
    return false;
  }
  if (typeof record.resultCount === "number" && record.resultCount === 0) {
    return true;
  }
  return isEmptyValue(record.output);
}

export function readRun(body: unknown): ReachRunView {
  const record = asRecord(body);
  const status = runStatusOf(body);
  return {
    empty: isEmptyCompletedOutput(body),
    outcome: runOutcomeOf(body),
    pending: isPendingStatus(status),
    runId: runIdOf(body),
    status,
    stoppable: record?.stoppable === true,
  };
}

function money(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

// The provider cost to settle once a run is terminal. Pending runs return null
// so the reservation stays open until the real cost is known. A terminal run
// with no reported cost settles at zero rather than the listed unit price.
export function settlementCostFromRun(body: unknown): number | null {
  const record = asRecord(body);
  const status = runStatusOf(body);
  if (!record || !isTerminalStatus(status)) {
    return null;
  }
  const reported = money(asRecord(record.cost)?.value);
  if (reported !== null) {
    return reported;
  }
  return 0;
}

export function catalogErrorCode(body: unknown): string | null {
  const record = asRecord(body);
  return typeof record?.errorCode === "string" ? record.errorCode : null;
}

export function catalogErrorMessage(body: unknown): string | null {
  const record = asRecord(body);
  if (typeof record?.message === "string" && record.message.trim()) {
    return record.message;
  }
  if (typeof record?.reason === "string" && record.reason.trim()) {
    return record.reason;
  }
  return null;
}
