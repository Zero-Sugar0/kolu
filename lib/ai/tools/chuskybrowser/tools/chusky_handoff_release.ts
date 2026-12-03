import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_handoff_release = tool({
  description: "Return control of a tab to the agent after a handoff.",
  execute: async (input) => callChusky("chusky_handoff_release", input),
  inputSchema: z.object({ tabId: z.string().describe("Tab identifier") }),
});
