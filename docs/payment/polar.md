# Polar billing setup

Kolu uses [Polar](https://polar.sh) as merchant of record. Polar takes payment, handles tax and sends invoices. Kolu stores each owner's plan and status from Polar's webhooks, and reports minutes past the plan's allowance as usage.

This page is the working reference for setup, testing and what is still open. Secrets are never written here. Keep them in Vercel environment variables.

## Environments

| | Production | Sandbox (testing) |
| --- | --- | --- |
| Polar organization | Kolu Business Agent (`7f58f522-85b6-40ec-a0a7-207768c213c4`) | Kolu Business Agent, sandbox (`6731e1ab-447e-434d-839c-e5e16b6bad97`) |
| Used by | Vercel Production | Vercel Preview only, with `POLAR_ENVIRONMENT=sandbox` |
| Payments | Real cards, real charges | Polar test cards only, nothing is charged |

`POLAR_ENVIRONMENT=sandbox` switches every Polar call (checkout, payments, customer portal, usage events) to the sandbox. Unset or any other value means production. Set it on Preview only.

## Environment variables

Set these per environment in Vercel. Do not copy values into this file.

- `POLAR_ACCESS_TOKEN`: organization access token for the environment.
- `POLAR_ENVIRONMENT`: `sandbox` on Preview, unset on Production.
- `POLAR_PRODUCT_STARTER_ID`, `POLAR_PRODUCT_GROWTH_ID`, `POLAR_PRODUCT_BUSINESS_ID`: the three plan products.
- `POLAR_PRODUCT_TEST_ID`: optional temporary $1 test plan. When set, a Test plan card appears on the pricing page. Remove it after testing.
- `POLAR_WEBHOOK_SECRET`: secret of the webhook endpoint for that environment.

### Production product IDs

| Item | ID |
| --- | --- |
| Starter ($59/mo) | `86005332-cdd8-4471-83a4-e5d5735a8e7a` |
| Growth ($199/mo) | `9675fdc7-0ddf-4998-a524-67e074b07ad6` |
| Business ($449/mo) | `ca0043a1-b485-4c76-bd71-d876cd0210cc` |
| Test plan ($1/mo, temporary) | `c2a03d1b-8a31-47a0-807e-7a89d363f177` |

Meters (production): calls `18956f2a-af0c-4348-b826-7290ca7de83d` (`kolu.call_minutes`, $0.10/min), browser `22abc9f2-ca10-4ba0-814c-0a6883ef3877` (`kolu.browser_minutes`, $0.07/min), meetings `69fac349-9e59-4b37-984d-041d0365f9fb` (`kolu.meeting_minutes`, $0.03/min).

Each meter sums the `minutes` property of its event.

### Sandbox product IDs

Starter `20106d1c-28fa-4603-a0c0-91e9e0bab8bc`, Growth `c93b7dbc-8abf-480a-b5ee-5e0c134d2dbe`, Business `1f6cbce1-836b-4ecb-b5bd-485dfb6fcf4c`.

Sandbox meters: calls `fc32b099-5586-46ae-8934-9a4302518db9`, browser `fc0e63be-fc3a-49ef-8b8e-75dcdbcca66e`, meetings `884843d5-d9cc-4c69-93cf-c039498a5e98`.

## Webhook

- Endpoint: `https://<deployment>/api/webhooks/polar`. Production is `https://kolu-sandy.vercel.app/api/webhooks/polar`.
- Subscribe to all events, or at least every `subscription.*` event.
- The route verifies each request with `POLAR_WEBHOOK_SECRET`. A bad signature returns 403. A valid request returns 202, including events we do not use.
- Only `subscription.*` events change the plan (`lib/billing/subscription-events.ts`). Events older than the last one applied are ignored, so retries cannot roll a plan back.
- Stored on the owner: plan, status, Polar subscription ID, period end, trial end and cancel-at-period-end.
- Access is kept while the status is `active` or `trialing`. Anything else (`past_due`, `canceled`, `revoked`, `paused`, ...) removes plan access. Polar's grace period for `past_due` is not used.

**Preview deployments must be reachable by Polar.** If Vercel Deployment Protection is on for the preview, Polar gets a 401 and nothing is stored. Use the branch address of the preview, not a one-off deployment address, and allow it in Vercel.

## Checkout and billing

- Pricing page: each plan's button calls `POST /api/billing/checkout`. Signed-in owners are sent to Polar's hosted checkout. Everyone else is sent to sign-up.
- After payment Polar sends the webhook and the billing tab shows the plan.
- Billing tab: current plan, status, renewal or trial end, a Manage subscription link for subscribers (Polar's customer portal, where they can cancel or change plan), and invoices.
- Trial: 7 days from sign-up, before any subscription.

## Usage

Minutes past a plan's included amount are sent to Polar as events:

- `kolu.call_minutes` for calls past the included call minutes
- `kolu.meeting_minutes` for meeting time past the included hours
- `kolu.browser_minutes` for browser time past the included hours, charged at $0.07/min

Only owners with an active plan are billed. Trial usage stays in the app. A failed report is logged and does not fail the call, meeting or browser action.

## Testing

Sandbox (safe):
1. Set the sandbox variables on Preview, and make sure the preview webhook is reachable.
2. Check out a plan with card `4242 4242 4242 4242`, any future expiry, any CVC.
3. Confirm the billing tab shows the plan, and the webhook deliveries in the Polar sandbox show 202.

Production (real money):
1. Polar account setup must be complete and checkout must be enabled. Check the organization capabilities in Polar.
2. Set `POLAR_PRODUCT_TEST_ID` and redeploy Production.
3. Buy the Test plan with a real card, and confirm the billing tab shows it.
4. Refund or cancel the purchase, then remove `POLAR_PRODUCT_TEST_ID`, archive the test product, and redeploy.

## Open items

- [ ] Finish Polar account setup for the production organization. Until then, checkout and renewals are disabled and every product shows "Payments are currently unavailable."
- [ ] Verify the paid domain and the support email in Polar.
- [ ] Run the $1 production test, then remove the test plan.
- [ ] Point the sandbox webhook at a reachable preview address and resend failed deliveries.
- [ ] Decide whether to give a grace period for `past_due` before removing access.
- [ ] Build the purge that removes data of closed accounts (`deletionRequestedAt`). Most tables do not cascade on user delete.
- [ ] Confirm overage events reach Polar after the first live subscription.
