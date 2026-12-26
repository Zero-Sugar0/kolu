import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageFrame, PageSkeleton } from "@/components/admin/owner-page";
import {
  AlertList,
  Feed,
  Kpi,
  money,
  number,
  Panel,
} from "@/components/admin/panels";
import { percent } from "@/lib/admin/metrics";
import {
  loadAlerts,
  loadDailyCalls,
  loadFeed,
  loadRevenue,
  loadTotals,
} from "@/lib/admin/stats";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Owner overview",
};

function change(now: number, before: number) {
  if (before === 0) {
    return now > 0 ? { text: `+${now} new`, tone: "good" as const } : null;
  }
  const diff = Math.round(((now - before) / before) * 100);
  return {
    text: `${diff >= 0 ? "+" : ""}${diff}% vs last week`,
    tone: diff >= 0 ? ("good" as const) : ("bad" as const),
  };
}

function MoreLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      className="text-primary underline-offset-4 hover:underline"
      href={href}
    >
      {label}
    </Link>
  );
}

async function OverviewContent() {
  // Read request data first, so the current time is not taken at build time.
  await connection();
  const now = new Date();
  const [totals, revenue, calls, feed] = await Promise.all([
    loadTotals(),
    loadRevenue(),
    loadDailyCalls(now),
    loadFeed(8),
  ]);
  const alerts = await loadAlerts(totals, revenue);
  const newWeek = change(totals.newLast7Days, totals.newPrev7Days);
  const callsTotal = calls.reduce((sum, p) => sum + p.value, 0);

  return (
    <>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label="Monthly revenue"
          sub={`${number(revenue.paying)} paying`}
          tone="good"
          value={money(revenue.mrrUsd)}
        />
        <Kpi
          label="Accounts"
          sub={newWeek?.text ?? "No new accounts this week"}
          tone={newWeek?.tone ?? "neutral"}
          value={number(totals.accounts)}
        />
        <Kpi
          label="Finished setup"
          sub={`${percent(totals.onboarded, totals.accounts)}% of accounts`}
          value={number(totals.onboarded)}
        />
        <Kpi
          label="Calls, 14 days"
          sub="Across all accounts"
          value={number(callsTotal)}
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Panel
          note={<MoreLink href="/yed/admin/alerts" label="All alerts" />}
          title="Needs attention"
        >
          <AlertList alerts={alerts} />
        </Panel>
        <Panel
          note={<MoreLink href="/yed/admin/activity" label="All activity" />}
          title="Latest activity"
        >
          <Feed items={feed} />
        </Panel>
      </section>
    </>
  );
}

export default function OverviewPage() {
  return (
    <PageFrame
      description="Revenue, accounts and what needs attention. Each section has its own page in the sidebar."
      title="Overview"
    >
      <Suspense fallback={<PageSkeleton />}>
        <OverviewContent />
      </Suspense>
    </PageFrame>
  );
}
