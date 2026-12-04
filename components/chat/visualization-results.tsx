"use client";

import { cjk } from "@streamdown/cjk";
import { code } from "@streamdown/code";
import { math } from "@streamdown/math";
import { mermaid } from "@streamdown/mermaid";
import type * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import { Streamdown } from "streamdown";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

const streamdownPlugins = { cjk, code, math, mermaid };

type ChartPoint = { label: string; value: number };
type ChartResultData = {
  chartType: "bar" | "line" | "area" | "pie";
  points: ChartPoint[];
  title: string;
};
type DiagramResultData = { source: string; title: string };

function isChartResult(value: unknown): value is ChartResultData {
  if (!value || typeof value !== "object") {
    return false;
  }
  const result = value as Partial<ChartResultData>;
  return (
    ["bar", "line", "area", "pie"].includes(result.chartType ?? "") &&
    typeof result.title === "string" &&
    Array.isArray(result.points) &&
    result.points.every(
      (point) =>
        point &&
        typeof point.label === "string" &&
        typeof point.value === "number" &&
        Number.isFinite(point.value)
    )
  );
}

const compactNumber = new Intl.NumberFormat("en", {
  maximumFractionDigits: 1,
  notation: "compact",
});
const exactNumber = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

// Long category names are cut so axis labels do not collide. The tooltip
// still shows the full label.
function shortLabel(label: string) {
  return label.length > 16 ? `${label.slice(0, 15)}…` : label;
}

function seriesColor(index: number) {
  return `var(--chart-${(index % 5) + 1})`;
}

const LABEL_VALUES_UP_TO = 12;

const formatCompactAxis = (value: number) => compactNumber.format(value);
const formatCompactLabel = (value: unknown) =>
  compactNumber.format(Number(value));

export function ChartResult({ output }: { output: unknown }) {
  if (!isChartResult(output)) {
    return null;
  }

  const config: ChartConfig = {
    value: { color: "var(--chart-1)", label: "Value" },
  };
  const { points } = output;
  const showValueLabels = points.length <= LABEL_VALUES_UP_TO;

  const cartesianAxes = [
    <CartesianGrid key="grid" strokeDasharray="3 3" vertical={false} />,
    <XAxis
      axisLine={false}
      dataKey="label"
      interval="preserveStartEnd"
      key="x"
      minTickGap={18}
      tickFormatter={shortLabel}
      tickLine={false}
      tickMargin={8}
    />,
    <YAxis
      axisLine={false}
      key="y"
      tickFormatter={formatCompactAxis}
      tickLine={false}
      tickMargin={6}
      width={56}
    />,
    <ChartTooltip content={<ChartTooltipContent />} key="tip" />,
  ];

  const valueLabels = showValueLabels ? (
    <LabelList
      dataKey="value"
      fill="var(--muted-foreground)"
      fontSize={11}
      formatter={formatCompactLabel}
      position="top"
    />
  ) : null;

  let chart: React.ReactElement;
  let height = "h-72";
  if (output.chartType === "bar") {
    chart = (
      <BarChart accessibilityLayer data={points} margin={{ top: 16 }}>
        {cartesianAxes}
        <Bar
          dataKey="value"
          fill="var(--color-value)"
          maxBarSize={56}
          radius={[6, 6, 0, 0]}
        >
          {valueLabels}
        </Bar>
      </BarChart>
    );
  } else if (output.chartType === "line") {
    chart = (
      <LineChart accessibilityLayer data={points} margin={{ top: 16 }}>
        {cartesianAxes}
        <Line
          activeDot={{ r: 5 }}
          dataKey="value"
          dot={{ fill: "var(--color-value)", r: 3.5, strokeWidth: 0 }}
          stroke="var(--color-value)"
          strokeWidth={2.5}
          type="monotone"
        >
          {valueLabels}
        </Line>
      </LineChart>
    );
  } else if (output.chartType === "area") {
    chart = (
      <AreaChart accessibilityLayer data={points} margin={{ top: 16 }}>
        {cartesianAxes}
        <Area
          activeDot={{ r: 5 }}
          dataKey="value"
          fill="var(--color-value)"
          fillOpacity={0.18}
          stroke="var(--color-value)"
          strokeWidth={2.5}
          type="monotone"
        >
          {valueLabels}
        </Area>
      </AreaChart>
    );
  } else {
    height = "h-64";
    chart = (
      <PieChart accessibilityLayer>
        <ChartTooltip content={<ChartTooltipContent />} />
        <Pie
          data={points}
          dataKey="value"
          innerRadius="55%"
          nameKey="label"
          outerRadius="92%"
          paddingAngle={2}
          stroke="none"
        >
          {points.map((point, index) => (
            <Cell fill={seriesColor(index)} key={point.label} />
          ))}
        </Pie>
      </PieChart>
    );
  }

  const total = points.reduce((sum, point) => sum + point.value, 0);

  return (
    <figure className="w-full max-w-2xl overflow-hidden rounded-xl border border-border/60 bg-card p-4">
      <figcaption className="mb-3 text-sm font-semibold text-foreground">
        {output.title}
      </figcaption>
      <ChartContainer
        className={`${height} w-full min-w-0 aspect-auto`}
        config={config}
      >
        {chart}
      </ChartContainer>
      {output.chartType === "pie" ? (
        <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
          {points.map((point, index) => (
            <li
              className="flex items-center justify-between gap-3"
              key={point.label}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: seriesColor(index) }}
                />
                <span className="truncate text-foreground">{point.label}</span>
              </span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {total > 0
                  ? `${exactNumber.format((point.value / total) * 100)}%`
                  : exactNumber.format(point.value)}
              </span>
            </li>
          ))}
        </ul>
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

  return (
    <figure className="w-full max-w-2xl overflow-hidden rounded-xl border border-border/60 bg-card p-4">
      <figcaption className="mb-3 text-sm font-semibold text-foreground">
        {diagram.title}
      </figcaption>
      <div className="min-w-0 overflow-x-auto rounded-lg bg-background p-3">
        <Streamdown plugins={streamdownPlugins}>
          {`\`\`\`mermaid\n${diagram.source}\n\`\`\``}
        </Streamdown>
      </div>
    </figure>
  );
}
