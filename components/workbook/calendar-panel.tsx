// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in these short lists; each row re-renders cheaply.
"use client";

import {
  BellIcon,
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
  RepeatIcon,
  XIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListPager } from "@/components/ui/list-pager";
import {
  formatReminderLastSent,
  ownerTimeZone,
} from "@/lib/followups/chase-rules";
import { pageOf } from "@/lib/pagination";
import { cn } from "@/lib/utils";
import { collapseReminders } from "@/lib/workbook/reminder-groups";

export type CalendarEventView = {
  id: string;
  notes: string | null;
  remindAt: string | null;
  reminderQueued: boolean;
  source: "agent" | "owner";
  startsAt: string;
  title: string;
};

export type ReminderView = {
  cron: string | null;
  error: string | null;
  fireAt: string | null;
  firedAt: string | null;
  id: string;
  idempotencyKey?: string | null;
  kind: "reminder" | "check" | "arm" | "call" | "followup";
  label: string;
  lastSentAt?: string | null;
  nudgeCount?: number;
  payload?: string | null;
  result: string | null;
  sourceKey?: string | null;
  status:
    | "scheduling"
    | "scheduled"
    | "firing"
    | "done"
    | "failed"
    | "cancelled";
};

type Item = {
  at: Date;
  detail: string;
  eventId: string | null;
  id: string;
  kind: "event" | "reminder";
  title: string;
  tone: "upcoming" | "past" | "sent" | "problem";
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const CALENDAR_LIST_PAGE_SIZE = 8;

const REMIND_OPTIONS = [
  { label: "No reminder", minutes: null },
  { label: "At the start", minutes: 0 },
  { label: "15 minutes before", minutes: 15 },
  { label: "1 hour before", minutes: 60 },
  { label: "1 day before", minutes: 24 * 60 },
] as const;

// Days are grouped by the owner's local calendar date, the way they read them.
function dayKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function timeOf(date: Date) {
  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function dateOf(date: Date) {
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    weekday: "short",
  });
}

function reminderTone(status: ReminderView["status"]): Item["tone"] {
  if (status === "done") {
    return "sent";
  }
  if (status === "failed") {
    return "problem";
  }
  return "upcoming";
}

function reminderStatusLabel(reminder: ReminderView, timeZone: string) {
  const status =
    reminder.status === "done"
      ? "Sent"
      : reminder.status === "failed"
        ? reminder.error?.startsWith("Not delivered")
          ? "Not delivered"
          : "Failed"
        : reminder.status === "firing"
          ? "Sending"
          : "Scheduled";
  const extras = [
    reminder.nudgeCount && reminder.nudgeCount > 1
      ? `${reminder.nudgeCount} nudges`
      : null,
    reminder.lastSentAt
      ? `last sent ${formatReminderLastSent(reminder.lastSentAt, timeZone)}`
      : null,
  ].filter(Boolean);
  return extras.length ? `${status} · ${extras.join(" · ")}` : status;
}

