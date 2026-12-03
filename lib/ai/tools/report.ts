import { tool } from "ai";
import { z } from "zod";
import { buildBusinessReport } from "@/lib/business/report";

// Status report for the user's business work. The agent writes the summary
// from these numbers, and can save it as a memory file with writeMemoryFile.
export function createReportTools(userId: string) {
  return {
    businessReport: tool({
      description:
        "Get a status report of the user's business work: open tasks, overdue and upcoming tasks, tasks finished in the last seven days, and progress on active plans. Use it for a status update or a weekly review, then write the summary for the user.",
      execute: async () => {
        try {
          return await buildBusinessReport(userId);
        } catch (error) {
          return {
            error:
              error instanceof Error
                ? error.message
                : "Could not build the report.",
          };
        }
      },
      inputSchema: z.object({}),
    }),
  };
}

export const REPORT_TOOL_NAMES = ["businessReport"] as const;
