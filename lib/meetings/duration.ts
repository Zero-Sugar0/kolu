// Time Yed was actually in the meeting, not the time since the bot was created.
// Waiting to be admitted does not count. A connected stretch rounds up to the
// next minute, then becomes hours so the existing hourly rate still applies.

const JOINED = new Set(["in_meeting", "live", "recording_denied"]);
const MAX_SECONDS = 24 * 60 * 60;

export function meetingJoinedAt(
  activity: { createdAt: string; type: string }[]
): Date | null {
  let earliest: number | null = null;
  for (const item of activity) {
    if (!JOINED.has(item.type)) {
      continue;
    }
    const time = new Date(item.createdAt).getTime();
    if (!Number.isFinite(time)) {
      continue;
    }
    if (earliest === null || time < earliest) {
      earliest = time;
    }
  }
  return earliest === null ? null : new Date(earliest);
}

export function meetingHours(input: {
  activity: { createdAt: string; type: string }[];
  endedAt: Date;
}): number {
  const joined = meetingJoinedAt(input.activity);
  if (!joined) {
    return 0;
  }
  const seconds = Math.round(
    (input.endedAt.getTime() - joined.getTime()) / 1000
  );
  if (!(seconds > 0)) {
    return 0;
  }
  const minutes = Math.ceil(Math.min(seconds, MAX_SECONDS) / 60);
  return minutes / 60;
}

export function formatMeetingTime(hours: number): string {
  const minutes = Math.max(0, Math.round(hours * 60));
  const whole = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (whole === 0) {
    return `${rest}m`;
  }
  if (rest === 0) {
    return `${whole}h`;
  }
  return `${whole}h ${rest}m`;
}
