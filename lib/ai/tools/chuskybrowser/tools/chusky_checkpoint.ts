import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_checkpoint = tool({
  description:
    "Check the page for something that needs a person (a login, a CAPTCHA, a confirmation). If one is found, the tab is handed to the user and the response includes a controlUrl to send them unchanged.",
  execute: async (input) => callChusky("chusky_checkpoint", input),
  inputSchema: z.object({
    idleMs: z
      .number()
      .describe(
        "Milliseconds of inactivity before control returns to the agent"
      )
      .optional(),
    tabId: z.string().describe("Tab identifier"),
  }),
});
