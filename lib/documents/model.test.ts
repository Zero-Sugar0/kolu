import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type DocumentModel, validateDocument } from "@/lib/documents/model";

const base = (blocks: DocumentModel["blocks"]): DocumentModel => ({
  accent: "#1e3a5f",
  blocks,
  kind: "report",
  title: "Quarterly review",
});

describe("validateDocument", () => {
  it("accepts a document with a title and content", () => {
    assert.deepEqual(
      validateDocument(base([{ kind: "paragraph", text: "Hello." }])),
      []
    );
  });

  it("needs a title, a valid colour, and some content", () => {
    assert.ok(
      validateDocument({
        ...base([{ kind: "paragraph", text: "x" }]),
        title: " ",
      }).length > 0
    );
    assert.ok(
      validateDocument({
        ...base([{ kind: "paragraph", text: "x" }]),
        accent: "navy",
      }).length > 0
    );
    assert.ok(validateDocument(base([])).length > 0);
  });

  it("requires every table row to have one cell per column", () => {
    const errors = validateDocument(
      base([
        {
          columns: [{ label: "A" }, { label: "B" }],
          kind: "table",
          rows: [["only one"]],
        },
      ])
    );
    assert.ok(errors.some((error) => error.includes("row 1")));
  });

  it("refuses chart values that are negative or not finite", () => {
    const errors = validateDocument(
      base([
        {
          chart: "bar",
          kind: "chart",
          points: [{ label: "x", value: -1 }],
          title: "t",
        },
      ])
    );
    assert.ok(errors.length > 0);
  });

  it("refuses a donut chart with nothing to show", () => {
    const errors = validateDocument(
      base([
        {
          chart: "donut",
          kind: "chart",
          points: [{ label: "x", value: 0 }],
          title: "t",
        },
      ])
    );
    assert.ok(errors.length > 0);
  });
});
