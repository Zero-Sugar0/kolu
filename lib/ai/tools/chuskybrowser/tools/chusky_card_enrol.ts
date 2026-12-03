import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_card_enrol = tool({
  description:
    "Start storing the user's card with chuskybrowser. Returns has_card when a card is already stored (nothing to do), otherwise a vault link. Send the link to the user unchanged. The user enters the card on chuskybrowser's page. Card numbers never pass through this tool.",
  execute: async (input) => callChusky("chusky_card_enrol", input),
  inputSchema: z.object({
    addAnother: z
      .boolean()
      .describe("true to add a second card for this user")
      .optional(),
  }),
});
