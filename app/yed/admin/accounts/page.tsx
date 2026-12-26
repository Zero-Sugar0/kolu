import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  PageFrame,
  PageSkeleton,
  Pagination,
  parsePage,
} from "@/components/admin/owner-page";
import { number, Panel } from "@/components/admin/panels";
import { loadAccounts } from "@/lib/admin/people";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Accounts",
};

const PAGE_SIZE = 25;

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

type Params = Promise<{ q?: string; page?: string }>;

async function AccountsContent({ searchParams }: { searchParams: Params }) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 120);
  const page = parsePage(params.page);
  const { rows, total } = await loadAccounts({
    page,
    pageSize: PAGE_SIZE,
    q,
  });

  return (
    <>
      <form
        action="/yed/admin/accounts"
        className="flex flex-wrap gap-2"
        method="get"
      >
        <input
          aria-label="Search by email"
          className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          defaultValue={q}
          name="q"
          placeholder="Search by email"
          type="search"
        />
        <button
          className="h-9 rounded-md bg-primary px-4 font-medium text-primary-foreground text-sm"
          type="submit"
        >
          Search
        </button>
        {q ? (
          <Link
            className="flex h-9 items-center rounded-md border border-border px-3 text-sm hover:bg-muted"
            href="/yed/admin/accounts"
          >
            Clear
          </Link>
        ) : null}
      </form>

      <Panel
        note={`${number(total)} ${q ? "matching" : "accounts"}`}
        title={q ? `Results for "${q}"` : "All accounts, newest first"}
      >
        {rows.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            {q ? "No account matches that email." : "No accounts yet."}
          </p>
        ) : (
          <>
            <div className="-mx-4 overflow-x-auto px-4">
              <table className="w-full min-w-[620px] text-sm">
                <thead>
                  <tr className="border-border border-b text-left text-muted-foreground text-xs">
                    <th className="py-2 pr-3 font-normal">Email</th>
                    <th className="py-2 pr-3 font-normal">Signed up</th>
                    <th className="py-2 pr-3 font-normal">Setup</th>
                    <th className="py-2 pr-3 font-normal">Plan</th>
                    <th className="py-2 pr-3 text-right font-normal">Chats</th>
                    <th className="py-2 pr-3 text-right font-normal">Calls</th>
                    <th className="py-2 text-right font-normal">Missions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((a) => (
                    <tr
                      className="border-border border-b last:border-0 hover:bg-muted/50"
                      key={a.id}
                    >
                      <td className="py-2 pr-3">
                        <Link
                          className="underline-offset-4 hover:underline"
                          href={`/yed/admin/accounts/${a.id}`}
                        >
                          {a.email}
                        </Link>
                      </td>
                      <td className="py-2 pr-3 text-muted-foreground tabular-nums">
                        {dateFmt.format(a.createdAt)}
                      </td>
                      <td className="py-2 pr-3">
                        {a.onboarded ? "Finished" : "Not yet"}
                      </td>
                      <td className="py-2 pr-3">
                        {a.plan
                          ? `${a.plan} · ${a.status ?? "active"}`
                          : "None"}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {number(a.chats)}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {number(a.calls)}
                      </td>
                      <td className="py-2 text-right tabular-nums">
                        {number(a.missions)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              basePath="/yed/admin/accounts"
              page={page}
              pageSize={PAGE_SIZE}
              params={q ? { q } : {}}
              total={total}
            />
          </>
        )}
      </Panel>
    </>
  );
}

export default function AccountsPage({
  searchParams,
}: {
  searchParams: Params;
}) {
  return (
    <PageFrame
      description="Search any account by email, then open it to see its details."
      title="Accounts"
    >
      <Suspense fallback={<PageSkeleton />}>
        <AccountsContent searchParams={searchParams} />
      </Suspense>
    </PageFrame>
  );
}
