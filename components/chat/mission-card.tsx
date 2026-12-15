"use client";

import {
  CheckIcon,
  CircleIcon,
  LoaderCircleIcon,
  MinusIcon,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { MessageResponse } from "@/components/ai-elements/message";
import { Button } from "@/components/ui/button";
import { missionOutcome, missionPollMs } from "@/lib/missions/card-rules";
import { STATUS_LABELS } from "@/lib/missions/format";

// One card per mission in the web chat. It shows the mission's live state, read from the server,
// and refreshes while the mission is still moving. Older updates for the same mission are not
// shown in the chat, so this one card is the whole record of it, with its history on demand.

type Step = { position: number; status: string; title: string };
type Event = { createdAt: string; kind: string; summary: string };
type Card = {
  cycles: number;
  events: Event[];
  goal: string;
  id: string;
  lastError: string | null;
  maxCycles: number | null;
  status: string;
  steps: Step[];
  title: string;
};

const STATUS_TONE: Record<string, string> = {
  active: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  completed: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  failed: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
  paused: "bg-muted text-muted-foreground",
  stopped: "bg-muted text-muted-foreground",
  waiting: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
};

function StepIcon({ status }: { status: string }) {
  if (status === "done") {
    return (
      <CheckIcon
        aria-label="Done"
        className="size-3.5 text-emerald-600 dark:text-emerald-400"
      />
    );
  }
  if (status === "in_progress") {
    return (
      <LoaderCircleIcon
        aria-label="In progress"
        className="size-3.5 animate-spin text-sky-600 dark:text-sky-400"
      />
    );
  }
  if (status === "skipped") {
    return (
      <MinusIcon
        aria-label="Skipped"
        className="size-3.5 text-muted-foreground"
      />
    );
  }
  return (
    <CircleIcon aria-label="Pending" className="size-3 text-muted-foreground" />
  );
}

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

export function MissionCard({
  fallbackSummary,
  missionId,
}: {
  fallbackSummary: string;
  missionId: string;
}) {
  const [card, setCard] = useState<Card | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/missions/${missionId}/card`);
      if (!response.ok) {
        throw new Error("unavailable");
      }
      setCard((await response.json()) as Card);
      setUnavailable(false);
    } catch {
      setUnavailable(true);
    }
  }, [missionId]);

  useEffect(() => {
    load();
  }, [load]);

  const status = card?.status ?? null;
  useEffect(() => {
    if (!status) {
      return;
    }
    const interval = missionPollMs(status);
    if (interval === 0) {
      return;
    }
    const timer = window.setInterval(load, interval);
    return () => window.clearInterval(timer);
  }, [status, load]);

  const toggleHistory = useCallback(
    () => setShowHistory((value) => !value),
    []
  );

  if (!card) {
    return unavailable ? (
      <div className="w-full min-w-0 max-w-full break-words rounded-xl border bg-card p-3 text-sm">
        <MessageResponse>{fallbackSummary}</MessageResponse>
      </div>
    ) : (
      <Skeleton />
    );
  }

  const done = card.steps.filter((step) => step.status === "done").length;
  const label = STATUS_LABELS[card.status] ?? card.status;
  const outcome = missionOutcome(card.status, card.events, card.steps);

  return (
    <section className="flex w-full min-w-0 max-w-full flex-col gap-3 overflow-hidden rounded-xl border bg-card p-3 sm:p-4">
      <header className="flex min-w-0 items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-medium text-sm">{card.title}</h3>
          <div className="prose prose-sm dark:prose-invert max-w-none break-words text-muted-foreground text-xs">
            <MessageResponse>{card.goal}</MessageResponse>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 font-medium text-[11px] ${STATUS_TONE[card.status] ?? "bg-muted"}`}
        >
          {label}
        </span>
      </header>

      <p className="text-muted-foreground text-xs tabular-nums">
        Cycle {card.cycles}
        {card.maxCycles ? ` of ${card.maxCycles}` : ""}
        {card.steps.length > 0
          ? ` · ${done} of ${card.steps.length} steps done`
          : ""}
      </p>

      {card.steps.length > 0 ? (
        <ol className="flex min-w-0 flex-col gap-1.5 border-border/60 border-t pt-3">
          {card.steps.map((step) => (
            <li
              className={`flex min-w-0 items-start gap-2 text-sm ${step.status === "done" ? "text-muted-foreground line-through" : ""}`}
              key={step.position}
            >
              <span className="mt-0.5 shrink-0">
                <StepIcon status={step.status} />
              </span>
              <div className="prose prose-sm dark:prose-invert min-w-0 max-w-none break-words">
                <MessageResponse>{step.title}</MessageResponse>
              </div>
            </li>
          ))}
        </ol>
      ) : null}

      <div className="min-w-0 border-border/60 border-t pt-3 text-sm">
        <MessageResponse>{fallbackSummary}</MessageResponse>
      </div>

      {outcome ? (
        <p
          className={`break-words rounded-lg px-3 py-2 text-xs ${
            outcome.tone === "done"
              ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
              : "bg-muted text-muted-foreground"
          }`}
        >
          {outcome.tone === "done" ? "Result: " : "Stopped: "}
          {outcome.text}
        </p>
      ) : null}

      {card.status === "failed" && card.lastError ? (
        <div className="prose prose-sm dark:prose-invert max-w-none break-words rounded-lg bg-rose-500/10 px-3 py-2 text-rose-800 text-xs dark:text-rose-300">
          <MessageResponse>{`**Stopped:** ${card.lastError}`}</MessageResponse>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-col gap-2">
        <Button
          className="self-start"
          onClick={toggleHistory}
          size="sm"
          type="button"
          variant="ghost"
        >
          {showHistory ? "Hide history" : "View history"}
        </Button>
        {showHistory ? (
          <ul className="flex max-h-60 min-w-0 flex-col gap-2 overflow-y-auto overflow-x-hidden border-border/60 border-t pt-2">
            {card.events.map((event) => (
              <li
                className="min-w-0 text-xs"
                key={`${event.createdAt}-${event.kind}`}
              >
                <span className="block text-muted-foreground tabular-nums">
                  {new Date(event.createdAt).toLocaleString()}
                </span>
                <div className="prose prose-sm dark:prose-invert max-w-none break-words">
                  <MessageResponse>{event.summary}</MessageResponse>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
