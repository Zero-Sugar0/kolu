import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_proxy_usage = tool({
  description:
    "Show how many bytes the current user's traffic has used through the proxy, and how many requests.",
  execute: async (input) => callChusky("chusky_proxy_usage", input),
  inputSchema: z.object({}),
});
