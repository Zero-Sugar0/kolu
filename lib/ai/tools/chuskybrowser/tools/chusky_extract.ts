import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_extract = tool({
  description:
    "Pull structured data from the page as JSON. Give a schema describing the fields you want and get the extracted values back. Prefer this to reading the whole snapshot when you only need specific fields.",
  execute: async (input) => callChusky("chusky_extract", input),
  inputSchema: z.object({
    kinds: z
      .array(z.string())
      .describe('Optional kinds of content to look at, e.g. ["links","tables"]')
      .optional(),
    schema: z
      .record(z.string(), z.unknown())
      .describe("JSON Schema of the fields to extract")
      .optional(),
    tabId: z.string().describe("Tab identifier"),
  }),
});
