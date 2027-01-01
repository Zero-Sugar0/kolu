import "server-only";

import { randomUUID } from "node:crypto";
import { and, asc, eq, gte } from "drizzle-orm";
import { resolveAgentTemplateVariables } from "@/lib/agents/template-variables";
import { loadAgentTemplateVariables } from "@/lib/agents/template-vars-server";
import { db } from "@/lib/db/queries";
import {
  meeting,
  meetingCalendar,
  meetingCalendarEvent,
} from "@/lib/db/schema";
import { buildCreateBotPayload } from "@/lib/meetings/bot-payload";
import {
  type CalendarEventLike,
  calendarDedupKey,
  calendarEventTitle,
  calendarJoinAt,
  shouldScheduleCalendarBot,
} from "@/lib/meetings/calendar-events";
import {
  type CalendarPlatform,
  calendarPlatformConfigured,
  exchangeCalendarOAuthCode,
} from "@/lib/meetings/calendar-oauth";
import { meetingGreeting } from "@/lib/meetings/greeting";
import {
  MEETING_MODELS,
  MEETING_THINK_LIVE_PROVIDER,
  MEETING_VOICES,
} from "@/lib/meetings/options";
import { calendarPurposeFromTitle } from "@/lib/meetings/purpose";
import { buildMeetingTools } from "@/lib/meetings/recall";
import {
  getPublicApiBaseUrl,
  recallV2,
  recallV2Url,
} from "@/lib/meetings/recall-http";
import { PublicError } from "@/lib/public-error";
import { thinkProviderConfig } from "@/lib/voice/think-provider";

type RecallCalendar = {
  id: string;
  platform_email?: string | null;
  status?: string;
};

type RecallCalendarEvent = CalendarEventLike & {
  bots?: { bot_id?: string }[];
  calendar_id?: string;
};

type PaginatedEvents = {
  next?: string | null;
  results?: RecallCalendarEvent[];
};

export function listMeetingCalendars(userId: string) {
  return db
    .select()
    .from(meetingCalendar)
    .where(eq(meetingCalendar.userId, userId));
}

export function listUpcomingCalendarEvents(userId: string) {
  const since = new Date(Date.now() - 60 * 60 * 1000);
  return db
    .select()
    .from(meetingCalendarEvent)
    .where(
      and(
        eq(meetingCalendarEvent.userId, userId),
        eq(meetingCalendarEvent.isDeleted, false),
        gte(meetingCalendarEvent.startTime, since)
      )
    )
    .orderBy(asc(meetingCalendarEvent.startTime))
    .limit(50);
}

export async function connectMeetingCalendar(input: {
  code: string;
  platform: CalendarPlatform;
  userId: string;
}) {
  if (!calendarPlatformConfigured(input.platform)) {
    throw new PublicError(
      "Calendar OAuth is not configured for this platform."
    );
  }
  const oauth = await exchangeCalendarOAuthCode({
    code: input.code,
    platform: input.platform,
  });
  const [existing] = await db
    .select()
    .from(meetingCalendar)
    .where(
      and(
        eq(meetingCalendar.userId, input.userId),
        eq(meetingCalendar.platform, input.platform)
      )
    )
    .limit(1);

  const payload = {
    metadata: { yed_user_id: input.userId },
    oauth_client_id: oauth.clientId,
    oauth_client_secret: oauth.clientSecret,
    oauth_refresh_token: oauth.refreshToken,
    platform: input.platform,
  };

  const remote = existing
    ? await recallV2<RecallCalendar>(
        `/calendars/${encodeURIComponent(existing.recallCalendarId)}/`,
        { body: JSON.stringify(payload), method: "PATCH" }
      )
    : await recallV2<RecallCalendar>("/calendars/", {
        body: JSON.stringify(payload),
        method: "POST",
      });

  if (existing) {
    const [updated] = await db
      .update(meetingCalendar)
      .set({
        email: remote.platform_email ?? existing.email,
        recallCalendarId: remote.id,
        status: remote.status ?? "connected",
        updatedAt: new Date(),
      })
      .where(eq(meetingCalendar.id, existing.id))
      .returning();
    return updated;
  }

  const [saved] = await db
    .insert(meetingCalendar)
    .values({
      email: remote.platform_email ?? null,
      platform: input.platform,
      recallCalendarId: remote.id,
      status: remote.status ?? "connecting",
      userId: input.userId,
    })
    .returning();
  return saved;
}

export async function disconnectMeetingCalendar(
  userId: string,
  calendarId: string
) {
  const [item] = await db
    .select()
    .from(meetingCalendar)
    .where(
      and(
        eq(meetingCalendar.id, calendarId),
        eq(meetingCalendar.userId, userId)
      )
    )
    .limit(1);
  if (!item) {
    return null;
  }
  try {
    await recallV2(`/calendars/${encodeURIComponent(item.recallCalendarId)}/`, {
      method: "DELETE",
    });
  } catch {
    // Recall may already have disconnected the calendar. Local rows still go.
  }
  await db.delete(meetingCalendar).where(eq(meetingCalendar.id, item.id));
  return item;
}

