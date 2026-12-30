// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in these short lists; each row re-renders cheaply.
"use client";

import {
  CheckCircle2Icon,
  CircleDashedIcon,
  CircleIcon,
  CircleSlashIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type PlanView = {
  id: string;
  objective: string;
  status: "active" | "completed" | "archived";
  steps: { id: string; status: string; title: string }[];
};

function StepIcon({ status }: { status: string }) {
  if (status === "done") {
    return (
      <CheckCircle2Icon aria-label="Done" className="size-4 text-primary" />
    );
  }
  if (status === "in_progress") {
    return (
      <CircleDashedIcon
        aria-label="In progress"
        className="size-4 text-primary"
      />
    );
  }
  if (status === "skipped") {
    return (
      <CircleSlashIcon
        aria-label="Skipped"
        className="size-4 text-muted-foreground"
      />
    );
  }
  return (
    <CircleIcon aria-label="Pending" className="size-4 text-muted-foreground" />
  );
}

export function PlansList({
  plans,
  query = "",
}: {
  plans: PlanView[];
  query?: string;
}) {
  const router = useRouter();
  const [objective, setObjective] = useState("");
  const [steps, setSteps] = useState("");
  const [busy, setBusy] = useState(false);

  const create = useCallback(async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/workbook/plans", {
        body: JSON.stringify({
          objective: objective.trim(),
          steps: steps
            .split("\n")
            .map((step) => step.trim())
            .filter(Boolean),
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        toast.error(body?.error ?? "The plan could not be saved.");
        return;
      }
      setObjective("");
      setSteps("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }, [objective, router, steps]);

  const patchPlan = useCallback(
    async (id: string, body: Record<string, unknown>) => {
      const response = await fetch(`/api/workbook/plans/${id}`, {
        body: JSON.stringify(body),
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });
      const result = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        toast.error(result?.error ?? "The plan could not be updated.");
        return;
      }
      router.refresh();
    },
    [router]
  );

  const archive = useCallback(
    async (id: string) => {
      const response = await fetch(`/api/workbook/plans/${id}`, {
        method: "DELETE",
      });
      const result = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        toast.error(result?.error ?? "The plan could not be archived.");
        return;
      }
      router.refresh();
    },
    [router]
  );

  const patchStep = useCallback(
    async (id: string, status: string) => {
      const response = await fetch(`/api/workbook/plans/steps/${id}`, {
        body: JSON.stringify({ status }),
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });
      if (!response.ok) {
        toast.error("The step could not be updated.");
        return;
      }
      router.refresh();
    },
    [router]
  );

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <form
        className="grid min-w-0 gap-2 rounded-xl border border-border/70 bg-card p-3 sm:p-4"
        onSubmit={(event) => {
          event.preventDefault();
          create().catch(() => undefined);
        }}
      >
        <h3 className="font-medium text-sm">Add a plan</h3>
        <Input
          aria-label="Plan objective"
          onChange={(event) => setObjective(event.target.value)}
          placeholder="Objective"
          required
          value={objective}
        />
        <Textarea
          aria-label="Plan steps"
          onChange={(event) => setSteps(event.target.value)}
          placeholder="One step per line"
          required
          rows={3}
          value={steps}
        />
        <Button
          disabled={busy || !objective.trim() || !steps.trim()}
          size="sm"
          type="submit"
        >
          Save plan
        </Button>
      </form>

      {plans.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">
          {query
            ? "No plans match that search."
            : "No plans yet. Add one here, or ask Yed to plan a multi-step goal."}
        </div>
      ) : (
        <div className="grid min-w-0 gap-3 lg:grid-cols-2">
          {plans.map((item) => (
            <PlanCard
              item={item}
              key={item.id}
              onArchive={() => archive(item.id)}
              onPatch={patchPlan}
              onStep={patchStep}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PlanCard({
  item,
  onArchive,
  onPatch,
  onStep,
}: {
  item: PlanView;
  onArchive: () => Promise<void>;
  onPatch: (id: string, body: Record<string, unknown>) => Promise<void>;
  onStep: (id: string, status: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [objective, setObjective] = useState(item.objective);
  const done = item.steps.filter(
    (step) => step.status === "done" || step.status === "skipped"
  ).length;
  const percent = item.steps.length
    ? Math.round((done / item.steps.length) * 100)
    : 0;

  return (
    <div className="min-w-0 rounded-xl border border-border/70 bg-card p-3 shadow-[var(--shadow-card)] sm:p-4">
      <div className="flex items-start justify-between gap-3">
        {editing ? (
          <form
            className="flex min-w-0 flex-1 flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              onPatch(item.id, { objective: objective.trim() }).then(() =>
                setEditing(false)
              );
            }}
          >
            <Input
              aria-label="Edit plan objective"
              onChange={(event) => setObjective(event.target.value)}
              value={objective}
            />
            <div className="flex gap-2">
              <Button size="sm" type="submit">
                Save
              </Button>
              <Button
                onClick={() => setEditing(false)}
                size="sm"
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <p className="min-w-0 break-words font-medium">{item.objective}</p>
        )}
        <Badge className="shrink-0 capitalize" variant="secondary">
          {item.status}
        </Badge>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {done} of {item.steps.length} steps finished
      </p>
      <ol className="mt-3 flex flex-col gap-2">
        {item.steps.map((step) => (
          <li className="flex min-w-0 items-center gap-2 text-sm" key={step.id}>
            <StepIcon status={step.status} />
            <span
              className={cn(
                "min-w-0 flex-1",
                step.status === "done" && "text-muted-foreground line-through"
              )}
            >
              {step.title}
            </span>
            {item.status === "archived" ? null : (
              <select
                aria-label={`Status for ${step.title}`}
                className="h-8 rounded-md border border-input bg-background px-1 text-xs"
                onChange={(event) => onStep(step.id, event.target.value)}
                value={step.status}
              >
                <option value="pending">Pending</option>
                <option value="in_progress">In progress</option>
                <option value="done">Done</option>
                <option value="skipped">Skipped</option>
              </select>
            )}
          </li>
        ))}
      </ol>
      <div className="mt-3 flex flex-wrap gap-2">
        {item.status === "completed" || item.status === "archived" ? null : (
          <Button
            onClick={() => onPatch(item.id, { status: "completed" })}
            size="sm"
            type="button"
            variant="outline"
          >
            Complete
          </Button>
        )}
        <Button
          onClick={() => setEditing((open) => !open)}
          size="sm"
          type="button"
          variant="ghost"
        >
          Edit
        </Button>
        {item.status === "archived" ? null : (
          <Button
            onClick={() => {
              onArchive().catch(() => undefined);
            }}
            size="sm"
            type="button"
            variant="ghost"
          >
            Archive
          </Button>
        )}
      </div>
    </div>
  );
}
