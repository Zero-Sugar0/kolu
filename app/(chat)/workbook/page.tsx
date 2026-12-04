import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import {
  type WorkbookTab,
  WorkbookView,
} from "@/components/workbook/workbook-view";
import { getWorkbookData } from "@/lib/workbook/queries";

const TABS: WorkbookTab[] = ["tasks", "plans", "memory", "activity"];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    redirect("/login");
  }

  const data = await getWorkbookData(session.user.id);
  const activeTab = TABS.find((item) => item === tab) ?? "tasks";

  return (
    <WorkbookView
      activeTab={activeTab}
      activity={data.activity.map((event) => ({
        ...event,
        createdAt: event.createdAt.toISOString(),
      }))}
      memory={data.memory.map((item) => ({
        content: item.content,
        id: item.id,
        key: item.key,
        kind: item.kind,
        updatedAt: item.updatedAt.toISOString(),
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
      tasks={data.tasks.map((item) => ({
        dueAt: item.dueAt?.toISOString() ?? null,
        id: item.id,
        planId: item.planId,
        priority: item.priority,
        status: item.status,
        title: item.title,
        updatedAt: item.updatedAt.toISOString(),
      }))}
    />
  );
}
