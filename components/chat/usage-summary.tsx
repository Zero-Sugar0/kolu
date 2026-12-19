import { SidebarToggle } from "@/components/chat/sidebar-toggle";
import {
  includedAppCalls,
  includedAutomations,
  includedChatMessages,
  includedMissionCycles,
  type PlanId,
} from "@/lib/billing/allowances";
import { formatBrowserTime } from "@/lib/browser/allowance";
import { formatMeetingTime } from "@/lib/meetings/duration";
import { CATALOG_CREDIT_USD, type UsageKind } from "@/lib/usage/rates";
import type { UsageSummaryRow } from "@/lib/usage/usage";

const LABELS: Record<
  UsageKind,
  { label: string; unit: string; digits: number }
> = {
  app_call: { digits: 0, label: "App calls", unit: "calls" },
  automation: { digits: 0, label: "Automations", unit: "runs" },
  browser_minute: { digits: 0, label: "Browser time", unit: "minutes" },
  browser_overage: {
    digits: 0,
    label: "Extra browser minutes",
    unit: "minutes",
  },
  call_overage: { digits: 0, label: "Extra call minutes", unit: "minutes" },
  catalog_call: { digits: 0, label: "Catalog credit", unit: "calls" },
  catalog_overage: {
    digits: 2,
    label: "Extra Forge and Reach calls",
    unit: "calls",
  },
  chat_message: { digits: 0, label: "Chat messages", unit: "messages" },
  extra_number: { digits: 2, label: "Extra phone numbers", unit: "numbers" },
  meeting_hour: { digits: 1, label: "Meeting hours", unit: "hours" },
  mission_cycle: { digits: 0, label: "Mission cycles", unit: "cycles" },
  voice_minute: { digits: 0, label: "Call minutes", unit: "minutes" },
};

const usd = (value: number) =>
  new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
    style: "currency",
  }).format(value);

function shownQuantity(kind: UsageKind, quantity: number, digits: number) {
  if (kind === "browser_minute") {
    return formatBrowserTime(quantity);
  }
  if (kind === "meeting_hour") {
    return formatMeetingTime(quantity);
  }
  return quantity.toFixed(digits);
}

// The monthly allowance for a line, when the plan has one.
function allowanceFor(kind: UsageKind, plan: PlanId | null): number | null {
  if (kind === "chat_message") {
    return includedChatMessages(plan);
  }
  if (kind === "mission_cycle") {
    return includedMissionCycles(plan);
  }
  if (kind === "app_call") {
    return includedAppCalls(plan);
  }
  if (kind === "automation") {
    return includedAutomations(plan);
  }
  return null;
}

// "2026-12" becomes "December 2026".
export function monthLabel(month: string) {
  const [year, index] = month.split("-").map(Number);
  return new Date(Date.UTC(year, index - 1, 1)).toLocaleString("en-US", {
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  });
}

export function UsageHeader({ description }: { description: string }) {
  return (
    <header className="flex items-start gap-3">
      <SidebarToggle className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <h1 className="font-semibold text-xl tracking-[-0.03em] sm:text-2xl">
          Usage &amp; billing
        </h1>
        <p className="mt-0.5 text-muted-foreground text-xs sm:text-sm">
          {description}
        </p>
      </div>
    </header>
  );
}

export function UsageSummary({
  rows,
  plan = null,
  now = new Date(),
}: {
  rows: UsageSummaryRow[];
  plan?: PlanId | null;
  now?: Date;
}) {
  const credit = rows.find((row) => row.kind === "catalog_call");
  const rest = rows.filter((row) => row.kind !== "catalog_call");
  const total = rest.reduce((sum, row) => sum + row.estimatedCostUsd, 0);
  const monthName = now.toLocaleString("en-US", {
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  });
  return (
    <section className="flex flex-col gap-3">
      <p className="text-muted-foreground text-xs">{monthName} (UTC)</p>
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {credit ? (
          <div
            className="col-span-2 flex min-w-0 flex-col gap-1 rounded-lg border border-border/60 p-3"
            data-testid="usage-catalog_call"
          >
            <span className="truncate text-muted-foreground text-xs">
              Catalog credit
            </span>
            <span className="font-semibold text-xl tabular-nums">
              {usd(credit.estimatedCostUsd)}
              <span className="ml-1 font-normal text-muted-foreground text-xs">
                of {usd(CATALOG_CREDIT_USD)}
              </span>
            </span>
            <span className="text-muted-foreground text-xs">
              {credit.quantity.toFixed(0)} calls. Included this month. Not a
              card charge. Forge and Reach share it.
            </span>
          </div>
        ) : null}
        {rest.map((row) => {
          const meta = LABELS[row.kind];
          const timed =
            row.kind === "browser_minute" || row.kind === "meeting_hour";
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
                {shownQuantity(row.kind, row.quantity, meta.digits)}
                {timed ? null : (
                  <span className="ml-1 font-normal text-muted-foreground text-xs">
                    {meta.unit}
                    {allowanceFor(row.kind, plan)
                      ? ` of ${allowanceFor(row.kind, plan)?.toLocaleString("en-US")}`
                      : ""}
                  </span>
                )}
              </span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {row.kind === "browser_minute"
                  ? "Debited from the plan's included hours."
                  : usd(row.estimatedCostUsd)}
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
