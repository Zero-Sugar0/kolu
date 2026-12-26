import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CLIENT_SESSION_GUIDE } from "@/lib/voice/client-session-guide";

describe("CLIENT_SESSION_GUIDE", () => {
  it("tells the agent it works for the business, not the client", () => {
    assert.match(
      CLIENT_SESSION_GUIDE,
      /work for the business, not for the people/
    );
    assert.match(
      CLIENT_SESSION_GUIDE,
      /Connected apps and tools belong to the business/
    );
  });

  it("requires a calendar check before booking", () => {
    assert.match(
      CLIENT_SESSION_GUIDE,
      /Never create, move or confirm a calendar event/
    );
    assert.match(CLIENT_SESSION_GUIDE, /Offer the free times/);
  });
});
