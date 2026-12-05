"use client";

import { ArrowLeftIcon, PauseIcon, PlayIcon, SquareIcon } from "lucide-react";
import Link from "next/link";
import type { ChangeEvent, FormEvent } from "react";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import useSWR, { useSWRConfig } from "swr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  EVENT_LABELS,
  isActiveStatus,
  STATUS_LABELS,
} from "@/lib/missions/format";
import { fetcher } from "@/lib/utils";

type Rules = {
  autoApprove: string[];
  cycleEveryMinutes: number;
  maxCycles: number;
  maxContacts: number;
  maxSendsPerDay: number;
  quietHours: { endHour: number; startHour: number; timeZone: string } | null;
};

type Mission = {
  cycles: number;
  goal: string;
  id: string;
  lastError: string | null;
  modelId: string;
  rules: Rules;
  status: string;
  title: string;
};

type Event = { createdAt: string; id: string; kind: string; summary: string };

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

function describeInterval(minutes: number) {
  if (minutes % 1440 === 0) {
    return `${minutes / 1440} day${minutes === 1440 ? "" : "s"}`;
  }
  if (minutes % 60 === 0) {
    return `${minutes / 60} h`;
  }
  return `${minutes} min`;
}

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
            cycle{mission.cycles === 1 ? "" : "s"} · every{" "}
            {describeInterval(mission.rules.cycleEveryMinutes)} · model{" "}
            {mission.modelId}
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
      </section>

      {ended ? null : <RulesEditor id={id} rules={mission.rules} />}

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

function RulesEditor({ id, rules }: { id: string; rules: Rules }) {
  const { mutate } = useSWRConfig();
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const [form, setForm] = useState({
    autoOutreach: rules.autoApprove.includes("send_outreach"),
    cycleEveryMinutes: String(rules.cycleEveryMinutes),
    maxCycles: String(rules.maxCycles),
    maxSendsPerDay: String(rules.maxSendsPerDay),
    quietEnd: String(rules.quietHours?.endHour ?? 7),
    quietOn: rules.quietHours !== null,
    quietStart: String(rules.quietHours?.startHour ?? 21),
    quietZone: rules.quietHours?.timeZone ?? browserZone,
  });
  const [saving, setSaving] = useState(false);

  const onFieldChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const { checked, name, type, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }, []);

  const save = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setSaving(true);
      const response = await fetch(`/api/missions/${id}/rules`, {
        body: JSON.stringify({
          autoApprove: form.autoOutreach
            ? ["send_outreach", "send_followup"]
            : [],
          cycleEveryMinutes: Number(form.cycleEveryMinutes),
          maxCycles: Number(form.maxCycles),
          maxSendsPerDay: Number(form.maxSendsPerDay),
          quietHours: form.quietOn
            ? {
                endHour: Number(form.quietEnd),
                startHour: Number(form.quietStart),
                timeZone: form.quietZone,
              }
            : null,
        }),
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });
      setSaving(false);
      if (!response.ok) {
        toast.error("The rules could not be saved. Check the values.");
        return;
      }
      toast.success("Rules saved. They apply from the next cycle.");
      mutate(`/api/missions/${id}`);
    },
    [form, id, mutate]
  );

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border border-border/60 p-4"
      onSubmit={save}
    >
      <h2 className="font-medium text-sm">Rules</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rule-cycle">Minutes between cycles</Label>
          <Input
            id="rule-cycle"
            max={43_200}
            min={1}
            name="cycleEveryMinutes"
            onChange={onFieldChange}
            type="number"
            value={form.cycleEveryMinutes}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rule-max-cycles">Max cycles</Label>
          <Input
            id="rule-max-cycles"
            max={200}
            min={1}
            name="maxCycles"
            onChange={onFieldChange}
            type="number"
            value={form.maxCycles}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rule-sends">Max sends per day</Label>
          <Input
            id="rule-sends"
            max={500}
            min={0}
            name="maxSendsPerDay"
            onChange={onFieldChange}
            type="number"
            value={form.maxSendsPerDay}
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          checked={form.quietOn}
          name="quietOn"
          onChange={onFieldChange}
          type="checkbox"
        />
        Quiet hours: hold cycles and sends between
      </label>
      {form.quietOn ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rule-quiet-start">Start hour (0–23)</Label>
            <Input
              id="rule-quiet-start"
              max={23}
              min={0}
              name="quietStart"
              onChange={onFieldChange}
              type="number"
              value={form.quietStart}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rule-quiet-end">End hour (0–23)</Label>
            <Input
              id="rule-quiet-end"
              max={23}
              min={0}
              name="quietEnd"
              onChange={onFieldChange}
              type="number"
              value={form.quietEnd}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rule-quiet-zone">Time zone</Label>
            <Input
              id="rule-quiet-zone"
              name="quietZone"
              onChange={onFieldChange}
              value={form.quietZone}
            />
          </div>
        </div>
      ) : null}

      <label className="flex items-start gap-2 text-sm">
        <input
          checked={form.autoOutreach}
          className="mt-1"
          name="autoOutreach"
          onChange={onFieldChange}
          type="checkbox"
        />
        <span>Send outreach and follow-ups without asking me each time.</span>
      </label>

      <div className="flex justify-end">
        <Button disabled={saving} size="sm" type="submit">
          {saving ? "Saving…" : "Save rules"}
        </Button>
      </div>
    </form>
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
