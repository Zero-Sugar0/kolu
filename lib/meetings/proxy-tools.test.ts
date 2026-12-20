import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

// The meeting voice agent calls the tool endpoint from outside, with no browser session. The request
// must reach the route (which checks the meeting token), not be sent to guest sign-in.
describe("the request middleware and the meeting tool endpoint", () => {
  it("lets a tool call without a session through to the route", async () => {
    const request = new NextRequest(
      "https://app.example/api/meetings/tools/meeting-1/create_task",
      {
        method: "POST",
      }
    );
    const response = await proxy(request);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("location"), null);
  });
});
