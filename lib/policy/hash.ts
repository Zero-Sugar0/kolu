import { createHash } from "node:crypto";

// Stable key for a gated action so a retried run reuses the same approval.
export function actionIdempotencyKey(input: {
  name: string;
  payload: unknown;
  scope: string;
  surface: string;
}): string {
  const body = JSON.stringify(input.payload ?? {});
  return createHash("sha256")
    .update(`${input.surface}:${input.scope}:${input.name}:${body}`)
    .digest("hex")
    .slice(0, 48);
}
