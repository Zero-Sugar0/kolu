import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_list_tabs = tool({
  description: "List all open Chusky tabs for the current session.",
  execute: async (input) => callChusky("chusky_list_tabs", input),
  inputSchema: z.object({}),
});
