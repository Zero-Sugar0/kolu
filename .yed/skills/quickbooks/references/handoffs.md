# QuickBooks and yed

- Recurring report: `showDashboard` or `createPdfDocument`.
- Overdue invoices: `followupList`, plus a task on the largest.
- Bill due dates: `timerSet` two days before.
- Payment mismatch, duplicate bill, or report that does not match the bank: `notifyOwner`.

Sends, payments, refunds, and deletes follow the approval mode and the doctrine in `lib/ai/doctrine.ts`. Creating or sending an invoice, recording a payment, and voiding ask first. Prefer void over delete so the invoice number stays in the record.
