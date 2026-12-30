import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_images = tool({
  description:
    "List the images on a browser page. Optionally inline the image bytes (base64) up to a byte cap.",
  execute: async (input) => callChusky("chusky_images", input),
  inputSchema: z.object({
    includeData: z
      .boolean()
      .describe("Inline base64 image bytes (default false)")
      .optional(),
    limit: z
      .number()
      .describe("Maximum images to return (default 8, max 20)")
      .optional(),
    maxBytes: z
      .number()
      .describe("Per-image byte cap when includeData is true")
      .optional(),
    tabId: z.string().describe("Tab identifier"),
  }),
});
