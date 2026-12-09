import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parsePartialJson } from "@/lib/invoices/partial-json";

describe("parsePartialJson", () => {
  it("reads a complete object", () => {
    assert.deepEqual(parsePartialJson('{"customerName":"Ama"}'), {
      customerName: "Ama",
    });
  });

  it("reads an invoice that is still being written", () => {
    const partial =
      '{"customerName":"Ama","lines":[{"description":"Consult","quantity":"2","unitPr';
    const parsed = parsePartialJson(partial) as {
      customerName: string;
      lines: { description: string }[];
    };
    assert.equal(parsed.customerName, "Ama");
    assert.equal(parsed.lines[0].description, "Consult");
  });

  it("handles a half-written string and a dangling key", () => {
    assert.ok(parsePartialJson('{"customerName":"Am') !== null);
    assert.ok(parsePartialJson('{"customerName":"Ama","notes"') !== null);
  });

  it("returns null for text that is not an object yet, and never throws", () => {
    assert.equal(parsePartialJson("Sure, here it is"), null);
    assert.equal(parsePartialJson(""), null);
    assert.equal(parsePartialJson("{{{{"), null);
  });
});
