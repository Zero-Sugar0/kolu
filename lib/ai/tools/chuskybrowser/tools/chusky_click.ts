import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_click = tool({
  description:
    "Click an element in a chuskybrowser tab by ref (e.g., e1) or CSS selector.",
  execute: async (input) => callChusky("chusky_click", input),
  inputSchema: z.object({
    ref: z.string().describe("Element ref from snapshot (e.g., e1)").optional(),
    selector: z
      .string()
      .describe("CSS selector (alternative to ref)")
      .optional(),
    tabId: z.string().describe("Tab identifier"),
  }),
});
