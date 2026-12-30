"use client";

import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { memo, useCallback, useEffect, useState } from "react";
import { DashboardBlocks } from "@/components/chat/dashboard-blocks";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  barGeometry,
  CHART_HEIGHT,
  CHART_WIDTH,
  summariseSeries,
} from "@/lib/dashboard/chart";
import { toneClasses } from "@/lib/dashboard/tone";
import type {
  DashboardData,
  DashboardMetric,
  DashboardSeries,
  DashboardTable,
} from "@/lib/dashboard/types";

// The business dashboard in the chat. A compact card by default; the command center opens
// for the full view. Everything stays inside its border: charts scale to the width, and
// tables scroll sideways inside their own box, so the card never grows the page. Colour
// comes from each item's tone. Motion respects the reader's reduce-motion setting.

// How many table rows the card shows before "Show all".
const CARD_TABLE_ROWS = 5;

function usePrefersMotion(): boolean {
  const [motion, setMotion] = useState(true);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setMotion(!query.matches);
    const update = () => setMotion(!query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return motion;
}

function Metrics({
  columns,
  metrics,
}: {
  columns: string;
  metrics: DashboardMetric[];
}) {
  return (
    <dl className={`grid gap-2 ${columns}`}>
      {metrics.map((metric) => {
        const tone = toneClasses(metric.tone);
        const coloured = Boolean(metric.tone && metric.tone !== "neutral");
        return (
          <div
            className={`group min-w-0 rounded-lg border px-3 py-2 transition-[transform,box-shadow] hover:shadow-sm motion-safe:duration-200 motion-safe:hover:-translate-y-0.5 ${tone.border} ${tone.tint}`}
            key={`${metric.label}-${metric.value}`}
          >
            <dt className="flex min-w-0 items-center gap-1.5 text-muted-foreground text-xs">
              <span
                aria-hidden="true"
                className={`size-1.5 shrink-0 rounded-full ${tone.dot}`}
              />
              <span className="truncate">{metric.label}</span>
            </dt>
            <dd
              className={`mt-0.5 break-words font-semibold text-lg tabular-nums leading-tight ${coloured ? tone.text : ""}`}
            >
              {metric.value}
            </dd>
            {metric.hint ? (
              <p className="mt-0.5 truncate text-muted-foreground text-[11px]">
                {metric.hint}
              </p>
            ) : null}
          </div>
        );
      })}
    </dl>
  );
}

// One bar. Its handlers are stable, so hovering re-renders only the bars that change.
const ChartBar = memo(function ChartBarView({
  bar,
  dimmed,
  emphasised,
  grown,
  index,
  label,
  motion,
  onActivate,
  onRelease,
  toneBar,
  toneSoft,
  value,
}: {
  bar: { height: number; width: number; x: number; y: number };
  dimmed: boolean;
  emphasised: boolean;
  grown: boolean;
  index: number;
  label: string;
  motion: boolean;
  onActivate: (index: number) => void;
  onRelease: () => void;
  toneBar: string;
  toneSoft: string;
  value: number;
}) {
  const activate = useCallback(() => onActivate(index), [index, onActivate]);
  return (
    // biome-ignore lint/a11y/useSemanticElements: a button element cannot sit inside an SVG chart, so the bar carries the button role for keyboard and screen-reader users
    <rect
      aria-label={`${label}: ${value}`}
      className={`cursor-pointer outline-none transition-[opacity,transform] duration-300 ${
        emphasised ? toneBar : toneSoft
      } ${dimmed ? "opacity-60" : ""} focus-visible:stroke-2 focus-visible:stroke-ring`}
      height={bar.height}
      onBlur={onRelease}
      onFocus={activate}
      onMouseEnter={activate}
      onMouseLeave={onRelease}
      role="button"
      rx={2}
      style={{
        transform: grown ? "scaleY(1)" : "scaleY(0)",
        transformBox: "fill-box",
        transformOrigin: "bottom",
        transitionDelay: motion ? `${index * 25}ms` : undefined,
      }}
      tabIndex={0}
      width={bar.width}
      x={bar.x}
      y={bar.y}
    />
  );
});

function BarChart({ series }: { series: DashboardSeries }) {
  const motion = usePrefersMotion();
  const [grown, setGrown] = useState(!motion);
  const [active, setActive] = useState<number | null>(null);
  const points = Array.isArray(series.points) ? series.points : [];
  const values = points.map((point) => point.value);
  const bars = barGeometry(values);
  const summary = summariseSeries(points);
  const tone = toneClasses(series.tone);
  const peakIndex = summary.peak?.index ?? -1;

  // Bars grow in on first paint. With reduce-motion they are drawn at full height.
  useEffect(() => {
    if (!motion) {
      return;
    }
    const frame = window.requestAnimationFrame(() => setGrown(true));
    return () => window.cancelAnimationFrame(frame);
  }, [motion]);

  const releaseActive = useCallback(() => setActive(null), []);
  const activePoint = active === null ? null : points[active];
  const bubbleLeft =
    active === null
      ? 0
      : ((bars[active].x + bars[active].width / 2) / CHART_WIDTH) * 100;

  return (
    <figure className="min-w-0">
      <figcaption className="mb-1 flex min-w-0 items-baseline justify-between gap-2 text-xs">
        <span className="flex min-w-0 items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`size-1.5 shrink-0 rounded-full ${tone.dot}`}
          />
          <span className="truncate text-muted-foreground">{series.title}</span>
        </span>
        <span className={`shrink-0 font-medium tabular-nums ${tone.text}`}>
          {summary.total}
        </span>
      </figcaption>

      <div className="relative">
        {activePoint ? (
          <div
            className="pointer-events-none absolute -top-7 z-10 -translate-x-1/2 whitespace-nowrap rounded-md border border-border/60 bg-popover px-2 py-0.5 text-[11px] shadow-sm"
            role="status"
            style={{ left: `${Math.min(92, Math.max(8, bubbleLeft))}%` }}
          >
            <span className="text-muted-foreground">{activePoint.label}</span>{" "}
            <span className={`font-semibold tabular-nums ${tone.text}`}>
              {activePoint.value}
            </span>
          </div>
        ) : null}
        <svg
          aria-label={series.title}
          className="block h-auto w-full overflow-visible"
          preserveAspectRatio="none"
          role="img"
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        >
          {bars.map((bar, index) => {
            const point = points[index];
            return (
              <ChartBar
                bar={bar}
                dimmed={active !== null && active !== index}
                emphasised={
                  active === index || (active === null && index === peakIndex)
                }
                grown={grown}
                index={index}
                key={point?.label ?? index}
                label={point?.label ?? ""}
                motion={motion}
                onActivate={setActive}
                onRelease={releaseActive}
                toneBar={tone.bar}
                toneSoft={tone.barSoft}
                value={point?.value ?? 0}
              />
            );
          })}
        </svg>
      </div>

      <div className="mt-1 flex min-w-0 justify-between gap-2 text-[10px] text-muted-foreground">
        <span className="truncate">{points[0]?.label}</span>
        <span className="truncate">{points.at(-1)?.label}</span>
      </div>
      <p className="mt-1.5 flex min-w-0 flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums">
        <span>Avg {summary.average}</span>
        {summary.peak ? (
          <span>
            Peak {summary.peak.label} ({summary.peak.value})
          </span>
        ) : null}
      </p>
    </figure>
  );
}

function SeriesSwitch({
  active,
  onChange,
  series,
}: {
  active: number;
  onChange: (index: number) => void;
  series: DashboardSeries[];
}) {
  return (
    <fieldset className="flex min-w-0 flex-wrap gap-1.5">
      <legend className="sr-only">Chart</legend>
      {series.map((item, index) => {
        const tone = toneClasses(item.tone);
        const selected = index === active;
        return (
          <SeriesButton
            index={index}
            key={item.title}
            onChange={onChange}
            selected={selected}
            tone={tone}
          >
            {item.label}
          </SeriesButton>
        );
      })}
    </fieldset>
  );
}

const SeriesButton = memo(function SeriesButtonView({
  children,
  index,
  onChange,
  selected,
  tone,
}: {
  children: string;
  index: number;
  onChange: (index: number) => void;
  selected: boolean;
  tone: ReturnType<typeof toneClasses>;
}) {
  const choose = useCallback(() => onChange(index), [index, onChange]);
  return (
    <button
      aria-pressed={selected}
      className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs transition-colors ${
        selected
          ? `${tone.border} ${tone.tint} ${tone.text}`
          : "border-border/60 text-muted-foreground hover:bg-muted/50"
      }`}
      onClick={choose}
      type="button"
    >
      <span
        aria-hidden="true"
        className={`size-1.5 rounded-full ${tone.dot}`}
      />
      {children}
    </button>
  );
});

function DataTable({
  limit,
  table,
}: {
  limit?: number;
  table: DashboardTable;
}) {
  const [expanded, setExpanded] = useState(false);
  const toggle = useCallback(() => setExpanded((value) => !value), []);
  const tone = toneClasses(table.tone);
  const rows = Array.isArray(table.rows) ? table.rows : [];
  const columns = Array.isArray(table.columns) ? table.columns : [];
  const shown = limit && !expanded ? rows.slice(0, limit) : rows;
  const hidden = rows.length - shown.length;
  return (
    <section className="min-w-0">
      <h4 className="mb-1 flex min-w-0 items-center gap-1.5 font-medium text-xs">
        <span
          aria-hidden="true"
          className={`size-1.5 shrink-0 rounded-full ${tone.dot}`}
        />
        <span className="truncate">{table.title}</span>
        <span className="shrink-0 font-normal text-muted-foreground tabular-nums">
          {rows.length}
        </span>
      </h4>
      {rows.length === 0 ? (
        <p className="text-muted-foreground text-xs">Nothing here yet.</p>
      ) : (
        <div
          className={`min-w-0 overflow-x-auto rounded-lg border ${tone.border}`}
        >
          <table className="w-full min-w-max border-collapse text-xs">
            <thead className={tone.tint}>
              <tr className="border-border/60 border-b text-left text-muted-foreground">
                {columns.map((column) => (
                  <th className="px-2 py-1.5 font-medium" key={column}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((row, rowIndex) => {
                // A fixed snapshot of rows that never reorders, so the row position is stable.
                const rowKey = `${table.title}-${rowIndex}`;
                return (
                  <tr
                    className="border-border/40 border-b transition-colors last:border-0 hover:bg-muted/40"
                    key={rowKey}
                  >
                    {(Array.isArray(row) ? row : []).map((cell, cellIndex) => (
                      <td
                        className="max-w-[18rem] px-2 py-1.5 align-top break-words"
                        key={`${columns[cellIndex] ?? "cell"}-${rowKey}`}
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
      {limit && rows.length > limit ? (
        <button
          className="mt-1.5 inline-flex min-h-8 items-center gap-1 font-medium text-primary text-xs hover:underline"
          onClick={toggle}
          type="button"
        >
          {expanded ? (
            <>
              <ChevronUpIcon aria-hidden="true" className="size-3.5" /> Show
              fewer
            </>
          ) : (
            <>
              <ChevronDownIcon aria-hidden="true" className="size-3.5" /> Show
              all {rows.length} ({hidden} more)
            </>
          )}
        </button>
      ) : null}
    </section>
  );
}

export function DashboardCard({ data }: { data: DashboardData }) {
  const [open, setOpen] = useState(false);
  const openCenter = useCallback(() => setOpen(true), []);
  const [chart, setChart] = useState(0);
  const tables = Array.isArray(data.tables) ? data.tables : [];
  const seriesList = Array.isArray(data.series) ? data.series : [];
  const metrics = Array.isArray(data.metrics) ? data.metrics : [];
  const [firstTable] = tables;
  const currentSeries = seriesList[chart] ?? seriesList[0];
  const tone = toneClasses(currentSeries?.tone ?? firstTable?.tone);
  // The card shows the attention list and the first trend; the command center shows every block.
  const cardBlocks = (data.blocks ?? [])
    .filter((block) => block.kind === "attention" || block.kind === "trend")
    .slice(0, 2);

  return (
    <div className="flex w-full min-w-0 max-w-full flex-col gap-3 overflow-hidden rounded-xl border bg-card p-3 sm:p-4">
      <header className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className={`h-8 w-1 shrink-0 rounded-full ${tone.dot}`}
          />
          <div className="min-w-0">
            <h3 className="truncate font-medium text-sm">{data.title}</h3>
            <p className="truncate text-muted-foreground text-xs capitalize">
              {data.range}
            </p>
          </div>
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

      {metrics.length > 0 ? (
        <Metrics
          columns="grid-cols-2 sm:grid-cols-4"
          metrics={metrics.slice(0, 4)}
        />
      ) : null}

      {cardBlocks.length > 0 ? <DashboardBlocks blocks={cardBlocks} /> : null}
      {currentSeries ? (
        <>
          {seriesList.length > 1 ? (
            <SeriesSwitch
              active={chart}
              onChange={setChart}
              series={seriesList}
            />
          ) : null}
          <BarChart series={currentSeries} />
        </>
      ) : null}
      {firstTable ? (
        <DataTable limit={CARD_TABLE_ROWS} table={firstTable} />
      ) : null}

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
            <Metrics columns="grid-cols-2 md:grid-cols-4" metrics={metrics} />
            {data.blocks && data.blocks.length > 0 ? (
              <DashboardBlocks blocks={data.blocks} />
            ) : null}
            {seriesList.map((series) => (
              <BarChart key={series.title} series={series} />
            ))}
            {tables.map((table) => (
              <DataTable key={table.title} table={table} />
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
