"use client";

import {
  CheckIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  SquareIcon,
  XIcon,
} from "lucide-react";
import { type ReactNode, useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import useSWR, { useSWRConfig } from "swr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { fetcher } from "@/lib/utils";
import { canManageTeam, type WorkspaceRole } from "@/lib/workspace/rules";

type ConsoleData = {
  approvals: {
    action: string;
    createdAt: string;
    expiresAt: string | null;
    id: string;
    reason: string | null;
    summary: string;
  }[];
  autopilots: {
    budgetCents: number;
    goal: string;
    id: string;
    name: string;
    spentCents: number;
    status?: string;
  }[];
  events: {
    attempts: number;
    deadLetteredAt: string | null;
    error: string | null;
    id: string;
    status: string;
    triggerSlug: string;
    updatedAt: string;
  }[];
  failures: { error: string; id: string; source: string; sourceId: string }[];
  health: {
    activeAutomations: number;
    pendingApprovals: number;
    recentFailures: number;
    stalled: number;
  };
  missions: {
    cycles: number;
    id: string;
    planStallCount: number;
    status: string;
    title: string;
  }[];
  recipes: {
    id: string;
    lastRunAt: string | null;
    nextRunAt: string | null;
    recipeId: string;
    scheduleKind: string | null;
    status: string;
    title: string;
    triggerSlug: string | null;
  }[];
  runs: {
    error: string | null;
    id: string;
    installedRecipeId: string;
    outputSummary: string | null;
    retryCount: number;
    status: string;
  }[];
  timers: {
    error: string | null;
    id: string;
    kind: string;
    label: string;
    status: string;
  }[];
  unknownOutcomes: {
    action: string;
    id: string;
    summary: string;
  }[];
};

const TABS = [
  "approvals",
  "missions",
  "recipes",
  "events",
  "timers",
  "autopilot",
] as const;

type Tab = (typeof TABS)[number];

async function postJson(url: string, body?: unknown) {
  const response = await fetch(url, {
    body: body ? JSON.stringify(body) : undefined,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    method: "POST",
  });
  if (!response.ok) {
    throw new Error("Request failed");
  }
}

export function OperationsConsole({ role }: { role: WorkspaceRole }) {
  const canManage = canManageTeam(role);
  const { mutate } = useSWRConfig();
  const { data } = useSWR<ConsoleData>("/api/operations", fetcher);
  const [tab, setTab] = useState<Tab>("approvals");
  const [query, setQuery] = useState("");

  const refresh = useCallback(() => {
    mutate("/api/operations");
  }, [mutate]);

  const onQueryChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setQuery(event.target.value);
    },
    []
  );

  const onConsoleClick = useCallback(
    async (event: React.MouseEvent<HTMLButtonElement>) => {
      const button = event.currentTarget;
      const { action, id, tab: nextTab } = button.dataset;
      if (nextTab && TABS.includes(nextTab as Tab)) {
        setTab(nextTab as Tab);
        return;
      }
      if (!(canManage && action && id)) {
        return;
      }
      try {
        if (action === "approve" || action === "reject") {
          await postJson(`/api/operations/approvals/${id}`, {
            decision: action === "approve" ? "approved" : "rejected",
          });
          toast.success(action === "approve" ? "Approved." : "Rejected.");
        } else if (
          action === "pause" ||
          action === "resume" ||
          action === "stop"
        ) {
          await postJson(`/api/operations/missions/${id}`, { action });
        } else if (action === "run-recipe") {
          await postJson(`/api/recipes/${id}/run`);
          toast.success("Recipe run started.");
        } else if (action === "toggle-recipe") {
          await fetch(`/api/recipes/${id}`, {
            body: JSON.stringify({
              status: button.dataset.status === "paused" ? "enabled" : "paused",
            }),
            headers: { "Content-Type": "application/json" },
            method: "PATCH",
          });
        } else if (action === "retry-event") {
          await postJson(`/api/operations/events/${id}/retry`);
        } else if (action === "retry-timer" || action === "cancel-timer") {
          await postJson(`/api/operations/timers/${id}`, {
            action: action === "retry-timer" ? "retry" : "cancel",
          });
        }
        refresh();
      } catch {
        toast.error("That action could not be completed.");
      }
    },
    [canManage, refresh]
  );

  const health = data?.health;
  const needle = query.trim().toLowerCase();

  const approvals = useMemo(
    () =>
      (data?.approvals ?? []).filter((row) =>
        `${row.summary} ${row.action}`.toLowerCase().includes(needle)
      ),
    [data?.approvals, needle]
  );

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 md:px-8">
      <header className="flex items-start gap-3 border-border/60 border-b pb-5">
        <SidebarTrigger className="mt-0.5 size-8 shrink-0 rounded-lg border border-border/60 text-muted-foreground hover:bg-accent hover:text-foreground" />
        <div className="min-w-0 flex-1">
          <h1 className="font-semibold text-2xl tracking-tight">Operations</h1>
          <p className="text-muted-foreground text-sm">
            Approvals, missions, recipes, events, timers and autopilot in one
            place.
          </p>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <HealthCard
          label="Active automations"
          value={health?.activeAutomations}
        />
        <HealthCard
          label="Pending approvals"
          value={health?.pendingApprovals}
        />
        <HealthCard label="Recent failures" value={health?.recentFailures} />
        <HealthCard label="Stalled events" value={health?.stalled} />
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2">
          {TABS.map((item) => (
            <Button
              data-tab={item}
              key={item}
              onClick={onConsoleClick}
              size="sm"
              type="button"
              variant={tab === item ? "default" : "outline"}
            >
              {item}
            </Button>
          ))}
        </div>
        <Input
          aria-label="Filter operations"
          className="sm:ml-auto sm:max-w-xs"
          onChange={onQueryChange}
          placeholder="Filter"
          value={query}
        />
      </div>

      {(data?.unknownOutcomes ?? []).length > 0 ? (
        <Panel title="Unknown outcomes">
          {(data?.unknownOutcomes ?? []).map((row) => (
            <Row key={row.id}>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-sm">{row.summary}</p>
                <p className="text-muted-foreground text-xs">
                  {row.action} · Outcome unknown. It may or may not have run.
                  Check the record before acting again.
                </p>
              </div>
            </Row>
          ))}
        </Panel>
      ) : null}

      {tab === "approvals" ? (
        <Panel title="Pending approvals">
          {approvals.length === 0 ? (
            <Empty text="Nothing is waiting for approval." />
          ) : (
            approvals.map((approval) => (
              <Row key={approval.id}>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-sm">{approval.summary}</p>
                  <p className="text-muted-foreground text-xs">
                    {approval.action}
                    {approval.reason ? ` · ${approval.reason}` : ""}
                    {approval.expiresAt
                      ? ` · expires ${new Date(approval.expiresAt).toLocaleString()}`
                      : ""}
                  </p>
                </div>
                {canManage ? (
                  <div className="flex gap-2">
                    <Button
                      data-action="approve"
                      data-id={approval.id}
                      onClick={onConsoleClick}
                      size="sm"
                      type="button"
                    >
                      <CheckIcon className="size-4" />
                      Approve
                    </Button>
                    <Button
                      data-action="reject"
                      data-id={approval.id}
                      onClick={onConsoleClick}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      <XIcon className="size-4" />
                      Reject
                    </Button>
                  </div>
                ) : null}
              </Row>
            ))
          )}
        </Panel>
      ) : null}

      {tab === "missions" ? (
        <Panel title="Missions">
          {(data?.missions ?? [])
            .filter((row) => row.title.toLowerCase().includes(needle))
            .map((mission) => (
              <Row key={mission.id}>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-sm">{mission.title}</p>
                  <p className="text-muted-foreground text-xs">
                    {mission.status} · cycle {mission.cycles}
                    {mission.planStallCount > 0
                      ? ` · stall ${mission.planStallCount}`
                      : ""}
                  </p>
                </div>
                {canManage ? (
                  <div className="flex gap-2">
                    <IconAction
                      action="pause"
                      id={mission.id}
                      label="Pause"
                      onClick={onConsoleClick}
                    >
                      <PauseIcon className="size-4" />
                    </IconAction>
                    <IconAction
                      action="resume"
                      id={mission.id}
                      label="Resume"
                      onClick={onConsoleClick}
                    >
                      <PlayIcon className="size-4" />
                    </IconAction>
                    <IconAction
                      action="stop"
                      id={mission.id}
                      label="Stop"
                      onClick={onConsoleClick}
                    >
                      <SquareIcon className="size-4" />
                    </IconAction>
                  </div>
                ) : null}
              </Row>
            ))}
        </Panel>
      ) : null}

      {tab === "recipes" ? (
        <Panel title="Recipes and runs">
          {(data?.recipes ?? [])
            .filter((row) => row.title.toLowerCase().includes(needle))
            .map((recipe) => (
              <Row key={recipe.id}>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-sm">{recipe.title}</p>
                  <p className="text-muted-foreground text-xs">
                    {recipe.status}
                    {recipe.scheduleKind ? ` · ${recipe.scheduleKind}` : ""}
                    {recipe.triggerSlug ? ` · ${recipe.triggerSlug}` : ""}
                  </p>
                </div>
                {canManage ? (
                  <div className="flex gap-2">
                    <Button
                      data-action="run-recipe"
                      data-id={recipe.id}
                      onClick={onConsoleClick}
                      size="sm"
                      type="button"
                    >
                      Run now
                    </Button>
                    <Button
                      data-action="toggle-recipe"
                      data-id={recipe.id}
                      data-status={recipe.status}
                      onClick={onConsoleClick}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      {recipe.status === "paused" ? "Resume" : "Pause"}
                    </Button>
                  </div>
                ) : null}
              </Row>
            ))}
          {(data?.runs ?? []).slice(0, 12).map((run) => (
            <Row key={run.id}>
              <div className="min-w-0 flex-1">
                <p className="text-sm">{run.status}</p>
                <p className="text-muted-foreground text-xs">
                  {run.outputSummary ?? run.error ?? "No summary yet."}
                </p>
              </div>
            </Row>
          ))}
        </Panel>
      ) : null}

      {tab === "events" ? (
        <Panel title="Event runs">
          {(data?.events ?? [])
            .filter((row) => row.triggerSlug.toLowerCase().includes(needle))
            .map((event) => (
              <Row key={event.id}>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-sm">{event.triggerSlug}</p>
                  <p className="text-muted-foreground text-xs">
                    {event.status} · attempts {event.attempts}
                    {event.error ? ` · ${event.error}` : ""}
                    {event.deadLetteredAt ? " · dead letter" : ""}
                  </p>
                </div>
                {canManage &&
                (event.status === "failed" || event.status === "processing") ? (
                  <Button
                    data-action="retry-event"
                    data-id={event.id}
                    onClick={onConsoleClick}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <RotateCcwIcon className="size-4" />
                    Retry
                  </Button>
                ) : null}
              </Row>
            ))}
        </Panel>
      ) : null}

      {tab === "timers" ? (
        <Panel title="Timers and reminders">
          {(data?.timers ?? [])
            .filter((row) => row.label.toLowerCase().includes(needle))
            .map((timer) => (
              <Row key={timer.id}>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-sm">{timer.label}</p>
                  <p className="text-muted-foreground text-xs">
                    {timer.kind} · {timer.status}
                    {timer.error ? ` · ${timer.error}` : ""}
                  </p>
                </div>
                {canManage ? (
                  <div className="flex gap-2">
                    {timer.status === "failed" ? (
                      <Button
                        data-action="retry-timer"
                        data-id={timer.id}
                        onClick={onConsoleClick}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        Retry
                      </Button>
                    ) : null}
                    {timer.status !== "cancelled" && timer.status !== "done" ? (
                      <Button
                        data-action="cancel-timer"
                        data-id={timer.id}
                        onClick={onConsoleClick}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        Cancel
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </Row>
            ))}
        </Panel>
      ) : null}

      {tab === "autopilot" ? (
        <Panel title="Autopilot">
          {(data?.autopilots ?? []).map((item) => (
            <Row key={item.id}>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-sm">{item.name}</p>
                <p className="text-muted-foreground text-xs">
                  {item.goal} · spent {item.spentCents} / {item.budgetCents}{" "}
                  cents
                </p>
              </div>
            </Row>
          ))}
        </Panel>
      ) : null}

      {(data?.failures ?? []).length > 0 ? (
        <Panel title="Dead letters">
          {data?.failures.map((failure) => (
            <Row key={failure.id}>
              <div>
                <p className="font-medium text-sm">
                  {failure.source} · {failure.sourceId}
                </p>
                <p className="text-muted-foreground text-xs">{failure.error}</p>
              </div>
            </Row>
          ))}
        </Panel>
      ) : null}
    </div>
  );
}

function HealthCard({
  label,
  value,
}: {
  label: string;
  value: number | undefined;
}) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="font-semibold text-2xl tracking-tight">{value ?? "—"}</p>
    </div>
  );
}

function Panel({ children, title }: { children: ReactNode; title: string }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-card p-5">
      <h2 className="font-semibold text-base tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function Row({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border/50 p-3 sm:flex-row sm:items-center">
      {children}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="text-muted-foreground text-sm">{text}</p>;
}

function IconAction({
  action,
  children,
  id,
  label,
  onClick,
}: {
  action: string;
  children: ReactNode;
  id: string;
  label: string;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => Promise<void>;
}) {
  return (
    <Button
      aria-label={label}
      data-action={action}
      data-id={id}
      onClick={onClick}
      size="sm"
      type="button"
      variant="outline"
    >
      {children}
    </Button>
  );
}
