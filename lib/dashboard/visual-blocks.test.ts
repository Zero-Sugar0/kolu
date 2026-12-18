import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { agentBlockSchema, normaliseAgentBlock } from "./block-schema";

describe("agent visual blocks", () => {
  it("accepts a table, bar chart, callout and stat", () => {
    const blocks = [
      {
        columns: ["Lead", "Score"],
        kind: "table",
        rows: [["Acme", "9"]],
        source: "CRM, today",
        title: "Top leads",
      },
      {
        bars: [{ label: "Google", value: 42 }],
        kind: "bar",
        source: "CRM, today",
        title: "Search share",
        unit: "%",
      },
      {
        kind: "callout",
        source: "CRM, today",
        text: "Call Acme today.",
        title: "Act now",
      },
      {
        kind: "stat",
        source: "CRM, today",
        title: "Open leads",
        tone: "success",
        value: "14",
      },
    ];
    for (const block of blocks) {
      assert.equal(agentBlockSchema.safeParse(block).success, true);
    }
  });

  it("refuses a table with more than 50 rows", () => {
    const rows = Array.from({ length: 51 }, () => ["x"]);
    const result = agentBlockSchema.safeParse({
      columns: ["Lead"],
      kind: "table",
      rows,
      source: "CRM, today",
      title: "Too many",
    });
    assert.equal(result.success, false);
  });

  it("refuses a bar chart with no bars", () => {
    const result = agentBlockSchema.safeParse({
      bars: [],
      kind: "bar",
      source: "CRM, today",
      title: "Empty",
    });
    assert.equal(result.success, false);
  });

  it("drops an unknown tone rather than failing the block", () => {
    const parsed = agentBlockSchema.parse({
      kind: "callout",
      source: "CRM, today",
      text: "Note",
      title: "Heads up",
      tone: "purple",
    });
    assert.equal(parsed.kind, "callout");
    assert.equal(parsed.kind === "callout" ? parsed.tone : "x", undefined);
  });

  it("pads short table rows and trims long ones to the column count", () => {
    const block = normaliseAgentBlock(
      agentBlockSchema.parse({
        columns: ["Name", "Stage", "Value"],
        kind: "table",
        rows: [["Acme"], ["Beta", "Won", "900", "extra"]],
        source: "CRM, today",
        title: "Deals",
      })
    );
    assert.equal(block.kind, "table");
    if (block.kind === "table") {
      assert.deepEqual(block.rows, [
        ["Acme", "", ""],
        ["Beta", "Won", "900"],
      ]);
    }
  });
});
