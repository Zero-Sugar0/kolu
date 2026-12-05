"use client";

import { CheckIcon, PlusIcon, XIcon } from "lucide-react";
import Link from "next/link";
import type { ChangeEvent, FormEvent } from "react";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import useSWR, { useSWRConfig } from "swr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { STATUS_LABELS } from "@/lib/missions/format";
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
  missionId: string;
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
  }
}

export function MissionsPage() {
  const { mutate } = useSWRConfig();
  const { data: missionData } = useSWR<{ missions: MissionRow[] }>(
    "/api/missions",
    fetcher,
    { refreshInterval: 10_000 }
  );
  const { data: approvalData } = useSWR<{ approvals: ApprovalRow[] }>(
    "/api/missions/approvals",
    fetcher,
    { refreshInterval: 10_000 }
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
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 md:px-8">
      <header className="flex items-start gap-3 border-b border-border/60 pb-4">
        <SidebarTrigger className="mt-0.5 size-8 shrink-0 rounded-lg border border-border/60 text-muted-foreground hover:bg-accent hover:text-foreground" />
        <div className="min-w-0 flex-1">
          <h1 className="font-semibold text-xl">Missions</h1>
          <p className="text-muted-foreground text-sm">
            Goals Kolu works on over days. Anything that sends or commits waits
            for your approval.
          </p>
        </div>
        <Button onClick={toggleForm} size="sm" variant="outline">
          <PlusIcon className="size-4" />
          New mission
        </Button>
      </header>

      {showForm ? <NewMissionForm onCreated={onCreated} /> : null}

      <section className="flex flex-col gap-2">
        <h2 className="font-medium text-sm">
          Waiting for you ({approvals.length})
        </h2>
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

      <section className="flex flex-col gap-2">
        <h2 className="font-medium text-sm">All missions</h2>
        {missions.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No missions yet. Start one here, or ask Kolu in chat to keep working
            on a goal.
          </p>
        ) : (
          missions.map((mission) => (
            <Link
              className="flex flex-col gap-1 rounded-xl border border-border/60 p-3 transition-colors hover:bg-accent/40 sm:flex-row sm:items-center sm:justify-between"
              href={`/missions/${mission.id}`}
              key={mission.id}
            >
              <span className="min-w-0 truncate font-medium text-sm">
                {mission.title}
              </span>
              <span className="text-muted-foreground text-xs">
                {STATUS_LABELS[mission.status] ?? mission.status} ·{" "}
                {mission.cycles} cycle
                {mission.cycles === 1 ? "" : "s"} · updated{" "}
                {new Date(mission.updatedAt).toLocaleString()}
              </span>
            </Link>
          ))
        )}
      </section>
    </div>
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

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border/60 p-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm">{approval.summary}</p>
        <Link
          className="text-muted-foreground text-xs underline-offset-2 hover:underline"
          href={`/missions/${approval.missionId}`}
        >
          Open mission
        </Link>
      </div>
      <div className="flex gap-2">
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
  const [autoOutreach, setAutoOutreach] = useState(false);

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
            autoApprove: autoOutreach ? ["send_outreach", "send_followup"] : [],
            cycleEveryMinutes: Number(form.get("cycleEveryMinutes")) || 1440,
            maxCycles: Number(form.get("maxCycles")) || 30,
            maxSendsPerDay: Number(form.get("maxSendsPerDay")) || 20,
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
      className="flex flex-col gap-3 rounded-xl border border-border/60 p-4"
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
          placeholder="What should Kolu achieve, who it is for, and what counts as done."
          required
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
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
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="mission-sends">Max sends per day</Label>
          <Input
            defaultValue={20}
            id="mission-sends"
            max={500}
            min={0}
            name="maxSendsPerDay"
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
          Let Kolu send outreach and follow-ups without asking me each time. Off
          means every message waits for approval.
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
