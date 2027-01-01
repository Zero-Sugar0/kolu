import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseAgentBlocks } from "@/lib/documents/block-schema";
import { renderDocumentPdf } from "@/lib/documents/pdf-engine";
import { resolveTableSources } from "@/lib/documents/table-source";
import { pdfDocumentInput } from "@/lib/documents/tool-input";

// The three request shapes the agent actually sent in the failed calls. Each one must pass the
// tool's input check, be read without errors, and draw a PDF.

const columns = [
  { align: "left", label: "Record" },
  { align: "left", label: "Description" },
  { align: "right", label: "Amount" },
  { align: "right", label: "Share" },
];
const rows = [
  ["1", "Customer 1 placed an order.", "37", "0%"],
  ["2", "Customer 2 placed an order.", "74", "6%"],
];

const shapes = {
  "blocks as a JSON string": {
    accent: "#000080",
    blocks: JSON.stringify([
      { kind: "paragraph", text: "This report provides a concise overview." },
      { kind: "paragraph", text: "**Records**" },
      { caption: "Records 1 to 2", columns, kind: "table", rows },
    ]),
    footer: "Confidential",
    kind: "report" as const,
    title: "Large report",
  },
  "kind as the key, blocks as a list": {
    accent: "#000080",
    blocks: [
      {
        paragraph:
          "This report provides a concise overview of selected records.",
      },
      { paragraph: "**Records**" },
      { table: { caption: "Records 1 to 2", columns, rows } },
      { table: { caption: "Records 3 to 4", columns, rows } },
    ],
    footer: "Confidential",
    kind: "report" as const,
    title: "Large report",
  },
  "kind on every block, one table": {
    accent: "#000080",
    blocks: [
      { kind: "paragraph", text: "This report provides a concise overview." },
      { caption: "Records 1 to 2", columns, kind: "table", rows },
    ],
    footer: "Confidential",
    kind: "report" as const,
    title: "Large report Yed",
  },
};

describe("the request shapes from the failed calls", () => {
  for (const [name, payload] of Object.entries(shapes)) {
    it(`${name}: passes the input check, reads, and draws a PDF`, async () => {
      const input = pdfDocumentInput.safeParse(payload);
      assert.equal(input.success, true, "the input check accepts the request");

      const parsed = parseAgentBlocks(payload.blocks, payload.footer);
      assert.deepEqual(parsed.errors, [], "every block is read");
      assert.equal(parsed.footer, "Confidential");

      const resolved = await resolveTableSources(
        parsed.blocks,
        async () => new Uint8Array()
      );
      assert.deepEqual(resolved.errors, [], "every table has rows");

      const bytes = await renderDocumentPdf({
        accent: payload.accent,
        blocks: resolved.blocks,
        footer: parsed.footer,
        kind: payload.kind,
        title: payload.title,
      });
      assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), "%PDF-");
    });
  }

  it("keeps Markdown bold markers so the renderer can draw rich text", () => {
    const parsed = parseAgentBlocks(
      shapes["blocks as a JSON string"].blocks,
      undefined
    );
    const paragraph = parsed.blocks.find(
      (block) => block.kind === "paragraph" && block.text === "**Records**"
    );
    assert.ok(paragraph, "the bold markers stay on the paragraph");
  });
});
