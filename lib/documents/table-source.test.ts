import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseCsv } from "@/lib/documents/csv";
import {
  INLINE_TABLE_ROWS,
  resolveTableSources,
  type TableInput,
} from "@/lib/documents/table-source";

describe("parseCsv", () => {
  it("reads plain cells and both line endings", () => {
    assert.deepEqual(parseCsv("a,b\r\n1,2\n3,4\n"), [
      ["a", "b"],
      ["1", "2"],
      ["3", "4"],
    ]);
  });

  it("reads quoted cells with commas, quotes and line breaks", () => {
    assert.deepEqual(
      parseCsv('name,note\n"Smith, J","said ""hello""\nthen left"\n'),
      [
        ["name", "note"],
        ["Smith, J", 'said "hello"\nthen left'],
      ]
    );
  });
});

const columns: TableInput["columns"] = [
  { label: "ID" },
  { align: "right", label: "Amount" },
];
const reader = (text: string) => async () => new TextEncoder().encode(text);

describe("resolveTableSources", () => {
  it("fills a table's rows from its file, without the header row", async () => {
    const result = await resolveTableSources(
      [
        {
          columns,
          kind: "table",
          source: { sandboxId: "s", sandboxPath: "r.csv" },
        },
      ],
      reader("ID,Amount\n1,10\n2,20\n")
    );
    assert.deepEqual(result.errors, []);
    const [table] = result.blocks;
    assert.ok(table.kind === "table" && table.rows.length === 2);
  });

  it("keeps the header row when the file has none", async () => {
    const result = await resolveTableSources(
      [
        {
          columns,
          kind: "table",
          source: { header: false, sandboxId: "s", sandboxPath: "r.csv" },
        },
      ],
      reader("1,10\n2,20\n")
    );
    assert.deepEqual(result.errors, []);
    assert.ok(
      result.blocks[0].kind === "table" && result.blocks[0].rows.length === 2
    );
  });

  it("names the row where the file has the wrong number of cells", async () => {
    const result = await resolveTableSources(
      [
        {
          columns,
          kind: "table",
          source: { sandboxId: "s", sandboxPath: "r.csv" },
        },
      ],
      reader("ID,Amount\n1,10\n2\n")
    );
    assert.match(result.errors[0], /row 2 of the file has 1 cells/);
  });

  it("refuses more inline rows than a table can hold inline", async () => {
    const rows = Array.from({ length: INLINE_TABLE_ROWS + 1 }, (_, i) => [
      String(i),
      "1",
    ]);
    const result = await resolveTableSources(
      [{ columns, kind: "table", rows }],
      reader("")
    );
    assert.match(result.errors[0], /in a CSV file/);
  });

  it("keeps inline tables as they are", async () => {
    const result = await resolveTableSources(
      [{ columns, kind: "table", rows: [["1", "10"]] }],
      reader("")
    );
    assert.deepEqual(result.errors, []);
    assert.ok(
      result.blocks[0].kind === "table" && result.blocks[0].rows.length === 1
    );
  });

  it("refuses an empty table, so an empty PDF is never made", async () => {
    const result = await resolveTableSources(
      [{ columns, kind: "table" }],
      reader("")
    );
    assert.match(result.errors[0], /has no rows/);
  });
});
