# QuickBooks examples

Find each QuickBooks action with the composio-apps discovery workflow. Search by job, such as "list overdue QuickBooks invoices" or "read a QuickBooks invoice". QuickBooks is the book of record.

## Owner asks: chase unpaid invoices over 30 days

1. Search for "aged receivables report" or "list overdue QuickBooks invoices".
2. Check the schema, then run the read. Split by age: current, 30, 60, 90 plus.
3. For the largest balances, check the last payment so you do not chase a paid invoice.
4. Draft reminder emails. Sends follow the approval mode.
5. Set `timerSet` for the next chase, and `createTask` for the largest overdue invoice.

## Owner asks: invoice a finished job

1. Search the customer. Create the customer only after approval if none exists.
2. Search items so lines use the right services and prices.
3. Show the draft lines and total. Create the invoice after approval.
4. Send the invoice only if the owner asked and the approval mode allows it.

## A customer paid by cheque

Find the customer's open invoices, match the amount, and ask if two invoices could match. Record the payment after approval, then re-read the balance.

## Customer disputes an invoice

Read the invoice and the job record. If it is wrong, void and recreate, or issue a credit memo, after approval. Tell the owner what changed before anything is sent.

## Owner asks: why did profit fall?

Read this month's and last month's P&L, then the ledger detail for the lines that moved. Report the cause with the transactions.

## Gotchas

- Confirm cash versus accrual before quoting a report.
- Query for the vendor and invoice number before entering a bill.
- Writes after the accountant's close need the accountant's say-so.
