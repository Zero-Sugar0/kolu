# Stripe actions

The Stripe actions the business uses day to day, what each is for, and the traps. Slugs are from the Composio Stripe toolkit. Money moves here, so read the approval rules in `handoffs.md` before any write.

## Read the money

| Job | Action | Notes |
| --- | --- | --- |
| Find an invoice | `STRIPE_SEARCH_INVOICES`, `STRIPE_LIST_INVOICES` | Search by customer, number or status. Use list when you need a range. |
| Find a customer | `STRIPE_SEARCH_CUSTOMERS`, `STRIPE_LIST_CUSTOMERS` | Search by email first. Duplicates are common, so check before you create. |
| Payments | `STRIPE_LIST_PAYMENT_INTENTS` | Shows what was attempted, succeeded, or failed. Use it to answer "did they pay". |
| Refunds | `STRIPE_LIST_REFUNDS` | Check before you refund, so you do not refund twice. |
| Disputes | `STRIPE_LIST_DISPUTES` | A dispute is urgent. Notify the owner the same hour. |
| Subscriptions | `STRIPE_LIST_SUBSCRIPTIONS` | Read status before you change anything (active, past due, trialing). |
| Fees and settlement | `STRIPE_GET_BALANCE_TRANSACTION` | Use it to explain a single payout line. |

## Bill a customer

Normal flow for a one-off job:

1. `STRIPE_CREATE_CUSTOMER` if the customer does not exist (search first).
2. `STRIPE_CREATE_INVOICE_ITEM` for each line, or `STRIPE_ADD_INVOICE_LINES` on an existing draft.
3. `STRIPE_CREATE_INVOICE` to make the draft.
4. `STRIPE_FINALIZE_INVOICE` to lock it and give it a number.
5. `STRIPE_SEND_INVOICE` to email it to the customer.

Stop at step 4 when the owner has not approved the amount. A finalised invoice is a commitment. Fix a mistake with a credit note, not by editing.

Invoice and fee amounts are capped at 99,999,999 in the smallest currency unit. Larger amounts fail.

## Take payment and refund

| Job | Action | Notes |
| --- | --- | --- |
| Refund a charge | `STRIPE_CREATE_CHARGE_REFUND` (or `STRIPE_CREATE_REFUND`) | Partial refunds take an amount. Irreversible once issued. Always ask first. |
| Credit a customer's next invoice | `STRIPE_CREATE_CREDIT_NOTE` | The right tool for a goodwill credit on an invoice that is already paid or sent. |
| Pay an invoice directly | `STRIPE_PAY_INVOICE` | Charges the customer's saved method. Always ask first. |
| Send a payment link | `STRIPE_CREATE_PAYMENT_LINK` | Good for a quote the customer can pay themselves. Needs a price. |
| Create a one-off charge | `STRIPE_CREATE_PAYMENT_INTENT` | Use for a specific approved amount only. |

Test tokens such as `tok_visa` only work in test mode. If the account is live, a test token fails. Do not use `STRIPE_CREATE_CHARGE`; it is deprecated.

## Subscriptions and catalogue

| Job | Action | Notes |
| --- | --- | --- |
| Start a subscription | `STRIPE_CREATE_SUBSCRIPTION` | Needs a customer and a price. Confirm the price with the owner. |
| Change a subscription | `STRIPE_UPDATE_SUBSCRIPTION` | Prorations apply. Read the change before you confirm it. |
| End a subscription | `STRIPE_CANCEL_SUBSCRIPTION` | Cancels immediately, not at period end. Ask first and say so. |
| Products and prices | `STRIPE_CREATE_PRODUCT`, `STRIPE_CREATE_PRICE` | Prices cannot be edited in place. Create a new price and switch to it. |
| Customer self-service | `STRIPE_CREATE_BILLING_PORTAL_SESSION` | Hands the customer a link to manage their own card and plan. Safer than changing it yourself. |

## Disputes

`STRIPE_CLOSE_DISPUTE` is irreversible and concedes the dispute. Never run it on your own. Notify the owner with the amount, the reason code and the due date. The evidence the owner submits is their decision.

## Things to avoid

- `STRIPE_VOID_INVOICE` cannot be undone. Use a credit note or leave the invoice open unless the owner says void.
- `STRIPE_DELETE_INVOICE` works on drafts only.
- `STRIPE_GET_CUSTOMER` and `STRIPE_GET_BALANCE` are not available in this toolkit. Use the search and list actions.
