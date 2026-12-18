import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  agentBlockSchema,
  normaliseAgentBlock,
} from "@/lib/dashboard/block-schema";

describe("agentBlockSchema", () => {
  it("accepts a funnel for a pipeline from a connected CRM", () => {
    const parsed = agentBlockSchema.safeParse({
      kind: "funnel",
      source: "CRM, today",
      stages: [
        { label: "Leads", value: 40 },
        { label: "Qualified", value: 18 },
        { label: "Won", tone: "success", value: 6 },
      ],
      title: "Pipeline",
    });
    assert.equal(parsed.success, true);
  });

  it("drops an unknown tone instead of rejecting the block", () => {
    const parsed = agentBlockSchema.safeParse({
      kind: "funnel",
      source: "CRM, today",
      stages: [
        { label: "A", tone: "rainbow", value: 2 },
        { label: "B", value: 1 },
      ],
      title: "Pipeline",
    });
    assert.equal(parsed.success, true);
    if (parsed.success && parsed.data.kind === "funnel") {
      assert.equal(parsed.data.stages[0].tone, undefined);
    }
  });

  it("rejects a kind the agent is not allowed to add", () => {
    const parsed = agentBlockSchema.safeParse({ kind: "heatmap", title: "x" });
    assert.equal(parsed.success, false);
  });

  it("refuses an agent block that does not say where its figures came from", () => {
    const parsed = agentBlockSchema.safeParse({
      kind: "stat",
      title: "Open leads",
      value: "14",
    });
    assert.equal(parsed.success, false);
  });

  it("rejects a trend with too few points to draw a line", () => {
    const parsed = agentBlockSchema.safeParse({
      kind: "trend",
      points: [{ label: "Mon", value: 3 }],
      source: "CRM, today",
      title: "Leads",
    });
    assert.equal(parsed.success, false);
  });
});

describe("normaliseAgentBlock", () => {
  it("lines a trend's previous values up with its points, padding with zero", () => {
    const block = normaliseAgentBlock({
      kind: "trend",
      points: [
        { label: "Mon", value: 3 },
        { label: "Tue", value: 5 },
        { label: "Wed", value: 4 },
      ],
      previous: [2],
      source: "CRM, today",
      title: "Leads",
    });
    assert.equal(block.kind === "trend" && block.previous.length, 3);
    assert.deepEqual(block.kind === "trend" ? block.previous : [], [2, 0, 0]);
  });

  it("never shows more done than the total for a progress item", () => {
    const block = normaliseAgentBlock({
      items: [{ done: 9, label: "Steps", total: 4 }],
      kind: "progress",
      source: "CRM, today",
      title: "Onboarding",
    });
    assert.equal(block.kind === "progress" ? block.items[0].done : -1, 4);
  });
});
