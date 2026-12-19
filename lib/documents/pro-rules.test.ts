import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { niceTicks } from "@/lib/documents/charts";
import {
  type DocumentModel,
  isAllowedImageSource,
  validateDocument,
} from "@/lib/documents/model";

describe("niceTicks", () => {
  it("picks round steps from zero that reach the largest value", () => {
    const { top, ticks } = niceTicks(180);
    assert.equal(ticks[0], 0);
    assert.ok(top >= 180);
    for (let i = 1; i < ticks.length; i += 1) {
      assert.ok(
        Math.abs(ticks[i] - ticks[i - 1] - (ticks[1] - ticks[0])) < 1e-9,
        "even steps"
      );
    }
  });

  it("works for small values as well as large ones", () => {
    assert.ok(niceTicks(0.3).top >= 0.3);
    assert.ok(niceTicks(4200).top >= 4200);
  });
});

describe("image sources", () => {
  it("accepts https addresses and PNG or JPEG data URLs only", () => {
    assert.equal(isAllowedImageSource("https://example.com/logo.png"), true);
    assert.equal(
      isAllowedImageSource("data:image/png;base64,iVBORw0KGgo="),
      true
    );
    assert.equal(isAllowedImageSource("http://example.com/logo.png"), false);
    assert.equal(isAllowedImageSource("data:image/gif;base64,R0lGOD=="), false);
  });
});

describe("validateDocument for the new options", () => {
  const base: DocumentModel = {
    accent: "#1e3a5f",
    blocks: [{ kind: "paragraph", text: "x" }],
    kind: "report",
    title: "T",
  };
  it("allows a cover and contents on reports", () => {
    assert.deepEqual(
      validateDocument({ ...base, contents: true, cover: true }),
      []
    );
  });
  it("refuses a cover on an invoice", () => {
    assert.ok(
      validateDocument({ ...base, cover: true, kind: "invoice" }).length > 0
    );
  });
  it("refuses a logo that is not an allowed image source", () => {
    assert.ok(
      validateDocument({ ...base, logo: "javascript:alert(1)" }).length > 0
    );
  });
});

import { PDFDocument } from "pdf-lib";
import { columnWidths, renderDocumentPdf } from "@/lib/documents/pdf-engine";

// A 1 by 1 blue PNG, as a data URL, for tests that need an image.
const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

describe("renderDocumentPdf: the new options", () => {
  const report = (overrides: Partial<DocumentModel> = {}): DocumentModel => ({
    accent: "#1e3a5f",
    blocks: [
      { kind: "heading", level: 2, text: "First" },
      { kind: "paragraph", text: "One." },
      { kind: "heading", level: 2, text: "Second" },
      { kind: "paragraph", text: "Two." },
    ],
    kind: "report",
    title: "Report",
    ...overrides,
  });

  it("adds a cover page in front of the content", async () => {
    const plain = await PDFDocument.load(await renderDocumentPdf(report()));
    const withCover = await PDFDocument.load(
      await renderDocumentPdf(report({ cover: true }))
    );
    assert.equal(withCover.getPageCount(), plain.getPageCount() + 1);
  });

  it("adds a contents page with a link for every section", async () => {
    const withContents = await PDFDocument.load(
      await renderDocumentPdf(report({ contents: true }))
    );
    const plain = await PDFDocument.load(await renderDocumentPdf(report()));
    assert.equal(withContents.getPageCount(), plain.getPageCount() + 1);
    const links = withContents.getPage(0).node.Annots();
    assert.ok(
      links && links.size() >= 2,
      "each section has a link on the contents page"
    );
  });

  it("draws an image from a data URL", async () => {
    const bytes = await renderDocumentPdf({
      accent: "#1e3a5f",
      blocks: [
        { alt: "A blue square", kind: "image", src: PIXEL, width: "half" },
      ],
      kind: "report",
      logo: PIXEL,
      title: "Image",
    });
    assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), "%PDF-");
  });

  it("names the image when it cannot be loaded, instead of drawing a broken page", async () => {
    await assert.rejects(
      renderDocumentPdf({
        accent: "#1e3a5f",
        blocks: [
          {
            alt: "Broken",
            kind: "image",
            src: "https://127.0.0.1:1/missing.png",
          },
        ],
        kind: "report",
        title: "Image",
      }),
      /Broken/
    );
  });

  it("refuses a cover on an invoice", async () => {
    await assert.rejects(
      renderDocumentPdf({ ...report(), cover: true, kind: "invoice" }),
      /not valid/
    );
  });
});

describe("columnWidths", () => {
  it("gives the wide column more room than the narrow one, and fills the content width", async () => {
    const pdf = await PDFDocument.create();
    const { default: fontkit } = await import("@pdf-lib/fontkit");
    pdf.registerFontkit(fontkit);
    const { ENGINE_FONTS } = await import("@/lib/documents/fonts-ttf");
    const face = ENGINE_FONTS.find(
      (f) => f.family === "Yed Sans" && f.weight === 400
    );
    const sans = await pdf.embedFont(Buffer.from(face?.data ?? "", "base64"));
    const widths = columnWidths(
      [{ label: "ID" }, { label: "Description" }],
      [
        [
          "1",
          "A much longer description of the customer and the work that was done",
        ],
      ],
      { sans, sansBold: sans, serif: sans, serifBold: sans }
    );
    assert.ok(widths[1] > widths[0] * 3);
    assert.ok(Math.abs(widths[0] + widths[1] - 483.28) < 0.5);
  });
});
