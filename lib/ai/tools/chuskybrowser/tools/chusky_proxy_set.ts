import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_proxy_set = tool({
  description:
    "Choose where the current user's traffic exits: a two-letter country (for example us or gb), optional state, city or zip, and how long one IP is kept (1 to 1440 minutes). Applies to the next session the user opens. Send no fields to go back to the default.",
  execute: async (input) => callChusky("chusky_proxy_set", input),
  inputSchema: z.object({
    city: z.string().optional(),
    country: z.string().describe("Two-letter country code.").optional(),
    sessionDurationMinutes: z.number().int().optional(),
    state: z.string().optional(),
    zip: z.string().optional(),
  }),
});
