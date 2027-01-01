# Polar billing setup

Yed uses [Polar](https://polar.sh) as merchant of record. Polar takes payment, handles tax and sends invoices. Yed stores each owner's plan and status from Polar's webhooks, and reports minutes past the plan's allowance as usage.

This page is the working reference for setup, testing and what is still open. Secrets are never written here. Keep them in Vercel environment variables. Product, meter and organization IDs are not copied here; read them from the Polar dashboard for the environment you need.

## Environments

| | Production | Sandbox (testing) |
| --- | --- | --- |
| Polar organization | Yed Business Agent (ID starts `7f58f522`) | Yed Business Agent, sandbox (`6731e1ab-447e-434d-839c-e5e16b6bad97`) |
| Used by | Vercel Production | Vercel Preview only, with `POLAR_ENVIRONMENT=sandbox` |
| Payments | Real cards, real charges | Polar test cards only, nothing is charged |

`POLAR_ENVIRONMENT=sandbox` switches every Polar call (checkout, customer portal, usage events) to the sandbox. Unset or any other value means production. Set it on Preview only.

## Environment variables

Set these per environment in Vercel. Do not copy values into this file.

- `POLAR_ACCESS_TOKEN`: organization access token for the environment.
- `POLAR_ENVIRONMENT`: `sandbox` on Preview, unset on Production.
- `POLAR_PRODUCT_STARTER_ID`, `POLAR_PRODUCT_GROWTH_ID`, `POLAR_PRODUCT_BUSINESS_ID`: the three plan products in that environment.
- `POLAR_PRODUCT_TEST_ID`: optional temporary $1 test plan. When set, a Test plan card appears on the pricing page. Remove it after testing.
- `POLAR_TOPUP_PRODUCT_1K`, `POLAR_TOPUP_PRODUCT_3K`, `POLAR_TOPUP_PRODUCT_10K`: optional one-time products for 1,000, 3,000, and 10,000 chat credits. Leave them unset to keep top-ups hidden.
- `POLAR_WEBHOOK_SECRET`: secret of the webhook endpoint for that environment.

## Products and meters

- Plans: Starter, Growth, Business (monthly, one product each per environment).
- Test plan: $1/month, production only, temporary. Product `c2a03d1b-8a31-47a0-807e-7a89d363f177`.
- Plan list prices in code: Starter $299, Growth $699, Business $1,999 (`lib/billing/plans.ts`).
- Meters: `yed.call_minutes`, `yed.meeting_minutes`, `yed.browser_minutes`, `yed.catalog_overage_cents`, and `yed.extra_number_cents` (`lib/billing/overage.ts`). Minute meters sum the `minutes` property. The cent meters report catalog and extra-number overage.

## Webhook

- Endpoint: `https://<deployment>/api/webhooks/polar`. Production is `https://kolu-sandy.vercel.app/api/webhooks/polar` until the Yed domain is connected, then it moves to the new domain.
- Subscribe to all events, or at least every `subscription.*` event plus `order.paid` and `order.refunded` when credit packs are enabled.
- The route verifies each request with `POLAR_WEBHOOK_SECRET`. A bad signature returns 403. A valid request returns 202, including events we do not use.
- Only `subscription.*` events change the plan (`lib/billing/subscription-events.ts`). Events older than the last one applied are ignored, so retries cannot roll a plan back.
- Stored on the owner: plan, status, Polar subscription ID, the current billing period (start and end) and cancel-at-period-end.
- Access is kept only while the status is `active`. There are no trials, so a `trialing` status grants nothing. Any other status removes plan access.
- Chat credits, call minutes, meeting hours, browser hours, catalog credit, app calls, and automations all reset on the billing period. Polar's `current_period_start` and `current_period_end` are used as they are, so a subscriber who starts on the 20th is billed and reset on the 20th. A mid-month subscriber does not get a second allowance when the UTC month rolls over.

**Preview deployments must be reachable by Polar.** If Vercel Deployment Protection is on for the preview, Polar gets a 401 and nothing is stored. Allow it in Vercel, or point the sandbox webhook at an address that is not protected.

## Checkout and billing

- Pricing page: each plan's button calls `POST /api/billing/checkout`. Signed-in owners are sent to Polar's hosted checkout. Everyone else is sent to sign-up.
- Polar's `success_url` is built from `APP_URL` (then `PUBLIC_API_BASE_URL`), not from the request Host header, so a forged Host cannot send the buyer to another site after payment.
- After payment, Polar sends the webhook and the billing tab shows the plan.
- Billing tab: current plan, status, renewal date, a Manage subscription link for subscribers (Polar's customer portal, where they can cancel or change plan), and invoices.
- There is no trial. Billing starts the day the subscription starts (Polar product set to charge immediately on subscribe).

## Usage

Minutes past a plan's included amount are sent to Polar as events:

- `yed.call_minutes` for calls past the included call minutes
- `yed.meeting_minutes` for meeting time past the included hours
- `yed.browser_minutes` for browser time past the included hours, charged at $0.10 an hour ($0.10 / 60 per minute)
- `yed.catalog_overage_cents` for catalog spend past the included credit
- `yed.extra_number_cents` for phone numbers past the one included number

Each of those Polar events carries a stable `external_id`:

- extra numbers: `yed.extra_number_cents:{userId}:{YYYY-MM}` for the UTC month
- calls: `yed.call_minutes:{callId}`
- meetings: `yed.meeting_minutes:{meetingId}`
- browser: `yed.browser_minutes:{userId}:{minuteBucket}`
- catalog: `yed.catalog_overage_cents:{sourceId}`

Only owners with an active plan are billed. Call minutes, meeting hours, browser minutes, catalog overage, and extra-number charges take a `BillingCharge` row first, send Polar `external_id` as the idempotency key, and throw if Polar or the usage write fails. The webhook or the QStash sweep at `/api/billing/charges/retry` then retries the same key. That sweep runs at minute 0 of each hour, with the other hourly ticks. When no charge is waiting, it returns after one lookup. Polar skips a duplicate `external_id`, so a retry cannot bill twice.

Allowances use one window: the Polar current period, or the UTC month when there is no subscription. Extra-number charges keep the UTC-month `external_id` (`yed.extra_number_cents:{userId}:{YYYY-MM}`) so a cycle change cannot bill the same month twice.

Browser events use `yed.browser_minutes:{userId}:{minuteBucket}`. Catalog events use `yed.catalog_overage_cents:{sourceId}`.

## Testing

Sandbox (safe):
1. Set the sandbox variables on Preview, and make sure the preview webhook is reachable. Set `POLAR_ENVIRONMENT=sandbox`.
2. Check out a plan with Polar's test card, any future expiry, any CVC.
3. Confirm the billing tab shows the plan, and the webhook deliveries in the Polar sandbox show 202.
4. Extra-number retry: give a sandbox owner two numbers, run `POST /api/voice/numbers/billing` (QStash-signed) twice for the same UTC month, and confirm Polar shows one `yed.extra_number_cents` event with `external_id` `yed.extra_number_cents:{userId}:{YYYY-MM}`. A second delivery must increment Polar's duplicate count, not the meter.
5. Call retry: finish a call that is past the included minutes, force the first Polar ingest to fail, then retry the Twilio status or bridge end webhook. Polar should show one `yed.call_minutes` event for that call id.
6. Meeting retry: end a meeting past the included hours, fail the first Polar ingest, then retry the Recall worker. Polar should show one `yed.meeting_minutes` event for that meeting id. A usage-split error must fail the worker instead of reporting 0 minutes.

Production (real money):
1. Polar account setup must be complete and checkout must be enabled. Check the organization status in Polar.
2. Set `POLAR_PRODUCT_TEST_ID` and redeploy Production.
3. Buy the Test plan with a real card, and confirm the billing tab shows it.
4. Refund or cancel the purchase, then remove `POLAR_PRODUCT_TEST_ID`, archive the test product, and redeploy.

## Open items

- [x] Create the meters `yed.call_minutes`, `yed.meeting_minutes` and `yed.browser_minutes` in Polar, each summing the `minutes` property. Done in production. The old `kolu.*` meters are not used by the app any more.
- [ ] Finish Polar account setup for the production organization. Until then, checkout and renewals are disabled and products show "Payments are currently unavailable."
- [ ] Verify the paid domain and the support email in Polar.
- [ ] Run the $1 production test, then remove the test plan.
- [ ] Point the sandbox webhook at a reachable preview address and resend failed deliveries.
- [ ] Decide whether to give a grace period for past-due subscriptions before removing access.
- [x] Build the purge that removes data of closed accounts (`deletionRequestedAt`). The daily QStash job `/api/agent/account-purge` runs at `30 3 * * *` and considers accounts whose deletion request is older than 30 days. Live deletion stays off until `ACCOUNT_PURGE_ENABLED=true`. While that flag is unset, the job is a dry run and logs the account ids it would purge. Pass `dryRun=1` to force a dry run even after the flag is on. If any user-owned table fails to clear, the job leaves the `User` row in place and logs the failed tables.
- [ ] Confirm overage events reach Polar after the first live subscription.
