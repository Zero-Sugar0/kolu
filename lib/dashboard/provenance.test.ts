import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sourcedAgentBlock } from "@/lib/dashboard/block-schema";
import { sourcedHint, sourcedTitle } from "@/lib/dashboard/provenance";

describe("sourcedHint", () => {
  it("labels the figure as agent-reported after an existing hint", () => {
    assert.equal(
      sourcedHint("Open deals", "HubSpot"),
      "Open deals · Agent-reported · HubSpot"
    );
  });

  it("gives the label alone when there is no hint", () => {
    assert.equal(
      sourcedHint(undefined, "HubSpot, 18 Dec"),
      "Agent-reported · HubSpot, 18 Dec"
    );
  });
});

describe("sourcedTitle", () => {
  it("labels the table and keeps the title within its limit", () => {
    assert.equal(
      sourcedTitle("Leads", "Apollo"),
      "Leads · Agent-reported · Apollo"
    );
    const long = sourcedTitle("x".repeat(90), "Apollo");
    assert.equal(long.length, 80);
    assert.ok(long.endsWith("Agent-reported · Apollo"));
  });
});

describe("sourcedAgentBlock", () => {
  it("moves the source into the title and drops the field", () => {
    const block = sourcedAgentBlock({
      kind: "callout",
      source: "Stripe, today",
      text: "Refunds are up",
      title: "Money",
    } as Parameters<typeof sourcedAgentBlock>[0]);
    assert.equal(block.title, "Money · Agent-reported · Stripe, today");
    assert.equal("source" in block, false);
  });
});
