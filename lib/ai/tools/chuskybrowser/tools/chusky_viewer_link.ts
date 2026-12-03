import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_viewer_link = tool({
  description:
    "Get a live view link for a tab so the user can watch it. Set control to true to let the user click and type too (the agent is paused on the tab until released). Send the url to the user only, unchanged. Needs CHUSKY_ACCESS_KEY on the server.",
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
