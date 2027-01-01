import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { meetingCalendarEvent } from "@/lib/db/schema";
import { calendarDedupKey } from "@/lib/meetings/calendar-events";
import {
  calendarEventNearJoin,
  meetingUrlsMatch,
} from "@/lib/meetings/calendar-match";
import { recallV2 } from "@/lib/meetings/recall-http";

export async function findSyncedCalendarEvent(input: {
  joinAt: Date;
  meetingUrl: string;
  userId: string;
}) {
  const rows = await db
    .select()
    .from(meetingCalendarEvent)
    .where(
      and(
        eq(meetingCalendarEvent.userId, input.userId),
        eq(meetingCalendarEvent.isDeleted, false)
      )
    );
  return (
    rows.find(
      (row) =>
        meetingUrlsMatch(row.meetingUrl, input.meetingUrl) &&
        calendarEventNearJoin({
          endTime: row.endTime,
          joinAt: input.joinAt,
          startTime: row.startTime,
        })
    ) ?? null
  );
}

export async function sendBotThroughCalendarEvent(input: {
  botConfig: Record<string, unknown>;
  eventId: string;
  meetingUrl: string;
  startTime: string;
  userId: string;
}): Promise<string | null> {
  const scheduled = await recallV2<{ bots?: { bot_id?: string }[] }>(
    `/calendar-events/${encodeURIComponent(input.eventId)}/bot/`,
    {
      body: JSON.stringify({
        bot_config: input.botConfig,
        deduplication_key: calendarDedupKey({
          meetingUrl: input.meetingUrl,
          startTime: input.startTime,
          userId: input.userId,
        }),
      }),
      method: "POST",
    }
  );
  return scheduled.bots?.at(0)?.bot_id ?? null;
}
