import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calendarAutoJoinEnabled,
  disabledCalendarResponse,
} from "./calendar-config";

describe("calendar auto-join availability", () => {
  it("stays off when Google and Outlook OAuth env vars are absent", () => {
    assert.equal(calendarAutoJoinEnabled({}), false);
    assert.equal(
      calendarAutoJoinEnabled({
        GOOGLE_CALENDAR_OAUTH_CLIENT_ID: "google-id",
      }),
      false
    );
  });

  it("turns on when either OAuth client is fully configured", () => {
    assert.equal(
      calendarAutoJoinEnabled({
        GOOGLE_CALENDAR_OAUTH_CLIENT_ID: "google-id",
        GOOGLE_CALENDAR_OAUTH_CLIENT_SECRET: "google-secret",
      }),
      true
    );
    assert.equal(
      calendarAutoJoinEnabled({
        MICROSOFT_OUTLOOK_OAUTH_CLIENT_ID: "outlook-id",
        MICROSOFT_OUTLOOK_OAUTH_CLIENT_SECRET: "outlook-secret",
      }),
      true
    );
  });

  it("honors the explicit opt-out even when OAuth credentials exist", () => {
    assert.equal(
      calendarAutoJoinEnabled({
        GOOGLE_CALENDAR_OAUTH_CLIENT_ID: "google-id",
        GOOGLE_CALENDAR_OAUTH_CLIENT_SECRET: "google-secret",
        RECALL_CALENDAR_AUTO_JOIN_ENABLED: "0",
      }),
      false
    );
  });

  it("returns the disabled calendar payload the Meetings page expects", () => {
    assert.deepEqual(disabledCalendarResponse(), {
      calendars: [],
      configured: { any: false, google: false, outlook: false },
      enabled: false,
      events: [],
      providers: { google: false, outlook: false },
    });
  });
});
