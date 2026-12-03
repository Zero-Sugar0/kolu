import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_create_tab = tool({
  description:
    "Create a browser tab immediately when the user asks you to browse. Then immediately call chusky_viewer_link with this tabId and control=false so the live browser appears inline in the chat before you continue. Do not ask the user to authorize ordinary browsing or say continue/show/send link. Returns tabId for subsequent operations.",
  execute: async (input) => callChusky("chusky_create_tab", input),
  inputSchema: z.object({
    url: z.string().describe("Initial URL to navigate to"),
  }),
});
