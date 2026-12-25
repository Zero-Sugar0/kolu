import {
  isQuietHour,
  localHourMinute,
  type QuietHours,
} from "@/lib/missions/rules";
import { withinNoticeLimit } from "@/lib/owner/notice-rules";

export const CRITICAL_NOTICES_PER_HOUR = 12;

// Non-critical failure alerts wait out quiet hours and the normal notice cap.
// Critical failures (dead letters, exhausted retries) still surface, with a
// higher hourly cap so a burst cannot flood the owner.
export function shouldAlertOwner(input: {
  critical: boolean;
  noticesSentLastHour: number;
  now: Date;
  quietHours: QuietHours | null;
}): boolean {
  if (input.critical) {
    return input.noticesSentLastHour < CRITICAL_NOTICES_PER_HOUR;
  }
  if (!withinNoticeLimit(input.noticesSentLastHour)) {
    return false;
  }
  if (!input.quietHours) {
    return true;
  }
  const { hour } = localHourMinute(input.now, input.quietHours.timeZone);
  return !isQuietHour(hour, input.quietHours);
}
