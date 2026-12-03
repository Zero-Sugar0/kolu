import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_select = tool({
  description:
    "Choose an option in a native dropdown (select element). Give the element by ref from the snapshot, or by CSS selector.",
  execute: async (input) => callChusky("chusky_select", input),
  inputSchema: z.object({
    option: z.string().describe("Text or value of the option to choose"),
    ref: z
      .string()
      .describe("Element ref from the snapshot, e.g. e4")
      .optional(),
    selector: z.string().describe("CSS selector, if no ref").optional(),
    tabId: z.string().describe("Tab identifier"),
  }),
});
