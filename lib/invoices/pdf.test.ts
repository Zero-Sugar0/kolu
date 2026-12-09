import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PDFDocument } from "pdf-lib";
import { renderInvoicePdf, toPdfText } from "@/lib/invoices/pdf";

const sample = {
  business: { address: "1 Ring Road, Accra", name: "Yed Traders" },
  invoice: {
    amountPaid: "0.00",
    currency: "GHS",
    customerEmail: "ama@example.com",
    customerName: "Ama Mensah",
    dueDate: "2026-12-30",
    issueDate: "2026-12-01",
    lines: [
      {
        amount: "99.99",
        description: "Consulting — café visit",
        quantity: "3",
        tax: "15.00",
        taxRate: "15",
        unitPrice: "33.33",
      },
    ],
    notes: "Thank you.",
    number: "INV-2026-0001",
    status: "sent",
    subtotal: "99.99",
    taxTotal: "15.00",
    total: "114.99",
  },
};

describe("toPdfText", () => {
  it("replaces characters the standard fonts cannot draw", () => {
    assert.equal(toPdfText("café 😀"), "café ?");
    assert.ok(toPdfText("x".repeat(300), 20).length <= 20);
  });
});

describe("renderInvoicePdf", () => {
  it("produces a valid PDF with the invoice in it", async () => {
    const bytes = await renderInvoicePdf(sample);
    assert.equal(new TextDecoder().decode(bytes.slice(0, 4)), "%PDF");
    const doc = await PDFDocument.load(bytes);
    assert.equal(doc.getPageCount(), 1);
  });

  it("adds pages for long invoices rather than drawing off the page", async () => {
    const lines = Array.from({ length: 60 }, (_, i) => ({
      ...sample.invoice.lines[0],
      description: `Item ${i + 1}`,
    }));
    const bytes = await renderInvoicePdf({
      ...sample,
      invoice: { ...sample.invoice, lines },
    });
    const doc = await PDFDocument.load(bytes);
    assert.ok(doc.getPageCount() > 1);
  });
});
