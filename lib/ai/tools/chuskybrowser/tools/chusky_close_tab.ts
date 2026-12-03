import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_close_tab = tool({
  description: "Close a chuskybrowser browser tab.",
  execute: async (input) => callChusky("chusky_close_tab", input),
  inputSchema: z.object({ tabId: z.string().describe("Tab identifier") }),
});
