import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PDFDocument, StandardFonts } from "pdf-lib";
import {
  chunkText,
  entriesForDocument,
  extractDocumentText,
  normalizeText,
  UploadError,
  uploadKindFor,
} from "./documents";
import { KNOWLEDGE_CONTENT_MAX } from "./rules";

async function pdfWith(lines: string[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const [index, line] of lines.entries()) {
    page.drawText(line, { font, size: 12, x: 50, y: 720 - index * 18 });
  }
  return await doc.save();
}

describe("upload kinds", () => {
  it("accepts txt, md and pdf only", () => {
    assert.equal(uploadKindFor("policy.PDF"), "pdf");
    assert.equal(uploadKindFor("notes.md"), "md");
    assert.equal(uploadKindFor("menu.txt"), "txt");
    assert.equal(uploadKindFor("sheet.xlsx"), null);
    assert.equal(uploadKindFor("pdf"), null);
  });
});

describe("normalizeText", () => {
  it("fixes line endings and blank lines but keeps structure", () => {
    const raw = "\uFEFF# Title\r\n\r\n\r\n\r\n- item one   \n  - nested\n";
    assert.equal(normalizeText(raw), "# Title\n\n- item one\n  - nested");
  });
});

describe("chunkText", () => {
  it("keeps short text in one chunk", () => {
    assert.deepEqual(chunkText("Hours: 9 to 5."), ["Hours: 9 to 5."]);
  });

  it("splits at paragraphs and never exceeds the entry limit", () => {
    const paragraph = "A sentence about refunds. ".repeat(200);
    const text = [paragraph, paragraph, paragraph].join("\n\n");
    const chunks = chunkText(text);
    assert.ok(chunks.length > 1);
    for (const chunk of chunks) {
      assert.ok(chunk.length <= KNOWLEDGE_CONTENT_MAX);
    }
    assert.equal(
      chunks.join(" ").replaceAll(/\s+/g, " ").trim().length >=
        text.length * 0.99,
      true
    );
  });
});

describe("extractDocumentText", () => {
  it("reads a text file as UTF-8", async () => {
    const bytes = new TextEncoder().encode("Refunds within 14 days.\r\n");
    assert.equal(
      await extractDocumentText("txt", bytes),
      "Refunds within 14 days."
    );
  });

  it("reads the text of a PDF", async () => {
    const bytes = await pdfWith([
      "Refund policy: 14 days",
      "Opening hours: 9 to 5",
    ]);
    const text = await extractDocumentText("pdf", bytes);
    assert.match(text, /Refund policy: 14 days/);
    assert.match(text, /Opening hours: 9 to 5/);
  });

  it("refuses a file that is not a PDF", async () => {
    await assert.rejects(
      extractDocumentText("pdf", new TextEncoder().encode("hello")),
      UploadError
    );
  });
});

describe("entriesForDocument", () => {
  it("numbers the parts of a long document", () => {
    const text = Array.from({ length: 4 }, () => "x".repeat(6000)).join("\n\n");
    const entries = entriesForDocument("Pricing guide.pdf", text);
    assert.ok(entries.length > 1);
    assert.equal(entries[0].title, `Pricing guide (1 of ${entries.length})`);
  });

  it("refuses an empty document with a clear reason", () => {
    assert.throws(
      () => entriesForDocument("scan.pdf", "   "),
      /paste the text/
    );
  });
});
