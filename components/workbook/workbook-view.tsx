// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in these short lists; each row re-renders cheaply.
"use client";

import {
  ActivityIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  ListChecksIcon,
  NotebookIcon,
  RocketIcon,
  TargetIcon,
  Trash2Icon,
  WorkflowIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MessageResponse } from "@/components/ai-elements/message";
import { SidebarToggle } from "@/components/chat/sidebar-toggle";
import { toast } from "@/components/chat/toast";
import { Button } from "@/components/ui/button";
import { ListPager } from "@/components/ui/list-pager";
import { Textarea } from "@/components/ui/textarea";
import { AutopilotGoals } from "@/components/workbook/autopilot-goals";
import {
  type CalendarEventView,
  CalendarPanel,
  type ReminderView,
} from "@/components/workbook/calendar-panel";
import { FollowupsTab } from "@/components/workbook/followups-tab";
import {
  KnowledgePanel,
  type KnowledgeProposal,
  type KnowledgeRow,
} from "@/components/workbook/knowledge-panel";
import {
  type MemoryFileSummaryView,
  MemoryFilesPanel,
} from "@/components/workbook/memory-files-panel";
import { PlansList, type PlanView } from "@/components/workbook/plans-list";
import { TasksBoard, type TaskView } from "@/components/workbook/task-board";
import type { AutopilotStatus } from "@/lib/autopilot/status";
import type { FollowupsTabData } from "@/lib/followups/query";
import { pageOf } from "@/lib/pagination";
import { cn } from "@/lib/utils";

export type WorkbookTab =
  | "tasks"
  | "plans"
  | "calendar"
  | "memory"
  | "knowledge"
  | "activity"
  | "followups"
  | "autopilot";

type MemoryView = {
  autoSaved?: boolean;
  content: string;
  id: string;
  kind: "company" | "preference" | "project" | "fact";
  key: string;
  source?: string | null;
  updatedAt: string;
};

type ActivityView = {
  chatId: string | null;
  createdAt: string;
  error: string | null;
  id: string;
  result: string | null;
  status: string;
  triggerSlug: string;
};

const TABS: { id: WorkbookTab; label: string; icon: typeof ListChecksIcon }[] =
  [
    { icon: ListChecksIcon, id: "tasks", label: "Tasks" },
    { icon: TargetIcon, id: "plans", label: "Plans" },
    { icon: CalendarDaysIcon, id: "calendar", label: "Calendar" },
    { icon: NotebookIcon, id: "memory", label: "Memory" },
    { icon: BookOpenIcon, id: "knowledge", label: "Answers" },
    { icon: ActivityIcon, id: "activity", label: "Activity" },
    { icon: WorkflowIcon, id: "followups", label: "Follow-ups" },
    { icon: RocketIcon, id: "autopilot", label: "Autopilot" },
  ];

const ACTIVITY_PAGE_SIZE = 7;

function formatDate(value: string) {
  return new Date(value).toLocaleString(undefined, {
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    month: "short",
  });
}

// Activity results and memory can hold JSON. Show it as a formatted code block
// instead of one long unreadable line.
function toMarkdownText(value: string) {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith("{") || trimmed.startsWith("[")) &&
    trimmed.length > 1
  ) {
    try {
      return `\`\`\`json\n${JSON.stringify(JSON.parse(trimmed), null, 2)}\n\`\`\``;
    } catch {
      return value;
    }
  }
  return value;
}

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
        "workbook-md min-w-0 break-words text-sm leading-relaxed text-foreground [&_p]:my-0 [&_p+p]:mt-2 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:my-0.5 [&_li::marker]:text-muted-foreground [&_h1]:mt-3 [&_h1]:text-base [&_h1]:font-semibold [&_h2]:mt-3 [&_h2]:text-sm [&_h2]:font-semibold [&_h3]:mt-2 [&_h3]:text-sm [&_h3]:font-semibold [&_h4]:mt-2 [&_h4]:text-sm [&_h4]:font-medium [&_strong]:font-semibold [&_a]:break-words [&_a]:text-primary [&_a]:underline [&_a]:decoration-primary/40 [&_a]:underline-offset-4 [&_a:hover]:decoration-primary [&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_hr]:my-3 [&_hr]:border-border/70 [&_pre]:my-2 [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:border [&_pre]:border-border/70 [&_pre]:bg-muted/50 [&_pre]:p-2.5 [&_pre]:text-xs [&_code]:break-words [&_code]:rounded [&_code]:bg-muted/60 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.85em] [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:my-2 [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_table]:border-collapse [&_th]:border [&_th]:border-border/70 [&_th]:bg-muted/50 [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_th]:font-medium [&_td]:border [&_td]:border-border/70 [&_td]:px-2 [&_td]:py-1",
        className
      )}
    >
      <MessageResponse>{toMarkdownText(children)}</MessageResponse>
    </div>
  );
}

