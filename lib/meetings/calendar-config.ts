// Calendar auto-join stays off unless Google or Outlook OAuth credentials
// exist. RECALL_CALENDAR_AUTO_JOIN_ENABLED=0 turns it off even when they do.

export type CalendarEnv = {
  readonly [key: string]: string | undefined;
};

export type CalendarProviders = {
  google: boolean;
  outlook: boolean;
};

export type DisabledCalendarResponse = {
  calendars: [];
  configured: { any: false; google: false; outlook: false };
  enabled: false;
  events: [];
  providers: { google: false; outlook: false };
};

function envFlagOff(value: string | undefined): boolean {
  const flag = value?.trim().toLowerCase();
  return flag === "0" || flag === "false" || flag === "off";
}

export function googleCalendarConfigured(
  env: CalendarEnv = process.env
): boolean {
  return Boolean(
    env.GOOGLE_CALENDAR_OAUTH_CLIENT_ID &&
      env.GOOGLE_CALENDAR_OAUTH_CLIENT_SECRET
  );
}

export function microsoftOutlookConfigured(
  env: CalendarEnv = process.env
): boolean {
  return Boolean(
    env.MICROSOFT_OUTLOOK_OAUTH_CLIENT_ID &&
      env.MICROSOFT_OUTLOOK_OAUTH_CLIENT_SECRET
  );
}

export function calendarOAuthConfigured(
  env: CalendarEnv = process.env
): boolean {
  return googleCalendarConfigured(env) || microsoftOutlookConfigured(env);
}

export function calendarProviders(
  env: CalendarEnv = process.env
): CalendarProviders {
  return {
    google: googleCalendarConfigured(env),
    outlook: microsoftOutlookConfigured(env),
  };
}

export function calendarAutoJoinEnabled(
  env: CalendarEnv = process.env
): boolean {
  if (envFlagOff(env.RECALL_CALENDAR_AUTO_JOIN_ENABLED)) {
    return false;
  }
  return calendarOAuthConfigured(env);
}

export function disabledCalendarResponse(): DisabledCalendarResponse {
  return {
    calendars: [],
    configured: { any: false, google: false, outlook: false },
    enabled: false,
    events: [],
    providers: { google: false, outlook: false },
  };
}
