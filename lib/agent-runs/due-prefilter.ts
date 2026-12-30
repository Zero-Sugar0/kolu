import { slotInstant } from "@/lib/agent-runs/check-in-slots";
import {
  dueKinds,
  isSuspended,
  type OwnerSchedule,
} from "@/lib/agent-runs/owner-due";

// JS mirror of the SQL prefilter in ownersToReview. The SQL window is wider
// than SLOT_GRACE_MS; this helper uses the same 90-minute pad so tests can
// compare old JS-only selection with the new prefilter plus dueKinds.
export const SQL_SLOT_PAD_MS = 90 * 60_000;

const WEEKDAY_NUMBER: Record<string, number> = {
  Fri: 5,
  Mon: 1,
  Sat: 6,
  Sun: 7,
  Thu: 4,
  Tue: 2,
  Wed: 3,
};

function localWeekday(now: Date, timeZone: string): number {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  }).format(now);
  return WEEKDAY_NUMBER[weekday] ?? 0;
}

export type PrefilterOwner = OwnerSchedule & {
  isAnonymous?: boolean;
  proactiveFailedAt?: Date | null;
  proactiveFailures?: number;
};

export function ownerMayBeDue(owner: PrefilterOwner, now: Date): boolean {
  if (owner.isAnonymous) {
    return false;
  }
  if (owner.checkInTimes.length === 0) {
    return false;
  }
  if (
    isSuspended({
      failedAt: owner.proactiveFailedAt ?? null,
      failures: owner.proactiveFailures ?? 0,
      now,
    })
  ) {
    return false;
  }
  const timeZone = owner.timeZone || "UTC";
  try {
    if (!owner.checkInDays.includes(localWeekday(now, timeZone))) {
      return false;
    }
    const nowMs = now.getTime();
    return owner.checkInTimes.some((time) => {
      const slot = slotInstant(now, timeZone, time).getTime();
      return slot <= nowMs && nowMs - slot < SQL_SLOT_PAD_MS;
    });
  } catch {
    return true;
  }
}

export function oldDueSelection(owner: PrefilterOwner, now: Date): boolean {
  if (owner.isAnonymous) {
    return false;
  }
  if (
    isSuspended({
      failedAt: owner.proactiveFailedAt ?? null,
      failures: owner.proactiveFailures ?? 0,
      now,
    })
  ) {
    return false;
  }
  return dueKinds(owner, now).checkIn;
}

export function newDueSelection(owner: PrefilterOwner, now: Date): boolean {
  return ownerMayBeDue(owner, now) && oldDueSelection(owner, now);
}
