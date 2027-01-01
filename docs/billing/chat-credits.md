# Chat credits

Chat and mission work draw from a monthly pool of credits. Each plan gets a pool. The pool opens on the day the subscription starts and resets on the same day each month (the billing cycle from Polar).

## Plans

| Plan | Credits / month | Models |
|---|---|---|
| Starter | 1,500 | Cheap and mid |
| Growth | 5,000 | Cheap, mid and premium |
| Business | 10,000 | All tiers, including frontier |

Source: `PLAN_CREDITS` and `PLAN_TIERS` in `lib/billing/credit-rules.ts`.

## Tiers and costs

| Tier | Credits per message or model step | Selector label |
|---|---|---|
| cheap | 1 | none |
| mid | 7 | 7× |
| premium | 14 | 14× |
| frontier | 27 | 27× |

Missions are charged per model step, at the mission model's tier, the same as chat. A cycle costs the sum of its steps, including a nudge turn. Starting a mission shows an estimate of its credits, based on three steps a cycle until real missions are measured. Tool calls to apps have their own monthly allowance and are not charged credits.

Tiers are set in `lib/ai/models.ts`. A model with no tier is not on any plan, and chat refuses it. This is deliberate: a new model is off until someone prices it.

## When credits are charged

- **Chat, standard path:** each model step is charged when it finishes, including steps that call tools. A step that fails is not charged. Before each step the owner must have enough credits for it; if not, the reply stops after the step it has.
- **Chat, durable path (default):** each model step is checked before it runs and charged after it succeeds. A step that fails is not charged. The reservation is keyed to the workflow step id, so a retried credit-check step does not spend the same credits twice.
- **Missions:** one model step is reserved before a cycle runs, so the cycle starts only if its model can run. After the cycle, each model step that ran is charged at the model's tier. A cycle that fails before planning is not charged. A cycle that already acted is charged for the steps it ran, even if a later step errors.

## Adding a model

1. Add an entry to `chatModels` in `lib/ai/models.ts`, with `id`, `name`, `provider`, `description` and `tier`.
2. Pick the tier by its cost. If you're not sure, use the tier of the nearest priced model, and check its price against the table above.
3. If the model's price is not known, leave out `tier`. It will be listed but not usable until priced.
4. Run `pnpm test:billing` and `pnpm test:workflows`. Add a test if the model is a new kind of case.

No other file needs to change. The selector shows the label, and the gate enforces the plan.

## Where the code lives

- `lib/billing/credit-rules.ts`: plan credits, tier costs, plan access, period dates. Pure, with tests.
- `lib/billing/credits.ts`: reads the period counter, spends the plan pool, then top-up packs. Server-only.
- `lib/billing/topups.ts` and `CreditTopUp`: prepaid packs, granted by `order.paid` and reduced by `order.refunded`.
- `lib/db/schema.ts` and migration `0059_chat_credit_period.sql`: the counter table.
- `lib/workflows/credit-steps.ts`: the per-step check and charge used by durable chat.
- `lib/workflows/chat-turn.ts`: calls those steps before and after each model step.
- `app/(chat)/api/chat/route.ts`: the gate before each chat turn, and the per-step charge on the standard path.
- `lib/missions/steps.ts`: the check and charge for each mission cycle.
- `components/chat/chat-credits.tsx`: the single chat-credit card on the usage page, with used, remaining, projected pace, and model-tier costs. The allowance list below it omits the duplicate chat bar.

## Known limits

- Spending is kept in one counter row per user per billing period (`ChatCreditPeriod`). Each charge is one upsert into that row, so the table grows with users, not with use.
- Balances are checked before each step, so two turns running at once can go slightly over the pool. A mission cycle can also go past the pool, because its steps are charged after they run.
- Prepaid credit packs can be bought when `POLAR_TOPUP_PRODUCT_1K`, `POLAR_TOPUP_PRODUCT_3K`, or `POLAR_TOPUP_PRODUCT_10K` is set. The plan pool is spent first, then packs oldest first. A refund removes unused credits from that pack. With those env vars unset, packs stay hidden and order webhooks do not grant credits.
- A mission paused for credits waits until the reset, and a paid top-up wakes active missions so they can try again.

## Pricing page

The pricing page lists Starter at $299, Growth at $699, and Business at $1,999. Those figures come from `lib/billing/plans.ts` and `components/landing/plans.ts`. The page lists each plan's chat credits and models. Layout copy is in `components/landing/pricing-page.tsx`.
