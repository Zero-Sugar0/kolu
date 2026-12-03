import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_preset_set = tool({
  description:
    "Create or change one of the user's spending rules. Money is in cents. Rules apply to the next purchase. Use this when the user sets a limit, such as a daily cap or merchants they allow.",
  execute: async (input) => callChusky("chusky_preset_set", input),
  inputSchema: z.object({
    label: z
      .string()
      .describe(
        "1 to 40 lowercase letters, digits or hyphens, e.g. groceries-weekly"
      ),
    rules: z
      .object({
        categories: z
          .array(
            z.enum([
              "meals",
              "groceries",
              "travel",
              "software",
              "ai",
              "wellness",
              "retail",
            ] as [string, ...string[]])
          )
          .optional(),
        currencies: z.array(z.string()).optional(),
        mode: z.enum(["strict", "watch"] as [string, ...string[]]).optional(),
        onlyDays: z.string().optional(),
        onlyHours: z.string().describe("e.g. 9-17").optional(),
        onlyMerchants: z.array(z.string()).optional(),
        perDayCents: z.number().int().optional(),
        perMonthCents: z.number().int().optional(),
        perWeekCents: z.number().int().optional(),
        timezone: z
          .string()
          .describe("IANA zone, e.g. Europe/London")
          .optional(),
        totalCents: z.number().int().optional(),
      })
      .describe("At least one rule. Money fields are integer cents."),
  }),
});
