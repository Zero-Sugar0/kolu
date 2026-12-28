import { auth } from "@/app/(auth)/auth";
import {
  disconnectMeetingCalendar,
  listMeetingCalendars,
  listUpcomingCalendarEvents,
  setCalendarAutoJoinDefault,
  setCalendarEventAutoJoin,
} from "@/lib/meetings/calendar";
import {
  calendarOAuthConfigured,
  googleCalendarConfigured,
  microsoftOutlookConfigured,
} from "@/lib/meetings/calendar-oauth";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const [calendars, events] = await Promise.all([
    listMeetingCalendars(session.user.id),
    listUpcomingCalendarEvents(session.user.id),
  ]);
  return Response.json({
    calendars,
    configured: {
      any: calendarOAuthConfigured(),
      google: googleCalendarConfigured(),
      outlook: microsoftOutlookConfigured(),
    },
    events,
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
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
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Calendar request failed.",
      },
      { status: 400 }
    );
  }
}
