import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import {
  type WorkbookTab,
  WorkbookView,
} from "@/components/workbook/workbook-view";
import { loadAutopilotStatuses } from "@/lib/autopilot/store";
import { requirePlanPage } from "@/lib/billing/plan-denial";
import {
  ensureDefaultMemoryFiles,
  listMemoryFiles,
} from "@/lib/business/memory-files";
import { loadFollowupsTab } from "@/lib/followups/query";
import { listKnowledge } from "@/lib/knowledge/store";
import { listPendingApprovals } from "@/lib/missions/store";
import { getWorkbookData } from "@/lib/workbook/queries";

// Every tab, checked against the WorkbookTab type: a tab missing here is a compile error, so a tab
// link can never fall back to Tasks again.
const TAB_IDS = {
  activity: true,
  autopilot: true,
  calendar: true,
  followups: true,
  knowledge: true,
  memory: true,
  plans: true,
  tasks: true,
} as const satisfies Record<WorkbookTab, true>;
const TABS = Object.keys(TAB_IDS) as WorkbookTab[];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ item?: string; page?: string; tab?: string }>;
}) {
  const { item: itemKey, page: pageParam, tab } = await searchParams;
  const session = await auth();
  await requirePlanPage(session);
  if (!session?.user?.id || session.user.type === "guest") {
    redirect("/login");
  }

  const data = await getWorkbookData(session.user.id);
  await ensureDefaultMemoryFiles(session.user.id);
  const memoryFiles = await listMemoryFiles(session.user.id);
  const knowledge = await listKnowledge(session.user.id);
  const proposals = (await listPendingApprovals(session.user.id))
    .filter((approval) => approval.action === "knowledge_update")
    .map((approval) => ({
      id: approval.id,
      payload: approval.payload as Record<string, unknown> | null,
      summary: approval.summary,
    }));
  const activeTab = TABS.find((entry) => entry === tab) ?? "tasks";
  const followups =
    activeTab === "followups"
      ? await loadFollowupsTab({
          page: Number.parseInt(pageParam ?? "1", 10) || 1,
          selectedKey: itemKey ?? null,
          userId: session.user.id,
        })
      : undefined;

  const autopilots =
    activeTab === "autopilot"
      ? await loadAutopilotStatuses(session.user.id)
      : undefined;

  return (
    <WorkbookView
      activeTab={activeTab}
      activity={data.activity.map((event) => ({
        ...event,
        createdAt: event.createdAt.toISOString(),
      }))}
      autopilots={autopilots}
      events={data.events.map((event) => ({
        id: event.id,
        // A reminder further out than one timer is held by an internal step.
        // That step is not listed, so a future reminder with no listed timer is queued.
        notes: event.notes,
        remindAt: event.remindAt?.toISOString() ?? null,
        reminderQueued: Boolean(
          event.remindAt &&
            event.timerId &&
            event.remindAt.getTime() > Date.now() &&
            !data.timers.some((timer) => timer.id === event.timerId)
        ),
        source: event.source,
        startsAt: event.startsAt.toISOString(),
        title: event.title,
      }))}
      followups={followups}
      knowledge={knowledge.map((entry) => ({
        content: entry.content,
        id: entry.id,
        source: entry.source,
        tags: entry.tags,
        title: entry.title,
        updatedAt: entry.updatedAt.toISOString(),
      }))}
      memory={data.memory.map((item) => ({
        autoSaved: item.autoSaved,
        content: item.content,
        id: item.id,
        key: item.key,
        kind: item.kind,
        source: item.source,
        updatedAt: item.updatedAt.toISOString(),
      }))}
      memoryFiles={memoryFiles.map((file) => ({
        description: file.description,
        name: file.name,
        updatedAt: file.updatedAt.toISOString(),
      }))}
      plans={data.plans.map((item) => ({
        id: item.id,
        objective: item.objective,
        status: item.status,
        steps: data.steps
          .filter((step) => step.planId === item.id)
          .map((step) => ({
            id: step.id,
            status: step.status,
            title: step.title,
          })),
      }))}
      proposals={proposals}
      reminders={data.timers.map((timer) => ({
        cron: timer.cron,
        error: timer.error,
        fireAt: timer.fireAt?.toISOString() ?? null,
        firedAt: timer.firedAt?.toISOString() ?? null,
        id: timer.id,
        kind: timer.kind,
        label: timer.label,
        result: timer.result,
        status: timer.status,
      }))}
      tasks={data.tasks.map((item) => ({
        assignee: item.assignee,
        description: item.description,
        dueAt: item.dueAt?.toISOString() ?? null,
        id: item.id,
        planId: item.planId,
        planObjective:
          data.plans.find((plan) => plan.id === item.planId)?.objective ?? null,
        priority: item.priority,
        status: item.status,
        title: item.title,
        updatedAt: item.updatedAt.toISOString(),
      }))}
    />
  );
}
