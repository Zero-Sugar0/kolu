import { z } from "zod";
import { stripCodeFence } from "@/lib/invoices/partial-json";

// The invoice draft the model writes, and the document the panel shows. Pure, so it is
// tested. Figures in the stored document always come from the database, not the draft.

// A number may arrive as text or as a JSON number; both are read as the same decimal text.
const decimalText = z
  .union([z.string(), z.number()])
  .transform((value) => String(value).trim())
  .pipe(
    z
      .string()
      .regex(
        /^\d+(\.\d+)?$/,
        "Use a plain decimal number, such as 120 or 12.50."
      )
  );

// An empty optional field from the model means "no value".
function emptyAsNull<T extends z.ZodTypeAny>(schema: T): T {
  return z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? null : value,
    schema
  ) as unknown as T;
}

export const invoiceDraftSchema = z.object({
  currency: z
    .string()
    .regex(/^[A-Za-z]{3}$/)
    .optional(),
  customerEmail: emptyAsNull(z.string().email().nullable().optional()),
  customerName: z.string().trim().min(1).max(200),
  dueDate: z.string(),
  issueDate: z.string().optional(),
  lines: z
    .array(
      z.object({
        description: z.string().trim().min(1).max(200),
        quantity: decimalText,
        taxRate: decimalText.optional(),
        unitPrice: decimalText,
      })
    )
    .min(1)
    .max(100),
  notes: emptyAsNull(z.string().max(1000).nullable().optional()),
});

export type InvoiceDraft = z.infer<typeof invoiceDraftSchema>;

// Reads the finished draft text. Returns the problem in words the owner can act on.
export function readDraft(
  text: string
): { draft: InvoiceDraft; ok: true } | { error: string; ok: false } {
  let raw: unknown;
  try {
    raw = JSON.parse(stripCodeFence(text));
  } catch {
    return {
      error: "The draft was not valid JSON, so no invoice was created.",
      ok: false,
    };
  }
  const parsed = invoiceDraftSchema.safeParse(raw);
  if (!parsed.success) {
    const [first] = parsed.error.issues;
    const where = first.path.join(".") || "draft";
    return {
      error: `The invoice draft needs a fix: ${where} — ${first.message}`,
      ok: false,
    };
  }
  return { draft: parsed.data, ok: true };
}

export type InvoiceDocument = {
  amountPaid: string;
  balanceDue: string;
  currency: string;
  customerEmail: string | null;
  customerName: string;
  dueDate: string;
  invoiceId: string;
  issueDate: string;
  lines: {
    amount: string;
    description: string;
    quantity: string;
    tax: string;
    taxRate: string;
    unitPrice: string;
  }[];
  notes: string | null;
  number: string;
  status: string;
  subtotal: string;
  taxTotal: string;
  total: string;
};

// The JSON the panel renders once the invoice exists. The panel reads it, and the PDF and
// send actions use the invoiceId inside it.
export function invoiceDocumentContent(input: InvoiceDocument): string {
  return JSON.stringify({ kind: "invoice", ...input });
}

export function invoiceErrorContent(error: string, draftText: string): string {
  return JSON.stringify({
    draftText: draftText.slice(0, 4000),
    error,
    kind: "invoice-error",
  });
}
