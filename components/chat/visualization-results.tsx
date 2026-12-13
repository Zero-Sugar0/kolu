"use client";

import type * as React from "react";
import { memo, useCallback, useId, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Funnel,
  FunnelChart,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  RadialBar,
  RadialBarChart,
  ReferenceLine,
  Sector,
  XAxis,
  YAxis,
} from "recharts";
import { MermaidDiagram } from "@/components/chat/mermaid-diagram";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  type ChartPoint,
  type ChartResultData,
  type ChartType,
  funnelIsDescending,
  isChartResult,
  radialRings,
  shareOf,
} from "@/lib/charts/chart-types";
import { summariseSeries } from "@/lib/dashboard/chart";

type DiagramResultData = { source: string; title: string };

const compactNumber = new Intl.NumberFormat("en", {
  maximumFractionDigits: 1,
  notation: "compact",
});
const exactNumber = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

// "%" sits against the number, other units get a space: 40% and 40 min.
function withUnit(text: string, unit?: string) {
  if (!unit) {
    return text;
  }
  return unit === "%" ? `${text}%` : `${text} ${unit}`;
}

const formatCompactAxis = (value: number) => compactNumber.format(value);
const formatCompactLabel = (value: unknown, unit?: string) =>
  withUnit(compactNumber.format(Number(value)), unit);

// Long category names are cut so axis labels do not collide. Tooltips show the full label.
function shortLabel(label: string) {
  return label.length > 16 ? `${label.slice(0, 15)}…` : label;
}

function seriesColor(index: number) {
  return `var(--chart-${(index % 5) + 1})`;
}

const LABEL_VALUES_UP_TO = 12;
const ANIMATION = {
  animationDuration: 900,
  animationEasing: "ease-out" as const,
};

// The part-of-whole and ring charts. They have a legend and a hover readout, not axes.
const PART_TYPES: ChartType[] = ["pie", "donut", "radial", "funnel"];

// Pie sectors grow slightly when hovered, so the one under the pointer is clear.
function ExpandedSector(props: React.ComponentProps<typeof Sector>) {
  return <Sector {...props} outerRadius={(props.outerRadius ?? 0) + 6} />;
}

// One row of the legend. Hover highlights the row and the readout above the chart.
const LegendRow = memo(function LegendRowView({
  active,
  color,
  index,
  label,
  onActivate,
  onRelease,
  share,
  unit,
  value,
}: {
  active: boolean;
  color: string;
  index: number;
  label: string;
  onActivate: (index: number) => void;
  onRelease: () => void;
  share: number;
  unit?: string;
  value: number;
}) {
  const activate = useCallback(() => onActivate(index), [index, onActivate]);
  return (
    <li>
      <button
        className={`grid w-full gap-1 rounded-md px-2 py-1 text-left transition-colors ${active ? "bg-muted/60" : ""}`}
        onBlur={onRelease}
        onFocus={activate}
        onMouseEnter={activate}
        onMouseLeave={onRelease}
        type="button"
      >
        <span className="flex items-center justify-between gap-3 text-sm">
          <span className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-full"
              style={{ background: color }}
            />
            <span className="truncate text-foreground">{label}</span>
          </span>
          <span className="shrink-0 text-muted-foreground tabular-nums">
            {withUnit(exactNumber.format(value), unit)}
            <span className="ml-2 font-medium text-foreground">{share}%</span>
          </span>
        </span>
        <span className="block h-1 w-full overflow-hidden rounded-full bg-muted">
          <span
            className="block h-full rounded-full transition-[width] duration-700 ease-out"
            style={{ background: color, width: `${share}%` }}
          />
        </span>
      </button>
    </li>
  );
});

// The readout in the middle of a donut: the hovered value, or the total when nothing is hovered.
function CentreReadout({
  active,
  label,
  total,
  unit,
  value,
}: {
  active: ChartPoint | null;
  label: string;
  total: number;
  unit?: string;
  value: number;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
      <span className="max-w-[7rem] truncate text-[11px] text-muted-foreground">
        {active === null ? label : active.label}
      </span>
      <span className="font-semibold text-xl tabular-nums">
        {withUnit(
          compactNumber.format(active === null ? total : active.value),
          unit
        )}
      </span>
      {active === null ? null : (
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {shareOf(active.value, value)}% of total
        </span>
      )}
    </div>
  );
}