function toDateInput(value: string) {
  const date = new Date(value);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toTimeInput(value: string) {
  const date = new Date(value);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function remindChoice(event: CalendarEventView) {
  if (!event.remindAt) {
    return "null";
  }
  const minutes = Math.round(
    (new Date(event.startsAt).getTime() - new Date(event.remindAt).getTime()) /
      60_000
  );
  const match = REMIND_OPTIONS.find((option) => option.minutes === minutes);
  return match?.minutes === null || match?.minutes === undefined
    ? "null"
    : String(match.minutes);
}

function EventEditForm({
  event,
  onCancel,
  onSave,
}: {
  event: CalendarEventView | undefined;
  onCancel: () => void;
  onSave: (draft: {
    date: string;
    notes: string;
    remind: string;
    time: string;
    title: string;
  }) => Promise<void>;
}) {
  const [draft, setDraft] = useState(() => ({
    date: event ? toDateInput(event.startsAt) : "",
    notes: event?.notes ?? "",
    remind: event ? remindChoice(event) : "15",
    time: event ? toTimeInput(event.startsAt) : "09:00",
    title: event?.title ?? "",
  }));
  if (!event) {
    return null;
  }
  return (
    <form
      className="mt-2 grid gap-2"
      onSubmit={(formEvent) => {
        formEvent.preventDefault();
        onSave(draft).catch(() => undefined);
      }}
    >
      <Input
        aria-label="Edit event title"
        onChange={(change) =>
          setDraft((current) => ({ ...current, title: change.target.value }))
        }
        value={draft.title}
      />
      <div className="grid grid-cols-2 gap-2">
        <Input
          aria-label="Edit event date"
          onChange={(change) =>
            setDraft((current) => ({ ...current, date: change.target.value }))
          }
          type="date"
          value={draft.date}
        />
        <Input
          aria-label="Edit event time"
          onChange={(change) =>
            setDraft((current) => ({ ...current, time: change.target.value }))
          }
          type="time"
          value={draft.time}
        />
      </div>
      <select
        aria-label="Edit reminder"
        className="h-9 rounded-md border border-input bg-background px-2 text-sm"
        onChange={(change) =>
          setDraft((current) => ({ ...current, remind: change.target.value }))
        }
        value={draft.remind}
      >
        {REMIND_OPTIONS.map((option) => (
          <option
            key={option.label}
            value={option.minutes === null ? "null" : option.minutes}
          >
            {option.label}
          </option>
        ))}
      </select>
      <Label
        className="text-[11px] font-medium text-muted-foreground"
        htmlFor="calendar-edit-notes"
      >
        Notes
      </Label>
      <Input
        aria-label="Edit event notes"
        id="calendar-edit-notes"
        onChange={(change) =>
          setDraft((current) => ({ ...current, notes: change.target.value }))
        }
        value={draft.notes}
      />
      <div className="flex gap-2">
        <Button size="sm" type="submit">
          Save
        </Button>
        <Button onClick={onCancel} size="sm" type="button" variant="outline">
          Close
        </Button>
      </div>
    </form>
  );
}

export function CalendarPanel({
  events,
  reminders,
  timeZone,
}: {
  events: CalendarEventView[];
  reminders: ReminderView[];
  timeZone?: string | null;
}) {
  const zone = ownerTimeZone(timeZone);
  const router = useRouter();
  const today = useMemo(() => new Date(), []);
  const [month, setMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [selected, setSelected] = useState(() => dayKey(today));
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dayPage, setDayPage] = useState(1);
  const [reminderPage, setReminderPage] = useState(1);
  const collapsedReminders = useMemo(
    () => collapseReminders(reminders),
    [reminders]
  );
  const [draft, setDraft] = useState({
    date: selected,
    notes: "",
    remind: "15",
    time: "09:00",
    title: "",
  });

  // Every event and one-time reminder, placed on its local day.
  const itemsByDay = useMemo(() => {
    const map = new Map<string, Item[]>();
    const add = (item: Item) => {
      const key = dayKey(item.at);
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    };
    for (const event of events) {
      const at = new Date(event.startsAt);
      add({
        at,
        detail: [
          event.notes,
          event.reminderQueued
            ? "Reminder queued. It is set when it is within reach."
            : null,
        ]
          .filter(Boolean)
          .join("\n"),
        eventId: event.id,
        id: `event-${event.id}`,
        kind: "event",
        title: event.title,
        tone: at.getTime() < Date.now() ? "past" : "upcoming",
      });
    }
    for (const reminder of collapsedReminders) {
      if (!reminder.fireAt || reminder.cron) {
        continue;
      }
      const at = new Date(reminder.firedAt ?? reminder.fireAt);
      add({
        at,
        detail: reminderStatusLabel(reminder, zone),
        eventId: null,
        id: `reminder-${reminder.sourceKey ?? reminder.id}`,
        kind: "reminder",
        title: reminder.label,
        tone: reminderTone(reminder.status),
      });
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.at.getTime() - b.at.getTime());
    }
    return map;
  }, [collapsedReminders, events, zone]);

  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    return Array.from(
      { length: 42 },
      (_, index) =>
        new Date(month.getFullYear(), month.getMonth(), 1 - offset + index)
    );
  }, [month]);

  const dayItems = itemsByDay.get(selected) ?? [];
  const pagedDay = pageOf(dayItems, dayPage, CALENDAR_LIST_PAGE_SIZE);
  const oneTimeReminders = collapsedReminders.filter(
    (reminder) => !reminder.cron
  );
  const pagedReminders = pageOf(
    oneTimeReminders,
    reminderPage,
    CALENDAR_LIST_PAGE_SIZE
  );
  const repeating = collapsedReminders.filter((reminder) => reminder.cron);
  const now = Date.now();
  const nextUp = events
    .filter((event) => new Date(event.startsAt).getTime() >= now)
    .slice(0, 5);

  async function addEvent(event: FormEvent) {
    event.preventDefault();
    const startsAt = new Date(`${draft.date}T${draft.time}`);
    if (Number.isNaN(startsAt.getTime())) {
      toast.error("Pick a date and time.");
      return;
    }
    setSaving(true);
    try {
      const remindOption = REMIND_OPTIONS.find(
        (option) => String(option.minutes) === draft.remind
      );
      const response = await fetch("/api/calendar/events", {
        body: JSON.stringify({
          notes: draft.notes.trim() || undefined,
          remindBeforeMinutes: remindOption?.minutes ?? null,
          startsAt: startsAt.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          title: draft.title.trim(),
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        toast.error(body.error ?? "The event could not be saved.");
        return;
      }
      toast.success("Event added to the calendar.");
      setAdding(false);
      setDraft((current) => ({ ...current, notes: "", title: "" }));
      setSelected(draft.date);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function saveEventEdit(
    eventId: string,
    draftEdit: {
      date: string;
      notes: string;
      remind: string;
      time: string;
      title: string;
    }
  ) {
    const startsAt = new Date(`${draftEdit.date}T${draftEdit.time}`);
    if (Number.isNaN(startsAt.getTime())) {
      toast.error("Pick a date and time.");
      return;
    }
    const remindOption = REMIND_OPTIONS.find(
      (option) => String(option.minutes) === draftEdit.remind
    );
    const response = await fetch(`/api/calendar/events/${eventId}`, {
      body: JSON.stringify({
        notes: draftEdit.notes.trim() || null,
        remindBeforeMinutes: remindOption?.minutes ?? null,
        startsAt: startsAt.toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        title: draftEdit.title.trim(),
      }),
      headers: { "Content-Type": "application/json" },
      method: "PATCH",
    });
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    if (!response.ok) {
      toast.error(body.error ?? "The event could not be saved.");
      return;
    }
    toast.success("Event updated.");
    setEditingId(null);
    router.refresh();
  }

  async function cancelEvent(eventId: string) {
    setCancellingId(eventId);
    try {
      const response = await fetch(`/api/calendar/events/${eventId}`, {
        body: JSON.stringify({ status: "cancelled" }),
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });
      if (!response.ok) {
        toast.error("The event could not be cancelled.");
        return;
      }
      toast.success("Event cancelled.");
      router.refresh();
    } finally {
      setCancellingId(null);
    }
  }

  const monthLabel = month.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
  const selectedDate = new Date(`${selected}T12:00:00`);

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <section className="min-w-0 rounded-xl border border-border/70 bg-card p-3 shadow-[var(--shadow-card)] sm:p-3.5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h3 className="font-semibold text-sm">{monthLabel}</h3>
          <div className="flex items-center gap-1">
            <Button
              aria-label="Previous month"
              className="size-9 p-0"
              onClick={() =>
                setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
              }
              size="icon"
              type="button"
              variant="ghost"
            >
              <ChevronLeftIcon className="size-4" />
            </Button>
            <Button
              className="h-9 px-2.5 text-xs"
              onClick={() => {
                setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
                setSelected(dayKey(today));
              }}
              type="button"
              variant="ghost"
            >
              Today
            </Button>
            <Button
              aria-label="Next month"
              className="size-9 p-0"
              onClick={() =>
                setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
              }
              size="icon"
              type="button"
              variant="ghost"
            >
              <ChevronRightIcon className="size-4" />
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-px text-center text-[11px] text-muted-foreground">
          {WEEKDAYS.map((weekday) => (
            <span className="py-1" key={weekday}>
              {weekday}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg bg-border/60">
          {cells.map((cell) => {
            const key = dayKey(cell);
            const items = itemsByDay.get(key) ?? [];
            const inMonth = cell.getMonth() === month.getMonth();
            const isToday = key === dayKey(today);
            const isSelected = key === selected;
            return (
              <button
                aria-label={`${cell.toDateString()}${items.length ? `, ${items.length} item${items.length === 1 ? "" : "s"}` : ""}`}
                aria-pressed={isSelected}
                className={cn(
                  "flex min-h-11 flex-col items-center gap-1 bg-card px-0.5 py-1.5 text-sm transition-colors sm:min-h-14",
                  !inMonth && "text-muted-foreground/50",
                  isSelected && "bg-primary/10 text-foreground",
                  !isSelected && "hover:bg-accent/50"
                )}
                key={key}
                onClick={() => {
                  setSelected(key);
                  setDayPage(1);
                  setDraft((current) => ({ ...current, date: key }));
                }}
                type="button"
              >
                <span
                  className={cn(
                    "flex size-6 items-center justify-center rounded-full text-xs tabular-nums",
                    isToday &&
                      "bg-primary text-primary-foreground font-semibold"
                  )}
                >
                  {cell.getDate()}
                </span>
                {items.length ? (
                  <span className="flex gap-0.5">
                    {items.slice(0, 3).map((item) => (
                      <span
                        className={cn(
                          "size-1.5 rounded-full",
                          item.kind === "event"
                            ? "bg-primary"
                            : "border border-foreground/60"
                        )}
                        key={item.id}
                      />
                    ))}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-primary" /> Event
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full border border-foreground/60" />{" "}
            Reminder
          </span>
        </p>
      </section>

      <div className="flex min-w-0 flex-col gap-4">
        <section className="min-w-0 rounded-xl border border-border/70 bg-card p-3 shadow-[var(--shadow-card)] sm:p-3.5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="font-semibold text-sm">
              {selectedDate.toLocaleDateString(undefined, {
                day: "numeric",
                month: "long",
                weekday: "long",
              })}
            </h3>
            <Button
              className="h-8 px-2.5 text-xs"
              onClick={() => {
                setAdding((open) => !open);
                setDraft((current) => ({ ...current, date: selected }));
              }}
              type="button"
              variant={adding ? "outline" : "default"}
            >
              {adding ? (
                <>
                  <XIcon className="mr-1 size-3.5" /> Close
                </>
              ) : (
                <>
                  <PlusIcon className="mr-1 size-3.5" /> Add event
                </>
              )}
            </Button>
          </div>

          {adding ? (
            <form
              className="mb-2 grid gap-2 border-border/60 border-b pb-3"
              onSubmit={addEvent}
            >
              <div className="grid min-w-0 gap-1">
                <Label
                  className="text-[11px] font-medium text-muted-foreground"
                  htmlFor="calendar-title"
                >
                  Title
                </Label>
                <Input
                  className="h-9 w-full min-w-0 max-w-full rounded-md px-2.5 text-base md:text-sm"
                  id="calendar-title"
                  maxLength={200}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  placeholder="Call the supplier"
                  required
                  value={draft.title}
                />
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
                <div className="grid min-w-0 gap-1">
                  <Label
                    className="text-[11px] font-medium text-muted-foreground"
                    htmlFor="calendar-date"
                  >
                    Date
                  </Label>
                  <Input
                    className="h-9 w-full min-w-0 max-w-full rounded-md px-2.5 text-base md:text-sm"
                    id="calendar-date"
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        date: event.target.value,
                      }))
                    }
                    required
                    type="date"
                    value={draft.date}
                  />
                </div>
                <div className="grid min-w-0 gap-1">
                  <Label
                    className="text-[11px] font-medium text-muted-foreground"
                    htmlFor="calendar-time"
                  >
                    Time
                  </Label>
                  <Input
                    className="h-9 w-full min-w-0 max-w-full rounded-md px-2.5 text-base md:text-sm"
                    id="calendar-time"
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        time: event.target.value,
                      }))
                    }
                    required
                    type="time"
                    value={draft.time}
                  />
                </div>
              </div>
              <div className="grid min-w-0 gap-1">
                <Label
                  className="text-[11px] font-medium text-muted-foreground"
                  htmlFor="calendar-remind"
                >
                  Reminder
                </Label>
                <select
                  className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
                  id="calendar-remind"
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      remind: event.target.value,
                    }))
                  }
                  value={draft.remind}
                >
                  {REMIND_OPTIONS.map((option) => (
                    <option
                      key={option.label}
                      value={option.minutes === null ? "null" : option.minutes}
                    >
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid min-w-0 gap-1">
                <Label
                  className="text-[11px] font-medium text-muted-foreground"
                  htmlFor="calendar-notes"
                >
                  Notes
                </Label>
                <Input
                  className="h-9 w-full min-w-0 max-w-full rounded-md px-2.5 text-base md:text-sm"
                  id="calendar-notes"
                  maxLength={2000}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      notes: event.target.value,
                    }))
                  }
                  placeholder="Optional"
                  value={draft.notes}
                />
              </div>
              <Button className="h-10" disabled={saving} type="submit">
                {saving ? "Saving…" : "Save event"}
              </Button>
            </form>
          ) : null}

          {dayItems.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border/70 px-3 py-4 text-center text-xs text-muted-foreground">
              Nothing planned for this day.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-border/60">
              {pagedDay.items.map((item) => (
                <li className="flex items-start gap-2.5 py-2" key={item.id}>
                  <span className="w-16 shrink-0 whitespace-nowrap pt-0.5 text-xs tabular-nums text-muted-foreground">
                    {timeOf(item.at)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start gap-1.5">
                      {item.kind === "reminder" ? (
                        <BellIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                      ) : null}
                      <span className="break-words text-sm font-medium">
                        {item.title}
                      </span>
                    </span>
                    {item.tone === "past" ? (
                      <span className="mt-0.5 block text-muted-foreground text-xs">
                        Past
                      </span>
                    ) : null}
                    {item.detail ? (
                      <span
                        className={cn(
                          "mt-0.5 block whitespace-pre-wrap break-words text-xs",
                          item.tone === "problem"
                            ? "text-destructive"
                            : "text-muted-foreground"
                        )}
                      >
                        {item.detail}
                      </span>
                    ) : null}
                    {item.eventId && editingId === item.eventId ? (
                      <EventEditForm
                        event={events.find(
                          (entry) => entry.id === item.eventId
                        )}
                        onCancel={() => setEditingId(null)}
                        onSave={(draftEdit) =>
                          saveEventEdit(item.eventId as string, draftEdit)
                        }
                      />
                    ) : null}
                  </span>
                  {item.eventId ? (
                    <div className="flex shrink-0 flex-col gap-1">
                      <Button
                        aria-label={`Edit ${item.title}`}
                        className="h-8 px-2 text-xs"
                        onClick={() =>
                          setEditingId((current) =>
                            current === item.eventId ? null : item.eventId
                          )
                        }
                        type="button"
                        variant="ghost"
                      >
                        Edit
                      </Button>
                      <Button
                        aria-label={`Cancel ${item.title}`}
                        className="h-8 px-2 text-xs text-muted-foreground"
                        disabled={cancellingId === item.eventId}
                        onClick={() => cancelEvent(item.eventId as string)}
                        type="button"
                        variant="ghost"
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <Badge className="shrink-0 text-[10px]" variant="outline">
                      Reminder
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
          <ListPager
            label="Calendar day"
            onPage={setDayPage}
            page={pagedDay.current}
            pageCount={pagedDay.pageCount}
          />
        </section>

        <section className="min-w-0 rounded-xl border border-border/70 bg-card p-3 shadow-[var(--shadow-card)] sm:p-3.5">
          <h3 className="mb-2 font-semibold text-sm">Reminders</h3>
          {oneTimeReminders.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No reminders yet. Follow-up checks and one-time reminders show
              here once each.
            </p>
          ) : (
            <>
              <ul className="flex flex-col divide-y divide-border/60">
                {pagedReminders.items.map((reminder) => (
                  <li
                    className="flex items-start gap-2.5 py-2"
                    key={reminder.sourceKey ?? reminder.id}
                  >
                    <BellIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-sm font-medium">
                        {reminder.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {reminderStatusLabel(reminder, zone)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              <ListPager
                label="Reminders"
                onPage={setReminderPage}
                page={pagedReminders.current}
                pageCount={pagedReminders.pageCount}
              />
            </>
          )}
        </section>

        <section className="min-w-0 rounded-xl border border-border/70 bg-card p-3 shadow-[var(--shadow-card)] sm:p-3.5">
          <h3 className="mb-2 font-semibold text-sm">Next up</h3>
          {nextUp.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No upcoming events. Add one, or ask Yed to plan it.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {nextUp.map((event) => (
                <li
                  className="flex items-center gap-2.5 text-sm"
                  key={event.id}
                >
                  <CalendarDaysIcon className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">{event.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {dateOf(new Date(event.startsAt))}{" "}
                    {timeOf(new Date(event.startsAt))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {repeating.length ? (
          <section className="min-w-0 rounded-xl border border-border/70 bg-card p-3 shadow-[var(--shadow-card)] sm:p-3.5">
            <h3 className="mb-2 flex items-center gap-1.5 font-semibold text-sm">
              <RepeatIcon className="size-3.5" /> Repeating checks
            </h3>
            <ul className="flex flex-col gap-2">
              {repeating.map((reminder) => (
                <li className="min-w-0 text-sm" key={reminder.id}>
                  <span className="block truncate">{reminder.label}</span>
                  <span className="block text-xs text-muted-foreground">
                    {reminder.cron} (UTC)
                    {reminder.firedAt
                      ? ` · last ran ${new Date(reminder.firedAt).toLocaleString()}`
                      : ""}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