export async function setCalendarAutoJoinDefault(
  userId: string,
  calendarId: string,
  autoJoinDefault: boolean
) {
  const [updated] = await db
    .update(meetingCalendar)
    .set({ autoJoinDefault, updatedAt: new Date() })
    .where(
      and(
        eq(meetingCalendar.id, calendarId),
        eq(meetingCalendar.userId, userId)
      )
    )
    .returning();
  return updated ?? null;
}

export async function setCalendarEventAutoJoin(
  userId: string,
  eventId: string,
  autoJoin: boolean
) {
  const [event] = await db
    .select()
    .from(meetingCalendarEvent)
    .where(
      and(
        eq(meetingCalendarEvent.id, eventId),
        eq(meetingCalendarEvent.userId, userId)
      )
    )
    .limit(1);
  if (!event) {
    return null;
  }
  const [calendar] = await db
    .select()
    .from(meetingCalendar)
    .where(eq(meetingCalendar.id, event.calendarId))
    .limit(1);
  if (!calendar) {
    return null;
  }
  await db
    .update(meetingCalendarEvent)
    .set({ autoJoin, updatedAt: new Date() })
    .where(eq(meetingCalendarEvent.id, event.id));
  await syncCalendarEventBot({
    autoJoin,
    calendar,
    event: {
      end_time: event.endTime?.toISOString() ?? null,
      id: event.id,
      is_deleted: event.isDeleted,
      meeting_url: event.meetingUrl,
      start_time: event.startTime?.toISOString() ?? null,
      title: event.title,
    },
  });
  const [updated] = await db
    .select()
    .from(meetingCalendarEvent)
    .where(eq(meetingCalendarEvent.id, event.id))
    .limit(1);
  return updated ?? null;
}

async function listUpdatedEvents(
  recallCalendarId: string,
  updatedAtGte?: string
): Promise<RecallCalendarEvent[]> {
  const params = new URLSearchParams({ calendar_id: recallCalendarId });
  if (updatedAtGte) {
    params.set("updated_at__gte", updatedAtGte);
  }
  const events: RecallCalendarEvent[] = [];
  let page = await recallV2<PaginatedEvents>(
    `/calendar-events/?${params.toString()}`
  );
  events.push(...(page.results ?? []));
  while (page.next) {
    // Pagination is sequential: each page URL comes from the previous response.
    // biome-ignore lint/performance/noAwaitInLoops: next-page cursor depends on the previous page
    page = await recallV2Url<PaginatedEvents>(page.next);
    events.push(...(page.results ?? []));
  }
  return events;
}

async function calendarBotConfig(input: {
  joinAt: string;
  meetingId: string;
  meetingUrl: string;
  purpose: string | null;
  userId: string;
}) {
  const publicUrl = getPublicApiBaseUrl();
  const variables = await loadAgentTemplateVariables(input.userId);
  const greeting = meetingGreeting({
    businessName: variables.businessName,
    ownerName: variables.ownerName,
    purpose: input.purpose,
  });
  const options = {
    aiModel: MEETING_MODELS[0].id,
    greeting,
    inspectScreen: false,
    joinAt: input.joinAt,
    meetingUrl: input.meetingUrl,
    purpose: input.purpose,
    voiceModel: MEETING_VOICES[0].id,
  };
  const tools = await buildMeetingTools(
    input.userId,
    input.meetingId,
    options,
    undefined,
    publicUrl
  );
  const payload = buildCreateBotPayload(
    options,
    publicUrl,
    {
      ...tools,
      prompt: resolveAgentTemplateVariables(tools.prompt, variables),
    },
    {
      joinAt: input.joinAt,
      thinkLiveProvider: MEETING_THINK_LIVE_PROVIDER,
      thinkProvider: thinkProviderConfig(tools.think),
      videoWebsocketUrl:
        process.env.RECALL_VIDEO_WEBSOCKET_URL?.trim() || undefined,
    }
  );
  return {
    ...payload,
    join_at: input.joinAt,
    metadata: { yed_meeting_id: input.meetingId, yed_user_id: input.userId },
  };
}

