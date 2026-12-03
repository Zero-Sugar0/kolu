import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_upload = tool({
  description:
    "Attach a file to a file input on the page. The file must already be in the server uploads folder; give its name or path inside that folder. Target the input by ref from the snapshot, or by CSS selector.",
  execute: async (input) => callChusky("chusky_upload", input),
  inputSchema: z.object({
    path: z
      .string()
      .describe("File name or path inside the server uploads folder"),
    ref: z.string().describe("Element ref of the file input").optional(),
    selector: z
      .string()
      .describe("CSS selector of the file input, if no ref")
      .optional(),
    tabId: z.string().describe("Tab identifier"),
    timeout: z
      .number()
      .describe("Milliseconds to wait for the input")
      .optional(),
  }),
});
