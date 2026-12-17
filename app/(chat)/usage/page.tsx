import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { BillingPanel } from "@/components/chat/billing-panel";
import { ChatCredits } from "@/components/chat/chat-credits";
import { UsageHeader, UsageSummary } from "@/components/chat/usage-summary";
import { Button } from "@/components/ui/button";
import { creditStatus } from "@/lib/billing/credits";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { monthlyUsage } from "@/lib/usage/usage";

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
  const credits = onBilling ? null : await creditStatus(session.user.id);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-4 sm:gap-5 sm:py-6">
      <UsageHeader
        description={
          onBilling
            ? "Your plan and payment history."
            : "Catalog credit is included. Other lines are estimates and are not billed yet."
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
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground text-sm">
              This month, by action.
            </p>
            <Button asChild size="sm" variant="outline">
              <Link href="/pricing">See pricing</Link>
            </Button>
          </div>
          {credits?.plan ? (
            <ChatCredits
              left={credits.left}
              resetsAt={credits.resetsAt}
              total={credits.total}
            />
          ) : null}
          <UsageSummary
            plan={await entitledPlanFor(session.user.id)}
            rows={await monthlyUsage(session.user.id)}
          />
        </>
      )}
    </div>
  );
}
