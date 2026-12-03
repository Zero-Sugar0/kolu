import { tool } from "ai";
import { z } from "zod";

const chartPointSchema = z.object({
  label: z.string().min(1).max(80),
  value: z.number().finite(),
});

export const renderChart = tool({
  description:
    "Render a polished chart in the conversation from labeled numeric data. Use for bar, line, area, or pie charts.",
  execute: async ({ chartType, points, title }) => ({
    chartType,
    points,
    title,
    type: "chart" as const,
  }),
  inputSchema: z.object({
    chartType: z.enum(["bar", "line", "area", "pie"]),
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
