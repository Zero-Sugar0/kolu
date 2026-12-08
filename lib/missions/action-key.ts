import { createHash } from "node:crypto";

// Keys for mission actions. Pure, so the same action always gets the same key.

// JSON with object keys sorted at every level, so two equal inputs always serialise alike.
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? "null";
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  const entries = Object.keys(value as Record<string, unknown>)
    .sort()
    .map(
      (key) =>
        `${JSON.stringify(key)}:${stableStringify((value as Record<string, unknown>)[key])}`
    );
  return `{${entries.join(",")}}`;
}

// The cycle is part of the key: the same action in a later cycle is a new action.
export function actionKey(input: {
  cycle: number;
  input: unknown;
  missionId: string;
  toolName: string;
}): string {
  return createHash("sha256")
    .update(
      stableStringify({
        cycle: input.cycle,
        input: input.input,
        missionId: input.missionId,
        toolName: input.toolName,
      })
    )
    .digest("hex");
}
