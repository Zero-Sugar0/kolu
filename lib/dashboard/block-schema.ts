import { z } from "zod";
import { DASHBOARD_TONES, type DashboardBlock } from "@/lib/dashboard/types";

// The blocks the agent may add (for example a pipeline from a CRM or money from an
// accounting tool). Heatmaps and attention lists are built from the owner's own records,
// so the agent does not supply those. Everything is bounded, and a bad tone is dropped.

const tone = z.enum(DASHBOARD_TONES).optional().catch(undefined);
const text = z.string().max(120);
const amount = z.number().min(0).max(1_000_000_000);

export const agentBlockSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("trend"),
    points: z
      .array(z.object({ label: text, value: amount }))
      .min(2)
      .max(60),
    previous: z.array(amount).max(60).default([]),
    title: text,
    tone,
    unit: z.string().max(12).optional(),
  }),
  z.object({
    kind: z.literal("share"),
    slices: z
      .array(z.object({ label: text, tone, value: amount }))
      .min(1)
      .max(12),
    title: text,
    tone,
  }),
  z.object({
    items: z
      .array(
        z.object({
          done: amount,
          label: text,
          tone,
          total: amount,
        })
      )
      .min(1)
      .max(12),
    kind: z.literal("progress"),
    title: text,
  }),
  z.object({
    kind: z.literal("funnel"),
    stages: z
      .array(z.object({ label: text, tone, value: amount }))
      .min(2)
      .max(8),
    title: text,
  }),
  z.object({
    items: z
      .array(
        z.object({
          detail: z.string().max(200),
          href: z.string().max(300).optional(),
          label: text,
          tone: z.enum(DASHBOARD_TONES),
        })
      )
      .max(8),
    kind: z.literal("attention"),
    title: text,
  }),
  z.object({
    columns: z.array(z.string().max(60)).min(1).max(8),
    kind: z.literal("table"),
    rows: z.array(z.array(z.string().max(200)).max(8)).max(50),
    title: text,
    tone,
  }),
  z.object({
    bars: z
      .array(z.object({ label: text, value: amount }))
      .min(1)
      .max(12),
    kind: z.literal("bar"),
    title: text,
    tone,
    unit: z.string().max(12).optional(),
  }),
  z.object({
    kind: z.literal("callout"),
    text: z.string().max(400),
    title: text,
    tone,
  }),
  z.object({
    hint: z.string().max(120).optional(),
    kind: z.literal("stat"),
    title: text,
    tone,
    value: z.string().max(40),
  }),
]);

export type AgentBlock = z.infer<typeof agentBlockSchema>;

// Makes an agent block safe to draw: a trend's previous values line up with its points,
// and a progress item never shows more done than its total.
export function normaliseAgentBlock(block: AgentBlock): DashboardBlock {
  if (block.kind === "trend") {
    const previous = block.points.map((_, index) => block.previous[index] ?? 0);
    return { ...block, previous };
  }
  if (block.kind === "table") {
    // Every row gets one cell per column, so a short or long row cannot break the grid.
    const width = block.columns.length;
    return {
      ...block,
      rows: block.rows.map((row) =>
        Array.from({ length: width }, (_, index) => row[index] ?? "")
      ),
    };
  }
  if (block.kind === "progress") {
    return {
      ...block,
      items: block.items.map((item) => ({
        ...item,
        done: Math.min(item.done, item.total),
      })),
    };
  }
  return block;
}
