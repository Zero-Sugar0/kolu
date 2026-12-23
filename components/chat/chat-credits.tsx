// The chat credits left this billing period, and when they reset.
export function ChatCredits({
  left,
  resetsAt,
  total,
}: {
  left: number;
  // Null without a subscription: there is no billing cycle yet.
  resetsAt: Date | null;
  total: number;
}) {
  const share = total > 0 ? Math.min(100, Math.round((left / total) * 100)) : 0;
  const reset = resetsAt
    ? resetsAt.toLocaleDateString("en-US", {
        day: "numeric",
        month: "long",
        timeZone: "UTC",
        year: "numeric",
      })
    : null;
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-border/70 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-medium text-sm">Chat credits</h2>
        <p className="text-muted-foreground text-sm">
          {left.toLocaleString("en-US")} of {total.toLocaleString("en-US")} left
        </p>
      </div>
      <div
        aria-hidden="true"
        className="h-2 overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full bg-foreground" style={{ width: `${share}%` }} />
      </div>
      <p className="text-muted-foreground text-xs">
        {reset
          ? `Resets ${reset}, on your billing day. `
          : "Credits start when you subscribe. "}
        Cheap models use 1 credit a message, mid-tier 7, and premium 14. A
        mission step uses the credits of its model, the same as a message.
      </p>
    </section>
  );
}
