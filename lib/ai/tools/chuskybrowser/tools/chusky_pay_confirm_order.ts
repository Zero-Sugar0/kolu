import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_pay_confirm_order = tool({
  description:
    "Record the merchant order after the checkout has finished. The order counts as complete only after this call. Pass orderId from the store confirmation page, or confirmedWithoutOrderId true only when the store shows no order number.",
  execute: async (input) => callChusky("chusky_pay_confirm_order", input),
  inputSchema: z.object({
    attachmentId: z.string().describe("From chusky_pay_arm"),
    confirmedWithoutOrderId: z
      .boolean()
      .describe("true only when the store shows no order number")
      .optional(),
    orderId: z.string().describe("The order number the store shows").optional(),
    tabId: z.string().describe("Tab identifier"),
  }),
});