function Heading({ title, text }: { title: string; text: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-[15px] font-semibold tracking-[-0.02em]">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">
      {text}
    </div>
  );
}

const MEMORY_PAGE_SIZE = 8;
const MEMORY_KINDS = ["company", "project", "preference", "fact"] as const;

function MemoryList({
  memory,
  query = "",
}: {
  memory: MemoryView[];
  query?: string;
}) {
  const [page, setPage] = useState(1);
  // Grouped by kind first, then paged, so a page holds whole runs of one kind.
  const ordered = MEMORY_KINDS.flatMap((kind) =>
    memory.filter((item) => item.kind === kind)
  );
  if (ordered.length === 0) {
    return (
      <Empty
        text={
          query
            ? "No memory matches that search."
            : "Nothing saved yet. Facts, preferences and company details Yed remembers show here."
        }
      />
    );
  }
  const { current, items, pageCount } = pageOf(ordered, page, MEMORY_PAGE_SIZE);
  return (
    <div className="flex flex-col gap-4">
      {MEMORY_KINDS.map((kind) => {
        const pageItems = items.filter((item) => item.kind === kind);
        if (pageItems.length === 0) {
          return null;
        }
        return (
          <div key={kind}>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground capitalize">
              {kind}
            </h3>
            <div className="grid min-w-0 gap-3 lg:grid-cols-2">
              {pageItems.map((item) => (
                <MemoryCard item={item} key={item.id} />
              ))}
            </div>
          </div>
        );
      })}
      <ListPager
        label="Memory"
        onPage={setPage}
        page={current}
        pageCount={pageCount}
      />
    </div>
  );
}

