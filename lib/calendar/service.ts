import "server-only";

import { and, asc, eq, gte, lt, lte } from "drizzle-orm";
import { getUserTimeZone } from "@/lib/business/store";
import { findConflicts } from "@/lib/calendar/conflicts";
import { calendarReminderIdempotencyKey } from "@/lib/calendar/reminder-keys";
import { db } from "@/lib/db/queries";
import { type CalendarEvent, calendarEvent } from "@/lib/db/schema";
import {
  cancelTimer,
  MAX_DELAY_SECONDS,
  scheduleTimer,
} from "@/lib/timers/service";

// Calendar events belong to one signed-in user. Every read and write checks
// userId, so one user can never see or change another user's events.

const MAX_TITLE = 200;
const MAX_NOTES = 2000;

export class CalendarError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CalendarError";
  }
}

// Raised when a new or moved event would overlap events already on the calendar. It names them, so the
// agent can choose another time, or repeat the call with allowConflict if the owner has agreed.
export class CalendarConflictError extends CalendarError {
  readonly conflicts: {
    endsAt: Date | null;
    id: string;
    startsAt: Date;
    title: string;
  }[];

  constructor(
    conflicts: {
      endsAt: Date | null;
      id: string;
      startsAt: Date;
      title: string;
    }[]
  ) {
    super("That time clashes with events already on the calendar.");
    this.conflicts = conflicts;
  }
}

