import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { invoiceErrorContent, readDraft } from "@/lib/invoices/draft";
import { parsePartialJson } from "@/lib/invoices/partial-json";

describe("readDraft", () => {
  it("accepts a finished draft", () => {
    const result = readDraft(
      JSON.stringify({
        customerName: "Ama",
        dueDate: "2026-12-30",
        lines: [
          {
            description: "Consulting",
            quantity: "2",
            taxRate: "15",
            unitPrice: "50",
          },
        ],
      })
    );
    assert.equal(result.ok, true);
  });

  it("explains what to fix, in the owner's words", () => {
    const result = readDraft(
      JSON.stringify({
        customerName: "Ama",
        dueDate: "2026-12-30",
        lines: [{ description: "x", quantity: "two", unitPrice: "5" }],
      })
    );
    assert.equal(result.ok, false);
    assert.match(result.ok ? "" : result.error, /lines\.0\.quantity/);
  });

  it("refuses text that is not JSON, without throwing", () => {
    const result = readDraft("Here is your invoice");
    assert.equal(result.ok, false);
  });

  it("builds an error document that keeps the draft text for the owner to see", () => {
    const content = JSON.parse(invoiceErrorContent("bad", "draft text"));
    assert.equal(content.kind, "invoice-error");
    assert.equal(content.draftText, "draft text");
  });

  it("reads a draft wrapped in a code fence, numbers sent as JSON numbers, and empty optional fields", () => {
    const fenced =
      "```json\n" +
      JSON.stringify({
        customerEmail: "",
        customerName: "Ama",
        dueDate: "2026-12-30",
        lines: [{ description: "x", quantity: 2, taxRate: 15, unitPrice: 50 }],
        notes: "",
      }) +
      "\n```";
    const result = readDraft(fenced);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.draft.lines[0].quantity, "2");
      assert.equal(result.draft.lines[0].unitPrice, "50");
      assert.equal(result.draft.customerEmail, null);
      assert.equal(result.draft.notes, null);
    }
  });

  it("lets the panel follow a draft that is wrapped in a code fence while it streams", () => {
    const parsed = parsePartialJson(
      '```json\n{"customerName":"Ama","lines":[{"description":"Con'
    ) as { customerName: string } | null;
    assert.equal(parsed?.customerName, "Ama");
  });
});
