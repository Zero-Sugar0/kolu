import type { Alert, DayPoint, FeedItem } from "@/lib/admin/metrics";

// Shared look for the owner page. Plain server components, no client state.

const usd = new Intl.NumberFormat("en-US", {
  currency: "USD",
  maximumFractionDigits: 0,
  style: "currency",
});
const count = new Intl.NumberFormat("en-US");

export function money(value: number) {
  return usd.format(value);
}

export function number(value: number) {
  return count.format(value);
}

export function Panel({
  id,
  title,
  note,
  children,
  className = "",
}: {
  id?: string;
  title: string;
  note?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`min-w-0 scroll-mt-16 rounded-xl border border-border bg-card p-4 shadow-sm ${className}`}
      id={id}
    >
      <header className="mb-3 flex items-baseline justify-between gap-4">
        <h2 className="font-medium text-base">{title}</h2>
        {note ? (
          <div className="text-muted-foreground text-xs">{note}</div>
        ) : null}
      </header>
      {children}
    </section>
  );
}

export function Kpi({
  label,
  value,
  sub,
  tone = "neutral",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "neutral" | "good" | "bad";
}) {
  const subTone =
    tone === "good"
      ? "text-emerald-600 dark:text-emerald-400"
      : tone === "bad"
        ? "text-rose-600 dark:text-rose-400"
        : "text-muted-foreground";
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <p className="text-muted-foreground text-xs uppercase tracking-wide">
        {label}
      </p>
      <p className="mt-1.5 font-semibold text-2xl tabular-nums tracking-tight">
        {value}
      </p>
      {sub ? <p className={`mt-1 text-xs ${subTone}`}>{sub}</p> : null}
    </div>
  );
}

