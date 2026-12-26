import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  normaliseBlockShape,
  parseAgentBlocks,
} from "@/lib/documents/block-schema";

describe("parseAgentBlocks", () => {
  it("accepts the blocks as written", () => {
    const result = parseAgentBlocks(
      [
        { kind: "heading", level: 1, text: "Report" },
        { kind: "paragraph", text: "Hello." },
      ],
      undefined
    );
    assert.deepEqual(result.errors, []);
    assert.equal(result.blocks.length, 2);
  });

  it("turns a footer written as a block into the document footer", () => {
    const result = parseAgentBlocks(
      [
        { kind: "paragraph", text: "Hello." },
        { kind: "footer", text: "Confidential" },
      ],
      undefined
    );
    assert.deepEqual(result.errors, []);
    assert.equal(result.blocks.length, 1);
    assert.equal(result.footer, "Confidential");
  });

  it("keeps the footer field when both are given", () => {
    const result = parseAgentBlocks(
      [{ kind: "footer", text: "Block footer" }],
      "Field footer"
    );
    assert.equal(result.footer, "Field footer");
  });

  it("accepts a table's title as its caption", () => {
    const result = parseAgentBlocks(
      [
        {
          columns: [{ label: "Item" }],
          kind: "table",
          rows: [["a"]],
          title: "Top items",
        },
      ],
      undefined
    );
    assert.deepEqual(result.errors, []);
    assert.equal(
      result.blocks[0].kind === "table" ? result.blocks[0].caption : "",
      "Top items"
    );
  });

  it("names the block and the allowed kinds when a kind is unknown", () => {
    const result = parseAgentBlocks(
      [{ kind: "sidebar", text: "x" }],
      undefined
    );
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0], /Block 1 has kind "sidebar"/);
    assert.match(result.errors[0], /heading, paragraph/);
  });

  it("names the field that is wrong in a known block", () => {
    const result = parseAgentBlocks(
      [{ kind: "heading", level: 9, text: "Bad level" }],
      undefined
    );
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0], /Block 1 \(heading\)/);
  });
});

describe("the report from the failed call", () => {
  it("parses: a footer block and a table title are fixed, and the rest is valid", () => {
    const result = parseAgentBlocks(
      [
        {
          kind: "heading",
          level: 1,
          text: "SelitHub Call Performance – Q4 2026",
        },
        { kind: "callout", text: "450 calls, most answered.", tone: "info" },
        {
          chart: "bar",
          kind: "chart",
          points: [{ label: "October", value: 120 }],
          title: "Calls per Month",
        },
        {
          chart: "donut",
          kind: "chart",
          points: [{ label: "Answered", value: 70 }],
          title: "Call Outcomes",
        },
        {
          caption: "Counts and percentage of total calls (450).",
          columns: [{ label: "Call Type" }, { align: "right", label: "Count" }],
          kind: "table",
          rows: [["Sales Inquiry", "150"]],
          title: "Top 5 Call Types",
        },
        { kind: "footer", text: "Confidential" },
      ],
      undefined
    );
    assert.deepEqual(result.errors, []);
    assert.equal(result.footer, "Confidential");
    assert.equal(result.blocks.length, 5);
  });
});

describe("the shapes the agent actually sends", () => {
  it("reads the blocks when they arrive as a JSON string", () => {
    const result = parseAgentBlocks(
      JSON.stringify([{ kind: "paragraph", text: "Hello." }]),
      undefined
    );
    assert.deepEqual(result.errors, []);
    assert.equal(result.blocks.length, 1);
  });

  it("reads a block written with its kind as the key", () => {
    const result = parseAgentBlocks(
      [
        { paragraph: "Intro." },
        { heading: { level: 2, text: "Records" } },
        { table: { columns: [{ label: "Record" }], rows: [["1"]] } },
      ],
      undefined
    );
    assert.deepEqual(result.errors, []);
    assert.deepEqual(
      result.blocks.map((block) => block.kind),
      ["paragraph", "heading", "table"]
    );
  });

  it("refuses a value that is neither a list nor a JSON list", () => {
    assert.match(
      parseAgentBlocks("not json", undefined).errors[0],
      /not valid JSON/
    );
    assert.match(
      parseAgentBlocks({ kind: "paragraph" }, undefined).errors[0],
      /must be a list/
    );
  });
});

describe("field slips the agent makes", () => {
  it("reads a heading without a level as a second-level heading", () => {
    const result = parseAgentBlocks(
      [{ kind: "heading", text: "Records" }],
      undefined
    );
    assert.deepEqual(result.errors, []);
    assert.ok(
      result.blocks[0].kind === "heading" && result.blocks[0].level === 2
    );
  });

  it("reads a paragraph whose text is called content", () => {
    const result = parseAgentBlocks(
      [{ content: "Intro.", kind: "paragraph" }],
      undefined
    );
    assert.deepEqual(result.errors, []);
    assert.ok(
      result.blocks[0].kind === "paragraph" &&
        result.blocks[0].text === "Intro."
    );
  });

  it("reads table columns given as plain names", () => {
    const result = parseAgentBlocks(
      [{ columns: ["Record", "Amount"], kind: "table", rows: [["1", "10"]] }],
      undefined
    );
    assert.deepEqual(result.errors, []);
    assert.ok(
      result.blocks[0].kind === "table" &&
        result.blocks[0].columns[0].label === "Record"
    );
  });
});

