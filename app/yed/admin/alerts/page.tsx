import type { Metadata } from "next";
import { Suspense } from "react";
import { PageFrame, PageSkeleton } from "@/components/admin/owner-page";
import { AlertList, Panel } from "@/components/admin/panels";
import { loadAlerts, loadRevenue, loadTotals } from "@/lib/admin/stats";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Alerts",
};

async function AlertsContent() {
  const [totals, revenue] = await Promise.all([loadTotals(), loadRevenue()]);
  const alerts = await loadAlerts(totals, revenue);

  return (
    <Panel
      note={`${alerts.length} ${alerts.length === 1 ? "item" : "items"}`}
      title="Needs attention"
    >
      <AlertList alerts={alerts} />
    </Panel>
  );
}

export default function AlertsPage() {
  return (
    <PageFrame
      description="Failures, failed calls, unpaid plans and accounts stuck before verification."
      title="Alerts"
    >
      <Suspense fallback={<PageSkeleton />}>
        <AlertsContent />
      </Suspense>
    </PageFrame>
  );
}
