import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_export_storage_state = tool({
  description:
    "Export the current session cookies and storage state (Playwright storageState format) for the current user.",
  execute: async (input) => callChusky("chusky_export_storage_state", input),
  inputSchema: z.object({}),
});
