import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_scroll = tool({
  description: "Scroll a chuskybrowser page.",
  execute: async (input) => callChusky("chusky_scroll", input),
  inputSchema: z.object({
    amount: z.number().describe("Pixels to scroll").optional(),
    direction: z.enum(["up", "down", "left", "right"] as [string, ...string[]]),
    tabId: z.string().describe("Tab identifier"),
  }),
});
