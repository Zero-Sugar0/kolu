import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_ax = tool({
  description:
    "Get the raw accessibility tree of a browser page (unfiltered, no element refs). Use chusky_snapshot for interaction; use this to inspect the full ARIA structure.",
  execute: async (input) => callChusky("chusky_ax", input),
  inputSchema: z.object({
    tabId: z.string().describe("Tab identifier"),
  }),
});
