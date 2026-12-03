import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_merchants = tool({
  description:
    "Check whether chuskybrowser can pay at a store before sending the user there. supported is true (a real purchase went through), false (cannot pay there) or null (not known yet). For direct merchants such as DoorDash, link_status shows whether the user still has to connect.",
  execute: async (input) => callChusky("chusky_merchants", input),
  inputSchema: z.object({
    cursor: z
      .string()
      .describe("next_cursor from the previous page")
      .optional(),
    kind: z.string().describe("e.g. catalog or direct").optional(),
    limit: z.number().int().describe("1 to 100").optional(),
    q: z
      .string()
      .describe("Part of a store name or domain (max 100 characters)")
      .optional(),
  }),
});
