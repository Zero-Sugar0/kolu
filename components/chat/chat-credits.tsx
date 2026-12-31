import { CreditActions } from "@/components/chat/credit-actions";
import { formatUsageDate } from "@/lib/usage/format-date";

// The chat credits left this billing period, and when they reset.
export function ChatCredits({
  left,
  packs = [],
  planLeft,
  resetsAt,
  timeZone = null,
  topUpLeft = 0,
  total,
}: {
  left: number;
  packs?: { credits: number; id: string }[];
  planLeft?: number;
  // Null without a subscription: there is no billing cycle yet.
  resetsAt: Date | null;
  timeZone?: string | null;
  topUpLeft?: number;
  total: number;
}) {
  const planRemaining = planLeft ?? left;
  const share =
    total > 0 ? Math.min(100, Math.round((planRemaining / total) * 100)) : 0;
  const reset = resetsAt ? formatUsageDate(resetsAt, timeZone) : null;
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-border/70 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-medium text-sm">Chat credits</h2>
        <p className="text-muted-foreground text-sm">
          {planRemaining.toLocaleString("en-US")} of{" "}
          {total.toLocaleString("en-US")} plan credits left
        </p>
      </div>
      <div
        aria-hidden="true"
        className="h-2 overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full bg-foreground" style={{ width: `${share}%` }} />
      </div>
      {topUpLeft > 0 ? (
        <p className="text-sm">
          {topUpLeft.toLocaleString("en-US")} prepaid credits left
        </p>
      ) : null}
      <p className="text-muted-foreground text-xs">
        {reset
          ? `Resets ${reset}, on your billing day. `
          : "Credits start when you subscribe. "}
        Cheap models use 1 credit a message, mid-tier 7, premium 14, and
        frontier 27. A mission step uses the credits of its model, the same as a
        message.
      </p>
      {packs.length > 0 || total > 0 ? <CreditActions packs={packs} /> : null}
    </section>
  );
}
