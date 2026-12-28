import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_table_rows = tool({
  description:
    "Read one page of rows from a table on a browser page. Table ids come from chusky_snapshot (table.id or positional table-N). Use offset/limit to page through large tables.",
  execute: async (input) => callChusky("chusky_table_rows", input),
  inputSchema: z.object({
    limit: z.number().describe("Maximum rows to return").optional(),
    offset: z
      .number()
      .describe("Row offset to start from (default 0)")
      .optional(),
    tabId: z.string().describe("Tab identifier"),
    tableId: z.string().describe("Table id from a snapshot (e.g., table-0)"),
  }),
});
