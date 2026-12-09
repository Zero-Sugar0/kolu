import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { InvoiceView } from "@/components/chat/invoice-view";

const finalDoc = JSON.stringify({
  amountPaid: "0.00",
  balanceDue: "114.99",
  currency: "GHS",
  customerEmail: "ama@example.com",
  customerName: "Ama Mensah",
  dueDate: "2026-12-30",
  invoiceId: "00000000-0000-0000-0000-000000000001",
  issueDate: "2026-12-01",
  kind: "invoice",
  lines: [
    {
      amount: "99.99",
      description: "Consulting",
      quantity: "3",
      tax: "15.00",
      taxRate: "15",
      unitPrice: "33.33",
    },
  ],
  notes: "Thank you",
  number: "INV-2026-0001",
  status: "sent",
  subtotal: "99.99",
  taxTotal: "15.00",
  total: "114.99",
});

describe("InvoiceView renders", () => {
  it("shows the finished invoice with its number, lines and totals", () => {
    const html = renderToStaticMarkup(
      <InvoiceView content={finalDoc} status="idle" />
    );
    assert.match(html, /INV-2026-0001/);
    assert.match(html, /GHS 114.99/);
    assert.match(html, /Consulting/);
    assert.match(html, /md:hidden/); // the phone layout exists
    assert.match(html, /hidden overflow-x-auto md:block/); // the table exists from md up
  });

  it("shows the draft while it is being written, without crashing", () => {
    const html = renderToStaticMarkup(
      <InvoiceView
        content='{"customerName":"Ama","lines":[{"description":"Consult","quan'
        status="streaming"
      />
    );
    assert.match(html, /Drafting/);
    assert.match(html, /Ama/);
  });

  it("shows an error with the draft text, and nothing crashes on empty input", () => {
    const err = JSON.stringify({
      draftText: "{bad",
      error: "The invoice draft needs a fix",
      kind: "invoice-error",
    });
    assert.match(
      renderToStaticMarkup(<InvoiceView content={err} status="idle" />),
      /needs a fix/
    );
    assert.doesNotThrow(() =>
      renderToStaticMarkup(<InvoiceView content="" status="streaming" />)
    );
  });
});
