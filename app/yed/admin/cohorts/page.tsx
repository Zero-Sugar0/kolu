import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageFrame, PageSkeleton } from "@/components/admin/owner-page";
import { CohortTable, Panel } from "@/components/admin/panels";
import { loadCohorts } from "@/lib/admin/stats";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Cohorts",
};

async function CohortsContent() {
  await connection();
  const rows = await loadCohorts(new Date());
  return (
    <Panel note="Last 8 weeks" title="Retention by sign-up week">
      <CohortTable rows={rows} />
    </Panel>
  );
}

export default function CohortsPage() {
  return (
    <PageFrame
      description="Of the accounts that signed up each week, how many used the agent in later weeks."
      title="Cohorts"
    >
      <Suspense fallback={<PageSkeleton />}>
        <CohortsContent />
      </Suspense>
    </PageFrame>
  );
}
