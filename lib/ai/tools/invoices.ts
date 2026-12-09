import { tool } from "ai";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";
import { storeAgentFile } from "@/lib/files/agent-files";
import { renderInvoicePdf } from "@/lib/invoices/pdf";
import { INVOICE_STATUSES } from "@/lib/invoices/rules";
import {
  createInvoice,
  getInvoice,
  listInvoices,
  markInvoiceSent,
  recordPayment,
  voidInvoice,
} from "@/lib/invoices/store";
import { createApproval } from "@/lib/missions/store";
import { getBusinessFacts } from "@/lib/voice/store";

// Invoices the agent can create and manage. Every figure is computed in code. Sending to a
// customer is never done here: it is requested as an approval, and the owner decides.

const lineSchema = z.object({
  description: z.string().min(1).max(200),
  quantity: z
    .string()
    .regex(/^\d+(\.\d+)?$/)
    .describe('A decimal number as text, for example "2" or "1.5".'),
  taxRate: z
    .string()
    .regex(/^\d+(\.\d+)?$/)
    .optional()
    .describe('Tax as a percent, for example "15". Leave out for no tax.'),
  unitPrice: z
    .string()
    .regex(/^\d+(\.\d+)?$/)
    .describe('The price per unit as decimal text, for example "120.00".'),
});

async function todayFor(userId: string): Promise<string> {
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
  }).format(new Date());
}

function summary(row: {
  currency: string;
  customerName: string;
  dueDate: string;
  id: string;
  number: string;
  status: string;
  total: string;
  amountPaid: string;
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
        "Create a draft invoice. Put every amount in as decimal text. Totals and tax are computed for you. The invoice is not sent: use invoiceSendRequest for that.",
      execute: async (input) => {
        try {
          const row = await createInvoice({
            currency: input.currency ?? "GHS",
            customerEmail: input.customerEmail ?? null,
            customerName: input.customerName,
            dueDate: input.dueDate,
            issueDate: input.issueDate ?? (await todayFor(userId)),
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
        const row = await getInvoice(userId, invoiceId);
        if (!row) {
          return { error: "No invoice has that id." };
        }
        const business = await getBusinessFacts(userId);
        const bytes = await renderInvoicePdf({
          business: {
            address: business.address,
            name: business.name || "Your business",
          },
          invoice: {
            amountPaid: row.amountPaid,
            currency: row.currency,
            customerEmail: row.customerEmail,
            customerName: row.customerName,
            dueDate: row.dueDate,
            issueDate: row.issueDate,
            lines: row.lines as never,
            notes: row.notes,
            number: row.number,
            status: row.status,
            subtotal: row.subtotal,
            taxTotal: row.taxTotal,
            total: row.total,
          },
        });
        const file = await storeAgentFile({
          content: Buffer.from(bytes).toString("base64"),
          encoding: "base64",
          mediaType: "application/pdf",
          name: `${row.number}.pdf`,
          userId,
        });
        return {
          file: { name: file.name, size: file.size, url: file.url },
          number: row.number,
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
        amount: z.string().regex(/^\d+(\.\d+)?$/),
        invoiceId: z.string().uuid(),
      }),
    }),
    invoiceSendRequest: tool({
      description:
        "Ask the owner to approve sending an invoice to the customer. Nothing is sent until the owner approves. After it is sent by the owner or by you, call invoiceMarkSent.",
      execute: async ({ invoiceId }) => {
        const row = await getInvoice(userId, invoiceId);
        if (!row) {
          return { error: "No invoice has that id." };
        }
        if (row.status !== "draft") {
          return { error: "Only a draft invoice can be sent." };
        }
        if (!row.customerEmail) {
          return {
            error:
              "This invoice has no customer email. Add one first, then request the send.",
          };
        }
        const approval = await createApproval({
          action: "send_outreach",
          missionId: null,
          payload: {
            invoiceId: row.id,
            toEmail: row.customerEmail,
            toolName: "invoiceSend",
          },
          summary: `Send invoice ${row.number} (${row.currency} ${row.total}, due ${row.dueDate}) to ${row.customerEmail}`,
          userId,
        });
        return { approvalId: approval.id, status: "pending" };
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
