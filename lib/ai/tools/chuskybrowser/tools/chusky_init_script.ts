import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_init_script = tool({
  description:
    "Register a script that runs in the page context before every subsequent navigation in a browser tab. Use to install fetch/XHR hooks that must catch the first request after a reload. Scripts accumulate and are dropped when the tab closes. Runs arbitrary JS, like chusky_evaluate.",
  execute: async (input) => callChusky("chusky_init_script", input),
  inputSchema: z.object({
    script: z
      .string()
      .describe("JavaScript source to run before each navigation"),
    tabId: z.string().describe("Tab identifier"),
    world: z
      .enum(["main", "isolated"] as [string, ...string[]])
      .describe("main (default) or isolated")
      .optional(),
  }),
});