// Vertical bars for a day series. Hover (or tap) a bar for its exact value.
export function BarChart({
  points,
  label,
}: {
  points: DayPoint[];
  label: string;
}) {
  const width = 600;
  const height = 140;
  const gap = 3;
  const max = Math.max(1, ...points.map((p) => p.value));
  const barWidth = (width - gap * (points.length - 1)) / points.length;
  return (
    <div>
      <svg
        aria-label={label}
        className="h-40 w-full"
        preserveAspectRatio="none"
        role="img"
        viewBox={`0 0 ${width} ${height}`}
      >
        {points.map((p, i) => {
          const h = Math.max(
            p.value > 0 ? 3 : 0,
            (p.value / max) * (height - 6)
          );
          return (
            <rect
              className="fill-primary/80 transition-opacity hover:fill-primary"
              height={h}
              key={p.day}
              rx={2}
              width={barWidth}
              x={i * (barWidth + gap)}
              y={height - h}
            >
              <title>{`${p.day}: ${number(p.value)}`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="mt-2 flex justify-between text-muted-foreground text-xs">
        <span>{points[0]?.day}</span>
        <span>peak {number(max)}</span>
        <span>{points.at(-1)?.day}</span>
      </div>
    </div>
  );
}

export function Funnel({
  steps,
}: {
  steps: { label: string; count: number }[];
}) {
  const top = Math.max(1, steps[0]?.count ?? 1);
  return (
    <ol className="space-y-3">
      {steps.map((step, i) => {
        const pct = Math.round((step.count / top) * 100);
        const prev = i === 0 ? null : steps[i - 1];
        const drop =
          prev && prev.count > 0
            ? Math.round((1 - step.count / prev.count) * 100)
            : null;
        return (
          <li key={step.label}>
            <div className="mb-1 flex justify-between text-sm">
              <span>{step.label}</span>
              <span className="text-muted-foreground tabular-nums">
                {number(step.count)}
                {drop !== null && drop > 0 ? (
                  <span className="ml-2 text-rose-600 text-xs dark:text-rose-400">
                    −{drop}%
                  </span>
                ) : null}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${pct}%` }}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function heat(value: number | null) {
  if (value === null) {
    return "bg-muted text-muted-foreground";
  }
  if (value >= 40) {
    return "bg-emerald-500/80 text-white";
  }
  if (value >= 20) {
    return "bg-emerald-500/40";
  }
  if (value > 0) {
    return "bg-emerald-500/15";
  }
  return "bg-rose-500/15 text-rose-700 dark:text-rose-300";
}

const weekFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export function CohortTable({
  rows,
}: {
  rows: { week: Date; size: number; cells: (number | null)[] }[];
}) {
  if (rows.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        No sign-ups in the last 8 weeks yet.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[460px] border-separate border-spacing-1 text-sm">
        <thead>
          <tr className="text-left text-muted-foreground text-xs">
            <th className="px-2 py-1 font-normal">Week of</th>
            <th className="px-2 py-1 font-normal">Signed up</th>
            <th className="px-2 py-1 font-normal">Week 1</th>
            <th className="px-2 py-1 font-normal">Week 2</th>
            <th className="px-2 py-1 font-normal">Week 3</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.week.toISOString()}>
              <td className="px-2 py-1 text-muted-foreground tabular-nums">
                {weekFmt.format(row.week)}
              </td>
              <td className="px-2 py-1 tabular-nums">{number(row.size)}</td>
              {row.cells.map((cell, i) => (
                <td
                  className={`rounded-md px-2 py-1 text-center tabular-nums ${heat(cell)}`}
                  // biome-ignore lint/suspicious/noArrayIndexKey: fixed three-week columns
                  key={i}
                >
                  {cell === null ? "—" : `${cell}%`}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-muted-foreground text-xs">
        Share of each signup week that used the agent again in that week. Empty
        cells are weeks that have not finished yet.
      </p>
    </div>
  );
}

const levelStyle: Record<Alert["level"], string> = {
  critical: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
  info: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  warning: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
};

export function AlertList({ alerts }: { alerts: Alert[] }) {
  if (alerts.length === 0) {
    return (
      <p className="text-sm text-emerald-700 dark:text-emerald-300">
        Nothing needs attention right now.
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {alerts.map((a) => (
        <li
          className="flex items-start justify-between gap-4 rounded-xl border border-border p-3"
          key={a.id}
        >
          <div>
            <p className="font-medium text-sm">{a.title}</p>
            <p className="text-muted-foreground text-xs">{a.hint}</p>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 font-medium text-xs tabular-nums ${levelStyle[a.level]}`}
          >
            {number(a.count)}
          </span>
        </li>
      ))}
    </ul>
  );
}

const kindStyle: Record<FeedItem["kind"], string> = {
  call: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  failure: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
  signup: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
};

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  month: "short",
  timeZone: "UTC",
});

export function Feed({ items }: { items: FeedItem[] }) {
  if (items.length === 0) {
    return <p className="text-muted-foreground text-sm">No recent activity.</p>;
  }
  return (
    <ul className="divide-y divide-border">
      {items.map((item, i) => (
        <li
          className="flex items-center gap-3 py-2.5 text-sm"
          // biome-ignore lint/suspicious/noArrayIndexKey: feed is rebuilt each load
          key={`${item.kind}-${i}`}
        >
          <span
            className={`w-16 shrink-0 rounded-md px-2 py-0.5 text-center font-medium text-xs ${kindStyle[item.kind]}`}
          >
            {item.kind}
          </span>
          <span className="min-w-0 flex-1 truncate">
            <span className="text-muted-foreground">{item.who}</span>{" "}
            <span className="text-foreground/80">{item.detail}</span>
          </span>
          <time
            className="shrink-0 text-muted-foreground text-xs tabular-nums"
            dateTime={item.at.toISOString()}
          >
            {timeFmt.format(item.at)}
          </time>
        </li>
      ))}
    </ul>
  );
}

// Count per status, largest first. Shows a plain line when there is nothing yet.
export function GroupList({
  groups,
  empty = "Nothing yet",
}: {
  groups: { key: string; count: number }[];
  empty?: string;
}) {
  if (groups.length === 0) {
    return <p className="text-muted-foreground text-sm">{empty}</p>;
  }
  return (
    <ul className="divide-y divide-border text-sm">
      {groups.map((g) => (
        <li className="flex justify-between py-2" key={g.key}>
          <span>{g.key}</span>
          <span className="tabular-nums">{number(g.count)}</span>
        </li>
      ))}
    </ul>
  );
}

export function PlanCards({
  plans,
}: {
  plans: { id: string; name: string; count: number; priceUsd: number }[];
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {plans.map((p) => (
        <div className="rounded-xl border border-border p-4" key={p.id}>
          <p className="text-muted-foreground text-xs uppercase tracking-wide">
            {p.name} · {money(p.priceUsd)}/mo
          </p>
          <p className="mt-2 font-semibold text-2xl tabular-nums">
            {number(p.count)}
          </p>
          <p className="text-muted-foreground text-xs">
            {money(p.count * p.priceUsd)} a month
          </p>
        </div>
      ))}
    </div>
  );
}