async function syncCalendarEventBot(input: {
  autoJoin: boolean;
  calendar: typeof meetingCalendar.$inferSelect;
  event: RecallCalendarEvent;
}) {
  const meetingUrl = input.event.meeting_url ?? "";
  const startTime = input.event.start_time ?? "";
  const shouldSchedule = shouldScheduleCalendarBot({
    autoJoin: input.autoJoin,
    event: input.event,
  });
  const [existing] = await db
    .select()
    .from(meetingCalendarEvent)
    .where(eq(meetingCalendarEvent.id, input.event.id))
    .limit(1);

  if (!shouldSchedule) {
    if (existing?.botId) {
      try {
        await recallV2(
          `/calendar-events/${encodeURIComponent(input.event.id)}/bot/`,
          { method: "DELETE" }
        );
      } catch {
        // The event may already have ended or been deleted.
      }
    }
    return;
  }

  const joinAt = calendarJoinAt(startTime);
  const meetingId = existing?.meetingId ?? randomUUID();
  const purpose = calendarPurposeFromTitle(
    calendarEventTitle({
      ...input.event,
      title: input.event.title ?? existing?.title,
    })
  );
  const botConfig = await calendarBotConfig({
    joinAt,
    meetingId,
    meetingUrl,
    purpose,
    userId: input.calendar.userId,
  });
  const scheduled = await recallV2<RecallCalendarEvent>(
    `/calendar-events/${encodeURIComponent(input.event.id)}/bot/`,
    {
      body: JSON.stringify({
        bot_config: botConfig,
        deduplication_key: calendarDedupKey({
          meetingUrl,
          startTime,
          userId: input.calendar.userId,
        }),
      }),
      method: "POST",
    }
  );
  const botId = scheduled.bots?.at(0)?.bot_id;
  if (!botId) {
    return;
  }

  if (existing?.meetingId) {
    await db
      .update(meeting)
      .set({
        botId,
        joinAt: new Date(joinAt),
        meetingUrl,
        purpose,
        status: "scheduled",
        updatedAt: new Date(),
      })
      .where(eq(meeting.id, existing.meetingId));
  } else {
    await db.insert(meeting).values({
      activity: [
        {
          createdAt: new Date().toISOString(),
          id: randomUUID(),
          message: `Yed is scheduled to join this calendar meeting at ${joinAt}.`,
          type: "created",
        },
      ],
      aiModel: MEETING_MODELS[0].id,
      botId,
      botName: "Yed — Business Teammate",
      calendarEventId: input.event.id,
      id: meetingId,
      joinAt: new Date(joinAt),
      meetingUrl,
      purpose,
      status: "scheduled",
      transcript: [],
      userId: input.calendar.userId,
      voiceModel: MEETING_VOICES[0].id,
    });
  }

  await db
    .update(meetingCalendarEvent)
    .set({ botId, meetingId, updatedAt: new Date() })
    .where(eq(meetingCalendarEvent.id, input.event.id));
}

async function upsertCalendarEvent(
  calendar: typeof meetingCalendar.$inferSelect,
  event: RecallCalendarEvent
) {
  const [existing] = await db
    .select()
    .from(meetingCalendarEvent)
    .where(eq(meetingCalendarEvent.id, event.id))
    .limit(1);
  const autoJoin = existing?.autoJoin ?? calendar.autoJoinDefault;
  const values = {
    autoJoin,
    calendarId: calendar.id,
    endTime: event.end_time ? new Date(event.end_time) : null,
    isDeleted: Boolean(event.is_deleted),
    meetingUrl: event.meeting_url ?? null,
    startTime: event.start_time ? new Date(event.start_time) : null,
    title: calendarEventTitle(event),
    updatedAt: new Date(),
    userId: calendar.userId,
  };
  if (existing) {
    await db
      .update(meetingCalendarEvent)
      .set(values)
      .where(eq(meetingCalendarEvent.id, event.id));
  } else {
    await db.insert(meetingCalendarEvent).values({ ...values, id: event.id });
  }
  await syncCalendarEventBot({ autoJoin, calendar, event });
}

export async function processCalendarWebhook(
  event: Record<string, unknown>
): Promise<void> {
  const data =
    event.data && typeof event.data === "object" && !Array.isArray(event.data)
      ? (event.data as Record<string, unknown>)
      : null;
  const calendarId =
    typeof data?.calendar_id === "string" ? data.calendar_id : null;
  if (!calendarId) {
    return;
  }
  const [calendar] = await db
    .select()
    .from(meetingCalendar)
    .where(eq(meetingCalendar.recallCalendarId, calendarId))
    .limit(1);
  if (!calendar) {
    return;
  }

  if (event.event === "calendar.update") {
    const remote = await recallV2<RecallCalendar>(
      `/calendars/${encodeURIComponent(calendarId)}/`
    );
    await db
      .update(meetingCalendar)
      .set({
        email: remote.platform_email ?? calendar.email,
        status: remote.status ?? calendar.status,
        updatedAt: new Date(),
      })
      .where(eq(meetingCalendar.id, calendar.id));
    return;
  }

  if (event.event !== "calendar.sync_events") {
    return;
  }
  const lastUpdated =
    typeof data?.last_updated_ts === "string"
      ? data.last_updated_ts
      : undefined;
  const events = await listUpdatedEvents(calendarId, lastUpdated);
  for (const item of events) {
    // Schedule one event at a time so Recall 409s on the same dedupe key stay rare.
    // biome-ignore lint/performance/noAwaitInLoops: calendar bot scheduling must stay sequential
    await upsertCalendarEvent(calendar, item);
  }
}
