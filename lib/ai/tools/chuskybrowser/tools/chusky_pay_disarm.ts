import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_pay_disarm = tool({
  description:
    "Stop paying on a tab. Any paused card request that is not yet approved is cancelled.",
  execute: async (input) => callChusky("chusky_pay_disarm", input),
  inputSchema: z.object({
    attachmentId: z.string().describe("From chusky_pay_arm"),
    tabId: z.string().describe("Tab identifier"),
  }),
});
