import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { AppPageShell } from "@/components/app/app-page-shell";
import { BillingPanel } from "@/components/chat/billing-panel";
import { ChatCredits } from "@/components/chat/chat-credits";
import { CreditActions } from "@/components/chat/credit-actions";
import { OverageCapForm } from "@/components/chat/overage-cap-form";
import { UsageHeader, UsageSummary } from "@/components/chat/usage-summary";
import { Button } from "@/components/ui/button";
import { notifyAllowanceAlerts } from "@/lib/billing/allowance-alerts";
import { usageDashboard } from "@/lib/usage/dashboard";

// One page for usage and billing. The Billing tab is ?tab=billing.
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string; tab?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    redirect("/login");
  }
  const { checkout, tab } = await searchParams;
  const onBilling = tab === "billing";
  const dashboard = onBilling ? null : await usageDashboard(session.user.id);
  if (dashboard) {
    await notifyAllowanceAlerts(session.user.id);
  }

  return (
    <AppPageShell width="form">
      <UsageHeader
        description={
          onBilling
            ? "Your plan and payment history."
            : "Included amounts reset on your billing day. Call, meeting, browser, catalog, and extra-number overage is billed through Polar."
        }
      />

      <nav
        aria-label="Usage and billing sections"
        className="grid grid-cols-2 gap-1 rounded-xl border border-border/70 bg-muted/40 p-1 sm:inline-grid sm:w-fit"
      >
        <Link
          aria-current={onBilling ? undefined : "page"}
          className={`rounded-lg px-4 py-2 text-center text-sm font-medium transition-colors ${
            onBilling
              ? "text-muted-foreground hover:text-foreground"
              : "bg-background text-foreground shadow-sm"
          }`}
          href="/usage"
        >
          Usage
        </Link>
        <Link
          aria-current={onBilling ? "page" : undefined}
          className={`rounded-lg px-4 py-2 text-center text-sm font-medium transition-colors ${
            onBilling
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
          href="/usage?tab=billing"
        >
          Billing
        </Link>
      </nav>

      {onBilling ? (
        <BillingPanel checkout={checkout} userId={session.user.id} />
      ) : dashboard ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground text-sm">
              This billing cycle, by allowance.
            </p>
            <Button asChild size="sm" variant="outline">
              <Link href="/pricing">See pricing</Link>
            </Button>
          </div>
          {dashboard.plan ? (
            <ChatCredits
              left={dashboard.credits.left}
              packs={dashboard.packs}
              planLeft={dashboard.credits.planLeft}
              projection={
                dashboard.projections.find((item) => item.id === "chat")
                  ?.text ?? null
              }
              resetsAt={dashboard.credits.resetsAt}
              timeZone={dashboard.timeZone}
              topUpLeft={dashboard.credits.topUpLeft}
              total={dashboard.credits.total}
              used={dashboard.credits.used}
            />
          ) : (
            <section className="flex flex-col gap-3 rounded-xl border border-border/70 p-4">
              <h2 className="font-medium text-sm">No active plan</h2>
              <p className="text-muted-foreground text-sm">
                Allowances start when you subscribe. There is no Starter credit
                on an account without a plan.
              </p>
              <CreditActions packs={[]} upgradeHref="/pricing" />
            </section>
          )}
          {dashboard.plan ? (
            <UsageSummary
              alerts={dashboard.alerts}
              bars={dashboard.bars.filter((bar) => bar.id !== "chat")}
              lines={dashboard.lines}
              overageTotalUsd={dashboard.overageTotalUsd}
              projections={dashboard.projections}
              timeZone={dashboard.timeZone}
            />
          ) : null}
          {dashboard.plan ? (
            <OverageCapForm capCents={dashboard.capCents} />
          ) : null}
        </>
      ) : null}
    </AppPageShell>
  );
}
