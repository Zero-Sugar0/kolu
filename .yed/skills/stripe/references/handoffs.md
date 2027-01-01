# Stripe and yed

- Failed payment: `createTask` and `timerSet` for the next business day.
- Dispute due date: `timerSet` two business days before, plus a task.
- Invoice due dates: `followupList`.
- Dispute, refund request, or failed payment: `notifyOwner` with the Stripe object ID.
- Pricing or refund policy: `knowledgeSearch`.

Sends, payments, refunds, and deletes follow the approval mode and the doctrine in `lib/ai/doctrine.ts`. State the amount and the customer. Never copy full card numbers into a note or memory file. Stripe is the payment source; QuickBooks is the books.
