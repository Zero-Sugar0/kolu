import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addMoney, computeInvoice, remainingDue } from "@/lib/invoices/money";

describe("computeInvoice", () => {
  it("rounds each line to pennies and adds the lines to the totals", () => {
    const result = computeInvoice([
      {
        description: "Consulting",
        quantity: "3",
        taxRate: "15",
        unitPrice: "33.33",
      },
      { description: "Setup", quantity: "1", unitPrice: "100" },
    ]);
    assert.equal(result.lines[0].amount, "99.99");
    assert.equal(result.lines[0].tax, "15.00");
    assert.equal(result.subtotal, "199.99");
    assert.equal(result.taxTotal, "15.00");
    assert.equal(result.total, "214.99");
  });

  it("uses decimal arithmetic, not floating point", () => {
    const result = computeInvoice([
      { description: "x", quantity: "1", unitPrice: "0.1" },
      { description: "y", quantity: "1", unitPrice: "0.2" },
    ]);
    assert.equal(result.total, "0.30");
  });

  it("rounds half up on the tax", () => {
    const result = computeInvoice([
      { description: "x", quantity: "1", taxRate: "10", unitPrice: "0.05" },
    ]);
    assert.equal(result.taxTotal, "0.01");
  });

  it("refuses bad input with a message the owner can act on", () => {
    assert.throws(() => computeInvoice([]), /at least one line/);
    assert.throws(
      () =>
        computeInvoice([{ description: " ", quantity: "1", unitPrice: "1" }]),
      /needs a description/
    );
    assert.throws(
      () =>
        computeInvoice([{ description: "x", quantity: "0", unitPrice: "1" }]),
      /above zero/
    );
    assert.throws(
      () =>
        computeInvoice([{ description: "x", quantity: "1", unitPrice: "-5" }]),
      /zero or more/
    );
    assert.throws(
      () =>
        computeInvoice([
          { description: "x", quantity: "1", taxRate: "150", unitPrice: "1" },
        ]),
      /100%/
    );
    assert.throws(
      () =>
        computeInvoice([
          { description: "x", quantity: "many", unitPrice: "1" },
        ]),
      /must be a number/
    );
  });
});

describe("money helpers", () => {
  it("computes what is still owed exactly", () => {
    assert.equal(remainingDue("214.99", "100.00"), "114.99");
    assert.equal(addMoney("0.10", "0.20"), "0.30");
  });
});
