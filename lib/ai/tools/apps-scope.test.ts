import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";

describe("getAppsAgentTools scope", () => {
  it("gives no app tools for an empty app list, even when Composio is configured", async () => {
    const previous = process.env.COMPOSIO_API_KEY;
    process.env.COMPOSIO_API_KEY = "test-key";
    try {
      const tools = await getAppsAgentTools("user-test", []);
      assert.deepEqual(tools, {});
    } finally {
      if (previous === undefined) {
        delete process.env.COMPOSIO_API_KEY;
      } else {
        process.env.COMPOSIO_API_KEY = previous;
      }
    }
  });
});
