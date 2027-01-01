import "server-only";

import { Composio } from "@composio/core";
import { VercelProvider } from "@composio/vercel";
import { and, eq } from "drizzle-orm";
import { getConnectedToolkitSlugs } from "@/lib/apps";
import { MULTI_ACCOUNT_SESSION } from "@/lib/apps-accounts";
import { db } from "@/lib/db/queries";
import { meeting, meetingCalendarEvent } from "@/lib/db/schema";
import { attendeesFromCalendarPayload } from "@/lib/followups/contact-rules";
import { recallV2 } from "@/lib/meetings/recall-http";

export type CalendarAttendee = { email: string; name: string | null };

type AttendeeLoader = (input: {
  calendarEventId: string | null;
  meetingId: string;
  userId: string;
}) => Promise<CalendarAttendee[]>;

let loaderForTests: AttendeeLoader | null = null;

export function setCalendarAttendeesForTests(loader: AttendeeLoader | null) {
  loaderForTests = loader;
}

function providerEventId(payload: unknown): string | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return null;
  }
  const row = payload as Record<string, unknown>;
  if (typeof row.id === "string" && row.id.trim()) {
    return row.id;
  }
  const raw =
    row.raw && typeof row.raw === "object" && !Array.isArray(row.raw)
      ? (row.raw as Record<string, unknown>)
      : null;
  return typeof raw?.id === "string" && raw.id.trim() ? raw.id : null;
}

async function executeCalendarTool(
  userId: string,
  slug: string,
  args: Record<string, unknown>
): Promise<unknown> {
  const apiKey = process.env.COMPOSIO_API_KEY;
  if (!apiKey) {
    return null;
  }
  const composio = new Composio({
    apiKey,
    provider: new VercelProvider(),
  });
  const session = await composio.create(userId, {
    multiAccount: MULTI_ACCOUNT_SESSION,
  });
  const { stageComposioFiles } = await import("@/lib/composio/stage-files");
  const staged = await stageComposioFiles({
    payload: args,
    toolName: slug,
    userId,
  });
  const result = await session.execute(slug, staged.input);
  if (result.resultType !== "completed") {
    return null;
  }
  return result.data;
}

async function attendeesFromComposio(
  userId: string,
  eventId: string
): Promise<CalendarAttendee[]> {
  const connected = await getConnectedToolkitSlugs(userId).catch(
    () => new Set<string>()
  );
  if (connected.has("googlecalendar")) {
    const data = await executeCalendarTool(
      userId,
      "GOOGLECALENDAR_EVENTS_GET",
      {
        calendar_id: "primary",
        event_id: eventId,
      }
    ).catch(() => null);
    const attendees = attendeesFromCalendarPayload(data);
    if (attendees.length > 0) {
      return attendees;
    }
  }
  if (connected.has("outlook")) {
    const data = await executeCalendarTool(userId, "OUTLOOK_GET_EVENT", {
      event_id: eventId,
    }).catch(() => null);
    return attendeesFromCalendarPayload(data);
  }
  return [];
}

async function attendeesFromRecall(
  calendarEventId: string
): Promise<{ attendees: CalendarAttendee[]; providerId: string | null }> {
  try {
    const event = await recallV2<Record<string, unknown>>(
      `/calendar-events/${encodeURIComponent(calendarEventId)}/`
    );
    return {
      attendees: attendeesFromCalendarPayload(event),
      providerId: providerEventId(event),
    };
  } catch {
    return { attendees: [], providerId: null };
  }
}

// Stored MeetingCalendarEvent rows have no attendee list. Attendees come from
// the owner's connected calendar: Recall Calendar V2 (how yed already reads
// calendar events) and, when connected, Composio Google Calendar or Outlook.
export async function loadMeetingCalendarAttendees(input: {
  meetingId: string;
  userId: string;
}): Promise<CalendarAttendee[]> {
  const [row] = await db
    .select({ calendarEventId: meeting.calendarEventId })
    .from(meeting)
    .where(
      and(eq(meeting.id, input.meetingId), eq(meeting.userId, input.userId))
    )
    .limit(1);
  if (loaderForTests) {
    return await loaderForTests({
      calendarEventId: row?.calendarEventId ?? null,
      meetingId: input.meetingId,
      userId: input.userId,
    });
  }
  if (!row?.calendarEventId) {
    return [];
  }
  const [stored] = await db
    .select({ id: meetingCalendarEvent.id })
    .from(meetingCalendarEvent)
    .where(
      and(
        eq(meetingCalendarEvent.id, row.calendarEventId),
        eq(meetingCalendarEvent.userId, input.userId)
      )
    )
    .limit(1);
  const recall = stored
    ? await attendeesFromRecall(row.calendarEventId)
    : { attendees: [], providerId: null };
  if (recall.attendees.length > 0) {
    return recall.attendees;
  }
  const eventId = recall.providerId ?? row.calendarEventId;
  return attendeesFromComposio(input.userId, eventId);
}
