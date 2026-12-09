"use client";

import { parsePartialJson } from "@/lib/invoices/partial-json";

type Line = {
  amount?: string;
  description?: string;
  quantity?: string;
  tax?: string;
  unitPrice?: string;
};
type FinalInvoice = {
  amountPaid: string;
  balanceDue: string;
  currency: string;
  customerEmail: string | null;
  customerName: string;
  dueDate: string;
  issueDate: string;
  lines: Line[];
  notes: string | null;
  number: string;
  status: string;
  subtotal: string;
  taxTotal: string;
  total: string;
};

const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  overdue: "Overdue",
  paid: "Paid",
  partially_paid: "Part paid",
  sent: "Sent",
  void: "Void",
};

const STATUS_STYLE: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  overdue: "bg-red-500/15 text-red-700 dark:text-red-300",
  paid: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  partially_paid: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  sent: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  void: "bg-muted text-muted-foreground line-through",
};

// Amounts are shown exactly as stored, as text. No float formatting is applied anywhere.
function money(currency: string, value: string | undefined) {
  return value === undefined ? "" : `${currency} ${value}`;
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 font-medium text-xs ${STATUS_STYLE[status] ?? STATUS_STYLE.draft}`}
    >
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-3 sm:justify-start sm:gap-2">
      <dt className="shrink-0 text-muted-foreground text-xs">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium text-sm tabular-nums sm:text-left">
        {value}
      </dd>
    </div>
  );
}

// A finished invoice's lines never reorder while it is shown, so the position is a stable key.
function lineKey(prefix: string, index: number) {
  return `${prefix}-${index}`;
}

export function InvoiceView({
  content,
  status,
}: {
  content: string;
  status: "streaming" | "idle";
}) {
  const parsed = parsePartialJson(content) as Record<string, unknown> | null;

  if (!parsed) {
    return (
      <div className="flex w-full flex-col gap-4 px-4 py-8 md:px-20 md:py-12">
        <div className="h-8 w-2/5 animate-pulse rounded-md bg-muted-foreground/10" />
        <div className="h-4 w-full animate-pulse rounded-md bg-muted-foreground/10" />
        <div className="h-4 w-3/4 animate-pulse rounded-md bg-muted-foreground/10" />
      </div>
    );
  }

  if (parsed.kind === "invoice-error") {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 md:p-8">
        <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4">
          <p className="font-medium text-sm">The invoice was not created</p>
          <p className="mt-1 break-words text-muted-foreground text-sm">
            {String(parsed.error ?? "")}
          </p>
        </div>
        {parsed.draftText ? (
          <pre className="max-h-[50dvh] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-muted/40 p-4 text-xs">
            {String(parsed.draftText)}
          </pre>
        ) : null}
      </div>
    );
  }

  // A finished invoice has a number. Before that, only the draft fields are known.
  const isFinal = typeof parsed.number === "string";
  const invoice = parsed as Partial<FinalInvoice>;
  const currency = invoice.currency ?? "GHS";
  const lines = Array.isArray(invoice.lines) ? invoice.lines : [];

  return (
    <article className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-6 p-4 md:p-8">
      <header className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-muted-foreground text-xs uppercase tracking-wide">
            Invoice
          </p>
          <h2 className="break-words font-semibold text-xl tracking-tight">
            {isFinal ? invoice.number : "Drafting…"}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {isFinal && invoice.status ? (
            <StatusBadge status={invoice.status} />
          ) : null}
          {status === "streaming" ? (
            <span className="text-muted-foreground text-xs">Writing…</span>
          ) : null}
        </div>
      </header>

      <section className="grid min-w-0 grid-cols-1 gap-6 rounded-xl border border-border/70 p-4 sm:grid-cols-2">
        <div className="min-w-0">
          <p className="mb-2 text-muted-foreground text-xs uppercase tracking-wide">
            Bill to
          </p>
          <p className="break-words font-medium">
            {invoice.customerName ?? "—"}
          </p>
          {invoice.customerEmail ? (
            <p className="mt-1 break-all text-muted-foreground text-sm">
              {invoice.customerEmail}
            </p>
          ) : null}
        </div>
        <dl className="flex min-w-0 flex-col gap-2">
          <Detail label="Issued" value={invoice.issueDate ?? "—"} />
          <Detail label="Due" value={invoice.dueDate ?? "—"} />
          {isFinal ? (
            <Detail label="Paid" value={money(currency, invoice.amountPaid)} />
          ) : null}
        </dl>
      </section>

      <section className="min-w-0">
        {/* Phones: each line is a card. Wider screens: a table. Neither overlaps. */}
        <ul className="flex flex-col gap-3 md:hidden">
          {lines.map((line, index) => (
            <li
              className="min-w-0 rounded-xl border border-border/70 p-3"
              key={lineKey("card", index)}
            >
              <p className="break-words font-medium text-sm">
                {line.description ?? "—"}
              </p>
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                <dt className="text-muted-foreground">Quantity</dt>
                <dd className="text-right tabular-nums">
                  {line.quantity ?? ""}
                </dd>
                <dt className="text-muted-foreground">Unit price</dt>
                <dd className="break-words text-right tabular-nums">
                  {money(currency, line.unitPrice)}
                </dd>
                <dt className="text-muted-foreground">Tax</dt>
                <dd className="break-words text-right tabular-nums">
                  {money(currency, line.tax)}
                </dd>
                <dt className="font-medium">Amount</dt>
                <dd className="break-words text-right font-medium tabular-nums">
                  {money(currency, line.amount)}
                </dd>
              </dl>
            </li>
          ))}
        </ul>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full table-fixed text-sm">
            <colgroup>
              <col className="w-[40%]" />
              <col className="w-[12%]" />
              <col className="w-[18%]" />
              <col className="w-[12%]" />
              <col className="w-[18%]" />
            </colgroup>
            <thead>
              <tr className="border-border/70 border-b text-left text-muted-foreground text-xs">
                <th className="py-2 pr-3 font-medium">Description</th>
                <th className="py-2 pr-3 text-right font-medium">Qty</th>
                <th className="py-2 pr-3 text-right font-medium">Unit price</th>
                <th className="py-2 pr-3 text-right font-medium">Tax</th>
                <th className="py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line, index) => (
                <tr
                  className="border-border/40 border-b align-top"
                  key={lineKey("row", index)}
                >
                  <td className="break-words py-2 pr-3">
                    {line.description ?? "—"}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {line.quantity ?? ""}
                  </td>
                  <td className="break-words py-2 pr-3 text-right tabular-nums">
                    {money(currency, line.unitPrice)}
                  </td>
                  <td className="break-words py-2 pr-3 text-right tabular-nums">
                    {money(currency, line.tax)}
                  </td>
                  <td className="break-words py-2 text-right font-medium tabular-nums">
                    {money(currency, line.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {isFinal ? (
        <section className="ml-auto flex w-full min-w-0 max-w-xs flex-col gap-1.5 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="tabular-nums">
              {money(currency, invoice.subtotal)}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Tax</span>
            <span className="tabular-nums">
              {money(currency, invoice.taxTotal)}
            </span>
          </div>
          <div className="flex justify-between gap-4 border-border/70 border-t pt-2 font-semibold">
            <span>Total</span>
            <span className="tabular-nums">
              {money(currency, invoice.total)}
            </span>
          </div>
          <div className="flex justify-between gap-4 text-muted-foreground">
            <span>Balance due</span>
            <span className="tabular-nums">
              {money(currency, invoice.balanceDue)}
            </span>
          </div>
        </section>
      ) : null}

      {isFinal && invoice.notes ? (
        <section className="min-w-0">
          <p className="mb-1 text-muted-foreground text-xs uppercase tracking-wide">
            Notes
          </p>
          <p className="whitespace-pre-wrap break-words text-sm">
            {invoice.notes}
          </p>
        </section>
      ) : null}
    </article>
  );
}
