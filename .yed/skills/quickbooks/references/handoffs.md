# QuickBooks and yed's own tools

QuickBooks holds the books. yed's native tools hold the approvals, the reminders and the explanations the owner reads.

## Reports and dashboards

- A recurring report the owner reads: `showDashboard` for the live view, or a PDF through `createPdfDocument` for a snapshot.
- The monthly close and the accountant's packet are built from the reports here, not from a sheet someone typed.

## Reminders and tasks

- Overdue invoices: `followupList`, and a task for the owner on the largest.
- Bill due dates: `timerSet` two days before the due date.
- A question the accountant must answer: `createTask` assigned to the accountant's contact.

## Approvals

| QuickBooks action | Rule |
| --- | --- |
| Company info, reads, queries, reports | Run freely. |
| `QUICKBOOKS_CREATE_CUSTOMER`, `QUICKBOOKS_CREATE_ITEM` | Run when the owner asked for the record. |
| `QUICKBOOKS_CREATE_INVOICE`, `QUICKBOOKS_CREATE_BILL` | Show the lines and amount first, then ask. |
| `QUICKBOOKS_SEND_INVOICE` | Ask. The customer will receive it. |
| `QUICKBOOKS_CREATE_PAYMENT`, `QUICKBOOKS_CREATE_CREDIT_MEMO` | Ask. These change balances. |
| `QUICKBOOKS_VOID_INVOICE` | Ask, and explain that the invoice number stays in the record. |
| Any write dated in a period the accountant has closed | Ask the owner, and flag that the accountant should know. |

## Owner notices

`notifyOwner` when a payment does not match an invoice, a bill looks like a duplicate, a report total does not match the bank feed, or a customer has a balance over the owner's threshold.

## Accountant

The accountant is the second reader of this data. When a change will show up in the close, put it in the close notes so the accountant is not surprised.
