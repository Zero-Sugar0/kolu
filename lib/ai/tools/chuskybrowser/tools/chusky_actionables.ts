import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_actionables = tool({
  description:
    "List the clickable and fillable elements on a browser page as candidate interaction targets, each with its ref.",
  execute: async (input) => callChusky("chusky_actionables", input),
  inputSchema: z.object({
    limit: z
      .number()
      .describe("Maximum candidates to return (default 200)")
      .optional(),
    tabId: z.string().describe("Tab identifier"),
  }),
});
