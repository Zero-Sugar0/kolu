import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_wait = tool({
  description:
    "Wait until an element appears on the page, or for a fixed time. Use after an action that loads new content.",
  execute: async (input) => callChusky("chusky_wait", input),
  inputSchema: z.object({
    selector: z.string().describe("CSS selector to wait for").optional(),
    tabId: z.string().describe("Tab identifier"),
    timeout: z
      .number()
      .describe("Milliseconds to wait before giving up")
      .optional(),
  }),
});
