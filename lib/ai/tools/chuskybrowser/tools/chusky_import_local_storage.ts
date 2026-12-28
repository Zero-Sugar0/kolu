import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_import_local_storage = tool({
  description:
    "Seed localStorage for one or more HTTP(S) origins in the current session. Each origin entry has { origin, localStorage: [{ name, value }] }.",
  execute: async (input) => callChusky("chusky_import_local_storage", input),
  inputSchema: z.object({
    origins: z
      .array(
        z.object({
          localStorage: z.array(
            z.object({ name: z.string(), value: z.string() })
          ),
          origin: z
            .string()
            .describe("HTTP or HTTPS origin, e.g. https://example.com"),
        })
      )
      .min(1)
      .max(20)
      .describe("Origins and their localStorage entries"),
  }),
});
