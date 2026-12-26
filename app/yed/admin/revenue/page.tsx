import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageFrame, PageSkeleton } from "@/components/admin/owner-page";
import {
  Kpi,
  money,
  number,
  Panel,
  PlanCards,
} from "@/components/admin/panels";
import { loadDailyCost, loadRevenue } from "@/lib/admin/stats";
import { PLANS } from "@/lib/billing/plans";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Revenue",
};

async function RevenueContent() {
  await connection();
  const now = new Date();
  const [revenue, cost] = await Promise.all([
    loadRevenue(),
    loadDailyCost(now),
  ]);
  const costTotal = cost.reduce((sum, p) => sum + p.value, 0);
  const margin =
    revenue.mrrUsd > 0 ? revenue.mrrUsd - costTotal * (30 / 14) : null;

  return (
    <>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label="Monthly revenue"
          sub="From plan prices"
          tone="good"
          value={money(revenue.mrrUsd)}
        />
        <Kpi label="Paying accounts" value={number(revenue.paying)} />
        <Kpi
          label="Past due"
          sub="Payment failed or unpaid"
          tone={revenue.pastDue > 0 ? "bad" : "neutral"}
          value={number(revenue.pastDue)}
        />
        <Kpi
          label="Cancelling"
          sub="Ends at period end"
          value={number(revenue.cancelling)}
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Panel className="lg:col-span-2" title="Plans">
          <PlanCards
            plans={PLANS.map((p) => ({
              count: revenue.counts[p.id],
              id: p.id,
              name: p.name,
              priceUsd: p.priceUsd,
            }))}
          />
        </Panel>
        <Panel note="Estimated" title="Margin">
          <div className="space-y-3 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Revenue / month</span>
              <span className="tabular-nums">{money(revenue.mrrUsd)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Usage cost, 14 days</span>
              <span className="tabular-nums">{money(costTotal)}</span>
            </div>
            <div className="flex justify-between gap-3 border-border border-t pt-3 font-medium">
              <span>Left after usage (30-day)</span>
              <span className="tabular-nums">
                {margin === null ? "—" : money(margin)}
              </span>
            </div>
            <p className="text-muted-foreground text-xs">
              Usage cost for 14 days, scaled to 30. Polar charges, refunds and
              failed payments are not included yet.
            </p>
          </div>
        </Panel>
      </section>
    </>
  );
}

export default function RevenuePage() {
  return (
    <PageFrame
      description="Plan revenue, paying accounts, and the margin after usage."
      title="Revenue"
    >
      <Suspense fallback={<PageSkeleton />}>
        <RevenueContent />
      </Suspense>
    </PageFrame>
  );
}
