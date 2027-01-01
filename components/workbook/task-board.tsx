// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in these short lists; each row re-renders cheaply.
"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type TaskView = {
  assignee: string | null;
  description: string | null;
  dueAt: string | null;
  id: string;
  planId: string | null;
  planObjective: string | null;
  priority: "low" | "medium" | "high" | "urgent";
  status: "open" | "in_progress" | "done" | "cancelled";
  title: string;
  updatedAt: string;
};

const TASK_COLUMNS: { id: TaskView["status"]; label: string }[] = [
  { id: "open", label: "To do" },
  { id: "in_progress", label: "In progress" },
  { id: "done", label: "Done" },
  { id: "cancelled", label: "Cancelled" },
];

const COLUMN_TONE: Record<TaskView["status"], string> = {
  cancelled:
    "bg-slate-500/10 text-slate-800 ring-1 ring-slate-500/20 dark:text-slate-300",
  done: "bg-emerald-500/10 text-emerald-800 ring-1 ring-emerald-500/20 dark:text-emerald-300",
  in_progress:
    "bg-violet-500/10 text-violet-800 ring-1 ring-violet-500/20 dark:text-violet-300",
  open: "bg-sky-500/10 text-sky-800 ring-1 ring-sky-500/20 dark:text-sky-300",
};

const PRIORITY_STYLE: Record<TaskView["priority"], string> = {
  high: "border-primary/40 text-primary",
  low: "text-muted-foreground",
  medium: "text-foreground",
  urgent: "border-destructive/50 text-destructive",
};

function formatDate(value: string) {
  return new Date(value).toLocaleString(undefined, {
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    month: "short",
  });
}

