import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_list_traces = tool({
  description:
    "List recorded session traces for the current user, for debugging a run.",
  execute: async (input) => callChusky("chusky_list_traces", input),
  inputSchema: z.object({}),
});
