import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  meeting,
  meetingCalendar,
  meetingCalendarEvent,
  user,
} from "@/lib/db/schema";
import { createMeeting } from "@/lib/meetings/recall";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("pasted calendar meeting reuse", { skip: !hasDatabase }, () => {
  let userId = "";
  const originalFetch = globalThis.fetch;
  let calendarBotCalls = 0;

  before(async () => {
    process.env.AUTH_SECRET ??= "test-meeting-collision-secret";
    process.env.RECALL_API_KEY ??= "test-recall-key";
    process.env.PUBLIC_API_BASE_URL ??= "https://app.example";
    const [created] = await db
      .insert(user)
      .values({
        email: `meeting-collision-${Date.now()}@example.test`,
        name: "Jane Doe",
      })
      .returning({ id: user.id });
    userId = created.id;
    globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/calendar-events/") && url.includes("/bot/")) {
        calendarBotCalls += 1;
        return Promise.resolve(
          new Response(JSON.stringify({ bots: [{ bot_id: "bot-new" }] }), {
            headers: { "Content-Type": "application/json" },
            status: 200,
          })
        );
      }
      if (url.includes("recall.ai") && init?.method === "POST") {
        return Promise.resolve(
          new Response(JSON.stringify({ id: "bot-adhoc" }), {
            headers: { "Content-Type": "application/json" },
            status: 200,
          })
        );
      }
      return originalFetch(input, init);
    }) as typeof fetch;
  });

  after(async () => {
    globalThis.fetch = originalFetch;
    if (!userId) {
      return;
    }
    await db
      .delete(meetingCalendarEvent)
      .where(eq(meetingCalendarEvent.userId, userId));
    await db.delete(meetingCalendar).where(eq(meetingCalendar.userId, userId));
    await db.delete(meeting).where(eq(meeting.userId, userId));
    await db.delete(user).where(eq(user.id, userId));
  });

  it("reuses the existing calendar meeting instead of scheduling a second bot", async () => {
    const [calendar] = await db
      .insert(meetingCalendar)
      .values({
        platform: "google_calendar",
        recallCalendarId: `cal-${Date.now()}`,
        userId,
      })
      .returning({ id: meetingCalendar.id });
    const [existing] = await db
      .insert(meeting)
      .values({
        botId: "bot-existing",
        botName: "Yed",
        meetingUrl: "https://meet.google.com/abc-defg-hij",
        status: "scheduled",
        userId,
      })
      .returning({ id: meeting.id });
    await db.insert(meetingCalendarEvent).values({
      botId: "bot-existing",
      calendarId: calendar.id,
      id: `event-${Date.now()}`,
      meetingId: existing.id,
      meetingUrl: "https://meet.google.com/abc-defg-hij",
      startTime: new Date(),
      title: "Weekly sync",
      userId,
    });

    const saved = await createMeeting(userId, {
      aiModel: "openai/gpt-6-luna",
      meetingUrl: "https://meet.google.com/abc-defg-hij",
      purpose: "the renewal",
      voiceModel: "flux-alexis-en",
    });

    assert.equal(saved.id, existing.id);
    assert.equal(saved.botId, "bot-existing");
    assert.equal(calendarBotCalls, 0);
    const rows = await db
      .select({ id: meeting.id })
      .from(meeting)
      .where(eq(meeting.userId, userId));
    assert.equal(rows.length, 1);
  });
});
