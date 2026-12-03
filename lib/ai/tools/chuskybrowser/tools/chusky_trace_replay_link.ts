import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_trace_replay_link = tool({
  description:
    "Create a short-lived link that opens a recorded session trace in the trace viewer, step by step. Send the link to the user unchanged.",
  execute: async (input) => callChusky("chusky_trace_replay_link", input),
  inputSchema: z.object({
    filename: z.string().describe("Trace file name from chusky_list_traces."),
    ttlMinutes: z
      .number()
      .int()
      .describe("Link lifetime. Default 15.")
      .optional(),
  }),
});
