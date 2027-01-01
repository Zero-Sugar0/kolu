import { PublicError } from "@/lib/public-error";

// Parse and validate an optional Recall join_at timestamp. Pure, so bot
// creation and the Meetings UI can share the same rules.

const ISO_8601 =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/;

export type ResolvedJoinAt = {
  iso: string;
  scheduled: boolean;
};

export function parseJoinAt(value: unknown): Date | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed || !ISO_8601.test(trimmed)) {
    return null;
  }
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date;
}

// Recall treats a missing join_at, or one less than about a minute away, as an
// immediate join. A future timestamp more than a minute out is a scheduled bot.
export function resolveJoinAt(
  value: unknown,
  now: Date = new Date()
): ResolvedJoinAt {
  if (value === undefined || value === null || value === "") {
    return { iso: now.toISOString(), scheduled: false };
  }
  const parsed = parseJoinAt(value);
  if (!parsed) {
    throw new PublicError("joinAt must be an ISO-8601 timestamp.");
  }
  if (parsed.getTime() < now.getTime() - 60_000) {
    throw new PublicError("joinAt cannot be in the past.");
  }
  const scheduled = parsed.getTime() - now.getTime() > 60_000;
  return {
    iso: scheduled ? parsed.toISOString() : now.toISOString(),
    scheduled,
  };
}
