// Pure helpers for the sheet artifact: reading and writing CSV, cleaning it, and setting cells by
// their A1 address. Tested, so the data is changed only where it should be.

import { parse, unparse } from "papaparse";

export function parseCsv(text: string): string[][] {
  const parsed = parse<string[]>(text, { skipEmptyLines: false });
  return parsed.data.map((row) => (Array.isArray(row) ? row : [String(row)]));
}

// Rows are padded to the widest row, so every line has the same number of cells.
export function writeCsv(rows: string[][]): string {
  const width = Math.max(0, ...rows.map((row) => row.length));
  const padded = rows.map((row) => {
    const filled = row.slice();
    while (filled.length < width) {
      filled.push("");
    }
    return filled;
  });
  return unparse(padded, { newline: "\n" });
}

// Trims spaces in every cell, removes rows that are empty, and normalises line endings. The model
// is not asked to do this, so it can never change a value by accident.
export function cleanSheetCsv(text: string): string {
  const rows = parseCsv(text)
    .map((row) => row.map((cell) => cell.trim()))
    .filter((row) => row.some((cell) => cell !== ""));
  return writeCsv(rows);
}

// "A1" is row 1, column A. Returns zero-based row and column.
export function parseCellAddress(
  address: string
): { col: number; row: number } | null {
  const match = /^([A-Za-z]{1,3})([1-9][0-9]{0,5})$/.exec(address.trim());
  if (!match) {
    return null;
  }
  const letters = match[1].toUpperCase();
  let col = 0;
  for (const letter of letters) {
    col = col * 26 + (letter.charCodeAt(0) - 64);
  }
  return { col: col - 1, row: Number(match[2]) - 1 };
}

// Sets one cell, growing the grid with empty cells when the address is past its edge.
export function setCell(
  rows: string[][],
  address: string,
  value: string
): string[][] {
  const at = parseCellAddress(address);
  if (!at) {
    throw new Error(`"${address}" is not a cell address such as B3`);
  }
  const grid = rows.map((row) => [...row]);
  while (grid.length <= at.row) {
    grid.push([]);
  }
  const target = grid[at.row];
  while (target.length <= at.col) {
    target.push("");
  }
  target[at.col] = value;
  return grid;
}
