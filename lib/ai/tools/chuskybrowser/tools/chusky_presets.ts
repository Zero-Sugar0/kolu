import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_presets = tool({
  description:
    "List this user's spending rules (presets). Limits are enforced by chuskybrowser before any approval.",
  execute: async (input) => callChusky("chusky_presets", input),
  inputSchema: z.object({}),
});
