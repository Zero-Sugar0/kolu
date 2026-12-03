import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_preset_attach = tool({
  description:
    "Attach one of the user's spending rules to one of their cards (default: the first card).",
  execute: async (input) => callChusky("chusky_preset_attach", input),
  inputSchema: z.object({
    cardId: z.string().describe("Which stored card").optional(),
    label: z.string().describe("The rule's label"),
  }),
});
