"use client";

import {
  ArrowLeftIcon,
  CheckIcon,
  PauseIcon,
  PlayIcon,
  RadarIcon,
  SquareIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import type { ChangeEvent, FormEvent } from "react";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import useSWR, { useSWRConfig } from "swr";
import { MessageResponse } from "@/components/ai-elements/message";
import { AccentPill } from "@/components/app/accent-pill";
import { AppPageShell } from "@/components/app/app-page-shell";
import { InlineListSkeleton } from "@/components/app/app-page-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  APPROVAL_LABELS,
  APPROVAL_NEEDS_ATTENTION,
  EVENT_LABELS,
  EVENT_PILL_TONE,
  isActiveStatus,
  STATUS_LABELS,
  STATUS_PILL_TONE,
} from "@/lib/missions/format";
import { cn, fetcher } from "@/lib/utils";

type Rules = {
  autoApprove: string[];
  cycleEveryMinutes: number;
  maxCycles: number;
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

type MissionEventRow = {
  createdAt: string;
  id: string;
  kind: string;
  summary: string;
};

type Approval = {
  action: string;
  id: string;
  reason?: string | null;
  status: string;
  summary: string;
};

type DetailResponse = {
  approvals: Approval[];
  events: MissionEventRow[];
  mission: Mission;
  nextBefore: string | null;
};

// The first page comes with the detail. Older pages are added on request, and
// any event already shown is not repeated.
function mergeEvents(first: MissionEventRow[], more: MissionEventRow[]) {
  const seen = new Set(first.map((event) => event.id));
  return [...first, ...more.filter((event) => !seen.has(event.id))];
}

function describeInterval(minutes: number) {
  if (minutes % 1440 === 0) {
    const days = minutes / 1440;
    return `${days} day${days === 1 ? "" : "s"}`;
  }
  if (minutes % 60 === 0) {
    return `${minutes / 60} h`;
  }
  return `${minutes} min`;
}

// The page checks for updates every 30 seconds, but only for 10 minutes after
// it opens or after Refresh is pressed. Finished missions never poll. Returning
// to the tab always refreshes once.
const POLL_MS = 30_000;
const WATCH_MS = 10 * 60 * 1000;

export function MissionDetail({ id }: { id: string }) {
  const { mutate } = useSWRConfig();
  const key = `/api/missions/${id}`;
  const watchUntil = useRef(Date.now() + WATCH_MS);
  const { data, error } = useSWR<DetailResponse>(key, fetcher, {
    refreshInterval: (latest) =>
      latest &&
      isActiveStatus(latest.mission.status) &&
      Date.now() < watchUntil.current
        ? POLL_MS
        : 0,
  });
  const onRefresh = useCallback(() => {
    watchUntil.current = Date.now() + WATCH_MS;
    mutate(key);
  }, [key, mutate]);

  const [older, setOlder] = useState<MissionEventRow[]>([]);
  const [olderCursor, setOlderCursor] = useState<string | null | undefined>(
    undefined
  );
  const [loadingOlder, setLoadingOlder] = useState(false);
  const cursor =
    olderCursor === undefined ? (data?.nextBefore ?? null) : olderCursor;
  const loadOlder = useCallback(async () => {
    if (!cursor) {
      return;
    }
    setLoadingOlder(true);
    const response = await fetch(
      `/api/missions/${id}/events?before=${encodeURIComponent(cursor)}`
    );
    setLoadingOlder(false);
    if (!response.ok) {
      toast.error("Older events could not be loaded.");
      return;
    }
    const page = (await response.json()) as {
      events: MissionEventRow[];
      nextBefore: string | null;
    };
    setOlder((current) => mergeEvents(current, page.events));
    setOlderCursor(page.nextBefore);
  }, [cursor, id]);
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
      <div className="mx-auto max-w-3xl px-4 py-10">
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
      <AppPageShell>
        <InlineListSkeleton rows={5} />
      </AppPageShell>
    );
  }

  const { mission, approvals } = data;
  const events = mergeEvents(data.events, older);
  const ended = !isActiveStatus(mission.status);
  const pending = approvals.filter((approval) => approval.status === "pending");
  const needsAttention = approvals.filter((approval) =>
    APPROVAL_NEEDS_ATTENTION.includes(approval.status)
  );

  return (
    <AppPageShell>
      <header className="flex flex-col gap-4 border-border/60 border-b pb-5">
        <div className="flex items-start gap-3">
          <SidebarTrigger className="mt-0.5 size-8 shrink-0 rounded-lg border border-border/60 text-muted-foreground hover:bg-accent hover:text-foreground" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                className="inline-flex items-center gap-1 text-muted-foreground text-xs hover:text-foreground"
                href="/missions"
              >
                <ArrowLeftIcon className="size-3" /> All missions
              </Link>
              <Button onClick={onRefresh} size="sm" variant="ghost">
                <RadarIcon className="size-4" /> Check now
              </Button>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className="break-words font-semibold text-2xl tracking-[-0.025em]">
                {mission.title}
              </h1>
              <StatusPill status={mission.status} />
            </div>
          </div>
        </div>

        {ended ? null : (
          <div className="flex flex-wrap gap-2 sm:justify-end">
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

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          label="Cycles"
          value={`${mission.cycles} of ${mission.rules.maxCycles}`}
        />
        <Stat
          label="Check-in"
          value={`every ${describeInterval(mission.rules.cycleEveryMinutes)}`}
        />
        <Stat
          highlight={pending.length > 0}
          label="Waiting for you"
          value={String(pending.length)}
        />
        <Stat label="Model" value={mission.modelId} />
      </dl>

      {mission.lastError ? (
        <p className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-4 text-rose-800 text-sm dark:text-rose-300">
          {mission.lastError}
        </p>
      ) : null}

      <Card title="Goal">
        <MessageResponse className="yed-markdown text-sm leading-relaxed">
          {mission.goal}
        </MessageResponse>
      </Card>

      {pending.length > 0 ? (
        <Card title="Waiting for your approval" tone="amber">
          <div className="flex flex-col gap-3">
            {pending.map((approval) => (
              <ApprovalRow approval={approval} key={approval.id} />
            ))}
          </div>
        </Card>
      ) : null}

      {needsAttention.length > 0 ? (
        <Card title="Needs your attention" tone="red">
          <ul className="flex flex-col gap-3">
            {needsAttention.map((approval) => (
              <li className="flex flex-col gap-1" key={approval.id}>
                <p className="break-words font-medium text-sm">
                  {approval.summary}
                </p>
                <p className="text-muted-foreground text-xs">
                  {APPROVAL_LABELS[approval.status] ?? approval.status}
                  {approval.status === "unknown"
                    ? ". It may or may not have been sent. Check before you act again."
                    : ". It was not sent."}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {ended ? null : <RulesEditor id={id} rules={mission.rules} />}

      <Card title="Timeline">
        {events.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Nothing has happened yet.
          </p>
        ) : (
          <ol className="flex flex-col">
            {events.map((event, index) => (
              <li className="relative flex gap-4 pb-6 last:pb-0" key={event.id}>
                <div className="flex flex-col items-center">
                  <span className="mt-1.5 size-2.5 rounded-full bg-foreground/40" />
                  {index < events.length - 1 ? (
                    <span className="mt-1 w-px flex-1 bg-border" />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <EventKindPill kind={event.kind} />
                    <span className="text-muted-foreground">
                      {new Date(event.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <MessageResponse className="yed-markdown mt-2 text-sm leading-relaxed">
                    {event.summary}
                  </MessageResponse>
                </div>
              </li>
            ))}
          </ol>
        )}
        {cursor ? (
          <div className="pt-4">
            <Button
              disabled={loadingOlder}
              onClick={loadOlder}
              size="sm"
              variant="outline"
            >
              {loadingOlder ? "Loading…" : "Load older events"}
            </Button>
          </div>
        ) : null}
      </Card>
    </AppPageShell>
  );
}

function EventKindPill({ kind }: { kind: string }) {
  const tone = EVENT_PILL_TONE[kind];
  const label = EVENT_LABELS[kind] ?? kind;
  if (!tone) {
    return (
      <span className="rounded-full border border-border bg-muted px-2 py-0.5 font-medium text-muted-foreground">
        {label}
      </span>
    );
  }
  return <AccentPill tone={tone}>{label}</AccentPill>;
}

function StatusPill({ status }: { status: string }) {
  const tone = STATUS_PILL_TONE[status];
  const label = STATUS_LABELS[status] ?? status;
  if (!tone) {
    return (
      <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 font-medium text-muted-foreground text-xs">
        {label}
      </span>
    );
  }
  return <AccentPill tone={tone}>{label}</AccentPill>;
}

function Stat({
  highlight,
  label,
  value,
}: {
  highlight?: boolean;
  label: string;
  value: string;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1 rounded-xl border border-border/60 bg-card p-3",
        highlight && "border-amber-500/50 bg-amber-500/5"
      )}
    >
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="truncate font-medium text-sm">{value}</dd>
    </div>
  );
}

function Card({
  children,
  title,
  tone,
}: {
  children: React.ReactNode;
  title: string;
  tone?: "amber" | "red";
}) {
  return (
    <section
      className={cn(
        "flex flex-col gap-4 rounded-2xl border border-border/60 bg-card p-5",
        tone === "amber" && "border-amber-500/50",
        tone === "red" && "border-red-500/50"
      )}
    >
      <h2 className="font-semibold text-base tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function RulesEditor({ id, rules }: { id: string; rules: Rules }) {
  const { mutate } = useSWRConfig();
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const [form, setForm] = useState({
    autoOutreach: rules.autoApprove.includes("send_outreach"),
    cycleEveryMinutes: String(rules.cycleEveryMinutes),
    maxCycles: String(rules.maxCycles),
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
            ? ["send_outreach", "send_followup", "book_meeting", "commit_terms"]
            : ["send_followup", "book_meeting"],
          cycleEveryMinutes: Number(form.cycleEveryMinutes),
          maxCycles: Number(form.maxCycles),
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
      className="flex flex-col gap-4 rounded-2xl border border-border/60 bg-card p-5"
      onSubmit={save}
    >
      <h2 className="font-semibold text-base tracking-tight">Rules</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field htmlFor="rule-cycle" label="Minutes between check-ins">
          <Input
            id="rule-cycle"
            max={43_200}
            min={1}
            name="cycleEveryMinutes"
            onChange={onFieldChange}
            type="number"
            value={form.cycleEveryMinutes}
          />
        </Field>
        <Field htmlFor="rule-max-cycles" label="Max cycles">
          <Input
            id="rule-max-cycles"
            max={200}
            min={1}
            name="maxCycles"
            onChange={onFieldChange}
            type="number"
            value={form.maxCycles}
          />
        </Field>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          checked={form.quietOn}
          name="quietOn"
          onChange={onFieldChange}
          type="checkbox"
        />
        Quiet hours: hold check-ins and sends between
      </label>
      {form.quietOn ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Field htmlFor="rule-quiet-start" label="Start hour (0–23)">
            <Input
              id="rule-quiet-start"
              max={23}
              min={0}
              name="quietStart"
              onChange={onFieldChange}
              type="number"
              value={form.quietStart}
            />
          </Field>
          <Field htmlFor="rule-quiet-end" label="End hour (0–23)">
            <Input
              id="rule-quiet-end"
              max={23}
              min={0}
              name="quietEnd"
              onChange={onFieldChange}
              type="number"
              value={form.quietEnd}
            />
          </Field>
          <Field htmlFor="rule-quiet-zone" label="Time zone">
            <Input
              id="rule-quiet-zone"
              name="quietZone"
              onChange={onFieldChange}
              value={form.quietZone}
            />
          </Field>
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
        <span>
          When decisions are off: act without asking me for outreach,
          follow-ups, bookings and other writes. Payments and deletions always
          wait. When decisions are on, the approval mode in chat is the source
          of truth.
        </span>
      </label>

      <div className="flex justify-end">
        <Button disabled={saving} size="sm" type="submit">
          {saving ? "Saving…" : "Save rules"}
        </Button>
      </div>
    </form>
  );
}

function Field({
  children,
  htmlFor,
  label,
}: {
  children: React.ReactNode;
  htmlFor: string;
  label: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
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
      if (response.ok) {
        toast.success(
          decision === "approved"
            ? "Approved. Yed will send it now."
            : "Rejected."
        );
      } else {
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
    <div className="flex flex-col gap-3 rounded-xl border border-border/60 p-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="break-words font-medium text-sm">{approval.summary}</p>
        {approval.reason ? (
          <p className="whitespace-pre-wrap text-muted-foreground text-xs">
            {approval.reason}
          </p>
        ) : null}
        <p className="text-muted-foreground text-xs">
          {approval.action.replaceAll("_", " ")}
        </p>
      </div>
      <div className="flex gap-2">
        <Button onClick={onApprove} size="sm">
          <CheckIcon className="size-4" /> Approve
        </Button>
        <Button onClick={onReject} size="sm" variant="outline">
          <XIcon className="size-4" /> Reject
        </Button>
      </div>
    </div>
  );
}
