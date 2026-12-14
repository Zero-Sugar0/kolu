"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { MessageResponse } from "@/components/ai-elements/message";
import {
  EVENT_STATUS_LABEL,
  EVENT_STATUS_TONE,
  eventPollMs,
} from "@/lib/events/card-rules";

// One card per event in the web chat: what happened, its status now, and the reply. Approvals for
// the event are still shown beneath it, as they always were. The status refreshes until the event
// finishes.

type EventState = {
  appLabel: string;
  createdAt: string;
  id: string;
  logoUrl: string | null;
  status: string;
  triggerSlug: string;
  updatedAt: string;
};

function Skeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex w-full min-w-0 flex-col gap-2 rounded-xl border bg-card p-3 sm:p-4"
    >
      <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
      <div className="h-3 w-3/4 animate-pulse rounded bg-muted/60" />
    </div>
  );
}

// The app's logo, drawn the same way as on the apps page. Apps without a logo show their initial.
function AppMark({
  label,
  logoUrl,
}: {
  label: string;
  logoUrl: string | null;
}) {
  const initial = label.trim().slice(0, 1).toUpperCase() || "A";
  return (
    <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted/60 font-semibold text-foreground text-sm">
      {logoUrl ? (
        <Image
          alt={`${label} logo`}
          className="size-full object-contain p-1.5"
          height={36}
          src={logoUrl}
          unoptimized
          width={36}
        />
      ) : (
        <span aria-hidden="true">{initial}</span>
      )}
    </div>
  );
}

export function EventCard({
  eventId,
  fallbackSummary,
  triggerSlug,
}: {
  eventId: string;
  fallbackSummary: string;
  triggerSlug: string;
}) {
  const [event, setEvent] = useState<EventState | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/events/${eventId}/card`);
      if (!response.ok) {
        throw new Error("unavailable");
      }
      setEvent((await response.json()) as EventState);
      setUnavailable(false);
    } catch {
      setUnavailable(true);
    }
  }, [eventId]);

  useEffect(() => {
    load();
  }, [load]);

  const status = event?.status ?? null;
  useEffect(() => {
    if (!status) {
      return;
    }
    const interval = eventPollMs(status);
    if (interval === 0) {
      return;
    }
    const timer = window.setInterval(load, interval);
    return () => window.clearInterval(timer);
  }, [status, load]);

  if (!event) {
    return unavailable ? (
      <div className="w-full min-w-0 max-w-full break-words rounded-xl border bg-card p-3 text-sm">
        <MessageResponse>{fallbackSummary}</MessageResponse>
      </div>
    ) : (
      <Skeleton />
    );
  }

  const label = EVENT_STATUS_LABEL[event.status] ?? event.status;
  return (
    <section className="flex w-full min-w-0 max-w-full flex-col gap-3 overflow-hidden rounded-xl border bg-card p-3 sm:p-4">
      <header className="flex min-w-0 items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <AppMark
            label={event.appLabel || triggerSlug}
            logoUrl={event.logoUrl}
          />
          <div className="min-w-0">
            <h3 className="truncate font-medium text-sm">
              {event.appLabel || triggerSlug}
            </h3>
            <p className="text-muted-foreground text-xs tabular-nums">
              {new Date(event.createdAt).toLocaleString()}
            </p>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 font-medium text-[11px] ${EVENT_STATUS_TONE[event.status] ?? "bg-muted"}`}
        >
          {label}
        </span>
      </header>
      {fallbackSummary ? (
        <div className="min-w-0 border-border/60 border-t pt-3 text-sm">
          <MessageResponse>{fallbackSummary}</MessageResponse>
        </div>
      ) : null}
    </section>
  );
}
