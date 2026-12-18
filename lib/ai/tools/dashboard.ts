import { tool } from "ai";
import { z } from "zod";
import {
  agentBlockSchema,
  normaliseAgentBlock,
  sourcedAgentBlock,
} from "@/lib/dashboard/block-schema";
import { buildDashboard } from "@/lib/dashboard/data";
import { sourcedHint, sourcedTitle } from "@/lib/dashboard/provenance";
import {
  DASHBOARD_SECTIONS,
  DASHBOARD_TONES,
  type DashboardData,
} from "@/lib/dashboard/types";

// Shows the owner a dashboard in the chat, with a command center for detail. The agent can
// add anything it fetched itself, such as leads from a connected CRM. If nothing was found,
// it passes a notice instead, so the owner sees a plain "no leads" rather than an empty chart.

const cell = z.string().max(200);
// An unknown tone is dropped rather than failing the whole dashboard.
const tone = z.enum(DASHBOARD_TONES).optional().catch(undefined);

export function createDashboardTools(userId: string) {
  return {
    showDashboard: tool({
      description:
        "Show the owner a business dashboard in the chat: metrics, charts and tables for calls, messages, missions, tasks and approvals. Use it when they ask how things are going, or for a number, or for a summary. To include leads or anything else you fetched (for example from a connected CRM), pass it in `extra`. Use a table or bar block to compare items such as leads or competitors, and a callout to highlight the one thing the owner should see. Give an extra metric or table a `tone` (neutral, primary, info, success, warning, danger or violet) to colour it by meaning: success for good news, warning or danger for things needing attention. If there is nothing to show for it, pass a `notice` saying so. Every metric, table and block you add needs a `source` (where it came from and when), and the card labels it as agent-reported, so the owner can check it. For anything else you want to present or explain, such as prose, comparisons, lead lists or buttons, use showPage instead.",
      execute: async ({ extra, range, sections }): Promise<DashboardData> => {
        const data = await buildDashboard({
          range: range ?? "week",
          sections: sections ?? [...DASHBOARD_SECTIONS],
          userId,
        });
        if (extra) {
          if (extra.metrics) {
            data.metrics = [
              ...extra.metrics.map(({ source, ...metric }) => ({
                ...metric,
                hint: sourcedHint(metric.hint, source),
              })),
              ...data.metrics,
            ];
          }
          if (extra.table) {
            const { source, ...table } = extra.table;
            data.tables = [
              { ...table, title: sourcedTitle(table.title, source) },
              ...data.tables,
            ];
          }
          if (extra.blocks) {
            data.blocks = [
              ...extra.blocks.map((block) =>
                normaliseAgentBlock(sourcedAgentBlock(block))
              ),
              ...(data.blocks ?? []),
            ];
          }
          if (extra.title) {
            data.title = extra.title;
          }
          if (extra.notice) {
            data.notice = extra.notice;
          }
        }
        return data;
      },
      inputSchema: z.object({
        extra: z
          .object({
            blocks: z
              .array(agentBlockSchema)
              .max(6)
              .optional()
              .describe(
                "Optional display blocks from data you fetched: a trend (points plus previous values), a share (slices, shown as a pie), a bar chart (bars), a table (columns and rows, for leads or competitors), a progress list, a funnel (stages, for a pipeline from a CRM), an attention list, a callout (one highlighted note), or a stat (one number with a title). Money from an accounting tool is best given as extra metrics with a tone."
              ),
            metrics: z
              .array(
                z.object({
                  hint: cell.optional(),
                  label: cell,
                  source: z
                    .string()
                    .trim()
                    .min(1)
                    .max(120)
                    .describe(
                      "Where this figure came from and when, for example 'HubSpot, today'. Shown on the card as agent-reported."
                    ),
                  tone,
                  value: cell,
                })
              )
              .max(12)
              .optional(),
            notice: z.string().max(240).optional(),
            table: z
              .object({
                columns: z.array(cell).min(1).max(8),
                rows: z.array(z.array(cell).max(8)).max(50),
                source: z
                  .string()
                  .trim()
                  .min(1)
                  .max(120)
                  .describe(
                    "Where the rows came from and when, for example 'Apollo, 18 Dec'. Shown on the card so the owner can check it."
                  ),
                title: z.string().max(80),
                tone,
              })
              .optional(),
            title: z.string().max(80).optional(),
          })
          .optional()
          .describe(
            "Extra metrics, a table, or a notice from anything you fetched yourself."
          ),
        range: z.enum(["today", "week", "month"]).optional(),
        sections: z
          .array(z.enum(DASHBOARD_SECTIONS))
          .max(DASHBOARD_SECTIONS.length)
          .optional(),
      }),
    }),
  };
}
