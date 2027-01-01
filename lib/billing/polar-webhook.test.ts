import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { POST } from "@/app/api/webhooks/polar/route";

describe("Polar webhook", () => {
  it("rejects an unsigned request", async () => {
    const previous = process.env.POLAR_WEBHOOK_SECRET;
    process.env.POLAR_WEBHOOK_SECRET = "whsec_test_polar_secret_value";
    try {
      const response = await POST(
        new Request("https://yed.example.com/api/webhooks/polar", {
          body: JSON.stringify({ type: "subscription.updated" }),
          headers: { "content-type": "application/json" },
          method: "POST",
        })
      );
      assert.equal(response.status, 403);
    } finally {
      if (previous === undefined) {
        delete process.env.POLAR_WEBHOOK_SECRET;
      } else {
        process.env.POLAR_WEBHOOK_SECRET = previous;
      }
    }
  });
});
