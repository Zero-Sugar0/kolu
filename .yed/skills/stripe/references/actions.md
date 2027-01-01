# Stripe actions

The exact Stripe actions, what each is for, and what to check first. Slugs are from the Composio Stripe toolkit page.

## Read money records

| Job | Action | Notes |
| --- | --- | --- |
| Find a customer | `STRIPE_SEARCH_CUSTOMERS`, `STRIPE_LIST_CUSTOMERS` | Search by email or name before creating a duplicate. |
| Read one customer | `STRIPE_RETRIEVE_CUSTOMER` | Use when you have the customer id. |
| List invoices | `STRIPE_LIST_INVOICES` | Filter by customer and status. Amounts are in the smallest currency unit. |
| Read one invoice | `STRIPE_GET_INVOICES_INVOICE` | Check amount due, amount paid, and status before any reminder. |
| Preview the next invoice | `STRIPE_RETRIEVE_UPCOMING_INVOICE` | Read-only. Use before telling a customer what they will be charged. |
| List charges and payments | `STRIPE_LIST_CHARGES`, `STRIPE_LIST_PAYMENT_INTENTS` | Use to see whether a payment succeeded. |
| Read one charge or payment | `STRIPE_RETRIEVE_CHARGE`, `STRIPE_RETRIEVE_PAYMENT_INTENT` | Confirm the exact amount before a refund. |
| List refunds | `STRIPE_LIST_REFUNDS` | Check existing refunds so you do not refund twice. |
| List subscriptions | `STRIPE_LIST_SUBSCRIPTIONS` | Read status before any cancel or change. |
| Account balance | `STRIPE_RETRIEVE_BALANCE`, `STRIPE_GET_BALANCE_HISTORY` | Report currency and whether amounts are in the smallest unit. |

## Writes (follow the approval mode)

| Job | Action | Notes |
| --- | --- | --- |
| Create a customer | `STRIPE_CREATE_CUSTOMER` | Search first. Creating a customer is a write. |
| Draft an invoice | `STRIPE_CREATE_INVOICE`, `STRIPE_CREATE_INVOICE_ITEM` | Draft first. Do not send or charge until the approval mode allows it. |
| Finalize an invoice | `STRIPE_FINALIZE_INVOICE` | Ask first. Finalizing makes the invoice payable. |
| Send an invoice | `STRIPE_SEND_INVOICE` | Ask first. This emails the customer. |
| Create a payment link | `STRIPE_CREATE_PAYMENT_LINK` | Ask first. The link can collect money. |
| Refund | `STRIPE_CREATE_REFUND` | Ask first. Confirm the charge, the amount, and existing refunds. |
| Void an invoice | `STRIPE_VOID_INVOICE` | Ask first. Prefer void over delete. |
| Cancel a subscription | `STRIPE_CANCEL_SUBSCRIPTION` | Ask first. Confirm the subscription id and whether it should end now or at period end. |
| Pay an invoice | `STRIPE_PAY_INVOICE` | Ask first. This moves money. |
| Delete a draft invoice | `STRIPE_DELETE_INVOICE` | Ask first. Only for a draft that was never finalized. |

## More actions (phase 2)

Confirmed on the Composio Stripe toolkit page. Check the schema before the first use.

| Job | Action | Notes |
| --- | --- | --- |
| Read account details | `STRIPE_GET_ACCOUNT` | Use to confirm which Stripe account is connected. |
| List invoice lines | `STRIPE_GET_CHECKOUT_SESSIONS_SESSION_LINE_ITEMS` | Read the lines of a checkout session. |
| Create a checkout session | `STRIPE_CREATE_CHECKOUT_SESSION` | Ask first. The customer can pay from the session URL. |
| Create a quote | `STRIPE_CREATE_QUOTE` | Ask first when the quote will be sent or accepted. |
| Accept a quote | `STRIPE_ACCEPT_QUOTE` | Ask first. Accepting can create an invoice or subscription. |
| Cancel a quote | `STRIPE_CANCEL_QUOTE` | Ask first. |
| Update an invoice | `STRIPE_UPDATE_INVOICE` | Ask first when the change affects amount or customer. |
| Create a coupon | `STRIPE_CREATE_COUPON` | Ask first. A coupon changes what customers pay. |
