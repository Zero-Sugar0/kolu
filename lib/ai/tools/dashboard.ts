import { tool } from "ai";
import { z } from "zod";
import { buildDashboard } from "@/lib/dashboard/data";
import { DASHBOARD_SECTIONS, type DashboardData } from "@/lib/dashboard/types";

// Shows the owner a dashboard in the chat, with a command center for detail. The agent can
// add anything it fetched itself, such as leads from a connected CRM. If nothing was found,
// it passes a notice instead, so the owner sees a plain "no leads" rather than an empty chart.

const cell = z.string().max(200);

export function createDashboardTools(userId: string) {
  return {
    showDashboard: tool({
      description:
        "Show the owner a business dashboard in the web chat: metrics with change against the previous period, sparklines, charts and tables for spend, calls, messages, missions, agent performance, tasks and approvals. The dashboard only renders in the web chat, so in a channel (WhatsApp, Telegram, Slack, iMessage) answer in plain text instead. Use it when the owner asks how things are going, for a number, a comparison or a summary. To include leads or anything else you fetched (for example from a connected CRM), pass it in `extra`. If there is nothing to show for it, pass a `notice` saying so.",
      execute: async ({ extra, range, sections }): Promise<DashboardData> => {
        const data = await buildDashboard({
          range: range ?? "week",
          sections: sections ?? [...DASHBOARD_SECTIONS],
          userId,
        });
        if (extra) {
          if (extra.metrics) {
            data.metrics = [
              ...extra.metrics.map((item) => ({
                change: null,
                goodWhenUp: true,
                hint: item.hint,
                label: item.label,
                sparkline: [],
                value: item.value,
              })),
              ...data.metrics,
            ];
          }
          if (extra.table) {
            data.tables = [extra.table, ...data.tables];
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
            metrics: z
              .array(
                z.object({ hint: cell.optional(), label: cell, value: cell })
              )
              .max(12)
              .optional(),
            notice: z.string().max(240).optional(),
            table: z
              .object({
                columns: z.array(cell).min(1).max(8),
                rows: z.array(z.array(cell).max(8)).max(50),
                title: z.string().max(80),
              })
              .optional(),
            title: z.string().max(80).optional(),
          })
          .optional()
          .describe(
            "Extra metrics, a table, or a notice from anything you fetched yourself."
          ),
        range: z.enum(["today", "week", "month"]).optional(),
        sections: z.array(z.enum(DASHBOARD_SECTIONS)).max(5).optional(),
      }),
    }),
  };
}
