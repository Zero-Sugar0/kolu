import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { PlanChoices } from "@/components/chat/plan-choices";
import { SidebarToggle } from "@/components/chat/sidebar-toggle";
import { type PaymentHistory, paymentHistory } from "@/lib/billing/payments";
import { TRIAL_DAYS, trialDaysLeft } from "@/lib/billing/plans";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  const { checkout } = await searchParams;
  const [account] = await db
    .select({ createdAt: user.createdAt })
    .from(user)
    .where(eq(user.id, session.user.id))
    .limit(1);
  const daysLeft = account ? trialDaysLeft(account.createdAt, new Date()) : 0;
  const payments = await paymentHistory(session.user.id);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-4 sm:py-6">
      <header className="flex items-start gap-3">
        <SidebarToggle className="mt-0.5 shrink-0" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="font-semibold text-lg">Billing</h1>
          <p className="text-muted-foreground text-sm">
            Your plan and payment history.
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
              <span className="font-semibold tabular-nums">
                ${payment.amountUsd.toFixed(2)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