export function ChartResult({ output }: { output: unknown }) {
  const [active, setActive] = useState<number | null>(null);
  const release = useCallback(() => setActive(null), []);
  const selectSlice = useCallback(
    (_: unknown, index: number) => setActive(index),
    []
  );
  const gradientId = useId();
  const unitOf = isChartResult(output) ? output.unit : undefined;
  const valueFormatter = useMemo(
    () => (value: unknown) =>
      withUnit(exactNumber.format(Number(value)), unitOf),
    [unitOf]
  );
  const labelFormatter = useMemo(
    () => (value: unknown) => formatCompactLabel(value, unitOf),
    [unitOf]
  );

  if (!isChartResult(output)) {
    return null;
  }
  const data: ChartResultData = output;
  const { chartType, points, unit } = data;
  const summary = summariseSeries(points);
  const { total } = summary;
  const config: ChartConfig = {
    value: { color: "var(--chart-1)", label: "Value" },
  };
  const isPart = PART_TYPES.includes(chartType);
  const showValueLabels = points.length <= LABEL_VALUES_UP_TO;
  const activePoint = active === null ? null : (points[active] ?? null);

  const axisTick = { fill: "var(--muted-foreground)", fontSize: 11 };
  const axes = [
    <CartesianGrid
      key="grid"
      stroke="var(--border)"
      strokeDasharray="3 4"
      vertical={false}
    />,
    <XAxis
      axisLine={false}
      dataKey="label"
      interval="preserveStartEnd"
      key="x"
      minTickGap={18}
      tick={axisTick}
      tickFormatter={shortLabel}
      tickLine={false}
      tickMargin={8}
    />,
    <YAxis
      axisLine={false}
      key="y"
      tick={axisTick}
      tickFormatter={formatCompactAxis}
      tickLine={false}
      tickMargin={6}
      width={56}
    />,
    <ChartTooltip
      content={<ChartTooltipContent formatter={valueFormatter} />}
      cursor={{ fill: "var(--muted)", fillOpacity: 0.5 }}
      key="tip"
    />,
  ];
  const averageLine = (
    <ReferenceLine
      ifOverflow="extendDomain"
      key="avg"
      label={{
        fill: "var(--muted-foreground)",
        fontSize: 11,
        position: "insideTopRight",
        value: `avg ${exactNumber.format(summary.average)}`,
      }}
      stroke="var(--muted-foreground)"
      strokeDasharray="4 4"
      y={summary.average}
    />
  );
  const valueLabels = showValueLabels ? (
    <LabelList
      dataKey="value"
      fill="var(--muted-foreground)"
      fontSize={11}
      formatter={labelFormatter}
      position="top"
    />
  ) : null;

  // Gradient fills for bars and areas. The defs live in their own tiny SVG, so the chart is untouched.
  const defs = (
    <svg aria-hidden className="absolute h-0 w-0" focusable="false">
      <defs>
        <linearGradient id={`${gradientId}-bar`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={1} />
          <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.45} />
        </linearGradient>
        <linearGradient id={`${gradientId}-area`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.45} />
          <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
        </linearGradient>
      </defs>
    </svg>
  );

  let chart: React.ReactElement;
  let height = "h-72";

  if (chartType === "bar") {
    chart = (
      <BarChart accessibilityLayer data={points} margin={{ right: 8, top: 18 }}>
        {axes}
        {averageLine}
        <Bar
          dataKey="value"
          fill={`url(#${gradientId}-bar)`}
          maxBarSize={56}
          radius={[8, 8, 0, 0]}
          {...ANIMATION}
        >
          {valueLabels}
        </Bar>
      </BarChart>
    );
  } else if (chartType === "horizontal_bar") {
    height = points.length > 8 ? "h-96" : "h-72";
    const longest = Math.min(
      160,
      Math.max(...points.map((point) => point.label.length)) * 7 + 12
    );
    chart = (
      <BarChart
        accessibilityLayer
        data={points}
        layout="vertical"
        margin={{ right: 24 }}
      >
        <CartesianGrid
          horizontal={false}
          stroke="var(--border)"
          strokeDasharray="3 4"
        />
        <XAxis
          axisLine={false}
          tick={axisTick}
          tickFormatter={formatCompactAxis}
          tickLine={false}
          type="number"
        />
        <YAxis
          axisLine={false}
          dataKey="label"
          tick={axisTick}
          tickFormatter={shortLabel}
          tickLine={false}
          type="category"
          width={longest}
        />
        <ChartTooltip
          content={<ChartTooltipContent formatter={valueFormatter} />}
          cursor={{ fill: "var(--muted)", fillOpacity: 0.5 }}
        />
        <Bar
          dataKey="value"
          fill={`url(#${gradientId}-bar)`}
          maxBarSize={22}
          radius={[0, 8, 8, 0]}
          {...ANIMATION}
        >
          {showValueLabels ? (
            <LabelList
              dataKey="value"
              fill="var(--muted-foreground)"
              fontSize={11}
              formatter={labelFormatter}
              position="right"
            />
          ) : null}
        </Bar>
      </BarChart>
    );
  } else if (chartType === "line") {
    chart = (
      <LineChart
        accessibilityLayer
        data={points}
        margin={{ right: 8, top: 18 }}
      >
        {axes}
        {averageLine}
        <Line
          activeDot={{ r: 6, stroke: "var(--card)", strokeWidth: 2 }}
          dataKey="value"
          dot={{ fill: "var(--chart-1)", r: 3.5, strokeWidth: 0 }}
          stroke="var(--chart-1)"
          strokeLinecap="round"
          strokeWidth={2.5}
          type="monotone"
          {...ANIMATION}
        >
          {valueLabels}
        </Line>
      </LineChart>
    );
  } else if (chartType === "area") {
    chart = (
      <AreaChart
        accessibilityLayer
        data={points}
        margin={{ right: 8, top: 18 }}
      >
        {axes}
        {averageLine}
        <Area
          activeDot={{ r: 6, stroke: "var(--card)", strokeWidth: 2 }}
          dataKey="value"
          fill={`url(#${gradientId}-area)`}
          stroke="var(--chart-1)"
          strokeWidth={2.5}
          type="monotone"
          {...ANIMATION}
        >
          {valueLabels}
        </Area>
      </AreaChart>
    );
  } else if (chartType === "radial") {
    height = "h-72";
    const rings = radialRings(points).map((point, index) => ({
      ...point,
      fill: seriesColor(index),
    }));
    chart = (
      <RadialBarChart
        cx="50%"
        cy="50%"
        data={rings}
        endAngle={-270}
        innerRadius="22%"
        outerRadius="96%"
        startAngle={90}
      >
        <RadialBar
          background={{ fill: "var(--muted)" }}
          cornerRadius={6}
          dataKey="value"
          {...ANIMATION}
        />
        <ChartTooltip
          content={<ChartTooltipContent formatter={valueFormatter} />}
        />
      </RadialBarChart>
    );
  } else if (chartType === "funnel") {
    height = "h-72";
    chart = (
      <FunnelChart accessibilityLayer>
        <ChartTooltip
          content={<ChartTooltipContent formatter={valueFormatter} />}
        />
        <Funnel
          dataKey="value"
          isAnimationActive
          nameKey="label"
          {...ANIMATION}
          data={points.map((point, index) => ({
            ...point,
            fill: seriesColor(index),
          }))}
        >
          <LabelList
            dataKey="label"
            fill="var(--foreground)"
            fontSize={11}
            position="right"
          />
        </Funnel>
      </FunnelChart>
    );
  } else {
    // Pie: a solid circle. Donut: a ring with the readout in the middle.
    const donut = chartType === "donut";
    height = "h-64";
    chart = (
      <PieChart accessibilityLayer>
        <ChartTooltip
          content={<ChartTooltipContent formatter={valueFormatter} />}
        />
        <Pie
          activeShape={ExpandedSector}
          data={points}
          dataKey="value"
          innerRadius={donut ? "62%" : 0}
          nameKey="label"
          onMouseEnter={selectSlice}
          onMouseLeave={release}
          outerRadius="92%"
          paddingAngle={donut ? 2 : 1}
          stroke="var(--card)"
          strokeWidth={2}
          {...ANIMATION}
        >
          {points.map((point, index) => (
            <Cell fill={seriesColor(index)} key={point.label} />
          ))}
        </Pie>
      </PieChart>
    );
  }

  const legend =
    isPart && chartType !== "funnel" ? (
      <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {points.map((point, index) => (
          <LegendRow
            active={active === index}
            color={seriesColor(index)}
            index={index}
            key={point.label}
            label={point.label}
            onActivate={setActive}
            onRelease={release}
            share={shareOf(point.value, total)}
            unit={unit}
            value={point.value}
          />
        ))}
      </ul>
    ) : null;

  const funnelNote =
    chartType === "funnel" && points.length > 1 ? (
      <p className="mt-2 text-xs text-muted-foreground">
        {funnelIsDescending(points)
          ? `${shareOf(points.at(-1)?.value ?? 0, points[0].value)}% of the first stage reaches the last.`
          : "Stages do not shrink step by step, so this is not a clean funnel."}
      </p>
    ) : null;

  return (
    <figure className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
      {defs}
      <figcaption className="mb-2 flex min-w-0 items-start justify-between gap-3">
        <span className="min-w-0 truncate font-semibold text-foreground text-sm">
          {data.title}
        </span>
        <span className="shrink-0 rounded-full bg-muted/60 px-2 py-0.5 text-[11px] text-muted-foreground capitalize">
          {chartType.replace("_", " ")}
        </span>
      </figcaption>
      <div className="relative">
        <ChartContainer
          className={`${height} aspect-auto w-full min-w-0`}
          config={config}
        >
          {chart}
        </ChartContainer>
        {chartType === "donut" ? (
          <CentreReadout
            active={activePoint}
            label="Total"
            total={total}
            unit={unit}
            value={total}
          />
        ) : null}
      </div>
      {legend}
      {funnelNote}
      {!isPart && points.length > 1 ? (
        <footer className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-border/60 border-t pt-2 text-[11px] text-muted-foreground tabular-nums">
          <span>Total {withUnit(exactNumber.format(total), unit)}</span>
          <span>
            Average {withUnit(exactNumber.format(summary.average), unit)}
          </span>
          {summary.peak ? (
            <span>
              Peak {summary.peak.label} (
              {withUnit(exactNumber.format(summary.peak.value), unit)})
            </span>
          ) : null}
        </footer>
      ) : null}
    </figure>
  );
}

export function DiagramResult({ output }: { output: unknown }) {
  if (
    !output ||
    typeof output !== "object" ||
    typeof (output as DiagramResultData).source !== "string" ||
    typeof (output as DiagramResultData).title !== "string"
  ) {
    return null;
  }
  const diagram = output as DiagramResultData;
  return <MermaidDiagram source={diagram.source} title={diagram.title} />;
}
