"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { MessageResponse } from "@/components/ai-elements/message";
import { AutopilotCards } from "@/components/autopilot/autopilot-cards";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AutopilotLeads } from "@/components/workbook/autopilot-leads";
import {
  AUTOPILOT_KINDS,
  type AutopilotKind,
  isWatchKind,
  KIND_LABELS,
} from "@/lib/autopilot/kinds";
import { AUTOPILOT_SOURCES, DEFAULT_SOURCES } from "@/lib/autopilot/sources";
import type { AutopilotStatus } from "@/lib/autopilot/status";

// The goals page in the workbook: set a goal with its budget, run an autopilot now, pause, resume or
// stop it, see what it has spent, work its leads, and read a watch's latest report.

const CHANNELS = ["email", "linkedin"] as const;
// Only email sends today. LinkedIn is shown so the owner knows it is coming, but cannot be chosen yet.
const USABLE_CHANNELS = new Set<string>(["email"]);

function dollars(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function AutopilotGoals({
  autopilots,
}: {
  autopilots: AutopilotStatus[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runNote, setRunNote] = useState<Record<string, string>>({});
  const [kind, setKind] = useState<AutopilotKind>("leads");
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [target, setTarget] = useState("15");
  const [budget, setBudget] = useState("5");
  const [deadline, setDeadline] = useState("");
  const [channels, setChannels] = useState<string[]>(["email"]);
  const [sources, setSources] = useState<string[]>([...DEFAULT_SOURCES]);
  const [titles, setTitles] = useState("");

  const onFieldChange = useCallback(
    (
      event: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >
    ) => {
      const { field } = event.currentTarget.dataset;
      const { value } = event.target;
      if (field === "kind") {
        setKind(value as AutopilotKind);
      }
      if (field === "name") {
        setName(value);
      }
      if (field === "goal") {
        setGoal(value);
      }
      if (field === "target") {
        setTarget(value);
      }
      if (field === "budget") {
        setBudget(value);
      }
      if (field === "deadline") {
        setDeadline(value);
      }
      if (field === "titles") {
        setTitles(value);
      }
    },
    []
  );

  const onSourceChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const { source } = event.currentTarget.dataset;
      if (!source) {
        return;
      }
      setSources((current) =>
        current.includes(source)
          ? current.filter((item) => item !== source)
          : [...current, source]
      );
    },
    []
  );

  const onChannelChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const { channel } = event.currentTarget.dataset;
      if (!channel) {
        return;
      }
      setChannels((current) =>
        current.includes(channel)
          ? current.filter((item) => item !== channel)
          : [...current, channel]
      );
    },
    []
  );

  const create = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setBusy(true);
      setError(null);
      const response = await fetch("/api/autopilot", {
        body: JSON.stringify({
          budgetDollars: Number(budget),
          channels,
          deadline: deadline || null,
          goal,
          kind,
          name,
          profile: {
            sources,
            titles: titles
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean),
          },
          target: Number(target),
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      setBusy(false);
      if (!response.ok) {
        setError(
          (
            (await response.json().catch(() => null)) as {
              error?: string;
            } | null
          )?.error ?? "The goal could not be saved."
        );
        return;
      }
      setName("");
      setGoal("");
      setTitles("");
      router.refresh();
    },
    [
      budget,
      channels,
      deadline,
      goal,
      kind,
      name,
      router,
      sources,
      target,
      titles,
    ]
  );

  const setStatus = useCallback(
    async (id: string, status: "active" | "paused" | "stopped") => {
      setBusy(true);
      await fetch(`/api/autopilot/${id}`, {
        body: JSON.stringify({ status }),
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });
      setBusy(false);
      router.refresh();
    },
    [router]
  );

  const onStatusClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const { id, status } = event.currentTarget.dataset;
      if (
        id &&
        (status === "active" || status === "paused" || status === "stopped")
      ) {
        setStatus(id, status);
      }
    },
    [setStatus]
  );

  const runNow = useCallback(
    async (event: React.MouseEvent<HTMLButtonElement>) => {
      const { id } = event.currentTarget.dataset;
      if (!id) {
        return;
      }
      setBusy(true);
      const response = await fetch(`/api/autopilot/${id}/run`, {
        method: "POST",
      });
      const result = (await response.json().catch(() => null)) as {
        ran?: boolean;
        report?: string;
        why?: string;
        error?: string;
      } | null;
      setBusy(false);
      const note = result?.ran
        ? "Ran. See the latest update below."
        : (result?.why ?? result?.error ?? "Did not run.");
      setRunNote((current) => ({ ...current, [id]: note }));
      router.refresh();
    },
    [router]
  );

  return (
    <div className="flex w-full min-w-0 flex-col gap-5">
      <form
        className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-3 sm:p-4"
        onSubmit={create}
      >
        <h3 className="font-medium text-sm">Set a goal</h3>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Kind</span>
            <select
              className="h-9 min-w-0 rounded-md border bg-background px-2 text-sm"
              data-field="kind"
              onChange={onFieldChange}
              value={kind}
            >
              {AUTOPILOT_KINDS.map((item) => (
                <option key={item} value={item}>
                  {KIND_LABELS[item]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex min-w-0 flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Name</span>
            <Input
              aria-label="Name"
              data-field="name"
              onChange={onFieldChange}
              placeholder="Q1 enterprise leads"
              required
              value={name}
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-1 text-xs">
          <span className="text-muted-foreground">Goal</span>
          <textarea
            className="min-h-20 min-w-0 rounded-md border bg-background px-2 py-1.5 text-sm"
            data-field="goal"
            onChange={onFieldChange}
            placeholder="Find 15 qualified leads by the end of the month, reach out, and follow up."
            required
            value={goal}
          />
        </div>
        <div className="grid min-w-0 gap-3 sm:grid-cols-4">
          <div className="flex min-w-0 flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Target</span>
            <Input
              aria-label="Target"
              data-field="target"
              max={500}
              min={1}
              onChange={onFieldChange}
              type="number"
              value={target}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Budget (dollars)</span>
            <Input
              aria-label="Budget in dollars"
              data-field="budget"
              min={1}
              onChange={onFieldChange}
              step="0.5"
              type="number"
              value={budget}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Deadline</span>
            <Input
              aria-label="Deadline"
              data-field="deadline"
              onChange={onFieldChange}
              type="date"
              value={deadline}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1 text-xs">
            <span className="text-muted-foreground">
              Job titles (comma separated)
            </span>
            <Input
              aria-label="Job titles"
              data-field="titles"
              onChange={onFieldChange}
              placeholder="Head of Growth, CMO"
              value={titles}
            />
          </div>
        </div>
        <fieldset className="flex flex-col gap-2 text-xs">
          <legend className="mb-1 text-muted-foreground">
            What the goal may use to find and check information
          </legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {AUTOPILOT_SOURCES.map((source) => (
              <label
                className="flex items-center gap-1.5"
                key={source.id}
                title={source.description}
              >
                <input
                  checked={sources.includes(source.id)}
                  data-source={source.id}
                  onChange={onSourceChange}
                  type="checkbox"
                />
                {source.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-wrap gap-3 text-xs">
          <legend className="mb-1 text-muted-foreground">
            Channels the business allows
          </legend>
          {CHANNELS.map((channel) => (
            <label className="flex items-center gap-1.5" key={channel}>
              <input
                checked={channels.includes(channel)}
                data-channel={channel}
                disabled={!USABLE_CHANNELS.has(channel)}
                onChange={onChannelChange}
                type="checkbox"
              />
              {channel === "email" ? "Email" : "LinkedIn (coming soon)"}
            </label>
          ))}
        </fieldset>
        {error ? (
          <p className="text-rose-700 text-xs dark:text-rose-400">{error}</p>
        ) : null}
        <Button className="self-start" disabled={busy} type="submit">
          {busy ? "Saving…" : "Start this goal"}
        </Button>
      </form>

      {autopilots.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No goals yet. Set one above, or ask the agent to take a goal end to
          end.
        </p>
      ) : null}

      {autopilots.map((item) => (
        <div className="flex w-full min-w-0 flex-col gap-3" key={item.id}>
          <AutopilotCards autopilots={[item]} detailed />
          <p className="text-muted-foreground text-xs tabular-nums">
            Spent {dollars(item.spentCents)} of {dollars(item.budgetCents)}
            {item.budgetCents === 0
              ? " · no budget set, so it will not run"
              : ""}
          </p>
          {isWatchKind(item.kind) && item.lastReport ? (
            <div className="min-w-0 rounded-xl border bg-card p-3 text-sm">
              <p className="mb-2 text-muted-foreground text-[11px] uppercase tracking-wide">
                Latest report
              </p>
              <MessageResponse>{item.lastReport}</MessageResponse>
            </div>
          ) : null}
          {isWatchKind(item.kind) ? null : (
            <div className="flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-3">
              <p className="text-muted-foreground text-[11px] uppercase tracking-wide">
                Leads
              </p>
              <AutopilotLeads autopilotId={item.id} />
            </div>
          )}
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Button
              data-id={item.id}
              disabled={busy || item.status !== "active"}
              onClick={runNow}
              size="sm"
              type="button"
            >
              Run now
            </Button>
            {item.status === "active" ? (
              <Button
                data-id={item.id}
                data-status="paused"
                disabled={busy}
                onClick={onStatusClick}
                size="sm"
                type="button"
                variant="outline"
              >
                Pause
              </Button>
            ) : (
              <Button
                data-id={item.id}
                data-status="active"
                disabled={busy}
                onClick={onStatusClick}
                size="sm"
                type="button"
                variant="outline"
              >
                Resume
              </Button>
            )}
            {item.status !== "stopped" && item.status !== "completed" ? (
              <Button
                data-id={item.id}
                data-status="stopped"
                disabled={busy}
                onClick={onStatusClick}
                size="sm"
                type="button"
                variant="ghost"
              >
                Stop
              </Button>
            ) : null}
            {runNote[item.id] ? (
              <span className="text-muted-foreground text-xs">
                {runNote[item.id]}
              </span>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}