function toLocalInput(value: string | null) {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function TasksBoard({
  plans,
  query = "",
  tasks,
}: {
  plans: { id: string; objective: string; status?: string }[];
  query?: string;
  tasks: TaskView[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignee, setAssignee] = useState("");
  const [planId, setPlanId] = useState("");
  const [priority, setPriority] = useState<TaskView["priority"]>("medium");
  const [dueAt, setDueAt] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const create = useCallback(async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/workbook/tasks", {
        body: JSON.stringify({
          assignee: assignee.trim() || undefined,
          description: description.trim() || undefined,
          dueAt: dueAt ? new Date(dueAt).toISOString() : undefined,
          planId: planId || undefined,
          priority,
          title: title.trim(),
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        toast.error(body?.error ?? "The task could not be saved.");
        return;
      }
      setTitle("");
      setDescription("");
      setAssignee("");
      setPlanId("");
      setDueAt("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }, [assignee, description, dueAt, planId, priority, router, title]);

  const patch = useCallback(
    async (id: string, body: Record<string, unknown>) => {
      const response = await fetch(`/api/workbook/tasks/${id}`, {
        body: JSON.stringify(body),
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });
      const result = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        toast.error(result?.error ?? "The task could not be updated.");
        return false;
      }
      router.refresh();
      return true;
    },
    [router]
  );

  const archive = useCallback(
    async (id: string) => {
      const response = await fetch(`/api/workbook/tasks/${id}`, {
        method: "DELETE",
      });
      const result = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        toast.error(result?.error ?? "The task could not be archived.");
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
        <h3 className="font-medium text-sm">Add a task</h3>
        <Input
          aria-label="Task title"
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Title"
          required
          value={title}
        />
        <Textarea
          aria-label="Task description"
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Description"
          rows={2}
          value={description}
        />
        <div className="grid min-w-0 gap-2 sm:grid-cols-2">
          <Input
            aria-label="Assignee"
            onChange={(event) => setAssignee(event.target.value)}
            placeholder="Assignee"
            value={assignee}
          />
          <Input
            aria-label="Due date"
            onChange={(event) => setDueAt(event.target.value)}
            type="datetime-local"
            value={dueAt}
          />
          <select
            aria-label="Priority"
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            onChange={(event) =>
              setPriority(event.target.value as TaskView["priority"])
            }
            value={priority}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
          <select
            aria-label="Linked plan"
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            onChange={(event) => setPlanId(event.target.value)}
            value={planId}
          >
            <option value="">No linked plan</option>
            {plans
              .filter((plan) => plan.status !== "archived")
              .map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.objective}
                </option>
              ))}
          </select>
        </div>
        <Button disabled={busy || !title.trim()} size="sm" type="submit">
          Save task
        </Button>
      </form>

      {tasks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">
          {query
            ? "No tasks match that search."
            : "No tasks yet. Add one here, or ask Yed to add one as it works."}
        </div>
      ) : (
        <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {TASK_COLUMNS.map((column) => {
            const items = tasks.filter((item) => item.status === column.id);
            return (
              <div
                className="flex min-h-32 min-w-0 flex-col gap-2 rounded-xl bg-muted/40 p-2.5"
                key={column.id}
              >
                <div className="flex items-center justify-between px-1">
                  <h3
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide",
                      COLUMN_TONE[column.id]
                    )}
                  >
                    {column.label}
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    {items.length}
                  </span>
                </div>
                {items.map((item) => (
                  <TaskCard
                    editing={editingId === item.id}
                    item={item}
                    key={item.id}
                    onArchive={() => archive(item.id)}
                    onEdit={() =>
                      setEditingId((current) =>
                        current === item.id ? null : item.id
                      )
                    }
                    onPatch={patch}
                    plans={plans}
                  />
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function TaskCard({
  editing,
  item,
  onArchive,
  onEdit,
  onPatch,
  plans,
}: {
  editing: boolean;
  item: TaskView;
  onArchive: () => Promise<void>;
  onEdit: () => void;
  onPatch: (id: string, body: Record<string, unknown>) => Promise<boolean>;
  plans: { id: string; objective: string; status?: string }[];
}) {
  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(item.description ?? "");
  const [assignee, setAssignee] = useState(item.assignee ?? "");
  const [planId, setPlanId] = useState(item.planId ?? "");
  const [priority, setPriority] = useState(item.priority);
  const [dueAt, setDueAt] = useState(toLocalInput(item.dueAt));
  const [status, setStatus] = useState(item.status);

  return (
    <div className="min-w-0 rounded-xl border border-border/70 bg-card p-2.5 shadow-[var(--shadow-card)] transition-[background-color,border-color] duration-150 hover:border-foreground/15">
      {editing ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            onPatch(item.id, {
              assignee: assignee.trim() || null,
              description: description.trim() || null,
              dueAt: dueAt ? new Date(dueAt).toISOString() : null,
              planId: planId || null,
              priority,
              status,
              title: title.trim(),
            }).then((ok) => {
              if (ok) {
                onEdit();
              }
            });
          }}
        >
          <Input
            aria-label="Edit task title"
            onChange={(event) => setTitle(event.target.value)}
            value={title}
          />
          <Textarea
            aria-label="Edit task description"
            onChange={(event) => setDescription(event.target.value)}
            rows={2}
            value={description}
          />
          <Input
            aria-label="Edit assignee"
            onChange={(event) => setAssignee(event.target.value)}
            value={assignee}
          />
          <Input
            aria-label="Edit due date"
            onChange={(event) => setDueAt(event.target.value)}
            type="datetime-local"
            value={dueAt}
          />
          <select
            aria-label="Edit priority"
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            onChange={(event) =>
              setPriority(event.target.value as TaskView["priority"])
            }
            value={priority}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
          <select
            aria-label="Edit status"
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            onChange={(event) =>
              setStatus(event.target.value as TaskView["status"])
            }
            value={status}
          >
            <option value="open">To do</option>
            <option value="in_progress">In progress</option>
            <option value="done">Done</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select
            aria-label="Edit linked plan"
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            onChange={(event) => setPlanId(event.target.value)}
            value={planId}
          >
            <option value="">No linked plan</option>
            {plans
              .filter((plan) => plan.status !== "archived")
              .map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.objective}
                </option>
              ))}
          </select>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" type="submit">
              Save
            </Button>
            <Button onClick={onEdit} size="sm" type="button" variant="outline">
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <>
          <p className="break-words font-medium text-sm">{item.title}</p>
          {item.description ? (
            <p className="mt-1 break-words text-muted-foreground text-xs">
              {item.description}
            </p>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge
              className={cn("capitalize", PRIORITY_STYLE[item.priority])}
              variant="outline"
            >
              {item.priority}
            </Badge>
            {item.assignee ? <span>{item.assignee}</span> : null}
            {item.planObjective ? <span>{item.planObjective}</span> : null}
            {item.dueAt ? <span>Due {formatDate(item.dueAt)}</span> : null}
            <span>Updated {formatDate(item.updatedAt)}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {item.status === "done" || item.status === "cancelled" ? null : (
              <Button
                onClick={() => onPatch(item.id, { status: "done" })}
                size="sm"
                type="button"
                variant="outline"
              >
                Complete
              </Button>
            )}
            <Button onClick={onEdit} size="sm" type="button" variant="ghost">
              Edit
            </Button>
            {item.status === "cancelled" ? null : (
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
        </>
      )}
    </div>
  );
}
