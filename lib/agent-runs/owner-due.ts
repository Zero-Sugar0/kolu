import {
  isDueForCheckIn,
  isDueForDailyCheck,
  isDueForDigest,
} from "@/lib/agent-runs/daily-rules";

// Which passes an owner is due for, and when to stop trying. Pure, so it is testable.

export type OwnerSchedule = {
  checkInFrequency: string;
  digestFrequency: string;
  lastCheckInAt: Date | null;
  lastDailyCheckAt: Date | null;
  lastDigestAt: Date | null;
  timeZone: string | null;
};

export function dueKinds(owner: OwnerSchedule, now: Date) {
  const timeZone = owner.timeZone || "UTC";
  return {
    checkIn: isDueForCheckIn({
      checkInFrequency: owner.checkInFrequency,
      lastCheckInAt: owner.lastCheckInAt,
      now,
      timeZone,
    }),
    digest: isDueForDigest({
      digestFrequency: owner.digestFrequency,
      lastDigestAt: owner.lastDigestAt,
      now,
      timeZone,
    }),
    // "Once a day" is the morning review.
    morning:
      owner.checkInFrequency === "daily" &&
      isDueForDailyCheck({ lastRunAt: owner.lastDailyCheckAt, now, timeZone }),
  };
}

export const MAX_CONSECUTIVE_FAILURES = 3;
const SUSPEND_MS = 24 * 3_600_000;

// An owner whose passes failed several times in a row is left alone for a day, so one
// broken owner does not cost a model run every hour.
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
