import { createHash } from "node:crypto";

// A UUID derived from a key, so a replayed step writes the same row again.
export function deterministicUuid(key: string): string {
  const hex = createHash("sha256").update(key).digest("hex").slice(0, 32);
  const variant = ((Number.parseInt(hex[16] ?? "0", 16) & 0x3) | 0x8).toString(
    16
  );
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `${variant}${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}
