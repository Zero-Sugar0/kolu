import { streamText } from "ai";
import { getLanguageModel } from "@/lib/ai/providers";
import { createDocumentHandler } from "@/lib/artifacts/server";
import {
  type InvoiceDocument,
  invoiceDocumentContent,
  invoiceErrorContent,
  readDraft,
} from "@/lib/invoices/draft";
import { remainingDue } from "@/lib/invoices/money";
import { createInvoice, todayForUser } from "@/lib/invoices/store";

// The invoice artifact. The model writes the draft as JSON and the panel shows it filling
// in. When the draft is finished, the code checks it, computes every figure, assigns the
// invoice number and saves the invoice. The model never sets a number or a total.

function draftInstructions(today: string): string {
  return [
    "You write one invoice as a single JSON object. Output only the JSON: no markdown, no fences, no commentary.",
    'Fields: "customerName" (text), "customerEmail" (text or null), "currency" (three letters, default "GHS"),',
    `"issueDate" (YYYY-MM-DD, default ${today}), "dueDate" (YYYY-MM-DD), "lines" (an array of {"description", "quantity", "unitPrice", "taxRate"}), "notes" (text or null).`,
    'Write every number as plain decimal text, such as "2", "120.00" or "15" for a percent tax rate. Leave taxRate out when a line has no tax.',
    "Do not calculate totals or invoice numbers. Use the owner's request for the customer, the items, the prices and the dates.",
  ].join("\n");
}

export const invoiceDocumentHandler = createDocumentHandler<"invoice">({
  kind: "invoice",
  onCreateDocument: async ({ title, dataStream, modelId, session }) => {
    const userId = session?.user?.id;
    if (!userId) {
      return invoiceErrorContent(
        "You need to be signed in to create an invoice.",
        ""
      );
    }
    const today = await todayForUser(userId);

    let draftText = "";
    const { stream } = streamText({
      instructions: draftInstructions(today),
      model: getLanguageModel(modelId),
      prompt: title,
    });
    for await (const delta of stream) {
      if (delta.type === "text-delta") {
        draftText += delta.text;
        // The panel shows the draft as it is written, the way text and sheet artifacts do.
        dataStream.write({
          data: draftText,
          transient: true,
          type: "data-invoiceDelta",
        });
      }
    }

    const checked = readDraft(draftText);
    if (!checked.ok) {
      const content = invoiceErrorContent(checked.error, draftText);
      dataStream.write({
        data: content,
        transient: true,
        type: "data-invoiceDelta",
      });
      return content;
    }

    const { draft } = checked;
    const row = await createInvoice({
      currency: draft.currency ?? "GHS",
      customerEmail: draft.customerEmail ?? null,
      customerName: draft.customerName,
      dueDate: draft.dueDate,
      issueDate: draft.issueDate ?? today,
      lines: draft.lines.map((line) => ({
        description: line.description,
        quantity: line.quantity,
        taxRate: line.taxRate,
        unitPrice: line.unitPrice,
      })),
      notes: draft.notes ?? null,
      userId,
    });

    const document: InvoiceDocument = {
      amountPaid: row.amountPaid,
      balanceDue: remainingDue(row.total, row.amountPaid),
      currency: row.currency,
      customerEmail: row.customerEmail,
      customerName: row.customerName,
      dueDate: row.dueDate,
      invoiceId: row.id,
      issueDate: row.issueDate,
      lines: row.lines as InvoiceDocument["lines"],
      notes: row.notes,
      number: row.number,
      status: row.status,
      subtotal: row.subtotal,
      taxTotal: row.taxTotal,
      total: row.total,
    };
    const content = invoiceDocumentContent(document);
    dataStream.write({
      data: content,
      transient: true,
      type: "data-invoiceDelta",
    });
    return content;
  },
  onUpdateDocument: ({ document }) => Promise.resolve(document.content ?? ""),
});
