import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_activate = tool({
  description: "Bring a browser tab to the front (focus/activate it).",
  execute: async (input) => callChusky("chusky_activate", input),
  inputSchema: z.object({
    tabId: z.string().describe("Tab identifier"),
  }),
});
