"use client";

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
import type {
  DashboardData,
  DashboardSeries,
  DashboardTable,
} from "@/lib/dashboard/types";

// The business dashboard in the chat. A compact card by default; the command center opens
// for the full view. Everything stays inside its border: charts scale to the width, and
// tables scroll sideways inside their own box, so the card never grows the page.

function Metrics({ data, columns }: { data: DashboardData; columns: string }) {
  return (
    <dl className={`grid gap-2 ${columns}`}>
      {data.metrics.map((metric) => (
        <div
          className="min-w-0 rounded-lg border border-border/60 bg-card px-3 py-2"
          key={`${metric.label}-${metric.value}`}
        >
          <dt className="truncate text-muted-foreground text-xs">
            {metric.label}
          </dt>
          <dd className="mt-0.5 break-words font-semibold text-lg tabular-nums leading-tight">
            {metric.value}
          </dd>
          {metric.hint ? (
            <p className="mt-0.5 truncate text-muted-foreground text-[11px]">
              {metric.hint}
            </p>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

function BarChart({ series }: { series: DashboardSeries }) {
  const values = series.points.map((point) => point.value);
  const bars = barGeometry(values);
  const total = values.reduce((sum, value) => sum + value, 0);
  return (
    <figure className="min-w-0">
      <figcaption className="mb-1 flex min-w-0 items-baseline justify-between gap-2 text-xs">
        <span className="truncate text-muted-foreground">{series.title}</span>
        <span className="shrink-0 tabular-nums text-muted-foreground">
          {total}
        </span>
      </figcaption>
      <svg
        aria-label={series.title}
        className="block h-auto w-full"
        preserveAspectRatio="none"
        role="img"
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
      >
        {bars.map((bar, index) => (
          <rect
            className="fill-foreground/80"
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
    <section className="min-w-0">
      <h4 className="mb-1 truncate font-medium text-xs">{table.title}</h4>
      {rows.length === 0 ? (
        <p className="text-muted-foreground text-xs">Nothing here yet.</p>
      ) : (
        <div className="min-w-0 overflow-x-auto rounded-lg border border-border/60">
          <table className="w-full min-w-max border-collapse text-xs">
            <thead>
              <tr className="border-border/60 border-b text-left text-muted-foreground">
                {table.columns.map((column) => (
                  <th className="px-2 py-1.5 font-medium" key={column}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => {
                // A fixed snapshot of rows that never reorders, so the row position is stable.
                const rowKey = `${table.title}-${rowIndex}`;
                return (
                  <tr
                    className="border-border/40 border-b last:border-0"
                    key={rowKey}
                  >
                    {row.map((cell, cellIndex) => (
                      <td
                        className="max-w-[18rem] px-2 py-1.5 align-top break-words"
                        key={`${table.columns[cellIndex] ?? "cell"}-${rowKey}`}
                      >
                        {cell}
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

export function DashboardCard({ data }: { data: DashboardData }) {
  const [open, setOpen] = useState(false);
  const openCenter = useCallback(() => setOpen(true), []);
  const [firstSeries] = data.series;
  const [firstTable] = data.tables;
  return (
    <div className="flex w-full min-w-0 max-w-full flex-col gap-3 overflow-hidden rounded-xl border bg-card p-3 sm:p-4">
      <header className="flex min-w-0 items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-medium text-sm">{data.title}</h3>
          <p className="truncate text-muted-foreground text-xs capitalize">
            {data.range}
          </p>
        </div>
        <Button onClick={openCenter} size="sm" type="button" variant="outline">
          Command center
        </Button>
      </header>

      {data.notice ? (
        <p className="min-w-0 break-words rounded-lg bg-muted/50 px-3 py-2 text-muted-foreground text-xs">
          {data.notice}
        </p>
      ) : null}

      {data.metrics.length > 0 ? (
        <Metrics
          columns="grid-cols-2 sm:grid-cols-4"
          data={{ ...data, metrics: data.metrics.slice(0, 4) }}
        />
      ) : null}

      {firstSeries ? <BarChart series={firstSeries} /> : null}
      {firstTable ? <DataTable limit={5} table={firstTable} /> : null}

      <Sheet onOpenChange={setOpen} open={open}>
        <SheetContent
          className="flex max-h-[90dvh] min-w-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-xl"
          side="bottom"
        >
          <SheetHeader className="border-border/60 border-b px-4 py-3 text-left">
            <SheetTitle className="truncate">{data.title}</SheetTitle>
            <SheetDescription className="truncate capitalize">
              {data.range} · updated{" "}
              {new Date(data.generatedAt).toLocaleString()}
            </SheetDescription>
          </SheetHeader>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-5 overflow-y-auto overflow-x-hidden p-4">
            {data.notice ? (
              <p className="break-words rounded-lg bg-muted/50 px-3 py-2 text-muted-foreground text-sm">
                {data.notice}
              </p>
            ) : null}
            <Metrics columns="grid-cols-2 md:grid-cols-4" data={data} />
            {data.series.map((series) => (
              <BarChart key={series.title} series={series} />
            ))}
            {data.tables.map((table) => (
              <DataTable key={table.title} table={table} />
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
