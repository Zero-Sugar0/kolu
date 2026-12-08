import { eq } from "drizzle-orm";
import Link from "next/link";
import { type PaymentHistory, paymentHistory } from "@/lib/billing/payments";
import { findPlan, TRIAL_DAYS, trialDaysLeft } from "@/lib/billing/plans";
import { customerPortalUrl } from "@/lib/billing/portal";
import { entitledPlan } from "@/lib/billing/subscription-events";
import { getSubscription } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  canceled: "Canceled",
  incomplete: "Starting",
  past_due: "Payment failed",
  paused: "Paused",
  revoked: "Ended",
  trialing: "Free trial",
};

function formatDate(date: Date) {
  return date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    year: "numeric",
  });
}

// The billing tab: the current subscription, its dates, and the invoices.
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
  const subscription = await getSubscription(userId);
  const payments = await paymentHistory(userId);
  const manageUrl = subscription.plan ? await customerPortalUrl(userId) : null;

  const now = new Date();
  const activePlan = findPlan(
    entitledPlan(subscription.plan, subscription.status) ?? ""
  );
  const storedPlan = findPlan(subscription.plan ?? "");
  const daysLeft = account ? trialDaysLeft(account.createdAt, now) : 0;

  return (
    <div className="flex flex-col gap-6">
      {checkout === "success" && !activePlan ? (
        <p className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2.5 text-sm">
          Thanks. Your plan will show here once payment is confirmed.
        </p>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="font-medium text-sm">Subscription</h2>
        {storedPlan && subscription.status ? (
          <div className="flex flex-col gap-2 rounded-lg border border-border/60 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-sm">
                {storedPlan.name} plan · ${storedPlan.priceUsd}/month
              </span>
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs">
                {STATUS_LABEL[subscription.status] ?? subscription.status}
              </span>
            </div>
            <p className="text-muted-foreground text-xs">
              {subscription.status === "past_due"
                ? "Your last payment did not go through. Update your payment details to keep the plan."
                : subscription.cancelAtPeriodEnd && subscription.periodEndsAt
                  ? `Ends ${formatDate(subscription.periodEndsAt)}. It will not renew.`
                  : subscription.status === "trialing" &&
                      subscription.trialEndsAt
                    ? `Trial ends ${formatDate(subscription.trialEndsAt)}, then renews.`
                    : subscription.periodEndsAt && activePlan
                      ? `Renews ${formatDate(subscription.periodEndsAt)}.`
                      : ""}
            </p>
            <div className="flex flex-wrap gap-4">
              {manageUrl ? (
                <a
                  className="text-xs underline underline-offset-4"
                  href={manageUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  Manage subscription
                </a>
              ) : null}
              {activePlan ? null : (
                <Link className="text-xs underline" href="/pricing">
                  Choose a plan
                </Link>
              )}
            </div>
          </div>
        ) : daysLeft > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 px-4 py-3">
            <div className="flex min-w-0 flex-col">
              <span className="font-medium text-sm">Free trial</span>
              <span className="text-muted-foreground text-xs">
                {daysLeft} of {TRIAL_DAYS} days left
              </span>
            </div>
            <Link className="text-xs underline" href="/pricing">
              See plans
            </Link>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 px-4 py-3">
            <div className="flex min-w-0 flex-col">
              <span className="font-medium text-sm">Trial ended</span>
              <span className="text-muted-foreground text-xs">
                Choose a plan to keep using Kolu.
              </span>
            </div>
            <Link className="text-xs underline" href="/pricing">
              See plans
            </Link>
          </div>
        )}
      </section>

      <PaymentsSection history={payments} />
    </div>
  );
}

function PaymentsSection({ history }: { history: PaymentHistory }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-medium text-sm">Invoices</h2>
      {history.state === "not-configured" ? (
        <p className="rounded-lg border border-border/60 p-4 text-muted-foreground text-sm">
          Invoices will appear here once billing is connected.
        </p>
      ) : null}
      {history.state === "error" ? (
        <p className="rounded-lg border border-border/60 p-4 text-muted-foreground text-sm">
          Invoices could not be loaded. Refresh to try again.
        </p>
      ) : null}
      {history.state === "ok" && history.payments.length === 0 ? (
        <p className="rounded-lg border border-border/60 p-4 text-muted-foreground text-sm">
          No invoices yet.
        </p>
      ) : null}
      {history.state === "ok" && history.payments.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border/60 rounded-lg border border-border/60">
          {history.payments.slice(0, 12).map((payment) => (
            <li
              className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3"
              data-testid={`payment-${payment.id}`}
              key={payment.id}
            >
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{payment.product}</span>
                <span className="text-muted-foreground text-xs">
                  {formatDate(payment.createdAt)} · {payment.status}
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
