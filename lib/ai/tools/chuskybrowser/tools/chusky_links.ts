import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_links = tool({
  description: "List the links on a browser page, with pagination.",
  execute: async (input) => callChusky("chusky_links", input),
  inputSchema: z.object({
    limit: z
      .number()
      .describe("Maximum links to return (default 50)")
      .optional(),
    offset: z.number().describe("Offset to start from (default 0)").optional(),
    tabId: z.string().describe("Tab identifier"),
  }),
});
