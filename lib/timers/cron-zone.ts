// QStash runs a cron in UTC unless the expression starts with CRON_TZ=<zone>,
// which also follows daylight-saving changes. This lets the owner's cron be
// written in their own time zone.

export function isValidZone(timeZone: string): boolean {
  try {
    return Boolean(
      new Intl.DateTimeFormat("en", { timeZone }).resolvedOptions().timeZone
    );
  } catch {
    return false;
  }
}

export function ownerCron(
  cron: string,
  timeZone: string | undefined
): { cron: string; error?: undefined } | { cron?: undefined; error: string } {
  const trimmed = cron.trim();
  if (trimmed.toUpperCase().startsWith("CRON_TZ=")) {
    return {
      error:
        "Write the cron without a CRON_TZ prefix; the owner's time zone is added for you.",
    };
  }
  if (!timeZone) {
    return {
      error:
        "Your time zone is not set. Save it with setTimeZone before setting a recurring check, so the cron runs at the right local time.",
    };
  }
  if (!isValidZone(timeZone)) {
    return { error: `Unknown time zone "${timeZone}".` };
  }
  return { cron: `CRON_TZ=${timeZone} ${trimmed}` };
}
