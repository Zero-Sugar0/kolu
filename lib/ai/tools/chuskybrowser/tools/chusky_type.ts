import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_type = tool({
  description: "Type text into an element in a chuskybrowser tab.",
  execute: async (input) => callChusky("chusky_type", input),
  inputSchema: z.object({
    pressEnter: z.boolean().describe("Press Enter after typing").optional(),
    ref: z.string().describe("Element ref from snapshot (e.g., e2)").optional(),
    selector: z
      .string()
      .describe("CSS selector (alternative to ref)")
      .optional(),
    tabId: z.string().describe("Tab identifier"),
    text: z.string().describe("Text to type"),
  }),
});
