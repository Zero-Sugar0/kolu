import { createHash } from "node:crypto";

function normalize(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? "null";
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => normalize(item)).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort((left, right) =>
    left.localeCompare(right)
  );
  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${normalize(record[key])}`)
    .join(",")}}`;
}

// Stable across a replay of the same chunk. toolCallId changes when the model
// asks again, so it is not part of the key. Two calls with different inputs
// stay distinct.
export function departmentLedgerKey(input: {
  chunk: number;
  runId: string;
  toolInput: unknown;
  toolName: string;
}): string {
  const digest = createHash("sha256")
    .update(normalize(input.toolInput))
    .digest("hex")
    .slice(0, 32);
  return `${input.runId}:${input.chunk}:${input.toolName}:${digest}`;
}
