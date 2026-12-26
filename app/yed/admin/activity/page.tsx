import type { Metadata } from "next";
import { Suspense } from "react";
import {
  PageFrame,
  PageSkeleton,
  Pagination,
  parsePage,
} from "@/components/admin/owner-page";
import { Feed, number, Panel } from "@/components/admin/panels";
import { loadFeed } from "@/lib/admin/stats";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Activity",
};

const PAGE_SIZE = 50;

async function ActivityContent({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = parsePage(params.page);
  // The newest 300 events, paged 50 at a time.
  const all = await loadFeed(300);
  const start = (page - 1) * PAGE_SIZE;
  const items = all.slice(start, start + PAGE_SIZE);

  return (
    <Panel note={`${number(all.length)} recent events`} title="Newest first">
      <Feed items={items} />
      <Pagination
        basePath="/yed/admin/activity"
        page={page}
        pageSize={PAGE_SIZE}
        total={all.length}
      />
    </Panel>
  );
}

export default function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  return (
    <PageFrame
      description="New accounts, calls and background failures, newest first."
      title="Activity"
    >
      <Suspense fallback={<PageSkeleton />}>
        <ActivityContent searchParams={searchParams} />
      </Suspense>
    </PageFrame>
  );
}
