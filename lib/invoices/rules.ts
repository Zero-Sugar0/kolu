import Decimal from "decimal.js";
import { remainingDue, toMoney } from "@/lib/invoices/money";

// Invoice lifecycle rules. Pure, so every transition is tested.

export const INVOICE_STATUSES = [
  "draft",
  "sent",
  "partially_paid",
  "paid",
  "overdue",
  "void",
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

const ALLOWED: Record<InvoiceStatus, InvoiceStatus[]> = {
  draft: ["sent", "void"],
  overdue: ["partially_paid", "paid"],
  paid: [],
  partially_paid: ["paid", "overdue"],
  // An invoice sent to a customer cannot go back to draft. It can be paid, go overdue,
  // or be voided only before any payment (see voidInvoice).
  sent: ["partially_paid", "paid", "overdue", "void"],
  void: [],
};

export function canTransition(from: InvoiceStatus, to: InvoiceStatus): boolean {
  return ALLOWED[from].includes(to);
}

export function canVoid(status: InvoiceStatus, amountPaid: string): boolean {
  return (
    (status === "draft" || status === "sent" || status === "overdue") &&
    new Decimal(amountPaid).isZero()
  );
}

// A payment cannot be zero, negative, or more than is still owed. Overpayment is refused
// rather than silently kept, because refunds are a separate decision for the owner.
export function applyPayment(input: {
  amount: string;
  amountPaid: string;
  status: InvoiceStatus;
  total: string;
}): { amountPaid: string; status: InvoiceStatus } {
  if (input.status === "draft" || input.status === "void") {
    throw new Error(
      "A payment can only be recorded on an invoice that has been sent."
    );
  }
  let amount: Decimal;
  try {
    amount = new Decimal(input.amount);
  } catch (error) {
    throw new Error(
      `The payment amount must be a number, got "${input.amount}".`,
      { cause: error }
    );
  }
  if (!amount.isFinite() || amount.lessThanOrEqualTo(0)) {
    throw new Error("The payment amount must be above zero.");
  }
  const owed = remainingDue(input.total, input.amountPaid);
  if (amount.greaterThan(owed)) {
    throw new Error(`The payment is more than the ${owed} still owed.`);
  }
  const amountPaid = toMoney(new Decimal(input.amountPaid).plus(amount));
  const stillOwed = remainingDue(input.total, amountPaid);
  return {
    amountPaid,
    status: new Decimal(stillOwed).isZero() ? "paid" : "partially_paid",
  };
}

// Overdue means: sent, part-paid or already overdue, and the due date is before today.
export function isOverdue(input: {
  dueDate: string;
  status: InvoiceStatus;
  today: string;
}): boolean {
  if (
    input.status !== "sent" &&
    input.status !== "partially_paid" &&
    input.status !== "overdue"
  ) {
    return false;
  }
  return input.dueDate < input.today;
}

// Dates are compared as YYYY-MM-DD strings, which sort correctly.
export function validateDates(input: {
  dueDate: string;
  issueDate: string;
}): void {
  const pattern = /^\d{4}-\d{2}-\d{2}$/;
  if (!pattern.test(input.issueDate) || !pattern.test(input.dueDate)) {
    throw new Error("Dates must be written as YYYY-MM-DD.");
  }
  if (input.dueDate < input.issueDate) {
    throw new Error("The due date cannot be before the issue date.");
  }
}

export function formatInvoiceNumber(year: number, sequence: number): string {
  return `INV-${year}-${String(sequence).padStart(4, "0")}`;
}
