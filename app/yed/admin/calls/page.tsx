import type { Metadata } from "next";
import { Suspense } from "react";
import {
  PageFrame,
  PageSkeleton,
  Pagination,
  parsePage,
} from "@/components/admin/owner-page";
import { BarChart, number, Panel } from "@/components/admin/panels";
import { loadCalls } from "@/lib/admin/people";
import { loadDailyCalls } from "@/lib/admin/stats";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Calls",
};

const PAGE_SIZE = 25;

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  month: "short",
  timeZone: "UTC",
});

function duration(seconds: number | null) {
  if (seconds === null) {
    return "—";
  }
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

async function CallsContent({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = parsePage(params.page);
  const now = new Date();
  const [days, { rows, total }] = await Promise.all([
    loadDailyCalls(now),
    loadCalls({ page, pageSize: PAGE_SIZE }),
  ]);
  const callsTotal = days.reduce((sum, p) => sum + p.value, 0);

  return (
    <>
      <Panel note={`${number(callsTotal)} in 14 days`} title="Calls per day">
        <BarChart label="Calls per day, last 14 days" points={days} />
      </Panel>

      <Panel note={`${number(total)} in total`} title="All calls, newest first">
        {rows.length === 0 ? (
          <p className="text-muted-foreground text-sm">No calls yet.</p>
        ) : (
          <>
            <div className="-mx-4 overflow-x-auto px-4">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-border border-b text-left text-muted-foreground text-xs">
                    <th className="py-2 pr-3 font-normal">When (UTC)</th>
                    <th className="py-2 pr-3 font-normal">Account</th>
                    <th className="py-2 pr-3 font-normal">Direction</th>
                    <th className="py-2 pr-3 font-normal">Status</th>
                    <th className="py-2 pr-3 font-normal">Ended because</th>
                    <th className="py-2 text-right font-normal">Length</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => (
                    <tr
                      className="border-border border-b last:border-0"
                      key={c.id}
                    >
                      <td className="py-2 pr-3 text-muted-foreground tabular-nums">
                        {timeFmt.format(c.createdAt)}
                      </td>
                      <td className="py-2 pr-3">{c.email || "—"}</td>
                      <td className="py-2 pr-3">{c.direction}</td>
                      <td className="py-2 pr-3">{c.status}</td>
                      <td className="py-2 pr-3 text-muted-foreground">
                        {c.endedReason ?? "—"}
                      </td>
                      <td className="py-2 text-right tabular-nums">
                        {duration(c.durationSeconds)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              basePath="/yed/admin/calls"
              page={page}
              pageSize={PAGE_SIZE}
              total={total}
            />
          </>
        )}
      </Panel>
    </>
  );
}

export default function CallsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  return (
    <PageFrame
      description="Every call, who made it, and how it ended. Transcripts are not shown here."
      title="Calls"
    >
      <Suspense fallback={<PageSkeleton />}>
        <CallsContent searchParams={searchParams} />
      </Suspense>
    </PageFrame>
  );
}
