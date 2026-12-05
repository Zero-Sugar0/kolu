import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_viewer_link = tool({
  description:
    "Call this only when the user must take over a tab: set control=true. A live view for a new tab is already attached by chusky_create_tab, so do not call this for normal browsing. Keep the returned URL private to this user; do not print it in chat.",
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
