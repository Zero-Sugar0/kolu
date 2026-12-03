import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_list_downloads = tool({
  description: "List the files downloaded in a tab.",
  execute: async (input) => callChusky("chusky_list_downloads", input),
  inputSchema: z.object({ tabId: z.string().describe("Tab identifier") }),
});
