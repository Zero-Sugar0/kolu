export function normalizeMeetingUrl(value: string | null | undefined): string {
  if (!value) {
    return "";
  }
  try {
    const url = new URL(value);
    url.hash = "";
    const path = url.pathname.replace(/\/+$/, "");
    return `${url.protocol}//${url.hostname.toLowerCase()}${path}`.toLowerCase();
  } catch {
    return value.trim().toLowerCase();
  }
}

export function meetingUrlsMatch(
  left: string | null | undefined,
  right: string | null | undefined
): boolean {
  const a = normalizeMeetingUrl(left);
  const b = normalizeMeetingUrl(right);
  return a.length > 0 && a === b;
}

const WINDOW_MS = 2 * 60 * 60 * 1000;

export function calendarEventNearJoin(input: {
  endTime?: Date | null;
  joinAt: Date;
  startTime?: Date | null;
}): boolean {
  const start = input.startTime?.getTime();
  const end = input.endTime?.getTime();
  const join = input.joinAt.getTime();
  if (start && Math.abs(start - join) <= WINDOW_MS) {
    return true;
  }
  if (start && end && join >= start - WINDOW_MS && join <= end + WINDOW_MS) {
    return true;
  }
  return false;
}
