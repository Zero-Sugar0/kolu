import type { Metadata } from "next";
import { Suspense } from "react";
import { PageFrame, PageSkeleton } from "@/components/admin/owner-page";
import { Funnel as FunnelBars, Panel } from "@/components/admin/panels";
import { loadFunnel, loadTotals } from "@/lib/admin/stats";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Funnel",
};

async function FunnelContent() {
  const totals = await loadTotals();
  const steps = await loadFunnel(totals.accounts);

  return (
    <Panel note="Accounts, from sign-up to subscription" title="Funnel">
      <FunnelBars steps={steps} />
    </Panel>
  );
}

export default function FunnelPage() {
  return (
    <PageFrame
      description="How many accounts reach each step. Guest sessions are not counted."
      title="Funnel"
    >
      <Suspense fallback={<PageSkeleton />}>
        <FunnelContent />
      </Suspense>
    </PageFrame>
  );
}
