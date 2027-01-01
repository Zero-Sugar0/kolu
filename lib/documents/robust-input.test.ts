import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseAgentBlocks } from "@/lib/documents/block-schema";
import { renderXlsx } from "@/lib/documents/excel";
import { markdownToBlocks } from "@/lib/documents/markdown-blocks";
import { renderDocumentPdf } from "@/lib/documents/pdf-engine";
import { parseRichText } from "@/lib/documents/rich-text";
import { resolveTableSources } from "@/lib/documents/table-source";
import { pdfDocumentInput } from "@/lib/documents/tool-input";
import { renderDocx } from "@/lib/documents/word";

describe("the production failure shapes", () => {
  it("reads type-keyed blocks, synonyms, and a footer block on the first parse", () => {
    const blocks = Array.from({ length: 33 }, (_, index) => ({
      text: `Paragraph ${index + 1}`,
      type: index === 0 ? "Heading" : index === 32 ? "footer" : "paragraph",
    }));
    const result = parseAgentBlocks(blocks, undefined);
    assert.deepEqual(result.errors, []);
    assert.equal(result.footer, "Paragraph 33");
    assert.equal(result.blocks[0]?.kind, "heading");
    assert.equal(result.blocks.length, 32);
  });

  it("maps synonyms such as h1, list, quote, divider and page_break", () => {
    const result = parseAgentBlocks(
      [
        { text: "Title", type: "h1" },
        { items: ["One", "Two"], type: "bullet_list" },
        { items: ["First", "Second"], type: "numbered" },
        { text: "Note this", type: "quote" },
        { type: "divider" },
        { type: "page_break" },
        { items: [{ label: "Due", value: "Friday" }], type: "kv" },
        { src: "https://example.com/a.png", type: "img" },
      ],
      undefined
    );
    assert.deepEqual(result.errors, []);
    assert.deepEqual(
      result.blocks.map((block) => block.kind),
      [
        "heading",
        "bullets",
        "bullets",
        "callout",
        "divider",
        "pageBreak",
        "keyValues",
        "image",
      ]
    );
    assert.equal(
      result.blocks[2]?.kind === "bullets" && result.blocks[2].ordered,
      true
    );
  });
});

describe("markdown documents", () => {
  it("turns markdown into headings, lists, tables, quotes and code", () => {
    const blocks = markdownToBlocks(`# Report

Hello **world**.

- one
- two

1. first
2. second

> A note

| Item | Amount |
| --- | ---: |
| Design | 10 |

\`\`\`
const x = 1
\`\`\`
`);
    const parsed = parseAgentBlocks(blocks, undefined);
    assert.deepEqual(parsed.errors, []);
    assert.ok(parsed.blocks.some((block) => block.kind === "heading"));
    assert.ok(parsed.blocks.some((block) => block.kind === "table"));
    assert.ok(parsed.blocks.some((block) => block.kind === "callout"));
    assert.ok(parsed.blocks.some((block) => block.kind === "code"));
    assert.ok(
      parsed.blocks.some(
        (block) => block.kind === "bullets" && block.ordered === true
      )
    );
  });

  it("accepts a markdown-only tool payload and draws PDF, Word and Excel", async () => {
    const payload = {
      accent: "#1e3a5f",
      kind: "report" as const,
      markdown: "# Weekly report\n\nHello **team**.\n\n- Ship the draft\n",
      title: "Weekly report",
    };
    assert.equal(pdfDocumentInput.safeParse(payload).success, true);
    const parsed = parseAgentBlocks(
      markdownToBlocks(payload.markdown),
      undefined
    );
    const resolved = await resolveTableSources(
      parsed.blocks,
      async () => new Uint8Array()
    );
    const doc = {
      accent: payload.accent,
      blocks: resolved.blocks,
      kind: payload.kind,
      title: payload.title,
    };
    const pdf = await renderDocumentPdf(doc);
    assert.equal(Buffer.from(pdf.slice(0, 5)).toString(), "%PDF-");
    const word = await renderDocx(doc);
    assert.ok(word.length > 100);
    const sheet = await renderXlsx(doc);
    assert.ok(sheet.length > 100);
  });
});

describe("rich text and long tables", () => {
  it("parses bold, italic and links", () => {
    const runs = parseRichText(
      "See **bold** and *italic* and [Yed](https://example.com)."
    );
    assert.ok(runs.some((run) => run.bold && run.text === "bold"));
    assert.ok(runs.some((run) => run.italic && run.text === "italic"));
    assert.ok(runs.some((run) => run.href === "https://example.com"));
  });

  it("draws a long table without failing", async () => {
    const rows = Array.from({ length: 80 }, (_, index) => [
      `Row ${index + 1}`,
      `${index + 1}.00`,
    ]);
    const parsed = parseAgentBlocks(
      [
        {
          columns: [{ label: "Item" }, { align: "right", label: "Amount" }],
          kind: "table",
          rows,
        },
      ],
      undefined
    );
    const resolved = await resolveTableSources(
      parsed.blocks,
      async () => new Uint8Array()
    );
    const pdf = await renderDocumentPdf({
      accent: "#1e3a5f",
      blocks: resolved.blocks,
      kind: "invoice",
      title: "Long invoice",
    });
    assert.equal(Buffer.from(pdf.slice(0, 5)).toString(), "%PDF-");
  });
});
