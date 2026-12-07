import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { PlanChoices } from "@/components/chat/plan-choices";
import { SidebarToggle } from "@/components/chat/sidebar-toggle";
import { BillingHistory, UsageSummary } from "@/components/chat/usage-summary";
import { TRIAL_DAYS, trialDaysLeft } from "@/lib/billing/plans";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";
import { monthlyUsage, usageByMonth } from "@/lib/usage/usage";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string; page?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  const { checkout, page } = await searchParams;
  const pageNumber = Math.max(1, Number.parseInt(page ?? "1", 10) || 1);
  const [account] = await db
    .select({ createdAt: user.createdAt })
    .from(user)
    .where(eq(user.id, session.user.id))
    .limit(1);
  const daysLeft = account ? trialDaysLeft(account.createdAt, new Date()) : 0;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-4 sm:py-6">
      <header className="flex items-start gap-3">
        <SidebarToggle className="mt-0.5 shrink-0" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="font-semibold text-lg">Billing</h1>
          <p className="text-muted-foreground text-sm">
            Your plan, and what you have used this month.
          </p>
        </div>
      </header>

      {checkout === "success" ? (
        <p className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2.5 text-sm">
          Thanks. Your plan will show here once payment is confirmed.
        </p>
      ) : null}

      <section className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2.5">
        <div className="flex flex-col">
          <span className="font-medium text-sm">
            {daysLeft > 0 ? "Free trial" : "Trial ended"}
          </span>
          <span className="text-muted-foreground text-xs">
            {daysLeft > 0
              ? `${daysLeft} of ${TRIAL_DAYS} days left`
              : "Choose a plan to keep using Kolu."}
          </span>
        </div>
      </section>

      <PlanChoices />

      <section className="flex flex-col gap-3">
        <h2 className="font-medium text-sm">This month</h2>
        <UsageSummary rows={await monthlyUsage(session.user.id)} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-medium text-sm">Billing history</h2>
        <BillingHistory
          bills={await usageByMonth(session.user.id)}
          page={pageNumber}
        />
      </section>
    </div>
  );
}
