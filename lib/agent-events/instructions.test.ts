import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EVENT_INSTRUCTIONS } from "@/lib/agent-events/instructions";

describe("event instructions", () => {
  it("say payments, deletions, calls, meeting joins, and outbound sends follow the approval mode", () => {
    assert.match(
      EVENT_INSTRUCTIONS,
      /Payments, deletions, phone calls, meeting joins, and every outbound email, message, public post, and outreach follow the owner's approval mode/
    );
  });

  it("send multi-day work, such as an unpaid invoice, to a mission that waits on the identifier", () => {
    assert.match(
      EVENT_INSTRUCTIONS,
      /start one with the goal, and have it wait on the exact identifier/
    );
    assert.match(EVENT_INSTRUCTIONS, /invoice number/);
  });

  it("tell the run to act on the business facts and the whole thread", () => {
    assert.match(EVENT_INSTRUCTIONS, /Read the whole thread/);
    assert.match(EVENT_INSTRUCTIONS, /business facts/);
  });

  it("keep one record per customer and never create duplicates", () => {
    assert.match(EVENT_INSTRUCTIONS, /never create a second one/);
  });

  it("do not default to drafting replies", () => {
    assert.doesNotMatch(EVENT_INSTRUCTIONS, /Draft: prepare the reply/);
  });
});
