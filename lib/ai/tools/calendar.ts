import { tool } from "ai";
import { z } from "zod";
import {
  CalendarConflictError,
  CalendarError,
  cancelEvent,
  createEvent,
  listEvents,
  updateEvent,
} from "@/lib/calendar/service";
import type { CalendarEvent } from "@/lib/db/schema";

const DAY_MS = 24 * 60 * 60 * 1000;

// Accepts a full ISO date-time, or a plain date such as 2026-12-10 (read as the
// start of that day in the owner's time zone). Anything else falls back to the
// default instead of failing the call.
function parseDate(
  value: string | undefined,
  fallback: Date,
  timeZone: string
) {
  if (!value) {
    return { date: fallback, note: null };
  }
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const local = new Date(`${trimmed}T00:00:00`);
    const offset = zoneOffsetMinutes(local, timeZone);
    const utc = new Date(local.getTime() - offset * 60_000);
    return { date: utc, note: null };
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return {
      date: fallback,
      note: `Could not read "${value}" as a date, so the default range was used.`,
    };
  }
  return { date: parsed, note: null };
}

// Minutes the zone is ahead of UTC at a given moment.
function zoneOffsetMinutes(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    hour: "numeric",
    hour12: false,
    minute: "numeric",
    month: "numeric",
    second: "numeric",
    timeZone,
    year: "numeric",
  }).formatToParts(date);
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour") % 24,
    get("minute"),
    get("second")
  );
  return Math.round((asUtc - date.getTime()) / 60_000);
}

function errorMessage(error: unknown) {
  if (error instanceof CalendarError) {
    return error.message;
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}

function summarize(event: CalendarEvent) {
  return {
    endsAt: event.endsAt?.toISOString() ?? null,
    id: event.id,
    notes: event.notes,
    remindAt: event.remindAt?.toISOString() ?? null,
    source: event.source,
    startsAt: event.startsAt.toISOString(),
    title: event.title,
  };
}

// The agent's calendar. Events and their reminders are scoped to the signed-in
// user. Reminders are one-time timers, so they post to the owner's update
// channel and to this chat when the event was made here.
export function createCalendarTools(
  userId: string,
  {
    chatId,
    source = "agent",
    timeZone = "UTC",
  }: {
    chatId?: string;
    source?: "agent" | "owner";
    timeZone?: string;
  } = {}
) {
  return {
    calendarAdd: tool({
      description:
        "Add an event to your calendar, for a planned activity such as a call, a delivery, a deadline or a meeting. Give startsAt as an ISO 8601 date-time with its UTC offset. To set a reminder, pass remindBeforeMinutes (0 means at the start time) or remindAt. Reminders can be set for any future time. Use calendarList first to avoid duplicates.",
      execute: async (input) => {
        try {
          const startsAt = new Date(input.startsAt);
          let remindAt: Date | null = input.remindAt
            ? new Date(input.remindAt)
            : null;
          if (!remindAt && input.remindBeforeMinutes !== undefined) {
            remindAt = new Date(
              startsAt.getTime() - input.remindBeforeMinutes * 60_000
            );
          }
          const endsAt = input.endsAt
            ? new Date(input.endsAt)
            : input.durationMinutes
              ? new Date(startsAt.getTime() + input.durationMinutes * 60_000)
              : null;
          const event = await createEvent({
            allowConflict: input.allowConflict,
            chatId,
            endsAt,
            notes: input.notes,
            remindAt,
            source,
            startsAt,
            timeZone,
            title: input.title,
            userId,
          });
          return { event: summarize(event) };
        } catch (error) {
          if (error instanceof CalendarConflictError) {
            return {
              conflicts: error.conflicts.map((item) => ({
                endsAt: item.endsAt?.toISOString() ?? null,
                id: item.id,
                startsAt: item.startsAt.toISOString(),
                title: item.title,
              })),
              error:
                "This time clashes with events already on the calendar. Pick another time, or pass allowConflict: true only if the owner has agreed to the clash.",
            };
          }
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        allowConflict: z
          .boolean()
          .optional()
          .describe("Only when the owner has agreed to a clash."),
        durationMinutes: z.number().int().min(1).max(1440).optional(),
        endsAt: z.string().optional(),
        notes: z.string().max(2000).optional(),
        remindAt: z.string().optional(),
        remindBeforeMinutes: z.number().int().min(0).optional(),
        startsAt: z.string(),
        title: z.string().min(1).max(200),
      }),
    }),

    calendarCancel: tool({
      description:
        "Cancel a calendar event by its id. Its reminder is cancelled too. The event stays in the history as cancelled.",
      execute: async ({ eventId }) => {
        try {
          const event = await cancelEvent({ eventId, userId });
          return event
            ? { event: summarize(event) }
            : { error: "Event not found." };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ eventId: z.uuid() }),
    }),

    calendarList: tool({
      description:
        "List calendar events between two dates. Defaults to the next 14 days. Dates are ISO 8601 with an offset.",
      execute: async ({ from, to }) => {
        const now = new Date();
        const start = parseDate(from, now, timeZone);
        const end = parseDate(
          to,
          new Date(start.date.getTime() + 14 * DAY_MS),
          timeZone
        );
        const events = await listEvents({
          from: start.date,
          to: end.date,
          userId,
        });
        const notes = [start.note, end.note].filter(Boolean);
        return {
          events: events.map(summarize),
          timeZone,
          ...(notes.length ? { note: notes.join(" ") } : {}),
        };
      },
      inputSchema: z.object({
        from: z.string().optional(),
        to: z.string().optional(),
      }),
    }),

    calendarUpdate: tool({
      description:
        "Change a calendar event: its title, notes, start time or reminder. Pass remindAt as null to remove the reminder.",
      execute: async ({
        allowConflict,
        endsAt,
        eventId,
        notes,
        remindAt,
        startsAt,
        title,
      }) => {
        try {
          const event = await updateEvent({
            allowConflict,
            chatId,
            eventId,
            patch: {
              endsAt:
                endsAt === undefined
                  ? undefined
                  : endsAt === null
                    ? null
                    : new Date(endsAt),
              notes,
              remindAt:
                remindAt === undefined
                  ? undefined
                  : remindAt === null
                    ? null
                    : new Date(remindAt),
              startsAt: startsAt ? new Date(startsAt) : undefined,
              title,
            },
            timeZone,
            userId,
          });
          return event
            ? { event: summarize(event) }
            : { error: "Event not found." };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        allowConflict: z
          .boolean()
          .optional()
          .describe("Only when the owner has agreed to a clash."),
        endsAt: z.string().nullable().optional(),
        eventId: z.uuid(),
        notes: z.string().max(2000).optional(),
        remindAt: z.string().nullable().optional(),
        startsAt: z.string().optional(),
        title: z.string().min(1).max(200).optional(),
      }),
    }),
  };
}

export const CALENDAR_TOOL_NAMES = [
  "calendarList",
  "calendarAdd",
  "calendarUpdate",
  "calendarCancel",
] as const;
