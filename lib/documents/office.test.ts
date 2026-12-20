import assert from "node:assert/strict";
import { describe, it } from "node:test";
import ExcelJS from "exceljs";
import { cellValue, renderXlsx, sheetName } from "@/lib/documents/excel";
import { imageSize } from "@/lib/documents/image-size";
import type { DocumentModel } from "@/lib/documents/model";
import { renderDocumentPdf } from "@/lib/documents/pdf-engine";
import { renderDocx } from "@/lib/documents/word";

const PIXEL_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64"
);

describe("cellValue", () => {
  it("turns numbers into numbers, with thousands separators removed", () => {
    assert.deepEqual(cellValue("2,556"), { value: 2556 });
    assert.deepEqual(cellValue("37"), { value: 37 });
  });

  it("turns percentages into fractions with a percent format", () => {
    assert.deepEqual(cellValue("24.0%"), { format: "0.0%", value: 0.24 });
  });

  it("keeps identifiers and leading zeros as text", () => {
    assert.deepEqual(cellValue("C-1011"), { value: "C-1011" });
    assert.deepEqual(cellValue("007"), { value: "007" });
  });
});

describe("sheetName", () => {
  it("removes characters Excel forbids and keeps names to 31 characters", () => {
    const name = sheetName(
      "Records: 1/500 [draft] and a very long heading that goes past the limit",
      new Set()
    );
    assert.ok(name.length <= 31);
    assert.ok(!/[[\]:*?/\\]/.test(name));
  });

  it("makes each name unique within the workbook", () => {
    const taken = new Set<string>();
    assert.equal(sheetName("Records", taken), "Records");
    assert.equal(sheetName("records", taken), "records 2");
  });
});

describe("imageSize", () => {
  it("reads the size of a PNG from its header", () => {
    assert.deepEqual(imageSize(PIXEL_PNG, "png"), { height: 1, width: 1 });
  });

  it("returns nothing for bytes that are not an image", () => {
    assert.equal(imageSize(new Uint8Array([1, 2, 3]), "png"), null);
  });
});

const sample = (): DocumentModel => ({
  accent: "#1e3a5f",
  blocks: [
    { kind: "heading", level: 2, text: "Volume" },
    {
      columns: [
        { label: "Account" },
        { align: "right", label: "Amount" },
        { align: "right", label: "Share" },
      ],
      kind: "table",
      rows: [
        ["Acme", "2,556", "12%"],
        ["Beta", "1,000", "5.5%"],
      ],
    },
    {
      items: [{ label: "Total", strong: true, value: "3,556" }],
      kind: "totals",
    },
    {
      chart: "bar",
      kind: "chart",
      points: [{ label: "Oct", value: 120 }],
      title: "Calls",
      unit: "calls",
    },
  ],
  kind: "report",
  title: "Quarterly review",
});

describe("renderXlsx", () => {
  it("writes a workbook whose tables keep their numbers", async () => {
    const buffer = await renderXlsx(sample());
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(
      new Uint8Array(buffer).slice().buffer as ArrayBuffer
    );
    const names = workbook.worksheets.map((sheet) => sheet.name);
    assert.deepEqual(names, ["Summary", "Volume", "Chart 1 Calls"]);
    const volume = workbook.getWorksheet("Volume");
    assert.equal(volume?.getCell("B2").value, 2556);
    assert.equal(volume?.getCell("C2").value, 0.12);
    assert.equal(volume?.getCell("C2").numFmt, "0.0%");
  });

  it("puts the totals on the summary sheet as numbers", async () => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(
      new Uint8Array(await renderXlsx(sample())).slice().buffer as ArrayBuffer
    );
    const summary = workbook.getWorksheet("Summary");
    const totalRow = [1, 2, 3, 4, 5, 6, 7, 8].find(
      (index) => summary?.getCell(`A${index}`).value === "Total"
    );
    assert.ok(totalRow, "the total row is on the summary sheet");
    assert.equal(summary?.getCell(`B${totalRow}`).value, 3556);
  });
});

describe("renderDocx", () => {
  it("writes a Word file, which is a zip archive", async () => {
    const buffer = await renderDocx(sample());
    assert.equal(buffer.subarray(0, 2).toString(), "PK");
    assert.ok(buffer.length > 2000);
  });
});

// A plain test logo, drawn here, so the tests never depend on any company's artwork.
const TEST_SVG = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60" viewBox="0 0 120 60"><rect width="120" height="60" fill="#1e3a5f"/><circle cx="30" cy="30" r="18" fill="#f59e0b"/></svg>'
).toString("base64");

describe("an SVG logo in each format", () => {
  const withLogo = (): DocumentModel => ({
    ...sample(),
    logo: `data:image/svg+xml;base64,${TEST_SVG}`,
  });

  it("writes a Word file with the SVG logo", async () => {
    const buffer = await renderDocx(withLogo());
    assert.equal(buffer.subarray(0, 2).toString(), "PK");
  });

  it("writes a spreadsheet with the SVG logo drawn from its PNG", async () => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(
      new Uint8Array(await renderXlsx(withLogo())).slice().buffer as ArrayBuffer
    );
    assert.equal(workbook.worksheets[0].name, "Summary");
  });

  it("writes a PDF with the SVG logo", async () => {
    const bytes = await renderDocumentPdf(withLogo());
    assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), "%PDF-");
  });

  it("writes each format with no logo at all, when the company has none", async () => {
    assert.equal((await renderDocx(sample())).subarray(0, 2).toString(), "PK");
    assert.equal(
      Buffer.from(await renderDocumentPdf(sample()))
        .subarray(0, 5)
        .toString(),
      "%PDF-"
    );
  });
});
