"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MessageResponse } from "@/components/ai-elements/message";
import {
  missionOutcome,
  showMissionCardInChat,
} from "@/lib/missions/card-rules";
import { STATUS_LABELS } from "@/lib/missions/format";
import { cn } from "@/lib/utils";

// One card per finished mission in the web chat. In-progress missions stay on
// the mission page; the chat card appears only after the mission ends, with the
// completion summary. The card loads once and does not poll.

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
  completed: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  failed: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
  stopped: "bg-muted text-muted-foreground",
};

function Markdown({
  children,
  className,
}: {
  children: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "min-w-0 break-words leading-snug [&_h1]:text-sm [&_h2]:text-sm [&_h3]:text-sm [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_li]:my-0 [&_ol]:my-0 [&_p]:my-0 [&_pre]:overflow-x-auto [&_pre]:text-xs [&_ul]:my-0",
        className
      )}
    >
      <MessageResponse>{children}</MessageResponse>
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

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/missions/${missionId}/card`)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("unavailable");
        }
        const next = (await response.json()) as Card;
        if (!cancelled) {
          setCard(next);
          setUnavailable(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setUnavailable(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [missionId]);

  if (!card) {
    return unavailable && fallbackSummary ? (
      <div className="w-full min-w-0 max-w-full break-words rounded-xl border bg-card p-3 text-sm">
        <MessageResponse>{fallbackSummary}</MessageResponse>
      </div>
    ) : null;
  }

  if (!showMissionCardInChat(card.status)) {
    return null;
  }

  const label = STATUS_LABELS[card.status] ?? card.status;
  const outcome = missionOutcome(card.status, card.events, card.steps);
  const summary =
    outcome?.text ??
    (card.status === "failed" ? card.lastError : null) ??
    fallbackSummary;

  return (
    <section className="flex w-full min-w-0 max-w-full flex-col gap-2.5 overflow-hidden rounded-xl border bg-card p-3">
      <header className="flex min-w-0 items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-medium text-sm leading-tight">
            {card.title}
          </h3>
          <Markdown className="line-clamp-2 text-muted-foreground text-xs">
            {card.goal}
          </Markdown>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 font-medium text-[11px] leading-4 ${STATUS_TONE[card.status] ?? "bg-muted"}`}
        >
          {label}
        </span>
      </header>

      {outcome ? (
        <p
          className={`break-words rounded-lg px-2.5 py-1.5 text-xs ${
            outcome.tone === "done"
              ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
              : "bg-muted text-muted-foreground"
          }`}
        >
          {outcome.tone === "done" ? "Result: " : "Stopped: "}
          {outcome.text}
        </p>
      ) : card.status === "failed" && card.lastError ? (
        <Markdown className="rounded-lg bg-rose-500/10 px-2.5 py-1.5 text-rose-800 text-xs dark:text-rose-300">
          {`**Stopped:** ${card.lastError}`}
        </Markdown>
      ) : (
        <Markdown className="text-sm">{summary}</Markdown>
      )}

      <Link
        className="self-start text-muted-foreground text-xs underline-offset-2 hover:underline"
        href={`/missions/${card.id}`}
      >
        Open mission
      </Link>
    </section>
  );
}
