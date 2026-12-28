import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_forward = tool({
  description: "Go forward one entry in a browser tab's history.",
  execute: async (input) => callChusky("chusky_forward", input),
  inputSchema: z.object({
    tabId: z.string().describe("Tab identifier"),
  }),
});
