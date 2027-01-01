import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { POST } from "@/app/api/webhooks/composio/route";

describe("Composio webhook", () => {
  it("rejects a request with no signature headers", async () => {
    const previous = process.env.COMPOSIO_WEBHOOK_SECRET;
    process.env.COMPOSIO_WEBHOOK_SECRET = "composio-test-secret";
    try {
      const response = await POST(
        new Request("https://yed.example.com/api/webhooks/composio", {
          body: JSON.stringify({ type: "trigger" }),
          headers: { "content-type": "application/json" },
          method: "POST",
        })
      );
      assert.equal(response.status, 400);
    } finally {
      if (previous === undefined) {
        delete process.env.COMPOSIO_WEBHOOK_SECRET;
      } else {
        process.env.COMPOSIO_WEBHOOK_SECRET = previous;
      }
    }
  });
});
