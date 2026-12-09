import { tool } from "ai";
import { z } from "zod";
import { storeAgentFile } from "@/lib/files/agent-files";
import { renderOwnersInvoice } from "@/lib/invoices/render";
import { INVOICE_STATUSES } from "@/lib/invoices/rules";
import { requestInvoiceSend } from "@/lib/invoices/send";
import {
  createInvoice,
  listInvoices,
  markInvoiceSent,
  recordPayment,
  todayForUser,
  voidInvoice,
} from "@/lib/invoices/store";

// Invoices the agent can create and manage. Every figure is computed in code. Sending to a
// customer is never done here: it is requested as an approval, and the owner decides.

const decimal = z.string().regex(/^\d+(\.\d+)?$/);

const lineSchema = z.object({
  description: z.string().min(1).max(200),
  quantity: decimal.describe(
    'A decimal number as text, for example "2" or "1.5".'
  ),
  taxRate: decimal
    .optional()
    .describe('Tax as a percent, for example "15". Leave out for no tax.'),
  unitPrice: decimal.describe(
    'The price per unit as decimal text, for example "120.00".'
  ),
});

function summary(row: {
  amountPaid: string;
  currency: string;
  customerName: string;
  dueDate: string;
  id: string;
  number: string;
  status: string;
  total: string;
}) {
  return {
    amountPaid: row.amountPaid,
    currency: row.currency,
    customer: row.customerName,
    dueDate: row.dueDate,
    id: row.id,
    number: row.number,
    status: row.status,
    total: row.total,
  };
}

export function createInvoiceTools(userId: string) {
  return {
    invoiceCreate: tool({
      description:
        "Create a draft invoice without the live panel. Put every amount in as decimal text. Totals and tax are computed for you. The invoice is not sent: use invoiceSendRequest for that.",
      execute: async (input) => {
        try {
          const row = await createInvoice({
            currency: input.currency ?? "GHS",
            customerEmail: input.customerEmail ?? null,
            customerName: input.customerName,
            dueDate: input.dueDate,
            issueDate: input.issueDate ?? (await todayForUser(userId)),
            lines: input.lines,
            notes: input.notes ?? null,
            userId,
          });
          return { invoice: summary(row), status: "draft" };
        } catch (error) {
          return {
            error:
              error instanceof Error
                ? error.message
                : "The invoice could not be created.",
          };
        }
      },
      inputSchema: z.object({
        currency: z
          .string()
          .length(3)
          .optional()
          .describe("Three-letter currency code. Defaults to GHS."),
        customerEmail: z.string().email().optional(),
        customerName: z.string().min(1).max(200),
        dueDate: z.string().describe("YYYY-MM-DD."),
        issueDate: z
          .string()
          .optional()
          .describe("YYYY-MM-DD. Defaults to today in the owner's time zone."),
        lines: z.array(lineSchema).min(1).max(100),
        notes: z.string().max(1000).optional(),
      }),
    }),
    invoiceList: tool({
      description:
        "List the owner's invoices, newest first, optionally only one status.",
      execute: async ({ limit, status }) => {
        const rows = await listInvoices({ limit: limit ?? 20, status, userId });
        return { invoices: rows.map(summary) };
      },
      inputSchema: z.object({
        limit: z.number().int().min(1).max(100).optional(),
        status: z.enum(INVOICE_STATUSES).optional(),
      }),
    }),
    invoiceMarkSent: tool({
      description:
        "Record that a draft invoice has been sent to the customer. Call this only after it has actually gone out.",
      execute: async ({ invoiceId }) => {
        try {
          const row = await markInvoiceSent(userId, invoiceId);
          return { invoice: summary(row) };
        } catch (error) {
          return {
            error:
              error instanceof Error
                ? error.message
                : "The invoice could not be marked sent.",
          };
        }
      },
      inputSchema: z.object({ invoiceId: z.string().uuid() }),
    }),
    invoicePdf: tool({
      description:
        "Render an invoice as a PDF file. The PDF uses the stored figures, so it always matches the invoice.",
      execute: async ({ invoiceId }) => {
        const rendered = await renderOwnersInvoice(userId, invoiceId);
        if (!rendered) {
          return { error: "No invoice has that id." };
        }
        const file = await storeAgentFile({
          content: Buffer.from(rendered.bytes).toString("base64"),
          encoding: "base64",
          mediaType: "application/pdf",
          name: `${rendered.number}.pdf`,
          userId,
        });
        return {
          file: { name: file.name, size: file.size, url: file.url },
          number: rendered.number,
        };
      },
      inputSchema: z.object({ invoiceId: z.string().uuid() }),
    }),
    invoiceRecordPayment: tool({
      description:
        "Record a payment received against an invoice. Amounts are decimal text. Overpayment is refused.",
      execute: async ({ amount, invoiceId }) => {
        try {
          const row = await recordPayment({ amount, id: invoiceId, userId });
          return { invoice: summary(row) };
        } catch (error) {
          return {
            error:
              error instanceof Error
                ? error.message
                : "The payment could not be recorded.",
          };
        }
      },
      inputSchema: z.object({
        amount: decimal,
        invoiceId: z.string().uuid(),
      }),
    }),
    invoiceSendRequest: tool({
      description:
        "Ask the owner to approve sending an invoice to the customer. Nothing is sent until the owner approves. After it is sent by the owner or by you, call invoiceMarkSent.",
      execute: async ({ invoiceId }) => {
        const result = await requestInvoiceSend(userId, invoiceId);
        return "error" in result ? result : { ...result, status: "pending" };
      },
      inputSchema: z.object({ invoiceId: z.string().uuid() }),
    }),
    invoiceVoid: tool({
      description:
        "Void an invoice that has no payments. A voided invoice cannot be reopened; create a new one instead.",
      execute: async ({ invoiceId }) => {
        try {
          const row = await voidInvoice(userId, invoiceId);
          return { invoice: summary(row) };
        } catch (error) {
          return {
            error:
              error instanceof Error
                ? error.message
                : "The invoice could not be voided.",
          };
        }
      },
      inputSchema: z.object({ invoiceId: z.string().uuid() }),
    }),
  };
}
