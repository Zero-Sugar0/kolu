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
import {
  processCalendarWebhook,
  setCalendarEventAutoJoin,
} from "@/lib/meetings/calendar";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("calendar meeting purpose persistence", { skip: !hasDatabase }, () => {
  let userId = "";
  let calendarId = "";
  const originalFetch = globalThis.fetch;
  const recallBodies: Record<string, unknown>[] = [];
  const recallCalendarId = `cal-${Date.now()}`;

  before(async () => {
    process.env.AUTH_SECRET ??= "test-meeting-purpose-secret";
    process.env.RECALL_API_KEY ??= "test-recall-key";
    process.env.PUBLIC_API_BASE_URL ??= "https://app.example";
    const [created] = await db
      .insert(user)
      .values({
        email: `calendar-purpose-${Date.now()}@example.test`,
        name: "Jane Doe",
      })
      .returning({ id: user.id });
    userId = created.id;
    const [calendar] = await db
      .insert(meetingCalendar)
      .values({
        autoJoinDefault: true,
        platform: "google_calendar",
        recallCalendarId,
        userId,
      })
      .returning({ id: meetingCalendar.id });
    calendarId = calendar.id;
    globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/calendar-events/") && url.includes("/bot/")) {
        if (init?.body) {
          recallBodies.push(
            JSON.parse(String(init.body)) as Record<string, unknown>
          );
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              bots: [{ bot_id: `cal-bot-${recallBodies.length}` }],
            }),
            {
              headers: { "Content-Type": "application/json" },
              status: 200,
            }
          )
        );
      }
      if (url.includes("/calendar-events/?")) {
        return Promise.resolve(
          new Response(JSON.stringify({ next: null, results: [] }), {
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
    await db.delete(meeting).where(eq(meeting.userId, userId));
    await db
      .delete(meetingCalendarEvent)
      .where(eq(meetingCalendarEvent.userId, userId));
    await db.delete(meetingCalendar).where(eq(meetingCalendar.userId, userId));
    await db.delete(user).where(eq(user.id, userId));
  });

  async function insertEvent(input: {
    id: string;
    title: string;
    autoJoin?: boolean;
  }) {
    const start = new Date(Date.now() + 3 * 60 * 60 * 1000);
    await db.insert(meetingCalendarEvent).values({
      autoJoin: input.autoJoin ?? false,
      calendarId,
      endTime: new Date(start.getTime() + 30 * 60 * 1000),
      id: input.id,
      meetingUrl: "https://meet.google.com/abc-defg-hij",
      startTime: start,
      title: input.title,
      userId,
    });
  }

  it("stores a usable calendar title as purpose on manual auto-join", async () => {
    const eventId = `evt-manual-${Date.now()}`;
    await insertEvent({ id: eventId, title: "Board sync" });
    await setCalendarEventAutoJoin(userId, eventId, true);
    const [row] = await db
      .select()
      .from(meeting)
      .where(eq(meeting.calendarEventId, eventId));
    assert.equal(row?.purpose, "Board sync");
    const body = recallBodies.at(-1) as {
      bot_config: {
        output_media: {
          audio: { config: { agent: { think: { prompt: string } } } };
        };
      };
    };
    assert.match(
      body.bot_config.output_media.audio.config.agent.think.prompt,
      /Meeting purpose from the owner: Board sync/
    );
    assert.match(
      body.bot_config.output_media.audio.config.agent.think.prompt,
      /I'm joining on Jane's behalf to discuss Board sync/
    );
  });

  it("leaves purpose empty for a generic calendar title", async () => {
    const eventId = `evt-generic-${Date.now()}`;
    await insertEvent({ id: eventId, title: "Calendar meeting" });
    await setCalendarEventAutoJoin(userId, eventId, true);
    const [row] = await db
      .select()
      .from(meeting)
      .where(eq(meeting.calendarEventId, eventId));
    assert.equal(row?.purpose, null);
  });

  it("resyncs a stored meeting purpose from the latest event title", async () => {
    const eventId = `evt-resync-${Date.now()}`;
    await insertEvent({
      autoJoin: true,
      id: eventId,
      title: "Old title",
    });
    await setCalendarEventAutoJoin(userId, eventId, true);
    const start = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();
    const end = new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString();
    globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/calendar-events/?")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              next: null,
              results: [
                {
                  end_time: end,
                  id: eventId,
                  meeting_url: "https://meet.google.com/abc-defg-hij",
                  raw: { summary: "Renewal review" },
                  start_time: start,
                },
              ],
            }),
            {
              headers: { "Content-Type": "application/json" },
              status: 200,
            }
          )
        );
      }
      if (url.includes("/calendar-events/") && url.includes("/bot/")) {
        if (init?.body) {
          recallBodies.push(
            JSON.parse(String(init.body)) as Record<string, unknown>
          );
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              bots: [{ bot_id: `cal-bot-${recallBodies.length}` }],
            }),
            {
              headers: { "Content-Type": "application/json" },
              status: 200,
            }
          )
        );
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    await processCalendarWebhook({
      data: { calendar_id: recallCalendarId },
      event: "calendar.sync_events",
    });
    const [row] = await db
      .select()
      .from(meeting)
      .where(eq(meeting.calendarEventId, eventId));
    assert.equal(row?.purpose, "Renewal review");
  });
});
