import "server-only";

import { and, desc, eq, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { invoice, invoiceCounter, user } from "@/lib/db/schema";
import { computeInvoice, type LineInput } from "@/lib/invoices/money";
import {
  applyPayment,
  canVoid,
  formatInvoiceNumber,
  type InvoiceStatus,
  validateDates,
} from "@/lib/invoices/rules";

export type NewInvoice = {
  currency: string;
  customerEmail?: string | null;
  customerName: string;
  dueDate: string;
  issueDate: string;
  lines: LineInput[];
  notes?: string | null;
  userId: string;
};

const CURRENCY = /^[A-Z]{3}$/;

// Creates a draft invoice with the next number for the year. The number and the invoice
// are written in one transaction, so a failure leaves no gap-filled or duplicate number.
export function createInvoice(input: NewInvoice) {
  validateDates(input);
  const currency = input.currency.trim().toUpperCase();
  if (!CURRENCY.test(currency)) {
    throw new Error(
      "The currency must be a three-letter code, such as GHS or USD."
    );
  }
  const customerName = input.customerName.trim();
  if (!customerName) {
    throw new Error("An invoice needs the customer's name.");
  }
  const totals = computeInvoice(input.lines);
  const year = Number(input.issueDate.slice(0, 4));

  return db.transaction(async (tx) => {
    const [counter] = await tx
      .insert(invoiceCounter)
      .values({ next: 2, userId: input.userId, year })
      .onConflictDoUpdate({
        set: { next: sql`${invoiceCounter.next} + 1` },
        target: [invoiceCounter.userId, invoiceCounter.year],
      })
      .returning({ next: invoiceCounter.next });
    const number = formatInvoiceNumber(year, counter.next - 1);

    const [row] = await tx
      .insert(invoice)
      .values({
        amountPaid: "0.00",
        currency,
        customerEmail: input.customerEmail?.trim() || null,
        customerName,
        dueDate: input.dueDate,
        issueDate: input.issueDate,
        lines: totals.lines,
        notes: input.notes?.trim() || null,
        number,
        status: "draft",
        subtotal: totals.subtotal,
        taxTotal: totals.taxTotal,
        total: totals.total,
        userId: input.userId,
      })
      .returning();
    return row;
  });
}

export async function getInvoice(userId: string, id: string) {
  const [row] = await db
    .select()
    .from(invoice)
    .where(and(eq(invoice.id, id), eq(invoice.userId, userId)))
    .limit(1);
  return row ?? null;
}

export function listInvoices(input: {
  limit?: number;
  status?: InvoiceStatus;
  userId: string;
}) {
  return db
    .select()
    .from(invoice)
    .where(
      input.status
        ? and(
            eq(invoice.userId, input.userId),
            eq(invoice.status, input.status)
          )
        : eq(invoice.userId, input.userId)
    )
    .orderBy(desc(invoice.issueDate), desc(invoice.createdAt))
    .limit(input.limit ?? 50);
}

// Marks a draft as sent. Call this after the invoice has actually gone to the customer.
export async function markInvoiceSent(
  userId: string,
  id: string,
  now = new Date()
) {
  const [row] = await db
    .update(invoice)
    .set({ sentAt: now, status: "sent", updatedAt: now })
    .where(
      and(
        eq(invoice.id, id),
        eq(invoice.userId, userId),
        eq(invoice.status, "draft")
      )
    )
    .returning();
  if (!row) {
    throw new Error("Only a draft invoice can be marked as sent.");
  }
  return row;
}

// Records a payment. The row is locked while the balance is read and written, so two
// payments at the same moment cannot both pass the check against the same balance.
export function recordPayment(input: {
  amount: string;
  id: string;
  now?: Date;
  userId: string;
}) {
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(invoice)
      .where(and(eq(invoice.id, input.id), eq(invoice.userId, input.userId)))
      .for("update")
      .limit(1);
    if (!current) {
      throw new Error("No invoice has that id.");
    }
    const next = applyPayment({
      amount: input.amount,
      amountPaid: current.amountPaid,
      status: current.status,
      total: current.total,
    });
    const now = input.now ?? new Date();
    const [row] = await tx
      .update(invoice)
      .set({
        amountPaid: next.amountPaid,
        paidAt: next.status === "paid" ? now : null,
        status: next.status,
        updatedAt: now,
      })
      .where(eq(invoice.id, current.id))
      .returning();
    return row;
  });
}

export function voidInvoice(userId: string, id: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(invoice)
      .where(and(eq(invoice.id, id), eq(invoice.userId, userId)))
      .for("update")
      .limit(1);
    if (!current) {
      throw new Error("No invoice has that id.");
    }
    if (!canVoid(current.status, current.amountPaid)) {
      throw new Error(
        "This invoice has payments or is already closed, so it cannot be voided."
      );
    }
    const [row] = await tx
      .update(invoice)
      .set({ status: "void", updatedAt: now })
      .where(eq(invoice.id, current.id))
      .returning();
    return row;
  });
}

// Sets sent, part-paid and overdue invoices whose due date has passed to overdue. Returns
// how many changed, so the daily check can report them.
export async function markOverdueInvoices(
  userId: string,
  today: string
): Promise<number> {
  const rows = await db
    .update(invoice)
    .set({ status: "overdue", updatedAt: new Date() })
    .where(
      and(
        eq(invoice.userId, userId),
        inArray(invoice.status, ["sent", "partially_paid"]),
        lt(invoice.dueDate, today)
      )
    )
    .returning({ id: invoice.id });
  return rows.length;
}

// Today's date for the owner, in their own time zone, as YYYY-MM-DD.
export async function todayForUser(
  userId: string,
  now = new Date()
): Promise<string> {
  const [row] = await db
    .select({ timeZone: user.timeZone })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: row?.timeZone || "UTC",
    year: "numeric",
  }).format(now);
}
