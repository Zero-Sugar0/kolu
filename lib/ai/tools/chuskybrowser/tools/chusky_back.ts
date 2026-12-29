import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_back = tool({
  description: "Go back one entry in a browser tab's history.",
  execute: async (input) => callChusky("chusky_back", input),
  inputSchema: z.object({
    tabId: z.string().describe("Tab identifier"),
  }),
});
