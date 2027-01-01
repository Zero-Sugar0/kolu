import { CreditActions } from "@/components/chat/credit-actions";
import { TIER_CREDITS } from "@/lib/billing/credit-rules";
import { usageShareTone } from "@/lib/ui/accents";
import { formatUsageDate } from "@/lib/usage/format-date";
import { cn } from "@/lib/utils";

const TIER_ROWS = [
  { credits: TIER_CREDITS.cheap, label: "Cheap models" },
  { credits: TIER_CREDITS.mid, label: "Mid-tier models" },
  { credits: TIER_CREDITS.premium, label: "Premium models" },
  { credits: TIER_CREDITS.frontier, label: "Frontier models" },
] as const;

// One chat-credit card: used, remaining, projected pace, and the model-tier costs.
export function ChatCredits({
  left,
  packs = [],
  planLeft,
  projection,
  resetsAt,
  timeZone = null,
  topUpLeft = 0,
  total,
  used,
}: {
  left: number;
  packs?: { credits: number; id: string }[];
  planLeft?: number;
  projection?: string | null;
  // Null without a subscription: there is no billing cycle yet.
  resetsAt: Date | null;
  timeZone?: string | null;
  topUpLeft?: number;
  total: number;
  used: number;
}) {
  const planRemaining = planLeft ?? left;
  const share = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
  const reset = resetsAt ? formatUsageDate(resetsAt, timeZone) : null;
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border/70 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-medium text-sm">Chat credits</h2>
        <p className="text-muted-foreground text-sm">
          {used.toLocaleString("en-US")} used ·{" "}
          {planRemaining.toLocaleString("en-US")} of{" "}
          {total.toLocaleString("en-US")} left
        </p>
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
      {share >= 80 ? (
        <p
          className={cn(
            "rounded-lg px-3 py-2 text-sm ring-1",
            share >= 100
              ? "bg-rose-500/10 text-rose-800 ring-rose-500/20 dark:text-rose-300"
              : "bg-amber-500/10 text-amber-800 ring-amber-500/20 dark:text-amber-300"
          )}
        >
          {share >= 100
            ? "Plan chat credits are used up this cycle."
            : "Plan chat credits are at 80% this cycle."}
        </p>
      ) : null}
      {projection ? (
        <p className="text-muted-foreground text-xs">{projection}</p>
      ) : null}
      {topUpLeft > 0 ? (
        <p className="text-sm">
          {topUpLeft.toLocaleString("en-US")} prepaid credits left
        </p>
      ) : null}
      <ul className="grid gap-1 text-muted-foreground text-xs sm:grid-cols-2">
        {TIER_ROWS.map((row) => (
          <li key={row.label}>
            {row.label}: {row.credits} credit{row.credits === 1 ? "" : "s"} a
            message
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground text-xs">
        {reset
          ? `Resets ${reset}, on your billing day. `
          : "Credits start when you subscribe. "}
        A mission step uses the credits of its model, the same as a message.
      </p>
      {packs.length > 0 || total > 0 ? <CreditActions packs={packs} /> : null}
    </section>
  );
}
