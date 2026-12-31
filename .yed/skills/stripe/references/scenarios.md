# Stripe scenarios

Money cases a careful operator handles correctly. The rule underneath every one: read first, state the exact amount, and get approval before anything moves.

## 1. "Did Acme pay the March invoice?"

1. `STRIPE_SEARCH_INVOICES` for Acme in March. Note the status, the amount due and the amount paid.
2. If it is open or past due, `STRIPE_LIST_PAYMENT_INTENTS` for the customer to see whether a payment failed and why.
3. Answer with the number, the status and the date. If the payment failed, say so and suggest a payment link or a billing-portal link. Do not charge the card.

## 2. A customer asks for their money back for a bad job

1. Find the charge with `STRIPE_LIST_PAYMENT_INTENTS` and check existing refunds with `STRIPE_LIST_REFUNDS`.
2. Notify the owner with the charge, the amount paid, any refunds already made, and the customer's message.
3. If the owner approves a full or partial refund, `STRIPE_CREATE_CHARGE_REFUND` with that exact amount. If they want a goodwill credit against a future job, use `STRIPE_CREATE_CREDIT_NOTE` instead.
4. Reply to the customer with the amount and when they will see it. Refunds take several business days to land on a card.

## 3. Invoice a job the owner just finished

The owner says: "Invoice Dana for the install, $1,850 plus $120 for parts."

1. Search Dana's customer record. If there are two Danas, ask which one. Do not guess.
2. Create the two invoice items, then the draft invoice, then show the owner the draft total and the lines.
3. Once the owner says yes, finalise and send.
4. Record the invoice number in the job task.

## 4. A subscription customer wants to cancel

1. `STRIPE_LIST_SUBSCRIPTIONS` to confirm the plan and its end date.
2. Tell the owner: cancellation with `STRIPE_CANCEL_SUBSCRIPTION` stops service now, not at period end. Ask whether to cancel now or at period end. Check the update action's schema for the period-end option before you use it.
3. Offer the billing portal link if the customer wants to manage it themselves.

## 5. A dispute arrives

1. `STRIPE_LIST_DISPUTES` for the charge, the reason and the due date.
2. Notify the owner immediately. Include the due date, the amount and the reason code.
3. Gather what the owner needs for evidence: the invoice, the signed work order, delivery proof. Put them in a task.
4. Do not close the dispute. The owner decides whether to contest or accept.

## 6. Morning cash check

1. `STRIPE_LIST_PAYMENT_INTENTS` for yesterday's successful and failed payments.
2. `STRIPE_LIST_INVOICES` for open invoices past due.
3. Summarise in three lines: collected, failed, overdue. Create a task for each failed payment.
