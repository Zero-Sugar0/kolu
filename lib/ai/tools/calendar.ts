import { tool } from "ai";
import { z } from "zod";
import {
  CalendarError,
  cancelEvent,
  createEvent,
  listEvents,
  updateEvent,
} from "@/lib/calendar/service";
import type { CalendarEvent } from "@/lib/db/schema";

const DAY_MS = 24 * 60 * 60 * 1000;

function errorMessage(error: unknown) {
  if (error instanceof CalendarError) {
    return error.message;
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}

function summarize(event: CalendarEvent) {
  return {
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
        "Add an event to your calendar, for a planned activity such as a call, a delivery, a deadline or a meeting. Give startsAt as an ISO 8601 date-time with its UTC offset. To set a reminder, pass remindBeforeMinutes (0 means at the start time) or remindAt. A reminder can be set up to 7 days ahead. Use calendarList first to avoid duplicates.",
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
          const event = await createEvent({
            chatId,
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
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        notes: z.string().max(2000).optional(),
        remindAt: z.string().optional(),
        remindBeforeMinutes: z
          .number()
          .int()
          .min(0)
          .max(7 * 24 * 60)
          .optional(),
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
        const start = from ? new Date(from) : new Date();
        const end = to ? new Date(to) : new Date(start.getTime() + 14 * DAY_MS);
        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
          return { error: "The dates must be ISO 8601 date-times." };
        }
        const events = await listEvents({ from: start, to: end, userId });
        return { events: events.map(summarize), timeZone };
      },
      inputSchema: z.object({
        from: z.string().optional(),
        to: z.string().optional(),
      }),
    }),

    calendarUpdate: tool({
      description:
        "Change a calendar event: its title, notes, start time or reminder. Pass remindAt as null to remove the reminder.",
      execute: async ({ eventId, notes, remindAt, startsAt, title }) => {
        try {
          const event = await updateEvent({
            chatId,
            eventId,
            patch: {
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
