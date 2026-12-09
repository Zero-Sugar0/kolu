import "server-only";

import { getInvoice } from "@/lib/invoices/store";
import { createApproval } from "@/lib/missions/store";

// Asks the owner to approve sending an invoice. Nothing is sent here: the owner decides.
// Used by the agent's tool and by the invoice panel's button, so both behave the same.
export async function requestInvoiceSend(
  userId: string,
  invoiceId: string
): Promise<{ approvalId: string } | { error: string }> {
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
  return { approvalId: approval.id };
}
