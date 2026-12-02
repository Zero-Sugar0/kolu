export function addCalendarDaysInZone(
  date: Date,
  days: number,
  timeZone: string
): Date {
  if (days === 0) {
    return date;
  }

  const formatter = new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
    month: "2-digit",
    second: "2-digit",
    timeZone,
    year: "numeric",
  });
  const source = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, Number(part.value)])
  );
  const wall = new Date(
    Date.UTC(
      source.year,
      source.month - 1,
      source.day + days,
      source.hour,
      source.minute,
      source.second,
      date.getUTCMilliseconds()
    )
  );
  const targetWall = wall.getTime();
  const offsets = new Set<number>();

  for (let hours = -36; hours <= 36; hours += 6) {
    const sample = new Date(targetWall + hours * 3_600_000);
    const parts = Object.fromEntries(
      formatter
        .formatToParts(sample)
        .map((part) => [part.type, Number(part.value)])
    );
    offsets.add(
      Date.UTC(
        parts.year,
        parts.month - 1,
        parts.day,
        parts.hour,
        parts.minute,
        parts.second,
        date.getUTCMilliseconds()
      ) - sample.getTime()
    );
  }

  const candidates = [...offsets].map((offset) => {
    const instant = new Date(targetWall - offset);
    const parts = Object.fromEntries(
      formatter
        .formatToParts(instant)
        .map((part) => [part.type, Number(part.value)])
    );
    const representedWall = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
      date.getUTCMilliseconds()
    );
    return { instant, representedWall };
  });

  const exact = candidates
    .filter((candidate) => candidate.representedWall === targetWall)
    .sort((a, b) => a.instant.getTime() - b.instant.getTime());
  if (exact.length) {
    return exact[0].instant;
  }

  // A wall time inside a spring-forward gap does not exist. Move forward by
  // the size of the gap, preserving the requested minutes and seconds.
  const afterGap = candidates
    .filter((candidate) => candidate.representedWall > targetWall)
    .sort(
      (a, b) =>
        a.representedWall - b.representedWall ||
        a.instant.getTime() - b.instant.getTime()
    );
  return afterGap[0]?.instant ?? date;
}
