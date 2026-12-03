import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_cards = tool({
  description:
    "List the cards stored for this user (brand, last4, expiry). Card numbers are never returned.",
  execute: async (input) => callChusky("chusky_cards", input),
  inputSchema: z.object({}),
});
