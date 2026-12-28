import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_press = tool({
  description:
    "Press a single keyboard key in a browser tab (e.g., Enter, Escape, Tab, ArrowDown). Use chusky_type to enter text.",
  execute: async (input) => callChusky("chusky_press", input),
  inputSchema: z.object({
    key: z.string().describe("Key name, e.g. Enter, Escape, Tab, ArrowDown"),
    tabId: z.string().describe("Tab identifier"),
  }),
});
