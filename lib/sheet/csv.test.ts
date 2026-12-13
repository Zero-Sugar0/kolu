import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cleanSheetCsv,
  parseCellAddress,
  parseCsv,
  setCell,
  writeCsv,
} from "@/lib/sheet/csv";

describe("cleanSheetCsv", () => {
  it("trims cells, drops empty rows, and keeps every value otherwise", () => {
    const dirty = "Name , Amount\n\n  Ama , 12.50 \n   ,   \nKofi,8\n";
    assert.equal(cleanSheetCsv(dirty), "Name,Amount\nAma,12.50\nKofi,8");
  });

  it("keeps quoted commas and quotes intact", () => {
    const text = 'Item,Note\n"Rice, 5kg","said ""hi"""\n';
    assert.deepEqual(parseCsv(cleanSheetCsv(text))[1], [
      "Rice, 5kg",
      'said "hi"',
    ]);
  });
});

describe("parseCellAddress", () => {
  it("reads A1 addresses, including two letters", () => {
    assert.deepEqual(parseCellAddress("A1"), { col: 0, row: 0 });
    assert.deepEqual(parseCellAddress("b3"), { col: 1, row: 2 });
    assert.deepEqual(parseCellAddress("AA10"), { col: 26, row: 9 });
    assert.equal(parseCellAddress("3B"), null);
    assert.equal(parseCellAddress("A0"), null);
  });
});

describe("setCell", () => {
  it("changes one cell and grows the grid when the address is past its edge", () => {
    const grid = setCell([["a", "b"]], "C3", "x");
    assert.equal(writeCsv(grid), "a,b,\n,,\n,,x");
  });

  it("refuses an address that is not a cell", () => {
    assert.throws(() => setCell([["a"]], "nope", "x"));
  });
});
