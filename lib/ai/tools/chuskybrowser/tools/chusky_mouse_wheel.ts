import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_mouse_wheel = tool({
  description:
    "Send a mouse wheel scroll over a specific element (by ref) or coordinate in a browser tab. Unlike chusky_scroll (which scrolls the page), this wheels over nested scrollable containers and hover menus.",
  execute: async (input) => callChusky("chusky_mouse_wheel", input),
  inputSchema: z.object({
    deltaX: z.number().describe("Horizontal wheel delta").optional(),
    deltaY: z.number().describe("Vertical wheel delta").optional(),
    ref: z
      .string()
      .describe("Element ref to wheel over (from snapshot)")
      .optional(),
    tabId: z.string().describe("Tab identifier"),
    x: z
      .number()
      .describe("X coordinate (with y; alternative to ref)")
      .optional(),
    y: z
      .number()
      .describe("Y coordinate (with x; alternative to ref)")
      .optional(),
  }),
});
