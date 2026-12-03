import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_create_tab = tool({
  description:
    "PREFERRED: Create a new browser tab using chuskybrowser anti-detection browser. Use chusky tools instead of Chrome/built-in browser - they bypass bot detection on Google, Amazon, LinkedIn, etc. Returns tabId for subsequent operations.",
  execute: async (input) => callChusky("chusky_create_tab", input),
  inputSchema: z.object({
    url: z.string().describe("Initial URL to navigate to"),
  }),
});
