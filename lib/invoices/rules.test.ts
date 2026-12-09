import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyPayment,
  canTransition,
  canVoid,
  formatInvoiceNumber,
  isOverdue,
  validateDates,
} from "@/lib/invoices/rules";

describe("transitions", () => {
  it("allows the normal path and refuses going backwards", () => {
    assert.equal(canTransition("draft", "sent"), true);
    assert.equal(canTransition("sent", "paid"), true);
    assert.equal(canTransition("paid", "sent"), false);
    assert.equal(canTransition("sent", "draft"), false);
  });

  it("refuses to void an invoice that has been paid in part", () => {
    assert.equal(canVoid("sent", "0.00"), true);
    assert.equal(canVoid("sent", "10.00"), false);
    assert.equal(canVoid("paid", "100.00"), false);
  });
});

describe("applyPayment", () => {
  it("moves to partially paid, then paid when the balance reaches zero", () => {
    const first = applyPayment({
      amount: "40.00",
      amountPaid: "0.00",
      status: "sent",
      total: "100.00",
    });
    assert.deepEqual(first, { amountPaid: "40.00", status: "partially_paid" });
    const second = applyPayment({
      amount: "60.00",
      amountPaid: "40.00",
      status: "partially_paid",
      total: "100.00",
    });
    assert.deepEqual(second, { amountPaid: "100.00", status: "paid" });
  });

  it("refuses overpayment, zero, and payments on drafts", () => {
    assert.throws(
      () =>
        applyPayment({
          amount: "120",
          amountPaid: "0",
          status: "sent",
          total: "100",
        }),
      /more than/
    );
    assert.throws(
      () =>
        applyPayment({
          amount: "0",
          amountPaid: "0",
          status: "sent",
          total: "100",
        }),
      /above zero/
    );
    assert.throws(
      () =>
        applyPayment({
          amount: "10",
          amountPaid: "0",
          status: "draft",
          total: "100",
        }),
      /has been sent/
    );
  });
});

describe("overdue and dates", () => {
  it("is overdue only after the due date on an unpaid invoice", () => {
    assert.equal(
      isOverdue({ dueDate: "2026-12-01", status: "sent", today: "2026-12-09" }),
      true
    );
    assert.equal(
      isOverdue({ dueDate: "2026-12-20", status: "sent", today: "2026-12-09" }),
      false
    );
    assert.equal(
      isOverdue({ dueDate: "2026-12-01", status: "paid", today: "2026-12-09" }),
      false
    );
  });

  it("requires dates in order and in the right shape", () => {
    assert.throws(
      () => validateDates({ dueDate: "2026-11-01", issueDate: "2026-12-01" }),
      /before the issue/
    );
    assert.throws(
      () => validateDates({ dueDate: "01/12/2026", issueDate: "2026-12-01" }),
      /YYYY-MM-DD/
    );
    validateDates({ dueDate: "2026-12-30", issueDate: "2026-12-01" });
  });

  it("numbers invoices by year and sequence", () => {
    assert.equal(formatInvoiceNumber(2026, 7), "INV-2026-0007");
  });
});
