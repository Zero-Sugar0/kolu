# Stripe examples

Find each Stripe action with the composio-apps discovery workflow. Search by job, such as "search Stripe invoices" or "retrieve a Stripe customer". Money moves here. Read first, state the exact amount, and follow the approval mode before anything moves.

## Owner asks: did Acme pay the March invoice?

1. Search Stripe invoices for Acme in March. Note status, amount due, and amount paid.
2. If it is open or past due, list payment attempts for that customer.
3. Answer with the number, status, and date. Do not charge the card.

## Owner asks: look up this customer and the current balance

Search or retrieve the customer, then retrieve the account balance. Report currency and whether amounts are in the smallest unit.

## A customer asks for a refund

1. Find the charge and list existing refunds so you do not refund twice.
2. Notify the owner with the amount paid, refunds already made, and the customer's message.
3. Refunds follow the approval mode. If approved, refund that exact amount, or issue a credit note if they want goodwill on a future job.
4. Reply to the customer only after the approval mode allows the send.

## Owner asks: invoice Dana for the install, $1,850 plus $120 parts

1. Search Dana's customer record. If two match, ask which one.
2. Create the draft invoice lines, then show the owner the total.
3. Finalize and send only after the approval mode allows it.
4. Record the invoice number on the job task.

## Owner asks: chase unpaid invoices over 30 days

1. Search for "list overdue Stripe invoices" or list open invoices past due.
2. Check the schema, then run the read.
3. Draft reminder emails. Sends follow the approval mode.
4. Set `timerSet` for the next chase, and `createTask` for each failed payment.

## Gotchas

- USD and similar currencies are stored in cents. Confirm the unit before reporting or refunding.
- Confirm test versus live mode before citing revenue or changing anything.
- Do not retry a charge or refund without checking the current status.
