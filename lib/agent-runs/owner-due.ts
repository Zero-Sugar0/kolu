import { isCheckInDue } from "@/lib/agent-runs/check-in-slots";

// Whether the owner's check-in is due now. Pure, so it is testable.

export type OwnerSchedule = {
  checkInDays: number[];
  checkInTimes: string[];
  lastCheckInAt: Date | null;
  timeZone: string | null;
};

export function dueKinds(owner: OwnerSchedule, now: Date) {
  return {
    checkIn: isCheckInDue({
      days: owner.checkInDays,
      lastCheckInAt: owner.lastCheckInAt,
      now,
      times: owner.checkInTimes,
      timeZone: owner.timeZone || "UTC",
    }),
  };
}

export const MAX_CONSECUTIVE_FAILURES = 3;
const SUSPEND_MS = 24 * 3_600_000;

// An owner whose passes failed several times in a row is left alone for a day, so one
// broken owner does not cost a model run every time the schedule ticks.
export function isSuspended(input: {
  failedAt: Date | null;
  failures: number;
  now: Date;
}): boolean {
  if (input.failures < MAX_CONSECUTIVE_FAILURES || !input.failedAt) {
    return false;
  }
  return input.now.getTime() - input.failedAt.getTime() < SUSPEND_MS;
}
