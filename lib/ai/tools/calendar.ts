import { tool } from "ai";
import { z } from "zod";
import {
  describeInZone,
  NO_TIME_ZONE_MESSAGE,
  resolveOwnerTime,
} from "@/lib/business/owner-time";
import { findFreeSlots } from "@/lib/calendar/free-slots";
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
  timeZone: string | undefined
) {
  if (!value) {
    return { date: fallback, error: null, note: null };
  }
  const resolved = resolveOwnerTime(value, timeZone);
  if (resolved.date) {
    return { date: resolved.date, error: null, note: null };
  }
  if (resolved.code === "no_zone") {
    return { date: fallback, error: resolved.error, note: null };
  }
  return {
    date: fallback,
    error: null,
    note: `Could not read "${value}" as a date, so the default range was used.`,
  };
}

// Reads an optional time for a write. Returns the error text when the time
// cannot be read, so the tool reports it instead of saving a wrong time.
function writeTime(
  value: string,
  timeZone: string | undefined
): { date?: Date; error?: string } {
  const resolved = resolveOwnerTime(value, timeZone);
  return resolved.date ? { date: resolved.date } : { error: resolved.error };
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
    timeZone,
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
          const start = writeTime(input.startsAt, timeZone);
          if (!start.date) {
            return { error: start.error };
          }
          const startsAt = start.date;
          let remindAt: Date | null = null;
          if (input.remindAt) {
            const reminder = writeTime(input.remindAt, timeZone);
            if (!reminder.date) {
              return { error: reminder.error };
            }
            remindAt = reminder.date;
          }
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

    calendarFindFreeSlots: tool({
      description:
        "Find open times in the owner's calendar for a meeting of a given length, inside working hours in their time zone (9:00 to 17:00 by default). Calendar events have no end time, so each event counts as busy for 30 minutes. Use it before proposing times, then book the one the owner picks with calendarAdd. Returns an error if the owner's time zone is not set.",
      execute: async ({
        durationMinutes,
        endHour,
        from,
        limit,
        startHour,
        to,
      }) => {
        if (!timeZone) {
          return { error: NO_TIME_ZONE_MESSAGE };
        }
        const start = resolveOwnerTime(from, timeZone);
        const end = resolveOwnerTime(to, timeZone);
        if (!(start.date && end.date)) {
          return { error: start.error ?? end.error };
        }
        if (end.date <= start.date) {
          return { error: "`to` must be after `from`." };
        }
        if (end.date.getTime() - start.date.getTime() > 14 * DAY_MS) {
          return { error: "Search at most 14 days at a time." };
        }
        const windowStart = start.date;
        const windowEnd = end.date;
        const startH = startHour ?? 9;
        const endH = endHour ?? 17;
        if (endH <= startH) {
          return { error: "endHour must be later than startHour." };
        }
        try {
          const events = await listEvents({
            from: windowStart,
            to: windowEnd,
            userId,
          });
          const slots = findFreeSlots({
            busyStarts: events.map((event) => event.startsAt),
            durationMinutes,
            endHour: endH,
            eventMinutes: 30,
            from: windowStart,
            limit: limit ?? 5,
            startHour: startH,
            timeZone,
            to: windowEnd,
          });
          return {
            slots: slots.map((slot) => ({
              end: slot.end.toISOString(),
              readable: describeInZone(slot.start, timeZone),
              start: slot.start.toISOString(),
            })),
            timeZone,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        durationMinutes: z.number().int().min(15).max(480),
        endHour: z.number().int().min(1).max(24).optional(),
        from: z.string().min(1).max(60),
        limit: z.number().int().min(1).max(10).optional(),
        startHour: z.number().int().min(0).max(23).optional(),
        to: z.string().min(1).max(60),
      }),
    }),

    calendarList: tool({
      description:
        "List calendar events between two dates. Defaults to the next 14 days. Dates are ISO 8601 with an offset.",
      execute: async ({ from, to }) => {
        const now = new Date();
        const start = parseDate(from, now, timeZone);
        if (start.error) {
          return { error: start.error };
        }
        const end = parseDate(
          to,
          new Date(start.date.getTime() + 14 * DAY_MS),
          timeZone
        );
        if (end.error) {
          return { error: end.error };
        }
        const events = await listEvents({
          from: start.date,
          to: end.date,
          userId,
        });
        const notes = [start.note, end.note].filter(Boolean);
        return {
          events: events.map(summarize),
          timeZone: timeZone ?? null,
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
          const newStart = startsAt ? writeTime(startsAt, timeZone) : null;
          if (newStart && !newStart.date) {
            return { error: newStart.error };
          }
          const newReminder =
            remindAt === undefined || remindAt === null
              ? null
              : writeTime(remindAt, timeZone);
          if (newReminder && !newReminder.date) {
            return { error: newReminder.error };
          }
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
                    : newReminder?.date,
              startsAt: newStart?.date,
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
  "calendarFindFreeSlots",
  "calendarList",
  "calendarAdd",
  "calendarUpdate",
  "calendarCancel",
] as const;