// A memory with a small trash button. The first tap asks for a second tap, so a
// memory is not removed by accident.
function MemoryCard({ item }: { item: MemoryView }) {
  const router = useRouter();

  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [content, setContent] = useState(item.content);
  const [kind, setKind] = useState(item.kind);
  const [saving, setSaving] = useState(false);

  const save = useCallback(async () => {
    setSaving(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/workbook/memory/${item.id}`,
        {
          body: JSON.stringify({ content: content.trim(), kind }),
          headers: { "Content-Type": "application/json" },
          method: "PATCH",
        }
      );
      if (!response.ok) {
        throw new Error(`status ${response.status}`);
      }
      setEditing(false);
      router.refresh();
    } catch {
      toast({
        description: "That memory could not be saved.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }, [content, item.id, kind, router]);

  useEffect(() => {
    if (!confirming) {
      return;
    }
    const timer = setTimeout(() => setConfirming(false), 3000);
    return () => clearTimeout(timer);
  }, [confirming]);

  const remove = useCallback(async () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setDeleting(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/workbook/memory/${item.id}`,
        { method: "DELETE" }
      );
      if (!response.ok) {
        throw new Error(`status ${response.status}`);
      }
      router.refresh();
    } catch {
      toast({
        description: "That memory could not be deleted.",
        type: "error",
      });
      setDeleting(false);
      setConfirming(false);
    }
  }, [confirming, item.id, router]);

  return (
    <div className="flex min-w-0 items-start gap-2 rounded-xl border border-border/70 bg-card p-3 sm:p-4">
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-medium">{item.key}</p>
        {editing ? (
          <div className="mt-2 flex flex-col gap-2">
            <Textarea
              aria-label={`Edit ${item.key}`}
              onChange={(event) => setContent(event.target.value)}
              rows={3}
              value={content}
            />
            <select
              aria-label={`Kind for ${item.key}`}
              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
              onChange={(event) =>
                setKind(event.target.value as MemoryView["kind"])
              }
              value={kind}
            >
              {MEMORY_KINDS.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={saving || !content.trim()}
                onClick={() => {
                  save().catch(() => undefined);
                }}
                size="sm"
                type="button"
              >
                Save
              </Button>
              <Button
                onClick={() => {
                  setContent(item.content);
                  setKind(item.kind);
                  setEditing(false);
                }}
                size="sm"
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Markdown className="mt-1 text-muted-foreground">
            {item.content}
          </Markdown>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          Updated {formatDate(item.updatedAt)}
          {item.autoSaved
            ? ` · Saved automatically${item.source ? ` from ${item.source}` : ""}`
            : ""}
        </p>
      </div>
      {editing ? null : (
        <Button
          aria-label={`Edit ${item.key}`}
          onClick={() => setEditing(true)}
          size="sm"
          type="button"
          variant="ghost"
        >
          Edit
        </Button>
      )}
      <button
        aria-label={
          confirming ? `Confirm delete ${item.key}` : `Delete ${item.key}`
        }
        className={cn(
          "flex h-8 shrink-0 items-center gap-1 rounded-full px-2 text-xs transition-colors disabled:opacity-50",
          confirming
            ? "bg-destructive/10 text-destructive hover:bg-destructive/15"
            : "text-muted-foreground hover:bg-muted hover:text-destructive"
        )}
        disabled={deleting}
        onClick={remove}
        title={confirming ? "Tap again to delete" : "Delete memory"}
        type="button"
      >
        <Trash2Icon className="size-3.5" />
        {confirming ? <span>Delete?</span> : null}
      </button>
    </div>
  );
}

function WorkbookSearch({
  activeTab,
  query,
}: {
  activeTab: WorkbookTab;
  query: string;
}) {
  return (
    <form action="/workbook" className="flex min-w-0 gap-2" method="get">
      <input name="tab" type="hidden" value={activeTab} />
      <input
        aria-label="Search this tab"
        className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm"
        defaultValue={query}
        name="q"
        placeholder="Search"
        type="search"
      />
      <Button size="sm" type="submit">
        Search
      </Button>
    </form>
  );
}

function ActivityList({
  activity,
  query = "",
}: {
  activity: ActivityView[];
  query?: string;
}) {
  const router = useRouter();
  const [page, setPage] = useState(0);
  const pageCount = Math.ceil(activity.length / ACTIVITY_PAGE_SIZE);
  const goToPreviousPage = useCallback(
    () => setPage((p) => Math.max(Math.min(p, pageCount - 1) - 1, 0)),
    [pageCount]
  );
  const goToNextPage = useCallback(
    () => setPage((p) => Math.min(p, pageCount - 1) + 1),
    [pageCount]
  );
  if (activity.length === 0) {
    return (
      <Empty
        text={
          query
            ? "No activity matches that search."
            : "No activity yet. Events from connected apps and their results show here."
        }
      />
    );
  }
  const currentPage = Math.min(page, pageCount - 1);
  const visible = activity.slice(
    currentPage * ACTIVITY_PAGE_SIZE,
    (currentPage + 1) * ACTIVITY_PAGE_SIZE
  );
  return (
    <>
      <div className="flex flex-col gap-2">
        {visible.map((event) => (
          <div
            className="flex min-w-0 flex-col gap-2 rounded-lg border border-border/70 bg-card p-2.5 sm:flex-row sm:items-start sm:justify-between sm:p-3"
            key={event.id}
          >
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-medium">
                {event.triggerSlug}
              </p>
              <p className="break-words text-xs text-muted-foreground">
                {formatDate(event.createdAt)} · {event.status}
                {event.error ? ` · ${event.error.slice(0, 120)}` : ""}
              </p>
              {event.result ? (
                <Markdown className="mt-2">{event.result}</Markdown>
              ) : null}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
              {event.chatId ? (
                <Link
                  className="text-sm text-primary underline-offset-4 hover:underline"
                  href={`/chat/${event.chatId}`}
                >
                  Open chat
                </Link>
              ) : null}
              {event.status === "failed" ? (
                <Button
                  onClick={async () => {
                    const response = await fetch(
                      `/api/workbook/activity/${event.id}/retry`,
                      { method: "POST" }
                    );
                    if (!response.ok) {
                      toast({
                        description: "That event could not be retried.",
                        type: "error",
                      });
                      return;
                    }
                    router.refresh();
                  }}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  Retry
                </Button>
              ) : null}
            </div>
          </div>
        ))}
      </div>
      {pageCount > 1 ? (
        <nav
          aria-label="Activity pages"
          className="mt-4 flex items-center justify-between gap-3"
        >
          <Button
            disabled={currentPage === 0}
            onClick={goToPreviousPage}
            size="sm"
            variant="outline"
          >
            Previous
          </Button>
          <p className="text-xs text-muted-foreground">
            Page {currentPage + 1} of {pageCount}
          </p>
          <Button
            disabled={currentPage === pageCount - 1}
            onClick={goToNextPage}
            size="sm"
            variant="outline"
          >
            Next
          </Button>
        </nav>
      ) : null}
    </>
  );
}

export function WorkbookView({
  activeTab,
  activity,
  events = [],
  followups,
  autopilots,
  knowledge = [],
  memory,
  memoryFiles = [],
  plans,
  proposals = [],
  page = 1,
  pageCount = 1,
  query = "",
  reminders = [],
  tasks,
}: {
  activeTab: WorkbookTab;
  activity: ActivityView[];
  events?: CalendarEventView[];
  followups?: FollowupsTabData;
  autopilots?: AutopilotStatus[];
  knowledge?: KnowledgeRow[];
  memory: MemoryView[];
  memoryFiles?: MemoryFileSummaryView[];
  page?: number;
  pageCount?: number;
  plans: PlanView[];
  proposals?: KnowledgeProposal[];
  query?: string;
  reminders?: ReminderView[];
  tasks: TaskView[];
}) {
  const router = useRouter();

  // While the plans tab is open, reload its data every few seconds, so an agent working on a mission
  // shows each step as it is completed, not only after a manual refresh.
  useEffect(() => {
    if (activeTab !== "plans") {
      return;
    }
    const timer = window.setInterval(() => router.refresh(), 8000);
    return () => window.clearInterval(timer);
  }, [activeTab, router]);
  return (
    <div className="mx-auto flex w-full min-w-0 max-w-5xl flex-col gap-5 px-4 py-5 sm:px-6 sm:py-6">
      <header className="flex items-start gap-3">
        <SidebarToggle className="mt-0.5 shrink-0" />
        <div className="min-w-0">
          <h1 className="font-semibold text-2xl tracking-[-0.025em]">
            Workbook
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            What Yed is tracking, planning and remembering for you.
          </p>
        </div>
      </header>
      <nav
        aria-label="Workbook sections"
        className="flex max-w-full flex-wrap gap-1.5 sm:gap-2"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.id === activeTab;
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm transition-colors sm:px-3",
                active
                  ? "border-primary/40 bg-primary/10 text-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              )}
              href={`/workbook?tab=${tab.id}`}
              key={tab.id}
            >
              <Icon className="size-4" />
              {tab.label}
            </Link>
          );
        })}
      </nav>
      {activeTab === "followups" || activeTab === "autopilot" ? null : (
        <WorkbookSearch activeTab={activeTab} query={query} />
      )}
      <section>
        {activeTab === "followups" && followups ? (
          <FollowupsTab data={followups} />
        ) : null}
        {activeTab === "tasks" ? (
          <>
            <Heading
              text="Open, in progress and finished work."
              title="Tasks"
            />
            <TasksBoard
              plans={plans.map((plan) => ({
                id: plan.id,
                objective: plan.objective,
                status: plan.status,
              }))}
              query={query}
              tasks={tasks}
            />
          </>
        ) : null}
        {activeTab === "plans" ? (
          <>
            <Heading
              text="Goals Yed is working through, step by step."
              title="Plans"
            />
            <PlansList plans={plans} query={query} />
          </>
        ) : null}
        {activeTab === "calendar" ? (
          <>
            <Heading
              text="Planned events and reminders. Yed adds to this calendar when it plans something, and you can add your own."
              title="Calendar"
            />
            <CalendarPanel events={events} reminders={reminders} />
          </>
        ) : null}
        {activeTab === "memory" ? (
          <>
            <Heading
              text="What Yed has saved about you and your business."
              title="Memory"
            />
            <MemoryFilesPanel files={memoryFiles} />
            <h2 className="font-medium text-lg">Facts</h2>
            <MemoryList memory={memory} query={query} />
          </>
        ) : null}
        {activeTab === "autopilot" ? (
          <>
            <Heading
              text="The goals the agent works toward on its own: what it has found, contacted, and what is waiting."
              title="Autopilot"
            />
            <AutopilotGoals autopilots={autopilots ?? []} />
          </>
        ) : null}
        {activeTab === "knowledge" ? (
          <>
            <Heading
              text="The answers Yed gives about your business. Yed can propose changes, and they wait here for your approval."
              title="Answers"
            />
            <KnowledgePanel
              entries={knowledge}
              proposals={proposals}
              query={query}
            />
          </>
        ) : null}
        {activeTab === "activity" ? (
          <>
            <Heading
              text="Events Yed handled on its own, and where it reported them."
              title="Activity"
            />
            <ActivityList activity={activity} query={query} />
          </>
        ) : null}
        {pageCount > 1 ? (
          <nav
            aria-label="Workbook pages"
            className="mt-4 flex items-center justify-between gap-3"
          >
            {page > 1 ? (
              <Link
                className="text-sm text-primary underline-offset-4 hover:underline"
                href={`/workbook?tab=${activeTab}&page=${page - 1}${query ? `&q=${encodeURIComponent(query)}` : ""}`}
              >
                Previous
              </Link>
            ) : (
              <span />
            )}
            <p className="text-xs text-muted-foreground">
              Page {page} of {pageCount}
            </p>
            {page < pageCount ? (
              <Link
                className="text-sm text-primary underline-offset-4 hover:underline"
                href={`/workbook?tab=${activeTab}&page=${page + 1}${query ? `&q=${encodeURIComponent(query)}` : ""}`}
              >
                Next
              </Link>
            ) : (
              <span />
            )}
          </nav>
        ) : null}
      </section>
    </div>
  );
}
