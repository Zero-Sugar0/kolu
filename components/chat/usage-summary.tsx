import { SidebarToggle } from "@/components/chat/sidebar-toggle";
import type { UsageKind } from "@/lib/usage/rates";
import type { UsageSummaryRow } from "@/lib/usage/usage";

const LABELS: Record<
  UsageKind,
  { label: string; unit: string; digits: number }
> = {
  chat_message: { digits: 0, label: "Chat messages", unit: "messages" },
  meeting_hour: { digits: 1, label: "Meeting hours", unit: "hours" },
  mission_cycle: { digits: 0, label: "Mission cycles", unit: "cycles" },
  voice_minute: { digits: 1, label: "Call minutes", unit: "minutes" },
};

const monthName = (date: Date) =>
  date.toLocaleString("en-US", {
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  });

const usd = (value: number) =>
  new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
    style: "currency",
  }).format(value);

export function UsageSummary({
  rows,
  now = new Date(),
}: {
  rows: UsageSummaryRow[];
  now?: Date;
}) {
  const total = rows.reduce((sum, row) => sum + row.estimatedCostUsd, 0);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
      <header className="flex items-start gap-3">
        <SidebarToggle className="mt-0.5 shrink-0" />
        <div className="min-w-0">
          <h1 className="font-semibold text-2xl tracking-[-0.03em]">Usage</h1>
          <p className="mt-1 text-muted-foreground text-sm">
            {monthName(now)} (UTC). Estimated cost to us, not billed yet.
          </p>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {rows.map((row) => {
          const meta = LABELS[row.kind];
          return (
            <div
              className="flex flex-col gap-2 rounded-xl border border-border/60 p-4"
              data-testid={`usage-${row.kind}`}
              key={row.kind}
            >
              <span className="text-muted-foreground text-sm">
                {meta.label}
              </span>
              <span className="font-semibold text-2xl tabular-nums">
                {row.quantity.toFixed(meta.digits)}
                <span className="ml-1.5 font-normal text-muted-foreground text-sm">
                  {meta.unit}
                </span>
              </span>
              <span className="text-muted-foreground text-xs tabular-nums">
                Estimated cost {usd(row.estimatedCostUsd)}
              </span>
            </div>
          );
        })}
      </section>

      <div className="flex items-center justify-between rounded-xl border border-border/60 bg-muted/40 px-4 py-3">
        <span className="text-sm">Estimated total this month</span>
        <span className="font-semibold tabular-nums">{usd(total)}</span>
      </div>
    </div>
  );
}
