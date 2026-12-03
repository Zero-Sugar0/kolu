import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_handoff_start = tool({
  description:
    "Hand a tab to the human for a login, a CAPTCHA or a check. Returns a controlUrl: send it to the user only, unchanged. The agent must not act on the tab until the handoff is released.",
  execute: async (input) => callChusky("chusky_handoff_start", input),
  inputSchema: z.object({
    idleMs: z
      .number()
      .describe(
        "Milliseconds of inactivity before control returns to the agent"
      )
      .optional(),
    reason: z
      .string()
      .describe('Shown to the user, e.g. "Sign in to your bank"')
      .optional(),
    tabId: z.string().describe("Tab identifier"),
  }),
});
