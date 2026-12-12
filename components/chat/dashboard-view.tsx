"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { barGeometry, CHART_HEIGHT, CHART_WIDTH } from "@/lib/dashboard/chart";
import {
  changeIsGood,
  changeLabel,
  sparklinePoints,
} from "@/lib/dashboard/format";
import {
  type DashboardData,
  type DashboardMetric,
  type DashboardRange,
  type DashboardSeries,
  type DashboardTable,
  SECTION_LABELS,
} from "@/lib/dashboard/types";

// The business dashboard in the web chat. A compact card by default, and a command center for
// the full view. Everything stays inside its border: charts scale to the width, tables scroll
// sideways inside their own box, and nothing grows the page. It only renders in the web chat.

const RANGE_LABEL: Record<DashboardRange, string> = {
  month: "Month",
  today: "Today",
  week: "Week",
};

function relativeAgo(iso: string, now: number): string {
  const seconds = Math.max(
    0,
    Math.round((now - new Date(iso).getTime()) / 1000)
  );
  if (seconds < 60) {
    return "just now";
  }
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `${minutes} min ago`;
  }
  return `${Math.round(minutes / 60)} h ago`;
}

function ChangePill({ metric }: { metric: DashboardMetric }) {
  if (metric.change === null && metric.sparkline.length === 0) {
    return null;
  }
  const good = changeIsGood(metric.change, metric.goodWhenUp);
  const tone =
    good === true
      ? "text-emerald-700 dark:text-emerald-400"
      : good === false
        ? "text-rose-700 dark:text-rose-400"
        : "text-muted-foreground";
  return (
    <span
      className={`shrink-0 whitespace-nowrap font-medium text-[11px] tabular-nums ${tone}`}
    >
      {changeLabel(metric.change)}
    </span>
  );
}

function Tile({ metric }: { metric: DashboardMetric }) {
  const line = sparklinePoints(metric.sparkline);
  return (
    <div className="flex min-w-0 flex-col justify-between gap-1 rounded-lg border border-border/60 bg-card px-3 py-2.5">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="min-w-0 truncate text-muted-foreground text-xs">
          {metric.label}
        </span>
        <ChangePill metric={metric} />
      </div>
      <p className="min-w-0 break-words font-semibold text-xl tabular-nums leading-tight">
        {metric.value}
      </p>
      {line ? (
        <svg
          aria-hidden="true"
          className="block h-7 w-full"
          preserveAspectRatio="none"
          viewBox="0 0 120 28"
        >
          <polyline
            className="fill-none stroke-foreground/60"
            points={line}
            strokeLinejoin="round"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ) : null}
      {metric.hint ? (
        <p className="min-w-0 truncate text-[11px] text-muted-foreground">
          {metric.hint}
        </p>
      ) : null}
    </div>
  );
}

function BarChart({ series }: { series: DashboardSeries }) {
  const values = series.points.map((point) => point.value);
  const bars = barGeometry(values);
  const total = values.reduce((sum, value) => sum + value, 0);
  return (
    <figure className="min-w-0 rounded-lg border border-border/60 p-3">
      <figcaption className="mb-2 flex min-w-0 items-baseline justify-between gap-2 text-xs">
        <span className="min-w-0 truncate text-muted-foreground">
          {series.title}
        </span>
        <span className="shrink-0 font-medium tabular-nums">{total}</span>
      </figcaption>
      {total === 0 ? (
        <p className="py-6 text-center text-muted-foreground text-xs">
          Nothing in this period yet.
        </p>
      ) : (
        <>
          <svg
            aria-label={series.title}
            className="block h-auto w-full"
            preserveAspectRatio="none"
            role="img"
            viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          >
            {bars.map((bar, index) => (
              <rect
                className="fill-foreground/75"
                height={bar.height}
                key={series.points[index].label}
                rx={2}
                width={bar.width}
                x={bar.x}
                y={bar.y}
              />
            ))}
          </svg>
          <div className="mt-1 flex min-w-0 justify-between gap-2 text-[10px] text-muted-foreground">
            <span className="truncate">{series.points[0]?.label}</span>
            <span className="truncate">{series.points.at(-1)?.label}</span>
          </div>
        </>
      )}
    </figure>
  );
}

