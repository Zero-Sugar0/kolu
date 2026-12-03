import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_import_cookies = tool({
  description:
    "Import cookies into the current chuskybrowser session so the site stays signed in without an interactive login. Only use cookies the user gave you for an account they own. Pass the cookies as objects (name, value, domain, path, expires).",
  execute: async (input) => callChusky("chusky_import_cookies", input),
  inputSchema: z.object({
    cookies: z
      .array(
        z.object({
          domain: z.string(),
          expires: z
            .number()
            .describe("Unix time in seconds; -1 for a session cookie"),
          httpOnly: z.boolean().optional(),
          name: z.string(),
          path: z.string(),
          secure: z.boolean().optional(),
          value: z.string(),
        })
      )
      .describe("Cookies to import"),
  }),
});