describe("the invoice the agent was asked to make", () => {
  it("reads a callout whose tone is named in other words", () => {
    const result = parseAgentBlocks(
      [{ kind: "callout", text: "Payment due.", tone: "note" }],
      undefined
    );
    assert.deepEqual(result.errors, []);
    assert.ok(
      result.blocks[0].kind === "callout" && result.blocks[0].tone === "info"
    );
  });

  it("reads an image with no caption, with an empty alt text", () => {
    const result = parseAgentBlocks(
      [{ kind: "image", src: "https://example.com/a.svg" }],
      undefined
    );
    assert.deepEqual(result.errors, []);
    assert.ok(result.blocks[0].kind === "image" && result.blocks[0].alt === "");
  });

  it("reads the full invoice example from the tool description", () => {
    const result = parseAgentBlocks(
      [
        {
          items: [
            { label: "Invoice", value: "INV-1042" },
            { label: "Bill to", value: "Acme Ltd" },
          ],
          kind: "keyValues",
        },
        {
          columns: [
            { label: "Description" },
            { align: "right", label: "Amount" },
          ],
          kind: "table",
          rows: [
            ["Design sprint", "2,400.00"],
            ["Build", "3,400.00"],
          ],
        },
        {
          items: [
            { label: "Subtotal", value: "5,800.00" },
            { label: "Total due", strong: true, value: "6,380.00" },
          ],
          kind: "totals",
        },
        {
          kind: "callout",
          text: "Payment by bank transfer within 30 days.",
          tone: "info",
        },
      ],
      undefined
    );
    assert.deepEqual(result.errors, []);
    assert.equal(result.blocks.length, 4);
  });
});

describe("the key-value shapes the agent sends", () => {
  const shapes: Record<string, unknown> = {
    "a list named pairs": {
      kind: "keyValues",
      pairs: [{ label: "Due", value: "15 January 2027" }],
    },
    "a list of 'Label: value' text": {
      items: ["Issued: 16 December 2026"],
      kind: "keyValues",
    },
    "a list of label and value": {
      items: [{ label: "Issued", value: "16 December 2026" }],
      kind: "keyValues",
    },
    "a map of label to value": {
      Invoice: "INV-1042",
      Issued: "16 December 2026",
      kind: "keyValues",
    },
    "name and val instead of label and value": {
      items: [{ name: "Bill to", val: "Acme Ltd" }],
      kind: "keyValues",
    },
  };
  for (const [name, block] of Object.entries(shapes)) {
    it(`reads ${name}`, () => {
      const result = parseAgentBlocks([block], undefined);
      assert.deepEqual(result.errors, [], name);
      const [kv] = result.blocks;
      assert.ok(kv.kind === "keyValues" && kv.items.length >= 1, name);
    });
  }

  it("keeps the label and value when the agent writes 'Label: value' text", () => {
    const result = parseAgentBlocks(
      [{ items: ["Due: 15 January 2027"], kind: "keyValues" }],
      undefined
    );
    const [kv] = result.blocks;
    assert.ok(
      kv.kind === "keyValues" &&
        kv.items[0].label === "Due" &&
        kv.items[0].value === "15 January 2027"
    );
  });

  it("says what a block that is not an object was", () => {
    const result = parseAgentBlocks([42], undefined);
    assert.match(result.errors[0], /It was a number/);
  });
});

describe("block shapes a model commonly sends", () => {
  it("reads a plain string as a paragraph", () => {
    assert.deepEqual(normaliseBlockShape("Q1 -> Q2 summary"), {
      kind: "paragraph",
      text: "Q1 -> Q2 summary",
    });
  });

  it("reads a type key, and an object with only text, as a block", () => {
    assert.deepEqual(normaliseBlockShape({ text: "Hi", type: "paragraph" }), {
      kind: "paragraph",
      text: "Hi",
    });
    assert.deepEqual(normaliseBlockShape({ text: "Hi" }), {
      kind: "paragraph",
      text: "Hi",
    });
  });

  it("maps common aliases to the real kinds", () => {
    assert.equal(
      (normaliseBlockShape({ items: ["a"], kind: "list" }) as { kind: string })
        .kind,
      "bullets"
    );
    assert.equal(
      (normaliseBlockShape({ kind: "h2", text: "Title" }) as { kind: string })
        .kind,
      "heading"
    );
    assert.equal(
      (normaliseBlockShape({ kind: "h3", text: "Title" }) as { level: number })
        .level,
      3
    );
  });
});
