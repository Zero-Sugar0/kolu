import { tool } from "ai";
import { z } from "zod";
import { CHART_TYPES } from "@/lib/charts/chart-types";

const chartPointSchema = z.object({
  label: z.string().min(1).max(80),
  value: z.number().finite(),
});

export const renderChart = tool({
  description:
    "Render a polished, interactive chart in the conversation from labeled numeric data. Choose the type by what the data says: bar for comparing categories, horizontal_bar when labels are long or there are many, line or area for change over time (area for volume), pie or donut for parts of a whole, radial for each item's progress or share of the largest, funnel for stages that shrink step by step (for example leads to won). Add a unit (such as min, $ or %) when the values have one.",
  execute: async ({ chartType, points, title, unit }) => ({
    chartType,
    points,
    title,
    type: "chart" as const,
    unit,
  }),
  inputSchema: z.object({
    chartType: z.enum(CHART_TYPES),
    points: z
      .array(chartPointSchema)
      .min(1)
      .max(40)
      .refine(
        (points) =>
          new Set(points.map((point) => point.label)).size === points.length,
        "Chart labels must be unique."
      ),
    title: z.string().min(1).max(120),
    unit: z.string().min(1).max(12).optional(),
  }),
});

export const renderDiagram = tool({
  description:
    "Render a flowchart, sequence diagram, or other clear diagram in the conversation using Mermaid syntax.",
  execute: async ({ source, title }) => ({
    source,
    title,
    type: "diagram" as const,
  }),
  inputSchema: z.object({
    source: z.string().min(1).max(8000),
    title: z.string().min(1).max(120),
  }),
});
