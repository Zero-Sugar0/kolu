import { createHash } from "node:crypto";

// QStash accepts letters, digits, hyphens, underscores and periods in
// deduplication ids, workflow run ids and event ids. A colon is rejected
// with HTTP 400. Keep already-valid ids unchanged so an in-flight
// deduplication window still matches.
export const QSTASH_ID_MAX_LENGTH = 256;
export const QSTASH_ID_PATTERN = /^[A-Za-z0-9_.-]+$/;

const INVALID_QSTASH_ID_CHARS = /[^A-Za-z0-9_.-]+/g;
const HASH_LENGTH = 16;

function digest(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, HASH_LENGTH);
}

// Turns any string into a QStash-safe identifier. Invalid characters,
// including `:`, become `_`. When sanitizing changes the value, or the
// value is too long, a hash of the original is appended so two different
// inputs cannot collapse onto the same id.
export function qstashId(raw: string): string {
  const trimmed = raw.trim();
  const sanitized = trimmed.replace(INVALID_QSTASH_ID_CHARS, "_");
  if (
    sanitized.length > 0 &&
    sanitized === trimmed &&
    sanitized.length <= QSTASH_ID_MAX_LENGTH
  ) {
    return sanitized;
  }

  const hash = digest(trimmed.length > 0 ? trimmed : raw);
  const prefixSource = sanitized.length > 0 ? sanitized : "id";
  const prefix = prefixSource.slice(0, QSTASH_ID_MAX_LENGTH - HASH_LENGTH - 1);
  return `${prefix}_${hash}`;
}

export function qstashDeduplicationId(
  ...parts: Array<string | number>
): string {
  // Join with `:` so the sanitizer always rewrites a multi-part id and
  // appends a hash. That keeps `a` + `b_c` distinct from `a_b` + `c`.
  return qstashId(parts.map(String).join(":"));
}
