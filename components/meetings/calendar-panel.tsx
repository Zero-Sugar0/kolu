// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in these short lists; each row re-renders cheaply.
"use client";

import { CalendarDaysIcon, LoaderCircleIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";

type CalendarRow = {
  autoJoinDefault: boolean;
  email: string | null;
  id: string;
  platform: string;
  status: string;
};

type EventRow = {
  autoJoin: boolean;
  id: string;
  meetingUrl: string | null;
  startTime: string | null;
  title: string;
};

type CalendarResponse = {
  calendars: CalendarRow[];
  configured: { any: boolean; google: boolean; outlook: boolean };
  enabled?: boolean;
  events: EventRow[];
};

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

async function loadCalendar(url: string): Promise<CalendarResponse> {
  const response = await fetch(url);
  const payload = await readJson(response);
  if (
    !response.ok ||
    !payload ||
    typeof payload !== "object" ||
    !("calendars" in payload) ||
    !Array.isArray(payload.calendars)
  ) {
    throw new Error("Calendar could not be loaded.");
  }
  return payload as CalendarResponse;
}

function formatWhen(value: string | null): string {
  if (!value) {
    return "Time unknown";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Time unknown";
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function MeetingCalendarPanel({ base }: { base: string }) {
  const { data, error, isLoading, mutate } = useSWR<CalendarResponse>(
    `${base}/api/meetings/calendar`,
    loadCalendar
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  const post = useCallback(
    async (body: Record<string, unknown>) => {
      const response = await fetch(`${base}/api/meetings/calendar`, {
        body: JSON.stringify(body),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const payload = (await readJson(response)) as { error?: string } | null;
      if (!response.ok) {
        throw new Error(payload?.error ?? "Calendar request failed.");
      }
      await mutate();
    },
    [base, mutate]
  );

  const connect = useCallback(
    (platform: "google_calendar" | "microsoft_outlook") => {
      window.location.href = `${base}/api/meetings/calendar/connect?platform=${platform}`;
    },
    [base]
  );

  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
          <CalendarDaysIcon className="size-4" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">Calendar auto-join</h2>
          <p className="text-xs text-muted-foreground">
            Connect Google Calendar or Outlook so Yed can join upcoming
            meetings.
          </p>
        </div>
      </div>

      {data && !data.configured.any ? (
        <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
          Calendar connect is waiting on OAuth credentials. Add
          GOOGLE_CALENDAR_OAUTH_CLIENT_ID and
          GOOGLE_CALENDAR_OAUTH_CLIENT_SECRET or the Microsoft Outlook
          equivalents, then reload this page.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            className="h-8 px-3 text-xs"
            disabled={!data?.configured.google}
            onClick={() => connect("google_calendar")}
            type="button"
            variant="outline"
          >
            Connect Google Calendar
          </Button>
          <Button
            className="h-8 px-3 text-xs"
            disabled={!data?.configured.outlook}
            onClick={() => connect("microsoft_outlook")}
            type="button"
            variant="outline"
          >
            Connect Outlook
          </Button>
        </div>
      )}

      {error ? (
        <p className="mt-3 text-xs text-destructive">{error.message}</p>
      ) : null}
      {isLoading && !data ? (
        <div className="mt-3 h-16 animate-pulse rounded-lg bg-muted/40" />
      ) : null}

      <div className="mt-3 grid gap-2">
        {(data?.calendars ?? []).map((calendar) => (
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
            key={calendar.id}
          >
            <div className="min-w-0">
              <p className="truncate text-xs font-medium">
                {calendar.email ?? calendar.platform}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {calendar.platform.replace("_", " ")} · {calendar.status}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                className="h-7 px-2 text-[11px]"
                disabled={busyId === calendar.id}
                onClick={async () => {
                  setBusyId(calendar.id);
                  try {
                    await post({
                      action: "calendarAutoJoin",
                      autoJoin: !calendar.autoJoinDefault,
                      calendarId: calendar.id,
                    });
                  } catch (requestError) {
                    toast.error(
                      requestError instanceof Error
                        ? requestError.message
                        : "Could not update auto-join."
                    );
                  } finally {
                    setBusyId(null);
                  }
                }}
                type="button"
                variant="outline"
              >
                {calendar.autoJoinDefault ? "Auto-join on" : "Auto-join off"}
              </Button>
              <Button
                className="h-7 px-2 text-[11px]"
                disabled={busyId === calendar.id}
                onClick={async () => {
                  setBusyId(calendar.id);
                  try {
                    await post({
                      action: "disconnect",
                      calendarId: calendar.id,
                    });
                    toast.success("Calendar disconnected.");
                  } catch (requestError) {
                    toast.error(
                      requestError instanceof Error
                        ? requestError.message
                        : "Could not disconnect calendar."
                    );
                  } finally {
                    setBusyId(null);
                  }
                }}
                type="button"
                variant="outline"
              >
                Disconnect
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-2">
        <h3 className="text-xs font-semibold">Upcoming meetings</h3>
        {(data?.events ?? []).length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Synced meetings with a video link will appear here.
          </p>
        ) : (
          (data?.events ?? []).map((event) => (
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
              key={event.id}
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-medium">{event.title}</p>
                <p className="text-[11px] text-muted-foreground">
                  {formatWhen(event.startTime)}
                  {event.meetingUrl ? " · video meeting" : " · no meeting link"}
                </p>
              </div>
              <Button
                className="h-7 px-2 text-[11px]"
                disabled={busyId === event.id || !event.meetingUrl}
                onClick={async () => {
                  setBusyId(event.id);
                  try {
                    await post({
                      action: "eventAutoJoin",
                      autoJoin: !event.autoJoin,
                      eventId: event.id,
                    });
                  } catch (requestError) {
                    toast.error(
                      requestError instanceof Error
                        ? requestError.message
                        : "Could not update this meeting."
                    );
                  } finally {
                    setBusyId(null);
                  }
                }}
                type="button"
                variant={event.autoJoin ? "secondary" : "outline"}
              >
                {busyId === event.id ? (
                  <LoaderCircleIcon className="mr-1 size-3 animate-spin" />
                ) : null}
                {event.autoJoin ? "Joining" : "Skip"}
              </Button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
