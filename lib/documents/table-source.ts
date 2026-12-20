import { parseCsv } from "@/lib/documents/csv";
import type { Block } from "@/lib/documents/model";

// A table's rows can come from a CSV file in the agent's sandbox, so a long table never has to be
// written out in the agent's own reply. Inline rows are limited to a page's worth; a file can hold
// many more. Pure apart from the file reader it is given, so it is tested without a sandbox.

export const INLINE_TABLE_ROWS = 500;
export const SOURCE_TABLE_ROWS = 20_000;

// A source file, and optionally the slice of its data rows to use. "from" and "to" are 1-based and
// inclusive, counted after the header row. Without them the whole file is used.
export type TableSource = {
  from?: number;
  header?: boolean;
  sandboxId: string;
  sandboxPath: string;
  to?: number;
};

// A table as the agent describes it: rows inline, or a source file to read them from.
export type TableInput = {
  caption?: string;
  columns: { align?: "left" | "center" | "right"; label: string }[];
  kind: "table";
  rows?: string[][];
  source?: TableSource;
};

type OtherBlock = Exclude<Block, { kind: "table" }>;

// Fills in the rows of every table that names a source file, and checks every table's rows.
// Returns the blocks ready to draw, or the reasons they cannot be drawn.
export async function resolveTableSources(
  blocks: (TableInput | OtherBlock)[],
  read: (source: TableSource) => Promise<Uint8Array>
): Promise<{ blocks: Block[]; errors: string[] }> {
  const errors: string[] = [];
  const resolved: Block[] = [];
  for (const [index, block] of blocks.entries()) {
    if (block.kind !== "table") {
      resolved.push(block);
      continue;
    }
    const where = `Table ${index + 1}`;
    const columns = block.columns.length;
    if (!block.source) {
      const rows = block.rows ?? [];
      if (rows.length === 0) {
        errors.push(
          `${where} has no rows. Give its rows, or a source file in the sandbox that holds them.`
        );
        continue;
      }
      if (rows.length > INLINE_TABLE_ROWS) {
        errors.push(
          `${where} has ${rows.length} rows inline. Put more than ${INLINE_TABLE_ROWS} rows in a CSV file in the sandbox and give the table its source.`
        );
        continue;
      }
      resolved.push({ ...block, rows });
      continue;
    }
    let rows: string[][];
    try {
      // Files are read one table after another, so a failure names the table it came from.
      // biome-ignore lint/performance/noAwaitInLoops: tables are read in order
      rows = parseCsv(new TextDecoder().decode(await read(block.source)));
    } catch (error) {
      errors.push(
        `${where}: the file could not be read (${error instanceof Error ? error.message : "unknown error"}).`
      );
      continue;
    }
    if (block.source.header !== false && rows.length > 0) {
      rows = rows.slice(1);
    }
    const { from, to } = block.source;
    if (from !== undefined || to !== undefined) {
      const start = (from ?? 1) - 1;
      const end = to ?? rows.length;
      if (start < 0 || end < start || start >= rows.length) {
        errors.push(
          `${where}: the rows ${from ?? 1} to ${to ?? rows.length} are not in the file, which has ${rows.length} data rows.`
        );
        continue;
      }
      rows = rows.slice(start, end);
    }
    const bad = rows.findIndex((row) => row.length !== columns);
    if (bad >= 0) {
      errors.push(
        `${where}: row ${bad + 1} of the file has ${rows[bad].length} cells, and the table has ${columns} columns.`
      );
      continue;
    }
    if (rows.length > SOURCE_TABLE_ROWS) {
      errors.push(
        `${where}: the file has ${rows.length} rows; the limit is ${SOURCE_TABLE_ROWS}.`
      );
      continue;
    }
    resolved.push({
      caption: block.caption,
      columns: block.columns,
      kind: "table",
      rows,
    });
  }
  return { blocks: resolved, errors: errors.slice(0, 5) };
}
