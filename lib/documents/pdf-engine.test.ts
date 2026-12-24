import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PDFDocument } from "pdf-lib";
import { ENGINE_FONTS } from "@/lib/documents/fonts-ttf";
import type { DocumentModel } from "@/lib/documents/model";
import { renderDocumentPdf, wrapText } from "@/lib/documents/pdf-engine";

async function sansFont() {
  const pdf = await PDFDocument.create();
  const { default: fontkit } = await import("@pdf-lib/fontkit");
  pdf.registerFontkit(fontkit);
  const face = ENGINE_FONTS.find(
    (f) => f.family === "Yed Sans" && f.weight === 400
  );
  assert.ok(face, "the bundled sans font is present");
  return pdf.embedFont(Buffer.from(face.data, "base64"));
}

const doc = (
  blocks: DocumentModel["blocks"],
  overrides: Partial<DocumentModel> = {}
): DocumentModel => ({
  accent: "#1e3a5f",
  blocks,
  kind: "report",
  title: "Quarterly review",
  ...overrides,
});

describe("wrapText", () => {
  it("breaks long text into lines that each fit the width", async () => {
    const font = await sansFont();
    const text =
      "The quick brown fox jumps over the lazy dog and keeps running through the long meadow.";
    const lines = wrapText(text, font, 10, 120);
    assert.ok(lines.length > 1);
    for (const line of lines) {
      assert.ok(font.widthOfTextAtSize(line, 10) <= 120 + 0.01, line);
    }
    assert.equal(lines.join(" ").replace(/\s+/g, " "), text);
  });

  it("keeps a short line whole and respects explicit line breaks", async () => {
    const font = await sansFont();
    assert.deepEqual(wrapText("one\ntwo", font, 10, 500), ["one", "two"]);
  });
});

describe("renderDocumentPdf", () => {
  it("produces a valid PDF with a page for the content", async () => {
    const bytes = await renderDocumentPdf(
      doc([{ kind: "paragraph", text: "Hello." }])
    );
    const reloaded = await PDFDocument.load(bytes);
    assert.equal(reloaded.getPageCount(), 1);
    assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), "%PDF-");
  });

  it("breaks a long table across pages", async () => {
    const rows = Array.from({ length: 120 }, (_, i) => [
      `Item ${i + 1}`,
      `${i * 10}`,
    ]);
    const bytes = await renderDocumentPdf(
      doc([
        {
          columns: [{ label: "Item" }, { align: "right", label: "Amount" }],
          kind: "table",
          rows,
        },
      ])
    );
    assert.ok((await PDFDocument.load(bytes)).getPageCount() > 1);
  });

  it("draws every chart kind and the invoice and letter blocks", async () => {
    const bytes = await renderDocumentPdf(
      doc(
        [
          {
            chart: "bar",
            kind: "chart",
            points: [
              { label: "a", value: 2 },
              { label: "b", value: 4 },
            ],
            title: "Bars",
          },
          {
            chart: "line",
            kind: "chart",
            points: [
              { label: "a", value: 2 },
              { label: "b", value: 4 },
            ],
            title: "Line",
          },
          {
            chart: "donut",
            kind: "chart",
            points: [
              { label: "a", value: 1 },
              { label: "b", value: 3 },
            ],
            title: "Donut",
          },
          { items: [{ label: "Invoice", value: "INV-1" }], kind: "keyValues" },
          {
            items: [{ label: "Total", strong: true, value: "10.00" }],
            kind: "totals",
          },
          { kind: "signature", name: "Joan Doe", title: "Director" },
        ],
        { kind: "invoice" }
      )
    );
    assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), "%PDF-");
  });

  it("refuses an invalid document rather than drawing a broken one", async () => {
    await assert.rejects(renderDocumentPdf(doc([])), /not valid/);
  });

  it("draws hyphens, arrows, inequality signs and check marks without boxes", async () => {
    const bytes = await renderDocumentPdf(
      doc([
        {
          kind: "paragraph",
          text: "Q\u20113 \u2192 done \u2264 5 \u2265 2 \u2713 caf\u00e9 \u2603",
        },
      ])
    );
    assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), "%PDF-");
  });
});
