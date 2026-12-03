import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_viewport = tool({
  description:
    "Set the page size in pixels, for example to check a mobile or desktop layout.",
  execute: async (input) => callChusky("chusky_viewport", input),
  inputSchema: z.object({
    height: z.number().int().describe("Height in pixels"),
    tabId: z.string().describe("Tab identifier"),
    width: z.number().int().describe("Width in pixels"),
  }),
});
