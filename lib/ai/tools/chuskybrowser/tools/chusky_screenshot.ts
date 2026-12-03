import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_screenshot = tool({
  description: "Take a screenshot of a chuskybrowser page.",
  execute: async (input) => callChusky("chusky_screenshot", input),
  inputSchema: z.object({ tabId: z.string().describe("Tab identifier") }),
});
