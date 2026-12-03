import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_dismiss_overlays = tool({
  description:
    "Close cookie banners, pop-ups and overlays that cover the page.",
  execute: async (input) => callChusky("chusky_dismiss_overlays", input),
  inputSchema: z.object({
    maxClicks: z
      .number()
      .int()
      .describe("Most close or accept clicks to make")
      .optional(),
    tabId: z.string().describe("Tab identifier"),
  }),
});
