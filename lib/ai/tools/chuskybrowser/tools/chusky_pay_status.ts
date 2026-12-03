import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_pay_status = tool({
  description:
    "Read a payment attachment. approvalUrl appears once a card request is paused: send it to the user unchanged. phase is idle, pending or completed.",
  execute: async (input) => callChusky("chusky_pay_status", input),
  inputSchema: z.object({
    attachmentId: z.string().describe("From chusky_pay_arm"),
    tabId: z.string().describe("Tab identifier"),
  }),
});
