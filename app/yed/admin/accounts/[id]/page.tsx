import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageFrame, PageSkeleton } from "@/components/admin/owner-page";
import { Kpi, number, Panel } from "@/components/admin/panels";
import { loadAccount } from "@/lib/admin/people";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Account",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

async function AccountContent({ id }: { id: string }) {
  if (!UUID.test(id)) {
    notFound();
  }
  const account = await loadAccount(id);
  if (!account) {
    notFound();
  }

  return (
    <>
      <Link
        className="text-muted-foreground text-sm underline-offset-4 hover:underline"
        href="/yed/admin/accounts"
      >
        ← Back to accounts
      </Link>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Kpi label="Chats" value={number(account.chats)} />
        <Kpi label="Calls" value={number(account.calls)} />
        <Kpi label="Missions" value={number(account.missions)} />
      </section>

      <Panel title="Details">
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-muted-foreground text-xs">Email</dt>
            <dd className="break-all">{account.email}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Signed up</dt>
            <dd>{dateFmt.format(account.createdAt)} UTC</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Email confirmed</dt>
            <dd>{account.verified ? "Yes" : "No"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Setup</dt>
            <dd>{account.onboarded ? "Finished" : "Not finished"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Plan</dt>
            <dd>
              {account.plan
                ? `${account.plan} · ${account.status ?? "active"}`
                : "No plan"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Account ID</dt>
            <dd className="break-all font-mono text-xs">{account.id}</dd>
          </div>
        </dl>
      </Panel>
    </>
  );
}

export default async function AccountPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <PageFrame title="Account">
      <Suspense fallback={<PageSkeleton />}>
        <AccountContent id={id} />
      </Suspense>
    </PageFrame>
  );
}
