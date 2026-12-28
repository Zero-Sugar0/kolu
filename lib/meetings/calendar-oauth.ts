import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { appUrl } from "@/lib/auth/app-url";

export type CalendarPlatform = "google_calendar" | "microsoft_outlook";

const STATE_TTL_MS = 10 * 60 * 1000;

export function isCalendarPlatform(value: unknown): value is CalendarPlatform {
  return value === "google_calendar" || value === "microsoft_outlook";
}

export function googleCalendarConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CALENDAR_OAUTH_CLIENT_ID &&
      process.env.GOOGLE_CALENDAR_OAUTH_CLIENT_SECRET
  );
}

export function microsoftOutlookConfigured(): boolean {
  return Boolean(
    process.env.MICROSOFT_OUTLOOK_OAUTH_CLIENT_ID &&
      process.env.MICROSOFT_OUTLOOK_OAUTH_CLIENT_SECRET
  );
}

export function calendarPlatformConfigured(
  platform: CalendarPlatform
): boolean {
  return platform === "google_calendar"
    ? googleCalendarConfigured()
    : microsoftOutlookConfigured();
}

export function calendarOAuthConfigured(): boolean {
  return googleCalendarConfigured() || microsoftOutlookConfigured();
}

function oauthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is required for calendar OAuth.");
  }
  return secret;
}

export function calendarCallbackUrl(): string {
  return appUrl("/api/meetings/calendar/callback");
}

export function signCalendarOAuthState(input: {
  platform: CalendarPlatform;
  userId: string;
}): string {
  const payload = Buffer.from(
    JSON.stringify({
      exp: Date.now() + STATE_TTL_MS,
      nonce: randomBytes(16).toString("hex"),
      platform: input.platform,
      userId: input.userId,
    })
  ).toString("base64url");
  const signature = createHmac("sha256", oauthSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

export function readCalendarOAuthState(state: string): {
  platform: CalendarPlatform;
  userId: string;
} {
  const [payload, signature] = state.split(".");
  if (!payload || !signature) {
    throw new Error("Calendar OAuth state is missing.");
  }
  const expected = createHmac("sha256", oauthSecret())
    .update(payload)
    .digest("base64url");
  const received = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (received.length !== wanted.length || !timingSafeEqual(received, wanted)) {
    throw new Error("Calendar OAuth state is invalid.");
  }
  const parsed = JSON.parse(
    Buffer.from(payload, "base64url").toString("utf8")
  ) as {
    exp?: number;
    platform?: unknown;
    userId?: unknown;
  };
  if (
    typeof parsed.exp !== "number" ||
    parsed.exp < Date.now() ||
    typeof parsed.userId !== "string" ||
    !isCalendarPlatform(parsed.platform)
  ) {
    throw new Error("Calendar OAuth state has expired.");
  }
  return { platform: parsed.platform, userId: parsed.userId };
}

export function calendarAuthorizeUrl(input: {
  platform: CalendarPlatform;
  state: string;
}): string {
  const redirectUri = calendarCallbackUrl();
  if (input.platform === "google_calendar") {
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({
      access_type: "offline",
      client_id: process.env.GOOGLE_CALENDAR_OAUTH_CLIENT_ID ?? "",
      prompt: "consent",
      redirect_uri: redirectUri,
      response_type: "code",
      scope:
        "https://www.googleapis.com/auth/calendar.events.readonly https://www.googleapis.com/auth/userinfo.email",
      state: input.state,
    }).toString();
    return url.toString();
  }
  const url = new URL(
    "https://login.microsoftonline.com/common/oauth2/v2.0/authorize"
  );
  url.search = new URLSearchParams({
    client_id: process.env.MICROSOFT_OUTLOOK_OAUTH_CLIENT_ID ?? "",
    redirect_uri: redirectUri,
    response_mode: "query",
    response_type: "code",
    scope:
      "offline_access openid email https://graph.microsoft.com/Calendars.Read",
    state: input.state,
  }).toString();
  return url.toString();
}

async function exchangeCode(input: {
  body: URLSearchParams;
  tokenUrl: string;
}): Promise<{ refresh_token?: string }> {
  const response = await fetch(input.tokenUrl, {
    body: input.body,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    method: "POST",
  });
  if (!response.ok) {
    throw new Error("Calendar OAuth token exchange failed.");
  }
  return response.json() as Promise<{ refresh_token?: string }>;
}

export async function exchangeCalendarOAuthCode(input: {
  code: string;
  platform: CalendarPlatform;
}): Promise<{
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}> {
  const redirectUri = calendarCallbackUrl();
  if (input.platform === "google_calendar") {
    const clientId = process.env.GOOGLE_CALENDAR_OAUTH_CLIENT_ID ?? "";
    const clientSecret = process.env.GOOGLE_CALENDAR_OAUTH_CLIENT_SECRET ?? "";
    const tokens = await exchangeCode({
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code: input.code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      }),
      tokenUrl: "https://oauth2.googleapis.com/token",
    });
    if (!tokens.refresh_token) {
      throw new Error(
        "Google did not return a refresh token. Reconnect and grant calendar access."
      );
    }
    return {
      clientId,
      clientSecret,
      refreshToken: tokens.refresh_token,
    };
  }
  const clientId = process.env.MICROSOFT_OUTLOOK_OAUTH_CLIENT_ID ?? "";
  const clientSecret = process.env.MICROSOFT_OUTLOOK_OAUTH_CLIENT_SECRET ?? "";
  const tokens = await exchangeCode({
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code: input.code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }),
    tokenUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
  });
  if (!tokens.refresh_token) {
    throw new Error(
      "Microsoft did not return a refresh token. Reconnect and grant calendar access."
    );
  }
  return {
    clientId,
    clientSecret,
    refreshToken: tokens.refresh_token,
  };
}
