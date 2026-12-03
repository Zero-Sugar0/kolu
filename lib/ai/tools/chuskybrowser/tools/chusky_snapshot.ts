import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_snapshot = tool({
  description:
    "Get accessibility snapshot of a chuskybrowser page with element refs (e1, e2, etc.) for interaction, plus a visual screenshot. Large pages are truncated with pagination links preserved at the bottom. If the response includes hasMore=true and nextOffset, call again with that offset to see more content.",
  execute: async (input) => callChusky("chusky_snapshot", input),
  inputSchema: z.object({
    offset: z
      .number()
      .describe(
        "Character offset for paginated snapshots. Use nextOffset from a previous truncated response."
      )
      .optional(),
    tabId: z.string().describe("Tab identifier"),
  }),
});
