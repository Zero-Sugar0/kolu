import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

// The live view is attached here, so it appears in the chat as soon as the tab
// exists, without a separate model step. The URL stays private to the user;
// the chat renders it from liveViewUrl.
export const chusky_create_tab = tool({
  description:
    "Create a browser tab when the user asks you to browse. The live browser appears in the chat automatically (returned as liveViewUrl). Do not ask the user to authorize ordinary browsing or say continue/show/send link. Returns tabId for subsequent operations.",
  execute: async (input) => {
    const created = (await callChusky("chusky_create_tab", input)) as Record<
      string,
      unknown
    >;
    const tabId = typeof created?.tabId === "string" ? created.tabId : null;
    if (!tabId) {
      return created;
    }
    try {
      const link = (await callChusky("chusky_viewer_link", {
        control: false,
        tabId,
      })) as Record<string, unknown>;
      const liveViewUrl = firstHttpUrl(link);
      return liveViewUrl ? { ...created, liveViewUrl } : created;
    } catch {
      // The live view is a convenience. The tab still works without it.
      return created;
    }
  },
  inputSchema: z.object({
    url: z.string().describe("Initial URL to navigate to"),
  }),
});

function firstHttpUrl(output: Record<string, unknown> | null): string | null {
  if (!output || typeof output !== "object") {
    return null;
  }
  for (const [key, value] of Object.entries(output)) {
    if (
      /url|link/i.test(key) &&
      typeof value === "string" &&
      /^https?:\/\//.test(value)
    ) {
      return value;
    }
  }
  return null;
}
