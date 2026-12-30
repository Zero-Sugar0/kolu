import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_refresh = tool({
  description: "Reload the current page in a browser tab.",
  execute: async (input) => callChusky("chusky_refresh", input),
  inputSchema: z.object({
    tabId: z.string().describe("Tab identifier"),
  }),
});
