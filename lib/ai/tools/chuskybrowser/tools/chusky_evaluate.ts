import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_evaluate = tool({
  description:
    "Execute JavaScript in a chuskybrowser tab's page context. Returns the result of the expression. Use for injecting scripts, reading page state, or calling web app APIs.",
  execute: async (input) => callChusky("chusky_evaluate", input),
  inputSchema: z.object({
    expression: z
      .string()
      .describe("JavaScript expression to evaluate in the page context"),
    tabId: z.string().describe("Tab identifier"),
  }),
});
