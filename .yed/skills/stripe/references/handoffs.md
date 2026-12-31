# Stripe and yed's own tools

Stripe holds the money. yed's native tools hold the decision, the reminder and the record.

## Approvals

| Stripe action | Rule |
| --- | --- |
| Search, list, and retrieve (invoices, customers, payments, refunds, disputes, subscriptions, balance transactions) | Run freely. |
| `STRIPE_CREATE_CUSTOMER`, `STRIPE_CREATE_PRODUCT`, `STRIPE_CREATE_PRICE`, `STRIPE_CREATE_INVOICE`, `STRIPE_CREATE_INVOICE_ITEM`, `STRIPE_ADD_INVOICE_LINES` | Drafts are safe. Run when the owner asked for the invoice. |
| `STRIPE_FINALIZE_INVOICE`, `STRIPE_SEND_INVOICE`, `STRIPE_CREATE_PAYMENT_LINK` | Ask. The customer is about to see it. |
| `STRIPE_CREATE_CHARGE_REFUND`, `STRIPE_CREATE_REFUND`, `STRIPE_PAY_INVOICE`, `STRIPE_CREATE_PAYMENT_INTENT` | Ask every time, with the exact amount. |
| `STRIPE_CREATE_SUBSCRIPTION`, `STRIPE_UPDATE_SUBSCRIPTION`, `STRIPE_CANCEL_SUBSCRIPTION` | Ask. Changes what a customer pays. |
| `STRIPE_CLOSE_DISPUTE`, `STRIPE_VOID_INVOICE`, `STRIPE_DELETE_INVOICE` | Ask, and explain that the result is not reversible. |
| `STRIPE_CREATE_CREDIT_NOTE` | Ask. Reduces what the customer owes. |

In `auto` mode, payments and refunds can run when the injection guard is clear. Even then, state the amount and the customer in the audit line.

## Reminders

- A payment that failed needs a follow-up: `createTask` with the amount and the customer, and `timerSet` for the next business day.
- A dispute due date: `timerSet` two business days before the due date, plus a task.
- Invoice due dates: `followupList` so the chase is tracked.

## Owner notices

`notifyOwner` for: any dispute, any refund request, any failed payment over the owner's threshold, any subscription cancellation, and any amount the customer disputes. Include the Stripe object ID so the owner can find it.

## Records

- Every invoice number and payment ID goes on the job or deal record in the CRM (HubSpot skill) so the sales history is complete.
- Accounting entries belong in the ledger (QuickBooks skill). Stripe is the source of the payment; the ledger is where the books are kept.
- Never copy card details or full card numbers into a note, a task or a memory file. Refer to the last four digits only.

## Knowledge

When a pricing or refund policy is needed to answer a customer, read it from `knowledgeSearch`. If it is missing, `knowledgeProposeEntry` so the owner can add it.
