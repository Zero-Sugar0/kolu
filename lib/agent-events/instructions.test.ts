import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EVENT_INSTRUCTIONS } from "@/lib/agent-events/instructions";

describe("event instructions", () => {
  it("say payments, deletions, calls and meeting joins wait for the owner", () => {
    assert.match(
      EVENT_INSTRUCTIONS,
      /Payments, deletions, phone calls and meeting joins are the actions that wait for the owner/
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
