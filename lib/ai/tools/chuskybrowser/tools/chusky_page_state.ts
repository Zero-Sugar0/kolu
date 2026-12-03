import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_page_state = tool({
  description:
    "Describe the current page: url, title, whether it is loading, and whether a person has control of the tab.",
  execute: async (input) => callChusky("chusky_page_state", input),
  inputSchema: z.object({ tabId: z.string().describe("Tab identifier") }),
});
