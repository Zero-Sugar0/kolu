import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_session_status = tool({
  description:
    "Check what is still open for the current user: the tab ids to continue with, their URLs and titles, who holds each tab, and when the idle session closes. Use this after a restart or a dropped connection, before opening new tabs.",
  execute: async (input) => callChusky("chusky_session_status", input),
  inputSchema: z.object({}),
});
