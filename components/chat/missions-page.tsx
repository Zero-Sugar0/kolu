"use client";

import { CheckIcon, PlusIcon, XIcon } from "lucide-react";
import Link from "next/link";
import type { ChangeEvent, FormEvent } from "react";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import useSWR, { useSWRConfig } from "swr";
import { MessageResponse } from "@/components/ai-elements/message";
import { AccentPill } from "@/components/app/accent-pill";
import { AppPageShell } from "@/components/app/app-page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { STATUS_LABELS, STATUS_PILL_TONE } from "@/lib/missions/format";
import { fetcher } from "@/lib/utils";

type MissionRow = {
  cycles: number;
  id: string;
  status: string;
  title: string;
  updatedAt: string;
};

type ApprovalRow = {
  action: string;
  createdAt: string;
  id: string;
  missionId: string | null;
  reason?: string | null;
  summary: string;
};

async function decideApprovalRequest(
  approvalId: string,
  decision: "approved" | "rejected"
) {
  const response = await fetch(`/api/missions/approvals/${approvalId}`, {
    body: JSON.stringify({ decision }),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
  if (!response.ok) {
    toast.error("That approval was already decided.");
    return;
  }
  toast.success(
    decision === "approved" ? "Approved. Yed will send it now." : "Rejected."
  );
}

export function MissionsPage() {
  const { mutate } = useSWRConfig();
  // No polling here. Lists refresh when the tab is shown again, and after any
  // action on the page.
  const { data: missionData } = useSWR<{ missions: MissionRow[] }>(
    "/api/missions",
    fetcher
  );
  const { data: approvalData } = useSWR<{ approvals: ApprovalRow[] }>(
    "/api/missions/approvals",
    fetcher
  );
  const [showForm, setShowForm] = useState(false);

  const toggleForm = useCallback(() => setShowForm((open) => !open), []);
  const onCreated = useCallback(() => {
    setShowForm(false);
    mutate("/api/missions");
  }, [mutate]);
  const onDecided = useCallback(() => {
    mutate((key) => typeof key === "string" && key.startsWith("/api/missions"));
  }, [mutate]);

  const approvals = approvalData?.approvals ?? [];
  const missions = missionData?.missions ?? [];

  return (
    <AppPageShell>
      <header className="flex items-start gap-3 border-border border-b pb-5">
        <SidebarTrigger className="mt-0.5 size-8 shrink-0 rounded-lg border border-border text-muted-foreground hover:bg-accent hover:text-foreground" />
        <div className="min-w-0 flex-1">
          <h1 className="font-semibold text-2xl tracking-[-0.025em]">
            Missions
          </h1>
          <p className="text-muted-foreground text-sm">
            Goals Yed works on over days. Anything that sends or commits outside
            the rules waits for your approval.
          </p>
        </div>
        <Button onClick={toggleForm} size="sm" variant="outline">
          <PlusIcon className="size-4" />
          New mission
        </Button>
      </header>

      {showForm ? <NewMissionForm onCreated={onCreated} /> : null}

      <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-base tracking-tight">
            Waiting for you
          </h2>
          <AccentPill tone="amber">{approvals.length}</AccentPill>
        </div>
        {approvals.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Nothing needs your approval.
          </p>
        ) : (
          approvals.map((approval) => (
            <ApprovalItem
              approval={approval}
              key={approval.id}
              onDecided={onDecided}
            />
          ))
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold text-base tracking-tight">All missions</h2>
        {missions.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No missions yet. Start one here, or ask Yed in chat to keep working
            on a goal that takes time.
          </p>
        ) : (
          missions.map((mission) => (
            <Link
              className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/20 sm:flex-row sm:items-center sm:justify-between"
              href={`/missions/${mission.id}`}
              key={mission.id}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate font-medium text-sm">
                  {mission.title}
                </span>
                <MissionStatusPill status={mission.status} />
              </div>
              <span className="text-muted-foreground text-xs">
                {mission.cycles} cycle{mission.cycles === 1 ? "" : "s"} ·
                updated {new Date(mission.updatedAt).toLocaleString()}
              </span>
            </Link>
          ))
        )}
      </section>
    </AppPageShell>
  );
}

function ApprovalItem({
  approval,
  onDecided,
}: {
  approval: ApprovalRow;
  onDecided: () => void;
}) {
  const approve = useCallback(async () => {
    await decideApprovalRequest(approval.id, "approved");
    onDecided();
  }, [approval.id, onDecided]);
  const reject = useCallback(async () => {
    await decideApprovalRequest(approval.id, "rejected");
    onDecided();
  }, [approval.id, onDecided]);

  // Each block sits in normal flow: the summary, then the link, then the
  // buttons on their own row. Nothing overlaps on a phone.
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border p-4">
      <div className="flex min-w-0 flex-col gap-2">
        <MessageResponse className="yed-markdown text-sm">
          {approval.summary}
        </MessageResponse>
        {approval.reason ? (
          <p className="text-muted-foreground text-xs">{approval.reason}</p>
        ) : null}
        {approval.missionId ? (
          <Link
            className="text-muted-foreground text-xs underline-offset-2 hover:underline"
            href={`/missions/${approval.missionId}`}
          >
            Open mission
          </Link>
        ) : (
          <Link
            className="text-muted-foreground text-xs underline-offset-2 hover:underline"
            href="/workbook?tab=knowledge"
          >
            Open Answers
          </Link>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={approve} size="sm">
          <CheckIcon className="size-4" />
          Approve
        </Button>
        <Button onClick={reject} size="sm" variant="outline">
          <XIcon className="size-4" />
          Reject
        </Button>
      </div>
    </div>
  );
}

function selectedChatModel(): string | undefined {
  // The chat stores the model the owner picked in a cookie. A mission uses it,
  // so it runs on the same model as the chat it was started from.
  const match = document.cookie.match(/(?:^|; )chat-model=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : undefined;
}

function NewMissionForm({ onCreated }: { onCreated: () => void }) {
  const [submitting, setSubmitting] = useState(false);
  const [autoOutreach, setAutoOutreach] = useState(true);

  const toggleAutoOutreach = useCallback(
    (event: ChangeEvent<HTMLInputElement>) =>
      setAutoOutreach(event.target.checked),
    []
  );

  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      setSubmitting(true);
      const response = await fetch("/api/missions", {
        body: JSON.stringify({
          goal: String(form.get("goal") ?? ""),
          modelId: selectedChatModel(),
          rules: {
            autoApprove: autoOutreach
              ? [
                  "send_outreach",
                  "send_followup",
                  "book_meeting",
                  "commit_terms",
                ]
              : [],
            cycleEveryMinutes: Number(form.get("cycleEveryMinutes")) || 1440,
            maxCycles: Number(form.get("maxCycles")) || 30,
          },
          title: String(form.get("title") ?? ""),
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      setSubmitting(false);
      if (!response.ok) {
        toast.error("The mission could not be started.");
        return;
      }
      toast.success("Mission started.");
      onCreated();
    },
    [autoOutreach, onCreated]
  );

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border border-border p-4"
      onSubmit={submit}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="mission-title">Title</Label>
        <Input
          id="mission-title"
          maxLength={200}
          name="title"
          placeholder="Find and contact 20 seed investors"
          required
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="mission-goal">Goal</Label>
        <textarea
          className="min-h-24 rounded-md border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          id="mission-goal"
          maxLength={4000}
          name="goal"
          placeholder="What should Yed achieve, who it is for, and what counts as done."
          required
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="mission-cycle">Minutes between cycles</Label>
          <Input
            defaultValue={1440}
            id="mission-cycle"
            max={43_200}
            min={1}
            name="cycleEveryMinutes"
            type="number"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="mission-max-cycles">Max cycles</Label>
          <Input
            defaultValue={30}
            id="mission-max-cycles"
            max={200}
            min={1}
            name="maxCycles"
            type="number"
          />
        </div>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input
          checked={autoOutreach}
          className="mt-1"
          onChange={toggleAutoOutreach}
          type="checkbox"
        />
        <span>
          When decisions are off, let Yed act without asking each time. Payments
          and deletions always wait. When decisions are on, the chat approval
          mode decides.
        </span>
      </label>
      <div className="flex justify-end gap-2">
        <Button disabled={submitting} type="submit">
          {submitting ? "Starting…" : "Start mission"}
        </Button>
      </div>
    </form>
  );
}

function MissionStatusPill({ status }: { status: string }) {
  const tone = STATUS_PILL_TONE[status];
  const label = STATUS_LABELS[status] ?? status;
  if (!tone) {
    return (
      <span className="shrink-0 rounded-full border border-border bg-muted px-2 py-0.5 font-medium text-muted-foreground text-xs">
        {label}
      </span>
    );
  }
  return (
    <AccentPill className="shrink-0" tone={tone}>
      {label}
    </AccentPill>
  );
}
