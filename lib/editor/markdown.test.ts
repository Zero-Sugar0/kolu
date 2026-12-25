import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { documentSchema as s } from "./config";
import { buildContentFromDocument } from "./markdown";

const p = (text: string) =>
  s.nodes.paragraph.create(null, text ? s.text(text) : undefined);
const cell = (text: string) => s.nodes.table_cell.create(null, [p(text)]);
const head = (text: string) => s.nodes.table_header.create(null, [p(text)]);

describe("table schema", () => {
  it("fills an empty table without recursing", () => {
    // Before the fix, cells could require a table, so filling a table never finished.
    const table = s.nodes.table.createAndFill();
    assert.ok(table);
    assert.equal(table.type.name, "table");
  });

  it("accepts a table as a block", () => {
    const doc = s.nodes.doc.create(null, [
      p("Before"),
      s.nodes.table.create(null, [
        s.nodes.table_row.create(null, [head("Name"), head("Qty")]),
        s.nodes.table_row.create(null, [cell("Apple"), cell("3")]),
      ]),
      p("After"),
    ]);
    doc.check();
    assert.deepEqual(
      doc.content.content.map((n) => n.type.name),
      ["paragraph", "table", "paragraph"]
    );
  });
});

describe("table markdown", () => {
  it("writes a table with a header separator and escaped pipes", () => {
    const doc = s.nodes.doc.create(null, [
      s.nodes.table.create(null, [
        s.nodes.table_row.create(null, [head("Name"), head("Qty")]),
        s.nodes.table_row.create(null, [cell("Pear | x"), cell("")]),
      ]),
    ]);
    assert.equal(
      buildContentFromDocument(doc),
      "| Name | Qty |\n| --- | --- |\n| Pear \\| x |  |\n"
    );
  });

  it("keeps text before and after a table separate", () => {
    const doc = s.nodes.doc.create(null, [
      p("Before the table."),
      s.nodes.table.create(null, [s.nodes.table_row.create(null, [head("A")])]),
      p("After the table."),
    ]);
    assert.equal(
      buildContentFromDocument(doc),
      "Before the table.\n\n| A |\n| --- |\n\nAfter the table."
    );
  });

  it("keeps column alignment and inline marks in cells", () => {
    const strong = s.nodes.table_cell.create(null, [
      s.nodes.paragraph.create(null, [
        s.text("Apple", [s.marks.strong.create()]),
      ]),
    ]);
    const linked = s.nodes.table_header.create({ align: "right" }, [
      s.nodes.paragraph.create(null, [
        s.text("Qty", [s.marks.link.create({ href: "https://example.com" })]),
      ]),
    ]);
    const doc = s.nodes.doc.create(null, [
      s.nodes.table.create(null, [
        s.nodes.table_row.create(null, [
          s.nodes.table_header.create({ align: "left" }, [p("Name")]),
          linked,
        ]),
        s.nodes.table_row.create(null, [strong, cell("3")]),
      ]),
    ]);
    assert.equal(
      buildContentFromDocument(doc),
      "| Name | [Qty](https://example.com) |\n| :--- | ---: |\n| **Apple** | 3 |\n"
    );
  });
});
