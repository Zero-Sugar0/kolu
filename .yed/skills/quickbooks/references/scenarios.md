# QuickBooks scenarios

QuickBooks is where the money is recorded. These cases show the reads that come first and the approval that comes before any entry.

## 1. Who owes us money this week?

1. `QUICKBOOKS_GET_AGED_RECEIVABLES_REPORT` for today.
2. Split by age: current, 30 days, 60 days, 90 plus.
3. For the top three by amount, check the last payment with `QUICKBOOKS_QUERY_PAYMENTS`.
4. Hand the list to the invoice-chase flow. Drafts go to Gmail for approval; nothing is sent from here without it.

## 2. Create an invoice for a finished job

1. `QUICKBOOKS_QUERY_CUSTOMERS` for the customer. If none, `QUICKBOOKS_CREATE_CUSTOMER` after approval.
2. `QUICKBOOKS_QUERY_ITEMS` for the service and the parts, so line items use the right items and prices.
3. Show the owner the draft lines and the total. On approval, `QUICKBOOKS_CREATE_INVOICE`.
4. `QUICKBOOKS_SEND_INVOICE` only if the owner asked for the invoice to go out now.

## 3. A customer paid by cheque

1. `QUICKBOOKS_QUERY_INVOICES` for the customer's open invoices.
2. Match the amount to the invoice. If two invoices could match, ask the owner which.
3. On approval, `QUICKBOOKS_CREATE_PAYMENT` applied to that invoice. Read the balance afterwards.

## 4. A supplier bill arrives

1. Query for the vendor's bills to check the invoice number is not already in.
2. `QUICKBOOKS_CREATE_BILL` after the owner approves the amount and the account.
3. Paying the bill is a separate decision and is handled by the payment flow, not here.

## 5. Customer disputes an invoice

1. `QUICKBOOKS_READ_INVOICE` for the lines and the dates.
2. Check the job record in the CRM or the calendar to see what was agreed.
3. If the invoice is wrong: void it with `QUICKBOOKS_VOID_INVOICE` and create a corrected one, both after approval. If the customer owes less, use `QUICKBOOKS_CREATE_CREDIT_MEMO`.
4. Tell the owner what changed in the books before anything is sent.

## 6. Explain why profit fell

1. `QUICKBOOKS_GET_PROFIT_AND_LOSS_REPORT` for this month and last.
2. Find the lines that moved the most.
3. `QUICKBOOKS_GET_GENERAL_LEDGER_REPORT` for those accounts to see the transactions behind the change.
4. Report the cause in plain words, with the transactions that show it.
