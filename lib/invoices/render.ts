import "server-only";

import { renderInvoicePdf } from "@/lib/invoices/pdf";
import { getInvoice } from "@/lib/invoices/store";
import { getBusinessFacts } from "@/lib/voice/store";

// Renders one of the owner's invoices to PDF bytes. The tool and the download route both
// use this, so the same invoice always produces the same figures.
export async function renderOwnersInvoice(
  userId: string,
  invoiceId: string
): Promise<{ bytes: Uint8Array; number: string } | null> {
  const row = await getInvoice(userId, invoiceId);
  if (!row) {
    return null;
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
  return { bytes, number: row.number };
}
