"use client";

import { ArrowLeftIcon, PauseIcon, PlayIcon, SquareIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import useSWR, { useSWRConfig } from "swr";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  EVENT_LABELS,
  isActiveStatus,
  STATUS_LABELS,
} from "@/lib/missions/format";
import { fetcher } from "@/lib/utils";

type Mission = {
  cycles: number;
  createdAt: string;
  goal: string;
  id: string;
  lastError: string | null;
  rules: {
    autoApprove: string[];
    cycleEveryHours: number;
    maxCycles: number;
    maxContacts: number;
    maxSendsPerDay: number;
  };
  status: string;
  title: string;
  updatedAt: string;
};

type Event = {
  createdAt: string;
  id: string;
  kind: string;
  summary: string;
};

type Approval = {
  action: string;
  id: string;
  status: string;
  summary: string;
};

type DetailResponse = {
  approvals: Approval[];
  events: Event[];
  mission: Mission;
};

export function MissionDetail({ id }: { id: string }) {
  const { mutate } = useSWRConfig();
  const key = `/api/missions/${id}`;
  const { data, error } = useSWR<DetailResponse>(key, fetcher, {
    refreshInterval: (latest) =>
      latest && !isActiveStatus(latest.mission.status) ? 0 : 5000,
  });
  const [busy, setBusy] = useState(false);
  const [confirmingStop, setConfirmingStop] = useState(false);

  const act = useCallback(
    async (action: "pause" | "resume" | "stop") => {
      setBusy(true);
      const response = await fetch(`/api/missions/${id}/${action}`, {
        method: "POST",
      });
      setBusy(false);
      if (!response.ok) {
        toast.error("That action is not available right now.");
      }
      setConfirmingStop(false);
      mutate(key);
    },
    [id, key, mutate]
  );

  const onPause = useCallback(() => act("pause"), [act]);
  const onResume = useCallback(() => act("resume"), [act]);
  const onAskStop = useCallback(() => setConfirmingStop(true), []);
  const onCancelStop = useCallback(() => setConfirmingStop(false), []);
  const onConfirmStop = useCallback(() => act("stop"), [act]);

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6">
        <p className="text-muted-foreground text-sm">
          This mission was not found.
        </p>
        <Link className="text-sm underline" href="/missions">
          Back to missions
        </Link>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6 text-muted-foreground text-sm">
        Loading…
      </div>
    );
  }

  const { mission, events, approvals } = data;
  const ended = !isActiveStatus(mission.status);
  const pending = approvals.filter((approval) => approval.status === "pending");

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 md:px-8">
      <header className="flex items-start gap-3 border-b border-border/60 pb-4">
        <SidebarTrigger className="mt-0.5 size-8 shrink-0 rounded-lg border border-border/60 text-muted-foreground hover:bg-accent hover:text-foreground" />
        <div className="min-w-0 flex-1">
          <Link
            className="inline-flex items-center gap-1 text-muted-foreground text-xs hover:underline"
            href="/missions"
          >
            <ArrowLeftIcon className="size-3" /> All missions
          </Link>
          <h1 className="break-words font-semibold text-xl">{mission.title}</h1>
          <p className="text-muted-foreground text-sm">
            {STATUS_LABELS[mission.status] ?? mission.status} · {mission.cycles}{" "}
            cycle
            {mission.cycles === 1 ? "" : "s"} · every{" "}
            {mission.rules.cycleEveryHours}h
          </p>
        </div>
        {ended ? null : (
          <div className="flex shrink-0 flex-wrap justify-end gap-2">
            {mission.status === "paused" ? (
              <Button
                disabled={busy}
                onClick={onResume}
                size="sm"
                variant="outline"
              >
                <PlayIcon className="size-4" /> Resume
              </Button>
            ) : (
              <Button
                disabled={busy}
                onClick={onPause}
                size="sm"
                variant="outline"
              >
                <PauseIcon className="size-4" /> Pause
              </Button>
            )}
            {confirmingStop ? (
              <>
                <Button
                  disabled={busy}
                  onClick={onConfirmStop}
                  size="sm"
                  variant="destructive"
                >
                  Confirm stop
                </Button>
                <Button
                  disabled={busy}
                  onClick={onCancelStop}
                  size="sm"
                  variant="outline"
                >
                  Keep running
                </Button>
              </>
            ) : (
              <Button
                disabled={busy}
                onClick={onAskStop}
                size="sm"
                variant="destructive"
              >
                <SquareIcon className="size-4" /> Stop
              </Button>
            )}
          </div>
        )}
      </header>

      {mission.lastError ? (
        <p className="rounded-lg border border-destructive/40 p-3 text-destructive text-sm">
          {mission.lastError}
        </p>
      ) : null}

      <section className="flex flex-col gap-2">
        <h2 className="font-medium text-sm">Goal</h2>
        <p className="whitespace-pre-wrap break-words text-sm">
          {mission.goal}
        </p>
        <p className="text-muted-foreground text-xs">
          Limits: {mission.rules.maxSendsPerDay} sends a day,{" "}
          {mission.rules.maxContacts} contacts in total.{" "}
          {mission.rules.autoApprove.length > 0
            ? `Sends without asking: ${mission.rules.autoApprove.join(", ")}.`
            : "Every outbound message waits for your approval."}
        </p>
      </section>

      {pending.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="font-medium text-sm">Waiting for your approval</h2>
          {pending.map((approval) => (
            <ApprovalRow approval={approval} key={approval.id} />
          ))}
        </section>
      ) : null}

      <section className="flex flex-col gap-2">
        <h2 className="font-medium text-sm">Timeline</h2>
        {events.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Nothing has happened yet.
          </p>
        ) : (
          <ol className="flex flex-col divide-y divide-border/60 rounded-xl border border-border/60">
            {events.map((event) => (
              <li className="flex flex-col gap-0.5 p-3" key={event.id}>
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-medium">
                    {EVENT_LABELS[event.kind] ?? event.kind}
                  </span>
                  <span className="text-muted-foreground">
                    {new Date(event.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="whitespace-pre-wrap break-words text-sm">
                  {event.summary}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function ApprovalRow({ approval }: { approval: Approval }) {
  const { mutate } = useSWRConfig();
  const decide = useCallback(
    async (decision: "approved" | "rejected") => {
      const response = await fetch(`/api/missions/approvals/${approval.id}`, {
        body: JSON.stringify({ decision }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (!response.ok) {
        toast.error("That approval was already decided.");
      }
      mutate(
        (key) => typeof key === "string" && key.startsWith("/api/missions")
      );
    },
    [approval.id, mutate]
  );
  const onApprove = useCallback(() => decide("approved"), [decide]);
  const onReject = useCallback(() => decide("rejected"), [decide]);
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border/60 p-3 sm:flex-row sm:items-center">
      <p className="min-w-0 flex-1 break-words text-sm">{approval.summary}</p>
      <div className="flex gap-2">
        <Button onClick={onApprove} size="sm">
          Approve
        </Button>
        <Button onClick={onReject} size="sm" variant="outline">
          Reject
        </Button>
      </div>
    </div>
  );
}
