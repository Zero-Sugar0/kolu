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
import { getUserTimeZone } from "@/lib/business/store";
import { ownerTimeZone } from "@/lib/followups/chase-rules";
import { loadFollowupsTab } from "@/lib/followups/query";
import { listPendingApprovals } from "@/lib/missions/store";
import { presentWorkbookReminders } from "@/lib/workbook/present-reminders";
import { getWorkbookData, WORKBOOK_PAGE_SIZE } from "@/lib/workbook/queries";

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
  searchParams: Promise<{
    item?: string;
    page?: string;
    q?: string;
    status?: string;
    tab?: string;
    when?: string;
  }>;
}) {
  const {
    item: itemKey,
    page: pageParam,
    q,
    status,
    tab,
    when,
  } = await searchParams;
  const session = await auth();
  await requirePlanPage(session);
  if (!session?.user?.id || session.user.type === "guest") {
    redirect("/login");
  }

  const activeTab = TABS.find((entry) => entry === tab) ?? "tasks";
  const page = Number.parseInt(pageParam ?? "1", 10) || 1;
  const data = await getWorkbookData(session.user.id, {
    page,
    query: q,
    status,
    tab: activeTab,
    when: when === "future" || when === "past" ? when : "all",
  });
  const proposals =
    activeTab === "knowledge"
      ? (await listPendingApprovals(session.user.id))
          .filter((approval) => approval.action === "knowledge_update")
          .map((approval) => ({
            id: approval.id,
            payload: approval.payload as Record<string, unknown> | null,
            summary: approval.summary,
          }))
      : [];
  const followups =
    activeTab === "followups"
      ? await loadFollowupsTab({
          page,
          selectedKey: itemKey ?? null,
          userId: session.user.id,
        })
      : undefined;

  const autopilots =
    activeTab === "autopilot"
      ? await loadAutopilotStatuses(session.user.id)
      : undefined;
  if (activeTab === "memory") {
    await ensureDefaultMemoryFiles(session.user.id);
  }
  const memoryFiles =
    activeTab === "memory" ? await listMemoryFiles(session.user.id) : [];
  const reminders =
    activeTab === "calendar"
      ? await presentWorkbookReminders(session.user.id, data.timers)
      : [];
  const timeZone =
    activeTab === "calendar"
      ? ownerTimeZone(await getUserTimeZone(session.user.id))
      : null;

  const total =
    activeTab === "tasks"
      ? data.tasksTotal
      : activeTab === "plans"
        ? data.plansTotal
        : activeTab === "memory"
          ? data.memoryTotal
          : activeTab === "knowledge"
            ? data.knowledgeTotal
            : activeTab === "calendar"
              ? Math.ceil(data.eventsTotal / 100)
              : activeTab === "activity"
                ? data.activityTotal
                : 0;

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
      knowledge={data.knowledge.map((entry) => ({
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
      page={page}
      pageCount={Math.max(1, Math.ceil(total / WORKBOOK_PAGE_SIZE))}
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
      query={q ?? ""}
      reminders={reminders}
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
      timeZone={timeZone}
    />
  );
}
