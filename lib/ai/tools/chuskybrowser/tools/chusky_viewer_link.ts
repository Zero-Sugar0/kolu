import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_viewer_link = tool({
  description:
    "Immediately after creating a tab for a user-requested browser task, call this with control=false so the chat can render the live view inline while you continue working. Do not ask the user to request or approve the view. Set control=true only when the user must take over the tab. Keep the returned URL private to this user; do not print it in chat.",
  execute: async (input) => callChusky("chusky_viewer_link", input),
  inputSchema: z.object({
    control: z
      .boolean()
      .describe("true to let the user control the tab")
      .optional(),
    tabId: z.string().describe("Tab identifier"),
    ttlSeconds: z
      .number()
      .describe("How long the link stays valid, in seconds")
      .optional(),
  }),
});