// The active events that overlap a span, for the owner's calendar. Looks back a day, so a long event that
// started before the span is still found.
async function conflictsFor({
  allowConflict,
  end,
  excludeId,
  start,
  userId,
}: {
  allowConflict: boolean;
  end: Date;
  excludeId?: string;
  start: Date;
  userId: string;
}) {
  if (allowConflict) {
    return [];
  }
  const near = await db
    .select({
      endsAt: calendarEvent.endsAt,
      id: calendarEvent.id,
      startsAt: calendarEvent.startsAt,
      title: calendarEvent.title,
    })
    .from(calendarEvent)
    .where(
      and(
        eq(calendarEvent.userId, userId),
        eq(calendarEvent.status, "active"),
        lt(calendarEvent.startsAt, end),
        gte(calendarEvent.startsAt, new Date(start.getTime() - DAY_MS))
      )
    );
  const hits = findConflicts({ end, start }, near, excludeId);
  if (hits.length > 0) {
    throw new CalendarConflictError(hits);
  }
  return hits;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function formatWhen(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(date);
}

// A reminder is a one-time timer that posts the event title when it fires.
async function scheduleReminder({
  armTimerId,
  chatId,
  event,
  timeZone,
  userId,
}: {
  armTimerId?: string;
  chatId?: string;
  event: CalendarEvent;
  timeZone: string;
  userId: string;
}): Promise<string | null> {
  if (!event.remindAt) {
    return null;
  }
  const delaySeconds = Math.ceil(
    (event.remindAt.getTime() - Date.now()) / 1000
  );
  if (delaySeconds < 1) {
    throw new CalendarError("The reminder time has already passed.");
  }
  if (delaySeconds > MAX_DELAY_SECONDS) {
    // Too far for one timer. An "arm" timer wakes up a little before the
    // reminder is within reach and sets the real reminder then.
    const { timer } = await scheduleTimer({
      delaySeconds: Math.min(
        MAX_DELAY_SECONDS - 60,
        delaySeconds - MAX_DELAY_SECONDS + 60
      ),
      idempotencyKey: calendarReminderIdempotencyKey({
        armTimerId,
        eventId: event.id,
        kind: "arm",
        remindAt: event.remindAt,
      }),
      kind: "arm",
      label: `Set reminder: ${event.title}`,
      payload: event.id,
      userId,
    });
    return timer.id;
  }
  const { timer } = await scheduleTimer({
    chatId,
    delaySeconds,
    idempotencyKey: calendarReminderIdempotencyKey({
      eventId: event.id,
      kind: "reminder",
      remindAt: event.remindAt,
    }),
    kind: "reminder",
    label: event.title,
    payload: `Reminder: ${event.title}, starts ${formatWhen(event.startsAt, timeZone)}.`,
    userId,
  });
  return timer.id;
}

function clean(input: { title: string; notes?: string | null }) {
  const title = input.title.trim();
  if (!title) {
    throw new CalendarError("An event needs a title.");
  }
  if (title.length > MAX_TITLE) {
    throw new CalendarError(`Titles can be ${MAX_TITLE} characters at most.`);
  }
  const notes = input.notes?.trim() || null;
  if (notes && notes.length > MAX_NOTES) {
    throw new CalendarError(`Notes can be ${MAX_NOTES} characters at most.`);
  }
  return { notes, title };
}

export async function createEvent({
  allowConflict = false,
  chatId,
  endsAt,
  idempotencyKey,
  notes,
  remindAt,
  source,
  startsAt,
  timeZone = "UTC",
  title,
  userId,
}: {
  allowConflict?: boolean;
  chatId?: string;
  endsAt?: Date | null;
  idempotencyKey?: string;
  notes?: string | null;
  remindAt?: Date | null;
  source: "agent" | "owner";
  startsAt: Date;
  timeZone?: string;
  title: string;
  userId: string;
}): Promise<CalendarEvent> {
  if (Number.isNaN(startsAt.getTime())) {
    throw new CalendarError("The start time is not a valid date.");
  }
  if (endsAt && (Number.isNaN(endsAt.getTime()) || endsAt <= startsAt)) {
    throw new CalendarError("The end time must be after the start time.");
  }
  const fields = clean({ notes, title });
  if (idempotencyKey) {
    const [existing] = await db
      .select()
      .from(calendarEvent)
      .where(
        and(
          eq(calendarEvent.userId, userId),
          eq(calendarEvent.idempotencyKey, idempotencyKey)
        )
      )
      .limit(1);
    if (existing) {
      return existing;
    }
  }
  await conflictsFor({
    allowConflict,
    end: endsAt ?? new Date(startsAt.getTime() + 30 * 60_000),
    start: startsAt,
    userId,
  });
  const [row] = await db
    .insert(calendarEvent)
    .values({
      endsAt: endsAt ?? null,
      idempotencyKey: idempotencyKey ?? null,
      notes: fields.notes,
      remindAt: remindAt ?? null,
      source,
      startsAt,
      title: fields.title,
      userId,
    })
    .returning();
  try {
    const timerId = await scheduleReminder({
      chatId,
      event: row,
      timeZone,
      userId,
    });
    if (!timerId) {
      return row;
    }
    const [updated] = await db
      .update(calendarEvent)
      .set({ timerId, updatedAt: new Date() })
      .where(eq(calendarEvent.id, row.id))
      .returning();
    return updated;
  } catch (error) {
    // The reminder could not be set, so the event is not kept half-made.
    await db.delete(calendarEvent).where(eq(calendarEvent.id, row.id));
    throw error;
  }
}

// Called when an arm timer fires. Sets the real reminder for the event, or
// another arm timer if the reminder is still more than 7 days away.
// Runs when an arm timer fires. It only acts if the event still points at this
// arm timer, so a duplicate delivery or a cancelled or rescheduled event does
// nothing. Errors are thrown so the caller can let QStash retry the step.
export async function armCalendarReminder({
  armTimerId,
  eventId,
  userId,
}: {
  armTimerId: string;
  eventId: string;
  userId: string;
}): Promise<"armed" | "skipped"> {
  const [event] = await db
    .select()
    .from(calendarEvent)
    .where(and(eq(calendarEvent.id, eventId), eq(calendarEvent.userId, userId)))
    .limit(1);
  if (
    event?.status !== "active" ||
    !event.remindAt ||
    event.timerId !== armTimerId
  ) {
    return "skipped";
  }
  const timerId = await scheduleReminder({
    armTimerId,
    event,
    timeZone: (await getUserTimeZone(userId)) ?? "UTC",
    userId,
  });
  await db
    .update(calendarEvent)
    .set({ timerId, updatedAt: new Date() })
    .where(eq(calendarEvent.id, eventId));
  return "armed";
}

export async function updateEvent({
  allowConflict = false,
  chatId,
  eventId,
  patch,
  timeZone = "UTC",
  userId,
}: {
  allowConflict?: boolean;
  chatId?: string;
  eventId: string;
  patch: {
    endsAt?: Date | null;
    notes?: string | null;
    remindAt?: Date | null;
    startsAt?: Date;
    title?: string;
  };
  timeZone?: string;
  userId: string;
}): Promise<CalendarEvent | null> {
  const [current] = await db
    .select()
    .from(calendarEvent)
    .where(and(eq(calendarEvent.id, eventId), eq(calendarEvent.userId, userId)))
    .limit(1);
  if (current?.status !== "active") {
    return null;
  }
  if (patch.startsAt !== undefined || patch.endsAt !== undefined) {
    const start = patch.startsAt ?? current.startsAt;
    const end =
      patch.endsAt === undefined
        ? (current.endsAt ?? new Date(start.getTime() + 30 * 60_000))
        : (patch.endsAt ?? new Date(start.getTime() + 30 * 60_000));
    await conflictsFor({
      allowConflict,
      end,
      excludeId: eventId,
      start,
      userId,
    });
  }
  const fields =
    patch.title !== undefined || patch.notes !== undefined
      ? clean({
          notes: patch.notes === undefined ? current.notes : patch.notes,
          title: patch.title ?? current.title,
        })
      : null;
  const startChanged =
    patch.startsAt !== undefined &&
    patch.startsAt.getTime() !== current.startsAt.getTime();
  const remindChanged =
    patch.remindAt !== undefined &&
    (patch.remindAt?.getTime() ?? null) !==
      (current.remindAt?.getTime() ?? null);
  const reminderChanged = startChanged || remindChanged;
  const [saved] = await db
    .update(calendarEvent)
    .set({
      ...(fields ?? {}),
      ...(patch.startsAt ? { startsAt: patch.startsAt } : {}),
      ...(patch.endsAt === undefined ? {} : { endsAt: patch.endsAt }),
      ...(patch.remindAt === undefined ? {} : { remindAt: patch.remindAt }),
      updatedAt: new Date(),
    })
    .where(eq(calendarEvent.id, eventId))
    .returning();

  if (!reminderChanged) {
    return saved;
  }
  try {
    const timerId = await scheduleReminder({
      chatId,
      event: saved,
      timeZone,
      userId,
    });
    if (current.timerId) {
      await cancelTimer({ timerId: current.timerId, userId });
    }
    const [withTimer] = await db
      .update(calendarEvent)
      .set({ timerId, updatedAt: new Date() })
      .where(eq(calendarEvent.id, eventId))
      .returning();
    return withTimer;
  } catch (error) {
    await db
      .update(calendarEvent)
      .set({
        remindAt: current.remindAt,
        startsAt: current.startsAt,
        timerId: current.timerId,
        updatedAt: new Date(),
      })
      .where(eq(calendarEvent.id, eventId));
    throw error;
  }
}

export async function cancelEvent({
  eventId,
  userId,
}: {
  eventId: string;
  userId: string;
}): Promise<CalendarEvent | null> {
  const [current] = await db
    .select()
    .from(calendarEvent)
    .where(and(eq(calendarEvent.id, eventId), eq(calendarEvent.userId, userId)))
    .limit(1);
  if (!current) {
    return null;
  }
  if (current.timerId) {
    await cancelTimer({ timerId: current.timerId, userId });
  }
  const [saved] = await db
    .update(calendarEvent)
    .set({
      cancelledAt: new Date(),
      status: "cancelled",
      updatedAt: new Date(),
    })
    .where(eq(calendarEvent.id, eventId))
    .returning();
  return saved;
}

export function listEvents({
  from,
  to,
  userId,
}: {
  from: Date;
  to: Date;
  userId: string;
}): Promise<CalendarEvent[]> {
  return db
    .select()
    .from(calendarEvent)
    .where(
      and(
        eq(calendarEvent.userId, userId),
        eq(calendarEvent.status, "active"),
        gte(calendarEvent.startsAt, from),
        lte(calendarEvent.startsAt, to)
      )
    )
    .orderBy(asc(calendarEvent.startsAt))
    .limit(500);
}
