import Link from "next/link";
import { SidebarToggle } from "@/components/chat/sidebar-toggle";
import type { UsageKind } from "@/lib/usage/rates";
import {
  MONTHS_PER_PAGE,
  type MonthlyBill,
  type UsageSummaryRow,
} from "@/lib/usage/usage";

export type UsageTab = "usage" | "billing";

const LABELS: Record<
  UsageKind,
  { label: string; unit: string; digits: number }
> = {
  chat_message: { digits: 0, label: "Chat messages", unit: "messages" },
  meeting_hour: { digits: 1, label: "Meeting hours", unit: "hours" },
  mission_cycle: { digits: 0, label: "Mission cycles", unit: "cycles" },
  voice_minute: { digits: 1, label: "Call minutes", unit: "minutes" },
};

const usd = (value: number) =>
  new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
    style: "currency",
  }).format(value);

// "2026-12" becomes "December 2026".
export function monthLabel(month: string) {
  const [year, index] = month.split("-").map(Number);
  return new Date(Date.UTC(year, index - 1, 1)).toLocaleString("en-US", {
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  });
}

export function UsageHeader({ tab }: { tab: UsageTab }) {
  return (
    <header className="flex items-start gap-3">
      <SidebarToggle className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <h1 className="font-semibold text-xl tracking-[-0.03em] sm:text-2xl">
          {tab === "usage" ? "Usage" : "Billing"}
        </h1>
        <p className="mt-0.5 text-muted-foreground text-xs sm:text-sm">
          Estimated cost to us, not billed yet.
        </p>
      </div>
    </header>
  );
}

export function UsageTabs({ active }: { active: UsageTab }) {
  const tabs: { id: UsageTab; label: string }[] = [
    { id: "usage", label: "Usage" },
    { id: "billing", label: "Billing" },
  ];
  return (
    <nav
      aria-label="Usage and billing"
      className="grid grid-cols-2 gap-1 rounded-lg bg-muted/60 p-1"
    >
      {tabs.map((tab) => (
        <Link
          aria-current={tab.id === active ? "page" : undefined}
          className={`rounded-md px-3 py-1.5 text-center text-sm transition-colors ${
            tab.id === active
              ? "bg-background font-medium text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
          data-testid={`usage-tab-${tab.id}`}
          href={`/usage?tab=${tab.id}`}
          key={tab.id}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

export function UsageSummary({
  rows,
  now = new Date(),
}: {
  rows: UsageSummaryRow[];
  now?: Date;
}) {
  const total = rows.reduce((sum, row) => sum + row.estimatedCostUsd, 0);
  const monthName = now.toLocaleString("en-US", {
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  });
  return (
    <section className="flex flex-col gap-3">
      <p className="text-muted-foreground text-xs">{monthName} (UTC)</p>
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {rows.map((row) => {
          const meta = LABELS[row.kind];
          return (
            <div
              className="flex min-w-0 flex-col gap-1 rounded-lg border border-border/60 p-3"
              data-testid={`usage-${row.kind}`}
              key={row.kind}
            >
              <span className="truncate text-muted-foreground text-xs">
                {meta.label}
              </span>
              <span className="font-semibold text-xl tabular-nums">
                {row.quantity.toFixed(meta.digits)}
                <span className="ml-1 font-normal text-muted-foreground text-xs">
                  {meta.unit}
                </span>
              </span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {usd(row.estimatedCostUsd)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/40 px-3 py-2.5">
        <span className="text-sm">Estimated total this month</span>
        <span className="font-semibold tabular-nums">{usd(total)}</span>
      </div>
    </section>
  );
}

export function BillingHistory({
  bills,
  page,
}: {
  bills: MonthlyBill[];
  page: number;
}) {
  const pages = Math.max(1, Math.ceil(bills.length / MONTHS_PER_PAGE));
  const current = Math.min(Math.max(1, page), pages);
  const visible = bills.slice(
    (current - 1) * MONTHS_PER_PAGE,
    current * MONTHS_PER_PAGE
  );

  if (bills.length === 0) {
    return (
      <p className="rounded-lg border border-border/60 p-4 text-muted-foreground text-sm">
        No usage yet. Each month appears here once there is activity.
      </p>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      {visible.map((bill) => (
        <article
          className="flex flex-col gap-2 rounded-lg border border-border/60 p-3"
          data-testid={`bill-${bill.month}`}
          key={bill.month}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-medium text-sm">{monthLabel(bill.month)}</h2>
            <span className="font-semibold text-sm tabular-nums">
              {usd(bill.totalUsd)}
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs sm:grid-cols-4">
            {bill.rows.map((row) => {
              const meta = LABELS[row.kind];
              return (
                <div className="flex min-w-0 flex-col" key={row.kind}>
                  <dt className="truncate text-muted-foreground">
                    {meta.label}
                  </dt>
                  <dd className="tabular-nums">
                    {row.quantity.toFixed(meta.digits)} ·{" "}
                    {usd(row.estimatedCostUsd)}
                  </dd>
                </div>
              );
            })}
          </dl>
        </article>
      ))}

      <nav
        aria-label="Billing pages"
        className="flex items-center justify-between gap-2 pt-1 text-sm"
      >
        {current > 1 ? (
          <Link
            className="rounded-md border border-border/60 px-3 py-1.5 hover:bg-muted"
            href={`/usage?tab=billing&page=${current - 1}`}
          >
            Newer
          </Link>
        ) : (
          <span className="px-3 py-1.5 text-muted-foreground">Newer</span>
        )}
        <span className="text-muted-foreground text-xs tabular-nums">
          Page {current} of {pages}
        </span>
        {current < pages ? (
          <Link
            className="rounded-md border border-border/60 px-3 py-1.5 hover:bg-muted"
            href={`/usage?tab=billing&page=${current + 1}`}
          >
            Older
          </Link>
        ) : (
          <span className="px-3 py-1.5 text-muted-foreground">Older</span>
        )}
      </nav>
    </section>
  );
}