function DataTable({
  table,
  limit,
}: {
  table: DashboardTable;
  limit?: number;
}) {
  const rows = limit ? table.rows.slice(0, limit) : table.rows;
  return (
    <section className="min-w-0 rounded-lg border border-border/60">
      <h4 className="border-border/60 border-b px-3 py-2 font-medium text-xs">
        {table.title}
      </h4>
      {rows.length === 0 ? (
        <p className="px-3 py-4 text-muted-foreground text-xs">
          Nothing here yet.
        </p>
      ) : (
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-max border-collapse text-xs">
            <thead>
              <tr className="border-border/60 border-b text-left text-muted-foreground">
                {table.columns.map((column) => (
                  <th className="px-3 py-1.5 font-medium" key={column}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => {
                const href = table.hrefs?.[rowIndex] ?? null;
                const rowKey = `${table.title}-${row.join("|")}`;
                return (
                  <tr
                    className="border-border/40 border-b last:border-0"
                    key={rowKey}
                  >
                    {row.map((cell, cellIndex) => (
                      <td
                        className="max-w-[16rem] px-3 py-1.5 align-top break-words"
                        key={`${rowKey}-${table.columns[cellIndex] ?? cellIndex}`}
                      >
                        {cellIndex === 0 && href ? (
                          <Link
                            className="underline-offset-2 hover:underline"
                            href={href}
                          >
                            {cell}
                          </Link>
                        ) : (
                          cell
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Skeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex w-full min-w-0 flex-col gap-3 rounded-xl border bg-card p-3 sm:p-4"
    >
      <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div
            className="h-20 animate-pulse rounded-lg bg-muted/60"
            key={item}
          />
        ))}
      </div>
      <div className="h-24 animate-pulse rounded-lg bg-muted/60" />
    </div>
  );
}

// Groups everything by section, so the command center reads as sections you can fold away.
function SectionBlock({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const toggle = useCallback(() => setOpen((value) => !value), []);
  return (
    <section className="min-w-0 rounded-xl border border-border/60">
      <button
        aria-expanded={open}
        className="flex w-full min-w-0 items-center justify-between gap-2 px-3 py-2.5 text-left font-medium text-sm"
        onClick={toggle}
        type="button"
      >
        <span className="min-w-0 truncate">{title}</span>
        <span
          aria-hidden="true"
          className="shrink-0 text-muted-foreground text-xs"
        >
          {open ? "Hide" : "Show"}
        </span>
      </button>
      {open ? (
        <div className="flex min-w-0 flex-col gap-3 border-border/60 border-t p-3">
          {children}
        </div>
      ) : null}
    </section>
  );
}

export function DashboardCard({ data: initial }: { data: DashboardData }) {
  const [data, setData] = useState(initial);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const openCenter = useCallback(() => setOpen(true), []);
  const closeCenter = useCallback((value: boolean) => setOpen(value), []);

  const load = useCallback(
    async (range: DashboardRange) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          range,
          sections: data.sections.join(","),
        });
        const response = await fetch(`/api/dashboard?${params.toString()}`);
        if (!response.ok) {
          throw new Error("The dashboard could not be refreshed.");
        }
        setData((await response.json()) as DashboardData);
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : "The dashboard could not be refreshed."
        );
      } finally {
        setLoading(false);
      }
    },
    [data.sections]
  );

  const refresh = useCallback(() => load(data.range), [data.range, load]);
  const onRangeClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const range = event.currentTarget.dataset.range as
        | DashboardRange
        | undefined;
      if (range) {
        load(range);
      }
    },
    [load]
  );

  if (loading && !data.generatedAt) {
    return <Skeleton />;
  }

  const [firstSeries, secondSeries] = data.series;
  const [firstTable] = data.tables;
  const now = Date.now();
  const tiles = data.metrics.slice(0, 4);

  return (
    <div className="flex w-full min-w-0 max-w-full flex-col gap-3 overflow-hidden rounded-xl border bg-card p-3 sm:p-4">
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-medium text-sm">{data.title}</h3>
          <p className="truncate text-muted-foreground text-xs">
            Updated {relativeAgo(data.generatedAt, now)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            aria-label="Refresh dashboard"
            disabled={loading}
            onClick={refresh}
            size="sm"
            type="button"
            variant="ghost"
          >
            {loading ? "…" : "Refresh"}
          </Button>
          <Button
            onClick={openCenter}
            size="sm"
            type="button"
            variant="outline"
          >
            Command center
          </Button>
        </div>
      </header>

      <fieldset className="flex min-w-0 gap-1">
        <legend className="sr-only">Period</legend>
        {(["today", "week", "month"] as DashboardRange[]).map((range) => (
          <button
            aria-pressed={data.range === range}
            className={`rounded-full px-3 py-1 text-xs transition-colors ${data.range === range ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted"}`}
            data-range={range}
            disabled={loading}
            key={range}
            onClick={onRangeClick}
            type="button"
          >
            {RANGE_LABEL[range]}
          </button>
        ))}
      </fieldset>

      {error ? (
        <p className="break-words text-rose-700 text-xs dark:text-rose-400">
          {error}
        </p>
      ) : null}
      {data.notice ? (
        <p className="min-w-0 break-words rounded-lg bg-muted/50 px-3 py-2 text-muted-foreground text-xs">
          {data.notice}
        </p>
      ) : null}

      {tiles.length > 0 ? (
        <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
          {tiles.map((metric) => (
            <Tile key={metric.label} metric={metric} />
          ))}
        </div>
      ) : null}

      {firstSeries ? <BarChart series={firstSeries} /> : null}
      {secondSeries ? <BarChart series={secondSeries} /> : null}
      {firstTable ? <DataTable limit={5} table={firstTable} /> : null}

      <Sheet onOpenChange={closeCenter} open={open}>
        <SheetContent
          className="flex max-h-[90dvh] min-w-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
          side="bottom"
        >
          <SheetHeader className="border-border/60 border-b px-4 py-3 text-left">
            <SheetTitle className="truncate">{data.title}</SheetTitle>
            <SheetDescription className="truncate">
              {RANGE_LABEL[data.range]} · updated{" "}
              {relativeAgo(data.generatedAt, now)}
            </SheetDescription>
          </SheetHeader>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto overflow-x-hidden p-4">
            {data.notice ? (
              <p className="break-words rounded-lg bg-muted/50 px-3 py-2 text-muted-foreground text-sm">
                {data.notice}
              </p>
            ) : null}
            <div className="grid min-w-0 grid-cols-2 gap-2 md:grid-cols-4">
              {data.metrics.map((metric) => (
                <Tile key={metric.label} metric={metric} />
              ))}
            </div>
            {data.sections.map((section) => {
              const series = data.series.filter(
                (item) => item.section === section
              );
              const tables = data.tables.filter(
                (item) => item.section === section
              );
              return (
                <SectionBlock key={section} title={SECTION_LABELS[section]}>
                  {series.map((item) => (
                    <BarChart key={item.title} series={item} />
                  ))}
                  {tables.map((item) => (
                    <DataTable key={item.title} table={item} />
                  ))}
                  {series.length === 0 && tables.length === 0 ? (
                    <p className="text-muted-foreground text-xs">
                      Nothing in this section for this period yet.
                    </p>
                  ) : null}
                </SectionBlock>
              );
            })}
            {data.tables
              .filter((item) => !item.section)
              .map((item) => (
                <DataTable key={item.title} table={item} />
              ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
