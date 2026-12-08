import { eq } from "drizzle-orm";
import { PlanChoices } from "@/components/chat/plan-choices";
import { type PaymentHistory, paymentHistory } from "@/lib/billing/payments";
import { findPlan, TRIAL_DAYS, trialDaysLeft } from "@/lib/billing/plans";
import { entitledPlan } from "@/lib/billing/subscription-events";
import { getSubscription } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";

// The billing tab: trial status, plan choices and payment history.
export async function BillingPanel({
  checkout,
  userId,
}: {
  checkout?: string;
  userId: string;
}) {
  const [account] = await db
    .select({ createdAt: user.createdAt })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  const daysLeft = account ? trialDaysLeft(account.createdAt, new Date()) : 0;
  const payments = await paymentHistory(userId);
  const subscription = await getSubscription(userId);
  const activePlan = findPlan(
    entitledPlan(subscription.plan, subscription.status) ?? ""
  );

  return (
    <div className="flex flex-col gap-5">
      {activePlan ? (
        <section className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2.5">
          <div className="flex min-w-0 flex-col">
            <span className="font-medium text-sm">{activePlan.name} plan</span>
            <span className="text-muted-foreground text-xs">
              ${activePlan.priceUsd}/month · {subscription.status}
            </span>
          </div>
        </section>
      ) : null}

      {checkout === "success" && !activePlan ? (
        <p className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2.5 text-sm">
          Thanks. Your plan will show here once payment is confirmed.
        </p>
      ) : null}

      <section className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2.5">
        <div className="flex min-w-0 flex-col">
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

      <PaymentsSection history={payments} />
    </div>
  );
}

function PaymentsSection({ history }: { history: PaymentHistory }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-medium text-sm">Payment history</h2>
      {history.state === "not-configured" ? (
        <p className="rounded-lg border border-border/60 p-4 text-muted-foreground text-sm">
          Payments are not connected yet. Paid invoices will appear here.
        </p>
      ) : null}
      {history.state === "error" ? (
        <p className="rounded-lg border border-border/60 p-4 text-muted-foreground text-sm">
          Payment history could not be loaded. Refresh to try again.
        </p>
      ) : null}
      {history.state === "ok" && history.payments.length === 0 ? (
        <p className="rounded-lg border border-border/60 p-4 text-muted-foreground text-sm">
          No payments yet.
        </p>
      ) : null}
      {history.state === "ok" && history.payments.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border/60 rounded-lg border border-border/60">
          {history.payments.map((payment) => (
            <li
              className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
              data-testid={`payment-${payment.id}`}
              key={payment.id}
            >
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{payment.product}</span>
                <span className="text-muted-foreground text-xs">
                  {payment.createdAt.toLocaleDateString("en-US", {
                    day: "numeric",
                    month: "short",
                    timeZone: "UTC",
                    year: "numeric",
                  })}{" "}
                  · {payment.status}
                </span>
              </div>
              <span className="shrink-0 font-semibold tabular-nums">
                ${payment.amountUsd.toFixed(2)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
