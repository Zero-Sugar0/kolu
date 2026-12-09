import assert from "node:assert/strict";
import { before, after as cleanupAfter, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  createInvoice,
  markInvoiceSent,
  markOverdueInvoices,
  recordPayment,
  voidInvoice,
} from "@/lib/invoices/store";

// Runs only against a real database (POSTGRES_URL).
const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("invoice store", { skip: !hasDatabase }, () => {
  let userId: string;
  const lines = [
    {
      description: "Service",
      quantity: "2",
      taxRate: "15",
      unitPrice: "50.00",
    },
  ];

  before(async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`inv-${Date.now()}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0].id;
  });

  cleanupAfter(async () => {
    await db.execute(sql`DELETE FROM "Invoice" WHERE "userId" = ${userId}`);
    await db.execute(
      sql`DELETE FROM "InvoiceCounter" WHERE "userId" = ${userId}`
    );
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("numbers invoices in sequence for the year, with no gaps", async () => {
    const base = {
      currency: "ghs",
      customerName: "Ama",
      dueDate: "2026-12-30",
      issueDate: "2026-12-01",
      lines,
      userId,
    };
    const first = await createInvoice(base);
    const second = await createInvoice(base);
    assert.equal(first.number, "INV-2026-0001");
    assert.equal(second.number, "INV-2026-0002");
    assert.equal(first.currency, "GHS");
    assert.equal(first.total, "115.00");
    assert.equal(first.status, "draft");
  });

  it("takes payments until the invoice is paid, and refuses overpayment", async () => {
    const row = await createInvoice({
      currency: "GHS",
      customerName: "Kwame",
      dueDate: "2026-12-30",
      issueDate: "2026-12-01",
      lines,
      userId,
    });
    await markInvoiceSent(userId, row.id);
    const part = await recordPayment({ amount: "15.00", id: row.id, userId });
    assert.equal(part.status, "partially_paid");
    await assert.rejects(
      recordPayment({ amount: "999.00", id: row.id, userId }),
      /more than/
    );
    const done = await recordPayment({ amount: "100.00", id: row.id, userId });
    assert.equal(done.status, "paid");
    assert.equal(done.amountPaid, "115.00");
    await assert.rejects(voidInvoice(userId, row.id), /cannot be voided/);
  });

  it("marks sent invoices past their due date as overdue", async () => {
    const row = await createInvoice({
      currency: "GHS",
      customerName: "Efua",
      dueDate: "2026-11-01",
      issueDate: "2026-10-01",
      lines,
      userId,
    });
    await markInvoiceSent(userId, row.id);
    const changed = await markOverdueInvoices(userId, "2026-12-09");
    assert.ok(changed >= 1);
    const [stored] = (await db.execute(
      sql`SELECT status FROM "Invoice" WHERE id = ${row.id}`
    )) as unknown as { status: string }[];
    assert.equal(stored.status, "overdue");
  });
});
