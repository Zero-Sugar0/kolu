# QuickBooks actions

The QuickBooks Online actions for invoices, bills, payments, customers, items and reports. Slugs are from the Composio QuickBooks toolkit. QuickBooks is the book of record: every write here changes what the accountant sees, so most writes are approval-gated.

## Read the books

| Job | Action | Notes |
| --- | --- | --- |
| Company details | `QUICKBOOKS_GET_COMPANY_INFO` | Confirms which company the connection is on. Check this before any write if more than one company is possible. |
| Invoices | `QUICKBOOKS_LIST_INVOICES`, `QUICKBOOKS_QUERY_INVOICES`, `QUICKBOOKS_READ_INVOICE` | Query uses QuickBooks' SQL-like syntax, for example `SELECT * FROM Invoice WHERE Balance > '0'`. |
| Bills | `QUICKBOOKS_QUERY_BILLS`, `QUICKBOOKS_GET_BILL` | Use for what the business owes. |
| Payments | `QUICKBOOKS_QUERY_PAYMENTS` | Check before you record a payment, so it is not entered twice. |
| Customers and items | `QUICKBOOKS_QUERY_CUSTOMERS`, `QUICKBOOKS_READ_CUSTOMER`, `QUICKBOOKS_QUERY_ITEMS` | Search before you create. |
| What changed | `QUICKBOOKS_GET_CHANGED_ENTITIES` | Use for a sync since the last check. |

## Reports (read only)

- `QUICKBOOKS_GET_AGED_RECEIVABLES_REPORT`: who owes money and for how long. Start every collections review here.
- `QUICKBOOKS_GET_PROFIT_AND_LOSS_REPORT`: the P&L for a period.
- `QUICKBOOKS_GET_BALANCE_SHEET_REPORT`: the position at a date.
- `QUICKBOOKS_GET_GENERAL_LEDGER_REPORT`: the detail behind a number. Use it to explain a variance.

Reports carry the date range in their request. State the period in every answer.

## Write

| Job | Action | Notes |
| --- | --- | --- |
| Create an invoice | `QUICKBOOKS_CREATE_INVOICE` | Needs a customer and line items. Items must exist, so query them first. |
| Send an invoice | `QUICKBOOKS_SEND_INVOICE` | Emails the customer. Ask first. |
| Void an invoice | `QUICKBOOKS_VOID_INVOICE` | Zeroes the invoice and keeps the record. Ask first. |
| Record a payment | `QUICKBOOKS_CREATE_PAYMENT` | Apply it to the right invoice. Check the balance before and after. |
| Credit memo | `QUICKBOOKS_CREATE_CREDIT_MEMO` | The right way to reduce what a customer owes. |
| Enter a bill | `QUICKBOOKS_CREATE_BILL` | Enters what is owed. It does not pay it. |
| New customer | `QUICKBOOKS_CREATE_CUSTOMER` | Search by name and email first. Duplicates are hard to clean up. |
| New item | `QUICKBOOKS_CREATE_ITEM` | Use for a service or product the business sells and does not yet have. |

## Things that are not in this toolkit

`QUICKBOOKS_GET_INVOICE`, `QUICKBOOKS_QUERY`, `QUICKBOOKS_UPDATE_INVOICE` and `QUICKBOOKS_GET_CUSTOMER` are not available. Use `QUICKBOOKS_READ_INVOICE`, `QUICKBOOKS_QUERY_INVOICES` and `QUICKBOOKS_READ_CUSTOMER`. To correct an invoice, void it and create a new one, with the owner's approval.

## Watch out for

- Accounting dates decide the period. An invoice dated the wrong day lands in the wrong month. Confirm the date with the owner for anything backdated.
- A bill entered twice is double counted. Query for the vendor and the invoice number before you create one.
- The accountant's close depends on this data. Anything written here after close needs the accountant's say-so, not only the owner's.
