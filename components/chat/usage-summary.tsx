import { SidebarToggle } from "@/components/chat/sidebar-toggle";
import type { AllowanceAlert } from "@/lib/billing/allowance-alerts";
import type { OverageLine } from "@/lib/billing/overage-spend";
import { PILL_TONES, usageShareTone } from "@/lib/ui/accents";
import type { AllowanceBar } from "@/lib/usage/dashboard";
import { formatUsageDate } from "@/lib/usage/format-date";
import { cn } from "@/lib/utils";

const usd = (value: number) =>
  new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
    style: "currency",
  }).format(value);

export function UsageHeader({ description }: { description: string }) {
  return (
    <header className="flex items-start gap-3">
      <SidebarToggle className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <h1 className="font-semibold text-2xl tracking-[-0.025em]">
          Usage &amp; billing
        </h1>
        <p className="mt-0.5 text-muted-foreground text-xs sm:text-sm">
          {description}
        </p>
      </div>
    </header>
  );
}

function barValue(bar: AllowanceBar) {
  if (bar.unit === "USD") {
    return `${usd(bar.used)} of ${usd(bar.included)}`;
  }
  const digits = bar.unit === "hours" ? 1 : 0;
  return `${bar.used.toFixed(digits)} of ${bar.included.toLocaleString("en-US")} ${bar.unit}`;
}

export function UsageSummary({
  alerts,
  bars,
  lines,
  overageTotalUsd,
  projections,
  timeZone,
}: {
  alerts: AllowanceAlert[];
  bars: AllowanceBar[];
  lines: OverageLine[];
  overageTotalUsd: number;
  projections: { id: string; text: string }[];
  timeZone: string | null;
}) {
  return (
    <section className="flex flex-col gap-4">
      {alerts.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {alerts.map((alert) => {
            const share =
              alert.limit > 0
                ? Math.min(100, Math.round((alert.used / alert.limit) * 100))
                : alert.threshold;
            return (
              <li
                className={cn(
                  "rounded-lg border px-3 py-2 text-sm",
                  alert.threshold === 100 ? PILL_TONES.rose : PILL_TONES.amber
                )}
                key={`${alert.allowance}-${alert.threshold}`}
              >
                {alert.label}{" "}
                {alert.threshold === 100 ? "are used up" : `are at ${share}%`}{" "}
                this cycle.
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="flex flex-col gap-3">
        {bars.map((bar) => {
          const share =
            bar.included > 0
              ? Math.min(100, Math.round((bar.used / bar.included) * 100))
              : 0;
          const projection = projections.find((item) => item.id === bar.id);
          return (
            <div
              className="flex flex-col gap-1 rounded-lg border border-border/60 p-3"
              data-testid={`usage-${bar.id}`}
              key={bar.id}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm">{bar.label}</span>
                <span className="font-semibold text-sm tabular-nums">
                  {barValue(bar)}
                </span>
              </div>
              <div
                aria-hidden="true"
                className="h-2 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className={cn("h-full", usageShareTone(share))}
                  style={{ width: `${share}%` }}
                />
              </div>
              <span className="text-muted-foreground text-xs">
                Resets {formatUsageDate(bar.resetsAt, timeZone)}
              </span>
              {projection ? (
                <span className="text-muted-foreground text-xs">
                  {projection.text}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-2 rounded-lg border border-border/60 p-3">
        <h2 className="font-medium text-sm">Overage this cycle</h2>
        {lines.length === 0 ? (
          <p className="text-muted-foreground text-xs">
            No overage charges this cycle.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {lines.map((line) => (
              <li
                className="flex flex-wrap items-baseline justify-between gap-2 text-sm"
                key={line.id}
              >
                <span>
                  {line.label}:{" "}
                  {line.unit === "USD"
                    ? usd(line.quantity)
                    : `${line.quantity.toLocaleString("en-US")} ${line.unit}`}{" "}
                  at {line.rateLabel}
                </span>
                <span className="font-semibold tabular-nums">
                  {usd(line.amountUsd)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center justify-between border-border/60 border-t pt-2">
          <span className="text-sm">Overage total</span>
          <span className="font-semibold tabular-nums">
            {usd(overageTotalUsd)}
          </span>
        </div>
      </div>
    </section>
  );
}
