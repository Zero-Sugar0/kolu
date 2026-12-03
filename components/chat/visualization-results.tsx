"use client";

import { cjk } from "@streamdown/cjk";
import { code } from "@streamdown/code";
import { math } from "@streamdown/math";
import { mermaid } from "@streamdown/mermaid";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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

export function ChartResult({ output }: { output: unknown }) {
  if (!isChartResult(output)) {
    return null;
  }

  const config: ChartConfig = {
    value: { color: "var(--chart-1)", label: "Value" },
  };
  const chart = (
    <ChartContainer className="h-64 w-full aspect-auto" config={config}>
      {output.chartType === "bar" ? (
        <BarChart accessibilityLayer data={output.points}>
          <CartesianGrid vertical={false} />
          <XAxis axisLine={false} dataKey="label" tickLine={false} />
          <YAxis axisLine={false} tickLine={false} width={36} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Bar dataKey="value" fill="var(--color-value)" radius={5} />
        </BarChart>
      ) : output.chartType === "line" ? (
        <LineChart accessibilityLayer data={output.points}>
          <CartesianGrid vertical={false} />
          <XAxis axisLine={false} dataKey="label" tickLine={false} />
          <YAxis axisLine={false} tickLine={false} width={36} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Line
            dataKey="value"
            dot
            stroke="var(--color-value)"
            strokeWidth={2.5}
            type="monotone"
          />
        </LineChart>
      ) : output.chartType === "area" ? (
        <AreaChart accessibilityLayer data={output.points}>
          <CartesianGrid vertical={false} />
          <XAxis axisLine={false} dataKey="label" tickLine={false} />
          <YAxis axisLine={false} tickLine={false} width={36} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Area
            dataKey="value"
            fill="var(--color-value)"
            fillOpacity={0.2}
            stroke="var(--color-value)"
            strokeWidth={2.5}
            type="monotone"
          />
        </AreaChart>
      ) : (
        <PieChart accessibilityLayer>
          <ChartTooltip content={<ChartTooltipContent />} />
          <Pie
            data={output.points}
            dataKey="value"
            nameKey="label"
            outerRadius="82%"
          >
            {output.points.map((point, index) => (
              <Cell
                fill={`var(--chart-${(index % 5) + 1})`}
                key={point.label}
              />
            ))}
          </Pie>
        </PieChart>
      )}
    </ChartContainer>
  );

  return (
    <figure className="w-full max-w-2xl overflow-hidden rounded-xl border border-border/60 bg-card p-4">
      <figcaption className="mb-3 text-sm font-semibold text-foreground">
        {output.title}
      </figcaption>
      {chart}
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
