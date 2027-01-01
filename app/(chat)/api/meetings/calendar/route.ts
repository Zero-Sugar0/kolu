import { auth } from "@/app/(auth)/auth";
import {
  disconnectMeetingCalendar,
  listMeetingCalendars,
  listUpcomingCalendarEvents,
  setCalendarAutoJoinDefault,
  setCalendarEventAutoJoin,
} from "@/lib/meetings/calendar";
import {
  calendarAutoJoinEnabled,
  calendarProviders,
  disabledCalendarResponse,
} from "@/lib/meetings/calendar-config";
import { toIsoString } from "@/lib/meetings/serialize";
import { clientSafeErrorResponse } from "@/lib/security/client-error";

function serializeCalendar(
  row: Awaited<ReturnType<typeof listMeetingCalendars>>[number]
) {
  return {
    autoJoinDefault: row.autoJoinDefault,
    email: row.email,
    id: row.id,
    platform: row.platform,
    status: row.status,
  };
}

function serializeEvent(
  row: Awaited<ReturnType<typeof listUpcomingCalendarEvents>>[number]
) {
  return {
    autoJoin: row.autoJoin,
    id: row.id,
    meetingUrl: row.meetingUrl,
    startTime: toIsoString(row.startTime),
    title: row.title,
  };
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!calendarAutoJoinEnabled()) {
    return Response.json(disabledCalendarResponse());
  }
  try {
    const [calendars, events] = await Promise.all([
      listMeetingCalendars(session.user.id),
      listUpcomingCalendarEvents(session.user.id),
    ]);
    const providers = calendarProviders();
    return Response.json({
      calendars: calendars.map(serializeCalendar),
      configured: {
        any: providers.google || providers.outlook,
        google: providers.google,
        outlook: providers.outlook,
      },
      enabled: true,
      events: events.map(serializeEvent),
      providers,
    });
  } catch {
    return Response.json(
      { error: "Calendar could not be loaded." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!calendarAutoJoinEnabled()) {
    return Response.json(disabledCalendarResponse());
  }
  const body = (await request.json().catch(() => null)) as {
    action?: unknown;
    autoJoin?: unknown;
    calendarId?: unknown;
    eventId?: unknown;
  } | null;
  if (!body || typeof body.action !== "string") {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  try {
    if (body.action === "disconnect" && typeof body.calendarId === "string") {
      const item = await disconnectMeetingCalendar(
        session.user.id,
        body.calendarId
      );
      return item
        ? Response.json({ disconnected: true })
        : Response.json({ error: "Calendar not found." }, { status: 404 });
    }
    if (
      body.action === "calendarAutoJoin" &&
      typeof body.calendarId === "string" &&
      typeof body.autoJoin === "boolean"
    ) {
      const item = await setCalendarAutoJoinDefault(
        session.user.id,
        body.calendarId,
        body.autoJoin
      );
      return item
        ? Response.json({ calendar: item })
        : Response.json({ error: "Calendar not found." }, { status: 404 });
    }
    if (
      body.action === "eventAutoJoin" &&
      typeof body.eventId === "string" &&
      typeof body.autoJoin === "boolean"
    ) {
      const item = await setCalendarEventAutoJoin(
        session.user.id,
        body.eventId,
        body.autoJoin
      );
      return item
        ? Response.json({ event: item })
        : Response.json({ error: "Event not found." }, { status: 404 });
    }
    return Response.json(
      { error: "Unknown calendar action." },
      { status: 400 }
    );
  } catch (error) {
    return clientSafeErrorResponse(
      error,
      "Calendar request failed.",
      "meetings-calendar"
    );
  }
}
