import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_drag = tool({
  description:
    "Perform a trusted press-move-release mouse drag between two coordinates in a browser tab.",
  execute: async (input) => callChusky("chusky_drag", input),
  inputSchema: z.object({
    button: z
      .enum(["left", "right", "middle"] as [string, ...string[]])
      .describe("Mouse button (default left)")
      .optional(),
    end: z.object({ x: z.number(), y: z.number() }).describe("End point"),
    start: z.object({ x: z.number(), y: z.number() }).describe("Start point"),
    steps: z
      .number()
      .describe("Intermediate move steps (default 20)")
      .optional(),
    tabId: z.string().describe("Tab identifier"),
  }),
});
