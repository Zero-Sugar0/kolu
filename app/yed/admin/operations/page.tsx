import type { Metadata } from "next";
import { Suspense } from "react";
import { PageFrame, PageSkeleton } from "@/components/admin/owner-page";
import { GroupList, Kpi, number, Panel } from "@/components/admin/panels";
import { requirePlatformOwner } from "@/lib/admin/guard";
import { loadOperations } from "@/lib/admin/operations";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Operations",
};

async function OperationsContent() {
  await requirePlatformOwner();
  const ops = await loadOperations();
  const missionCount = ops.missionsByStatus.reduce((s, g) => s + g.count, 0);
  const autopilotCount = ops.autopilotsByStatus.reduce(
    (s, g) => s + g.count,
    0
  );

  return (
    <>
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi
          label="Missions"
          sub={`${number(ops.missionsFailing24h)} with an error, 24h`}
          tone={ops.missionsFailing24h > 0 ? "bad" : "neutral"}
          value={number(missionCount)}
        />
        <Kpi
          label="Meeting errors"
          sub="Last 14 days"
          tone={ops.meetingErrors14d > 0 ? "bad" : "neutral"}
          value={number(ops.meetingErrors14d)}
        />
        <Kpi
          label="Autopilots"
          sub={`${number(ops.touches7d)} messages sent, 7 days`}
          value={number(autopilotCount)}
        />
        <Kpi
          label="Replies, 7 days"
          sub="Replies to autopilot messages"
          value={number(ops.replies7d)}
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-2" id="missions">
        <Panel note="All time" title="Missions by status">
          <GroupList groups={ops.missionsByStatus} />
        </Panel>
        <Panel id="meetings" note="Last 14 days" title="Meetings by status">
          <GroupList groups={ops.meetingsByStatus} />
        </Panel>
      </section>

      <section className="grid gap-4 lg:grid-cols-2" id="automations">
        <Panel note="Last 24 hours" title="Recipe runs by status">
          <GroupList groups={ops.recipeRuns24hByStatus} />
        </Panel>
        <Panel id="autopilot" note="All time" title="Autopilots by status">
          <GroupList groups={ops.autopilotsByStatus} />
        </Panel>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Panel note="Autopilot leads" title="Leads by status">
          <GroupList groups={ops.leadsByStatus} />
        </Panel>
        <Panel note="Linked accounts" title="Channels">
          <GroupList groups={ops.channelsByProvider} />
        </Panel>
        <Panel note="Not deleted" title="Agent sandboxes">
          <GroupList groups={ops.sandboxesByState} />
        </Panel>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Panel note="Team members" title="Workspace roles">
          <GroupList groups={ops.workspaceRoles} />
        </Panel>
        <Panel note="Last 7 days" title="Owner notices">
          <GroupList groups={ops.noticesByDelivery7d} />
        </Panel>
        <Panel note="Numbers blocked from calls" title="Do not call">
          <p className="font-semibold text-2xl tabular-nums">
            {number(ops.doNotCall)}
          </p>
        </Panel>
      </section>
    </>
  );
}

export default function OperationsPage() {
  return (
    <PageFrame
      description="What the agents are doing right now. Counts only, no message or mission text."
      title="Operations"
    >
      <Suspense fallback={<PageSkeleton />}>
        <OperationsContent />
      </Suspense>
    </PageFrame>
  );
}
